// Only the school name, submission time and a public reply key enter the
// untrusted inbox. The private key stays in the applicant's own account.
import issuer from './school-issuer.js'
import {hashId,login,sign,valid} from './authority.js'
import {generateKeys,importPrivate,protect,recover,seal,unseal} from './locked.js'
import {passwordFor} from './firebase-auth.js'
import {bulletin,updateIndex} from './bulletin.js'
import {firestore} from './store.js'
import {checkNewName,directoryCards} from './directory.js'

const inbox='classNoteRequests',reply='classNoteDecision'
const normalize=name=>name.normalize('NFKC').replace(/\s/g,'').toLowerCase()
const idFor=r=>hashId(JSON.stringify(['school-request-v1',r.name,r.time,r.key]))
const response=(id,box)=>['school-reply-v1',id,box]
const missing=()=>Error('학교명과 신청 확인 비밀번호를 확인하세요.')
async function checked(r){
 return !!r&&typeof r.name==='string'&&r.name.length<=40&&normalize(r.name).length>=2&&
  !/[\p{Cc}\p{Cf}]/u.test(r.name)&&Number.isSafeInteger(r.time)&&r.time>0&&r.time<8640000000000000&&
  typeof r.key==='string'&&/^[a-zA-Z0-9+/]{500,600}={0,2}$/.test(r.key)&&r.id===await idFor(r)
}
async function account(base,name,pin,create,send){
 // Use a separate identity per applicant, so a stranger cannot reserve a
 // school forever by filing the first request with that name.
 const proof=await passwordFor('school-request/'+issuer.uid+'/'+normalize(name),pin)
 const email='sb-apply-'+await hashId('applicant/'+proof)+'@school.invalid'
 const auth=signup=>login(base,email,'Sb1!'+proof.slice(4),signup,send)
 const user=create?await auth(true)||await auth(false):await auth(false)
 if(!user)throw missing()
 const store=firestore(base,send).owner(user.localId,'classNoteApplicant')
 const saved=await store.read(user.idToken)
 if(saved?.record)return saved.record
 if(!create)throw missing()
 const {publicKey:key,secret}=await generateKeys()
 const request={name,time:Date.now(),key}
 request.id=await idFor(request)
 const record={request,box:await protect(secret,pin)}
 await store.write(user.idToken,record,saved?.revision)
 return record
}
// Only the signed-in management view needs a live subscription. Initialize
// the dedicated inbox before the very first application, without a dummy row.
export async function applicationTarget(base,send=fetch){
 const board=await bulletin(base,'school-requests',true,send)
 return board.target(inbox)
}
export async function pendingApplications(base,send=fetch){
 const board=await bulletin(base,'school-requests',false,send)
 if(!board)return []
 const data=await board.field(inbox).read(board.token)
 const list=Object.entries(data?.record||{})
 const result=await Promise.all(list.map(async ([id,r])=>id===r?.id&&await checked(r)?r:null))
 return result.filter(Boolean).sort((a,b)=>a.time-b.time)
}
async function enqueue(base,r,send){
 const board=await bulletin(base,'school-requests',true,send)
 await updateIndex(board,inbox,existing=>({...existing,[r.id]:r}))
}
export async function application(base,label,pin,submit=false,send=fetch){
 const name=label.trim().normalize('NFC')
 if(!name||name.length>40)throw Error('학교명을 입력하세요.')
 if(!/^\d{6,12}$/.test(pin))throw Error('신청 확인 비밀번호는 숫자 6~12자리입니다.')
 if(submit)await checkNewName(base,name,send)
 const {request:r,box}=await account(base,name,pin,submit,send)
 if(!await checked(r)||normalize(r.name)!==normalize(name))throw missing()
 const info={id:r.id,name:r.name}
 const user=await bulletin(base,'reply/'+r.id,false,send)
 const decision=user&&(await user.field(reply).read(user.token))?.record
 if(!decision){
  // Retrying an interrupted submission reuses the same key and queue entry.
  if(submit)await enqueue(base,r,send)
  else if(!(await pendingApplications(base,send)).some(item=>item.id===r.id)){
   throw Error('접수 내역이 없습니다. 같은 학교명과 비밀번호로 다시 신청하세요.')
  }
  return {...info,state:'pending'}
 }
 if(!await valid(issuer.verify,response(r.id,decision.box),decision.sig))throw Error('승인 정보를 확인할 수 없습니다. 마스터에게 문의하세요.')
 const privateKey=await importPrivate(await recover(box,pin))
 const result=await unseal(decision.box,{privateKey})
 if(result.id!==r.id)throw missing()
 if(!result.code)return {...info,state:'rejected'}
 if((await directoryCards(base,send)).some(c=>c.cert.id===result.school))return {...info,state:'complete'}
 return {...info,state:'approved',invitation:result.code}
}
export async function replyTo(base,master,r,entry,send=fetch){
 if(!await checked(r))throw missing()
 const user=await bulletin(base,'reply/'+r.id,true,send)
 const box=await seal({id:r.id,school:entry.id,code:entry.revoked?'':entry.code},r.key)
 const sig=await sign(master.signer,response(r.id,box))
 if(!await valid(issuer.verify,response(r.id,box),sig))throw Error('마스터 인증을 다시 해 주세요.')
 await updateIndex(user,reply,()=>({box,sig}))
 const board=await bulletin(base,'school-requests',true,send)
 await updateIndex(board,inbox,old=>{
  const next={...old}
  delete next[r.id]
  return next
 })
}
