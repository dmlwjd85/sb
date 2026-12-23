// A classroom's unfinished work and its random device credential stay in this
// browser profile. No Firebase tokens or head credentials are cached.
const utf8=new TextEncoder()
const name='sb-class-device-v1'
const slot=r=>[r.year,r.grade,r.prev].join('/')
let dbReady
function database(){
 return dbReady??=new Promise((resolve,reject)=>{
  const req=indexedDB.open(name,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('rooms')
  req.onerror=()=>reject(Error('브라우저 저장소를 열 수 없습니다. 사이트 데이터 저장을 허용하세요.'))
  req.onsuccess=()=>resolve(req.result)
 })
}
function transact(db,id,change){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('rooms',change?'readwrite':'readonly')
  const store=tx.objectStore('rooms'),read=store.get(id)
  let result,error
  read.onsuccess=()=>{
   result=read.result
   if(!change)return
   try{
    result=change(result)
    if(result)store.put(result,id)
    else store.delete(id)
   }catch(e){error=e;tx.abort()}
  }
  tx.oncomplete=()=>resolve(result)
  tx.onabort=()=>reject(error||Error('이 브라우저에 중간 저장할 수 없습니다. 저장 공간을 확인하세요.'))
 })
}
export const newCredential=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('')
export async function forgetAll(tenant=''){
 const db=await database()
 const belongs=key=>tenant?key.startsWith('school/'+tenant+'/'):!key.startsWith('school/')
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('rooms','readwrite')
  const store=tx.objectStore('rooms'),keys=store.openKeyCursor()
  let count=0
  keys.onsuccess=()=>{
   const cursor=keys.result
   if(!cursor)return
   if(typeof cursor.key==='string'&&belongs(cursor.key)){
    store.delete(cursor.key)
    count++
   }
   cursor.continue()
  }
  tx.oncomplete=()=>resolve(count)
  tx.onabort=()=>reject(Error('이 기기의 저장 내용을 지우지 못했습니다.'))
 })
}
export async function openDevice(room,tenant=''){
 const db=await database(),id=(tenant?'school/'+tenant+'/':'')+slot(room),additionalData=utf8.encode(id)
 const record=await transact(db,id)
 const key=record?.key||await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 let value={},version=record?.version,queue=Promise.resolve()
 if(record){
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData},key,record.data)
  value=JSON.parse(new TextDecoder().decode(data))
 }
 // Compare versions inside the write transaction, including across tabs.
 function save(changes){
  const snapshot=structuredClone(changes)
  const task=queue.then(async()=>{
   const next=snapshot&&{...value,...snapshot}
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const data=next&&await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,utf8.encode(JSON.stringify(next)))
   const stored=await transact(db,id,prior=>{
    if(prior?.version!==version)throw Error('다른 탭에서 이 반을 저장했습니다. 내용을 확인한 뒤 다시 열어 주세요.')
    return next&&{version:newCredential(),key,iv,data}
   })
   version=stored?.version
   value=next||{}
  })
  queue=task.catch(()=>{})
  return task
 }
 return {get value(){return value},save}
}
