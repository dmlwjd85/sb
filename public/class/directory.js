import issuer from './school-issuer.js'
import {hashId,login,makeSigner,newCode,normalizeCode,pack,randomId,sign,unpack,valid} from './authority.js'
import {passwordFor} from './firebase-auth.js'
import {firestore} from './store.js'

const error=()=>Error('학교 개설 코드가 맞지 않거나 이미 사용했습니다. 마스터에게 확인하세요.')
export const schoolId=config=>hashId('school-v1/'+(config.tenant||config.uid))
const certData=cert=>['school-cert-v1',cert.id,cert.name,cert.verify]
const cardData=card=>['school-card-v1',...certData(card.cert),card.groups,card.gate,card.tenant,card.uid]
const verifyCert=cert=>valid(issuer.verify,certData(cert),cert.sig)
const clean=name=>name.normalize('NFKC').toLowerCase().replace(/\s/g,'')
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

// SiSort permits owner documents only. Public lookup partitions have no
// private privileges. Treat their entire contents as attacker-controlled:
// accept only issuer-certified, school-signed cards and sealed room links.
// Losing an index never changes a school's private account or roster.
const partitions=new Map()
async function bulletin(base,id,create,send){
 const slot=await hashId('class-note-public-v1/'+issuer.verify+'/'+id)
 const key=base.projectId+'/'+slot
 const cached=partitions.get(key)
 if(cached?.until>Date.now())return cached
 const email='sb-info-'+slot+'@school.invalid'
 const password='Sb1!'+await hashId('public-index/'+slot)
 const user=await login(base,email,password,false,send)||
  (create&&(await login(base,email,password,true,send)||await login(base,email,password,false,send)))
 if(!user){
  if(!create)return null
  throw Error('학교 검색 연결을 확인해 주세요.')
 }
 const db=firestore(base,send)
 const result={field:name=>db.owner(user.localId,name),token:user.idToken,until:Date.now()+3000000}
 partitions.set(key,result)
 return result
}
async function updateIndex(user,field,merge){
 const store=user.field(field)
 for(let i=0;i<6;i++){
  const saved=await store.read(user.token)
  try{return await store.write(user.token,merge(saved?.record),saved?.revision)}
  catch(e){if(!e.conflict||i===5)throw e}
 }
}
export async function publish(config,info,send){
 const {grant,profile,gate}=info
 if(!await approved(config,profile.name,grant))throw error()
 const card={cert:grant.cert,groups:profile.groups,gate:gate.id,tenant:config.tenant||'',uid:config.uid}
 card.sig=await sign(grant.signer,cardData(card))
 const user=await bulletin(config,'schools',true,send)
 await updateIndex(user,'classNoteIndex',prior=>({...prior,[card.cert.id]:card}))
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
 const user=await bulletin(base,'schools',false,send)
 if(!user)return []
 const list=(await user.field('classNoteIndex').read(user.token))?.record
 const matches=Object.entries(list||{}).filter(([id,card])=>/^[a-f0-9]{32}$/.test(id)&&
  typeof card?.cert?.name==='string'&&clean(card.cert.name).includes(key))
 const result=await Promise.all(matches.map(async ([id,card])=>await verifiedCard(base,card,id)?card:null))
 return result.filter(Boolean).sort((a,b)=>a.cert.name.localeCompare(b.cert.name,'ko'))
}
const locator=async(id,slot)=>'classNoteLink'+await hashId('room-access-v1/'+id+'/'+slot)
export async function publishAccess(config,slot,code,seed,alias,send){
 const id=await schoolId(config)
 const user=await bulletin(config,id,true,send)
 const door=await pack({code,id,slot},seed)
 await updateIndex(user,await locator(id,slot),()=>({alias:alias||'',door}))
}
export async function findAccess(base,card,slot,send=fetch){
 const id=card.cert.id
 const user=await bulletin(base,id,false,send)
 if(!user)return null
 return (await user.field(await locator(id,slot)).read(user.token))?.record
}
