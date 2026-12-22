import {tags,scoreOf} from './engine.js'
import {parts,entryToken,parseList,links,mergeRules,shortName,resolveList} from './entry.js'

export function manualUI({$, $$, btn, esc, dialog, finish, opt, getState, person, toast, message, isTeacher, commit, saveRules}){
 const flagFields=selected=>'<div class="taglist">'+Object.entries(tags).map(([k,t])=>'<label class="row"><input type="checkbox" name="flag" value="'+k+'" '+(selected?.includes(k)?'checked':'')+'>'+t+'</label>').join('')+'</div>'
 const listField=(id,label,example,value='',skip=0)=>'<div class="named-list"><label>'+label+'<input autocomplete="off" id="'+id+'" data-list="'+skip+'" placeholder="'+esc(example)+'" value="'+esc(value)+'" aria-describedby="'+id+'-match"></label><div class="matches" id="'+id+'-match" aria-live="polite"></div></div>'
 function hint(input){
  const {people}=getState(),box=$('#'+input.id+'-match')
  const {ids,problems}=resolveList(people,input.value,Number(input.dataset.list))
  const ok=ids.map(id=>'<span>'+esc(shortName(person(id)))+'</span>')
  box.innerHTML=ok.join('')+problems.map(({term,error,found})=>'<div class="problem">'+esc(term+' · '+error)+found.map(p=>btn('resolve:'+p.id,esc(shortName(p))+' · #'+p.id,'','small','data-field="'+input.id+'" data-term="'+esc(term)+'"')).join('')+'</div>').join('')
 }
 function resolve(id,el){
  const field=$('#'+el.dataset.field)
  field.value=parts(field.value).map(term=>term===el.dataset.term?entryToken(getState().people,person(id)):term).join(', ')
  field.dispatchEvent(new Event('input',{bubbles:true}))
  field.focus()
 }
 function peerFields(id){
  const {people,rules}=getState()
  if(!people.length||id&&people.length===1)return ''
  const peers=same=>rules.filter(r=>r.same===same&&(r.a===id||r.b===id)).map(r=>entryToken(people,person(r.a===id?r.b:r.a))).join(', ')
  return '<div class="peer-fields">'+listField('f-apart','떨어뜨릴 학생','이름 또는 번호를 쉼표로 구분',peers(false),id)+listField('f-together','같이 둘 학생','예) 김봄, 이하늘 또는 3, 8',peers(true),id)+'</div>'
 }
 function studentRules(id,record){
  const {rules,people}=getState()
  if(!$('#f-apart'))return rules
  const keep=rules.filter(r=>r.a!==id&&r.b!==id)
  const changes=[]
  for(const [key,same] of [['apart',false],['together',true]]){
   const field=$('#f-'+key)
   const ids=parseList(people,field.value,id)
   if(ids.length)changes.push(...links(ids,same,id))
  }
  return mergeRules([...people.filter(v=>v.id!==id),record],keep,changes)
 }
 function ruleComposer(){
  const {people}=getState()
  if(people.length<2)return btn('tab:0','명단에 학생 추가하기','plus')
  return '<div class="rule-grid"><label>배정 방식<select id="kind">'+opt('apart','서로 다른 반')+opt('together','같은 반')+opt('apartFrom','한 학생과 분리')+opt('with','한 학생과 함께')+'</select></label><div id="anchorWrap" hidden>'+listField('anchor','기준 학생','이름 또는 번호')+'</div>'+
   listField('peerNames','학생 이름 또는 번호','김봄, 이여름, 박가을  또는  3, 8, 12')+
   btn('rule','조건 추가','plus','soft')+'</div><p class="hint" id="ruleTip"></p><div class="entry-alert" role="alert" hidden></div>'
 }
 function mode(){
  if(!$('#kind'))return
  const kind=$('#kind').value
  $('#anchorWrap').hidden=['apart','together'].includes(kind)
  $('#ruleTip').textContent=({apart:'쉼표로 나열한 학생들을 모두 서로 다른 반에 배정합니다.',together:'쉼표로 나열한 학생들을 모두 같은 반에 배정합니다.',apartFrom:'기준 학생과만 떨어뜨립니다. 나열한 학생끼리는 같은 반이 될 수 있습니다.',with:'기준 학생과 나열한 학생을 모두 같은 반에 배정합니다.'})[kind]+' 동명이인은 2반 3번처럼 입력하세요.'
 }
 function addRule(){
  const state=getState(),box=$('.entry-alert'),kind=$('#kind').value
  try{
   const anchors=$('#anchorWrap').hidden?[]:parseList(state.people,$('#anchor').value)
   if(!$('#anchorWrap').hidden&&anchors.length!==1)throw Error('기준 학생 한 명을 입력해 주세요.')
   const ids=parseList(state.people,$('#peerNames').value,anchors[0])
   const same=['together','with'].includes(kind)
   if(kind==='apart'&&ids.length>(isTeacher()?12:state.k))throw Error('모두 떨어뜨리려면 학생 수만큼 반이 필요합니다. 한 학생만 분리하려면 ‘한 학생과 분리’를 선택하세요.')
   const added=links(ids,same,anchors[0])
   const rules=mergeRules(state.people,state.rules,added)
   if(rules.length===state.rules.length)throw Error('이미 등록한 조건입니다.')
   box.hidden=true
   saveRules(rules,{id:anchors[0]||ids[0],kind:same?'same':'apart',links:added,label:(!anchors.length&& !same?'모두 서로 분리':same?'함께 배정':'기준 학생과 분리')+' · '+ids.map(id=>shortName(person(id))).join(', ')})
   if(!state.plans.length){
    $('#kind').value=kind;mode()
    if(anchors.length){$('#anchor').value=entryToken(state.people,person(anchors[0]));hint($('#anchor'))}
    $('#peerNames').focus({preventScroll:true})
   }
  }catch(e){box.hidden=false;box.textContent=e.message}
 }
 function gridRow(number,p={}){
  const field=(k,label,value,mode='text')=>'<input aria-label="'+number+'번째 '+label+'" data-key="'+k+'" value="'+esc(value)+'" inputmode="'+mode+'" autocomplete="off">'
  return '<tr data-id="'+(p.id||0)+'"><td>'+field('num','번호',p.num??number,'numeric')+'</td><td>'+field('name','이름',p.name)+'</td><td><div class="pair">'+['남','여'].map(v=>'<button type="button" data-sex="'+v+'" aria-label="'+number+'번째 '+v+'" aria-pressed="'+(p.sex===v)+'">'+v+'</button>').join('')+'</div></td><td>'+field('score','점수',p.score,'decimal')+'</td><td>'+field('past','5학년 때 반',p.past,'numeric')+'</td><td>'+field('note','메모',p.note)+'</td></tr>'
 }
 function addLines(count){
  const start=$$('#gridBody tr').length
  const next=Array.from($$('#gridBody [data-key=num]')).reduce((m,t)=>Math.max(m,parseInt(t.value)||0),0)
  $('#gridBody').insertAdjacentHTML('beforeend',Array.from({length:count},(_,i)=>gridRow(start+i+1,{num:next+i+1})).join(''))
 }
 function fast(){
  const {people,room}=getState()
  const existing=room?people.slice().sort((a,b)=>a.num.localeCompare(b.num,'ko',{numeric:true})):[]
  const form=room?'<b>'+esc(room.grade)+'학년 '+esc(room.prev)+'반</b>':'<label>학년<input id="batchGrade" type="number" min="1" max="6" value="5"></label><label>기존 반<input id="batchRoom" type="number" min="1" max="12" value="1"></label>'
  dialog(room?'우리 반 빠른 입력':'한 반씩 빠른 추가','<div class="batch-top row">'+form+'<span>Enter는 아래로, Tab은 옆으로 이동합니다.</span></div><div class="batch-add"><input id="batchNames" aria-label="새 학생 이름 한 번에 추가" placeholder="새 학생 이름을 쉼표로 입력하세요. 예) 김봄, 이여름, 박가을" autocomplete="off">'+btn('fillNames','이름 넣기','plus','soft')+'</div>'+
   '<div class="grid-scroll"><table class="batch"><thead><tr><th>번호</th><th>이름</th><th>성별</th><th>점수</th><th>5학년 반</th><th>메모</th></tr></thead><tbody id="gridBody">'+existing.map((p,i)=>gridRow(i+1,p)).join('')+'</tbody></table></div><div class="apart grid-help"><span>빈 줄은 건너뜁니다. 특성과 분리 조건은 명단에서 이름을 눌러 입력하세요.</span>'+btn('lines','5줄 추가','plus','text')+'</div>',finish('applyGrid','명단 적용'),'wide grid-dialog')
  addLines(existing.length?3:10)
  $('#batchNames').focus()
 }
 function fillNames(){
  const el=$('#batchNames'),names=parts(el.value)
  if(names.length>3000)return message('한 작업당 3,000명까지 가능합니다.')
  if(!names.length)return
  const rows=$$('#gridBody tr')
  let last=rows.findLastIndex(r=>Number(r.dataset.id)||r.querySelector('[data-key=name]').value.trim())+1
  if(last+names.length>rows.length)addLines(last+names.length-rows.length)
  const inputs=$$('#gridBody [data-key=name]')
  for(const n of names)inputs[last++].value=n
  el.value=''
  inputs[last-1].focus()
 }
 function applyGrid(){
  try{
   if(parts($('#batchNames').value).length>3000)throw Error('한 작업당 3,000명까지 가능합니다.')
   fillNames()
   const state=getState()
   const room=state.room||{grade:$('#batchGrade').value,prev:$('#batchRoom').value}
   if(!state.room&&(!room.grade||!room.prev||!$('#batchGrade').checkValidity()||!$('#batchRoom').checkValidity()))throw Error('학년과 기존 반을 확인해 주세요.')
   const used=new Set(),people=[],old=new Map(state.people.map(p=>[p.id,p]))
   for(const [i,row] of $$('#gridBody tr').entries()){
    const {num,name,score,past,note}=Object.fromEntries([...row.querySelectorAll('input')].map(e=>[e.dataset.key,e.value.trim()]))
    const id=Number(row.dataset.id),sex=row.querySelector('[aria-pressed=true]')?.dataset.sex||''
    if(!name&&!id&&!score&&!sex&&!note&&!past)continue
    const check=(k,msg)=>{row.querySelector('[data-key='+k+']').focus();throw Error((i+1)+'번째 줄 · '+msg)}
    if(!name)check('name','이름을 입력하세요. 삭제는 학생 정보에서 할 수 있습니다.')
    if(!num||used.has(num))check('num','번호가 비어 있거나 중복되었습니다.')
    used.add(num)
    if(score&&scoreOf(score)===null)check('score','점수를 숫자로 입력하세요.')
    people.push({tags:[],fixed:0,...old.get(id),...room,id,name,sex,num,score:scoreOf(score),past,note})
   }
   if(!people.length)throw Error('이름을 한 명 이상 입력하세요.')
   if(people.length+(state.room?0:state.people.length)>3000)throw Error('한 작업당 3,000명까지 가능합니다.')
   if(!state.room&&state.people.some(p=>String(p.grade).replace(/학년$/,'')===room.grade&&String(p.prev).replace(/반$/,'')===room.prev&&used.has(p.num)))throw Error('명단에 같은 반과 번호가 있습니다. 기존 반과 번호를 확인하세요.')
   if(state.plans.length&&!confirm('명단이 바뀌어 배정표를 다시 만들어야 합니다. 적용할까요?'))return
   commit(people)
   toast(people.length+'명의 정보를 명단에 반영했습니다.')
  }catch(e){message(e.message)}
 }
 document.addEventListener('click',e=>{
  const el=e.target.closest('[data-sex]')
  if(!el)return
  for(const b of el.parentElement.children)b.setAttribute('aria-pressed',b===el&&b.getAttribute('aria-pressed')!=='true')
 })
 document.addEventListener('change',e=>{
  const el=e.target
  if(el.id==='kind'){mode();$('.entry-alert').hidden=true}
  if(['flag','qtag'].includes(el.name)&&el.checked&&['high','mid'].includes(el.value)){
   $('input[name='+el.name+'][value='+(el.value==='high'?'mid':'high')+']').checked=false
  }
 })
 document.addEventListener('input',e=>{
  if(e.target.hasAttribute('data-list'))hint(e.target)
  if(e.target.closest('.record,.grid-dialog')&&$('#error'))$('#error').hidden=true
  if(e.target.closest('.rule-grid'))$('.entry-alert').hidden=true
 })
 function enter(e){
  const el=e.target
  if(el.id==='batchNames'){fillNames();return true}
  if(el.dataset.key){
   const row=el.closest('tr')
   if(!row.nextElementSibling)addLines(5)
   row.nextElementSibling.querySelector('[data-key='+el.dataset.key+']').focus()
   return true
  }
  if(el.closest('.rule-grid')&&el.tagName==='INPUT'){addRule();return true}
  return false
 }
 return {flagFields,peerFields,studentRules,listField,hint,resolve,ruleComposer,mode,addRule,fast,lines:()=>addLines(5),fillNames,applyGrid,enter}
}
