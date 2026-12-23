import {firestore} from './store.js'
import {encode,seal,unseal} from './locked.js'
import {assignmentPublicKey} from './assignment-public.js'

// Each grade is a masked field on the head's private document. A write to a
// different grade or a classroom directory changes updateTime, but not our id.
export function headStorage(config,key,send=fetch){
 if(!/^20\d\d-[1-6]$/.test(key))throw Error('학년도와 학년을 확인하세요.')
 const field=firestore(config,send).owner(config.uid,'classNoteWork'+key.replace('-','_'))
 async function pack(state,edits=[]){
  const snapshot={key,state,edits}
  let content=snapshot
  if(typeof CompressionStream!=='undefined'&&typeof DecompressionStream!=='undefined'){
   const stream=new Blob([JSON.stringify(snapshot)]).stream().pipeThrough(new CompressionStream('gzip'))
   content={gzip:encode(await new Response(stream).arrayBuffer())}
  }
  const work=await seal(content,config.publicKey||assignmentPublicKey)
  return {id:crypto.randomUUID(),work}
 }
 async function unpack(work,auth){
  let snapshot=await unseal(work,{privateKey:auth.privateKey})
  if(snapshot.gzip){
   const bytes=Uint8Array.from(atob(snapshot.gzip),ch=>ch.charCodeAt(0))
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   snapshot=await new Response(stream).json()
  }
  if(snapshot.key!==key||!snapshot.state)throw Error('배정안의 학년도와 학년을 확인하세요.')
  return snapshot
 }
 async function read(auth){
  const item=await field.read(auth.token)
  if(item?.record&&(!item.record.id||!item.record.work))throw Error('학교에 저장한 배정안을 확인하세요.')
  return item
 }
 async function write(auth,base,work){
  for(let i=0;i<5;i++){
   const current=await read(auth)
   const id=current?.record?.id||null
   if(id===work.id)return
   if(id!==base)throw Object.assign(Error('다른 기기에 더 최근 배정안이 있습니다. 저장 상태를 눌러 확인하세요.'),{different:true})
   try{
    await field.write(auth.token,work,current?.revision)
    return
   }catch(e){if(!e.conflict||i===4)throw e}
  }
 }
 return {read,write,pack,unpack}
}
