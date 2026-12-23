import {duplicateNames,normName} from './engine.js'
import {splitApart,bareName,confirmOtherClass,parts,resolveList,parseList,identify,mergeRules,entryToken} from './entry.js'

const keys=['apart','together']
const labels={apart:'떨어뜨릴 학생',together:'같이 둘 학생'}
const rowId=row=>Number(row.dataset.uid)
const field=(row,key)=>row.querySelector('[data-key='+key+']')
const peers=(rules,id,same)=>rules.filter(r=>r.same===same&&(r.a===id||r.b===id)).map(r=>r.a===id?r.b:r.a)
export function editPeers(people,rules,id,key,text,add=false){
 const same=key==='together'
 const ids=parseList(people,text,id)
 const keep=add?rules:rules.filter(r=>r.same!==same||(r.a!==id&&r.b!==id))
 return mergeRules(people,keep,ids.map(b=>({a:id,b,same})))
}

// Both ends of a pair show the same link. Keep the saved IDs even when
// someone corrects a name or a roll number after entering conditions.
export function peerGrid(body,initial,esc,edited,room,people=[],received=()=>[],gradeDuplicate=()=>false){
 const remote=new Map(people.map(p=>[p.id,p.apartRefs||[]])),together=new Map(people.map(p=>[p.id,p.togetherRefs||[]]))
 const dialog=body.closest('dialog'),panel=dialog.querySelector('#peerPicker')
 const rows=()=>Array.from(body.rows)
 const pupils=()=>rows().map(r=>({prev:room.prev,id:rowId(r),name:field(r,'name').value.trim(),num:field(r,'num').value.trim()})).filter(p=>p.name)
 let rules=initial.slice(),active
 function token(list,p){
  if(!p)return ''
  if(identify(list,p.name).length===1&&!/[,，\n]/.test(p.name))return entryToken(list,p)
  return p.num&&identify(list,p.num+'번').length===1?p.num+'번':'#'+p.id
 }
 function showReceived(){
  let count=0
  const names=duplicateNames(pupils())
  for(const row of rows()){
   const name=field(row,'name')
   const pupil={id:rowId(row),name:name.value.trim(),num:field(row,'num').value}
   const duplicate=!!pupil.name&&(names.has(normName(pupil))||gradeDuplicate(pupil))
   name.classList.toggle('same-given-name',duplicate)
   name.title=duplicate?'동명이인 · 성이 달라도 이름이 같은 학생이 있습니다.':''
   for(const key of keys){
    const input=field(row,key),labels=received(pupil,key==='together')
    let notice=input.parentElement.querySelector('.received-peer')
    if(!labels.length){
     notice?.remove()
     input.removeAttribute('aria-describedby')
     input.removeAttribute('placeholder')
     continue
    }
    count+=labels.length
    if(!notice){
     notice=document.createElement('small')
     notice.className='received-peer'
     notice.id='incoming-'+key+'-'+rowId(row)
     input.setAttribute('aria-describedby',notice.id)
     input.placeholder=' '
     input.after(notice)
    }
    notice.textContent='↳ '+labels.join(', ')
    notice.classList.toggle('one-peer',labels.length===1)
    notice.title='다른 반에서 입력한 '+(key==='together'?'함께':'분리')+' 조건 · '+labels.join(', ')
   }
  }
  const n=rules.length+[...remote.values(),...together.values()].flat().length
  dialog.querySelector('#linkCount').textContent=(n?'함께·분리 '+n+'건':'다른 반도 이름으로 입력')+(count?' · 받은 요청 '+count+'건':'')
  if(active)showPicker()
 }
 function sync(){
  const list=pupils(),map=new Map(list.map(p=>[p.id,p]))
  for(const row of rows()){
   for(const k of keys){
    const input=field(row,k)
    if(input.hasAttribute('data-pending'))continue
    const ids=peers(rules,rowId(row),k==='together')
    const refs=(k==='apart'?remote:together).get(rowId(row))||[]
    input.value=ids.map(id=>token(list,map.get(id))).concat(refs).join(', ')
    input.title=ids.map(id=>map.get(id)).filter(Boolean).map(p=>p.num+'번 '+p.name).concat(refs.map(name=>name+' · 수합 시 연결')).join(', ')
    input.classList.toggle('grade-ref',!!refs.length)
   }
  }
  showReceived()
 }
 function settle(input){
  if(!input?.hasAttribute('data-pending'))return true
  if(input.dataset.declined)return false
  const row=input.closest('tr'),key=input.dataset.key
  try{
   if(input.value.trim()&&!field(row,'name').value.trim())throw Error('먼저 이 줄에 학생 이름을 입력하세요.')
   const saved=key==='apart'?remote:together
   const list=pupils(),id=rowId(row),known=saved.get(id)||[]
   const {local,refs}=splitApart(input.value,room.prev,list,known)
   const next=editPeers(list,rules,id,key,local,input.dataset.pending==='add')
   try{confirmOtherClass(refs,known,undefined,key)}catch(e){input.dataset.declined='1';throw e}
   saved.set(id,refs)
   rules=next
   input.removeAttribute('data-pending')
   input.removeAttribute('aria-invalid')
   if(refs.some(ref=>!known.includes(ref)))input.dispatchEvent(new Event('peer-confirmed',{bubbles:true}))
   return true
  }catch(e){
   input.title=e.message
   input.setAttribute('aria-invalid','true')
   return false
  }
 }
 function flush(){
  for(const input of body.querySelectorAll('[data-pending]'))settle(input)
  sync()
  return body.querySelector('[data-pending]')
 }
 function showPicker(){
  if(!active)return
  const list=pupils(),id=rowId(active.closest('tr')),key=active.dataset.key
  const pupil=list.find(p=>p.id===id)
  let terms=active.value,refs=[]
  const known=(key==='apart'?remote:together).get(id)||[]
  try{({local:terms,refs}=splitApart(terms,room.prev,list,known))}catch{}
  const {ids,problems}=resolveList(list,terms,id)
  const help=!pupil?'기본 정보에서 이름을 입력하세요.':active.getAttribute('aria-invalid')?active.title:
   problems.length?problems[0].term+' · '+problems[0].error:refs.length?refs.join(', ')+(refs.some(v=>bareName(v)&&!known.includes(v))?' · 입력을 마치면 다른 반 학생인지 확인합니다.':' · 학년 수합 시 연결'):'다른 반은 성명만 입력하세요. 성명까지 같으면 2반 3번처럼 적으세요.'
  const incoming=received(pupil,key==='together')
  panel.dataset.kind=key
  panel.innerHTML='<button type="button" class="close-picker" aria-label="학생 선택 닫기">×</button><strong>'+(pupil?esc(pupil.num+'번 '+pupil.name)+' · ':'')+labels[key]+'</strong>'+
   (incoming.length?'<div class="received-peer">다른 반에서 입력한 '+(key==='together'?'함께':'분리')+' 조건 · '+esc(incoming.join(', '))+'</div>':'')+
   '<p role="status" class="'+(problems.length||active.getAttribute('aria-invalid')?'warn':'')+'">'+esc(help)+'</p>'+
   '<div class="peer-buttons">'+list.filter(p=>p.id!==id).map(p=>'<button type="button" data-choose="'+p.id+'" aria-pressed="'+ids.includes(p.id)+'" '+(!pupil?'disabled':'')+'><small>'+esc(p.num)+'</small><span>'+esc(p.name)+'</span></button>').join('')+'</div>'
 }
 function select(input){
  if(active)active.closest('td').classList.remove('editing')
  dialog.classList.toggle('peer-grid',!!input)
  active=input
  if(active){active.closest('td').classList.add('editing');showPicker()}
 }
 function mode(on,focus=null){
  if(on){
   const problem=flush()
   const row=rows().find(r=>field(r,'name').value.trim())||body.rows[0]
   const target=focus||problem||active||field(row,'apart')
   select(target)
   target.focus({preventScroll:true})
   target.scrollIntoView({block:'nearest',inline:'nearest'})
  }else select(null)
 }
 body.addEventListener('focusin',e=>{
  if(keys.includes(e.target.dataset.key))select(e.target)
  else if(active)select(null)
 })
 body.addEventListener('input',e=>{
  const t=e.target
  if(['name','num'].includes(t.dataset.key))showReceived()
  if(!keys.includes(t.dataset.key))return
  delete t.dataset.declined
  t.dataset.pending='edit'
  t.removeAttribute('aria-invalid')
  showPicker()
 })
 body.addEventListener('focusout',e=>{
  const t=e.target
  if(keys.includes(t.dataset.key)){
   settle(t);sync()
   if(t===active&&t.getAttribute('aria-invalid')&&!panel.contains(e.relatedTarget))showPicker()
  }else if(['name','num'].includes(t.dataset.key)&&rules.length)sync()
 })
 panel.addEventListener('pointerdown',e=>{if(e.target.closest('button')&&e.pointerType==='mouse')e.preventDefault()})
 panel.addEventListener('click',e=>{
  if(e.target.closest('.close-picker')){active?.blur();select(null);return}
  const b=e.target.closest('[data-choose]')
  if(!b||!active)return
  const list=pupils(),id=Number(b.dataset.choose),p=list.find(v=>v.id===id)
  if(!p)return
  const terms=parts(active.value)
  const chosen=terms.findIndex(t=>identify(list,t).some(v=>v.id===id))
  if(chosen<0)terms.push(token(list,p))
  else if(identify(list,terms[chosen]).length>1)terms[chosen]=token(list,p)
  else terms.splice(chosen,1)
  active.value=terms.join(', ')
  delete active.dataset.declined
  active.dataset.pending='edit'
  edited()
  settle(active);sync()
  active.focus({preventScroll:true})
  showPicker()
 })
 sync()
 function restore(saved,data){
  rules=saved
  rows().forEach((r,i)=>{remote.set(rowId(r),data[i]?.refs||[]);together.set(rowId(r),data[i]?.withRefs||[])})
  sync()
 }
 return {restore,mode,flush,sync,showReceived,showPicker,refs:(id,same=false)=>(same?together:remote).get(id)||[],rules:()=>rules}
}
