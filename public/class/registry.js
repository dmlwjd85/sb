import {pendingApplications,replyTo} from './school-requests.js'
import {firestore} from './store.js'
import {checkNewName,issue,revokeInvitation,schoolId,directoryCards,linkOriginal} from './directory.js'
import {hashId,pack,unpack} from './authority.js'

// This log is private to the master. Invitation codes never go into the
// searchable bulletin. Only a deliberate issue or revocation writes the log.
export function registry(base,master,send=fetch){
 const store=firestore(base,send).owner(master.uid,'classNoteApprovals')
 const secret=hashId('classnote-approvals-v1/'+master.signer)
 async function read(){
  const saved=await store.read(master.token)
  return {revision:saved?.revision,entries:saved?.record?await unpack(saved.record,await secret):[]}
 }
 async function update(fn){
  for(let i=0;i<4;i++){
   const {entries,revision}=await read()
   const value=await pack(fn(entries),await secret)
   try{await store.write(master.token,value,revision);return}
   catch(e){if(!e.conflict||i===3)throw e}
  }
 }
 async function list(){
  const [cards,{entries},legacy]=await Promise.all([directoryCards(base,send),read(),schoolId(base)])
  const linked=new Set(cards.map(c=>c.cert.id))
  const rows=cards.map(card=>({id:card.cert.id,name:card.displayName,card,
   state:card.removed?'removed':'active',legacy:card.cert.id===legacy,
   created:entries.find(e=>e.id===card.cert.id&&!e.revoked)?.created}))
  for(const entry of entries)if(!linked.has(entry.id)&&!entry.revoked)rows.push({...entry,legacy:entry.id===legacy,state:'waiting'})
  if(!rows.some(r=>r.id===legacy))rows.push({name:'기존 작업 학교',legacy:true,id:legacy,state:'unlinked'})
  return rows
 }
 async function add(name,existing=''){
  if(existing&&(await list()).some(row=>row.id===existing&&row.state!=='unlinked'))throw Error('이미 등록하거나 발급한 학교입니다. 목록에서 확인하세요.')
  return issue(base,master,name,existing,send,entry=>update(old=>[entry,...old]))
 }
 async function decide(id,accept){
  const request=(await pendingApplications(base,send)).find(r=>r.id===id)
  if(!request)throw Error('이미 처리된 신청입니다. 새로고침하세요.')
  const prior=(await read()).entries.find(e=>e.request?.id===id)
  if(prior){
   if(accept===!!prior.revoked)throw Error('이미 처리된 신청입니다. 새로고침하세요.')
   return replyTo(base,master,request,prior,send)
  }
  const key=name=>name.normalize('NFKC').toLowerCase().replace(/\s/g,'')
  const save=async entry=>{
   await update(entries=>{
    if(entries.some(e=>e.request?.id===id))throw Error('다른 기기에서 처리한 신청입니다. 새로고침하세요.')
    if(accept&&entries.some(e=>!e.revoked&&key(e.name)===key(request.name)))throw Error('같은 이름의 학교나 개설 대기 건이 있습니다. 기존 등록을 확인하세요.')
    return [{...entry,request},...entries]
   })
   await replyTo(base,master,request,entry,send)
  }
  if(!accept)return save({revoked:true})
  await checkNewName(base,request.name,send)
  await issue(base,master,request.name,'',send,save)
 }
 async function revoke(entry){
  if(entry.state!=='waiting')throw Error('대기 중인 코드만 취소할 수 있습니다.')
  await revokeInvitation(base,entry.code,send)
  if(entry.request)await replyTo(base,master,entry.request,{revoked:true},send)
  await update(entries=>entries.map(item=>item.code===entry.code?{...item,code:'',revoked:true}:item))
 }
 async function connectOriginal(){
  const entry=(await list()).find(row=>row.legacy&&row.state==='waiting'&&row.existing)
  if(!entry)throw Error('기존 학교의 연결 코드를 먼저 발급해 주세요.')
  await linkOriginal(base,master,entry,send)
 }
 return {list,add,revoke,connectOriginal,decide,requests:()=>pendingApplications(base,send)}
}
