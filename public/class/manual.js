import {answerLabel,askNumbers} from './number-request.js'
import {markColumns,markPatch,paintMarks,rowMarks,traitPages} from './grid-marks.js'
import {inputTraits,editTags} from './traits.js'
import {peerGrid} from './peer-grid.js'
import {quickRows,nameOnlyRows} from './quick-entry.js'
import {tags,scoreOf} from './engine.js'
import {splitApart,confirmOtherClass,bareName,parts,fifthRoom,entryToken,parseList,links,mergeRules,shortName,resolveList} from './entry.js'

export const guidedInput=true

export function manualUI({practice=false,received=()=>[],gradeDuplicate=()=>false,$, $$, btn, esc, dialog, finish, opt, getState, person, toast, message, isTeacher, commit, saveRules}){
 const enabled=()=>inputTraits(getState().criteria).map(key=>[key,tags[key]])
 const flagFields=selected=>'<div class="taglist">'+enabled().map(([k,t])=>'<label class="row"><input type="checkbox" name="flag" value="'+k+'" '+(selected?.includes(k)?'checked':'')+'>'+t+'</label>').join('')+'</div>'
 const listField=(id,label,example,value='',skip=0)=>'<div class="named-list"><label>'+label+'<input autocomplete="off" id="'+id+'" data-list="'+skip+'" placeholder="'+esc(example)+'" value="'+esc(value)+'" aria-describedby="'+id+'-match"></label><div class="matches" id="'+id+'-match" aria-live="polite"></div></div>'
 function hint(input){
  const {people}=getState(),box=$('#'+input.id+'-match')
  let local=input.value,refs=[]
  const peer=input.id==='peerNames'&&['apartFrom','with','together'].includes($('#kind')?.value)
  if(isTeacher()&&(peer||input.matches('#f-apart,#f-together'))){
   const prop=input.id==='f-together'?'togetherRefs':'apartRefs'
   input.approved??=person(Number(input.dataset.list))?.[prop]||[]
   try{({local,refs}=splitApart(local,getState().room.prev,people,input.approved))}catch{}
  }
  const {ids,problems}=resolveList(people,local,Number(input.dataset.list))
  const ok=ids.map(id=>'<span>'+esc(shortName(person(id)))+'</span>')
  box.innerHTML=ok.join('')+refs.map(ref=>'<span>'+esc(ref)+(bareName(ref)&&!input.approved.includes(ref)?' · 다른 반 확인 필요':' · 수합 시 연결')+'</span>').join('')+problems.map(({term,error,found})=>'<div class="problem">'+esc(term+' · '+error)+found.map(p=>btn('resolve:'+p.id,esc(shortName(p))+' · #'+p.id,'','small','data-field="'+input.id+'" data-term="'+esc(term)+'"')).join('')+'</div>').join('')
 }
 function resolve(id,el){
  const field=$('#'+el.dataset.field)
  field.value=parts(field.value).map(term=>term===el.dataset.term?entryToken(getState().people,person(id)):term).join(', ')
  field.dispatchEvent(new Event('input',{bubbles:true}))
  field.focus()
 }
 function peerFields(id){
  const {people,rules}=getState()
  if(!isTeacher()&&(!people.length||id&&people.length===1))return ''
  const peers=same=>rules.filter(r=>r.same===same&&(r.a===id||r.b===id)).map(r=>entryToken(people,person(r.a===id?r.b:r.a))).join(', ')
  return '<div class="peer-fields">'+listField('f-apart','떨어뜨릴 학생','4, 김봄, 2반 3번',[peers(false),...(isTeacher()?person(id)?.apartRefs||[]:[])].filter(Boolean).join(', '),id)+listField('f-together','같이 둘 학생','예) 김봄, 이하늘 또는 3, 8',[peers(true),...(isTeacher()?person(id)?.togetherRefs||[]:[])].filter(Boolean).join(', '),id)+'</div>'
 }
 function showReceived(){
  if(!isTeacher())return
  const body=$('#gridBody')
  if(body)body.peers?.showReceived()
  const field=$('#f-apart')
  if(!field)return
  const id=Number(field.dataset.list)||Math.max(0,...getState().people.map(p=>p.id))+1
  const p={id,name:$('#f-name').value,num:$('#f-num').value}
  for(const same of [false,true]){
   const labels=received(p,same),key=same?'receivedTogether':'receivedRecord'
   let notice=$('#'+key)
   if(!notice){
    notice=document.createElement('div')
    notice.id=key
    notice.className='received-peer'
    $(same?'#f-together':'#f-apart').closest('.named-list').append(notice)
   }
   notice.hidden=!labels.length
   notice.textContent=labels.length?'다른 반에서 입력한 '+(same?'함께':'분리')+' 조건 · '+labels.join(', '):''
  }
 }
 function approveField(input,refs){
  if(input.dataset.declined)throw Error('다른 반으로 등록하지 않았습니다. 이름을 확인해 주세요.')
  const known=input.approved||[]
  try{confirmOtherClass(refs,known,undefined,input.id.slice(2))}catch(e){input.dataset.declined='1';throw e}
  input.approved=refs
  hint(input)
  if(refs.some(ref=>!known.includes(ref)))input.dispatchEvent(new Event('peer-confirmed',{bubbles:true}))
 }
 document.addEventListener('focusout',e=>{
  const input=e.target
  if(!isTeacher()||!input.matches('#f-apart,#f-together')||!input.closest('dialog[open]')||e.relatedTarget?.closest('[data-act=cancel]'))return
  try{
   const {room,people}=getState()
   const id=Number(input.dataset.list)
   const list=[...people.filter(p=>p.id!==id),{...room,id,name:$('#f-name').value,num:$('#f-num').value}]
   const {local,refs}=splitApart(input.value,room.prev,list,input.approved)
   parseList(list,local,id)
   approveField(input,refs)
  }catch(error){message(error.message)}
 })
 function confirmActive(){
  const input=document.activeElement
  if(input?.matches('#gridBody [data-key=apart],#gridBody [data-key=together],#f-apart,#f-together'))input.blur()
 }
 function studentRules(id,record){
  const {rules,people}=getState()
  if(!$('#f-apart'))return rules
  const keep=rules.filter(r=>r.a!==id&&r.b!==id)
  const changes=[]
  for(const [key,same] of [['apart',false],['together',true]]){
   const field=$('#f-'+key)
   const list=isTeacher()?[...people.filter(p=>p.id!==id),{...record,id}]:people
   const {local,refs}=splitApart(field.value,isTeacher()?getState().room.prev:null,list,field.approved)
   if(isTeacher())record[key+'Refs']=refs
   const ids=parseList(list,local,id)
   if(isTeacher())approveField(field,refs)
   if(ids.length)changes.push(...links(ids,same,id))
  }
  return mergeRules([...people.filter(v=>v.id!==id),{...record,id}],keep,changes)
 }
 function ruleComposer(){
  const {people}=getState()
  if(people.length<(isTeacher()?1:2))return btn('tab:0','명단에 학생 추가하기','plus')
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
   const same=['together','with'].includes(kind),key=same?'together':'apart'
   const prop=key+'Refs',anchor=person(anchors[0])
   const text=$('#peerNames').value
   const {local,refs}=isTeacher()&&(same||kind==='apartFrom')?splitApart(text,state.room.prev,state.people,anchor?.[prop]):{local:text,refs:[]}
   const ids=parseList(state.people,local,anchors[0])
   const source=anchor||person(ids[0])
   if(refs.length&&!source)throw Error('우리 반 학생을 한 명 이상 입력하세요.')
   const known=source?.[prop]||[]
   if(kind==='apart'&&ids.length>(isTeacher()?12:state.k))throw Error('모두 떨어뜨리려면 학생 수만큼 반이 필요합니다. 한 학생만 분리하려면 ‘한 학생과 분리’를 선택하세요.')
   const added=refs.length&&ids.length+anchors.length===1?[]:links(ids,same,anchors[0])
   const rules=mergeRules(state.people,state.rules,added)
   const fresh=refs.filter(v=>!known.includes(v))
   if(rules.length===state.rules.length&&!fresh.length)throw Error('이미 등록한 조건입니다.')
   confirmOtherClass(fresh,[],undefined,key)
   box.hidden=true
   saveRules(rules,{refs:fresh,id:anchors[0]||ids[0],kind:same?'same':'apart',links:added,label:(!anchors.length&& !same?'모두 서로 분리':same?'함께 배정':'기준 학생과 분리')+' · '+ids.map(id=>shortName(person(id))).join(', ')})
   if(!state.plans.length){
    $('#kind').value=kind;mode()
    if(anchors.length){$('#anchor').value=entryToken(state.people,person(anchors[0]));hint($('#anchor'))}
    $('#peerNames').focus({preventScroll:true})
   }
  }catch(e){box.hidden=false;box.textContent=e.message}
 }
 const edited=()=>{const grid=$('#gridBody');if(grid)grid.dataset.edited='true'}
 const hasEdits=()=>!!$('#gridBody[data-edited=true]')||!!$('.names-open #nameSource')?.value.trim()
 const allowClose=()=>!hasEdits()||confirm('명단에 적용하지 않은 입력 내용이 있습니다. 저장하지 않고 닫을까요?')
 function moreRows(){
  const first=$$('#gridBody tr').length
  addLines(5)
  peers()?.mode(false)
  cell($$('#gridBody tr')[first],'name').focus()
 }
 const grid=()=>$('#gridBody')
 const peers=()=>grid().peers
 let rowSerial=0
 const traitLabels={special:'특수교육',high:'생활지도 상',mid:'생활지도 중',support:'학습지원',model:'모범',out:'전출'}
 let columns=[],marks
 const shortLabels={high:'지도 상',mid:'지도 중',support:'학습',special:'특수'}
 const caption=(full,short)=>'<span>'+full+'</span><span class="brief">'+short+'</span>'
 const traitHeads=()=>columns.map(([k,label])=>'<th class="trait" data-kind="'+k+'" title="'+label+'">'+caption(traitLabels[k]||label,shortLabels[k]||traitLabels[k]||label)+'</th>').join('')
 function gridRow(number,p={}){
  const field=(k,label,value,mode='text')=>'<input aria-label="'+number+'번째 '+label+'" data-key="'+k+'" value="'+esc(value)+'" inputmode="'+mode+'" autocomplete="off">'
  const traits=columns.map(([k,label],i)=>'<td class="trait"><button type="button" tabindex="'+(i?-1:0)+'" data-trait="'+k+'" data-caption="'+(traitLabels[k]||label)+'" title="'+label+'" aria-label="'+number+'번째 '+label+'" aria-pressed="'+!!p.tags?.includes(k)+'"></button></td>').join('')
  const sexes=['남','여'].map(v=>'<button type="button" tabindex="'+(v===(p.sex||'남')?0:-1)+'" data-sex="'+v+'" aria-label="'+number+'번째 '+v+'" aria-pressed="'+(p.sex===v)+'">'+v+'</button>').join('')
  const others=getState().room?'<td class="peer-col">'+field('apart','떨어뜨릴 학생','')+'</td><td class="peer-col">'+field('together','같이 둘 학생','')+'</td><td class="peer-col">'+field('fixed','지정 반',p.fixed||'','numeric')+'</td>':''
  return '<tr data-uid="'+(p.id||++rowSerial)+'" data-id="'+(p.id||0)+'"><td>'+field('num','번호',p.num??number,'numeric')+'</td><td>'+field('name','이름',p.name)+'</td><td><div class="pair">'+sexes+'</div></td>'+others+'<td class="score-col">'+field('score','점수',p.score,'decimal')+'</td><td class="past-col">'+field('past','5학년 때 반',p.past,'numeric')+'</td>'+traits+marks.cells(number,p,columns.length)+'<td>'+field('note','메모',p.note)+'</td></tr>'
 }
 function addLines(count){
  const start=$$('#gridBody tr').length
  grid().style.setProperty('--grid-rows',Math.min(30,start+count))
  const next=$$('#gridBody [data-key=num]').reduce((m,t)=>Math.max(m,parseInt(t.value)||0),0)
  $('#gridBody').insertAdjacentHTML('beforeend',Array.from({length:count},(_,i)=>gridRow(start+i+1,{num:next+i+1})).join(''))
  grid().page?.()
 }
 function counts(){
  let n=0,male=0,female=0
  for(const r of grid().rows){
   const named=!!cell(r,'name').value.trim()
   const sex=r.querySelector('[data-sex][aria-pressed=true]')?.dataset.sex
   r.classList.toggle('missing-sex',named&&!sex)
   if(!named)continue
   n++
   if(sex==='남')male++
   if(sex==='여')female++
  }
  $('#batchCount').textContent='총 '+n+'명   ·   남 '+male+'   ·   여 '+female
  const missing=$('#missingSex')
  missing.hidden=n===male+female
  missing.textContent='성별 미입력 '+(n-male-female)+'명 ↗'
 }
 function goMissing(){
  peers()?.mode(false)
  const target=grid().querySelector('.missing-sex [data-sex]')
  target?.focus()
  target?.scrollIntoView({block:'nearest'})
 }
 function fast(source=getState()){
  columns=enabled()
  marks=markColumns(getState().criteria,esc)
  const {people,room,rules}=source
  rowSerial=Math.max(source.lastId||0,...people.map(p=>p.id))
  const existing=room?people.slice().sort((a,b)=>a.num.localeCompare(b.num,'ko',{numeric:true})):[]
  const form=room?'':'<label>학년<input id="batchGrade" type="number" min="1" max="6" value="5"></label><label>기존 반<input id="batchRoom" type="number" min="1" max="12" value="1"></label>'
  const extra=room?'<th class="peer-col apart-col" title="떨어뜨릴 학생">'+caption('떨어뜨릴 학생','분리')+'</th><th class="peer-col together" title="같이 둘 학생">'+caption('같이 둘 학생','함께')+'</th><th class="peer-col destination" title="지정 반">'+caption('지정 반','지정')+'</th>':''
  dialog(room?room.grade+'학년 '+room.prev+'반 빠른 입력':'한 반씩 빠른 추가',
   '<div class="batch-top row">'+form+'<button type="button" class="soft" id="pasteNames">'+(room?'이름만 붙여넣기':'이름 붙여넣기')+'</button><div class="batch-add"><input id="batchNames" aria-label="이름 또는 엑셀 표 추가" placeholder="이름, 이름 또는 엑셀 표" autocomplete="off">'+btn('fillNames','명단에 추가','plus','soft')+'</div><b id="batchCount" aria-live="polite"></b><button type="button" id="missingSex" hidden></button></div>'+
   '<div class="grid-layout"><div class="grid-scroll"><table class="batch"><thead><tr><th>번호</th><th>이름</th><th>성별</th>'+extra+'<th class="score-col">점수</th><th class="past-col" title="5학년 때 반">'+caption('5학년 반','5학년')+'</th>'+traitHeads()+marks.headers+'<th>메모</th></tr></thead><tbody id="gridBody">'+existing.map((p,i)=>gridRow(i+1,p)).join('')+'</tbody></table></div><aside id="peerPicker"></aside></div>',
   '<div class="row grid-help">'+btn('lines','5줄 추가','plus','text')+'<span>Enter ↓　Shift + Enter ↑　Tab →　·　성별 칸에서 1 남 / 2 여</span></div>'+finish('applyGrid','명단 적용'),'wide grid-dialog')
  addLines(Math.max(0,24-existing.length))
  existing.forEach((p,i)=>{grid().rows[i].numberFirst=p.numberFirst??null})
  if(isTeacher()&&columns.some(([key])=>key==='multi')){
   $('.grid-help button').insertAdjacentHTML('afterend','<button id="gridNumbers" type="button" class="soft">새 번호 확인</button>')
   $('#gridNumbers').onclick=()=>askRows(checkedRows())
   paintNumbers()
  }
  grid().page=traitPages(grid().closest('table'),$('.grid-dialog .batch-top'),columns.length+marks.count)
  if(room){
   $('.grid-dialog').classList.add('with-peers')
   $('.grid-dialog .dhead h2').insertAdjacentHTML('afterend','<span id="linkCount" aria-live="polite"></span>')
   grid().peers=peerGrid(grid(),rules,esc,edited,room,existing,received,gradeDuplicate)
  }
  function updateFifth(){
   const fifth=fifthRoom(room||{grade:$('#batchGrade').value,prev:$('#batchRoom').value})
   $('.grid-dialog').classList.toggle('auto-past',!!fifth)
  }
  if(!room)for(const id of ['#batchGrade','#batchRoom'])$(id).addEventListener('input',updateFifth)
  updateFifth()
  const options=$('.grid-dialog .dhead')
  const samples=practice&&room&&existing.length&&!existing.some(p=>p.score!=null)
  options.querySelector('.guide-start, [data-act=cancel]').insertAdjacentHTML('beforebegin','<button type="button" id="showScores" aria-pressed="false">'+(samples?'점수 예시 넣기':'점수 입력')+'</button>')
  const toggle=$('#showScores')
  let offerSample=samples
  function showScores(on){
   $('.grid-dialog').classList.toggle('with-scores',on)
   toggle.setAttribute('aria-pressed',on)
   offerSample=false
   toggle.textContent=on?'점수 열 접기':'점수 입력'
  }
  grid().revealScores=()=>showScores(true)
  if(existing.some(p=>p.score!=null))showScores(true)
  toggle.onclick=()=>{
   if(toggle.getAttribute('aria-pressed')==='true')return showScores(false)
   const scores=$$('#gridBody [data-key=score]')
   if(offerSample&&!scores.some(el=>el.value)){
    scores.forEach((el,i)=>{if(i&&cell(el.closest('tr'),'name').value)el.value=60+(((i===1?2:i)*29+7)%41)})
    edited()
   }
   showScores(true)
   const target=scores.find(el=>!el.value)||scores[0]
   target.focus()
   target.select()
  }
  counts()
  $('#pasteNames').onclick=openNames
  $('#missingSex').onclick=goMissing
  $('#batchNames').focus()
 }
 function openMissing(){
  if(!isTeacher())return
  fast()
  goMissing()
 }
 const cell=(row,key)=>row.querySelector('[data-key='+key+']')
 const filled=r=>Number(r.dataset.id)||r.querySelector('[aria-pressed=true],select[data-mark] option:checked:not([value=""])')||[...r.querySelectorAll('input:not([data-key=num])')].some(v=>v.value.trim())
 function openNames(){
  const modal=$('.grid-dialog')
  const batch=$('#batchNames')
  const rows=[...grid().rows]
  const start=rows.findLastIndex(filled)+1
  const existing=rows.map(r=>cell(r,'name').value.trim()).filter(Boolean)
  const next=rows.reduce((n,r)=>Math.max(n,parseInt(cell(r,'num').value)||0),0)
  const number=i=>rows[start+i]?cell(rows[start+i],'num').value:next+start+i-rows.length+1
  peers()?.mode(false)
  $('#error').hidden=true
  modal.classList.add('names-open')
  if(!$('#namesPanel')){
   $('.grid-layout').insertAdjacentHTML('beforebegin',
    '<section id="namesPanel"><div class="name-copy"><h3>한글에서 이름만 복사해 붙여넣으세요</h3>'+
    '<p>한 줄에 한 명씩 입력하거나 표의 이름 칸을 복사하세요. 쉼표와 탭, 공백으로 구분해도 됩니다.</p>'+
    '<textarea id="nameSource" aria-label="학생 이름 붙여넣기" spellcheck="false" autocomplete="off" placeholder="김봄&#10;이여름&#10;박가을"></textarea>'+
    '<small id="nameScope"></small></div><div class="name-preview"><div class="apart"><h3>명단 미리보기</h3><b id="nameCount" role="status"></b></div>'+
    '<div id="nameList"></div><div id="nameAlert" role="status"></div></div></section>')
   $('.grid-dialog .dfoot').insertAdjacentHTML('beforeend','<button type="button" class="names-action" id="backToGrid">표로 돌아가기</button><button type="button" class="names-action primary" id="confirmNames">명단 확정</button>')
  }
  const source=$('#nameSource'),confirm=$('#confirmNames'),notice=$('#nameAlert')
  if(!source.value)source.value=batch.value
  $('#nameScope').textContent=(existing.length?'기존 '+existing.length+'명 뒤에 추가합니다. ':'')+'성별과 조건은 나중에 입력해도 됩니다. 확정한 명단은 아직 제출되지 않습니다.'
  const back=()=>{
   modal.classList.remove('names-open')
   $('#pasteNames').focus()
  }
  $('#backToGrid').onclick=back
  let entries=[]
  function preview(){
   const list=$('#nameList')
   let problem=''
   try{entries=nameOnlyRows(source.value)}catch(e){entries=[];problem=e.message}
   const total=existing.length+entries.length
   if(start+entries.length>3000)problem='한 번에 3,000명까지 가능합니다.'
   const seen=new Set(existing),duplicates=new Set()
   list.innerHTML=entries.map(({name},i)=>{
    if(seen.has(name))duplicates.add(name)
    seen.add(name)
    return '<span><small>'+esc(number(i))+'</small>'+esc(name)+'</span>'
   }).join('')
   if(!entries.length)list.textContent='붙여넣으면 번호와 이름이 여기에 표시됩니다.'
   $('#nameCount').textContent=(existing.length?'추가 '+entries.length+'명 · ':'')+'총 '+total+'명'
   notice.textContent=problem||(duplicates.size?'같은 이름이 있습니다. 각각 다른 번호로 등록됩니다. '+[...duplicates].join(', '):'')
   confirm.disabled=!entries.length||!!problem
  }
  source.oninput=preview
  source.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();confirm.click()}}
  confirm.onclick=()=>{
   if(!entries.length||confirm.disabled)return
   try{
    back()
    if(pasteGrid('',batch,entries)){
     source.value=''
     applyGrid()
    }
   }catch(e){message(e.message)}
  }
  preview()
  source.focus()
 }
 const checkedRows=()=>$$('#gridBody [data-trait=multi][aria-pressed=true]').map(el=>el.closest('tr'))
 function paintNumbers(){
  const button=$('#gridNumbers')
  if(!button)return
  const rows=checkedRows()
  button.hidden=!rows.length
  const pending=rows.filter(r=>r.numberFirst==null).length
  button.textContent='새 번호 확인'+(pending?' · 미확인 '+pending+'명':'')
  for(const r of rows){
   const b=r.querySelector('[data-trait=multi]')
   b.dataset.choice=r.numberFirst==null?'pending':r.numberFirst?'first':'normal'
   b.title='다문화 · 새 번호 '+answerLabel(r.numberFirst)
   b.setAttribute('aria-label',cell(r,'num').value+'번 '+b.title)
  }
 }
 function askRows(rows){
  if(!isTeacher()||!rows.length)return
  askNumbers(rows.map(row=>({num:cell(row,'num').value,name:cell(row,'name').value,numberFirst:row.numberFirst})),esc,answers=>{
   if(!rows[0].isConnected)return
   rows.forEach((row,i)=>{row.numberFirst=answers[i]})
   edited()
   paintNumbers()
   rows[0].dispatchEvent(new Event('change',{bubbles:true}))
  })
 }
 function pasteGrid(text,el,prepared){
  const top=el.id==='batchNames'
  const room=getState().room||{grade:$('#batchGrade').value,prev:$('#batchRoom').value}
  const targetKey=el.dataset.sex?'sex':el.dataset.key||'name'
  const entries=prepared||quickRows(text,targetKey,room,getState().criteria)
  if(!entries.length)return true
  if(fifthRoom(room))for(const item of entries)delete item.past
  const incoming=entries.some(p=>'apart' in p||'together' in p||'fixed' in p)
  if(incoming&&!peers())throw Error('함께·분리 및 지정 반 열은 담임용 빠른 입력에서 사용할 수 있습니다.')
  if(entries.some(p=>p.fixed&&(!/^\d+$/.test(p.fixed)||+p.fixed>getState().k)))throw Error('지정 반은 1~'+getState().k+'반 중에서 입력하세요.')
  const rows=$$('#gridBody tr')
  const start=top?rows.findLastIndex(filled)+1:rows.indexOf(el.closest('tr'))
  const end=start+entries.length
  if(end>3000)throw Error('한 작업당 3,000명까지 가능합니다.')
  if(top&&entries.some(p=>!p.name))throw Error('이름이 없는 줄이 있습니다. 점수 등 한 열만 넣을 때는 첫 학생의 해당 칸에 붙여넣으세요.')
  if(!top&&entries.some((p,i)=>{
   const row=rows[start+i]
   if(!row)return false
   return Object.entries(p).some(([k,v])=>{
    if(['tags','marks','apart','together'].includes(k))return false
    if(k==='sex')return !!row.querySelector('[data-sex][aria-pressed=true]')&&row.querySelector('[data-sex][aria-pressed=true]').dataset.sex!==v
    return (k!=='num'||filled(row))&&cell(row,k).value&&cell(row,k).value!==v
   })
  })&&!confirm((start+1)+'~'+end+'번째 줄의 입력한 값이 바뀝니다. 붙여넣을까요?'))return false
  if(end>rows.length)addLines(end-rows.length)
  const target=$$('#gridBody tr').slice(start,end),newChoices=[]
  entries.forEach((p,i)=>{
   const row=target[i]
   for(const [k,v] of Object.entries(p)){
    if(k==='sex'){
     for(const b of row.querySelectorAll('[data-sex]'))b.setAttribute('aria-pressed',b.dataset.sex===v)
    }else if(k==='marks')paintMarks(row,v)
    else if(k==='tags'){
     if(v.includes('multi')&&row.querySelector('[data-trait=multi][aria-pressed=false]'))newChoices.push(row)
     for(const tag of v)toggleTrait(row.querySelector('[data-trait='+tag+']'),true)
    }else if(k==='apart'||k==='together'){
     if(!v)continue
     const input=cell(row,k)
     input.value=[input.value,v].filter(Boolean).join(', ')
     delete input.dataset.declined
     input.dataset.pending='add'
    }else if(k!=='num'||v)cell(row,k).value=v
   }
  })
  if(entries.some(p=>p.score))grid().revealScores()
  if(top)el.value=''
  edited()
  $('#error').hidden=true
  counts()
  if(isTeacher()&&newChoices.length){
   paintNumbers()
   askRows(newChoices)
  }
  if(peers()){
   const error=peers().flush()
   if(error){peers().mode(true,error);message(error.title);return true}
   if(incoming)peers().mode(true,cell(target[0],targetKey==='together'?'together':'apart'))
   else if(top)peers().mode(false)
  }
  if(incoming&&top)return true
  if(targetKey==='sex')target.at(-1).querySelector('[data-sex]').focus()
  else cell(target.at(-1),targetKey).focus()
  return true
 }
 function fillNames(){
  const el=$('#batchNames')
  try{return pasteGrid(el.value,el)}catch(e){message(e.message);return false}
 }
 function toggleTrait(el,on){
  if(!el)return
  el.setAttribute('aria-pressed',on)
  const key=el.dataset.trait
  if(on&&(key==='high'||key==='mid'))el.closest('tr').querySelector('[data-trait='+(key==='high'?'mid':'high')+']')?.setAttribute('aria-pressed',false)
 }
 document.addEventListener('paste',e=>{
  const el=e.target
  if(el.id!=='batchNames'&&!el.closest('#gridBody [data-key],#gridBody [data-sex]'))return
  const text=e.clipboardData?.getData('text/plain')
  if(!text||!(/[\t\n\r]/.test(text)||(el.dataset.key==='name'&&/[,，]/.test(text))))return
  e.preventDefault()
  try{pasteGrid(text,el)}catch(error){message(error.message)}
 })
 function applyGrid(){
  try{
   if(!fillNames()||$('#numberRequest[open]'))return
   const state=getState()
   const room=state.room||{grade:$('#batchGrade').value,prev:$('#batchRoom').value}
   if(!state.room&&(!room.grade||!room.prev||!$('#batchGrade').checkValidity()||!$('#batchRoom').checkValidity()))throw Error('학년과 기존 반을 확인해 주세요.')
   const problem=peers()?.flush()
   if(problem){peers().mode(true,problem);throw Error(problem.title)}
   const used=new Set(),people=[],old=new Map(state.people.map(p=>[p.id,p]))
   for(const [i,row] of $$('#gridBody tr').entries()){
    const {num,name,score,past,note,fixed='',apart,together}=Object.fromEntries([...row.querySelectorAll('input')].map(e=>[e.dataset.key,e.value.trim()]))
    const id=Number(row.dataset.id),sex=row.querySelector('[data-sex][aria-pressed=true]')?.dataset.sex||''
    const selected=[...row.querySelectorAll('[data-trait][aria-pressed=true]')].map(t=>t.dataset.trait)
    if(!name&&!id&&!score&&!sex&&!note&&!past&&!selected.length&&!fixed&&!apart&&!together&&!Object.values(markPatch(row)).some(Boolean))continue
    const check=(k,msg)=>{
     const input=cell(row,k)
     if(k==='score')grid().revealScores()
     peers()?.mode(false)
     input.setAttribute('aria-invalid','true')
     input.focus();input.select()
     throw Error((i+1)+'번째 줄 · '+msg)
    }
    if(!name)check('name','이름을 입력하세요. 삭제는 학생 정보에서 할 수 있습니다.')
    const numKey=num.replace(/번$/,'').replace(/^0+(?=\d)/,'')
    if(!numKey||used.has(numKey))check('num','번호가 비어 있거나 중복되었습니다.')
    used.add(numKey)
    const destination=fixed.replace(/반$/,'')
    if(fixed&&(!/^\d+$/.test(destination)||+destination>state.k))check('fixed','지정 반은 1~'+state.k+'반 중에서 입력하세요.')
    if(score&&scoreOf(score)===null)check('score','점수를 숫자로 입력하세요.')
    const answer=row.numberFirst
    people.push({...old.get(id),...rowMarks(row,old.get(id)?.marks),...room,...(state.room?{apartRefs:peers().refs(Number(row.dataset.uid)),togetherRefs:peers().refs(Number(row.dataset.uid),true)}:{}),fixed:+destination,tags:editTags(state.criteria,row.savedTraits||old.get(id)?.tags,selected),id:state.room?Number(row.dataset.uid):0,name,sex,num,score:scoreOf(score),past:fifthRoom(room)||past,note})
    const student=people.at(-1)
    if(student.tags.includes('multi')&&typeof answer==='boolean')student.numberFirst=answer
    else delete student.numberFirst
   }
   if(!people.length)throw Error('이름을 한 명 이상 입력하세요.')
   if(people.length+(state.room?0:state.people.length)>3000)throw Error('한 작업당 3,000명까지 가능합니다.')
   if(!state.room&&state.people.some(p=>String(p.grade).replace(/학년$/,'')===room.grade&&String(p.prev).replace(/반$/,'')===room.prev&&used.has(p.num)))throw Error('명단에 같은 반과 번호가 있습니다. 기존 반과 번호를 확인하세요.')
   if(state.plans.length&&!confirm('명단이 바뀌어 배정표를 다시 만들어야 합니다. 적용할까요?'))return
   commit(people,peers()?.rules())
   toast(people.length+'명의 정보를 명단에 반영했습니다.')
  }catch(e){message(e.message)}
 }
 document.addEventListener('click',e=>{
  const trait=e.target.closest('#gridBody [data-trait],#gridBody button[data-mark]')
  if(trait){
   focusButton(trait);edited()
   const on=trait.getAttribute('aria-pressed')!=='true'
   toggleTrait(trait,on)
   if(trait.dataset.trait==='multi'){
    const row=trait.closest('tr')
    if(!on){
     row.numberFirst=null
     trait.title='다문화'
     trait.setAttribute('aria-label',cell(row,'num').value+'번 다문화')
    }
    paintNumbers()
    if(on)askRows([row])
   }
   return
  }
  const el=e.target.closest('#gridBody [data-sex]')
  if(!el)return
  edited()
  focusButton(el)
  for(const b of el.parentElement.children)b.setAttribute('aria-pressed',b===el&&b.getAttribute('aria-pressed')!=='true')
  counts()
 })
 document.addEventListener('change',e=>{
  const el=e.target
  if(el.id==='kind'){mode();$('.entry-alert').hidden=true}
  if(['flag','qtag'].includes(el.name)&&el.checked&&['high','mid'].includes(el.value)){
   const other=$('input[name='+el.name+'][value='+(el.value==='high'?'mid':'high')+']')
   if(other)other.checked=false
  }
 })
 document.addEventListener('input',e=>{
  if(e.target.closest('#gridBody')||e.target.id==='batchNames')edited()
  if(e.target.matches('#f-name,#f-num'))showReceived()
  if(e.target.matches('#gridBody [data-key]'))e.target.removeAttribute('aria-invalid')
  if(e.target.matches('#gridBody [data-key=name]'))counts()
  if(e.target.hasAttribute('data-list')){delete e.target.dataset.declined;hint(e.target)}
  if(e.target.closest('.record,.grid-dialog')&&$('#error'))$('#error').hidden=true
  if(e.target.closest('.rule-grid'))$('.entry-alert').hidden=true
 })
 const checks='.trait:not([hidden]) button'
 function focusButton(el){
  const selector=el.dataset.sex?'[data-sex]':checks
  for(const b of el.closest('tr').querySelectorAll(selector))b.tabIndex=b===el?0:-1
 }
 document.addEventListener('focusin',e=>{
  if(e.target.matches('#gridBody [data-sex], #gridBody [data-trait], #gridBody button[data-mark]'))focusButton(e.target)
 })
 document.addEventListener('keydown',e=>{
  const el=e.target,row=el.closest('#gridBody tr')
  if(!row||e.isComposing||e.keyCode===229||e.altKey||e.metaKey||e.ctrlKey)return
  const sex=el.dataset.sex,trait=el.dataset.trait,mark=el.dataset.mark
  if(mark&&el.tagName==='SELECT')return
  if(sex&&['1','2','m','M','f','F'].includes(e.key)){
   e.preventDefault()
   const button=row.querySelector('[data-sex='+(/[1mM]/.test(e.key)?'남':'여')+']')
   if(button.getAttribute('aria-pressed')!=='true')button.click()
   button.focus()
   return
  }
  if(sex&&['Backspace','Delete'].includes(e.key)){
   e.preventDefault()
   row.querySelector('[data-sex][aria-pressed=true]')?.click()
   return
  }
  if((trait||mark||sex)&&['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault()
   const buttons=[...row.querySelectorAll(sex?'[data-sex]':checks)]
   buttons[(buttons.indexOf(el)+(e.key==='ArrowRight'?1:buttons.length-1))%buttons.length].focus()
  }
  if(['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault()
   const dest=e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling
   if(dest)dest.querySelector(sex?'[data-sex][tabindex="0"]':mark?'[data-mark='+mark+']':trait?'[data-trait='+trait+']':'[data-key='+el.dataset.key+']')?.focus()
  }
 })
 function enter(e){
  const el=e.target
  if(el.id==='batchNames'){fillNames();return true}
  if(el.dataset.sex){
   const row=el.closest('tr')
   if(el.getAttribute('aria-pressed')!=='true')el.click()
   const next=e.shiftKey?row.previousElementSibling:row.nextElementSibling
   next?.querySelector('[data-sex][tabindex="0"]').focus()
   return true
  }
  if(el.dataset.key){
   const row=el.closest('tr')
   if(!e.shiftKey&&!row.nextElementSibling)addLines(5)
   const next=e.shiftKey?row.previousElementSibling:row.nextElementSibling
   if(next)cell(next,el.dataset.key).focus()
   return true
  }
  if(el.closest('.rule-grid')&&el.tagName==='INPUT'){addRule();return true}
  return false
 }
 function snapshot(){
  return {kind:'grid',names:$('#nameSource')?.value,namesOpen:$('.grid-dialog').classList.contains('names-open'),
   batch:$('#batchNames').value,scores:$('.grid-dialog').classList.contains('with-scores'),rules:peers().rules(),
   rows:[...grid().rows].map(r=>({
    uid:Number(r.dataset.uid),numberFirst:r.numberFirst??null,fields:Object.fromEntries([...r.querySelectorAll('[data-key]')].map(el=>[el.dataset.key,[el.value,el.dataset.pending]])),
    sex:r.querySelector('[data-sex][aria-pressed=true]')?.dataset.sex,
    ...rowMarks(r,getState().people.find(p=>p.id===Number(r.dataset.uid))?.marks),
    tags:editTags(getState().criteria,r.savedTraits||getState().people.find(p=>p.id===Number(r.dataset.uid))?.tags,[...r.querySelectorAll('[data-trait][aria-pressed=true]')].map(el=>el.dataset.trait)),
    refs:peers().refs(Number(r.dataset.uid)),withRefs:peers().refs(Number(r.dataset.uid),true)
   }))}
 }
 function restore(data){
  fast()
  if(data.rows.length>grid().rows.length)addLines(data.rows.length-grid().rows.length)
  for(const [i,saved] of data.rows.entries()){
   const row=grid().rows[i]
   if(saved.uid){
    row.dataset.uid=saved.uid
    row.dataset.id=getState().people.some(p=>p.id===saved.uid)?saved.uid:0
    rowSerial=Math.max(rowSerial,saved.uid)
   }
   for(const el of row.querySelectorAll('[data-key]')){
    const [value,pending]=saved.fields[el.dataset.key]||['']
    el.value=value
    if(pending)el.dataset.pending=pending
   }
   for(const b of row.querySelectorAll('[data-sex]'))b.setAttribute('aria-pressed',b.dataset.sex===saved.sex)
   row.savedTraits=saved.tags
   row.numberFirst=saved.numberFirst===undefined?getState().people.find(p=>p.id===saved.uid)?.numberFirst:saved.numberFirst
   row.savedMarks=saved.marks??getState().people.find(p=>p.id===saved.uid)?.marks
   paintMarks(row,row.savedMarks,true)
   for(const b of row.querySelectorAll('[data-trait]'))b.setAttribute('aria-pressed',saved.tags.includes(b.dataset.trait))
  }
  paintNumbers()
  peers().restore(data.rules,data.rows)
  $('#batchNames').value=data.batch
  if(data.scores)grid().revealScores()
  if(data.namesOpen||data.names){
   openNames()
   $('#nameSource').value=data.names||''
   $('#nameSource').oninput()
   if(!data.namesOpen)$('#backToGrid').click()
  }
  edited();counts()
 }
 return {snapshot,restore,showReceived,confirmActive,flagFields,peerFields,studentRules,listField,hint,resolve,ruleComposer,mode,addRule,fast,openMissing,lines:moreRows,allowClose,hasEdits,fillNames,applyGrid,enter}
}
