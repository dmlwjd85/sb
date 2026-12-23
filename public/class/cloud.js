import {criteria} from './criteria.js'
import {pack} from './authority.js'
import {separationNotices} from './entry.js'
import {duplicateNames,normName} from './engine.js'
import {applyDelta,alignDraft,roomDelta} from './shared-room.js'
import {openAssignment} from './assignment.js'
import {authRequest,signIn} from './firebase-auth.js'
import {directoryCards,originalInvitation,claim,schoolId,checkEntrance,createGate,openGate,disableGate,publish,publishAccess,findAccess} from './directory.js'
import {unpack} from './authority.js'
import {encode,protect,recover,classAccess,seal,unseal,rotateTeacherAccess} from './locked.js'
import {firestore} from './store.js'
import {staffCredentials,profileFor,publishProfile} from './campus.js'
import {assignmentPublicKey as originalKey} from './assignment-public.js'

export const sharedSchool=address=>String(address).match(/#school=([A-Za-z0-9_-]{32})$/)?.[1]
export const resetEnabled=true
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
// Old final submissions kept only the grade and class. When a head moved
// one back to draft, those two fields were copied without the year. Recover
// the year only from the authenticated mailbox slot, never from today's date.
export function restoreRoom(data,room){
 const slot=address(room)
 const matches=r=>r&&String(r.grade).trim().replace(/학년$/,'')===String(room.grade)&&
  String(r.prev).trim().replace(/반$/,'')===String(room.prev)&&
  (r.year===undefined||r.year===null||r.year===''||String(r.year)===String(room.year))
 if(data?.slot!==slot||!matches(data.state?.room))throw Error('저장된 학급이 일치하지 않습니다.')
 if(data.draft&&!matches(data.draft.state?.room))throw Error('중간 저장한 학급이 일치하지 않습니다.')
 const full={year:String(room.year),grade:String(room.grade),prev:String(room.prev)}
 data.state.room=full
 if(data.draft)data.draft.state.room={...full}
 return data
}
async function pinPassword(email,pin){
 if(typeof pin!=='string'||pin.length<4||pin.length>64||!pin.trim())throw Error('학급 비밀번호는 4~64자로 입력하세요.')
 const raw=await crypto.subtle.importKey('raw',bytes.encode(pin),'PBKDF2',false,['deriveBits'])
 const key=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:bytes.encode('sb-teacher-v3/'+email)},raw,256)
 return 'Sb1!'+encode(key)
}

// Each teacher and each private classroom mailbox has its own account.
// The school-wide registration address only allows posting sealed routes.
// Neither a classroom password nor a mailbox secret is derived from it.
export function classCloud(config,send=fetch){
 const assignmentPublicKey=config.publicKey||originalKey
 const prefix=config.tenant?'sb-'+config.tenant+'-':'sb-note-v3-'
 const emailFor=(area,room)=>prefix+(config.tenant?area.replace('teacher-','t'):area)+'-'+address(room)+'@school.invalid'
 const db=firestore(config,send)
 const auth=(method,body)=>authRequest(config.apiKey,method,{...body,returnSecureToken:true},send)
 async function account(email,password,create){
  const reg=create&&await auth('signUp',{email,password})
  const login=reg||await auth('signInWithPassword',{email,password})
  if(!login?.localId||!login?.idToken)return null
  return {token:login.idToken,uid:login.localId,created:!!reg}
 }
 const boxPassword=async seed=>'Sb1!'+await digest('box-auth/'+seed)
 async function mailbox(room,seed,create=false){
  const email=emailFor('box',room)
  const login=await account(email,await boxPassword(seed),create)
  if(!login)throw Object.assign(Error('학급 연결이 변경되었습니다. 담임 비밀번호로 다시 들어오세요.'),{notCurrent:true})
  return {...login,seed,room:{...room},store:db.owner(login.uid,'classNoteSubmission')}
 }
 async function unlockTeacher(room,pin,create=false,alias='',replacement=null){
  if(alias&&!/^[a-f0-9]{24}$/.test(alias))throw Error('학급 등록 정보를 확인하세요.')
  const email=emailFor(alias?'teacher-'+alias:'room',room)
  const login=await account(email,await pinPassword(email,pin),create)
  if(!login)throw Object.assign(Error(create?'이미 등록된 반입니다. 다시 열어 담임 비밀번호를 입력하세요.':'담임 비밀번호 또는 학년도·학년·반을 확인하세요.'),{badPin:true})
  if(replacement&&!login.created)throw Error('임시 비밀번호를 다시 발급하세요.')
  const store=db.owner(login.uid,'classNoteTeacher')
  const saved=await store.read(login.token)
  if(!saved){
   if(!create)throw Error('첫 저장이 끝나지 않았습니다. 같은 비밀번호로 다시 저장하세요.')
   const seed=replacement||random()
   const active=await protect(bytes.encode(seed),pin)
   const record={active,selfService:true,temporary:!!replacement}
   const revision=await store.write(login.token,record,null)
   return {...login,store,seed,revision,email,alias,...record}
  }
  const {record,revision}=saved
  for(const item of [record.active,record.pending]){
   if(!item)continue
   let seed
   try{seed=decode.decode(await recover(item,pin))}catch{continue}
   if(record.pending&&item===record.active&&Date.now()-record.started<60000)throw Error('비밀번호를 변경 중입니다. 잠시 후 다시 열어 주세요.')
   const selfService=!!record.selfService
   const temporary=!!record.temporary&&item===record.active
   const current=record.pending?await store.write(login.token,{active:item,selfService,temporary},revision):revision
   return {...login,store,seed,revision:current,active:item,selfService,email,alias,temporary}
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
  return {rooms,revision:doc.revision,record:doc.record}
 }
 // Only the head can issue the permanent school address. The registration
 // account contains no rosters and has no authority over a mailbox.
 async function registrar(code,create=false){
  const {email,password}=await staffCredentials(config,code)
  const login=await account(email,password,create)
  if(!login)throw Error('학교 공통 주소가 맞지 않습니다. 부장 선생님께 공통 주소를 확인하세요.')
  return {...login,opened:Date.now()}
 }
 async function school(head,create=false){
  if(head.school)return head.school
  const store=db.owner(config.uid,'classNoteSchool')
  const saved=await store.read(head.token)
  if(saved?.record){
   const info=await unseal(saved.record,{privateKey:head.privateKey})
   if(info.head!==config.uid||!info.uid||config.tenant&&info.code!==config.code)throw Error('학교 등록 정보를 확인하세요.')
   return head.school=info
  }
  if(config.tenant)throw Error('학교 등록 정보를 확인하세요.')
  if(!create)return null
  const code=random(24)
  const login=await registrar(code,true)
  const info={code,head:config.uid,uid:login.uid}
  try{await store.write(head.token,await seal(info,assignmentPublicKey),saved?.revision)}
  catch(e){if(e.conflict)return school(head);throw e}
  head.registrar=login
  return head.school=info
 }
 // Only the head can update the authoritative list. The staff account
 // gets a copy containing just the school label and available grades.
 async function headProfile(head){
  const info=await school(head)
  if(info?.profile)return info.profile
  const years=Array.from({length:6},(_,i)=>schoolYear()-3+i)
  const suffixes=years.flatMap(year=>Array.from({length:6},(_,i)=>year+'_'+(i+1)))
  const keys=await db.populated(config.uid,head.token,suffixes.map(v=>'classNoteGrade'+v))
  if(info){
   const user=await registrar(info.code)
   if(info.uid!==user.uid)throw Error('학교 등록 정보를 확인하세요.')
   keys.push(...await db.populated(user.uid,user.token,suffixes.map(v=>'classNoteRoutes'+v)))
  }
  return {name:'',groups:[...new Set(keys.map(v=>v.slice(-6).replace('_','-')))].sort().reverse()}
 }
 // Only a successful original head login can finish publishing the private
 // grade list and existing classroom routes. Never load student data here.
 async function originalLink(head){
  if(config.tenant||head.school?.gate)return null
  const id=await schoolId(config)
  return (await directoryCards(config,send)).find(c=>c.binding&&!c.removed&&c.cert.id===id)
 }
 async function configureSchool(head,label,groups,{invitation='',entrance='',binding=null}={}){
  const requested=profileFor(label,groups)
  const info=await school(head,true)
  const user=await registrar(info.code)
  if(info.uid!==user.uid)throw Error('학교 등록 정보를 확인하세요.')
  const store=db.owner(config.uid,'classNoteSchool')
  const saved=await store.read(head.token)
  const current=await unseal(saved.record,{privateKey:head.privateKey})
  if(current.head!==config.uid||current.code!==info.code||current.uid!==user.uid)throw Error('학교 등록 정보를 확인하세요.')
  const profile=profileFor(requested.name,[...current.profile?.groups||[],...requested.groups])
  if(current.grant&&current.grant.cert.name!==profile.name)throw Error('승인된 학교명은 변경할 수 없습니다.')
  if(entrance){
   checkEntrance(entrance)
   if(await signIn(config,entrance,send))throw Error('학교 첫 입장 비밀번호는 배정용 비밀번호와 다르게 정하세요.')
  }
  let approval
  if(binding&&!current.grant){
   if(binding.cert.name!==profile.name)throw Error('기존 학교의 등록명을 확인하세요.')
   approval=await originalInvitation(config,head,binding,send)
   current.grant=approval.grant
  }
  if(!current.grant&&(invitation||entrance)){
   if(!invitation||!entrance)throw Error('학교 검색을 켜려면 개설 코드와 첫 입장 비밀번호를 함께 입력하세요.')
   current.grant=(await claim(config,invitation,profile.name,await schoolId(config),send)).grant
  }
  const update={...current,profile}
  if(entrance){
   update.gate=await createGate(config,info.code,entrance,send)
   if(current.gate)update.retired=[...current.retired||[],current.gate]
  }
  if(update.gate)profile.gate=update.gate.id
  else if(update.grant&&!config.tenant)profile.listed=true
  await store.write(head.token,await seal(update,assignmentPublicKey),saved.revision)
  // Commit the binding first. If a connection drops, the head can retry
  // with the saved approval. This invitation only applies to this same ID.
  if(approval)await approval.consume().catch(()=>{})
  head.school=update
  head.registrar=user
  try{await publishProfile(db,user,info.code,config.uid,profile)}
  catch{throw Error('부장 화면에 저장했습니다. 담임 화면에 반영하려면 다시 저장하세요.')}
  config.profile=profile
  if(update.gate||profile.listed){
   for(const gate of update.retired||[])await disableGate(config,gate,send)
   if(update.retired?.length){
    const latest=await store.read(head.token)
    const snapshot=await unseal(latest.record,{privateKey:head.privateKey})
    if(snapshot.gate?.id!==update.gate.id)throw Error('다른 기기에서 학교 설정을 변경했습니다. 다시 입장하세요.')
    delete snapshot.retired
    await store.write(head.token,await seal(snapshot,assignmentPublicKey),latest.revision)
    head.school=snapshot
   }
   try{
    for(const slot of profile.groups){
     const [year,grade]=slot.split('-'),scope={year,grade}
     const {rooms}=await readDirectory(scope,head)
     const entries=[...rooms,...await discover(scope,head,rooms)]
     for(const item of entries)if(item.ready&&!item.reset)await publishAccess(config,slot+'-'+item.prev,info.code,item.seed,item.alias,send)
    }
    await publish(config,update,send)
   }catch{throw Error('학교 설정은 저장했습니다. 검색 반영을 위해 다시 저장하세요.')}
  }
  return profile
 }
 // Keep a private authoritative rubric and an encrypted staff copy per
 // academic year and grade. Saving a rubric never rewrites any classroom.
 const rubricStore=(id,scope)=>db.owner(id,'classNoteCriteria'+group(scope).replace('-','_'))
 async function headCriteria(scope,head){
  const saved=await rubricStore(config.uid,scope).read(head.token)
  if(!saved?.record)return criteria()
  const data=await unseal(saved.record,{privateKey:head.privateKey})
  if(data.group!==group(scope)||data.uid!==config.uid)throw Error('분류 항목의 학년을 확인하세요.')
  return criteria(data.criteria)
 }
 async function teacherCriteria(scope,user,code){
  if(!user||!code)return criteria()
  const saved=await rubricStore(user.uid,scope).read(user.token)
  if(!saved?.record)return criteria()
  const data=await unpack(saved.record,code)
  if(data.group!==group(scope)||data.uid!==config.uid)throw Error('공유된 분류 설정을 확인하세요.')
  return criteria(data.criteria)
 }
 async function setCriteria(scope,head,input){
  const info=await school(head)
  assertGrade(scope,info.profile)
  const user=await registrar(info.code)
  if(user.uid!==info.uid)throw Error('등록된 학교를 확인하세요.')
  const setting=criteria(input),store=rubricStore(config.uid,scope)
  const saved=await store.read(head.token)
  const before=saved?.record&&await unseal(saved.record,{privateKey:head.privateKey})
  if((before?.criteria?.version||'')!==setting.version)throw Error('다른 기기에서 분류 항목을 변경했습니다. 다시 입장해 확인하세요.')
  setting.version=crypto.randomUUID()
  const data={criteria:setting,group:group(scope),uid:config.uid}
  const shared=rubricStore(user.uid,scope)
  const encrypted=await pack(data,info.code)
  await store.write(head.token,await seal(data,assignmentPublicKey),saved?.revision)
  // The shared owner also receives teacher submissions. Retry unrelated
  // concurrent changes but never publish a superseded revision.
  for(let n=0;n<4;n++){
   try{
    const prior=await shared.read(user.token)
    if((await headCriteria(scope,head)).version!==setting.version)throw Error('분류 설정이 바뀌었습니다.')
    await shared.write(user.token,encrypted,prior?.revision)
    return setting
   }catch(e){
    if(!e.conflict||n===3)throw Object.assign(Error('부장 설정은 저장했습니다. 담임에게 공유하려면 분류 설정에서 다시 저장하세요.'),{setting})
   }
  }
 }
 function assertGrade(scope,profile){
  if((config.tenant||profile?.name)&&!profile?.groups?.includes(group(scope)))throw Error('부장 선생님이 먼저 해당 학년을 개설해야 합니다. 학교 공통 주소를 다시 열어 주세요.')
 }
 const routeField=scope=>'classNoteRoutes'+group(scope).replace('-','_')
 const registrations=(scope,user)=>db.owner(user.uid,routeField(scope))
 const raw=record=>record?JSON.stringify(record):''
 function watchTargets(teacher,head,scope,cache){
  if(!config.tenant)return []
  const boxTarget=({box,watched})=>({
   uid:box.uid,field:'classNoteSubmission',value:watched||'',
   credentials:async()=>({email:emailFor('box',box.room),password:await boxPassword(box.seed)})
  })
  if(teacher?.box)return [boxTarget(teacher)]
  if(!head?.registrar||head.school?.code!==config.code)return []
  return [
   {uid:head.registrar.uid,field:routeField(scope),value:head.routes||'',credentials:()=>staffCredentials(config,config.code)},
   ...[...cache.values()].filter(slot=>group(slot.box.room)===group(scope)).map(boxTarget)
  ]
 }
 // Read count-only updates from older clients during the transition.
 const progressStore=(room,user)=>db.owner(user.uid,'classNoteProgress'+group(room).replace('-','_'))
 async function registered(room,code){
  address(room)
  const user=await registrar(code)
  return !!(await registrations(room,user).read(user.token))?.record?.[room.prev]
 }

 async function progressList(scope,head){
  const info=await school(head)
  if(!info)return {}
  if(!head.registrar||Date.now()-head.registrar.opened>3000000)head.registrar=await registrar(info.code)
  if(head.registrar.uid!==info.uid)throw Error('학교 등록 정보를 확인하세요.')
  const saved=await progressStore(scope,head.registrar).read(head.registrar.token)
  const list={}
  for(const [prev,record] of Object.entries(saved?.record||{})){
   try{
    const value=await unseal(record,{privateKey:head.privateKey})
    if(value.slot===address({...scope,prev})&&Number.isInteger(value.count)&&value.count>=0&&value.count<=3000&&Number.isFinite(value.stamp))list[prev]={count:value.count,stamp:value.stamp}
   }catch{continue}
  }
  return list
 }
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
   if(routes[room.prev])throw Error('이미 등록한 반입니다. 기존 반 연결을 이용하세요.')
   try{
    await store.write(user.token,{...routes,[room.prev]:{uid,ticket}},prior?.revision)
    return
   }catch(e){
    if(!e.conflict||attempt===11)throw e
    await new Promise(resolve=>setTimeout(resolve,80+Math.random()*260))
   }
  }
 }
 async function searchPassword(card,room,password){
  const slot=address(room)
  const record=await findAccess(config,card,slot,send)
  if(!record?.door)throw Error('아직 연결되지 않은 반입니다. 처음이라면 ‘첫 입장’을 선택하세요.')
  let credential=await credentialFor(room,password),identity
  try{identity=await unlockTeacher(room,credential,false,record.alias)}
  catch(e){
   if(!e.badPin)throw e
   identity=await unlockTeacher(room,password,false,record.alias)
   credential=password
  }
  const door=await unpack(record.door,identity.seed)
  if(door.slot!==slot||door.id!==card.cert.id)throw Error('학교와 반을 확인하세요.')
  return {code:door.code,credential}
 }
 let admitted
 async function admit(room,code,entrance){
  if(!config.profile?.gate)return
  const id=await schoolId(config)
  if(await openGate(config,{gate:config.profile.gate,cert:{id}},entrance,send)!==code)throw Error('소속 학교를 확인하세요.')
  admitted={slot:address(room),code,gate:config.profile.gate}
 }
 async function register(room,pin,code,temporary=false){
  address(room)
  assertGrade(room,config.profile)
  const user=await registrar(code)
  if(config.profile?.gate&&!temporary){
   if(admitted?.slot!==address(room)||admitted.code!==code||admitted.gate!==config.profile.gate)throw Error('학교 첫 입장 비밀번호를 먼저 확인하세요.')
  }
  const identity=await unlockTeacher(room,pin,true,'',temporary?random():null)
  const box=await mailbox(room,identity.seed,true)
  const prior=await box.store.read(box.token)
  if(prior?.record)throw Error('이미 저장된 명단이 있습니다. 덮어쓰지 않았습니다. 저장한 반을 열어 수정하세요.')
  const session={identity,box,registrar:user,revision:prior?.revision||null,state:null,opened:Date.now()}
  if(config.profile?.gate||config.profile?.listed)await publishAccess(config,address(room),code,box.seed,identity.alias,send)
  await registerRoute(session,user)
  admitted=null
  session.criteria=await teacherCriteria(room,user,code)
  return session
 }
 async function discover(scope,head,rooms){
  const info=await school(head)
  if(!info)return []
  if(!head.registrar||Date.now()-head.registrar.opened>3000000)head.registrar=await registrar(info.code)
  const user=head.registrar
  if(user.uid!==info.uid)throw Error('학교 등록 정보를 확인하세요.')
  const source=await registrations(scope,user).read(user.token)
  head.routes=raw(source?.record)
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
  return restoreRoom(data,room)
 }
 async function teacher(room,pin,next,code){
  const user=code?await registrar(code):null
  const alias=user?(await loginNotice(room,user).read(user.token))?.record?.alias||'':''
  const identity=await unlockTeacher(room,pin,false,alias)
  if(identity.temporary&&next===undefined)return {temporary:true}
  const box=await mailbox(room,identity.seed)
  const stored=await box.store.read(box.token)
  if(stored&&!stored.record)throw Object.assign(Error('저장한 학급 명단이 없습니다.'),{cleared:true})
  if(stored&&(stored.record.alias||'')!==alias)throw Error('학교 공통 주소에서 담임 비밀번호로 다시 들어오세요.')
  if(!stored&&identity.selfService&&!pin.startsWith('p1:'))throw Error('첫 저장이 끝나지 않았습니다. 처음 입력한 기기에서 다시 저장하세요.')
  const data=stored?await parseBox(box,stored):{}
  const session={identity,box,registrar:user,watched:raw(stored?.record),revision:stored?.revision||null,state:data.state,draft:data.draft,incoming:data.incoming||[],incomingTogether:data.incomingTogether||[],namesakes:data.namesakes||[],actor:data.actor,summary:data.summary,opened:Date.now()}
  if(next!==undefined){
   if(stored&&!identity.temporary)throw Error('사용 중인 반입니다. 현재 학급 비밀번호로 입장하세요.')
   await changeClass(session,pin,next)
  }
  session.criteria=await teacherCriteria(room,user,code)
  return session
 }
 // The browser retains only a school- and class-specific credential in
 // encrypted device storage. Never put a teacher's chosen password in a draft.
 async function credentialFor(room,password){
  if(!password||password!==password.trim())throw Error('비밀번호는 앞뒤 공백 없이 입력하세요.')
  return 'p1:'+await pinPassword('device/'+config.uid+'/'+address(room),password)
 }
 async function passwordLogin(room,password,code){
  let credential=await credentialFor(room,password),auth
  try{auth=await teacher(room,credential,undefined,code)}
  catch(e){
   if(!e.badPin)throw e
   // Support classes registered with a user password before device codes.
   auth=await teacher(room,password,undefined,code)
   credential=password
  }
  return {credential,auth}
 }
 // An opaque wake-up marker lets the head check one masked field instead
 // of polling every class at high frequency. No names or rooms in the marker.
 const pulse=user=>db.owner(user.uid,'classNoteWake')
 function signal(user){
  if(!config.tenant&&user)pulse(user).write(user.token,random(12),null,{existing:true}).catch(()=>{})
 }
 async function gradeTick(head){
  const user=head.registrar
  if(!user)return null
  return (await pulse(user).read(user.token))?.revision||null
 }
 async function readTeacher(session){
  const {box,identity}=session
  if(await box.store.version(box.token)===session.revision)return null
  const stored=await box.store.read(box.token)
  if(stored&&!stored.record)throw Object.assign(Error('저장한 학급 명단이 없습니다.'),{cleared:true})
  if(!stored||stored.revision===session.revision)return null
  if((stored.record.alias||'')!==identity.alias)throw Error('기기 연결이 변경되었습니다. 다시 연결하세요.')
  const {state,draft,actor,summary,incoming=[],incomingTogether=[],namesakes=[]}=await parseBox(box,stored)
  return {...session,state,draft,actor,summary,incoming,incomingTogether,namesakes,watched:raw(stored.record),revision:stored.revision}
 }
 async function editRoom(room,delta,head,cache){
  const slot=cache.get(address(room))
  if(!slot||address(slot.box.room)!==address(room))throw Error('학급 연결을 새로고침한 후 다시 시도하세요.')
  const {box}=slot
  const access=slot.access??=await classAccess(box.seed)
  for(let i=0;i<5;i++){
   const saved=await box.store.read(box.token)
   if(!saved?.record)throw Error('수합된 학급을 찾을 수 없습니다.')
   if((saved.record.alias||'')!==slot.alias)throw Error('학급 연결이 변경되었습니다. 새로고침하세요.')
   const latest=await parseBox(box,saved,head.privateKey)
   // A status change must never replace a teacher's unfinished editor or
   // approve a newer revision than the one the head actually reviewed.
   const marking=typeof delta.submitted==='boolean'
   if(marking&&delta.revision!==(saved.record.submitted||saved.revision))throw Error('학급 저장본이 바뀌었습니다. 새로고침 후 내용을 확인하세요.')
   const state=marking?latest.state:applyDelta(latest.state,delta,room)
   const draft=marking?{...latest.draft,state:latest.draft?.state||state,id:crypto.randomUUID(),stamp:Date.now(),submittedByHead:delta.submitted}:alignDraft(latest.draft,latest.state,state,room)
   restoreRoom({slot:latest.slot,state,draft},room)
   const summary=delta.summary
   const record=await seal({...latest,state,draft,actor:'head',summary},assignmentPublicKey,access)
   if(saved.record.alias)record.alias=saved.record.alias
   try{
    const revision=await box.store.write(box.token,record,saved.revision)
    signal(head.registrar)
    return {room,state,revision,draft:!!draft&&!draft.submittedByHead,notice:latest.notice||'',actor:'head',summary}
   }catch(e){if(!e.conflict||i===4)throw e}
  }
 }
 async function submit(session,state,draft=null,notice='',actor='teacher'){
  const {identity,box,revision}=session
  const check=await identity.store.read(identity.token)
  if(check?.revision!==identity.revision)throw Error('학급 비밀번호가 변경되었습니다. 새 비밀번호로 다시 입장하세요.')
  const slot=address(box.room)
  state={...state}
  restoreRoom({slot,state,draft},box.room)
  const access=session.access??=await classAccess(box.seed)
  const summary=session.state?roomDelta(session.state,state).summary:'명단 '+state.people.length+'명'
  const data=await seal({slot,state,draft,notice,actor,summary,incoming:session.incoming||[],incomingTogether:session.incomingTogether||[],namesakes:session.namesakes||[]},assignmentPublicKey,access)
  if(identity.alias)data.alias=identity.alias
  const updated=await box.store.write(box.token,data,revision)
  Object.assign(session,{revision:updated,watched:raw(data),state,draft,actor,summary})
  signal(session.registrar)
  return updated
 }
 async function changeClass(session,current,next){
  const room=session.box.room
  if(next===current)throw Error('기존 비밀번호와 다른 새 비밀번호를 입력하세요.')
  const owner=await unlockTeacher(room,current,false,session.identity.alias)
  if(owner.revision!==session.identity.revision)throw Error('비밀번호가 변경되었습니다. 다시 입장하세요.')
  if(owner.seed!==session.box.seed||owner.uid!==session.identity.uid)throw Error('학급 정보를 다시 확인하세요.')
  const password=await pinPassword(owner.email,next)
  const pending=await protect(bytes.encode(owner.seed),next)
  const rev=await owner.store.write(owner.token,{active:owner.active,selfService:owner.selfService,temporary:owner.temporary,pending,started:Date.now()},owner.revision)
  const changed=await auth('update',{idToken:owner.token,password})
  if(changed?.localId!==owner.uid||!changed?.idToken)throw Error('새 비밀번호로 다시 입장하세요.')
  const revision=await owner.store.write(changed.idToken,{active:pending,selfService:owner.selfService},rev)
  session.identity={...owner,token:changed.idToken,revision,active:pending,temporary:false}
 }
 // Only an opaque sign-in alias (never the PIN, roster or mailbox key) is
 // published to the school. The private head directory remains authoritative.
 const loginNotice=(room,user)=>db.owner(user.uid,'classNoteLogin'+address(room).replaceAll('-','_'))
 async function publishAlias(room,head,alias){
  const info=await school(head)
  if(!info)throw Error('학교 공통 주소를 먼저 발급하세요.')
  const user=await registrar(info.code)
  if(user.uid!==info.uid)throw Error('학교 등록 정보를 확인하세요.')
  const store=loginNotice(room,user)
  for(let i=0;i<6;i++){
   const current=await store.read(user.token)
   if(current?.record?.alias===alias)return
   try{await store.write(user.token,{alias},current?.revision);return}
   catch(e){if(!e.conflict||i===5)throw e}
  }
 }
 const writeDirectory=async (room,head,rooms,rev)=>directory(room).write(head.token,
  await seal({slot:group(room),rooms},assignmentPublicKey),rev)

 // Stage the new secret in the head's private directory before changing
 // authentication. A dropped connection can resume with either mailbox login.
 async function finishReset(room,head,entry,previous){
  const {alias,seed}=entry.reset
  let box
  if(!previous){
   try{box=await mailbox(room,seed)}catch(e){if(!e.notCurrent)throw e}
  }
  if(!box){
   const old=previous||await mailbox(room,entry.seed)
   if(old.uid!==entry.uid)throw Error('초기화 대상 학급을 확인하세요.')
   const updated=await auth('update',{idToken:old.token,password:await boxPassword(seed)})
   if(updated?.localId!==entry.uid)throw Error('초기화 결과를 확인할 수 없습니다.')
   box=await mailbox(room,seed)
  }
  if(box.uid!==entry.uid)throw Error('학급 등록 정보를 확인하세요.')
  // A password change must not count as a new roster submission. Use the
  // actual Firestore revision for writes, the original one for inbox updates.
  for(let i=0;i<4;i++){
   const saved=await box.store.read(box.token)
   if(!saved?.record)throw Error('저장한 학급 명단이 없습니다.')
   if(saved.record.alias===alias)break
   if((saved.record.alias||'')!==(entry.alias||''))throw Error('다른 기기에서 비밀번호를 변경했습니다.')
   await parseBox(box,saved,head.privateKey)
   const record=await rotateTeacherAccess(saved.record,head.privateKey,await classAccess(seed))
   record.alias=alias
   record.submitted=saved.record.submitted||saved.revision
   await parseBox(box,{record})
   try{await box.store.write(box.token,record,saved.revision);break}
   catch(e){if(!e.conflict||i===3)throw e}
  }
  await publishAlias(room,head,alias)
  if(head.school?.gate||head.school?.profile?.listed)await publishAccess(config,address(room),head.school.code,seed,alias,send)
  for(let i=0;i<5;i++){
   const {rooms,revision}=await readDirectory(room,head)
   const item=rooms.find(r=>r.prev===room.prev)
   if(item?.alias===alias&&!item.reset)return
   if(item?.reset?.alias!==alias)throw Error('다른 기기에서 비밀번호를 변경했습니다.')
   Object.assign(item,{alias,seed})
   delete item.reset
   delete item.temp
   try{await writeDirectory(room,head,rooms,revision);return}
   catch(e){if(!e.conflict||i===4)throw e}
  }
 }
 async function resetTeacher(room,headPin,temporary){
  address(room)
  const head=await openAssignment(config,headPin,undefined,send)
  if(!head)throw Error('배정용 비밀번호가 맞지 않습니다.')
  const {rooms,revision}=await readDirectory(room,head)
  const item=rooms.find(r=>r.prev===room.prev&&r.ready)
  if(!item||item.reset)throw Error('저장 현황을 새로고침한 뒤 다시 시도하세요.')
  const box=await mailbox(room,item.seed)
  if(box.uid!==item.uid)throw Error('초기화 대상 학급을 다시 확인하세요.')
  const saved=await box.store.read(box.token)
  if(!saved?.record)throw Error('저장한 학급 명단이 없습니다.')
  await parseBox(box,saved,head.privateKey)
  if(!await school(head))throw Error('학교 공통 주소를 먼저 발급하세요.')
  if(!temporary?.startsWith('p1:'))throw Error('담임 임시 비밀번호를 설정하세요.')
  const pin=temporary,seed=random()
  const alias=Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
  await unlockTeacher(room,pin,true,alias,seed)
  item.reset={alias,seed}
  await writeDirectory(room,head,rooms,revision)
  try{await finishReset(room,head,item,box)}
  catch{throw Error('초기화 도중 연결이 끊겼거나 다른 기기에서 변경했습니다. 창을 닫고 저장 현황을 새로고침한 뒤 임시 비밀번호를 다시 발급하세요.')}
  return pin
 }
 // Route only resolved pairs through each recipient's existing encrypted
 // mailbox. Keep the teacher's original save time, draft and submission state.
 // A concurrent write invalidates this snapshot. Never reapply a stale list.
 async function deliverNotices(scope,items,cache){
  // Older clients interpret every entry in incoming as a separation.
  const incoming=separationNotices(scope,items)
  const together=separationNotices(scope,items,true)
  const duplicates=duplicateNames(items.flatMap(item=>item.state.people))
  for(const {room,revision,state} of items){
   const slot=cache.get(address(room)),notes=incoming.get(room.prev),withNotes=together.get(room.prev)
   // Send only identifiers of this classroom's own namesakes. An automatic
   // duplicate-name flag does not disclose another pupil's identity.
   const namesakes=state.people.filter(p=>duplicates.has(normName(p))).map(p=>({id:p.id,name:p.name}))
   if(!slot?.snapshot||JSON.stringify(slot.snapshot.incoming||[])===JSON.stringify(notes)&&
      JSON.stringify(slot.snapshot.incomingTogether||[])===JSON.stringify(withNotes)&&
      JSON.stringify(slot.snapshot.namesakes||[])===JSON.stringify(namesakes))continue
   const {box,revision:base,snapshot,alias}=slot
   const access=slot.access??=await classAccess(box.seed)
   const data={...snapshot,incoming:notes,incomingTogether:withNotes,namesakes}
   const record=await seal(data,assignmentPublicKey,access)
   record.submitted=revision
   if(alias)record.alias=alias
   const updated=await box.store.write(box.token,record,base)
   slot.revision=updated
   slot.watched=raw(record)
   slot.snapshot=data
  }
 }
 async function readGrade(grouping,head,cache,changed=null){
  if(config.tenant||head.school?.profile)assertGrade(grouping,(await school(head))?.profile)
  let {rooms,revision}=await readDirectory(grouping,head)
  if(rooms.some(r=>r.reset)){
   for(const entry of rooms.filter(r=>r.reset))await finishReset({...grouping,prev:entry.prev},head,entry)
   const fresh=await readDirectory(grouping,head)
   rooms=fresh.rooms;revision=fresh.revision
  }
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
     const cached=slot.snapshot&&changed&&!changed.has(item.uid)
     const stored=cached?null:await slot.box.store.read(slot.box.token)
     if(!cached&&!stored?.record){cache.delete(id);continue}
     if(stored&&stored.revision!==slot.revision){
      const data=await parseBox(slot.box,stored,head.privateKey)
      slot.watched=raw(stored.record)
      slot.submitted=stored.record.submitted||stored.revision
      slot.alias=stored.record.alias||''
      slot.snapshot=data
      slot.state=data.state
      slot.draft=!!data.draft&&!data.draft.submittedByHead
      slot.notice=data.notice||''
      slot.actor=data.actor||'teacher'
      slot.summary=data.summary||''
      slot.revision=stored.revision
     }
     results.push({room,actor:slot.actor,summary:slot.summary,state:structuredClone(slot.state),draft:slot.draft,notice:slot.notice,revision:slot.submitted})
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
  if(!discoveryError&&!failures.length){
   try{await deliverNotices(grouping,results,cache)}
   catch(e){discoveryError=e.conflict?'학급 수정 중 · 다른 반 분리 알림을 다시 확인합니다.':'다른 반 분리 알림 대기 · '+e.message}
  }
  let progress={}
  try{if(!config.tenant)progress=await progressList(grouping,head)}catch{discoveryError+=' 진행 현황을 불러오지 못했습니다.'}
  return {progress,message:discoveryError,rooms:combined.map(({prev,ready})=>({prev,ready})),items:results.sort((a,b)=>a.room.prev-b.room.prev),failures}
 }
 // Keep the private directory until every preceding field has been checked.
 // In particular, newly discovered rooms may only be reachable via routes.
 async function purgeGrade(target,headPin,options={}){
  const scope={year:String(target.year),grade:String(target.grade)}
  const suffix=group(scope).replace('-','_')
  const head=await openAssignment(config,headPin,undefined,send)
  if(!head)throw Error('배정용 비밀번호가 맞지 않습니다.')
  const info=await school(head)
  if(info)assertGrade(scope,info.profile)
  const {rooms,record}=await readDirectory(scope,head)
  const extra=info?await discover(scope,head,rooms):[]
  const entries=[...rooms,...extra].sort((a,b)=>a.prev-b.prev)
  if(entries.some(r=>r.reset))throw Error('담임 비밀번호 초기화가 진행 중입니다. 저장 현황을 새로고침한 뒤 다시 시도하세요.')
  const skipped={status:'skipped'}
  const registrar={routes:skipped,progress:skipped,login:[]}
  const result={rooms:[],registrar,work:skipped,directory:skipped,criteria:[],verified:false}
  let failed=false
  function failure(e){
   failed=true
   return {status:'failed',message:e.message}
  }
  const unchanged=expected=>value=>{
   if(raw(value)!==expected)throw Error('저장 현황을 새로고침한 뒤 다시 시도하세요.')
  }
  async function remove(store,user,guard){
   try{
    const deleted=await store.clear(user.token,guard)
    if((await store.read(user.token))?.record!=null)throw Error('삭제를 확인하지 못했습니다.')
    return {status:deleted?'deleted':'none'}
   }catch(e){return failure(e)}
  }
  for(const entry of entries){
   const prev=entry.prev
   let status={status:'none'}
   try{
    const room={...scope,prev}
    address(room)
    if(entry.invalid||entry.ready&&!entry.seed)throw Error('등록 내용을 확인할 수 없습니다.')
    if(entry.ready){
     const box=await mailbox(room,entry.seed)
     if(box.uid!==entry.uid)throw Error('학급 연결 정보가 일치하지 않습니다.')
     status=await remove(box.store,box)
    }
   }catch(e){status=failure(e)}
   result.rooms.push({prev,...status})
  }
  if(failed)return result
  const user=head.registrar
  if(user){
   registrar.routes=await remove(registrations(scope,user),user,unchanged(head.routes))
   if(failed)return result
   registrar.progress=await remove(progressStore(scope,user),user)
   // These fields share a document revision. Clear them in sequence.
   for(let i=1;i<=12;i++){
    const prev=String(i)
    registrar.login.push({prev,...await remove(loginNotice({...scope,prev},user),user)})
   }
  }
  // Same field name as head-sync.js.
  result.work=await remove(db.owner(config.uid,'classNoteWork'+suffix),head)
  if(options.criteria===true){
   result.criteria.push(await remove(rubricStore(config.uid,scope),head))
   if(user)result.criteria.push(await remove(rubricStore(user.uid,scope),user))
  }
  if(!failed)result.directory=await remove(directory(scope),head,unchanged(raw(record)))
  result.verified=!failed
  return result
 }
 return {purgeGrade,headCriteria,setCriteria,teacherCriteria,admit,searchPassword,credentialFor,passwordLogin,originalLink,configureSchool,headProfile,watchTargets,teacher,submit,readTeacher,editRoom,gradeTick,changeClass,readGrade,register,school,resetTeacher,registered}
}
