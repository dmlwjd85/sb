import issuer from './school-issuer.js'
import {hashId,login,makeSigner,newCode,normalizeCode,pack,randomId,sign,unpack,valid} from './authority.js'
import {passwordFor} from './firebase-auth.js'
import {openDevice,newCredential} from './device.js'
import {firestore} from './store.js'

const error=()=>Error('학교 개설 코드가 맞지 않거나 이미 사용했습니다. 마스터에게 확인하세요.')
export const schoolId=config=>hashId('school-v1/'+(config.tenant||config.uid))
const certData=cert=>['school-cert-v1',cert.id,cert.name,cert.verify]
const cardData=card=>['school-card-v1',...certData(card.cert),card.groups,card.gate,card.tenant,card.uid]
const verifyCert=cert=>valid(issuer.verify,certData(cert),cert.sig)
const clean=name=>name.normalize('NFKC').toLowerCase().replace(/\s/g,'')
const terms=name=>{
 const text=clean(name),keys=new Set()
 for(let n=2;n<=Math.min(text.length,6);n++)for(let i=0;i+n<=text.length;i++)keys.add(text.slice(i,i+n))
 return [...keys]
}
const invitation=async (base,code,create,send)=>{
 const secret=normalizeCode(code)
 if(!/^[A-HJ-NP-Z2-9]{24}$/.test(secret))throw error()
 const user=await login(base,'sb-invite-'+await hashId('invite/'+secret)+'@school.invalid','Sb1!'+await hashId('activate/'+secret),create,send)
 if(!user)throw error()
 return {store:firestore(base,send).owner(user.localId,'classNoteInvitation'),token:user.idToken,secret}
}
export async function issue(base,master,name,existing='',send=fetch){
 const tenant=existing?null:randomId(12)
 const id=existing||await schoolId({tenant})
 if(!/^[a-f0-9]{32}$/.test(id)||clean(name).length<2||name.length>40||/[\p{Cc}\p{Cf}]/u.test(name))throw Error('학교명과 기존 학교 식별번호를 확인하세요.')
 const {verify,signer}=await makeSigner()
 const cert={name,verify,id}
 cert.sig=await sign(master.signer,certData(cert))
 if(!await verifyCert(cert))throw Error('마스터 인증을 다시 해 주세요.')
 const code=newCode()
 const {store,token,secret}=await invitation(base,code,true,send)
 await store.write(token,await pack({tenant,grant:{cert,signer}},secret),null)
 return code
}
// Validate the recipient and purpose before claiming an invitation. A
// Firestore revision precondition makes concurrent redemptions exclusive.
export async function claim(base,code,name,existing='',send=fetch){
 const {store,token,secret}=await invitation(base,code,false,send)
 const saved=await store.read(token)
 if(!saved?.record||saved.record.used)throw error()
 const {tenant,grant}=await unpack(saved.record,secret)
 const {cert}=grant
 if(!await verifyCert(cert)||!!tenant===!!existing||cert.id!==(existing||await schoolId({tenant})))throw error()
 if(cert.name!==name)throw Error('개설 코드에 등록된 학교명과 동일하게 입력하세요.')
 await store.write(token,{used:true},saved.revision)
 return {tenant,grant}
}
export async function approved(config,name,grant){
 const cert=grant?.cert
 return !!cert&&cert.name===name&&cert.id===await schoolId(config)&&await verifyCert(cert)
}

const entrance=id=>'sb-entry-'+id+'@school.invalid'
export function checkEntrance(pin){
 if(!/^\d{6,12}$/.test(pin))throw Error('학교 첫 입장 비밀번호는 숫자 6~12자리입니다.')
}
export async function createGate(config,code,pin,send){
 checkEntrance(pin)
 const id=randomId(),email=entrance(id),password=await passwordFor(email,pin)
 const user=await login(config,email,password,true,send)
 if(!user)throw Error('첫 입장 비밀번호를 다시 설정하세요.')
 const box=await pack({code,id:await schoolId(config)},pin)
 await firestore(config,send).owner(user.localId,'classNoteEntrance').write(user.idToken,box,null)
 return {id,password}
}
export async function disableGate(config,gate,send){
 const user=await login(config,entrance(gate.id),gate.password,false,send)
 if(!user)throw Error('이전 학교 비밀번호 해제에 실패했습니다. 다시 저장하세요.')
 await firestore(config,send).owner(user.localId,'classNoteEntrance').write(user.idToken,{disabled:true},null,{existing:true})
}
export async function openGate(base,card,pin,send=fetch){
 checkEntrance(pin)
 const email=entrance(card.gate)
 const user=await login(base,email,await passwordFor(email,pin),false,send)
 const doc=user&&await firestore(base,send).owner(user.localId,'classNoteEntrance').read(user.idToken)
 if(!doc?.record||doc.record.disabled)throw Error('학교 첫 입장 비밀번호를 확인하세요. 부장 선생님이 정한 공통 번호입니다.')
 const data=await unpack(doc.record,pin)
 if(data.id!==card.cert.id)throw error()
 return data.code
}

// The shared Firestore collection is an untrusted index. Never put a
// staff URL, roster, password verifier or private signing key in it.
export async function publish(config,token,info,send){
 const {grant,profile,gate}=info
 if(!await approved(config,profile.name,grant))throw error()
 const card={cert:grant.cert,groups:profile.groups,gate:gate.id,tenant:config.tenant||'',uid:config.uid}
 card.sig=await sign(grant.signer,cardData(card))
 const db=firestore(config,send)
 const store=db.listing('card',card.cert.id)
 const prior=await store.read(token)
 await store.write(token,card,prior?.revision)
 const index=db.listing('directory',card.cert.id)
 if(!(await index.read(token))?.record){
  await index.write(token,{id:card.cert.id},null,{terms:terms(profile.name)})
 }
}
let visitor
async function reader(base,send){
 if(visitor?.until>Date.now()&&visitor.project===base.projectId)return visitor.token
 const device=await openDevice({year:'directory',grade:'v1',prev:base.projectId})
 const secret=device.value.secret||newCredential()
 if(!device.value.secret)await device.save({secret})
 const email='sb-find-'+secret.slice(0,16)+'@school.invalid',password='Sb1!'+secret.slice(16)
 const user=await login(base,email,password,false,send)||await login(base,email,password,true,send)
 if(!user)throw Error('학교 검색을 다시 시도해 주세요.')
 visitor={token:user.idToken,until:Date.now()+3000000,project:base.projectId}
 return visitor.token
}
export async function verifiedCard(base,card,id){
 try{
  if(!/^[a-f0-9]{32}$/.test(card.gate)||card.cert.id!==id||await schoolId(card)!==id)return false
  if(card.tenant?!/^[a-f0-9]{24}$/.test(card.tenant):card.uid!==base.uid)return false
  if(!Array.isArray(card.groups)||!card.groups.length||!card.groups.every(g=>/^20\d\d-[1-6]$/.test(g)))return false
  return await verifyCert(card.cert)&&await valid(card.cert.verify,cardData(card),card.sig)
 }catch{return false}
}
export async function findSchools(base,query,send=fetch){
 const key=clean(query)
 if(key.length<2)throw Error('학교 이름을 두 글자 이상 입력하세요.')
 const db=firestore(base,send),token=await reader(base,send)
 const index=await db.findSchools(token,key.slice(0,6))
 const ids=new Set(index.map(item=>item?.id).filter(id=>/^[a-f0-9]{32}$/.test(id)))
 const result=await Promise.all([...ids].map(async id=>{
  const card=(await db.listing('card',id).read(token))?.record
  if(await verifiedCard(base,card,id)&&clean(card.cert.name).includes(key))return card
 }))
 return result.filter(Boolean).sort((a,b)=>a.cert.name.localeCompare(b.cert.name,'ko'))
}
const locator=(id,slot)=>hashId('room-access-v1/'+id+'/'+slot)
export async function publishAccess(config,token,slot,code,seed,alias,send){
 const id=await schoolId(config)
 const store=firestore(config,send).listing('access',await locator(id,slot))
 const prior=await store.read(token)
 const door=await pack({code,id,slot},seed)
 await store.write(token,{alias:alias||'',door},prior?.revision)
}
export async function findAccess(base,card,slot,send=fetch){
 const token=await reader(base,send)
 return (await firestore(base,send).listing('access',await locator(card.cert.id,slot)).read(token))?.record
}
