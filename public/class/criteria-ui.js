import {traitKeys} from './traits.js'
import {traitChecklist,bindTraitChecklist,axisChoice} from './balance-options.js'
import {axes,criteria,custom,scale,mergeMarks} from './criteria.js'
import {originalOrder,fields} from './engine.js'

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const guide=()=>'<div class="level-key">'+scale.map((text,i)=>'<span><b>'+(i+1)+'</b> '+text+'</span>').join('')+'</div>'
const options=(n,full=false)=>'<option value="">—</option>'+scale.map((title,i)=>'<option value="'+(i+1)+'" '+(n===i+1?'selected':'')+'>'+(i+1)+(full?' · '+title:'')+'</option>').join('')
const makeId=()=>'x'+crypto.randomUUID().replaceAll('-','').slice(0,16)
export function markFields(rubric,p){
 const cols=axes(rubric)
 if(!cols.length)return ''
 const detail=rubric.advanced
 return '<h3 class="sub">'+(detail?'세부분류 <small>미입력은 계산에서 제외</small>':'추가 분류')+'</h3><div class="mark-fields">'+cols.map(({key,name})=>{
  const n=p.marks?.[key]
  return detail?'<label>'+esc(name)+'<select id="mark-'+key+'">'+options(n,true)+'</select></label>':
   '<label class="check-item"><input id="mark-'+key+'" type="checkbox" '+(n?'checked':'')+'>'+esc(name)+'</label>'
 }).join('')+'</div>'
}
export function readMarkFields(rubric,p){
 const values={}
 for(const {key} of axes(rubric)){
  const el=document.getElementById('mark-'+key)
  if(el)values[key]=el.type==='checkbox'?Number(el.checked):+el.value
 }
 return mergeMarks(p?.marks,values)
}
const addField='<div class="criteria-add"><input id="newCriterion" maxlength="18" placeholder="예) 과제 수행, 수업 집중" aria-label="새 항목명"><button id="plusCriterion" type="button" class="soft">＋ 항목 추가</button></div>'
function bindAddItem(draft,added,message){
 const input=document.getElementById('newCriterion')
 const normalize=v=>v.trim().normalize('NFC').replace(/\s/g,'').toLowerCase()
 function add(){
  try{
   const name=input.value.trim()
   if(!name)throw Error('추가할 항목명을 입력하세요.')
   if(Object.values(fields).some(label=>normalize(label)===normalize(name)))throw Error('기본 항목에 같은 이름이 있습니다. 다른 이름을 입력하세요.')
   const next=criteria({...draft,items:[...draft.items,{name,id:makeId()}]})
   draft.items=next.items
   input.value='';document.getElementById('error').hidden=true
   added(draft.items.at(-1))
   input.focus({preventScroll:true})
   return true
  }catch(e){message(e.message);return false}
 }
 document.getElementById('plusCriterion').onclick=add
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();e.stopPropagation();add()}}
 return ()=>!input.value.trim()||add()
}
export function traitForm({rubric,label,dialog,finish,practice,message}){
 const draft=criteria(rubric)
 const items=draft.items.filter(item=>draft.advanced||custom(item.id))
 const editor='<div class="trait-add"><b>우리 학년 항목</b><small>'+(draft.advanced?'빠른 입력에서 1~5등급 선택':'빠른 입력에서 체크')+'</small>'+
  addField+'<div class="trait-grid" id="gradeAxes">'+items.map(item=>axisChoice(item,!item.hidden)).join('')+'</div></div>'
 dialog(label+' · 학생 특성 선택',traitChecklist(draft,null,editor),
  finish('saveCriteria',practice?'담임 연습에 적용':'담임 화면에 적용'),'trait-editor')
 const root=document.getElementById('modal')
 const read=bindTraitChecklist(root)
 const box=root.querySelector('#gradeAxes')
 const addPending=bindAddItem(draft,item=>{
  box.insertAdjacentHTML('beforeend',axisChoice(item,true))
  box.dispatchEvent(new Event('change',{bubbles:true}))
  box.lastElementChild.scrollIntoView({block:'nearest'})
 },message)
 return ()=>{
  if(!addPending())return
  const selected=new Map([...box.querySelectorAll('[data-grade-axis]')].map(el=>[el.value,el.checked]))
  for(const item of draft.items)if(selected.has(item.id))item.hidden=!selected.get(item.id)
  return criteria({...draft,traits:read()})
 }
}
export function settingsForm({rubric,dialog,finish,label,message,suggestions}){
 const draft=criteria(rubric)
 dialog(label+' · 분류 설정','<details class="trait-setup"><summary>학생 특성 · 담임 입력 항목</summary>'+traitChecklist(draft)+'</details><div class="criteria-mode"><label><input type="checkbox" id="advanced" '+(draft.advanced?'checked':'')+'><span><b>세부분류하기 · 고급</b><small>이 학년의 모든 반에 적용 · 기본은 체크 입력</small></span></label></div>'+
  '<div id="levelInfo">'+guide()+'<p>관찰한 행동을 기준으로 평가하세요. 5등급은 집중 지원이 필요한 단계입니다. 등급별 인원과 평균을 함께 고려합니다. 다문화 배경, 특수교육 대상 여부, 운동부, 전출 예정 등은 항상 체크로 기록합니다.</p></div>'+
  '<p id="basicInfo">‘부장님 반 필수’ 항목을 추가하면 체크한 학생은 부장님이 선택한 반에 배정됩니다.</p>'+
  addField+'<div id="suggested"><button type="button" class="text" id="getSuggestions">공통 항목에서 가져오기</button></div><div id="criterionList"></div>'+
  '<small class="criteria-note">체크와 등급은 따로 저장합니다. 모드를 바꾸거나 체크를 해제해도 기존 입력값은 유지됩니다. 설정 변경 후 새로 배정하면 반영됩니다.</small><a class="try-levels" href="./practice.html?role=levels" target="_blank" rel="noopener noreferrer">가상 220명으로 세부분류 배정 체험하기 ↗</a>',finish('saveCriteria','설정 저장'),'criteria-editor')
 const $=id=>document.getElementById(id)
 const readTraits=bindTraitChecklist($('modal'))
 function draw(){
  $('levelInfo').hidden=!draft.advanced
  $('basicInfo').hidden=draft.advanced
  $('criterionList').innerHTML=draft.items.map((item,i)=>{
   if(!draft.advanced&&!custom(item.id))return ''
   return '<div class="criterion-line '+(item.hidden?'muted':'')+'"><label class="row"><input type="checkbox" data-use-item="'+i+'" '+(item.hidden?'':'checked')+' aria-label="'+esc(item.name)+' 사용">사용</label><input data-index="'+i+'" aria-label="'+(i+1)+'번째 분류 항목" maxlength="18" value="'+esc(item.name)+'"><small>'+(custom(item.id)?'추가':'기본')+'</small></div>'
  }).join('')
 }
 $('advanced').onchange=e=>{draft.advanced=e.target.checked;draw()}
 $('criterionList').oninput=e=>{
  const i=e.target.dataset.index
  if(i===undefined)return
  draft.items[i].name=e.target.value
  e.target.closest('.criterion-line').querySelector('[data-use-item]').setAttribute('aria-label',e.target.value+' 사용')
 }
 $('criterionList').onchange=e=>{
  const i=e.target.dataset.useItem
  if(i===undefined)return
  draft.items[i].hidden=!e.target.checked
  e.target.closest('.criterion-line').classList.toggle('muted',!e.target.checked)
 }
 const addPending=bindAddItem(draft,()=>{
  draw()
  $('criterionList').lastElementChild.scrollIntoView({block:'nearest'})
 },message)
 $('getSuggestions').onclick=async e=>{
  const link=e.target
  link.disabled=true
  try{
   const names=await suggestions()
   if(!link.isConnected)return
   const key=name=>name.trim().normalize('NFC').replace(/\s/g,'').toLowerCase()
   const existing=new Set(draft.items.map(item=>key(item.name)))
   const choices=names.filter(name=>!existing.has(key(name)))
   if(!choices.length){link.textContent=names.length?'공통 항목이 이미 목록에 있습니다.':'등록된 공통 항목이 없습니다.';return}
   $('suggested').innerHTML=choices.map(name=>'<label class="balance-check"><input type="checkbox" value="'+esc(name)+'">'+esc(name)+'</label>').join('')
  }catch(e){if(link.isConnected){link.disabled=false;message(e.message)}}
 }
 draw()
 return ()=>{
  if(!addPending())return
  const selected=[...$('suggested').querySelectorAll('input:checked')].map(input=>({name:input.value,id:makeId()}))
  const traits=readTraits()
  if(draft.traits||traits.length!==traitKeys.length||selected.length||draft.items.some(item=>custom(item.id)&&!item.hidden))draft.traits=traits
  const next=criteria({...draft,items:[...draft.items,...selected]})
  if(draft.advanced&&!axes(next).length)throw Error('분류 항목을 한 개 이상 선택하세요.')
  return next
 }
}
export function markGrid({state,dialog,finish,message,filter}){
 const cols=axes(state.criteria),detail=state.criteria.advanced
 const all=[...state.people].sort(originalOrder)
 const rooms=[...new Set(all.map(p=>p.prev))]
 const changes=new Map()
 const code=(p,key)=>p.marks?.[key]||0
 const current=(p,key)=>changes.get(p.id)?.[key]??code(p,key)
 let list=[],undo=[]
 const $=id=>document.getElementById(id)
 dialog(detail?'세부분류 입력':'추가 분류 입력','<div class="mark-top"><select id="markRoom" aria-label="출신 반 선택"><option value="">전체 반</option>'+rooms.map(r=>'<option value="'+esc(r)+'" '+(filter===r?'selected':'')+'>'+esc(r.replace(/반$/,''))+'반</option>').join('')+'</select><input id="markQuery" placeholder="학생 이름 검색" aria-label="학생 이름 검색"><label><input id="missingMarks" type="checkbox">미입력만</label><button type="button" id="undoMarks">실행 취소</button></div>'+
  (detail?guide():'')+'<p class="mark-help">'+(detail?'숫자 1~5를 누르면 다음 학생으로 이동합니다. Delete로 지우고, 엑셀에서 복사한 여러 칸을 붙여넣을 수도 있습니다.':'해당하는 칸만 체크하세요.')+'</p>'+
  '<div class="mark-scroll"><table id="markTable"><thead><tr><th>출신 · 번호</th><th>이름</th>'+cols.map(c=>'<th>'+esc(c.name)+'</th>').join('')+'</tr></thead><tbody id="markRows"></tbody></table></div>',
  '<small id="markStatus"></small>'+finish('applyMarks',state.plans.length?'변경 미리보기':'명단에 저장'),'mark-grid')
 $('markRoom').hidden=rooms.length===1
 $('missingMarks').parentElement.hidden=!detail
 const rows=$('markRows')
 const get=(i,j)=>rows.querySelector('[data-r="'+i+'"][data-c="'+j+'"]')
 function status(){
  const total=all.length*cols.length,n=all.reduce((a,p)=>a+cols.filter(c=>current(p,c.key)).length,0)
  $('markStatus').textContent=(detail?'입력 '+n+' / '+total+'칸':'체크 '+n+'건')+' · 수정 '+changes.size+'명'
  $('undoMarks').disabled=!undo.length
 }
 function paint(el,n){
  if(detail)el.value=n||''
  else el.checked=!!n
  el.dataset.level=String(n)
 }
 function draw(){
  list=all.filter(p=>(!$('markRoom').value||p.prev===$('markRoom').value)&&p.name.includes($('markQuery').value.trim())&&
   (!$('missingMarks').checked||cols.some(c=>!current(p,c.key))))
  rows.innerHTML=list.map((p,i)=>'<tr><td>'+esc(p.prev.replace(/반$/,''))+'반 · '+esc(p.num)+'</td><th scope="row">'+esc(p.name)+'</th>'+cols.map(({key,name},j)=>{
   const n=current(p,key),attrs='data-r="'+i+'" data-c="'+j+'" data-level="'+n+'" aria-label="'+esc(p.name+' '+name)+'"'
   return '<td>'+(detail?'<select '+attrs+'>'+options(n)+'</select>':'<input type="checkbox" '+attrs+(n?' checked':'')+'>')+'</td>'
  }).join('')+'</tr>').join('')||'<tr><td colspan="'+(cols.length+2)+'">해당하는 학생이 없습니다.</td></tr>'
  status()
 }
 function apply(entries,remember=true){
  const history=[]
  for(const [p,key,n] of entries){
   const old=current(p,key)
   if(old===n)continue
   history.push([p,key,old])
   const row=changes.get(p.id)||{}
   if(n===code(p,key))delete row[key]
   else row[key]=n
   if(Object.keys(row).length)changes.set(p.id,row)
   else changes.delete(p.id)
   const el=get(list.indexOf(p),cols.findIndex(c=>c.key===key))
   if(el)paint(el,n)
  }
  if(remember&&history.length)undo.push(history)
  $('error').hidden=true
  status()
 }
 $('undoMarks').onclick=()=>apply(undo.pop()||[],false)
 $('markRoom').onchange=$('missingMarks').onchange=$('markQuery').oninput=draw
 rows.onchange=e=>{
  const el=e.target
  apply([[list[+el.dataset.r],cols[+el.dataset.c].key,detail?+el.value:Number(el.checked)]])
 }
 rows.onkeydown=e=>{
  const el=e.target,i=+el.dataset.r,j=+el.dataset.c
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const move={Enter:[e.shiftKey?-1:1,0],ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key]
  if(move){e.preventDefault();e.stopPropagation();get(i+move[0],j+move[1])?.focus();return}
  if(!detail||!/^(?:[0-5]|Delete|Backspace)$/.test(e.key))return
  e.preventDefault();e.stopPropagation()
  const n=Number(e.key)||0
  apply([[list[i],cols[j].key,n]])
  if(n)get(i+1,j)?.focus()
 }
 rows.addEventListener('paste',e=>{
  if(!detail)return
  e.preventDefault();e.stopPropagation()
  const values=e.clipboardData.getData('text').replace(/\r/g,'').replace(/\n$/,'').split('\n')
  const updates=[]
  for(const [i,row] of values.entries())for(const [j,value] of row.split('\t').entries()){
   const p=list[i+Number(e.target.dataset.r)],col=cols[j+Number(e.target.dataset.c)]
   if(!p||!col)return message('붙여넣을 범위가 표를 벗어납니다. 시작 위치를 확인하세요.')
   const clean=value.trim().replace(/등급$/,'').trim()
   if(!clean)continue
   if(!/^[1-5]$/.test(clean))return message((i+1)+'번째 줄에 잘못된 등급이 있습니다. 1~5만 붙여넣으세요.')
   updates.push([p,col.key,+clean])
  }
  apply(updates)
 })
 draw()
 return {dirty:()=>changes.size>0,updates:()=>all.filter(p=>changes.has(p.id)).map(p=>({id:p.id,marks:mergeMarks(p.marks,changes.get(p.id))}))}
}
