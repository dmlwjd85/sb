// Snapshots only signal a change. Read the validated queue on every change,
// never render a raw bulletin row. Keep no school data across sessions.
export function requestWatch({read,subscribe,render,notify,status}){
 let stopped=false,seen,version=0,stopListener,live=false,timer
 const known=new Set()
 async function refresh(force=false){
  if(stopped)return
  const token=++version
  try{
   const rows=await read()
   if(stopped||token!==version)return
   const signature=rows.map(r=>r.id).join(',')
   const added=seen===undefined?[]:rows.filter(r=>!known.has(r.id))
   for(const r of rows)known.add(r.id)
   if(force||seen!==signature)render(rows,added)
   seen=signature
   status(live?'live':'poll')
   if(added.length)notify(added,rows.length)
  }catch{
   if(!stopped&&token===version)status('retry')
  }
 }
 function schedule(){
  clearTimeout(timer)
  if(stopped)return
  timer=setTimeout(async()=>{
   await refresh()
   schedule()
  },live?120000:15000)
 }
 function start(){
  // Baseline pending applications are shown silently by refresh() on login.
  if(stopped)return
  schedule()
  let previous
  function snapshot(value){
   if(stopped)return
   live=value!==undefined
   if(!live){status('poll');schedule();return}
   if(value!==previous){
    previous=value
    void refresh()
   }else status('live')
   schedule()
  }
  Promise.resolve().then(()=>subscribe(snapshot,()=>snapshot(undefined))).then(unsubscribe=>{
   if(stopped)unsubscribe()
   else stopListener=unsubscribe
  }).catch(()=>snapshot(undefined))
 }
 function stop(){
  stopped=true
  clearTimeout(timer)
  stopListener?.()
  known.clear()
 }
 return {refresh,start,stop}
}

// Unlock audio in the login gesture. The sound is one short, fading bell.
export function alertBell(){
 let context
 function unlock(){
  try{
   context??=new AudioContext()
   if(context.state==='suspended')return context.resume().catch(()=>{})
  }catch{}
 }
 function ring(){
  if(!context||context.state!=='running')return
  const now=context.currentTime
  const tone=context.createOscillator(),volume=context.createGain()
  tone.frequency.value=880
  volume.gain.setValueAtTime(0,now)
  volume.gain.linearRampToValueAtTime(.11,now+.012)
  volume.gain.exponentialRampToValueAtTime(.0001,now+.65)
  tone.connect(volume).connect(context.destination)
  tone.start(now)
  tone.stop(now+.7)
 }
 return {unlock,ring,close:()=>context?.close().catch(()=>{})}
}
