// A school owns one separate mailbox for forms. Its large payload must never
// compete with rosters, other grades, or the password vault for document space.
import {firestore} from './store.js'
import {login,randomId} from './authority.js'
import {assignmentPublicKey} from './assignment-public.js'
import {encode,seal,unseal} from './locked.js'
import {fields,MAX_COLUMNS,at,detect} from './template-map.js'
import {openDevice} from './device.js'

const conflict=()=>Error('다른 기기에서 이 양식을 변경하거나 삭제했습니다. 목록을 새로고침하고 다시 열어 주세요.')
const invalid=()=>Error('학교에 저장한 양식 정보를 확인할 수 없습니다. 다시 입장해 주세요.')
const fingerprint=async bytes=>encode(await crypto.subtle.digest('SHA-256',bytes))
const cleanName=name=>String(name??'').trim().normalize('NFC')
const ownerKey='classNoteTemplateAccess'
const formsKey='classNoteTemplates'
const size=value=>new TextEncoder().encode(JSON.stringify(value)).length

// Deliberate allowlist. No assignment, preview, academic year, student data,
// optional notes, traits or overwrite approval belong to a saved mapping.
export function layout(sheet,o){
 const {base,scope,header,first,end,keys,slots}=o
 if(!Number.isInteger(sheet)||sheet<0||!['old','next'].includes(base)||
  !/^(?:all|auto|bundle|[0-9]|1[0-2])$/.test(scope)||
  ![header,first,end].every(Number.isInteger)||header<1||header>=first||end<first||end>5000||
  !Array.isArray(keys)||keys.length>MAX_COLUMNS||keys.some(k=>!Object.hasOwn(fields,k))||
  !keys.includes('name')||typeof slots!=='boolean')throw Error('양식의 입력 위치와 성명 열 연결을 확인하세요.')
 const linked=keys.filter(k=>k!=='skip')
 if(new Set(linked).size!==linked.length)throw Error('중복된 열 연결을 확인하세요.')
 return {sheet,base,scope,header,first,end,slots,keys:[...keys]}
}
export function checkBlank(doc,map,year){
 // Scan the whole name column, including other classes and unused rows.
 for(const [index,g] of doc.grids.entries()){
  const picked=index===map.sheet
  const auto=detect(g,doc.base,year)
  const columns=new Set([auto.cols.findIndex(col=>col.key==='name')+1])
  if(picked||map.scope==='auto')columns.add(map.keys.indexOf('name')+1)
  for(const c of columns){
   if(!c)continue
   const first=picked?map.first:auto.first,end=picked?map.end:auto.end
   for(let r=first;r<=end;r++){
    if(at(g,r,c)?.value)throw Error(g.name+'의 '+r+'행 성명 칸에 내용이 있습니다. 학생 정보가 없는 빈 양식만 학교에 저장할 수 있어요.')
   }
  }
 }
}
export function templateStorage(config,head,send=fetch){
 if(!config.uid||!head?.token||!head.privateKey)throw Error('부장으로 다시 입장해 주세요.')
 const uid=config.uid,pub=config.publicKey||assignmentPublicKey
 const db=firestore(config,send),access=db.owner(uid,ownerKey)
 let mailbox
 async function connect(create){
  // Read through the head's current token on each operation. The mailbox
  // identity is random and cannot be reconstructed from a school's name.
  for(let attempt=0;attempt<5;attempt++){
   const prior=await access.read(head.token)
   let key
   if(!prior?.record){
    if(!create)return null
    key={owner:uid,box:randomId(),secret:'Sb1!'+randomId(24)}
    try{await access.write(head.token,await seal(key,pub),prior?.revision)}
    catch(e){if(!e.conflict||attempt===4)throw e;continue}
   }else key=await unseal(prior.record,head)
   if(key.owner!==uid||!/^[a-f0-9]{32}$/.test(key.box)||!key.secret)throw invalid()
   if(mailbox?.box===key.box)return mailbox
   const email='sb-forms-'+key.box+'@school.invalid'
   const sign=create=>login(config,email,key.secret,create,send)
   let user=await sign(!prior?.record)
   if(!user&&create)user=await sign(!!prior?.record)||await sign(false)
   if(!user?.idToken||!user.localId)throw invalid()
   mailbox={box:key.box,token:user.idToken,field:db.owner(user.localId,formsKey)}
   return mailbox
  }
 }
 async function read(box){
  if(!box)return {items:[]}
  const doc=await box.field.read(box.token)
  if(!doc?.record)return {items:[],revision:doc?.revision}
  const data=await unseal(doc.record,head)
  if(data.version!==1||data.owner!==uid||!Array.isArray(data.items))throw invalid()
  for(const item of data.items){
   if(!item.id||!item.version||!item.title||!item.filename||!item.hash)throw invalid()
   item.map=layout(item.map.sheet,item.map)
  }
  return {items:data.items,revision:doc.revision}
 }
 async function list(){
  return (await read(await connect(false))).items
 }
 async function change(previous,entry){
  const box=await connect(!!entry)
  if(!box)throw conflict()
  for(let i=0;i<4;i++){
   const {items,revision}=await read(box)
   if(previous&&items.find(v=>v.id===previous.id)?.version!==previous.version)throw conflict()
   const next=items.filter(v=>v.id!==previous?.id)
   if(entry){
    if(next.some(v=>v.title===entry.title))throw Error('같은 이름의 학교 양식이 있습니다. 다른 이름을 사용하거나 기존 양식을 열어 수정하세요.')
    next.unshift(entry)
   }
   const snapshot={version:1,owner:uid,items:next}
   // Keep space for the seal and Firestore field envelope.
   if(size(snapshot)>700000)throw Object.assign(Error('학교 양식 보관함의 저장 용량이 부족합니다.'),{capacity:true})
   try{
    await box.field.write(box.token,await seal(snapshot,pub),revision)
    return next
   }catch(e){if(!e.conflict)throw e;if(i===3)throw conflict()}
  }
 }
 const local=id=>openDevice({year:'forms',grade:uid,prev:id},config.tenant)
 async function original(item){
  let data=item.data
  if(!data){
   const device=await local(item.id)
   if(device.value.hash!==item.hash)return null
   data=device.value.file
  }
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  if(await fingerprint(bytes)!==item.hash)throw invalid()
  return bytes
 }
 async function remember({previous,title,filename,bytes,map},allowLocal){
  title=cleanName(title)
  if(!title||title.length>80)throw Error('양식 이름을 1~80자로 입력하세요.')
  const hash=await fingerprint(bytes)
  const item={id:previous?.id||randomId(),version:randomId(),title,filename,hash,map:layout(map.sheet,map)}
  if(previous&&previous.hash!==hash)throw Error('원본이 달라진 양식은 새 이름으로 저장하세요.')
  if(bytes.length<525000){
   try{
    const result=await change(previous,{...item,data:encode(bytes)})
    if(previous&&!previous.data)await local(previous.id).then(d=>d.save(null)).catch(()=>{})
    return result
   }
   catch(e){if(!e.capacity)throw e}
  }
  if(!allowLocal?.())return null
  // Large originals stay encrypted in this browser. Other devices can
  // reuse the mapping by supplying the same original, checked byte for byte.
  const device=await local(item.id)
  await device.save({file:encode(bytes),hash})
  try{return await change(previous,item)}
  catch(e){
   if(!previous)await device.save(null).catch(()=>{})
   throw e
  }
 }
 async function remove(item){
  const items=await change(item,null)
  if(!item.data)await local(item.id).then(d=>d.save(null)).catch(()=>{})
  return items
 }
 return {list,original,remember,remove,matches:async(item,bytes)=>await fingerprint(bytes)===item.hash}
}
