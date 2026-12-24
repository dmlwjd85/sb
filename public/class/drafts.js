import {editTags} from './traits.js'
import {isSynced} from './draft-sync.js'
// Keep unfinished fields as plain values, including incomplete links and scores.
// Authentication dialogs and passwords are deliberately outside this list.
export function teacherDrafts({modal,manual,batch=false,autosave=()=>true,onEdit=()=>{},getState,getTab,onSave,onSettled,school,record,ranking,go}){
 const $=q=>document.querySelector(q),all=q=>Array.from(document.querySelectorAll(q))
 let storage,timer,lastPush=0,generation=0,saved='',busy=false,problem='',restoring=false
 function editor(){
  if(!modal.open)return
  if($('#gridBody'))return manual.snapshot()
  if(modal.matches('.record'))return {
   kind:'record',numberFirst:modal.numberFirst??null,refs:$('#f-apart')?.approved,withRefs:$('#f-together')?.approved,id:Number(modal.querySelector('[data-act^="submit:"]').dataset.act.split(':')[1]),
   values:Object.fromEntries(all('.record input[id],.record select[id]').map(el=>[el.id,el.type==='checkbox'?String(Number(el.checked)):el.value])),
   flags:editTags(getState().criteria,modal.savedTraits,all('.record [name=flag]:checked').map(el=>el.value))
  }
  if(modal.matches('.ranking'))return $('#ranked').snapshot?.()
 }
 function label(text){
  for(const el of all('[data-act=draft]')){
   el.textContent=text
   el.setAttribute('aria-label','중간 저장 · '+text)
   el.title=problem||'중간 저장 (Ctrl+S)'+(saved?' · '+saved:'')
   el.classList.toggle('sync-failed',!!problem)
  }
 }
 function attach(device){
  clearTimeout(timer)
  storage=device
  lastPush=0
  generation++
  busy=false
  saved=device?.value.draft?.time||'';problem=''
 }
 function update(){
  const info=storage?.value
  label(busy?'저장 중…':problem?'기기만 저장 · 재시도':saved?isSynced(info)?'학교 저장 ✓':'기기 저장 ✓':'중간 저장')
  const note=$('[data-save-note]')
  if(note&&info?.draft?.submittedByHead&&!busy&&!problem)note.textContent='부장 제출 처리 완료 · 수정하면 중간 저장으로 돌아갑니다.'
  else if(note&&saved)note.textContent=problem?'기기에만 저장 · '+problem:(isSynced(info)?'학교에 중간 저장 · ':'이 기기에만 저장 · ')+saved
 }
 function schedule(){
  if(!storage||restoring)return
  if(!autosave()){
   // A save already in flight must not mark a later edit as saved.
   generation++
   busy=false
   onEdit()
   saved=''
   label('중간 저장')
   return
  }
  clearTimeout(timer)
  generation++
  saved='';problem=''
  busy=true
  label('저장 중…')
  timer=setTimeout(()=>save(false,false,true),450)
 }
 async function save(explicit=false,localOnly=false,scheduled=false){
  if(!storage)return false
  if(explicit)manual.confirmActive()
  clearTimeout(timer)
  timer=null
  const id=++generation,device=storage
  busy=true;problem=''
  update()
  let local=false
  try{
   const time=new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
   const fields=getTab()===1?Object.fromEntries(all('.rule-grid input[id],.rule-grid select[id]').map(el=>[el.id,el.value])):null
   const draft=structuredClone({id:crypto.randomUUID(),state:getState(),tab:getTab(),time,stamp:Date.now(),editor:editor(),fields})
   const code=device.value.code||school()
   await device.save({draft,code})
   if(generation!==id)return false
   local=true;saved=time
   const connected=code||device.value.connected
   // Persist each pause locally. Combine bursts of edits before sending the
   // next encrypted snapshot. Explicit saves and hiding the page always flush.
   if(connected&&!localOnly){
    const wait=lastPush+8000-Date.now()
    if((typeof batch==='function'?batch():batch)&&scheduled&&!explicit&&!document.hidden&&wait>0){
     label('기기 저장 ✓ · 학교 저장 대기')
     timer=setTimeout(()=>save(),wait)
     return true
    }
    lastPush=Date.now()
   }
   const result=connected&&!localOnly?await onSave(draft):null
   if(generation!==id){result?.acknowledge(false);return false}
   busy=false;update()
   if(result)onSettled(result,explicit)
   if(explicit){
    label(isSynced(device.value)?'학교 저장 완료 ✓':'기기 저장 완료 ✓')
    setTimeout(()=>{if(generation===id)update()},1900)
   }
   return true
  }catch(e){
   if(generation===id){
    busy=!local
    problem=e.message||'중간 저장을 마치지 못했습니다.'
    update()
    if(!local)label('저장 재시도')
    if(explicit)alert((local?'이 기기에만 저장했습니다. ':'')+problem)
   }
   return false
  }
 }
 function restore(draft){
  restoring=true
  try{restoreEditor(draft)}finally{restoring=false}
 }
 function restoreEditor(draft){
  go(draft.tab===1?1:0)
  const data=draft.editor
  if(draft.fields){
   for(const el of all('.rule-grid input[id],.rule-grid select[id]'))if(el.id in draft.fields)el.value=draft.fields[el.id]
   if($('#kind'))manual.mode()
  }
  if(data?.kind==='grid')manual.restore(data)
  if(data?.kind==='record'){
   record(data.id)
   modal.savedTraits=data.flags
   if(data.refs&&$('#f-apart'))$('#f-apart').approved=data.refs
   if(data.withRefs&&$('#f-together'))$('#f-together').approved=data.withRefs
   for(const el of all('.record input[id],.record select[id]'))if(el.id in data.values){if(el.type==='checkbox')el.checked=!!Number(data.values[el.id]);else el.value=data.values[el.id]}
   for(const el of all('.record [name=flag]'))el.checked=data.flags.includes(el.value)
   if(data.numberFirst!==undefined)modal.numberFirst=data.numberFirst
   modal.refreshNumberChoice?.()
   for(const el of all('.record [data-list]'))manual.hint(el)
   manual.showReceived()
  }
  if(data?.kind==='ranking')ranking(data)
  update()
 }
 function changed(e){
  if(!storage)return
  // Focusing an empty field or reading help must not claim a class or
  // change a completed submission back to an in-progress draft.
  if(e.type==='click'&&!e.target.closest('[data-trait],button[data-mark],[data-sex],[data-choose],[data-rank],[data-act=fillNames],#backToGrid'))return
  if(e.target.closest('.grid-dialog,.record,.ranking,.rule-grid')&&!e.target.closest('[data-act=cancel],[data-guide]'))schedule()
 }
 for(const event of ['input','change','click','paste','rank-changed','peer-confirmed'])document.addEventListener(event,changed)
 document.addEventListener('visibilitychange',()=>{if(autosave()&&document.hidden&&busy&&timer)save()})
 window.addEventListener('online',()=>{if(autosave()&&storage&&problem&&!busy&&(!modal.open||editor()))save()})
 function cancel(){clearTimeout(timer);generation++;busy=false}
 return {editor,cancel,attach,update,restore,save,schedule,get problem(){return problem},get busy(){return busy},get storage(){return storage}}
}
