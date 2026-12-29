// A reusable number unlocks a dedicated, limited issuer for NEW tenants.
// It is never the operator key, an existing school's signer, or a staff PIN.
import issuer from './school-issuer.js'
import {hashId,login,makeSigner,pack,randomId,sign,unpack,valid} from './authority.js'
import {passwordFor} from './firebase-auth.js'
import {firestore} from './store.js'
import {bulletin} from './bulletin.js'

const field='classNoteOpening'
const expired=()=>Error('공통 개설 번호가 틀렸거나 중지되었습니다. 번호를 확인하거나 개설을 신청하세요.')
const permitData=p=>['opening-permit-v1',p.id,p.verify,p.revision]
const closedData=(id,kept)=>['opening-closed-v1',id,kept]
const certificate=c=>['opened-school-v1',c.permit.id,c.id,c.name,c.verify]
// Derive the namespace from this school's fresh signing key. A number
// holder cannot choose an existing school ID for their own certificate.
const tenantFor=async (permit,verify)=>(await hashId('new-school-v1/'+permit.id+'/'+verify)).slice(0,24)
const check=p=>p&&/^[a-f0-9]{32}$/.test(p.id)&&valid(issuer.verify,permitData(p),p.sig)
const digits=()=>{
 let pin=''
 while(pin.length<12){
  const n=crypto.getRandomValues(new Uint8Array(1))[0]
  if(n<250)pin+=n%10
 }
 return pin
}
async function account(base,pin,create,send){
 if(!/^\d{12}$/.test(pin))throw expired()
 const key=await passwordFor('school-opening-v1/'+issuer.uid,pin)
 const email='sb-opening-'+await hashId('account/'+key)+'@school.invalid'
 const user=await login(base,email,'Sb1!'+await hashId('login/'+key),create,send)
 if(!user)throw expired()
 return {store:firestore(base,send).owner(user.localId,field),token:user.idToken}
}
// The public marker has no credentials. Its original Firestore revision is
// certified by the master. Replaying a past value cannot restore that revision.
async function marker(base,id,send,create=false){
 const user=await bulletin(base,'opening-marker/'+id,create,send)
 if(!user)throw expired()
 const store=user.field(field),token=user.token
 if(create)return store.write(token,{active:true},null)
 const saved=await store.read(token)
 if(!saved)throw expired()
 return {...saved,save:value=>store.write(token,value,saved.revision)}
}
export async function certifyNew(base,name,number,send=fetch){
 const pin=number.replace(/[\s-]/g,'')
 const {store,token}=await account(base,pin,false,send)
 const data=await store.read(token)
 if(!data?.record?.box)throw expired()
 const {permit,signer}=await unpack(data.record.box,pin)
 if(!await check(permit)||(await marker(base,permit.id,send)).revision!==permit.revision)throw expired()
 const keys=await makeSigner()
 const tenant=await tenantFor(permit,keys.verify),id=await hashId('school-v1/'+tenant)
 const cert={id,name,verify:keys.verify,permit}
 cert.sig=await sign(signer,certificate(cert))
 if(!await valid(permit.verify,certificate(cert),cert.sig))throw expired()
 return {tenant,grant:{cert,signer:keys.signer}}
}
export async function authorizedOpening(base,cert,send,cache=new Map()){
 const p=cert.permit
 if(!await check(p)||!await valid(p.verify,certificate(cert),cert.sig))return false
 if(cert.id!==await hashId('school-v1/'+await tenantFor(p,cert.verify)))return false
 if(!cache.has(p.id))cache.set(p.id,marker(base,p.id,send))
 const {record,revision}=await cache.get(p.id)
 if(revision===p.revision)return true
 const {kept,sig}=record||{}
 return Array.isArray(kept)&&kept.includes(await hashId(JSON.stringify(certificate(cert))))&&
  await valid(issuer.verify,closedData(p.id,kept),sig)
}

export function sharedOpening(base,master,send=fetch){
 const vault=firestore(base,send).owner(master.uid,field)
 const secret=hashId('school-openings-v1/'+master.signer)
 async function read(){
  const value=await vault.read(master.token)
  return {current:value?.record?.box?await unpack(value.record.box,await secret):null,revision:value?.revision}
 }
 async function start(){
  const {current,revision}=await read()
  if(current)throw Error('사용 중인 공통 번호를 먼저 중지하세요.')
  const pin=digits(),id=randomId()
  const {verify,signer}=await makeSigner()
  const permit={id,verify,revision:await marker(base,id,send,true)}
  permit.sig=await sign(master.signer,permitData(permit))
  if(!await check(permit))throw Error('마스터 인증을 다시 해 주세요.')
  const {store,token}=await account(base,pin,true,send)
  const issued={pin,permit,created:Date.now()}
  // Reserve the operator slot before enabling the credential. A second
  // concurrent issue must never leave a usable but unlisted number.
  await vault.write(master.token,{box:await pack(issued,await secret)},revision)
  await store.write(token,{box:await pack({permit,signer},pin)},null)
  return issued
 }
 async function stop(id){
  const {current,revision}=await read()
  if(!current||current.permit.id!==id)throw Error('사용 중인 공통 번호가 바뀌었습니다. 새로고침하세요.')
  const window=await marker(base,id,send)
  if(window.revision===current.permit.revision){
   // Freeze only complete, verified registrations, including schools in
   // the trash. Their keys, rosters and future profile updates stay valid.
   const user=await bulletin(base,'schools',false,send)
   const list=user&&await user.field('classNoteIndex').read(user.token)
   const kept=[]
   for(const [school,card] of Object.entries(list?.record||{})){
    const cert=card?.cert
    if(cert?.permit?.id!==id||cert.id!==school||!await valid(current.permit.verify,certificate(cert),cert.sig))continue
    kept.push(await hashId(JSON.stringify(certificate(cert))))
   }
   const sig=await sign(master.signer,closedData(id,kept))
   if(!await valid(issuer.verify,closedData(id,kept),sig))throw Error('마스터 인증을 다시 해 주세요.')
   await window.save({kept,sig})
  }else if(!Array.isArray(window.record?.kept)||!await valid(issuer.verify,closedData(id,window.record.kept),window.record.sig)){
   throw Error('공통 번호 상태를 확인할 수 없습니다. 학교 목록을 확인하세요.')
  }
  const {store,token}=await account(base,current.pin,false,send)
  const old=await store.read(token)
  if(old?.record?.box)await store.write(token,{stopped:true},old.revision)
  await vault.write(master.token,{stopped:true},revision)
 }
 return {current:async()=>(await read()).current,start,stop}
}
