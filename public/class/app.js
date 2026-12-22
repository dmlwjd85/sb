import {classAccess,seal,unseal,verifyAccess} from './locked.js'
import {openAssignment,assignmentPublicKey,savedRing,backup} from './assignment.js'
import firebase from './firebase-config.js'
import {manualUI} from './manual.js'
import {parseList,links} from './entry.js'
import {teacherWork,roomName,classFile,mergeSubmissions,revise} from './workflow.js'
import {enableBoard} from './board.js'
import {fields,tags,headCount,editPlacement,rosterNumbers,originalOrder as order,scoreOf,stats,inspect,allocate,rebalance,tables,parseRows,infer,keyOf} from './engine.js'
import {icon} from './icons.js'

const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)]
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const btn=(action,label,ic='',cls='',attr='')=>'<button type="button" class="'+cls+'" data-act="'+action+'" '+attr+'>'+icon(ic)+label+'</button>'
const square=(act,label,ic,attr='')=>btn(act,'',ic,'square','title="'+label+'" aria-label="'+label+'" '+attr)
const opt=(v,t,sel)=>'<option value="'+esc(v)+'" '+(String(v)===String(sel)?'selected':'')+'>'+esc(t)+'</option>'
const pill=(str,cls='')=>'<span class="pill '+cls+'">'+str+'</span>'
const choices=(sel,zero='지정 안 함')=>opt(0,zero,sel)+Array.from({length:s.k},(_,i)=>opt(i+1,(i+1)+'반',sel)).join('')
const titles=['학생 명단','배정 조건','반 배정표']
const balanceOpts=[['sex','남녀 균형','성별 인원을 고르게','users'],['score','점수 균형','반별 평균을 고르게','chart'],['prev','기존 반 분산','같은 반 친구를 고르게','class']]
const init=()=>({people:[],k:9,head:0,locks:[],balance:{sex:true,score:true,prev:true,past:true,tags:true,names:true,sport:'even',ignoreOut:true,cap:24},rules:[],plans:[],active:0,demo:false})
let showTagsOnCards=true,lastChanges=[],sortByClass=true, showReport=false, s=init(),tab=0,query='',filter='',history=[],future=[],dirty=false,serial=0,focusClass=0
let imports=[],which=0,worker,job=0
const modal=$('#modal'), view=$('#view')
const person=id=>s.people.find(p=>p.id===id)
const fullname=p=>[p.grade?p.grade.replace(/학년$/,'')+'학년':'',p.prev?p.prev.replace(/반$/,'')+'반':'',p.num?p.num.replace(/번$/,'')+'번':'',p.name].filter(Boolean).join(' ')
const manualFields=['name','sex','grade','prev','num','score','past','note']
const counted=()=>s.people.filter(p=>headCount(p,s.balance))
const showTags=p=>p.tags.map(k=>tags[k]).join(' · ')
const rosterLabel=p=>fullname(p)+' · '+p.id
const plan=()=>s.plans[s.active]
const avg=x=>x===null?'—':x.toFixed(1)
const nextButton=()=>teacher()?btn('roomSave','반 파일 저장','download','primary big'):btn('run','자동 반배정'+icon('right'),'lock','primary big')
function toast(text){
 const node=$('#msg');node.textContent=text;node.hidden=false
 clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.hidden=true,3800)
}
function message(t){const box=$('#error');if(box&&modal.open){box.textContent=t;box.hidden=false;box.scrollIntoView({block:'nearest'})}else toast(t)}
function dialog(title,body,foot='',cls=''){
 modal.className=cls
 modal.innerHTML='<div class="dhead"><h2>'+esc(title)+'</h2>'+square('cancel','닫기','x')+'</div><div class="dbody">'+body+'<div id="error" role="alert" hidden></div></div>'+(foot?'<div class="dfoot">'+foot+'</div>':'')
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
modal.addEventListener('close',()=>{if(modal.open)return;collection=null;pendingFile=null;revision=null;imports=[];worker?.terminate();worker=null;modal.innerHTML=''})
const finish=(action,label)=>btn('cancel','취소')+btn(action,label,'','primary')
function remember(invalidate=false){
 recent=[];lastChanges=[];history.push(structuredClone(s))
 if(history.length>30)history.shift()
 future=[];dirty=true
 if(invalidate){s.plans=[];s.locks=[];s.seats={};s.active=0;focusClass=0}
}
function syncIds(){serial=Math.max(serial,...s.people.map(p=>p.id),0)}
function historyBtn(){
 return square('undo','실행 취소','undo',history.length?'':'disabled')+square('redo','다시 실행','redo',future.length?'':'disabled')
}
function undo(isBack){
 const from=isBack?history:future,to=isBack?future:history
 if(!from.length)return
 recent=[];lastChanges=[];to.push(s);s=from.pop();dirty=true;focusClass=0
 if(!s.plans.length&&tab===2)tab=0
 render()
}
// Role is intentionally independent of saved files, plan history and the URL.
// The head session lives only in this page and ends when returning to the portal.
let role='home',session=0,assignmentKey=null,roomAccess=null,pendingFile=null
const teacher=()=>role==='teacher'
const head=()=>role==='head'
const manual=manualUI({$, $$, btn, esc, dialog, finish, opt, getState:()=>s, person, toast, message, isTeacher:teacher,
 commit(rows){
  remember(true)
  if(teacher())s.people=[]
  for(const p of rows)s.people.push({...p,id:p.id||++serial})
  modal.close();go(0)
 },
 saveRules(rules,change){
  if(plan())return review(change)
  const count=rules.length-s.rules.length
  remember(true);s.rules=rules;render()
  toast(count+'건의 조건을 추가했습니다.')
 }
})
const teacherTitles=['우리 반 명단','우리 반 조건']
const teacherActions=new Set(('leave tab load roomSave changeClassPin downloadRoom unlockRoom excel add edit paste pasted template order rule unrule fix unfix undo redo submit nextStudent again delete cancel resolve fast batchTraits setTraits lines fillNames applyGrid headerRow sheet allSheets import').split(' '))
const homeActions=new Set(['startRoom','beginRoom','enterHead','checkPin','cancel'])
function canUse(act){
 if(role==='home')return homeActions.has(act)
 if(teacher())return teacherActions.has(act)
 return !homeActions.has(act)||act==='checkPin'||act==='cancel'
}
function switchRole(next,room=null,key=null){
 session++
 if(modal.open)modal.close()
 worker?.terminate();worker=null;imports=[];which=0;job++
 collection=revision=null
 assignmentKey=next==='head'?key:null;roomAccess=pendingFile=null
 role=next
 s=init()
 if(teacher())s.room=room
 history=[];future=[];serial=0;dirty=false
 showTagsOnCards=true;sortByClass=true;showReport=false
 compact=true;expanded=false;boardOrder='number'
 $('#msg').hidden=true;$('#msg').textContent='';$('#printed').replaceChildren()
 for(const input of $$('input[type=file]'))input.value=''
 go(0)
}
function leave(){
 if(dirty&&!confirm('저장하지 않은 내용이 사라집니다. 역할 선택 화면으로 돌아갈까요?'))return
 switchRole('home')
}
function portal(){
 document.title='역할 선택 · 반배정 노트'
 $('#steps').replaceChildren()
 $('#files').replaceChildren()
 view.innerHTML='<section class="entry"><div class="entry-art" aria-hidden="true"></div><div class="entry-content">'+
  '<h1>역할을 선택해 주세요</h1>'+
  '<div class="doors">'+
  btn('startRoom','<span class="door-icon">'+icon('edit')+'</span><span><b>담임 선생님</b><small>우리 반 학생 정보와 조건을 입력하고<br>학급 비밀번호로 잠가 저장합니다.</small></span>'+icon('next'),'','door')+
  btn('enterHead','<span class="door-icon">'+icon('lock')+'</span><span><b>부장 선생님</b><small>배정용 비밀번호로 반 파일을 모아<br>학년 전체 반배정을 진행합니다.</small></span>'+icon('next'),'','door')+
  '</div></div></section>'
 $('#foot').innerHTML='<span>'+icon('shield')+' 학생 정보는 이 기기에서만 처리합니다.</span>'
}
function go(t){
 if(!head()&&t!==0&&!(teacher()&&t===1))return

 if(t===2&&!s.plans.length){
  if(!s.people.length){toast('학생 명단을 먼저 입력해 주세요.');t=0}
  else{t=1;toast('조건을 확인한 뒤 자동 반배정을 눌러 주세요.')}
 }
 recent=[];lastChanges=[];tab=t;focusClass=0;query=filter='';render();window.scrollTo(0,0)
}
function render(){
 cancelBoardDrag()
 document.body.dataset.role=role
 if(role==='home')return portal()
 const pages=teacher()?teacherTitles:titles
 document.title=pages[tab]+' · 반배정 노트'
 $('#steps').innerHTML=pages.map((title,i)=>btn('tab:'+i,'<span>'+(i+1)+'</span>'+title,'',tab===i?'current':'',tab===i?'aria-current="step"':'')).join('')
 const fileButtons=teacher()?btn('load','반 파일 열기','open','quiet')+btn('roomSave','반 파일 저장','download','soft',s.people.length?'':'disabled'):
  btn('load','작업 열기','open','quiet')+btn('save','작업 저장','save','',s.people.length?'':'disabled')
 $('#files').innerHTML=fileButtons+btn('leave','나가기','exit','quiet','title="역할 선택으로 돌아가기"')
 const ss=stats(s.people),depart=s.people.filter(p=>p.tags.includes('out')).length
 const counts=ss.n?'<div class="counts">'+pill('전체 '+ss.n+'명')+pill('남 '+ss.m,'blue')+pill('여 '+ss.f,'rose')+(ss.u?pill('미입력 '+ss.u,'gray'):'')+(depart?pill('전출 예정 '+depart+' · 배정 기준 '+counted().length,'amber'):'')+'</div>':''
 let extra=s.demo?pill('예시 명단','amber'):''
 if(tab===0&&!ss.n&&head())extra+=btn('demo','예시 명단으로 체험','play','demo')
 if(head()&&tab===1)extra+=btn('backup','열쇠 백업','download','text')
 if(head()&&tab!==2)extra+=btn('pinSettings','배정 비밀번호 변경','lock','soft key-control')
 if(teacher()&&roomAccess)extra+=btn('changeClassPin','학급 비밀번호 변경','lock','soft key-control')
 if(ss.n)extra+='<div class="group">'+historyBtn()+'</div>'
 view.innerHTML='<div class="title"><div class="row"><h1>'+(teacher()?esc(roomName(s.room))+(tab?' 배정 조건':' 학생 명단'):tab===0?'학년 명단 수합':pages[tab])+'</h1>'+counts+'</div><div class="row">'+extra+'</div></div><div id="pane"></div>'
 if(tab===0)students()
 else if(tab===1)settings()
 else results()
 $('#foot').innerHTML='<span>'+icon('shield')+' 학생 정보는 이 기기에서만 처리됩니다. 창을 닫기 전에 작업을 저장하세요.</span>'+(ss.n&&head()?btn('reset','새 작업','','text'):'')
}
function steps(){
 return '<div class="stepper">'+square('less','학급 수 줄이기','minus',s.k===1?'disabled':'')+'<select id="classes" aria-label="학급 수">'+Array.from({length:12},(_,i)=>opt(i+1,(i+1)+'개 반',s.k)).join('')+'</select>'+square('more','학급 수 늘리기','plus',s.k===12?'disabled':'')+'</div>'
}
function conditions(){
 const n=counted().length,low=Math.floor(n/s.k),high=Math.ceil(n/s.k)
 return '<div class="conditions"><div class="countbox"><b>학급 수</b>'+steps()+'<small>'+(n?'반당 '+low+(low===high?'':'~'+high)+'명 예정':'최대 12개 반')+'</small></div>'+balanceOpts.map(([k,title,desc,ic])=>'<label class="toggle"><div><b>'+icon(ic)+title+'</b><small>'+desc+'</small></div><input type="checkbox" data-balance="'+k+'" '+(s.balance[k]?'checked':'')+'><i></i></label>').join('')+'</div>'
}
function students(){
 if(!s.people.length){
  const tools=teacher()?btn('excel','엑셀 불러오기','upload','primary big')+btn('fast','빠른 입력','edit','big'):
    btn('join','반 파일 합치기','open','primary big')+btn('excel','엑셀 불러오기','upload','big')
  const help=teacher()?'학생별 정보와 함께·분리 조건을 작성하세요.':'배정용 비밀번호로 입장하면 학급 비밀번호 없이 수합할 수 있습니다.'
  $('#pane').innerHTML='<section id="drop" class="hero"><div class="art"></div><div class="lead"><h2>'+(teacher()?'우리 반 명단 작성':'반 파일 합치기')+'</h2><p>'+help+'</p><div class="row">'+tools+'</div><div class="links">'+
   (head()?btn('fast','빠른 입력','edit','text')+'<i></i>':'')+btn('add','직접 입력','plus','text')+'<i></i>'+btn('paste','표 붙여넣기','copy','text')+'<i></i>'+btn('template','기본 양식 받기','download','text')+'</div></div></section>'+
   (teacher()?'<div class="teacher-guide">'+icon('file')+'<span>처음 저장할 때 학급 비밀번호를 정하세요. 수정할 때는 <b>반 파일 열기</b>에서 비밀번호를 입력하세요.</span></div>':
    '<section class="card quick"><div class="apart"><h2>기본 배정 조건</h2>'+btn('tab:1','상세 설정'+icon('next'),'','text')+'</div>'+conditions()+'</section>')
  return
 }
 const prevs=[...new Set(s.people.map(p=>p.prev).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}))
 const roomFilter=teacher()?'':'<select id="filter" aria-label="기존 반 필터">'+opt('','기존 반 전체',filter)+prevs.map(x=>opt(x,fmtClass(x),filter)).join('')+'</select>'
 const bottom=teacher()?btn('tab:1','우리 반 조건','settings'):'<b>학급 수</b>'+steps()+btn('tab:1','배정 조건 설정','settings')
 $('#pane').innerHTML=roomTools()+'<section class="card tablebox"><div class="tools apart"><div class="row"><label class="search">'+icon('search')+'<input id="query" placeholder="이름 또는 번호 검색" value="'+esc(query)+'"></label>'+roomFilter+btn('order',sortByClass?'현 반·번호순':'입력 순서','','text')+'</div><div class="row">'+btn('fast',teacher()?'빠른 입력':'빠른 추가','edit','soft')+btn('batchTraits','특성 입력','users')+btn('paste','붙여넣기','copy')+btn('add','학생 추가','plus')+btn('excel','엑셀 불러오기','upload','soft')+'</div></div><div class="scroll"><table><thead><tr><th>순번</th><th>학생 이름</th><th>성별</th><th>학년</th><th>기존 반</th><th>번호</th><th>점수</th><th>5학년 반</th><th>지정 반</th><th>학생 특성</th><th>메모</th><th>수정</th></tr></thead><tbody id="roster"></tbody></table></div></section><div class="bottom apart"><div class="row">'+bottom+'</div><div class="row">'+(s.plans.length?btn('tab:2','배정표 보기','grid'):'')+nextButton()+'</div></div>'
 roster()
}
function fmtClass(x){return x?String(x).replace(/반$/,'')+'반':'—'}
const sexBadge=p=>p.sex?pill(p.sex,p.sex==='남'?'blue':'rose'):'—'
function roster(){
 const names=new Map()
 for(const p of s.people)names.set(p.name,(names.get(p.name)||0)+1)
 $('#roster').innerHTML=(sortByClass?[...s.people].sort(order):s.people).map((p,i)=>{
  if((filter&&filter!==p.prev)||query&&!(p.name+' '+p.num).includes(query))return ''
  return '<tr data-act="edit:'+p.id+'"><td>'+(i+1)+'</td><td><strong>'+esc(p.name)+'</strong>'+(names.get(p.name)>1?' '+pill('동명이인','amber'):'')+'</td><td>'+sexBadge(p)+'</td>'+[p.grade,p.prev,p.num,p.score,p.past,p.fixed?fmtClass(p.fixed):'',showTags(p),p.note].map(x=>'<td>'+esc(x??'')+'</td>').join('')+'<td>'+square('edit:'+p.id,'학생 수정','edit')+'</td></tr>'
 }).join('')||'<tr><td colspan="12">검색 결과가 없습니다.</td></tr>'
}
function changeK(k){
 if(k<1||k>12||k===s.k)return
 if(s.head>k){render();return toast('학급 수를 줄이기 전에 부장님 반을 변경하세요.')}
 if(s.people.some(p=>p.fixed>k)){
  toast('줄이려는 반에 지정 학생이 있습니다. 먼저 지정 반을 변경하세요.');render();return
 }
 remember(true);s.k=k;render()
}
function studentForm(id,previous){
 const base=s.room||previous&&{grade:previous.grade,prev:previous.prev}
 const p=person(id)||{...base,num:base?String(Math.max(0,...s.people.filter(v=>roomName(v)===roomName(base)).map(v=>Number(v.num)||0))+1):''}
 const field=(k,t,mode='text')=>'<label>'+t+'<input autocomplete="off" inputmode="'+mode+'" id="f-'+k+'" value="'+esc(p[k])+'" '+(k==='name'?'autofocus':'')+'></label>'
 const fixedClass=teacher()?'<input type="hidden" id="f-grade" value="'+esc(p.grade)+'"><input type="hidden" id="f-prev" value="'+esc(p.prev)+'">':field('grade','학년','numeric')+field('prev','기존 반','numeric')
 const buttons=id?btn('delete:'+id,'삭제','trash','danger left')+(nextRecord(id)?btn('nextStudent:'+id,'저장 후 다음','','soft'):''):btn('again','계속 추가','','soft left')
 const title=(teacher()?roomName(s.room)+' · ':'')+(id?'학생 정보 수정':'학생 추가')
 dialog(title,'<div class="record-grid">'+field('name','이름 *')+'<label>성별<select id="f-sex">'+['','남','여'].map(v=>opt(v,v||'미입력',p.sex)).join('')+'</select></label>'+field('num','번호','numeric')+field('score','점수','decimal')+fixedClass+field('past','5학년 때 반','numeric')+'<label>지정 반<select id="fixed">'+choices(p.fixed)+'</select></label>'+field('note','메모')+'</div><h3 class="sub">학생 특성 <small>여러 개 선택 가능</small></h3>'+manual.flagFields(p.tags)+manual.peerFields(id)+(s.plans.length?'<p class="hint">명단을 변경하면 배정표를 다시 만들어야 합니다.</p>':'')+'<div class="entry-keys">Enter로 '+(id?(nextRecord(id)?'저장 후 다음 학생으로 이동':'수정 완료'):'계속 추가')+' · Ctrl + Enter로 저장하고 닫기</div>',
 buttons+finish('submit:'+(id||0),id?'수정 완료':'추가'),'record')
 for(const input of $$('.record [data-list]'))manual.hint(input)
}
function submit(id,again,next){
 if(!id&&s.people.length>=3000)return message('한 작업당 3,000명까지 가능합니다.')
 const p=Object.fromEntries(manualFields.map(k=>[k,$('#f-'+k).value.trim()]))
 if(teacher()&&roomName(p)!==roomName(s.room))return message('현재 작성 중인 학년과 반을 확인해 주세요.')
 if(!p.name)return message('이름을 입력해 주세요.')
 if(p.score&&scoreOf(p.score)===null)return message('점수는 숫자로 입력하세요.')
 p.tags=$$('input[name=flag]:checked').map(i=>i.value)
 if(p.tags.includes('mid')&&p.tags.includes('high'))return message('생활지도 상과 중 중에서 하나를 선택하세요.')
 p.score=scoreOf(p.score);p.fixed=+$('#fixed').value
 const key=id||serial+1
 let rules
 try{rules=manual.studentRules(key,{...p,id:key})}catch(e){return message(e.message)}
 remember(true);s.rules=rules
 if(id)Object.assign(person(id),p,{lead:!!person(id).lead&&p.fixed===s.head})
 else s.people.push({...p,id:++serial})
 query=filter='';render()
 if(next){studentForm(next);$('#f-name').focus()}
 else if(again){studentForm(undefined,p);$('#f-name').focus();$('.entry-keys').textContent=p.name+' 학생을 추가했습니다. Enter로 계속 추가하세요.'}
 else modal.close()
}
function optionsCard(){
 const flags=[['names','동명이인 분리','이름이 같은 학생은 반드시 다른 반'],['ignoreOut','전출 예정 별도 계산','반마다 한 명씩 25번 부여 · 정원과 균형에서 제외'],['tags','학생 특성 분산','다문화·특수·생활지도 상·중·학습부진·모범'],['past','5학년 때 반 분산','같은 반이었던 학생을 골고루 배정']]
 const modes={split:'축구부와 배구부를 서로 다른 반에',team:'같은 종목끼리 반드시 다른 반에',even:'종목별로 골고루 분산',none:'적용 안 함'}
 return '<section class="card quick"><h2>우리 학교 배정 기준</h2><div class="schoolopts">'+flags.map(([k,t,h])=>'<label class="toggle"><div><b>'+t+'</b><small>'+h+'</small></div><input type="checkbox" data-balance="'+k+'" '+(s.balance[k]?'checked':'')+'><i></i></label>').join('')+'<label>축구·배구 조건<select id="sport">'+Object.entries(modes).map(([k,t])=>opt(k,t,s.balance.sport)).join('')+'</select></label><label>반별 최대 인원<select id="cap">'+opt(0,'자동 · 인원 차이 1명 이내',s.balance.cap)+Array.from({length:60},(_,i)=>opt(i+1,(i+1)+'명',s.balance.cap)).join('')+'</select></label></div><p class="hint">명단에서 학생 이름을 누르면 학생 특성과 전출 예정을 표시할 수 있습니다. 특성별 분산과 5학년 반 분산은 필수 조건 안에서 최대한 맞춥니다.</p></section>'
}
function leaderSection(){
 const lead=s.people.filter(p=>s.head&&p.fixed===s.head)
 return '<section class="card quick leader"><div class="apart"><h2>부장님 반 지정</h2>'+pill(s.head?s.head+'반 · 지정 '+lead.length+'명':'미지정','amber')+'</div><p class="hint">부장님 반을 선택하고 미리 배정할 학생을 여러 명 골라 보세요. 지정한 학생은 자동 조정할 때도 그 반에 남습니다.</p><div class="row leadtools"><select id="head" aria-label="부장님 반">'+choices(s.head,'부장님 반 선택')+'</select>'+btn('leader','학생 선택','users','soft',s.head&&s.people.length?'':'disabled')+'</div><div class="row">'+lead.map(p=>btn('unfix:'+p.id,esc(fullname(p))+icon('x'),'','miniBtn','title="지정 해제"')).join('')+'</div></section>'
}
function chooseLeader(){
 const rows=[...s.people].sort(order).map(p=>{
  const disabled=p.fixed&&p.fixed!==s.head
  return '<label class="row '+(disabled?'muted':'')+'"><input type="checkbox" name="leader" value="'+p.id+'" '+(disabled?'disabled':p.fixed?'checked':'')+'>'+esc(fullname(p))+(disabled?pill(p.fixed+'반 지정','gray'):'')+'<small>'+esc(showTags(p))+'</small></label>'
 }).join('')
 dialog('부장님 반 · '+s.head+'반 학생 선택','<label class="search">'+icon('search')+'<input id="findLead" placeholder="이름 또는 기존 반 검색"></label><div class="picklist">'+rows+'</div><p class="hint">체크한 학생을 '+s.head+'반에 지정합니다. 다른 반 지정은 먼저 해제해 주세요.</p>',finish('applyLead','지정 완료'))
}
function applyLead(){
 const checked=new Set($$('input[name=leader]:checked').map(t=>+t.value))
 const n=counted().filter(p=>checked.has(p.id)).length
 if(n>Math.ceil(counted().length/s.k)||s.balance.cap&&n>s.balance.cap)return message('선택한 학생이 반별 인원을 넘습니다. 인원을 줄이거나 학급 수를 확인하세요.')
 remember(true)
 for(const p of s.people){
  if(checked.has(p.id)){p.fixed=s.head;p.lead=true}
  else if(p.fixed===s.head){p.fixed=0;p.lead=false}
 }
 modal.close();render()
}
function chips(p){
 const list=p.tags.map(k=>pill(tags[k],'tag-'+k))
 if(p.fixed)list.push(pill(p.fixed===s.head?'부장님 반 지정':'지정 반','amber'))
 for(const r of s.rules){
  if(p.id===r.a||p.id===r.b)list.push(pill((r.same?'함께 ':'분리 ')+esc(person(p.id===r.a?r.b:r.a).name),r.same?'':'tag-high'))
 }
 return list.join('')
}
function changes(){
 if(!lastChanges.length)return ''
 return '<div class="changes">'+icon('check')+'<div><b>이동 결과</b> · '+lastChanges.map(v=>esc(v)).join('　')+'</div>'+btn('undo','되돌리기','undo','text')+'</div>'
}

function settings(){
 const fixed=s.people.filter(p=>p.fixed)
 const school=head()?'<section class="card quick"><h2>학급 수와 균형</h2>'+conditions()+'<p class="hint">반별 인원 차이는 1명 이내로 맞춥니다. 선택한 균형 항목은 입력한 값이 있는 학생에게 적용합니다.</p></section>'+leaderSection()+optionsCard():''
 $('#pane').innerHTML=(head()?school:'<p class="teacher-tip">이 반 학생끼리의 조건을 입력하세요. 다른 반 학생과의 조건은 부장 선생님이 수합 후 추가합니다.</p>')+'<section class="card quick"><h2>함께·분리 배정</h2>'+manual.ruleComposer()+s.rules.map((r,i)=>'<div class="rule">'+pill(r.same?'같은 반':'다른 반',r.same?'':'amber')+'<span>'+esc(rosterLabel(person(r.a)))+' &nbsp;·&nbsp; '+esc(rosterLabel(person(r.b)))+'</span>'+square('unrule:'+i,'조건 삭제','x')+'</div>').join('')+'</section><section class="card quick"><h2>지정 반 배정</h2><p class="hint">반이 정해진 학생을 미리 지정하세요. 학생 명단에서 개별 수정할 수도 있습니다.</p>'+(s.people.length?'<div class="rule-grid assign">'+manual.listField('assigned','학생 이름 또는 번호','여러 명은 쉼표로 구분')+'<label>지정 반<select id="fixedTo">'+choices(1)+'</select></label>'+btn('fix','지정하기','check','soft')+'</div>':'')+fixed.map(p=>'<div class="rule">'+pill(p.fixed+'반')+'<span>'+esc(rosterLabel(p))+'</span>'+square('unfix:'+p.id,'지정 해제','x')+'</div>').join('')+'</section><div class="bottom apart">'+btn('tab:0','학생 명단','back')+(s.people.length?nextButton():btn('excel','엑셀 불러오기','upload','primary'))+'</div>'
 manual.mode()
}
function batchTraits(){
 dialog('학생 특성 한 번에 입력',manual.listField('traitStudents','학생 이름 또는 번호','예) 김봄, 이여름 또는 3, 8, 12')+
  '<h3 class="sub">학생 특성 <small>여러 개 선택 가능</small></h3>'+manual.flagFields([])+
  '<div class="trait-action"><label class="row"><input type="radio" name="applyMode" value="add" checked>선택한 특성 추가</label><label class="row"><input type="radio" name="applyMode" value="remove">선택한 특성 해제</label></div>'+
  '<p class="hint">다른 특성은 그대로 둡니다. 생활지도 상·중은 마지막에 선택한 등급으로 바뀝니다.</p>',finish('setTraits',plan()?'변경 미리보기':'명단에 적용'))
 $('#traitStudents').focus()
}
function massEdit(fix){
 const field=fix?$('#assigned'):$('#traitStudents')
 try{
  const ids=parseList(s.people,field.value)
  if(!ids.length)throw Error('학생 이름이나 번호를 입력하세요.')
  const flags=fix?[]:$$('input[name=flag]:checked').map(i=>i.value)
  if(!fix&&!flags.length)throw Error('입력할 특성을 먼저 선택하세요.')
  const mode=fix?'fixed':$('input[name=applyMode]:checked').value
  const to=fix?+$('#fixedTo').value:0
  const updates=ids.map(id=>{
   if(fix)return {id,fixed:to,lead:false}
   const chosen=new Set(person(id).tags)
   for(const f of flags){
    if(mode==='remove'){chosen.delete(f);continue}
    if(f==='high')chosen.delete('mid')
    if(f==='mid')chosen.delete('high')
    chosen.add(f)
   }
   return {id,tags:[...chosen]}
  })
  const action=fix?(to?to+'반 지정':'지정 해제'):flags.map(k=>tags[k]).join(' · ')+(mode==='remove'?' 해제':' 추가')
  if(plan())return review({kind:'batch',id:ids[0],updates,label:action+' · '+ids.map(id=>fullname(person(id))).join(', ')})
  remember(true)
  for(const update of updates)Object.assign(person(update.id),update)
  if(modal.open)modal.close()
  render()
  toast(ids.length+'명 · '+action+' 완료')
 }catch(e){if(fix)toast(e.message);else message(e.message)}
}
function report(groups,summary){
 const categories=[...Object.entries(tags).filter(([k])=>k!=='out'),...Array.from(new Set(s.people.map(p=>p.prev).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'ko',{numeric:true})).map(v=>['prev','기존 '+fmtClass(v),v]),...Array.from(new Set(s.people.map(p=>p.past).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'ko',{numeric:true})).map(v=>['past','5학년 '+fmtClass(v),v])]
 const detail=categories.map(([k,label,v])=>[label,...groups.map(g=>g.filter(p=>headCount(p,s.balance)&&(v?p[k]===v:p.tags.includes(k))).length)])
 return [['구분',...summary.map((_,i)=>(i+1)+'반')],...Object.entries({total:'전체 인원',out:'전출 예정',n:'배정 기준',m:'남',f:'여',u:'성별 미입력'}).map(([k,t])=>[t,...summary.map(o=>o[k])]),...detail]
}
let compact=true, recent=[], manualCount=0, boardOrder='number', expanded=false
const shortTag={multi:'다문화',special:'특수',high:'생활상',mid:'생활중',support:'학습',model:'모범',soccer:'축구',volley:'배구',out:'전출'}
function narrowLabel(label){
 const short={'생활상':'상','생활중':'중','다문화':'다'}
 return short[label]?'<span class="full-label">'+label+'</span><span class="abbr">'+short[label]+'</span>':label
}
function shortFlags(p){
 if(!showTagsOnCards)return ''
 const flags=[]
 if(p.fixed)flags.push(['지정','amber'])
 for(const k of p.tags)flags.push([shortTag[k],'tag-'+k])
 for(const r of s.rules){
  if(p.id===r.a||p.id===r.b)flags.push(r.same?['함께','']:['분리','tag-high'])
 }
 if(!flags.length)return ''
 return '<span class="short-tags">'+flags.slice(0,2).map(([label,color],i)=>'<span class="short-tag '+color+'">'+narrowLabel(label)+
   (flags.length>i+1?'<sup>+</sup>':'')+'</span>').join('')+'</span>'
}
function cardDetail(p,no,c){
 const about=[c+'반 '+no+'번',p.name,p.sex]
 if(p.prev||p.num)about.push('기존 '+[p.prev?fmtClass(p.prev):'',p.num?p.num+'번':''].filter(Boolean).join(' '))
 if(p.fixed)about.push('지정 반 · 이동 불가')
 if(s.locks[s.active][p.id])about.push('이동 고정')
 if(showTagsOnCards){
  if(p.tags.length)about.push(showTags(p))
  for(const r of s.rules)if(p.id===r.a||p.id===r.b)about.push((r.same?'함께 ':'분리 ')+person(p.id===r.a?r.b:r.a).name)
 }
 return esc(about.filter(Boolean).join('  ·  '))
}
function boardList(group){
 const list=rosterNumbers(s,group)
 if(boardOrder==='name')list.sort((a,b)=>a.p.name.localeCompare(b.p.name,'ko'))
 if(boardOrder==='prev')list.sort((a,b)=>order(a.p,b.p))
 return list
}
function orderPick(){
 return '<select id="boardOrder" aria-label="카드 정렬">'+opt('number','새 번호순',boardOrder)+opt('prev','현 반·번호순',boardOrder)+opt('name','이름순',boardOrder)+'</select>'
}
function lockMark(p){
 return s.locks[s.active][p.id]?'<span class="lock-mark" title="이동 고정" aria-label="이동 고정">'+icon('pin')+'</span>':''
}
function studentAttrs(p,bad){
 const i=recent.indexOf(p.id)
 return 'data-fixed="'+(p.fixed?'yes':'no')+'" data-name="'+esc(p.name)+'" data-person="'+p.id+'" data-act="move:'+p.id+'" class="student'+
  (bad.has(p.id)?' bad':'')+(p.fixed?' fixed':'')+(s.locks[s.active][p.id]?' locked':'')+(i<0?'':i<manualCount?' relocated':' adjusted')+'"'
}
function excess(t){return s.balance.cap?Math.max(0,t.n-s.balance.cap):0}
function addSpace(c,t){
 const over=excess(t)
 return btn('addTo:'+c,'<span>'+icon('plus')+'추가</span>'+(over?'<strong>'+over+'명 초과</strong>':''),'','add-space'+(over?' over-limit':''),'aria-label="'+c+'반에 학생 추가" title="여기에 학생을 놓거나 눌러서 '+c+'반에 추가하세요."')
}
const dropHint='반 상단 ＋ 칸에 놓으면 추가 · 다른 반 학생 위에 놓으면 두 학생만 교체'
function fitBoard(data,tabs){
 const {issues,bad,groups,summary}=data
 const count=Math.max(...summary.map(b=>b.total),1)
 const cards=groups.map((group,i)=>{
  const c=i+1, t=summary[i], lead=c===s.head
  const rows=boardList(group).map(({p,no})=>{
   const detail=cardDetail(p,no,c)
   const sex=p.sex==='남'?'blue':p.sex==='여'?'rose':'gray'
   const origin=[p.prev.replace(/반$/,''),p.num.replace(/번$/,'')].filter(Boolean).join('-')
   return '<button type="button" '+studentAttrs(p,bad)+' data-detail="'+detail+'" aria-label="'+detail+'">'+
     '<span class="num '+sex+'">'+no+'<i>'+(p.sex||'–')+'</i></span><span class="identity'+(p.name.length>=4?' long-name':'')+'"><b>'+esc(p.name)+'</b>'+lockMark(p)+'</span>'+
     (origin?'<small class="origin">'+esc(origin)+'</small>':'')+shortFlags(p)+'</button>'
  }).join('')
  return '<section data-target="'+c+'" aria-label="'+c+'반" class="classcard '+(lead?'leaderClass ':'')+(excess(t)?'over-cap':'')+'">'+
   '<div class="drop-header" data-add><button class="class-head" data-act="focus:'+c+'" title="'+c+'반 크게 보기"><span class="class-title"><b>'+(lead?'★ ':'')+c+'반</b><strong>'+t.n+'명'+(t.out&&s.balance.ignoreOut?' +'+t.out:'')+'</strong></span>'+
   '<span class="ratios">남 '+t.m+' · 여 '+t.f+(t.u?' · 기타 '+t.u:'')+'</span></button>'+addSpace(c,t)+'</div>'+
   '<div class="kids">'+rows+'</div></section>'
 }).join('')
 const totals=stats(s.people),out=s.people.length-counted().length
 const info=issues.length?issues.join(' '):dropHint
 const jumps=summary.map((b,i)=>btn('jump:'+(i+1),(i+1)+'반','','','data-add data-target="'+(i+1)+'"')).join('')
 const actions='<div class="plan-options"><div class="group">'+tabs+'</div>'+btn('run',s.plans.length<3?'다른 안 만들기':'현재 안 다시 배정','lock')+'</div>'
 const countLabel=out?'전체 '+totals.n+'명 · 배정 '+(totals.n-out)+'명 + 전출 '+out+'명':'전체 '+totals.n+'명'
 const status=btn('quickRules','조건 추가','plus','soft')+btn('report',issues.length?'조건 확인':'상세 통계','chart',issues.length?'danger':'')
 $('#pane').innerHTML='<div class="matrix-tools">'+
   '<div class="matrix-options"><div class="group"><button class="active" aria-pressed="true">'+icon('grid')+'한 화면</button>'+btn('layout','큰 카드')+'</div>'+
   btn('expand',expanded?'메뉴 보기':'표만 보기','','soft','aria-pressed="'+expanded+'"')+orderPick()+btn('toggleTags',showTagsOnCards?'조건 숨기기':'조건 보기','','quiet')+'</div>'+
   actions+'<div class="board-actions"><div class="group">'+historyBtn()+'</div>'+status+btn('print','인쇄','print')+btn('export','엑셀 저장','download','primary')+'</div></div>'+
   '<div class="board-label">'+(s.demo?pill('예시','amber'):'')+'<b>'+countLabel+'</b>'+
   '<span class="board-readout'+(issues.length?' danger':'')+'" data-default="'+esc(info)+'">'+esc(info)+'</span>'+
   (lastChanges.length?btn('changes','이동 결과 '+lastChanges.length+'명','check','text'):'')+'</div>'+
   '<div class="jump">'+jumps+'</div><div class="board matrix'+(expanded?' expanded':'')+'" style="--cols:'+s.k+';--rows:'+count+'">'+cards+'</div>'
}
function statistics(){
 const {groups,summary,issues,size,gender,score}=inspect(s,plan())
 dialog('학급별 상세 통계','<p>최대 인원 차이 '+size+'명 · 성별 차이 '+gender+'명'+(s.people.some(p=>p.score!==null)?' · 평균 점수 차이 '+avg(score)+'점':'')+'</p>'+
   (issues.length?'<p class="warnings">'+issues.map(esc).join('<br>')+'</p>':'<p class="ok">필수 조건을 모두 충족했습니다.</p>')+
   '<div class="scroll statistics"><table>'+[...report(groups,summary),['평균 점수',...summary.map(b=>avg(b.avg))]].map((r,i)=>'<tr>'+r.map(v=>i?'<td>'+esc(v)+'</td>':'<th>'+esc(v)+'</th>').join('')+'</tr>').join('')+'</table></div>',btn('cancel','닫기','','primary'),'wide')
}
function results(){
 const data=inspect(s,plan())
 const {issues,bad,groups,summary,size,gender,score}=data
 const tabs=s.plans.map((p,i)=>btn('plan:'+i,(i+1)+'안','',i===s.active?'active':'')).join('')
 if(compact&&!focusClass)return fitBoard(data,tabs)
 const strip=summary.map((b,i)=>btn('focus:'+(i+1),'<b>'+(s.head===i+1?'★ ':'')+(i+1)+'반</b><strong>'+b.n+'명</strong><small>남 '+b.m+' · 여 '+b.f+'</small>'+(b.out?'<small>+ 전출 '+b.out+'명</small>':''),'',focusClass===i+1?'selected':'','data-add data-target="'+(i+1)+'"')).join('')
 const cards=groups.map((group,i)=>{
  const c=i+1
  if(focusClass&&focusClass!==c)return ''
  const t=summary[i]
  const numberedGroup=boardList(group)
  const items=numberedGroup.map(({p,no})=>{
   const labels=showTagsOnCards?chips(p):''
   return '<button '+studentAttrs(p,bad)+'><span class="identity"><span class="num">'+no+'번</span>'+sexBadge(p)+'<b>'+esc(p.name)+'</b>'+lockMark(p)+'<small>'+esc([p.prev?fmtClass(p.prev):'',p.num?p.num+'번':''].filter(Boolean).join(' '))+'</small>'+icon('next')+'</span>'+(labels?'<span class="flags">'+labels+'</span>':'')+'</button>'
  }).join('')
  return '<section class="classcard '+(c===s.head?'leaderClass':'')+'" data-target="'+c+'"><div class="drop-header" data-add><div class="apart"><h2>'+c+'반 '+(c===s.head?pill('부장님','amber'):'')+' <small>'+t.n+'명'+(t.out?' · 전출 '+t.out+'명':'')+'</small></h2><span>남 '+t.m+' · 여 '+t.f+(t.u?' · 미입력 '+t.u:'')+'</span></div>'+addSpace(c,t)+'</div>'+(t.avg===null?'':'<div class="average">평균 점수 '+avg(t.avg)+'</div>')+'<div class="kids">'+(items||'<p class="hint">위의 ＋ 칸에 학생을 놓으세요.</p>')+'</div></section>'
 }).join('')
 $('#pane').innerHTML='<div class="apart result-tools"><div class="row"><div class="group">'+tabs+'</div>'+btn('run',s.plans.length<3?'다른 안 만들기':'현재 안 다시 배정','lock')+'</div><div class="row">'+btn('print','인쇄 · PDF','print')+btn('export','엑셀 저장','download','primary')+'</div></div><section class="card overview"><div class="apart"><h2>학급별 현황</h2><div class="row gaps">최대 차이 &nbsp; 인원 '+size+'명 &nbsp; 성별 '+gender+'명'+(s.people.some(p=>p.score!==null)?' &nbsp; 평균 '+avg(score)+'점':'')+btn('report',showReport?'통계 접기':'상세 통계','chart','soft')+'</div></div><div class="strip">'+strip+'</div>'+(showReport?'<div class="mini scroll"><table>'+report(groups,summary).map((r,i)=>'<tr>'+r.map(v=>i?'<td>'+esc(v)+'</td>':'<th>'+esc(v)+'</th>').join('')+'</tr>').join('')+'</table></div>':'')+(issues.length?'<div class="warnings">'+issues.map(esc).join('<br>')+'</div>':'<div class="ok">'+icon('check')+' 인원과 필수 배정 조건을 모두 충족했습니다.</div>')+'</section><div class="apart board-top"><div>'+btn('fit','한 화면','grid')+btn('quickRules','조건 추가','plus','soft')+btn('focus:0','전체 큰 카드','users',focusClass?'':'soft')+orderPick()+btn('toggleTags',showTagsOnCards?'학생 조건 숨기기':'학생 조건 보기','','quiet')+'</div><span>'+dropHint+'</span></div>'+changes()+'<div class="board '+(focusClass?'single':'')+'">'+cards+'</div>'
}
function run(){
 if(!head())return
 if(!s.people.length)return go(0)
 if(s.plans.length>=3&&!confirm('선택한 배정안을 새로 만들까요? 다른 두 안은 유지됩니다.'))return
 try{
  const p=allocate(s)
  remember()
  if(s.plans.length<3){s.locks.push({});s.plans.push(p);s.active=s.plans.length-1}
  else {s.plans[s.active]=p;s.locks[s.active]={};if(s.seats)delete s.seats[s.active]}
  go(2)
 }catch(e){dialog('배정 조건을 확인해 주세요','<p>'+esc(e.message)+'</p>',btn('cancel','닫기')+btn('conditions','조건 수정','settings','primary'))}
}
function moveWithRebalance(id,c){
 const p=person(id)
 if(!p||c===plan()[id]||!c)return
 if(p.fixed)return toast('지정 반을 바꾸려면 배정 조건에서 지정을 해제하세요.')
 try{
  const prior=plan()
  const next=rebalance(s,prior,s.locks[s.active],id,c)
  const moved=[p,...s.people.filter(q=>q.id!==id&&prior[q.id]!==next[q.id])]
  remember()
  s.locks[s.active][id]=c
  s.plans[s.active]=next
  recent=moved.map(q=>q.id)
  manualCount=1
  if(s.seats?.[s.active])for(const key of recent)delete s.seats[s.active][key]
  lastChanges=moved.map(q=>q.name+' '+prior[q.id]+'반 → '+next[q.id]+'반')
  if(focusClass)focusClass=c
  render()
  toast(p.name+' 학생을 '+c+'반에 고정했습니다.'+(moved.length>1?' '+(moved.length-1)+'명 자동 조정':''))
 }catch(e){
  dialog('기존 배정을 유지했습니다','<p>'+esc(e.message)+'</p><p>지정 반, 이동 고정, 함께·분리 조건을 확인해 주세요.</p>',btn('cancel','확인','','primary'))
 }
}
function place(id,c,partner=null){
 const p=person(id),q=person(partner)
 try{
  const prior=plan(),{next,seats,summary}=editPlacement(s,id,c,partner)
  remember()
  s.seats??={}
  s.seats[s.active]=seats
  s.plans[s.active]=next
  recent=q?[id,partner]:[id]
  manualCount=recent.length
  lastChanges=recent.map(key=>{
   s.locks[s.active][key]=next[key]
   return person(key).name+' '+prior[key]+'반 → '+next[key]+'반'
  })
  if(focusClass)focusClass=c
  render()
  const over=excess(summary[c-1])
  toast(q?p.name+' ↔ '+q.name+' 두 학생을 교체했습니다.':p.name+' 학생을 '+c+'반에 추가했습니다.'+(over?' 정원 '+over+'명 초과':''))
 }catch(e){
  dialog(q?'교체할 수 없습니다':'추가할 수 없습니다','<p>'+esc(e.message)+'</p><p>기존 배정을 유지했습니다.</p>',btn('cancel','확인','','primary'))
 }
}
function addTo(c){
 const others=s.people.filter(p=>plan()[p.id]!==c&&!p.fixed).sort((a,b)=>plan()[a.id]-plan()[b.id]||order(a,b))
 if(!others.length)return toast('다른 반에서 추가할 수 있는 학생이 없습니다.')
 dialog(c+'반에 학생 추가','<label>옮길 학생<select id="incoming">'+opt(0,'학생 선택',0)+others.map(p=>opt(p.id,plan()[p.id]+'반 · '+fullname(p))).join('')+'</select></label><p class="hint">선택한 학생만 이동합니다. 정원이 넘으면 반 위에 초과 인원을 표시합니다.</p>',finish('include:'+c,'추가'))
}
function moveDialog(id){
 const p=person(id),locked=s.locks[s.active]?.[id]
 dialog('학생 이동','<div class="apart"><h3>'+esc(fullname(p))+'</h3>'+btn('quickRules:'+id,'조건 추가','plus','soft')+'</div><div class="row compact">'+lockMark(p)+chips(p)+'</div><p>현재 '+plan()[id]+'반'+(p.fixed?' · 배정 조건에서 지정을 해제한 뒤 이동할 수 있습니다.':'')+'</p>'+
 (p.fixed?'':'<div class="formgrid"><label>이동할 반<select id="to">'+choices(plan()[id],'선택해 주세요')+'</select></label><label>이동 방법<select id="partner"><option value="">이 학생만 추가</option></select></label></div><p class="hint">두 학생만 바꾸려면 이동할 반을 선택한 뒤 교체할 학생을 고르세요.</p>')+
 (!p.fixed&&s.head&&s.head!==plan()[id]?btn('toHead:'+id,'부장님 반('+s.head+'반)에 추가','right','soft leadtools'):''),
 (locked?btn('unlock:'+id,'이동 고정 해제','','text left'):'')+(p.fixed?btn('cancel','닫기'):finish('transfer:'+id,'적용')))
}
const cancelBoardDrag=enableBoard(view,place,(id,c,partner)=>excess(editPlacement(s,id,c,partner).summary[c-1]))
function clearDrag(){for(const el of $$('.over'))el.classList.remove('over')}
document.ondragover=e=>{
 if(modal.open)return
 e.preventDefault()
 $('#drop')?.classList.add('over')
}
document.ondragleave=e=>{if(!e.relatedTarget)clearDrag()}
document.ondrop=e=>{
 e.preventDefault();clearDrag()
 if(role==='home'||modal.open||!e.dataTransfer.files.length)return
 const files=[...e.dataTransfer.files]
 if(files.some(f=>/\.json$/i.test(f.name))){
  if(head())gather(files)
  else if(files.length===1)load(files[0])
  else toast('우리 반 파일 한 개만 열 수 있습니다.')
 }else readFiles(files)
}
const colName=n=>n>=26?colName(Math.floor(n/26)-1)+String.fromCharCode(65+n%26):String.fromCharCode(65+n)
function readFiles(files){
 if(role==='home'||!files.length)return
 if(teacher()&&files.length>1)return message('우리 반 엑셀 파일 한 개만 선택하세요.')
 dialog('명단 읽는 중','<p>각 시트의 이름과 성별, 기존 반을 찾고 있습니다.</p>',btn('cancel','취소'))
 const id=++job
 worker=new Worker('./reader.js')
 const fail=()=>{
  if(id!==job||!modal.open)return
  worker?.terminate()
  dialog('명단을 읽지 못했습니다','<p>엑셀에서 필요한 범위만 복사한 뒤 표 붙여넣기를 이용해 주세요.</p>',btn('paste','표 붙여넣기','copy'))
 }
 worker.onerror=fail
 const timer=setTimeout(()=>{if(worker&&id===job)fail()},30000)
 worker.onmessage=({data})=>{
  clearTimeout(timer);worker.terminate();worker=null
  imports=data.sheets.flatMap(sh=>{
   const sections=tables(sh.data)
   return sections.map((t,i)=>({...sh,...t,last:sh.data.length,part:sections.length>1?' · 표 '+(i+1):'',use:false,
    fallback:sh.title.match(/(?:^|\D)(\d{1,2})\s*반/)?.[1]||''}))
  })
  if(teacher()&&imports.length){
   imports=imports.filter(sh=>!sh.fallback||Number(sh.fallback)===Number(s.room.prev))
   if(!imports.length)return dialog('학급 확인','<p>'+esc(roomName(s.room))+'에 맞는 시트가 없습니다. 학년과 반을 확인하세요.</p>',btn('cancel','닫기'))
  }
  if(!imports.length){
   dialog('명단을 읽지 못했습니다','<p>'+data.errors.map(esc).join('<br>')+'</p>',btn('paste','표 붙여넣기','copy'));return
  }
  which=imports.findIndex(sh=>!sh.hidden&&sh.map.name!==undefined)
  if(which<0)which=0
  imports[which].use=true
  // Automatically select classroom tabs, leaving hidden sheets and summaries out.
  const classTabs=imports.filter(sh=>!sh.hidden&&sh.map.name!==undefined&&/(?:^|[^0-9])\d+\s*반/.test(sh.title))
  if(classTabs.length>1){
   for(const sh of imports)sh.use=classTabs.includes(sh)
   which=imports.indexOf(classTabs[0])
  }
  dialog('불러올 명단 확인','<div id="sheetbar"></div><div id="mapping"></div><div id="preview"></div>'+(data.errors.length?'<p class="warnings">'+data.errors.map(esc).join('<br>')+'</p>':'')+(s.people.length?'<label class="row">기존 명단 처리<select id="merge"><option value="add">기존 명단에 추가</option><option value="replace" '+(s.demo?'selected':'')+'>새 명단으로 교체</option></select></label>':'')+'<p class="hint">선택한 열만 가져옵니다. 학생 특성은 O, 1, 해당 등으로 표시하세요. 빈칸, X, 0은 제외합니다.</p>',btn('cancel','취소')+btn('import','명단 적용','','primary'),'wide')
  mapUI()
 }
 worker.postMessage(files)
}
function sheetBar(){
 $('#sheetbar').innerHTML=(imports.length>1?'<div class="apart"><b>가져올 시트와 표를 선택하세요</b>'+btn('allSheets','보이는 시트 모두 선택','','text')+'</div>':'')+'<div class="sheets">'+imports.map((sh,i)=>'<div class="sheet '+(which===i?'selected':'')+'"><input type="checkbox" data-use="'+i+'" aria-label="'+esc(sh.title)+' 가져오기" '+(sh.use?'checked':'')+'>'+btn('sheet:'+i,esc(sh.filename+' / '+sh.title+sh.part+(sh.hidden?' (숨김)':'')),'','text')+'</div>').join('')+'</div>'
}
function rawView(sh){
 const begin=Math.max(0,sh.header-3)
 const width=Math.min(sh.width,60)
 const cols=Array.from({length:width},(_,i)=>i)
 return '<details class="raw"><summary>원본 표 보기 · 행 번호를 눌러 제목 행 선택</summary><div class="scroll mini"><table><thead><tr><th>행</th>'+cols.map(i=>'<th>'+colName(i)+'</th>').join('')+'</tr></thead><tbody>'+sh.data.slice(begin,begin+30).map((r,i)=>'<tr><td>'+btn('headerRow:'+(i+begin+1),i+begin+1,'',i+begin+1===sh.header?'soft':'text')+'</td>'+cols.map(j=>'<td>'+esc(r[j])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>'
}
function mapUI(){
 const sh=imports[which];sheetBar()
 const pos=(k,t,min)=>'<label>'+t+'<input id="'+k+'" type="number" value="'+sh[k]+'" min="'+min+'" max="'+sh.data.length+'"></label>'
 $('#mapping').innerHTML=rawView(sh)+'<div class="maptop">'+pos('header','제목 행 (없으면 0)',0)+pos('first','학생 시작 행',1)+pos('last','마지막 행',1)+'<label>빈 기존 반 채우기<input id="fallback" placeholder="예) 1반" value="'+esc(sh.fallback)+'"></label></div><div class="mapcols">'+Object.entries(fields).map(([k,label],i)=>(i===8?'</div><details '+''+'><summary>학생 특성 열 연결 · 다문화, 특수, 생활지도, 운동부, 전출 예정 등</summary><div class="mapcols">':'')+'<label>'+label+(k==='name'?' *':'')+'<select data-column="'+k+'">'+opt('','사용 안 함',sh.map[k])+Array.from({length:sh.width},(_,i)=>opt(i,colName(i)+' · '+(sh.data[sh.header-1]?.[i]||sh.data[sh.first-1]?.[i]||'빈 열').slice(0,24),sh.map[k])).join('')+'</select></label>').join('')+'</div></details>'
 preview()
}
function validateSheet(sh){
 if(!(Number.isInteger(sh.first)&&Number.isInteger(sh.last)&&sh.first>=1&&sh.last>=sh.first&&sh.last<=sh.data.length))return '학생 행 범위를 확인하세요.'
 if(sh.map.name===undefined)return '이름에 해당하는 열을 선택하세요.'
 if(new Set(Object.values(sh.map)).size!==Object.values(sh.map).length)return '같은 열을 두 번 선택했습니다. 열 연결을 확인하세요.'
}
function preview(){
 const sh=imports[which],problem=validateSheet(sh)
 const {rows,warnings:w}=parseRows({...sh,first:Math.max(1,sh.first),last:Math.min(sh.data.length,sh.last)})
 const n=imports.filter(x=>x.use&&!validateSheet(x)).reduce((a,x)=>a+parseRows(x).rows.length,0)
 const warnings=[problem,sh.use?'':'현재 시트는 선택하지 않았습니다.',w.noName?'이름 없는 행 '+w.noName+'개 제외':'',w.skip?'제목·합계 '+w.skip+'개 제외':'',w.sex?'성별 확인 필요 '+w.sex+'명':'',w.score?'숫자가 아닌 점수 '+w.score+'개':''].filter(Boolean)
 $('#preview').innerHTML='<div class="apart"><b>미리보기 · '+rows.length+'명</b><small>선택 합계 '+n+'명</small></div>'+(warnings.length?'<div class="warnings">'+warnings.map(esc).join(' · ')+'</div>':'')+'<div class="scroll mini"><table><thead><tr>'+[...manualFields.map(k=>fields[k]),'학생 특성'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(0,100).map(r=>'<tr>'+[...manualFields.map(k=>r[k]),showTags(r)].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(rows.length>100?'<small>앞 100명을 표시하고 전체를 가져옵니다.</small>':'')
 $('#error').hidden=true
 $('[data-act="import"]').textContent=n+'명 가져오기'
}
function applyImport(){
 const rows=[]
 for(const [i,sh] of imports.entries()){
  if(!sh.use)continue
  const problem=validateSheet(sh),result=problem?null:parseRows(sh)
  if(problem||!result.rows.length){which=i;mapUI();return message(sh.title+' · '+(problem||'이름이 있는 행이 없습니다.'))}
  rows.push(...result.rows)
 }
 if(!rows.length)return message('가져올 시트를 체크해 주세요.')
 if(teacher()){
  for(const row of rows){
   row.grade ||= s.room.grade
   row.prev ||= s.room.prev
   if(roomName(row)!==roomName(s.room))return message(roomName(s.room)+'만 선택하세요. 다른 반 명단이 포함되어 있습니다.')
  }
 }
 const replace=$('#merge')?.value==='replace'
 if(rows.length+(replace?0:s.people.length)>3000)return message('한 작업당 3,000명까지 가능합니다. 시트와 범위를 확인해 주세요.')
 if(replace&&!s.demo&&!confirm('기존 학생 명단과 조건을 교체할까요?'))return
 if(!replace&&s.demo&&!confirm('예시 학생이 포함됩니다. 예시 명단에 추가할까요?'))return
 const seen=new Set((replace?[]:s.people).map(fullname))
 let dup=0
 for(const p of rows){if(seen.has(fullname(p)))dup++;seen.add(fullname(p))}
 if(dup&&!confirm('이름과 학년·반·번호가 같은 행이 '+dup+'개 있습니다. 중복을 포함해 가져올까요?'))return
 remember(true)
 if(replace){s.people=[];s.rules=[];s.head=0}
 s.demo=false
 for(const p of rows)s.people.push({...p,id:++serial})
 modal.close();go(0);toast(rows.length+'명을 불러왔습니다.')
}
async function workbook(template){
 if(!template&&inspect(s,plan()).issues.length&&!confirm('배정 조건 경고가 있습니다. 검토용으로 저장할까요?'))return
 if(!window.XLSX)await new Promise((resolve,reject)=>{
  const tag=document.createElement('script')
  tag.onload=resolve;tag.onerror=()=>reject(Error('엑셀 저장 기능을 열지 못했습니다. 새로고침 전 작업을 저장해 주세요.'))
  tag.src='./vendor/xlsx.js';document.head.append(tag)
 })
 const X=window.XLSX,book=X.utils.book_new()
 function add(name,data){
  const ws=X.utils.aoa_to_sheet(data)
  ws['!cols']=data[0].map(n=>({wch:n==='메모'?30:16}))
  ws['!autofilter']={ref:ws['!ref']}
  X.utils.book_append_sheet(book,ws,name)
 }
 const keys=['grade','prev','num','name','sex','score','past',...Object.keys(tags),'note']
 if(template)add('학생 명단',[keys.map(k=>fields[k])])
 else{
  const {groups,summary,issues}=inspect(s,plan())
  const details=$('#includeDetails')?.checked
  const cols=details?keys:keys.slice(0,5)
  const head=['배정 반','새 번호',...cols.map(k=>fields[k])]
  const rows=groups.map((g,i)=>rosterNumbers(s,g).map(({p,no})=>[i+1,no,...cols.map(k=>Object.hasOwn(tags,k)?(p.tags.includes(k)?'O':''):p[k])]))
  add('전체 배정표',[head,...rows.flat()])
  add('반별 현황',[['반','전체 인원','전출 예정','배정 기준','남','여','미입력',...(details?['평균 점수']:[])],...summary.map((v,i)=>[i+1,v.total,v.out,v.n,v.m,v.f,v.u,...(details?[v.avg]:[])])])
  if(details)add('분산 현황',report(groups,summary))
  rows.forEach((r,i)=>add((i+1)+'반',[head,...r]))
  if(issues.length)add('확인 필요',[['배정 조건 경고'],...issues.map(t=>[t])])
 }
 X.writeFile(book,template?'학생명단_기본양식.xlsx':'반배정표_'+(s.active+1)+'안.xlsx',{compression:true})
 if(modal.open)modal.close()
}
function printPlan(){
 const {groups,issues}=inspect(s,plan())
 if(issues.length&&!confirm('조건 경고가 있습니다. 검토용으로 인쇄할까요?'))return
 $('#printed').innerHTML=groups.map((g,i)=>'<section><h2>'+(i+1)+'반 학생 명단 · '+g.length+'명</h2><table><thead><tr><th>번호</th><th>이름</th><th>성별</th><th>기존 학년</th><th>기존 반</th><th>기존 번호</th></tr></thead><tbody>'+rosterNumbers(s,g).map(({p,no})=>'<tr>'+[no,p.name,p.sex,p.grade,p.prev,p.num].map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></section>').join('')
 window.print()
}
window.onafterprint=()=>$('#printed').innerHTML=''
function download(contents,filename){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(contents)],{type:'application/json'}))
 link.download=filename
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
async function save(){
 if(teacher())return chooseRoom()
 if(!head()||!assignmentKey||!s.people.length)return
 const token=session,copy=structuredClone(s)
 const file=await seal(copy,assignmentPublicKey)
 if(token!==session)return
 download(file,'반배정_작업_'+new Date().toISOString().slice(0,10)+'.json')
 if(JSON.stringify(s)===JSON.stringify(copy))dirty=false
 toast('배정용 비밀번호로 열 수 있는 작업 파일을 저장했습니다.')
}
async function readDocument(file){
 if(!file||file.size>36*1024*1024)throw Error('파일 크기를 확인하세요.')
 return JSON.parse(await file.text())
}
async function readWork(doc,access){
 if(doc.version==='class-1')return validateWork(doc)
 const state=await unseal(doc,{privateKey:head()?assignmentKey:null,access})
 return validateWork({version:'class-1',state})
}
function validateWork({version,state:d}){
  const ok=(v)=>{if(!v)throw Error()}
  ok(version==='class-1'&&Number.isInteger(d.k)&&d.k>=1&&d.k<=12&&Array.isArray(d.people)&&d.people.length<=3000)
  const ids=new Set()
  for(const p of d.people){
   ok(Array.isArray(p.tags)&&p.tags.every(k=>Object.hasOwn(tags,k))&&typeof p.past==='string')
   ok(Number.isSafeInteger(p.id)&&p.id>0&&p.id<1e8&&!ids.has(p.id)&&typeof p.name==='string'&&p.name.trim())
   ids.add(p.id)
   ok(['','남','여'].includes(p.sex)&&Number.isInteger(p.fixed)&&p.fixed>=0&&p.fixed<=d.k)
   ok(p.score===null||Number.isFinite(p.score))
   for(const k of ['grade','prev','num','note'])ok(typeof p[k]==='string')
  }
  ok(Number.isInteger(d.head)&&d.head>=0&&d.head<=d.k)
  ok(Array.isArray(d.locks)&&d.locks.length===d.plans.length)
  d.locks.forEach((l,i)=>ok(l&&typeof l==='object'&&Object.entries(l).every(([id,c])=>ids.has(+id)&&c===d.plans[i][id])))
  ok(Array.isArray(d.rules)&&d.rules.every(r=>ids.has(r.a)&&ids.has(r.b)&&r.a!==r.b&&typeof r.same==='boolean'))
  ok(Array.isArray(d.plans)&&d.plans.length<=3&&Number.isInteger(d.active)&&d.active>=0&&d.active<Math.max(d.plans.length,1))
  if(d.seats!==undefined){
   ok(d.seats&&typeof d.seats==='object'&&!Array.isArray(d.seats))
   for(const [index,ranks] of Object.entries(d.seats)){
    ok(/^[012]$/.test(index)&&d.plans[index]&&ranks&&typeof ranks==='object'&&!Array.isArray(ranks))
    ok(Object.entries(ranks).every(([id,n])=>ids.has(+id)&&Number.isInteger(n)&&n>0&&n<=Math.max(d.people.length+1,25)))
   }
  }
  for(const p of d.plans)ok(d.people.every(v=>Number.isInteger(p[v.id])&&p[v.id]>=1&&p[v.id]<=d.k))
  ok(Number.isInteger(d.balance.cap)&&d.balance.cap>=0&&d.balance.cap<=60&&['split','team','even','none'].includes(d.balance.sport))
  ok(balanceOpts.every(([k])=>typeof d.balance[k]==='boolean'))
  if(d.room){
   ok(typeof d.room.grade==='string'&&typeof d.room.prev==='string')
   d.room={grade:d.room.grade,prev:d.room.prev}
  }
  return d
}
function useFile(d,access=null){
 if(teacher())d=teacherWork(d,s.room)
 else d.room=null
 if(s.people.length&&!confirm('현재 작업 대신 저장한 작업을 열까요?'))return false
 roomAccess=access
 s=d;history=[];future=[];syncIds();dirty=false
 if(modal.open)modal.close()
 go(plan()?2:0)
 return true
}
const roomField=(id,label)=>'<label>'+label+'<input type="password" id="'+id+'" maxlength="64" autocomplete="off" placeholder="4~64자" '+(id==='classPin'?'autofocus':'')+'></label>'
async function load(file){
 if(role==='home'||modal.open)return
 const token=session
 try{
  const doc=await readDocument(file)
  if(token!==session)return
  if(teacher()&&doc.version==='class-lock-2'){
   if(doc.kind!=='room'||!doc.teacher)throw Error()
   pendingFile=doc
   dialog('우리 반 파일 열기','<div class="pin-fields">'+roomField('classPin','학급 비밀번호')+'<p class="hint">'+esc(roomName(s.room))+' 파일을 저장할 때 정한 비밀번호를 입력하세요.</p></div>',finish('unlockRoom','잠금 해제'))
   return
  }
  const d=await readWork(doc)
  if(token===session&&useFile(d)&&doc.version==='class-1')toast('이전 형식의 파일입니다. 다시 저장하면 비밀번호로 보호됩니다.')
 }catch{
  if(token===session)toast(teacher()?roomName(s.room)+'의 반 파일(.json)만 열 수 있습니다.':'배정용 열쇠로 열 수 있는 반배정 노트 작업 파일을 선택해 주세요.')
 }
}
async function lockTask(action,fn){
 const button=modal.querySelector('[data-act="'+action+'"]')
 if(!button||button.disabled||!modal.open)return
 const label=button.textContent
 const controls=[...modal.querySelectorAll('input,button,select')]
 const prior=controls.map(el=>el.disabled)
 controls.forEach(el=>el.disabled=true)
 modal.dataset.busy='true'
 button.textContent='처리 중…'
 $('#error').hidden=true
 try{await fn()}
 catch(e){if(modal.open&&button.isConnected)message(e.message||'비밀번호와 파일을 확인하세요.')}
 finally{
  delete modal.dataset.busy
  controls.forEach((el,i)=>el.disabled=prior[i]);button.textContent=label
  if(modal.open&&button.isConnected){const field=$('#classPin');field?.focus();field?.select()}
 }
}
async function unlockRoom(){
 const token=session,doc=pendingFile
 if(!teacher()||!doc)return
 await lockTask('unlockRoom',async()=>{
  const access=await classAccess($('#classPin').value,doc.teacher.salt)
  const d=await readWork(doc,access)
  if(token===session&&doc===pendingFile)useFile(d,access)
 })
}
function demo(n=72){
 remember(true);s=init();s.demo=true;s.balance.score=true;s.k=n===220?9:n/24;s.balance.cap=24
 const family='김이박최정한조강윤오신송임서장유남백배문안강차홍'
 const names=['지우','서준','하은','시윤','민서','도윤','예린','지호','서연','유준','채원','현우','수아','준호','윤서','시우','지유','은우','민아','선우','다은','지한','서현','건우','예은','태윤','유나','준서','하린','민재','가은','우진','지민','수현','나윤','시온','예서','이안','소윤','도현','하윤','지훈','다온','진우','다인','주원','시은','민준']
 s.people=Array.from({length:n},(_,i)=>({id:++serial,name:family[(i*7+Math.floor(i/48))%family.length]+names[i%48],sex:i%2?'남':'여',grade:'5',prev:String(Math.floor(i/24)+1),num:String(i%24+1),score:60+((i*29+7)%41),note:'',fixed:0,past:String((i*7+Math.floor(i/24))%s.k+1),tags:[...(i%24<8?[Object.keys(tags)[i%24]]:[])]}))
 if(n===220){
  let active=0
  s.people.forEach((p,i)=>{
   p.prev=String(Math.floor(i/22)+1);p.past=p.prev;p.num=String(i%22+1)
   if([21,86,153,218].includes(i))p.tags=['out']
   else {p.tags=active%24<8?[Object.keys(tags)[active%24]]:[];active++}
  })
 }
 modal.close();go(0)
}
let collection,revision
const pinField=(id,label)=>'<label>'+label+'<input type="password" id="'+id+'" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="숫자 4~12자리" '+(id==='pin'?'autofocus':'')+'></label>'
function gate(change=false){
 if(role!==(change?'head':'home'))return
 const note=change?'변경하면 새 열쇠 파일을 내려받습니다. 다른 기기에서 새 비밀번호로 입장할 때 이 파일을 등록하세요. 학급 비밀번호는 그대로 유지됩니다.':'등록한 기기에서는 배정용 비밀번호만 입력합니다. 입장하려면 인터넷 연결이 필요합니다.'
 const help=change?'':'<details class="ring-import" '+(savedRing()?'':'open')+'><summary>'+(savedRing()?'새 배정 열쇠 등록':'첫 입장 · 배정 열쇠 등록')+'</summary><label>부장님 전용 열쇠 파일<input id="keyfile" type="file" accept=".json"></label><p>새 기기에서는 최신 열쇠 파일을 한 번 선택하세요. 이 브라우저에 암호화해 보관합니다.</p></details>'
 dialog(change?'배정 비밀번호 변경':'부장 선생님 입장','<div class="pin-fields">'+pinField('pin',change?'현재 배정용 비밀번호':'배정용 비밀번호')+(change?pinField('nextPin','새 배정용 비밀번호')+pinField('repeatPin','새 비밀번호 확인'):'')+help+'<p class="hint">'+note+'</p></div>',finish('checkPin',change?'변경':'입장'))
}
async function checkPin(){
 const el=$('#pin'),value=el.value,next=$('#nextPin')?.value,changing=next!==undefined
 if(role!==(changing?'head':'home'))return
 const submit=$('[data-act="checkPin"]')
 if(submit.disabled)return
 const valid=/^\d{4,12}$/
 if(!valid.test(value))return message('숫자 4~12자리를 입력하세요.')
 if(changing&&(!valid.test(next)||next!==$('#repeatPin').value))return message('같은 새 비밀번호를 두 번 입력하세요.')
 if(changing&&next===value)return message('현재 비밀번호와 다른 번호를 입력하세요.')
 const label=submit.textContent
 const controls=$$('#modal input,#modal button')
 controls.forEach(c=>c.disabled=true)
 submit.textContent=changing?'변경 중…':'확인 중…'
 $('#error').hidden=true
 try{
  const key=await openAssignment(firebase,value,next)
  if(!modal.open||!el.isConnected)return
  if(!key){message('배정용 비밀번호가 맞지 않습니다.');return}
  modal.close()
  if(!changing)switchRole('head',null,key)
  else toast('배정용 비밀번호를 변경했습니다. 내려받은 새 열쇠 파일을 보관하세요.')
 }catch(e){
  if(modal.open&&el.isConnected){if($('.ring-import'))$('.ring-import').open=true;message(e.message)}
 }finally{
  controls.forEach(c=>c.disabled=false)
  submit.textContent=label
  if(modal.open&&el.isConnected){el.focus();el.select()}
 }
}
modal.addEventListener('cancel',e=>{if(modal.dataset.busy||$('[data-act="checkPin"]')?.disabled)e.preventDefault()})
function startRoom(){
 dialog('우리 반 명단 작성','<div class="formgrid"><label>학년<select id="roomGrade">'+Array.from({length:6},(_,i)=>opt(i+1,(i+1)+'학년',5)).join('')+'</select></label><label>현재 반<select id="roomNo">'+Array.from({length:12},(_,i)=>opt(i+1,(i+1)+'반',1)).join('')+'</select></label></div><p class="hint">현재 담임을 맡은 학년과 반을 선택하세요. 명단을 작성한 뒤 학급 비밀번호를 설정하세요. 이어서 수정할 때는 저장한 반 파일과 학급 비밀번호가 필요합니다.</p>',finish('beginRoom','우리 반 입장'))
}
function nextRecord(id){
 const rows=[...s.people].sort(order)
 return rows[rows.findIndex(p=>p.id===id)+1]?.id
}
function roomTools(){
 const rooms=new Set(s.people.filter(p=>p.prev).map(roomName))
 if(teacher())return '<p class="teacher-tip">학생 이름을 눌러 점수·특성·메모를 입력하세요. ‘저장 후 다음’으로 이어서 작성할 수 있습니다.</p>'
 const label=rooms.size?rooms.size+'개 반 · '+s.people.length+'명':'반별 파일'
 return '<div class="room-tools apart"><b>'+label+'</b><div class="row">'+btn('roomSave','반 파일 저장','download','soft')+btn('join','반 파일 합치기','open')+'</div></div>'
}
function chooseRoom(change=false){
 const rooms=[...new Set(s.people.filter(p=>p.grade&&p.prev).map(roomName))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}))
 if(!rooms.length)return toast('학생 정보에 학년과 기존 반을 먼저 입력하세요.')
 const option='<label>저장할 학급<select id="exportRoom" '+(teacher()?'disabled':'')+'>'+rooms.map(v=>opt(v,v+' · '+s.people.filter(p=>roomName(p)===v).length+'명',s.room?roomName(s.room):rooms[0])).join('')+'</select></label>'
 const first=!roomAccess
 const fields=first||change?(change?roomField('priorClassPin','기존 학급 비밀번호'):'')+roomField('classPin',change?'새 학급 비밀번호':'학급 비밀번호 설정')+roomField('classConfirm','비밀번호 확인'):''
 const help=change?'새 파일에는 새 비밀번호가 적용됩니다. 이미 전달한 파일의 비밀번호는 바뀌지 않습니다.':first?'다시 수정할 때 사용할 비밀번호를 정하세요. 8자 이상을 권장합니다. 부장 선생님께는 파일만 전달하세요.':'기존 학급 비밀번호로 저장합니다. 수정한 파일을 부장 선생님께 다시 전달하세요.'
 dialog(change?'학급 비밀번호 변경':'반 파일 저장','<div class="pin-fields">'+option+fields+'<p class="hint">'+help+'</p></div>',finish('downloadRoom',change?'변경하고 저장':'잠금 저장'))
}
async function downloadRoom(){
 const token=session
 await lockTask('downloadRoom',async()=>{
  const name=$('#exportRoom').value
  const file=classFile(s,name)
  let access=roomAccess
  if($('#classPin')){
   const value=$('#classPin').value
   if(value!==$('#classConfirm').value)throw Error('새 비밀번호 두 칸이 일치하지 않습니다.')
   if($('#priorClassPin')){
    const old=$('#priorClassPin').value
    if(old===value)throw Error('기존 비밀번호와 다른 값을 입력하세요.')
    const probe=await classAccess(old,roomAccess.salt)
    if(!await verifyAccess(roomAccess,probe))throw Error('기존 학급 비밀번호를 확인하세요.')
   }
   access=await classAccess(value)
  }
  const doc=await seal(file,assignmentPublicKey,access)
  if(token!==session)return
  download(doc,name.replace(/\s/g,'_')+'_반파일.json')
  modal.close()
  if(teacher()){
   roomAccess=access
   if(file.people.length===s.people.length&&file.rules.length===s.rules.length)dirty=false
   render()
  }
  toast(name+' '+file.people.length+'명과 조건 '+file.rules.length+'건을 암호화해 저장했습니다.')
 })
}
async function gather(files){
 if(!head())return
 const token=session
 try{
  if(!files.length)return
  if(files.length>12)throw Error('한 번에 최대 12개 반까지 선택할 수 있습니다.')
  const list=[]
  for(const file of files){
   if(token!==session)return
   try{
    const doc=await readDocument(file)
    if(doc.version==='class-lock-2'&&doc.kind!=='room')throw Error()
    list.push(await readWork(doc))
   }catch{throw Error(file.name+' 파일을 확인하세요. 반 파일(.json)만 선택하세요.')}
  }
  if(token!==session)return
  const base=s.demo?init():s
  collection=mergeSubmissions(base,list)
  const {state,summary,revised,removed}=collection
  const present=[...new Set(state.people.map(p=>Number(p.prev.replace(/반$/,''))).filter(n=>Number.isInteger(n)&&n>=1&&n<=12))]
  const missing=Array.from({length:Math.max(0,...present)},(_,i)=>i+1).filter(v=>!present.includes(v))
  dialog('반 파일 합치기','<p>'+summary.length+'개 반 수합 후 총 <b>'+state.people.length+'명</b>이 됩니다.</p><div class="room-summary">'+summary.map(t=>'<div class="apart"><b>'+esc(t.room)+'</b><span>'+t.n+'명 · 조건 '+t.rules+'건</span></div>').join('')+'</div>'+(revised.length?'<p class="warnings">'+esc(revised.join(', '))+'의 기존 명단과 반 안의 조건을 수정본으로 교체합니다.'+(removed?' 연결할 수 없는 반 사이 조건 또는 부장님 반 지정 '+removed+'건은 해제됩니다.':'')+'</p>':'')+(missing.length?'<p class="warnings">명단에 없는 반이 있습니다. '+missing.map(v=>v+'반').join(', ')+'</p>':'')+'<p class="hint">학생 특성과 지정 반, 함께·분리 조건을 가져옵니다. 학년 전체 배정 기준은 이 기기의 설정을 따릅니다.</p>'+(s.plans.length||s.demo?'<p class="warnings">합치면 기존 배정표와 예시 명단이 사라집니다. 실행 취소로 되돌릴 수 있습니다.</p>':''),finish('combine',state.people.length+'명으로 합치기'),summary.length>6?'merge-many':'')
 }catch(e){if(token===session)dialog('반 파일을 확인하세요','<p>'+esc(e.message)+'</p>',btn('cancel','닫기')+btn('join','다시 선택','open','primary'))}
}
function quickRules(id){
 const students=[...s.people].sort(order)
 const picker=(k,title,selected)=>'<label>'+title+'<input type="search" placeholder="이름·기존 반 검색" data-find="'+k+'"><select id="'+k+'">'+opt(0,'학생 선택',0)+students.map(p=>opt(p.id,fullname(p),selected)).join('')+'</select></label>'
 dialog('배정 조건 추가','<div class="formgrid">'+picker('who','학생',id)+'<label>추가할 조건<select id="quickKind">'+opt('apart','다른 반으로')+opt('same','같은 반으로')+opt('fixed','지정 반 변경')+opt('tags','학생 특성 수정')+'</select></label></div><div id="otherPicker">'+manual.listField('otherNames','상대 학생 · 쉼표로 여러 명 입력','예) 김봄, 이여름, 2반 7번')+'</div><div id="quickDetails"></div><p class="hint">기존 배정과 이동 고정을 최대한 유지합니다. 적용하기 전에 바뀌는 학생을 먼저 보여 드립니다.</p>',finish('tryRule','변경 미리보기'))
 quickDetails()
}
function quickDetails(){
 const p=person(+$('#who').value),kind=$('#quickKind').value
 $('#otherPicker').hidden=['fixed','tags'].includes(kind)
 $('#otherNames').dataset.list=p?.id||0
 manual.hint($('#otherNames'))
 $('#quickDetails').innerHTML=kind==='fixed'?'<label>지정 반<select id="quickTo">'+choices(p?.fixed)+'</select></label>':kind==='tags'?'<div class="taglist">'+Object.entries(tags).map(([k,t])=>'<label class="row"><input type="checkbox" name="qtag" value="'+k+'" '+(p?.tags.includes(k)?'checked':'')+'>'+t+'</label>').join('')+'</div>':''
}
function tryRule(){
 const change={id:+$('#who').value,kind:$('#quickKind').value,to:Number($('#quickTo')?.value||0),tags:$$('input[name=qtag]:checked').map(el=>el.value)}
 if(!change.id)return message('학생을 선택하세요.')
 if(['same','apart'].includes(change.kind)){
  try{
   const ids=parseList(s.people,$('#otherNames').value,change.id)
   change.links=links(ids,change.kind==='same',change.id)
   change.label=(change.kind==='same'?'함께 배정':'분리')+' · '+ids.map(id=>fullname(person(id))).join(', ')
  }catch(e){return message(e.message)}
 }
 if(change.tags.includes('mid')&&change.tags.includes('high'))return message('생활지도 등급은 하나만 선택하세요.')
 review(change)
}
function review(change){
 if(!head())return
  try{
   revision=revise(s,change)
   const {changes,draft}=revision
   const p=draft.people.find(p=>p.id===change.id)
   const what=change.kind==='tags'?(showTags(p)||'학생 특성 없음'):change.kind==='fixed'?(p.fixed?p.fixed+'반 지정':'지정 해제'):change.label
   dialog('변경 미리보기','<p>'+(change.kind==='batch'?'':'<b>'+esc(fullname(p))+'</b>　')+esc(what)+'</p>'+(changes.length?'<p>'+s.plans.length+'개 배정안에서 총 '+changes.length+'건이 이동합니다.</p><div class="room-summary">'+changes.map(m=>'<div class="apart"><b>'+(m.i+1)+'안 · '+esc(m.name)+'</b><span>'+m.from+'반 → '+m.to+'반</span></div>').join('')+'</div>':'<p class="ok">이동 없이 조건만 반영됩니다.</p>')+'<p class="hint">적용 후 실행 취소로 이전 상태를 복원할 수 있습니다.</p>',finish('applyRevision','조건 적용'))
  }catch(e){dialog('기존 배정을 유지했습니다','<p>'+esc(e.message)+'</p><p>지정 반과 이동 고정, 함께·분리 조건을 확인해 주세요.</p>',btn('cancel','닫기'))}
}
function applyRevision(){
 const {draft,changes}=revision
 remember();s=draft
 const moved=changes.filter(v=>v.i===s.active)
 recent=moved.map(v=>v.id);manualCount=0
 lastChanges=moved.map(v=>v.name+' '+v.from+'반 → '+v.to+'반')
 revision=null;modal.close();tab=2;focusClass=0;render()
 toast('조건 적용 완료 · 현재 배정안에서 '+moved.length+'명 이동')
}

const acts={
 fast:manual.fast,lines:manual.lines,fillNames:manual.fillNames,applyGrid:manual.applyGrid,resolve:manual.resolve,
 backup:()=>backup(),checkPin,pinSettings:()=>gate(true),enterHead:()=>gate(),leave,
 startRoom,beginRoom:()=>switchRole('teacher',{grade:$('#roomGrade').value,prev:$('#roomNo').value}),
 roomSave:()=>chooseRoom(),changeClassPin:()=>chooseRoom(true),unlockRoom,downloadRoom,join:()=>$('#rooms').click(),
 combine:()=>{remember();s=collection.state;collection=null;syncIds();modal.close();go(0);toast(s.people.length+'명으로 명단을 합쳤습니다.')},
 quickRules,tryRule,applyRevision,

 fit:()=>{compact=true;focusClass=0;results();window.scrollTo(0,0)},
 layout:()=>{compact=false;focusClass=0;results();window.scrollTo(0,0)},
 jump:c=>$('.matrix [data-target="'+c+'"]')?.scrollIntoView({block:'start',inline:'nearest'}),
 changes:()=>dialog('방금 이동한 학생','<p>'+lastChanges.map(esc).join('<br>')+'</p>',btn('reverseMove','되돌리기','undo')+btn('cancel','확인','','primary')),
 reverseMove:()=>{modal.close();undo(true)},
 headerRow:i=>{const sh=imports[which];Object.assign(sh,infer(sh.data,i));mapUI()},
 leader:chooseLeader,applyLead,toggleTags:()=>{showTagsOnCards=!showTagsOnCards;results()},
 expand:()=>{expanded=!expanded;results();window.scrollTo(0,0)},
 addTo,include:c=>{const id=+$('#incoming').value;if(!id)return message('학생을 선택하세요.');modal.close();place(id,c)},
 toHead:id=>{modal.close();place(id,s.head)},
 unlock:id=>{remember();delete s.locks[s.active][id];modal.close();render();toast('이동 고정을 해제했습니다.')},

 order:()=>{sortByClass=!sortByClass;render()},report:()=>{if(compact&&!focusClass)return statistics();showReport=!showReport;results()},
 tab:go,load:()=>$('#load').click(),save,excel:()=>$('#excel').click(),add:()=>studentForm(),edit:studentForm,
 paste:()=>dialog('표 붙여넣기','<p>엑셀에서 명단을 복사해 붙여넣으세요. 이름만 한 줄에 한 명씩 입력해도 됩니다.</p><textarea id="pasted" autofocus rows="9" placeholder="이름&#9;성별&#9;기존 반&#10;김지우&#9;여&#9;1"></textarea>',finish('pasted','열 확인')),
 pasted:()=>{const t=$('#pasted').value;if(!t.trim())return message('명단을 붙여넣어 주세요.');readFiles([new File([t],'붙여넣기.tsv')])},
 template:()=>workbook(true),demo:()=>dialog('예시 명단으로 체험하기','<p>가상 학생으로 반배정을 체험해 보세요. 220명 예시에는 전출 예정 4명이 포함됩니다.</p><div class="row">'+btn('example:220','220명 · 9개 반','users','primary big')+btn('example:72','72명 · 3개 반','users','big')+btn('example:288','288명 · 12개 반','class','big')+'</div>'),
 example:demo,less:()=>changeK(s.k-1),more:()=>changeK(s.k+1),run,
 conditions:()=>{modal.close();go(1)},rule:manual.addRule,unrule:i=>{remember(true);s.rules.splice(i,1);render()},
 fix:()=>massEdit(true),batchTraits,setTraits:()=>massEdit(false),
 unfix:id=>{remember(true);person(id).fixed=0;person(id).lead=false;render()},
 undo:()=>undo(true),redo:()=>undo(false),submit:id=>submit(id,false),nextStudent:id=>submit(id,false,nextRecord(id)),again:()=>submit(0,true),
 delete:id=>{if(!confirm(person(id).name+' 학생과 연결된 조건을 삭제할까요?'))return;remember(true);s.people=s.people.filter(p=>p.id!==id);s.rules=s.rules.filter(r=>r.a!==id&&r.b!==id);modal.close();render()},
 reset:()=>{if(confirm('새 작업을 시작할까요? 저장하지 않은 작업과 실행 취소 기록이 지워집니다.')){s=init();history=[];future=[];dirty=false;go(0)}},
 cancel:()=>modal.close(),sheet:i=>{which=i;mapUI()},
 allSheets:()=>{for(const sh of imports)sh.use=!sh.hidden;mapUI()},
 import:applyImport,move:moveDialog,transfer:id=>{const c=+$('#to').value;if(!c)return message('반을 선택하세요.');if(c===plan()[id])return message('다른 반을 선택하세요.')
  const how=$('#partner').value
  modal.close()
  if(how==='auto')moveWithRebalance(id,c)
  else place(id,c,how?Number(how):null)
 },
 focus:c=>{focusClass=focusClass===c?0:c;results();window.scrollTo(0,0)},
 plan:i=>{recent=[];lastChanges=[];s.active=i;focusClass=0;results()},
 print:printPlan,export:()=>dialog('엑셀로 저장','<p>현재 '+(s.active+1)+'안의 전체 배정표, 반별 현황, 각 반 명단을 시트로 나눠 저장합니다.</p><label class="row"><input type="checkbox" id="includeDetails"> 점수·학생 특성·메모와 상세 통계 포함하기</label>',finish('xlsx','엑셀 저장')),
 xlsx:()=>workbook(false)
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-act]')
 if(!el||el.disabled)return
 const [act,val]=el.dataset.act.split(':')
 if(!canUse(act))return
 try{await acts[act]?.(Number(val)||0,act==='resolve'?el:undefined)}catch(error){console.error(error);message('처리하지 못했습니다. 입력값을 확인하고 다시 시도하세요.')}
})
document.addEventListener('input',e=>{
 if(e.target.dataset.find){
  const target=$('#'+e.target.dataset.find),term=e.target.value.trim()
  for(const o of target.options)o.hidden=!!term&&!o.text.includes(term)
  target.value=[...target.options].find(o=>!o.hidden)?.value||'0'
  if(target.id==='who')quickDetails()
 }
 if(e.target.id==='findLead')for(const label of $$('.picklist label'))label.hidden=!label.textContent.includes(e.target.value.trim())
 if(e.target.id==='query'){query=e.target.value.trim();roster()}
})
document.addEventListener('change',e=>{
 const t=e.target,id=t.id
 if(role==='home'){if(t.type==='file'&&t.id!=='keyfile')t.value='';return}
 if(!head()&&(t.dataset.balance||['classes','head','sport','cap','boardOrder','to','who','quickKind'].includes(id)))return
 if(id==='rooms'){const files=[...t.files];t.value='';gather(files)}
 else if(id==='who'||id==='quickKind')quickDetails()
 else if(id==='excel'){readFiles([...t.files]);t.value=''}
 else if(id==='load'){if(t.files[0])load(t.files[0]);t.value=''}
 else if(id==='filter'){filter=t.value;roster()}
 else if(id==='boardOrder'){boardOrder=t.value;results()}
 else if(id==='to'){
  const c=+t.value
  const list=boardList(s.people.filter(p=>plan()[p.id]===c)).filter(({p})=>!p.fixed)
  $('#partner').innerHTML=opt('','이 학생만 추가','')+opt('auto','다른 학생 자동 조정')+
   list.map(({p,no})=>opt(p.id,'교체 · '+no+'번 '+p.name)).join('')
 }
 else if(id==='classes')changeK(+t.value)
 else if(id==='head'){
  const next=+t.value
  remember(true);s.head=next
  for(const p of s.people)if(p.lead){p.fixed=next;p.lead=!!next}
  render()
 }
 else if(id==='sport'||id==='cap'){remember(true);s.balance[id]=id==='sport'?t.value:+t.value;render()}
 else if(t.dataset.balance){remember(true);s.balance[t.dataset.balance]=t.checked;render()}
 else if(t.dataset.use!==undefined){which=+t.dataset.use;imports[which].use=t.checked;mapUI()}
 else if(imports.length){
  const sh=imports[which]
  if(id==='header'){
   const v=Math.max(0,Math.min(sh.data.length,Math.trunc(+t.value)))
   Object.assign(sh,infer(sh.data,v));mapUI()
  }else if(['first','last'].includes(id)){sh[id]=Math.floor(+t.value);preview()}
  else if(id==='fallback'){sh.fallback=t.value.trim();preview()}
  else if(t.dataset.column){
   const k=t.dataset.column
   if(t.value==='')delete sh.map[k]
   else sh.map[k]=+t.value
   preview()
  }
 }
})
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.keyCode===229)return
 if(e.key==='Enter'&&manual.enter(e)){e.preventDefault();return}
 if(e.key==='Enter'&&e.target.id==='assigned'){e.preventDefault();massEdit(true);return}
 if(modal.open){
  if(e.key==='Enter'&&e.target.type==='password'&&$('#classPin')){
   e.preventDefault()
   const fields=$$('#modal input[type=password]')
   const next=fields[fields.indexOf(e.target)+1]
   if(next)next.focus()
   else if($('#classConfirm'))downloadRoom()
   else unlockRoom()
   return
  }
  if(e.key==='Enter'&&$('#pin')){
   e.preventDefault()
   const fields=$$('#modal input[type=password]'),next=fields[fields.indexOf(e.target)+1]
   if(e.target.type==='password'&&next)next.focus()
   else checkPin()
   return
  }
  if(e.key==='Enter'&&e.target.matches('input,select')&&$('#f-name')){
   const advance=!e.ctrlKey&&!e.metaKey&&$('[data-act="again"],[data-act^="nextStudent:"]')
   const button=advance||$('[data-act^="submit:"]')
   button.click();e.preventDefault()
  }
  return
 }
 if(role==='home'||e.target.matches('input,select,textarea'))return
 if(e.ctrlKey||e.metaKey){
  const k=e.key.toLowerCase()
  if(k==='s'&&s.people.length){e.preventDefault();save()}
  if(k==='z'||k==='y'){e.preventDefault();undo(k==='z'&&!e.shiftKey)}
 }
})
window.addEventListener('pagehide',e=>{if(e.persisted&&role!=='home')switchRole('home')})
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
render()
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{})
