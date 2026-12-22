// Keep unfinished fields as plain values, including incomplete links and scores.
// Authentication dialogs and passwords are deliberately outside this list.
export function teacherDrafts({modal,manual,getState,getTab,onSave,school,record,ranking,go}){
 const $=q=>document.querySelector(q),all=q=>Array.from(document.querySelectorAll(q))
 let storage,timer,generation=0,saved='',busy=false
 function editor(){
  if(!modal.open)return
  if($('#gridBody'))return manual.snapshot()
  if(modal.matches('.record'))return {
   kind:'record',id:Number(modal.querySelector('[data-act^="submit:"]').dataset.act.split(':')[1]),
   values:Object.fromEntries(all('.record input[id],.record select[id]').map(el=>[el.id,el.value])),
   flags:all('.record [name=flag]:checked').map(el=>el.value)
  }
  if(modal.matches('.ranking'))return $('#ranked').snapshot?.()
 }
 function label(text){
  for(const el of all('[data-act=draft]')){
   el.textContent=text
   el.setAttribute('aria-label','중간 저장 · '+text)
   el.title='이 브라우저에 중간 저장 (Ctrl+S)'+(saved?' · '+saved:'')
  }
 }
 function attach(device){
  clearTimeout(timer)
  storage=device
  generation++
  busy=false
  saved=device?.value.draft?.time||''
 }
 function update(){
  label(busy?'저장 중…':saved?'중간 저장 ✓':'중간 저장')
 }
 function schedule(){
  if(!storage)return
  clearTimeout(timer)
  generation++
  saved=''
  busy=true
  label('저장 중…')
  timer=setTimeout(()=>save(),450)
 }
 async function save(explicit=false){
  if(!storage)return false
  clearTimeout(timer)
  const id=++generation
  busy=true
  update()
  try{
   const time=new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
   const fields=getTab()===1?Object.fromEntries(all('.rule-grid input[id],.rule-grid select[id]').map(el=>[el.id,el.value])):null
   const draft={state:getState(),tab:getTab(),time,stamp:Date.now(),editor:editor(),fields}
   const code=storage.value.code||school()
   await storage.save({draft,code})
   if(generation!==id)return false
   busy=false;saved=time
   onSave(draft,code,explicit)
   update()
   if(explicit){
    label('저장 완료 ✓')
    setTimeout(()=>{if(generation===id)update()},1900)
   }
   return true
  }catch(e){
   if(generation===id){
    label('저장 재시도')
    if(explicit)alert(e.message||'중간 저장을 마치지 못했습니다. 이 탭을 닫지 마세요.')
   }
   return false
  }
 }
 function restore(draft){
  go(draft.tab===1?1:0)
  const data=draft.editor
  if(draft.fields){
   for(const el of all('.rule-grid input[id],.rule-grid select[id]'))if(el.id in draft.fields)el.value=draft.fields[el.id]
   if($('#kind'))manual.mode()
  }
  if(data?.kind==='grid')manual.restore(data)
  if(data?.kind==='record'){
   record(data.id)
   for(const el of all('.record input[id],.record select[id]'))if(el.id in data.values)el.value=data.values[el.id]
   for(const el of all('.record [name=flag]'))el.checked=data.flags.includes(el.value)
   for(const el of all('.record [data-list]'))manual.hint(el)
  }
  if(data?.kind==='ranking')ranking(data)
  update()
 }
 function changed(e){
  if(!storage||e.target.closest('[data-act=draft]'))return
  if(e.target.closest('.grid-dialog,.record,.ranking,.rule-grid')&&!e.target.closest('[data-act=cancel],[data-guide]'))schedule()
 }
 for(const event of ['input','change','click','paste','rank-changed'])document.addEventListener(event,changed)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&busy)save()})
 function cancel(){clearTimeout(timer);generation++;busy=false}
 return {editor,cancel,attach,update,restore,save,schedule,get busy(){return busy},get storage(){return storage}}
}
