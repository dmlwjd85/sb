import {certifyNew} from './shared-opening.js'
// The private staff address is never included in a search result.
// Bind the school's name, unique namespace and encryption key to that address
// so a writer to the staff account cannot substitute a different recipient.
import {authRequest,passwordFor} from './firebase-auth.js'
import {encode,generateKeys,protect,recover,seal} from './locked.js'
import {firestore} from './store.js'
import {claim,checkEntrance,checkNewName,createGate,publish} from './directory.js'

const utf8=new TextEncoder()
const digest=async text=>encode(await crypto.subtle.digest('SHA-256',utf8.encode(text)))
const urlSafe=value=>value.replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const validCode=code=>typeof code==='string'&&/^[A-Za-z0-9_-]{32}$/.test(code)
const invalid=()=>Error('학교 공통 주소를 확인하세요. 학교에서 받은 주소 전체를 다시 붙여 넣어 주세요.')
const emailFor=tenant=>'sb-campus-'+tenant+'@school.invalid'
const fingerprint=async ({tenant,uid,name,publicKey})=>urlSafe(await digest(JSON.stringify(['school-v1',tenant,uid,name,publicKey]))).slice(0,32)
const configFor=(base,info,code)=>({...base,uid:info.uid,email:emailFor(info.tenant),tenant:info.tenant,name:info.name,publicKey:info.publicKey,code})

export function campusCode(value){
 const code=String(value).trim().match(/^(?:[^#]*#campus=)?([A-Za-z0-9_-]{32})$/)?.[1]
 if(!validCode(code))throw invalid()
 return code
}
export async function staffCredentials(config,code){
 if(!validCode(code)||config.code&&code!==config.code)throw invalid()
 const namespace=config.tenant?'campus-v1':config.uid
 const id=(await digest('school-name/'+namespace+'/'+code)).replace(/[^a-zA-Z0-9]/g,'').slice(0,25)
 return {email:'sb-school-'+id+'@school.invalid',password:'Sb1!'+await digest('school-registration/'+code)}
}
async function staff(base,code,create,send,namespace={tenant:true}){
 const credentials=await staffCredentials(namespace,code)
 const login=await authRequest(base.apiKey,create?'signUp':'signInWithPassword',{...credentials,returnSecureToken:true},send)
 if(!login?.idToken||!login.localId)throw invalid()
 return login
}

export function profileFor(label,groups){
 const name=label.trim().normalize('NFC')
 if(!name||name.length>40||/[\p{Cc}\p{Cf}]/u.test(name))throw Error('학교명을 40자 이내로 입력하세요.')
 if(!Array.isArray(groups)||!groups.length||groups.some(v=>!/^20\d\d-[1-6]$/.test(v)))throw Error('학년도와 학년을 선택하세요.')
 return {name,groups:[...new Set(groups)].sort().reverse()}
}
export async function publishProfile(db,user,code,uid,profile){
 const store=db.owner(user.uid,'classNoteProfile')
 const data=await protect(utf8.encode(JSON.stringify({...profile,uid})),code)
 const prior=await store.read(user.token)
 await store.write(user.token,data,prior?.revision)
}
async function readProfile(base,user,code,send){
 const saved=await firestore(base,send).owner(user.localId,'classNoteProfile').read(user.idToken)
 if(!saved?.record)return null
 const value=JSON.parse(new TextDecoder().decode(await recover(saved.record,code)))
 if(value.uid!==base.uid)throw invalid()
 return {...profileFor(value.name,value.groups),...(value.gate?{gate:value.gate}:!base.tenant&&value.listed?{listed:true}:{})}
}
export async function legacyProfile(base,code,send=fetch){
 const login=await staff(base,code,false,send,base)
 return readProfile(base,login,code,send)
}

export async function createCampus(base,label,pin,groups,{invitation,entrance,openingNumber}={},send=fetch){
 const profile=profileFor(label,groups),{name}=profile
 if(!/^\d{6,12}$/.test(pin))throw Error('새 학교의 배정용 비밀번호는 숫자 6~12자리입니다.')
 if(!invitation&&!openingNumber)throw Error('학교 개설 코드나 공통 개설 번호를 입력하거나 먼저 승인을 받으세요.')
 checkEntrance(entrance)
 if(entrance===pin)throw Error('학교 첫 입장 비밀번호와 배정용 비밀번호는 다르게 정하세요.')
 if(openingNumber)await checkNewName(base,name,send)
 const {tenant,grant}=openingNumber?await certifyNew(base,name,openingNumber,send):await claim(base,invitation,name,'',send)
 const email=emailFor(tenant)
 const {publicKey,secret}=await generateKeys()
 const active=await protect(secret,pin)
 const account=await authRequest(base.apiKey,'signUp',{email,password:await passwordFor(email,pin),returnSecureToken:true},send)
 if(!account?.localId||!account.idToken)throw Error('학교 등록을 다시 시도해 주세요.')
 const info={tenant,uid:account.localId,name,publicKey}
 const code=await fingerprint(info)
 const user=await staff(base,code,true,send)
 const db=firestore(base,send)
 const revision=await db.owner(info.uid,'classNoteVault').write(account.idToken,{publicKey,active},null)
 const config=configFor(base,info,code)
 const gate=await createGate(config,code,entrance,send)
 profile.gate=gate.id
 const school={code,head:info.uid,uid:user.localId,profile,grant,gate}
 const route=await seal(school,publicKey)
 await db.owner(info.uid,'classNoteSchool').write(account.idToken,route,revision)
 const card=await protect(utf8.encode(JSON.stringify(info)),code)
 await db.owner(user.localId,'classNoteCampus').write(user.idToken,card,null)
 await publishProfile(db,{uid:user.localId,token:user.idToken},code,info.uid,profile)
 const campus={...config,profile}
 try{await publish(config,school,send)}
 catch(e){
  if(e.stopped)throw e
  campus.pending=true
 }
 return campus
}

export async function openCampus(base,code,send=fetch){
 const user=await staff(base,code,false,send)
 const saved=await firestore(base,send).owner(user.localId,'classNoteCampus').read(user.idToken)
 let info
 try{
  info=JSON.parse(new TextDecoder().decode(await recover(saved.record,code)))
  if(!/^[a-f0-9]{24}$/.test(info.tenant)||await fingerprint(info)!==code)throw invalid()
 }catch{throw invalid()}
 const config=configFor(base,info,code)
 const profile=await readProfile(config,user,code,send)
 if(!profile)throw invalid()
 return {...config,profile}
}

// Allow a returning teacher to reopen an encrypted local draft offline.
// Cache only public configuration and the grade list, never credentials, URL,
// or head access. Always fetch the current profile when the browser is online.
export async function schoolConfig(base,code,isCampus){
 const slot=async()=>{
  const {openDevice}=await import('./device.js')
  const key=await digest('profile/'+base.projectId+'/'+(isCampus?'campus/':'legacy/')+code)
  return openDevice({year:'profile',grade:'v1',prev:key})
 }
 if(!navigator.onLine){
  const {info,profile}=(await slot()).value
  if(isCampus&&info&&await fingerprint(info)===code)return {...configFor(base,info,code),profile}
  if(!isCampus)return {...base,profile}
  throw Error('이 기기에서 처음 열 때는 인터넷 연결이 필요합니다.')
 }
 const config=isCampus?await openCampus(base,code):{...base,profile:await legacyProfile(base,code)}
 const {tenant,uid,name,publicKey,profile}=config
 slot().then(device=>device.save({info:isCampus?{tenant,uid,name,publicKey}:null,profile})).catch(()=>{})
 return config
}

// Resolve a head's private school address only after successful assignment
// authentication. The public card does not carry the school's encryption key.
export async function headBySearch(base,card,pin,send=fetch){
 const {signIn}=await import('./firebase-auth.js')
 const {openKeyring}=await import('./keyring.js')
 const {unseal}=await import('./locked.js')
 const {uid,tenant}=card
 const config={...base,uid,tenant,email:tenant?emailFor(tenant):base.email}
 const token=await signIn(config,pin,send)
 if(!token)throw Error('배정용 비밀번호를 확인하세요.')
 const db=firestore(config,send),store=db.owner(uid,'classNoteVault')
 const publicKey=(await store.read(token))?.record?.publicKey
 const privateKey=await openKeyring({config,pin,publicKey,store,token,send})
 const school=await unseal((await db.owner(uid,'classNoteSchool').read(token)).record,{privateKey})
 if(school.head!==uid||school.grant?.cert?.sig!==card.cert.sig)throw Error('학교 설정이 바뀌었습니다. 다시 검색하세요.')
 return {token,privateKey,school}
}
