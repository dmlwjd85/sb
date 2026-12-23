import {newCredential} from './device.js'
import {draftRoster} from './draft-roster.js'
import {applyDelta,alignDraft,roomDelta} from './shared-room.js'

export const isSynced=value=>!!value.draft?.id&&value.draft.id===value.syncedId
const conflict=()=>Object.assign(Error('다른 컴퓨터에서 먼저 저장했습니다. 이 기기에도 내용을 보관했습니다. 다시 입장해 최신 저장본을 확인하세요.'),{conflict:true})

// Serialize both directions. The version on screen can briefly differ from
// the server if another keystroke arrives during a write.
export function draftSync(cloud,device,room,initial){
 let auth=initial,queue=Promise.resolve(),shown=device.value.baseline||initial?.state
 function schedule(fn){
  const task=queue.then(fn)
  queue=task.catch(()=>{})
  return task
 }
 async function connect(){
  const info=device.value
  const credential=info.credential||newCredential()
  if(!info.connected||info.base===null&&!auth&&!info.credential?.startsWith('p1:')){
   if(!info.code)throw Error('학교 공통 주소를 먼저 연결하세요.')
   if(!info.credential)await device.save({credential})
   auth=await cloud.register(room,credential,info.code)
   await device.save({connected:true,base:null})
  }else if(!auth||Date.now()-auth.opened>3000000){
   auth=await cloud.teacher(room,credential,undefined,info.code)
  }
  if(auth.temporary||(!shown&&auth.revision!==device.value.base))throw conflict()
  return auth
 }
 function push(draft,final=null){
  return schedule(async()=>{
   if(!final&&device.value.draft?.id!==draft.id)return
   const {state:local,notice}=final?{state:final}:draftRoster(draft)
   if(draft&&!local.people.length&&!device.value.connected&&!draft.state.people.length&&!notice)return
   await connect()
   const delta=shown&&roomDelta(shown,local)
   let incoming=null
   for(let i=0;i<5;i++){
    let state=local,saved=final?null:draft
    if(delta&&auth.state&&roomDelta(shown,auth.state).changed){
     incoming={actor:auth.actor,summary:auth.summary}
     state=applyDelta(auth.state,delta,room)
     saved=alignDraft(saved,local,state,room)
    }
    let revision
    try{revision=await cloud.submit(auth,state,saved,notice)}
    catch(e){
     if(!e.conflict||!delta||i===4)throw e
     const latest=await cloud.readTeacher(auth)
     if(!latest)throw e
     auth=latest
     continue
    }
    // An older request must never replace the next local draft.
    const current=final||device.value.draft?.id===draft.id
    const merged=incoming&&roomDelta(local,state).changed
    shown=merged&&!current?local:state
    const savedDraft=current?{draft:saved}:{}
    await device.save({base:revision,baseline:shown,syncedId:saved?.id||null,...savedDraft})
    return {state,draft:saved,notice,summary:delta?.summary||auth.summary,merged,incoming,acknowledge:accepted=>{shown=accepted?state:local}}
   }
  })
 }
 function pull(ready,display){
  return schedule(async()=>{
   const info=device.value
   if(!ready()||!info.connected||!info.base||info.draft&&!isSynced(info))return
   await connect()
   const latest=auth.revision!==info.base||shown&&roomDelta(shown,auth.state).changed?auth:await cloud.readTeacher(auth)
   if(!latest||!ready())return
   const previous=shown,delta=shown?roomDelta(shown,latest.state):null
   auth=latest
   await device.save({base:auth.revision,baseline:auth.state,draft:auth.draft||null,syncedId:auth.draft?.id||null})
   if(!ready())return
   shown=auth.state
   display(auth,previous,delta)
  })
 }
 return {push,pull,get auth(){return auth},get idle(){return queue}}
}
