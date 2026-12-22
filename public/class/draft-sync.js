import {newCredential} from './device.js'
import {draftRoster} from './draft-roster.js'

export const isSynced=value=>!!value.draft?.id&&value.draft.id===value.syncedId
const conflict=()=>Object.assign(Error('다른 컴퓨터에서 먼저 저장했습니다. 이 기기에도 내용을 보관했습니다. 다시 입장해 최신 저장본을 확인하세요.'),{conflict:true})

// One writer per editing session. Local saves can finish while Firebase is
// busy. Never advance a new draft's sync marker for an older request.
export function draftSync(cloud,device,room,initial){
 let auth=initial,queue=Promise.resolve()
 async function connect(){
  const info=device.value
  const credential=info.credential||newCredential()
  if(!info.connected||info.base===null){
   if(!info.code)throw Error('학교 공통 주소를 먼저 연결하세요.')
   if(!info.credential)await device.save({credential})
   auth=await cloud.register(room,credential,info.code)
   await device.save({connected:true,base:null})
  }else if(!auth||Date.now()-auth.opened>3000000){
   auth=await cloud.teacher(room,credential,undefined,info.code)
  }
  if(auth.temporary||auth.revision!==device.value.base)throw conflict()
  return auth
 }
 function push(draft,final=null){
  const task=queue.then(async()=>{
   if(!final&&device.value.draft?.id!==draft.id)return
   const {state,notice}=final?{state:final}:draftRoster(draft)
   if(draft&&!state.people.length&&!device.value.connected&&!draft.state.people.length&&!notice)return
   const current=await connect()
   const revision=await cloud.submit(current,state,final?null:draft,notice)
   await device.save(final?{base:revision,draft:null,syncedId:null}:{base:revision,syncedId:draft.id})
   return {count:state.people.length,notice}
  })
  queue=task.catch(()=>{})
  return task
 }
 return {push,get auth(){return auth},get idle(){return queue}}
}
