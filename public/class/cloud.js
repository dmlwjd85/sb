import {authRequest} from './firebase-auth.js'
import {encode,protect,recover,classAccess,seal,unseal} from './locked.js'
import {firestore} from './store.js'
import {assignmentPublicKey} from './assignment-public.js'

export const sharedSchool=address=>String(address).match(/#school=([A-Za-z0-9_-]{32})$/)?.[1]
const bytes=new TextEncoder()
const decode=new TextDecoder()
const random=(size=32)=>encode(crypto.getRandomValues(new Uint8Array(size))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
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

// Each teacher and each private classroom mailbox has its own account.
// The school-wide registration address only allows posting sealed routes.
// Neither a classroom password nor a mailbox secret is derived from it.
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
 async function unlockTeacher(room,pin,create=false){
  const email=emailFor('room',room)
  const login=await account(email,await pinPassword(email,pin),create)
  if(!login)throw Error(create?'이미 등록한 반입니다. 저장한 학급 비밀번호로 다시 열어 주세요.':'학급 비밀번호 또는 학년도·학년·반을 확인하세요.')
  const store=db.owner(login.uid,'classNoteTeacher')
  const saved=await store.read(login.token)
  if(!saved){
   if(!create)throw Error('첫 저장이 끝나지 않았습니다. 같은 비밀번호로 다시 저장하세요.')
   const seed=random()
   const active=await protect(bytes.encode(seed),pin)
   const revision=await store.write(login.token,{active,selfService:true},null)
   return {...login,store,seed,revision,active,selfService:true}
  }
  const {record,revision}=saved
  for(const item of [record.active,record.pending]){
   if(!item)continue
   let seed
   try{seed=decode.decode(await recover(item,pin))}catch{continue}
   if(record.pending&&item===record.active&&Date.now()-record.started<60000)throw Error('비밀번호를 변경 중입니다. 잠시 후 다시 열어 주세요.')
   const selfService=!!record.selfService
   const current=record.pending?await store.write(login.token,{active:item,selfService},revision):revision
   return {...login,store,seed,revision:current,active:item,selfService}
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
 // Only the head can issue the permanent school address. The registration
 // account contains no rosters and has no authority over a mailbox.
 async function registrar(code,create=false){
  if(!/^[A-Za-z0-9_-]{32}$/.test(code||''))throw Error('교직원 공통 주소를 확인하세요.')
  const id=(await digest('school-name/'+config.uid+'/'+code)).replace(/[^a-zA-Z0-9]/g,'').slice(0,25)
  const login=await account('sb-school-'+id+'@school.invalid','Sb1!'+await digest('school-registration/'+code),create)
  if(!login)throw Error('학교 공통 주소가 맞지 않습니다. 부장 선생님께 공통 주소를 확인하세요.')
  return {...login,opened:Date.now()}
 }
 async function school(head,create=false){
  if(head.school)return head.school
  const store=db.owner(config.uid,'classNoteSchool')
  const saved=await store.read(head.token)
  if(saved?.record){
   const info=await unseal(saved.record,{privateKey:head.privateKey})
   if(info.head!==config.uid||!info.uid)throw Error('학교 등록 정보를 확인하세요.')
   return head.school=info
  }
  if(!create)return null
  const code=random(24)
  const login=await registrar(code,true)
  const info={code,head:config.uid,uid:login.uid}
  try{await store.write(head.token,await seal(info,assignmentPublicKey),saved?.revision)}
  catch(e){if(e.conflict)return school(head);throw e}
  head.registrar=login
  return head.school=info
 }
 const registrations=(scope,user)=>db.owner(user.uid,'classNoteRoutes'+group(scope).replace('-','_'))
 async function registerRoute(session,user){
  const {room,seed,uid}=session.box
  const store=registrations(room,user)
  const ticket=await seal({slot:address(room),uid,seed},assignmentPublicKey)
  // A single grade can be submitted by several teachers at once. Retry only
  // with fresh, non-overlapping data. Never replace a different registration.
  for(let attempt=0;attempt<12;attempt++){
   const prior=await store.read(user.token)
   const routes=prior?.record||{}
   if(routes[room.prev]?.uid===uid)return
   if(routes[room.prev])throw Error('이미 등록한 반입니다. 저장한 반 열기에서 학급 비밀번호를 입력하세요.')
   try{
    await store.write(user.token,{...routes,[room.prev]:{uid,ticket}},prior?.revision)
    return
   }catch(e){
    if(!e.conflict||attempt===11)throw e
    await new Promise(resolve=>setTimeout(resolve,80+Math.random()*260))
   }
  }
 }
 async function register(room,pin,code){
  address(room)
  const user=await registrar(code)
  const identity=await unlockTeacher(room,pin,true)
  const box=await mailbox(room,identity.seed,true)
  if(await box.store.read(box.token))throw Error('이미 저장된 명단이 있습니다. 덮어쓰지 않았습니다. 저장한 반을 열어 수정하세요.')
  const session={identity,box,revision:null,state:null,opened:Date.now()}
  await registerRoute(session,user)
  return session
 }
 async function discover(scope,head,rooms){
  const info=await school(head)
  if(!info)return []
  if(!head.registrar||Date.now()-head.registrar.opened>3000000)head.registrar=await registrar(info.code)
  const user=head.registrar
  if(user.uid!==info.uid)throw Error('학교 등록 정보를 확인하세요.')
  const source=await registrations(scope,user).read(user.token)
  const extra=[]
  for(const [prev,entry] of Object.entries(source?.record||{})){
   if(!/^([1-9]|1[0-2])$/.test(prev)||rooms.some(r=>r.prev===prev))continue
   try{
    const data=await unseal(entry.ticket,{privateKey:head.privateKey})
    if(data.slot!==address({...scope,prev})||data.uid!==entry.uid||typeof data.seed!=='string')throw Error()
    extra.push({prev,uid:data.uid,seed:data.seed,ready:true})
   }catch{extra.push({prev,invalid:true})}
  }
  return extra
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
  if(!stored&&identity.selfService)throw Error('첫 제출이 완료되지 않았습니다. 공통 주소에서 바로 입력을 선택하고 처음 정한 비밀번호로 다시 저장하세요.')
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
  const rev=await owner.store.write(owner.token,{active:owner.active,selfService:owner.selfService,pending,started:Date.now()},owner.revision)
  const changed=await auth('update',{idToken:owner.token,password})
  if(changed?.localId!==owner.uid||!changed?.idToken)throw Error('새 비밀번호로 다시 입장하세요.')
  const revision=await owner.store.write(changed.idToken,{active:pending,selfService:owner.selfService},rev)
  session.identity={...owner,token:changed.idToken,revision,active:pending}
 }
 async function readGrade(grouping,head,cache){
  const {rooms,revision}=await readDirectory(grouping,head)
  let extra=[],discoveryError=''
  try{extra=await discover(grouping,head,rooms)}
  catch(e){
   if(!rooms.length||e.authError)throw e
   discoveryError='새로 등록된 반을 확인하지 못했습니다. '+e.message
  }
  const combined=[...rooms,...extra].sort((a,b)=>a.prev-b.prev)
  const results=[],failures=[]
  const queue=combined.filter(item=>item.ready||item.invalid)
  async function worker(){
   while(queue.length){
    const item=queue.shift()
    const room={...grouping,prev:item.prev},id=address(room)
    try{
     if(item.invalid)throw Error('등록 내용을 확인할 수 없습니다.')
     let slot=cache.get(id)
     if(!slot||slot.box.uid!==item.uid||slot.box.seed!==item.seed||Date.now()-slot.opened>3000000){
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
  // Pin verified routes in the head's private directory. Once registered,
  // the school address cannot re-route that class or open its submissions.
  const checked=extra.filter(item=>results.some(r=>r.room.prev===item.prev))
  if(checked.length){
   const sealed=await seal({slot:group(grouping),rooms:[...rooms,...checked]},assignmentPublicKey)
   try{await directory(grouping).write(head.token,sealed,revision)}
   catch(e){if(!e.conflict)throw e}
  }
  return {message:discoveryError,rooms:combined.map(({prev,ready})=>({prev,ready})),items:results.sort((a,b)=>a.room.prev-b.room.prev),failures}
 }
 return {teacher,submit,changeClass,readGrade,register,school}
}
