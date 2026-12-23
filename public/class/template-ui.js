import {openTemplate,maxFile} from './template-file.js'
import {columns,detect,destinations,fields,hasSlots,MAX_COLUMNS,prepare,roomOf,rosters} from './template-map.js'
import {column} from './form-xlsx.js'

const input=(id,title,value,max=5000)=>'<label>'+title+'<input type="number" id="'+id+'" min="1" max="'+max+'" value="'+value+'"></label>'
const check=(id,label)=>'<label class="row"><input type="checkbox" id="'+id+'">'+label+'</label>'
const mime={xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',hwpx:'application/hwp+zip',hwp:'application/x-hwp',zip:'application/zip'}

export function templateDialog({s,year,grade,nextGrade,dialog,btn,opt,esc,openExcel,showWarning,download}){
 const choices=(obj,selected)=>Object.entries(obj).map(([key,v])=>opt(key,v,selected)).join('')
 const action='fillTemplate'
 const body='<div id="templateEditor"><label class="template-file"><b>학교에서 받은 빈 양식</b>'+
  '<span>엑셀 XLSX · XLS　한글 HWPX · HWP 5.0</span><input type="file" id="templateFile" accept=".xlsx,.xls,.hwpx,.hwp"></label>'+
  '<p class="hint">20MB 이하의 빈 명단 표를 선택하세요. 파일은 이 브라우저에서만 처리합니다. 제목이나 선택하지 않은 칸·시트는 그대로 남으니 제출 전에 확인하세요.</p>'+
  '<div id="templateBody"></div><p id="templateResult" role="status"></p></div>'
 dialog('우리 학교 양식 채우기',body,btn('schoolForms','기본 양식','','text')+btn('cancel','닫기')+
  btn(action,'작성한 파일 받기','download','primary','disabled'),'template-editor')
 const root=document.getElementById('templateEditor'),modal=root.closest('dialog')
 const $=id=>modal.querySelector('#'+id),button=modal.querySelector('[data-act="'+action+'"]')
 let doc,g,codec,valid
 const num=id=>Number($(id).value)
 const options=()=>({
  year:num('tplYear'),grade:num('tplGrade'),nextGrade:num('tplNext'),scope:$('tplScope').value,base:$('tplBase').value,
  header:num('tplHeader'),first:num('tplFirst'),end:num('tplEnd'),slots:$('tplSlots').checked,
  notes:$('tplNotes').checked,traits:$('tplTraits').checked,keys:Array.from($('tplMap').querySelectorAll('select'),el=>el.value)
 })
 function preview(){
  valid=null;button.disabled=true
  $('templateResult').textContent=''
  $('tplPreview').replaceChildren()
  $('tplOverwrite').parentElement.hidden=true
  $('tplOverwrite').checked=false
  try{
   const o=options()
   if(o.keys.length!==num('tplWidth'))throw Error('열 수를 확인하세요.')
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
   valid={plan,o}
   button.disabled=!!changed
   button.textContent=o.scope==='bundle'?'반별 ZIP 받기':'작성한 '+doc.ext.toUpperCase()+' 받기'
  }catch(e){$('templateResult').textContent=e.message}
 }
 function mapping(){
  const width=num('tplWidth')
  const list=columns(g,num('tplHeader'),$('tplBase').value,num('tplYear'),Math.min(MAX_COLUMNS,Math.max(1,width)))
  $('tplMap').innerHTML=list.map(({key,label,parent},i)=>{
   const text=column(i+1)+' · '+(label?(parent&&parent!==label?parent+' ':'')+label:'제목 없음')
   return '<label><span title="'+esc(text)+'">'+esc(text)+'</span><select aria-label="'+esc(text)+'">'+choices(fields,key)+'</select></label>'
  }).join('')
  $('tplSlots').checked=hasSlots(g,options())
  preview()
 }
 function scopeChoices(){
  const groups=rosters(s,$('tplBase').value)
  const auto=destinations(doc,groups,g)
  const first=groups.find(v=>v.room===roomOf(g))||groups.find(v=>v.people.length)
  const defaultChoice=auto?'auto':s.people.length<=num('tplEnd')-num('tplFirst')+1?'all':first?.room
  $('tplScope').innerHTML=(auto?opt('auto','시트별로 자동 · '+groups.length+'개 반',defaultChoice):'')+
   opt('all','전체 학생 한 표 · '+s.people.length+'명',defaultChoice)+groups.map(({room,people})=>opt(room,room+'반 · '+people.length+'명',defaultChoice)).join('')+
   (groups.length>1&&groups.every(v=>v.room>0)?opt('bundle','반별로 파일 나누기 · ZIP',defaultChoice):'')
 }
 function selectGrid(){
  g=doc.grids[num('tplGrid')]
  const a=detect(g,doc.base,num('tplYear'))
  $('tplHeader').value=a.header;$('tplFirst').value=a.first;$('tplEnd').value=a.end;$('tplWidth').value=a.width
  $('tplBase').value=a.base
  scopeChoices();mapping()
 }
 function configure(){
  const best=doc.grids.map(v=>detect(v,doc.base,year).best)
  const index=best.indexOf(Math.max(...best))
  const grades=n=>Array.from({length:6},(_,i)=>opt(i+1,i+1+'학년',n)).join('')
  $('templateBody').innerHTML=(doc.converted?'<p class="warnings">XLS는 XLSX로 변환합니다. 그림과 일부 서식이 달라질 수 있어요.</p>':'')+
   '<div class="template-cols"><label>시트 또는 표<select id="tplGrid">'+doc.grids.map((v,i)=>opt(i,v.name,index)).join('')+'</select></label>'+
   '<label>정렬 기준<select id="tplBase"><option value="old">이전 반 기준</option><option value="next">진급 반 기준</option></select></label>'+
   '<label>작성 범위<select id="tplScope"></select></label></div>'+
   '<details id="tplRange"><summary>학년도와 입력 위치 조정</summary><div class="template-cols">'+input('tplYear','진급 학년도',year,2199)+
   '<label>기존 학년<select id="tplGrade">'+grades(grade)+'</select></label><label>진급 학년<select id="tplNext">'+grades(nextGrade)+'</select></label></div>'+
   '<div class="template-range">'+input('tplHeader','제목 마지막 줄',1)+input('tplFirst','학생 첫 줄',2)+input('tplEnd','학생 마지막 줄',30)+input('tplWidth','열 수',5,MAX_COLUMNS)+'</div></details>'+
   '<b>양식의 열에 넣을 내용</b><div class="template-map" id="tplMap"></div><div class="template-checks">'+
   check('tplSlots','양식에 적힌 번호에 맞추기')+check('tplNotes','메모 포함')+check('tplTraits','특성·분류 포함')+'</div>'+
   '<small>전출 예정은 빨간색으로 표시합니다. 메모와 특성은 ‘지도 참고사항’에만 들어갑니다.</small>'+
   '<div id="tplPreview"></div><label class="row warnings" hidden><input type="checkbox" id="tplOverwrite"><span id="tplOverwriteText"></span></label>'
  selectGrid()
 }
 $('templateFile').onchange=async()=>{
  const input=$('templateFile'),file=input.files[0]
  if(!file)return
  valid=null;doc=null;g=null
  button.disabled=true;input.disabled=true
  $('templateBody').replaceChildren()
  const status=$('templateResult')
  status.textContent='표와 제목 줄을 찾는 중입니다.'
  try{
   if(file.size>maxFile)throw Error('20MB 이하의 빈 양식을 선택하세요.')
   const [X,lib,buf]=await Promise.all([openExcel(),import('./form-codec.js'),file.arrayBuffer()])
   if(!root.isConnected)return
   codec=lib
   doc=openTemplate(X,codec,file.name,new Uint8Array(buf))
   configure()
  }catch(e){
   status.textContent=/[가-힣]/.test(e.message)?e.message:'파일을 열지 못했습니다. 암호가 없는 빈 양식을 사용해 주세요.'
   input.value=''
  }finally{input.disabled=false}
 }
 $('templateBody').addEventListener('change',e=>{
  const id=e.target.id
  if(id==='tplGrid')return selectGrid()
  if(id==='tplOverwrite'){button.disabled=!valid||!e.target.checked;return}
  if(id==='tplBase')scopeChoices()
  if(id==='tplFirst'||e.target.closest('#tplMap'))$('tplSlots').checked=hasSlots(g,options())
  if(id==='tplGrade')$('tplNext').value=num('tplGrade')%6+1
  if(['tplBase','tplHeader','tplWidth','tplYear'].includes(id))return mapping()
  preview()
 })
 root.save=async()=>{
  if(!valid||!root.isConnected)return
  const {o,plan}=valid
  if(plan.changed&&!$('tplOverwrite').checked)return
  const prefix=showWarning()
  if(prefix===null)return
  let out,ext=doc.ext
  if(o.scope==='bundle'){
   const files=Object.create(null)
   let total=0
   for(const job of plan.jobs){
    const bytes=doc.write([job])
    if((total+=bytes.length)>80*1024*1024)throw Error('묶음 파일이 너무 큽니다. 한 반씩 저장해 주세요.')
    files[job.room+'반_'+doc.base+'.'+ext]=bytes
   }
   out=codec.pack(files);ext='zip'
  }else out=doc.write(plan.jobs)
  const suffix=o.scope==='bundle'?'반별':Number(o.scope)?o.scope+'반':'전체'
  download(out,prefix+doc.base+'_'+suffix+'_작성완료.'+ext,mime[ext])
  $('templateResult').textContent='작성한 '+plan.count+'명의 파일을 내려받았습니다. 제출 전 반과 번호를 확인하세요.'
 }
}
