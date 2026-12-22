import {authRequest} from './firebase-auth.js'
import {encode,protect,recover,classAccess,seal,unseal} from './locked.js'
import {firestore} from './store.js'
import {assignmentPublicKey} from './assignment-public.js'

const bytes=new TextEncoder()
const decode=new TextDecoder()
const random=()=>encode(crypto.getRandomValues(new Uint8Array(32))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const digest=async text=>encode(await crypto.subtle.digest('SHA-256',bytes.encode(text)))
export function schoolYear(now=new Date()){
 const date=new Date(now.getTime()+9*3600000)
 return date.getUTCFullYear()-(date.getUTCMonth()<2?1:0)
}
function group(room){
 if(!/^20\d\d$/.test(room.year)||!/^([1-6])$/.test(room.grade))throw Error('학년도와 학년을 확인하세요.')
 return room.year+'-'+room.grade
}
function address(room){
 if(!/^([1-9]|1[0-2])$/.test(room.prev))throw Error('반을 확인하세요.')
 return group(room)+'-'+room.prev
}
async function pinPassword(email,pin){
 if(typeof pin!=='string'||pin.length<4||pin.length>64||!pin.trim())throw Error('학급 비밀번호는 4~64자로 입력하세요.')
 const raw=await crypto.subtle.importKey('raw',bytes.encode(pin),'PBKDF2',false,['deriveBits'])
 const key=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:bytes.encode('sb-teacher-v3/'+email)},raw,256)
 return 'Sb1!'+encode(key)
}
const emailFor=(area,room)=>'sb-note-v3-'+area+'-'+address(room)+'@school.invalid'

// The assignment owner stores a sealed directory. Each teacher has their own
// sign-in and a separate, random classroom mailbox. Only owner-scoped Firestore
// documents are used. The initial password is consumed on first sign-in.
export function classCloud(config,send=fetch){
 const db=firestore(config,send)
 const auth=(method,body)=>authRequest(config.apiKey,method,{...body,returnSecureToken:true},send)
 async function account(email,password,create){
  const reg=create&&await auth('signUp',{email,password})
  const login=reg||await auth('signInWithPassword',{email,password})
  if(!login?.localId||!login?.idToken)return null
  return {token:login.idToken,uid:login.localId,created:!!reg}
 }
 async function mailbox(room,seed,create=false){
  const email=emailFor('box',room)
  const login=await account(email,'Sb1!'+await digest('box-auth/'+seed),create)
  if(!login)throw Error(room.prev+'반 저장소를 확인하지 못했습니다. 학급을 다시 열어 주세요.')
  return {...login,seed,room:{...room},store:db.owner(login.uid,'classNoteSubmission')}
 }
 async function unlockTeacher(room,pin,initialSeed=null){
  const create=!!initialSeed
  const email=emailFor('room',room)
  const login=await account(email,await pinPassword(email,pin),create)
  if(!login)throw Error(create?'이미 등록한 반입니다. 저장한 학급 비밀번호로 다시 열어 주세요.':'학급 비밀번호 또는 학년도·학년·반을 확인하세요.')
  const store=db.owner(login.uid,'classNoteTeacher')
  const saved=await store.read(login.token)
  if(!saved){
   if(!create)throw Error('부장 선생님께 첫 등록 안내를 요청하세요.')
   const seed=initialSeed
   const active=await protect(bytes.encode(seed),pin)
   const revision=await store.write(login.token,{active},null)
   return {...login,store,seed,revision,active}
  }
  const {record,revision}=saved
  for(const item of [record.active,record.pending]){
   if(!item)continue
   let seed
   try{seed=decode.decode(await recover(item,pin))}catch{continue}
   if(initialSeed&&seed!==initialSeed)throw Error('다른 학급으로 등록된 계정입니다.')
   if(record.pending&&item===record.active&&Date.now()-record.started<60000)throw Error('비밀번호를 변경 중입니다. 잠시 후 다시 열어 주세요.')
   const current=record.pending?await store.write(login.token,{active:item},revision):revision
   return {...login,store,seed,revision:current,active:item}
  }
  throw Error('학급 비밀번호를 다시 확인하세요.')
 }
 function directory(scope){
  return db.owner(config.uid,'classNoteGrade'+group(scope).replace('-','_'))
 }
 async function readDirectory(scope,head){
  const doc=await directory(scope).read(head.token)
  if(!doc?.record)return {rooms:[],revision:doc?.revision||null}
  const {rooms,slot}=await unseal(doc.record,{privateKey:head.privateKey})
  if(slot!==group(scope)||!Array.isArray(rooms)||rooms.length>12)throw Error('학급 목록이 일치하지 않습니다.')
  return {rooms,revision:doc.revision}
 }
 async function provision(scope,head,count,progress=()=>{}){
  if(!Number.isInteger(count)||count<1||count>12)throw Error('학급 수를 확인하세요.')
  const {rooms,revision}=await readDirectory(scope,head)
  const store=directory(scope)
  const write=async version=>store.write(head.token,await seal({slot:group(scope),rooms},assignmentPublicKey),version)
  // Persist random initial credentials first, so a network interruption never
  // strands a half-created class. A retry picks up incomplete entries.
  while(rooms.length<count)rooms.push({prev:String(rooms.length+1),seed:random(),temp:random(),ready:false})
  if(rooms.every(room=>room.ready))return rooms
  const version=await write(revision)
  const queue=rooms.filter(r=>!r.ready)
  let complete=rooms.length-queue.length
  const failures=[]
  async function createNext(){
   while(queue.length){
    const entry=queue.shift(),room={...scope,prev:entry.prev}
    try{
     await unlockTeacher(room,entry.temp,entry.seed)
     const box=await mailbox(room,entry.seed,true)
     entry.uid=box.uid
     entry.ready=true
     progress(++complete,rooms.length)
    }catch(e){failures.push(entry.prev+'반 '+e.message)}
   }
  }
  await Promise.all(Array.from({length:3},createNext))
  await write(version)
  if(failures.length)throw Error(failures.join(' ')+' 다시 준비를 누르세요.')
  return rooms
 }
 async function parseBox(box,stored,privateKey){
  const {room}=box
  const access=privateKey?null:await classAccess(box.seed,stored.record.teacher.salt)
  const data=await unseal(stored.record,{access,privateKey})
  if(data.slot!==address(room)||!data.state?.room||String(data.state.room.grade).replace(/학년$/,'')!==room.grade||String(data.state.room.prev).replace(/반$/,'')!==room.prev)throw Error('저장된 학급이 일치하지 않습니다.')
  return data.state
 }
 async function teacher(room,pin,next){
  const identity=await unlockTeacher(room,pin)
  const box=await mailbox(room,identity.seed)
  const stored=await box.store.read(box.token)
  const session={identity,box,revision:stored?.revision||null,state:stored?await parseBox(box,stored):null,opened:Date.now()}
  if(next!==undefined){
   if(stored)throw Error('사용 중인 반입니다. 현재 학급 비밀번호로 입장하세요.')
   await changeClass(session,pin,next)
  }
  return session
 }
 async function submit(session,state){
  const {identity,box,revision}=session
  const check=await identity.store.read(identity.token)
  if(check?.revision!==identity.revision)throw Error('학급 비밀번호가 변경되었습니다. 새 비밀번호로 다시 입장하세요.')
  const access=await classAccess(box.seed)
  const data=await seal({slot:address(box.room),state},assignmentPublicKey,access)
  const updated=await box.store.write(box.token,data,revision)
  session.revision=updated
  return updated
 }
 async function changeClass(session,current,next){
  const room=session.box.room
  const owner=await unlockTeacher(room,current,false)
  if(owner.seed!==session.box.seed||owner.uid!==session.identity.uid)throw Error('학급 정보를 다시 확인하세요.')
  const email=emailFor('room',room)
  const password=await pinPassword(email,next)
  const pending=await protect(bytes.encode(owner.seed),next)
  const rev=await owner.store.write(owner.token,{active:owner.active,pending,started:Date.now()},owner.revision)
  const changed=await auth('update',{idToken:owner.token,password})
  if(changed?.localId!==owner.uid||!changed?.idToken)throw Error('새 비밀번호로 다시 입장하세요.')
  const revision=await owner.store.write(changed.idToken,{active:pending},rev)
  session.identity={...owner,token:changed.idToken,revision,active:pending}
 }
 async function readGrade(grouping,head,cache){
  const {rooms}=await readDirectory(grouping,head)
  const results=[],failures=[]
  const queue=rooms.filter(item=>item.ready)
  async function worker(){
   while(queue.length){
    const item=queue.shift()
    const room={...grouping,prev:item.prev},id=address(room)
    try{
     let slot=cache.get(id)
     if(!slot||slot.box.uid!==item.uid||Date.now()-slot.opened>3000000){
      const box=await mailbox(room,item.seed)
      if(item.uid!==box.uid)throw Error('학급 연결 정보가 일치하지 않습니다.')
      slot={box,opened:Date.now()}
      cache.set(id,slot)
     }
     const stored=await slot.box.store.read(slot.box.token)
     if(!stored)continue
     if(stored.revision!==slot.revision){
      slot.state=await parseBox(slot.box,stored,head.privateKey)
      slot.revision=stored.revision
     }
     results.push({room,state:structuredClone(slot.state),revision:slot.revision})
    }catch(e){cache.delete(id);failures.push({room,message:e.message})}
   }
  }
  await Promise.all(Array.from({length:Math.min(4,queue.length)},worker))
  return {rooms,items:results.sort((a,b)=>a.room.prev-b.room.prev),failures}
 }
 return {teacher,submit,changeClass,readGrade,provision}
}
