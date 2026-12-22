import {parts,resolveList,parseList,identify,mergeRules,entryToken} from './entry.js'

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
export function peerGrid(body,initial,esc,edited,room){
 const dialog=body.closest('dialog'),panel=dialog.querySelector('#peerPicker')
 const rows=()=>Array.from(body.rows)
 const pupils=()=>rows().map(r=>({prev:room.prev,id:rowId(r),name:field(r,'name').value.trim(),num:field(r,'num').value.trim()})).filter(p=>p.name)
 let rules=initial.slice(),active
 function token(list,p){
  if(!p)return ''
  if(identify(list,p.name).length===1&&!/[,，\n]/.test(p.name))return entryToken(list,p)
  return p.num&&identify(list,p.num+'번').length===1?p.num+'번':'#'+p.id
 }
 function sync(){
  const list=pupils(),map=new Map(list.map(p=>[p.id,p]))
  for(const row of rows()){
   for(const k of keys){
    const input=field(row,k)
    if(input.hasAttribute('data-pending'))continue
    const ids=peers(rules,rowId(row),k==='together')
    input.value=ids.map(id=>token(list,map.get(id))).join(', ')
    input.title=ids.map(id=>map.get(id)).filter(Boolean).map(p=>p.num+'번 '+p.name).join(', ')
   }
  }
  dialog.querySelector('#linkCount').textContent=rules.length?' '+rules.length+'건':''
 }
 function settle(input){
  if(!input?.hasAttribute('data-pending'))return true
  const row=input.closest('tr'),key=input.dataset.key
  try{
   if(input.value.trim()&&!field(row,'name').value.trim())throw Error('먼저 이 줄에 학생 이름을 입력하세요.')
   rules=editPeers(pupils(),rules,rowId(row),key,input.value,input.dataset.pending==='add')
   input.removeAttribute('data-pending')
   input.removeAttribute('aria-invalid')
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
  const {ids,problems}=resolveList(list,active.value,id)
  const help=!pupil?'기본 정보에서 이름을 입력하세요.':active.getAttribute('aria-invalid')?active.title:
   problems.length?problems[0].term+' · '+problems[0].error:'이름을 누르면 선택하거나 해제합니다.'
  panel.dataset.kind=key
  panel.innerHTML='<strong>'+(pupil?esc(pupil.num+'번 '+pupil.name)+' · ':'')+labels[key]+'</strong>'+
   '<p role="status" class="'+(problems.length||active.getAttribute('aria-invalid')?'warn':'')+'">'+esc(help)+'</p>'+
   '<div class="peer-buttons">'+list.filter(p=>p.id!==id).map(p=>'<button type="button" data-choose="'+p.id+'" aria-pressed="'+ids.includes(p.id)+'" '+(!pupil?'disabled':'')+'><small>'+esc(p.num)+'</small><span>'+esc(p.name)+'</span></button>').join('')+'</div>'
 }
 function select(input){
  if(active)active.closest('td').classList.remove('editing')
  active=input
  if(active){active.closest('td').classList.add('editing');showPicker()}
 }
 function mode(on,focus=null){
  dialog.classList.toggle('peer-grid',on)
  for(const button of dialog.querySelectorAll('[data-grid-mode]'))button.setAttribute('aria-pressed',(button.dataset.gridMode==='peers')===on)
  if(on){
   const problem=flush()
   const row=rows().find(r=>field(r,'name').value.trim())||body.rows[0]
   const target=focus||problem||active||field(row,'apart')
   select(target)
   target.focus({preventScroll:true})
   target.scrollIntoView({block:'nearest',inline:'nearest'})
  }else select(null)
 }
 for(const button of dialog.querySelectorAll('[data-grid-mode]'))button.addEventListener('click',()=>mode(button.dataset.gridMode==='peers'))
 body.addEventListener('focusin',e=>{
  if(keys.includes(e.target.dataset.key))select(e.target)
 })
 body.addEventListener('input',e=>{
  const t=e.target
  if(!keys.includes(t.dataset.key))return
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
  active.dataset.pending='edit'
  edited()
  settle(active);sync()
  active.focus({preventScroll:true})
  showPicker()
 })
 sync()
 return {mode,flush,sync,showPicker,rules:()=>rules}
}
