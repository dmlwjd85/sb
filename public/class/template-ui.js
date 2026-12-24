import {openTemplate,maxFile} from './template-file.js'
import {columns,detect,destinations,fields,hasSlots,MAX_COLUMNS,prepare,rosters} from './template-map.js'
import {templateStorage,layout,checkBlank} from './template-library.js'
import {batchOutput,completedName,defaultScope,singleOutput} from './template-batch.js'
import {labelProposal,withLabels} from './template-labels.js'
import {reviewLabels} from './template-review.js'
import {column} from './form-xlsx.js'
import {formFilename,formGroups,submissionFile} from './school-forms.js'
import {planLabel} from './plan-sets.js'

const input=(id,title,value,max=5000)=>'<label>'+title+'<input type="number" id="'+id+'" min="1" max="'+max+'" value="'+value+'"></label>'
const check=(id,label,checked=false)=>'<label class="row"><input type="checkbox" id="'+id+'" '+(checked?'checked':'')+'>'+label+'</label>'
const mime={xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',hwpx:'application/hwp+zip',hwp:'application/x-hwp',zip:'application/zip'}

export function templateDialog({s,year,grade,nextGrade,config,auth,shared,dialog,btn,opt,esc,openExcel,showWarning,download}){
 const choices=(obj,selected)=>Object.entries(obj).map(([key,v])=>opt(key,v,selected)).join('')
 const action='fillTemplate'
 const library=templateStorage(config,auth)
 const school=esc(config.displayName||config.profile?.name||config.name||'우리 학교')
 const {old,next}=formGroups(s)
 const basis=base=>base==='old'?'출신 '+old.length+'개 반':'진급 '+next.length+'개 반'
 const body='<div id="templateEditor">'+
  '<section class="tpl-basis"><div class="apart"><div><small>선택한 배정안 · '+esc(planLabel(s))+' · '+s.people.length+'명</small>'+
  '<b id="tplBasis"></b></div>'+btn('nextRoster',basis('next')+' 기본 엑셀 받기','download','soft','id="tplNextRoster"')+'</div>'+
  '<div id="tplDirection" role="status"></div><details><summary>반별 인원 확인 · 전출 예정 포함</summary>'+
  '<div class="tpl-counts">'+old.map(v=>'<span>출신 '+v.room+'반 <b>'+v.people.length+'명</b></span>').join('')+'</div>'+
  '<div class="tpl-counts">'+next.map((v,i)=>'<span>진급 '+(i+1)+'반 <b>'+v.length+'명</b></span>').join('')+'</div></details>'+
  '<small>파일명 끝에 ('+s.k+'학급 안)을 붙입니다. 기본 엑셀에는 전출 예정·메모·체크한 특성이 들어갑니다. 엑셀 양식을 열면 아래의 메모·특성 선택을 따릅니다.</small></section>'+
  '<label class="template-file" id="tplDrop"><span class="tpl-pick">파일 선택</span>'+
  '<span><b>클릭해서 빈 양식을 선택하거나 여기에 끌어다 놓으세요</b>'+
  '<small>엑셀 XLSX·XLS / 한글 HWPX·HWP 5.0 · 여러 파일 선택 가능 · 파일당 20MB</small></span>'+
  '<input type="file" multiple id="templateFile" aria-label="학교 양식 파일 선택" accept=".xlsx,.xls,.hwpx,.hwp"></label>'+
  '<div id="tplProgress" role="status"></div><div id="tplQueue" hidden></div>'+
  '<section class="tpl-library"><div class="apart"><b>'+school+' · 양식 보관함</b>'+
  btn('refreshTemplates','새로고침','','text')+'</div><div id="tplList"></div>'+
  '<div id="tplNotice" role="status">학교 양식을 불러오는 중입니다.</div></section>'+
  '<p class="hint">학교에 저장할 때만 빈 원본과 열 연결을 전송합니다. 작성한 명단은 이 브라우저에서만 파일로 만듭니다.</p>'+
  '<div id="templateBody"></div><p id="templateResult" role="status"></p></div>'
 dialog('우리 학교 양식 채우기',body,btn('schoolForms','기본 양식','','text')+btn('cancel','닫기')+
  btn(action,'작성한 파일 받기','download','soft','disabled')+
  btn('fillBatch','한꺼번에 받기','download','primary','hidden disabled'),'template-editor')
 const root=document.getElementById('templateEditor'),modal=root.closest('dialog')
 const $=id=>modal.querySelector('#'+id),button=modal.querySelector('[data-act="'+action+'"]')
 const batch=modal.querySelector('[data-act=fillBatch]'),inputFile=$('templateFile')
 let doc,g,codec,valid,source,active,waiting,items=[],loading=false
 const queue=[]
 let current=null,scanning=false
 const notice=text=>{$('tplNotice').textContent=text}
 const loaded=()=>root.isConnected&&modal.open
 function drawList(selected){
  const picker=$('tplList')
  picker.innerHTML=items.length?'<div class="tpl-library-row"><select id="tplSaved" aria-label="저장한 양식">'+
   items.map(v=>opt(v.id,v.title+' · '+v.filename.split('.').at(-1).toUpperCase()+(v.data?'':' · 원본 별도'),selected)).join('')+
   '</select>'+btn('loadTemplate','불러오기','open','soft')+btn('deleteTemplate','삭제','trash','text')+'</div>':''
 }
 async function refreshLibrary(){
  if(loading)return
  loading=true
  try{
   const result=await library.list()
   if(!loaded())return
   items=result
   drawList(active?.id)
   notice(items.length?'학년도와 학년이 달라도 이 학교의 부장이 함께 쓸 수 있어요.':'아직 저장한 양식이 없습니다. 위에서 빈 양식을 선택하세요.')
  }catch(e){if(loaded())notice(e.message+' 새로고침으로 다시 시도하세요.')}
  finally{loading=false}
 }
 const num=id=>Number($(id).value)
 const options=()=>({
  year:num('tplYear'),grade:num('tplGrade'),nextGrade:num('tplNext'),scope:$('tplScope').value,base:$('tplBase').value,
  header:num('tplHeader'),first:num('tplFirst'),end:num('tplEnd'),slots:$('tplSlots').checked,
  notes:$('tplNotes').checked,traits:$('tplTraits').checked,keys:Array.from($('tplMap').querySelectorAll('select'),el=>el.value)
 })
 function showBasis(o){
  $('tplBasis').textContent='출신 '+(o?.grade||grade)+'학년 '+old.length+'개 반 → 진급 '+(o?.nextGrade||nextGrade)+'학년 '+next.length+'개 반'
  const hint=$('tplDirection')
  hint.classList.toggle('previous',o?.base==='old')
  hint.textContent=!o?'':o.base==='old'?'이 양식은 '+basis('old')+' 기준입니다. 진급 반별 명단은 위의 ‘'+basis('next')+' 기본 엑셀 받기’를 누르세요.'+
   (o.slots?' 기존 번호에 맞춰 사용하지 않는 번호는 빈칸으로 둡니다.':''):'이 양식은 '+basis('next')+' 기준입니다.'
 }
 showBasis()
 root.saveNext=async()=>{
  if(!loaded()||scanning)return
  const prefix=showWarning()
  if(prefix===null)return
  const info=$('tplYear')?options():{year,grade,nextGrade}
  const X=await openExcel()
  if(!loaded())return
  const selection=doc?.ext==='xlsx'&&$('tplYear')?{notes:info.notes,traits:info.traits}:{}
  const {filename,bytes}=submissionFile(X,s,{kind:'next',year:info.year,grade:info.grade,nextGrade:info.nextGrade,...selection})
  download(bytes,prefix+filename,mime.xlsx)
  $('templateResult').textContent='다운로드 · '+prefix+filename
 }
 function preview(){
  valid=null;button.disabled=true
  $('templateResult').textContent=''
  $('tplPreview').replaceChildren()
  $('tplOverwrite').parentElement.hidden=true
  $('tplOverwrite').checked=false
  saveHint()
  try{
   const o=options()
   showBasis(o)
   if(o.keys.length!==num('tplWidth'))throw Error('열 수를 확인하세요.')
   if(!o.scope)throw Error('현재 학급 구성에 맞게 작성 범위를 다시 선택하세요.')
   const plan=prepare(s,doc,g,o)
   const {jobs,count,changed}=plan
   const selected=jobs.find(j=>j.grid===g)||jobs[0]
   const title=o.scope==='bundle'?jobs.length+'개 파일 · ZIP':jobs.length+'개 표'
   const labels=selected.keys.filter(k=>k!=='skip').map(k=>fields[k])
   const th=['행',...labels].map(v=>'<th>'+esc(v)+'</th>').join('')
   const rows=selected.preview
   const sample=rows.length<=4?rows:[...rows.slice(0,3),rows.at(-1)]
   $('tplPreview').innerHTML='<div class="apart"><b>미리보기 · '+count+'명</b><span>'+title+' · '+esc(selected.room?selected.room+'반':g.name)+'</span></div>'+
    '<div class="template-sample"><table><thead><tr>'+th+'</tr></thead><tbody>'+sample.map(({r,line,red})=>'<tr'+(red?' class="out-row"':'')+'>'+[r,...line].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
    (rows.length>4?'<small>처음 3명과 마지막 1명을 표시합니다.</small>':'')
   if(changed){
    $('tplOverwrite').parentElement.hidden=false
    $('tplOverwriteText').textContent='기존 값이 있는 '+changed+'칸을 덮어씁니다. 원본을 확인했습니다.'
   }
   valid={plan,o,labels:labelProposal(doc,plan,o)}
   button.disabled=!!changed
   button.textContent=(o.base==='old'?'출신':'진급')+' 반 기준 '+(o.scope==='bundle'?'ZIP':doc.ext.toUpperCase())+' 받기'
  }catch(e){$('templateResult').textContent=e.message}
  track()
 }
 function mapping(saved){
  const width=num('tplWidth')
  const custom=Array.from($('tplMap').querySelectorAll('select'),el=>el.dataset.inferred!==el.value?el.value:null)
  const list=columns(g,num('tplHeader'),$('tplBase').value,num('tplYear'),Math.min(MAX_COLUMNS,Math.max(1,width)))
  $('tplMap').innerHTML=list.map(({key,label,parent},i)=>{
   const inferred=key
   key=saved?.keys[i]??custom[i]??inferred
   const text=column(i+1)+' · '+(label?(parent&&parent!==label?parent+' ':'')+label:'제목 없음')
   return '<label><span title="'+esc(text)+'">'+esc(text)+'</span><select data-inferred="'+inferred+'" aria-label="'+esc(text)+'">'+choices(fields,key)+'</select></label>'
  }).join('')
  $('tplSlots').checked=saved?saved.slots:hasSlots(g,options())
  preview()
 }
 function scopeChoices(){
  const groups=rosters(s,$('tplBase').value)
  const auto=destinations(doc,groups,g)
  const base=$('tplBase').value
  const keys=columns(g,num('tplHeader'),base,num('tplYear'),Math.min(MAX_COLUMNS,num('tplWidth'))).map(v=>v.key)
  const slots=hasSlots(g,{keys,base,first:num('tplFirst')})
  const defaultChoice=defaultScope(s,doc,g,base,num('tplEnd')-num('tplFirst')+1,slots)
  $('tplScope').innerHTML=(defaultChoice?'':opt('','반을 선택하세요',''))+(auto?opt('auto','시트별로 자동 · '+groups.length+'개 반',defaultChoice):'')+
   opt('all','전체 학생 한 표 · '+s.people.length+'명',defaultChoice)+groups.map(({room,people})=>opt(room,room+'반 · '+people.length+'명',defaultChoice)).join('')+
   (groups.length>1&&groups.every(v=>v.room>0)?opt('bundle','반별로 파일 나누기 · ZIP',defaultChoice):'')
 }
 function selectGrid(saved){
  g=doc.grids[num('tplGrid')]
  const a=saved?{...saved,width:saved.keys.length}:detect(g,doc.base,num('tplYear'))
  if(!saved&&g.expandable&&g.height<a.first)a.end=a.first+Math.max(s.people.length,30)-1
  $('tplHeader').value=a.header;$('tplFirst').value=a.first;$('tplEnd').value=a.end;$('tplWidth').value=a.width
  $('tplBase').value=a.base
  scopeChoices()
  if(saved){
   const scope=$('tplScope')
   scope.value=saved.scope
   if(!scope.value){
    scope.add(new Option('작성 범위를 다시 선택하세요','',true,true),0)
    scope.options[0].disabled=true
   }
  }
  $('tplMap').replaceChildren()
  mapping(saved)
 }
 function configure(){
  const best=doc.grids.map(v=>detect(v,doc.base,year).best)
  const stored=current?.options||active?.map
  const index=stored?.sheet??best.indexOf(Math.max(...best))
  if(!doc.grids[index])throw Error('저장한 표를 찾지 못했습니다. 빈 양식을 다시 선택하세요.')
  const grades=n=>Array.from({length:6},(_,i)=>opt(i+1,i+1+'학년',n)).join('')
  $('templateBody').innerHTML=(doc.converted?'<p class="warnings">XLS는 XLSX로 변환합니다. 그림과 일부 서식이 달라질 수 있어요.</p>':'')+
   '<div class="template-cols"><label>시트 또는 표<select id="tplGrid">'+doc.grids.map((v,i)=>opt(i,v.name,index)).join('')+'</select></label>'+
   '<label>정렬 기준<select id="tplBase"><option value="old">이전 반 기준</option><option value="next">진급 반 기준</option></select></label>'+
   '<label>작성 범위<select id="tplScope"></select></label></div>'+
   '<details id="tplRange"><summary>학년도와 입력 위치 조정</summary><div class="template-cols">'+input('tplYear','진급 학년도',year,2199)+
   '<label>기존 학년<select id="tplGrade">'+grades(grade)+'</select></label><label>진급 학년<select id="tplNext">'+grades(nextGrade)+'</select></label></div>'+
   '<div class="template-range">'+input('tplHeader','제목 마지막 줄',1)+input('tplFirst','학생 첫 줄',2)+input('tplEnd','학생 마지막 줄',30)+input('tplWidth','열 수',5,MAX_COLUMNS)+'</div></details>'+
   '<b>양식의 열에 넣을 내용</b><div class="template-map" id="tplMap"></div><small id="tplSkipped"></small><div class="template-checks">'+
   check('tplSlots','양식에 적힌 번호에 맞추기')+check('tplNotes','메모 포함',doc.ext==='xlsx')+check('tplTraits','특성·분류 포함',doc.ext==='xlsx')+'</div>'+
   '<small id="tplRemarkHint"></small>'+
   '<div class="tpl-save"><div class="tpl-library-row"><label>양식 이름<input id="tplTitle" maxlength="80" value="'+esc(active?.title||doc.base)+'"></label>'+
   btn('saveTemplate',active?'변경 저장':'학교 양식으로 저장','save','soft')+'</div>'+
   '<small id="tplSaveHint" role="status"></small></div>'+
   '<div id="tplPreview"></div><label class="row warnings" hidden><input type="checkbox" id="tplOverwrite"><span id="tplOverwriteText"></span></label>'
  if(current?.options){
   $('tplYear').value=stored.year
   $('tplGrade').value=stored.grade
   $('tplNext').value=stored.nextGrade
   $('tplNotes').checked=stored.notes
   $('tplTraits').checked=stored.traits
   $('tplTitle').value=current.title
  }
  const confirmed=current?.confirmed
  selectGrid(stored)
  if(confirmed&&valid?.plan.changed){
   $('tplOverwrite').checked=true
   button.disabled=false
  }
  track()
  saveHint()
 }
 function saveHint(){
  const hint=$('tplSaveHint')
  if(!hint)return
  const changed=active&&($('tplTitle').value.trim()!==active.title||JSON.stringify(currentMap())!==JSON.stringify(active.map))
  hint.textContent=changed?'열 연결이나 설정을 다음에도 쓰려면 ‘변경 저장’을 눌러 주세요.':
   active?'저장된 양식 · '+active.filename+' · 파일명과 시트 표기에 수정할 내용이 있으면 다운로드 전에 확인합니다.':
   '빈 원본, 열 연결, 입력 범위와 번호 맞춤을 기억합니다. 메모와 특성 포함 여부는 저장하지 않아요.'
 }
 function currentMap(){
  const {base,scope,header,first,end,slots,keys}=options()
  return {sheet:num('tplGrid'),base,scope,header,first,end,slots,keys}
 }
 function resetEditor(){
  showBasis()
  valid=doc=g=source=active=null
  button.disabled=true
  button.textContent='작성한 파일 받기'
  $('templateBody').replaceChildren()
  $('templateResult').textContent=''
 }
 async function openFile(filename,bytes,item){
  const [X,lib]=await Promise.all([openExcel(),import('./form-codec.js')])
  if(!loaded())return
  const parsed=openTemplate(X,lib,filename,bytes)
  codec=lib;doc=parsed;source={filename,bytes};active=item
  configure()
 }
 async function run(task){
  if(!loaded()||modal.dataset.busy||inputFile.disabled)return
  if(loading){notice('보관함을 불러온 뒤 다시 눌러 주세요.');return}
  modal.dataset.busy='true'
  root.setAttribute('aria-busy','true')
  modal.inert=true
  $('error').hidden=true
  try{await task()}
  catch(e){
   if(loaded()){
    $('error').hidden=false
    $('error').textContent=/[가-힣]/.test(e.message)?e.message:'양식을 처리하지 못했습니다. 원본 파일을 확인하세요.'
    $('error').scrollIntoView({block:'nearest'})
   }
  }finally{modal.inert=false;root.removeAttribute('aria-busy');delete modal.dataset.busy}
 }
 root.library=action=>run(async()=>{
  if(action==='refresh'){waiting=null;return refreshLibrary()}
  if(action==='save'){
   if(!valid||!source)throw Error($('templateResult').textContent||'열 연결과 미리보기를 확인하세요.')
   const map=layout(num('tplGrid'),options())
   checkBlank(doc,map,num('tplYear'))
   const title=$('tplTitle').value.trim()
   if(!title)throw Error('양식 이름을 입력하세요.')
   if(!active&&!confirm('숨겨진 시트와 메모까지 학생 정보가 없는 빈 파일인지 확인하세요. 원본 전체와 열 연결을 암호화해 이 학교의 부장 보관함에 저장할까요?'))return
   const updated=await library.remember({...source,title,map,previous:active},()=>{
    if(shared)throw Error('학교 보관함 용량을 초과했습니다. 공용 PC에서는 큰 원본을 기기에 남길 수 없습니다. 파일 크기를 줄여 주세요.')
    return confirm('학교 보관함 용량을 초과했습니다. 원본은 이 기기에만 저장하고 학교에는 열 연결을 저장할까요? 다른 기기에서는 같은 원본을 한 번 선택해야 합니다.')
   })
   if(!updated||!loaded())return
   items=updated;active=items[0]
   if(current){current.item=active;current.title=active.title}
   drawList(active.id)
   $('tplTitle').value=active.title
   modal.querySelector('[data-act=saveTemplate]').textContent='변경 저장'
   saveHint()
   const message=active.data?'빈 원본과 열 연결을 학교에 저장했습니다.':'열 연결은 학교에, 원본은 이 기기에 저장했습니다.'
   notice(message);$('tplSaveHint').textContent=message
   return
  }
  const item=items.find(v=>v.id===$('tplSaved')?.value)
  if(!item)return
  if(action==='remove'){
   if(!confirm('‘'+item.title+'’ 양식을 학교 보관함에서 삭제할까요? 다른 기기에서도 목록에서 사라집니다. 학생 명단과 배정안은 그대로 유지됩니다.'))return
   items=await library.remove(item)
   if(!loaded())return
   for(const entry of queue)if(entry.item?.id===item.id)entry.item=null
   if(active?.id===item.id){
    active=null
    modal.querySelector('[data-act=saveTemplate]').textContent='학교 양식으로 저장'
    saveHint()
   }
   if(waiting?.id===item.id)waiting=null
   drawList()
   notice('학교 양식을 삭제했습니다.')
   return
  }
  if(action!=='load')return
  const fresh=(await library.list()).find(v=>v.id===item.id)
  if(fresh?.version!==item.version)throw Error('다른 기기에서 양식이 바뀌었습니다. 보관함을 새로고침하세요.')
  const bytes=await library.original(fresh)
  if(!loaded())return
  inputFile.value=''
  waiting=bytes?null:item
  if(waiting){
   current=null;resetEditor();drawQueue()
   notice('이 기기에는 원본이 없습니다. 위에서 ‘'+item.filename+'’ 원본을 선택하면 저장한 열 연결을 적용합니다.')
   return
  }
  await addFiles([new File([bytes],item.filename)],item)
  if(loaded())notice('‘'+item.title+'’의 열 연결을 불러왔습니다. 현재 학년도와 배정안으로 미리 봅니다.')
 })
 function track(){
  if(!current||!doc)return
  current.labels=valid?.labels
  current.options={sheet:num('tplGrid'),...options()}
  const {keys,notes,traits}=current.options
  $('tplRemarkHint').textContent=keys.includes('remark')
   ?'전출 예정은 빨간색으로 표시합니다. 메모와 특성은 ‘지도 참고사항’에만 들어갑니다.'
   :notes||traits?'참고사항 열이 연결되지 않았습니다. 메모와 특성을 넣으려면 사용할 열을 ‘지도 참고사항’에 연결하세요.':'전출 예정은 빨간색으로 표시합니다.'
  const skipped=[...$('tplMap').querySelectorAll('select')].filter(el=>el.value==='skip')
  $('tplSkipped').textContent=skipped.length?'작성하지 않는 열 '+skipped.map(el=>el.getAttribute('aria-label')).join(', ')+' · 필요한 항목은 직접 선택하세요.':''
  current.skipped=skipped.length
  current.title=$('tplTitle').value
  current.confirmed=$('tplOverwrite').checked
  current.ready=!!valid&&!button.disabled
  current.status=current.ready?basis(valid.o.base)+' 기준 · '+(valid.o.scope==='bundle'?'반별 파일':valid.o.scope==='auto'?'시트별':valid.o.scope==='all'?'전체':valid.o.scope+'반')+' · '+valid.plan.count+'명 작성 가능':
   valid?'기존 값 덮어쓰기 확인 필요':$('templateResult').textContent
  if(current.ready&&current.labels.changes.length)current.status+=' · 표기 확인 '+current.labels.changes.length+'건'
  if(!scanning)drawQueue()
 }
 function drawQueue(){
  const list=$('tplQueue'),ready=queue.filter(entry=>entry.ready).length
  const multiple=queue.length>1
  const pending=queue.filter(entry=>!entry.ready)
  list.hidden=!queue.length
  batch.hidden=!multiple
  batch.disabled=!ready||scanning
  batch.textContent='준비된 '+ready+'개 ZIP 받기'
  button.classList.toggle('primary',!multiple)
  button.classList.toggle('soft',multiple)
  const top=list.querySelector('.tpl-items')?.scrollTop||0
  const checkNext=pending.length?'<button type="button" class="text" data-review>확인 필요 '+pending.length+'개 보기</button>':'<small>파일을 선택해 열 연결과 미리보기를 확인하세요.</small>'
  list.innerHTML=(multiple?'<div class="apart"><b>작성 가능 '+ready+'개 / 전체 '+queue.length+'개</b>'+checkNext+'</div>':'')+
   '<div class="tpl-items">'+queue.map((entry,i)=>
    '<div class="tpl-item'+(entry===current?' selected':'')+'"><button type="button" data-pick="'+i+'" aria-pressed="'+(entry===current)+'">'+
    '<b>'+esc(entry.file.name)+'</b><span class="'+(entry.ready?'ready':'review')+'">'+esc(entry.status)+(entry.ready&&entry.skipped?' · 제외 '+entry.skipped+'열':'')+'</span></button>'+
    '<button type="button" data-remove="'+i+'" aria-label="'+esc(entry.file.name)+' 목록에서 빼기" title="목록에서 빼기">×</button></div>').join('')+'</div>'
  const box=list.querySelector('.tpl-items')
  box.scrollTop=top
  const selected=box.querySelector('.selected')
  if(selected&&(selected.offsetTop<box.scrollTop||selected.offsetTop+selected.offsetHeight>box.scrollTop+box.clientHeight))box.scrollTop=selected.offsetTop
 }
 async function readBytes(file){
  if(file.size>maxFile)throw Error('20MB 이하의 빈 양식을 선택하세요.')
  if(!/\.(xlsx?|hwpx?)$/i.test(file.name))throw Error('엑셀(.xlsx, .xls) 또는 한글(.hwpx, .hwp) 양식을 선택하세요.')
  return new Uint8Array(await file.arrayBuffer())
 }
 async function selectFile(entry){
  current=entry
  resetEditor()
  if(!entry)return
  try{
   const bytes=await readBytes(entry.file)
   if(!loaded())return
   await openFile(entry.file.name,bytes,entry.item)
  }catch(e){
   if(!loaded())return
   resetEditor()
   entry.ready=false
   entry.status=/[가-힣]/.test(e.message)?e.message:'파일을 열지 못했습니다. 암호가 없는 빈 양식을 사용해 주세요.'
   $('templateResult').textContent=entry.status
  }
 }
 async function scan(fn){
  if(scanning||!loaded())return
  scanning=true
  inputFile.disabled=true
  $('tplNextRoster').disabled=true
  $('error').hidden=true
  root.classList.add('scanning')
  button.inert=true
  $('templateBody').inert=true
  $('tplQueue').inert=true
  batch.disabled=true
  try{await fn()}
  catch(e){
   if(loaded())$('templateResult').textContent=/[가-힣]/.test(e.message)?e.message:'양식을 읽지 못했습니다. 파일을 확인하세요.'
  }finally{
   scanning=false
   if(loaded()){
    root.classList.remove('scanning')
    $('tplProgress').textContent=''
    inputFile.disabled=false
    $('tplNextRoster').disabled=false
    button.inert=false
    $('templateBody').inert=false
    $('tplQueue').inert=false
    drawQueue()
   }
  }
 }
 async function addFiles(files,item=null){
  await scan(async()=>{
   if(waiting){
    if(files.length!==1||!await library.matches(waiting,await readBytes(files[0])))throw Error('저장한 원본과 다른 파일입니다. 같은 원본 한 개를 선택하거나 보관함을 새로고침하고 새 양식으로 등록하세요.')
    item=waiting
    waiting=null
    if(!loaded())return
    notice('저장한 열 연결을 적용했습니다. 이 기기에도 원본을 보관하려면 변경 저장을 눌러 주세요.')
   }
   const entries=files.map(file=>({file,item,ready:false,status:'확인 중'}))
   queue.push(...entries)
   for(const [i,entry] of entries.entries()){
    if(!loaded())return
    $('tplProgress').textContent='양식 확인 중 · '+(i+1)+' / '+entries.length+'　'+entry.file.name
    await selectFile(entry)
    if(entries.length>1&&i%5===0)await new Promise(resolve=>setTimeout(resolve,0))
   }
   if(entries.length>1&&loaded()){
    const first=entries.find(v=>!v.ready)||entries[0]
    if(first!==current)await selectFile(first)
   }
  })
 }
 root.pickFiles=files=>{
  if(!files.length||modal.dataset.busy||scanning)return
  inputFile.value=''
  return addFiles(files)
 }
 inputFile.onchange=()=>root.pickFiles([...inputFile.files])
 $('tplQueue').onclick=e=>{
  const el=e.target.closest('button')
  if(!el||modal.dataset.busy||scanning)return
  if(el.hasAttribute('data-review')){
   const index=queue.indexOf(current)
   const entry=queue.find((v,i)=>i>index&&!v.ready)||queue.find(v=>!v.ready)
   if(entry)scan(()=>selectFile(entry))
   return
  }
  const remove=el.dataset.remove!==undefined
  const index=Number(el.dataset.remove??el.dataset.pick)
  const entry=queue[index]
  if(!entry)return
  if(remove){
   queue.splice(index,1)
   if(current!==entry)return drawQueue()
  }else if(entry===current)return
  scan(()=>selectFile(queue[Math.min(index,queue.length-1)]))
 }
 refreshLibrary()
 $('templateBody').addEventListener('change',e=>{
  const id=e.target.id
  if(id==='tplTitle'){saveHint();track();return}
  if(id==='tplGrid')return selectGrid(active?.map.sheet===num('tplGrid')?active.map:null)
  if(id==='tplOverwrite'){button.disabled=!valid||!e.target.checked;track();return}
  if(id==='tplBase')scopeChoices()
  if(id==='tplFirst')$('tplSlots').checked=hasSlots(g,options())
  if(id==='tplGrade')$('tplNext').value=num('tplGrade')%6+1
  if(id==='tplHeader')$('tplMap').replaceChildren()
  if(['tplBase','tplHeader','tplWidth'].includes(id)||id==='tplYear'&&!active)return mapping()
  preview()
 })
 root.save=async()=>{
  if(!valid||!root.isConnected||scanning)return
  const {o,plan}=valid
  if(plan.changed&&!$('tplOverwrite').checked)return
  const prefix=showWarning()
  if(prefix===null)return
  const approved=await reviewLabels([current],esc,s.k)
  if(!approved||!loaded())return
  const output=withLabels(doc,plan,approved.get(current))
  const out=singleOutput(output.doc,output.plan,o,codec,s.k)
  download(out,prefix+completedName(output.doc,o,s.k),mime[o.scope==='bundle'?'zip':doc.ext])
  $('templateResult').textContent='작성한 '+plan.count+'명의 파일을 내려받았습니다. 제출 전 반과 번호를 확인하세요.'
 }
 root.updateQueue=drawQueue
 root.saveBatch=async()=>{
  if(scanning||!loaded())return
  const prefix=showWarning()
  if(prefix===null)return
  const approved=await reviewLabels(queue.filter(entry=>entry.ready),esc,s.k)
  if(!approved||!loaded())return
  const X=await openExcel()
  if(!loaded())return
  const state=structuredClone(s)
  const output=await batchOutput(state,queue,async entry=>{
   const bytes=await readBytes(entry.file)
   return openTemplate(X,codec,entry.file.name,bytes)
  },codec,i=>{
   if(!loaded())throw Error('양식 창이 닫혔습니다.')
   $('tplProgress').textContent='파일 작성 중 · '+(i+1)+' / '+queue.length
  },approved)
  if(!loaded())return
  for(const {entry,message} of output.failures){
   entry.ready=false
   entry.status=message
  }
  if(output.bytes)download(output.bytes,prefix+formFilename('학교양식_'+output.completed+'개_작성완료',s.k,'zip'),mime.zip)
  const skipped=queue.length-output.completed
  $('tplProgress').textContent='전체 '+queue.length+'개 중 '+output.completed+'개 작성 완료'+(skipped?' · 제외된 '+skipped+'개는 목록에서 확인해 주세요.':'')
 }
}
