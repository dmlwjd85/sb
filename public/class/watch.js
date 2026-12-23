// One listener per active classroom. A head also watches the grade's routing
// field for newly registered classes. Never attach to a legacy SiSort account.
export function schoolWatch(config,load=()=>import('./listener.js')){
 const active=new Map()
 let lastCheck=0
 function remove(uid){
  active.get(uid)?.stop?.()
  active.delete(uid)
 }
 function clear(){
  for(const uid of active.keys())remove(uid)
  lastCheck=0
 }
 function listen(target,now){
  const item={field:target.field,started:now}
  active.set(target.uid,item)
  load().then(({watchDocument})=>{
   if(active.get(target.uid)!==item)return
   item.stop=watchDocument(config,target,value=>{
    if(value===undefined&&item.value!==undefined)item.started=Date.now()
    item.value=value
   },()=>{item.failed=true})
  }).catch(()=>{item.failed=true})
  return item
 }
 // null requests a full check, an empty set means no network work is needed.
 function changes(targets,force=false,now=Date.now()){
  const needed=new Set(targets.map(t=>t.uid))
  for(const uid of active.keys())if(!needed.has(uid))remove(uid)
  const changed=new Set()
  let degraded=false
  for(const target of targets){
   let item=active.get(target.uid)
   if(item?.failed)degraded=true
   if(item&&(target.field!==item.field||item.failed&&now-item.started>120000)){
    remove(target.uid);item=null
   }
   item??=listen(target,now)
   if(item.failed||item.value===undefined&&now-item.started>12000)degraded=true
   else if(item.value!==undefined&&item.value!==target.value)changed.add(target.uid)
  }
  if(!lastCheck)lastCheck=now
  if(force||now-lastCheck>(degraded?15000:300000)){
   lastCheck=now
   return null
  }
  return changed
 }
 return {changes,clear}
}
