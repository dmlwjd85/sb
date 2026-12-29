import {askNumbers,recordNumberChoice} from './number-request.js'
import {numberingDialog} from './name-numbering.js'
import {nameBadge,shortFlags} from './card-labels.js'
import {editTags,inputTraits,visibleTags,inputField} from './traits.js'
import {balanceChecks,balanceItems,defaultBalance,sportModes} from './balance-options.js'
import {showComparison} from './plan-comparison.js'
import {additionalPlan,addPlan,alignPlanSets,changeCount,checkPlans,emptyPlans,groupFor,missingStudents,planLabel,planNumber,removePlan,savedCounts} from './plan-sets.js'
import {planDialog} from './plan-dialog.js'
import {criteria,axes,captions,validMarks,markedForHead} from './criteria.js'
import {markFields,readMarkFields,markGrid,settingsForm,traitForm} from './criteria-ui.js'
import {headChanges,tagRoom,reconcileGrade,roomDelta,projectRoom,alignDraft} from './shared-room.js'
import {syncNotice} from './sync-notice.js'
import {draftRoster} from './draft-roster.js'
import {showGuide,guideButton,practiceLinks} from './tutorial.js'
import {rankEditor,settleRanks,applyRank} from './ranking.js'
import {excelFile,excelMime,excelName} from './excel-file.js'
import {dashboard,printReport,ratioBar,inspectResult} from './reports.js'
import {practiceSession,tourSession,capacity} from './practice.js'
import {manualUI} from './manual.js'
import {receivedPeers,removeRule,validRef,confirmOtherClass,chooseReference,resolveApart,parseList,links,importClassRows,fifthRoom} from './entry.js'
import {roomEditor,updateRoom,teacherWork,roomName,classFile,mergeSubmissions,revise,reassign} from './workflow.js'
import {enableBoard} from './board.js'
import {fixedRoom,requiresHead,duplicateNames,normName,fields,axisHeading,tags,headCount,editPlacement,boardRows,departuresLast,originalOrder as order,scoreOf,stats,allocate,rebalance,tables,parseRows,infer,keyOf} from './engine.js'
import {icon} from './icons.js'

const practice=document.documentElement.hasAttribute('data-practice')
const {classCloud,schoolYear,sharedSchool,classAccess,seal,unseal,openAssignment,assignmentPublicKey:originalKey,firebase:baseFirebase,campusCode,createCampus,schoolConfig,headBySearch,headStorage}=practice?{}:await import('./services.js')
const directory=practice?null:await import('./directory.js')
const schoolHash=location.hash
let firebase=baseFirebase,schoolError=''
if(!practice){
 // Re-enter with a fresh module graph on school changes, even across browser history.
 window.addEventListener('hashchange',()=>location.reload())
 if(schoolHash.startsWith('#campus=')){
  document.querySelector('#opening').textContent='학교 공통 주소를 확인하고 있습니다.'
  try{firebase=await schoolConfig(baseFirebase,campusCode(schoolHash),true)}
  catch(e){schoolError=e.message}
 }else if(sharedSchool(schoolHash)){
  try{firebase=await schoolConfig(baseFirebase,sharedSchool(schoolHash),false)}
  catch(e){schoolError=e.message}
 }else if(schoolHash&&!schoolHash.startsWith('#class=')){
  schoolError='학교에서 받은 공통 주소 전체를 다시 확인해 주세요.'
 }
}
let assignmentPublicKey=firebase?.publicKey||originalKey
let schoolLabel='',onboarding=null
function identify(profile){
 firebase.profile=profile
 schoolLabel=(firebase.displayName||profile.name)+(firebase.tenant?' · '+firebase.tenant.slice(0,5).toUpperCase():'')
 const brand=document.querySelector('.brand')
 if(!brand.querySelector('small')){
  const line=document.createElement('span')
  line.append(brand.lastChild,document.createElement('small'))
  brand.append(line)
 }
 const label=brand.querySelector('small')
 label.textContent=label.title=schoolLabel
}
if(firebase?.profile?.name)identify(firebase.profile)
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)]
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const btn=(action,label,ic='',cls='',attr='')=>'<button type="button" class="'+cls+'" data-act="'+action+'" '+attr+'>'+icon(ic)+label+'</button>'
const square=(act,label,ic,attr='')=>btn(act,'',ic,'square','title="'+label+'" aria-label="'+label+'" '+attr)
const opt=(v,t,sel)=>'<option value="'+esc(v)+'" '+(String(v)===String(sel)?'selected':'')+'>'+esc(t)+'</option>'
const pill=(str,cls='')=>'<span class="pill '+cls+'">'+str+'</span>'
const choices=(sel,zero='지정 안 함')=>opt(0,zero,sel)+Array.from({length:s.k},(_,i)=>opt(i+1,(i+1)+'반',sel)).join('')
const titles=['학생 명단','배정 조건','반 배정표']
const init=()=>({people:[],k:9,head:0,locks:[],balance:{...defaultBalance},rules:[],plans:[],active:0,demo:false})
const practiceRole=practice?new URLSearchParams(location.search).get('role'):null
const fullTour=practiceRole==='tour'
const apartExample=practiceRole==='teacher'&&new URLSearchParams(location.search).get('example')==='apart'
let lab=fullTour?tourSession(init):practice?practiceSession(init,220,practiceRole==='stats',apartExample,practiceRole==='levels'):null
let byRank=false,showTagsOnCards=true,lastChanges=[],sortByClass=true, s=init(),tab=0,query='',filter='',history=[],future=[],dirty=false,serial=0,focusClass=0
let imports=[],which=0,worker,job=0
const modal=$('#modal'), view=$('#view')
const presentation=practice?await import('./presenter.js'):null
const person=id=>s.people.find(p=>p.id===id)
const fullname=p=>[p.grade?p.grade.replace(/학년$/,'')+'학년':'',p.prev?p.prev.replace(/반$/,'')+'반':'',p.num?p.num.replace(/번$/,'')+'번':'',p.name].filter(Boolean).join(' ')
const manualFields=['name','sex','grade','prev','num','score','past','note']
const counted=()=>s.people.filter(p=>headCount(p,s.balance))
const shownTraits=p=>visibleTags(s.criteria,p.tags)
const showTags=p=>[...shownTraits(p).map(k=>tags[k]),...captions(s.criteria,p)].join(' · ')
const rosterLabel=p=>fullname(p)+' · '+p.id
const plan=()=>s.plans[s.active]
const avg=x=>x===null?'—':x.toFixed(1)
const nextButton=()=>teacher()?(practice?btn('roomSave','제출 연습','save','primary big'):
 btn('draft','중간 저장','save','primary big')+btn('roomSave','제출 (선택)','next','big')):btn('run',plan()?'다른 안 만들기':'자동 반배정',practice?'play':'lock','primary big')
function toast(text){
 const node=$('#msg');node.textContent=text;node.hidden=false
 clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.hidden=true,3800)
}
function message(t){const box=$('#error');if(box&&modal.open){box.textContent=t;box.hidden=false;box.scrollIntoView({block:'nearest'})}else toast(t)}
function dialog(title,body,foot='',cls=''){
 modal.className=cls
 modal.innerHTML='<div class="dhead"><h2>'+(practice?'<em class="lab-mark">연습</em>':'')+esc(title)+'</h2>'+guideButton(cls)+square('cancel','닫기','x')+'</div><div class="dbody">'+body+'<div id="error" role="alert" hidden></div></div>'+(foot?'<div class="dfoot">'+foot+'</div>':'')
 if(!practice&&teacher()&&modal.matches('.record,.grid-dialog,.ranking')){
  $('.dhead').insertAdjacentHTML('beforeend',btn('draft','중간 저장','','soft'))
  if(modal.matches('.grid-dialog')&&axes(s.criteria).length)$('.dfoot [data-act=applyGrid]')?.insertAdjacentHTML('beforebegin',btn('gridMarks','적용 후 분류','next','soft'))
  $('.dhead [data-act=draft]').insertAdjacentHTML('beforebegin',btn('otherDevice',schoolConnected()?'담임 비밀번호':'학교 연결','','text')+btn('leave',sharedPc()?'나가기':'저장 후 나가기','','text'))
  drafts.update()
  if(modal.matches('.grid-dialog,.record'))$('.dhead [data-act=draft]').insertAdjacentHTML('beforebegin',btn('rosterExcel','엑셀 받기','download','text')+btn('interim','인쇄','print','text'))
 }
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
modal.addEventListener('close',()=>{if(modal.open)return;modal.savedTraits=null;modal.refreshNumberChoice=null;onboarding=null;editingRoom=null;collection=null;pendingFile=null;revision=null;imports=[];worker?.terminate();worker=null;modal.innerHTML=''})
const finish=(action,label)=>btn('cancel','취소')+btn(action,label,'','primary')
const planOnly=new WeakSet()
function remember(invalidate=false,share=true){
 if(teacher())drafts?.schedule()
 else{
  if(share)trackHeadEdits(s)
  checkpointHead()
 }
 recent=[];lastChanges=[];history.push(structuredClone(s))
 if(!share)planOnly.add(history.at(-1))
 if(history.length>30)history.shift()
 future=[];dirty=true
 if(invalidate){emptyPlans(s);focusClass=0}
}
function syncIds(){serial=Math.max(serial,...s.people.map(p=>p.id),0)}
function historyBtn(){
 return square('undo','실행 취소','undo',history.length?'':'disabled')+square('redo','다시 실행','redo',future.length?'':'disabled')
}
function undo(isBack){
 const from=isBack?history:future,to=isBack?future:history
 if(!from.length)return
 if(planOnly.delete(from.at(-1)))planOnly.add(s)
 else if(head())trackHeadEdits(s)
 recent=[];lastChanges=[];to.push(s);s=from.pop();dirty=true;if(teacher())drafts?.schedule();else checkpointHead();focusClass=0
 if(!s.plans.length&&tab===2)tab=0
 render()
}
// Role is intentionally independent of saved files, plan history and the URL.
// The head session lives only in this page and ends when returning to the portal.
let editingRoom=null
let role='home',session=0,assignmentKey=null,pendingFile=null
const teacher=()=>role==='teacher'
const head=()=>role==='head'
const destination=p=>fixedRoom(s,p)
const mandatory=p=>markedForHead(s.criteria,p)
let incomingApart=[],incomingTogether=[],gradeNamesakes=[]
const gradeDuplicate=p=>teacher()&&gradeNamesakes.some(n=>n.id===p.id&&n.name===p.name)
const received=(p,same=false)=>teacher()?receivedPeers(same?incomingTogether:incomingApart,p):[]
const manual=manualUI({practice,received,gradeDuplicate,$, $$, btn, esc, dialog, finish, opt, getState:()=>editingRoom||s, person, toast, message, isTeacher:teacher,
 commit(rows,rules){
  if(head()&&editingRoom){
   const next=updateRoom(s,editingRoom.room,rows,rules)
   remember();s=next;syncIds();editingRoom=null
   modal.close();go(0)
   return
  }
  remember(true)
  if(teacher()){s.people=rows;s.rules=rules;syncIds()}
  else for(const p of rows)s.people.push({...p,id:++serial})
  modal.close();go(0)
 },
 saveRules(rules,change){
  if(plan())return review(change)
  const count=rules.length-s.rules.length+change.refs.length
  remember(true);s.rules=rules
  if(change.refs.length){
   const p=person(change.id)
   const prop=change.kind==='same'?'togetherRefs':'apartRefs'
   p[prop]=[...(p[prop]||[]),...change.refs]
  }
  render()
  toast(count+'건의 조건을 추가했습니다.')
 }
})
const tour=fullTour?(await import('./tour.js')).createTour({
 lab,btn,esc,manual,modal,presenter:presentation.createPresenter(modal),getState:()=>s,isTeacher:teacher,getTab:()=>tab,
 actions:{start:fastInput,apply:manual.applyGrid,review:submitPractice,submit:receivePractice,collect:collectPractice,roster:()=>go(1),assign:run,report:statistics}
}):null
const accounts=practice?null:await import('./device.js')
const {draftSync,isSynced}=practice?{}:await import('./draft-sync.js')
let unsavedAt=0,cleaning=false
const sharedPc=()=>{
 try{return !practice&&sessionStorage.getItem('sbClassSharedPc')==='1'}
 catch{return false}
}
async function saveDraft(){
 const stamp=unsavedAt
 const saved=await drafts.save(true)
 if(saved&&stamp===unsavedAt)unsavedAt=0
 return saved
}
const drafts=practice?null:(await import('./drafts.js')).teacherDrafts({modal,manual,autosave:()=>!sharedPc(),onEdit:()=>{unsavedAt=Math.max(Date.now(),unsavedAt+1)},batch:()=>!!firebase.tenant,onSave:d=>teacherSync.push(d),onSettled:teacherSaved,school:()=>registration,getState:()=>s,getTab:()=>tab,record:studentForm,ranking:ranks,go})
const conditionCount=state=>state.rules.length+state.people.reduce((n,p)=>n+(p.apartRefs?.length||0)+(p.togetherRefs?.length||0),0)
const originText=p=>fmtClass(p.prev)
const teacherTitles=['우리 반 명단','우리 반 조건']
const teacherActions=new Set(('numberRequests rosterExcel leave tab load draft otherDevice forgetRoom forgetConfirm sendRoom backupRoom roomSave ranks downloadRoom unlockRoom excel add edit paste pasted template order rule unrule fix unfix undo redo submit nextStudent again delete cancel resolve fast namesOnly startGuide openMissing batchTraits setTraits lines fillNames applyGrid headerRow sheet allSheets import').split(' '))
const schoolActions=new Set(['lookup','searchSchools','chooseSchool','pickSearchRoom','searchHead','unlockSearch','continueGuide','newSchool','requestSchool','requestStatus','submitApplication','checkApplication','registerSchool','joinSchool','goSchool','staffAddress','anotherSchool','retrySchool'])
const homeActions=new Set(['firstGuide','forgetCleared','startRoom','newRoom','openCloudRoom','enterHead','checkPin','cancel'])
const exerciseActions=new Set(('practiceTeacher practiceHead practiceAgain practiceReceive practiceFit practiceSize').split(' '))
const practiceDenied=new Set(('rosterExcel quickExcel backupWork join combine backupRoom downloadRoom unlockRoom excel load paste pasted import template save sharedAddress copySchool resetClass issueTemporary refresh renew renewAccess acceptRooms enterHead checkPin pinSettings startRoom newRoom storedRoom openCloudRoom changeClassPin rotateClass sendRoom reset export xlsx saveForm customTemplate nextRoster fillTemplate fillBatch saveTemplate loadTemplate refreshTemplates deleteTemplate statsExcel demo example cleanup purgeNext purgeConfirm purgeGrade forgetHead forgetCleared').split(' '))
function canUse(act){
 if(schoolError)return ['anotherSchool','retrySchool'].includes(act)
 if(act==='exportInfo')return practice&&head()
 if(['createPlan','askDeletePlan','deletePlan','otherPlan','plan'].includes(act))return head()
 if(act==='comparePlans')return head()&&savedCounts(s).length>0
 if(act==='schoolForms')return head()&&!!plan()
 if(['customTemplate','nextRoster','fillTemplate','fillBatch','saveTemplate','loadTemplate','refreshTemplates','deleteTemplate'].includes(act))return !practice&&head()&&!!headAuth&&!!plan()
 if(['headSync','keepHead','takeHead','cleanup','purgeNext','purgeConfirm','purgeGrade','forgetHead'].includes(act))return !practice&&head()
 if(act==='saveProfile')return !practice&&(head()||!!onboarding)
 if(['configureCriteria','configureTraits','saveCriteria','numbering','saveNumbering'].includes(act))return head()
 if(['enterMarks','applyMarks','gridMarks'].includes(act))return head()||teacher()
 if(act==='schoolSettings')return !practice&&head()
 if(schoolActions.has(act))return !practice&&role==='home'
 if(act==='copySchool'&&role==='home')return !practice
 if(act==='quickExcel')return !practice&&head()&&!!plan()
 if(act==='backupWork')return !practice&&head()
 if(act==='interim'||act==='rosterExcel')return !practice&&(teacher()||head())
 if(['draft','otherDevice','forgetRoom','forgetConfirm'].includes(act))return !practice&&teacher()
 if(act.startsWith('tour'))return !!tour
 if(exerciseActions.has(act))return practice
 if(practice&&practiceDenied.has(act))return false
 if(role==='home')return homeActions.has(act)
 if(teacher())return teacherActions.has(act)
 return !homeActions.has(act)||act==='checkPin'||act==='cancel'
}
function switchRole(next,room=null,key=null,device=null){
 $('#roomNotice')?.remove()
 unsavedAt=0
 drafts?.attach(device)
 session++
 if(modal.open)modal.close()
 worker?.terminate();worker=null;imports=[];which=0;job++
 editingRoom=null;collection=revision=null
 clearSync()
 headAuth=next==='head'?key:null
 teacherSync=next==='teacher'&&!practice?draftSync(cloud,device,room,key):null
 incomingApart=practice&&next==='teacher'?lab.incoming||[]:teacherSync?.auth?.incoming||[]
 incomingTogether=teacherSync?.auth?.incomingTogether||[]
 gradeNamesakes=teacherSync?.auth?.namesakes||[]
 assignmentKey=headAuth?.privateKey||null;pendingFile=null
 role=next
 s=practice?(teacher()?lab.teacher():lab.head()):init()
 if(teacher()&&!practice)s.room=room
 history=[];future=[];serial=0;dirty=false
 byRank=false;showTagsOnCards=true;sortByClass=true;
 originFocus='';compact=true;expanded=false;boardOrder='number'
 $('#msg').hidden=true;$('#msg').textContent='';$('#printed').replaceChildren()
 for(const input of $$('input[type=file]'))input.value=''
 if(practice)syncIds()
 go(0)
 if(head()&&!practice)resumeGrade()
}
async function leave(){
 if(practice)return leavePractice()
 if(teacher()){
  if(sharedPc()){
   const device=drafts.storage
   if((unsavedAt||drafts.problem||!device.value.connected||device.value.draft&&!isSynced(device.value))&&!confirm('학교에 저장되지 않은 내용이 있습니다. 공용 PC 모드에서는 나가면 이 기기의 내용이 지워져 사라집니다. 그래도 나갈까요?'))return
   return forgetTeacher()
  }
  if((drafts.busy||drafts.editor())&&!await drafts.save(true)&&drafts.busy)return
  if(drafts.problem&&!confirm('학교 저장이 완료되지 않았습니다. 이 기기에 저장한 채로 나갈까요?'))return
  return switchRole('home')
 }
 await finishHeadWrites()
 if(headSavePending()&&!confirm('학교에 저장하지 못한 작업이 있습니다. 다른 기기로 옮기기 전 다시 저장하세요. 그래도 나갈까요?'))return
 if(sharedPc())return clearHeadDevice()
 switchRole('home')
}
function demoLinks(){
 const link=(key,ic,title)=>'<a class="'+key+'-link" href="./practice.html?role='+key+(practice?'':'&amp;new=1')+'"'+(practice?'':' target="_blank" rel="noopener noreferrer"')+'>'+icon(ic)+'<strong>'+title+'</strong>'+icon('next')+'</a>'
 return '<div class="demo-links">'+link('tour','play','전 과정 시연')+link('stats','chart','배정 통계 시연')+'</div>'
}
const staffURL=(code,isCampus)=>location.origin+location.pathname+(isCampus?'#campus=':'#school=')+code
function continueGuide(){
 const title=registration?'다른 기기에서 이어가기':'기존 학교 작업 이어가기'
 const intro=registration?'이 학교의 공통 주소를 새 기기에서도 열어 주세요.':'이미 작업한 학교는 다시 등록하지 마세요. 학교 검색을 연결한 뒤에는 이름으로 찾을 수 있습니다. 쓰던 학교 공통 주소도 계속 사용할 수 있습니다.'
 dialog(title,'<p>'+intro+'</p><section class="continue-steps">'+
  '<h3>1. 원래 작업하던 브라우저에서 한 번만</h3>'+
  '<p><b>부장</b> 기존 배정 비밀번호로 들어가세요. 학교명을 물으면 입력하고 작업하던 학년도와 학년을 여세요. 여러 학년을 작업했다면 학년마다 한 번씩 열어 주세요.</p>'+
  '<p><b>담임</b> 학년도·학년·반을 고르고 <strong>우리 반 열기</strong>를 누르세요. 처음이면 담임 비밀번호를 정하세요. ‘기기 저장’만 보이면 <strong>학교 연결</strong>에서 학교 공통 주소를 입력하세요.</p>'+
  '<h3>2. 학교 저장 ✓ 확인 후 새 기기에서</h3>'+
  '<p>부장 화면에서 복사한 <strong>학교 공통 주소</strong>를 여세요. 담임은 같은 반을 선택해 담임 비밀번호를 입력하고, 부장은 배정 비밀번호로 들어가 같은 학년의 <strong>반 배정표</strong>를 열면 됩니다.</p></section>'+
  '<p class="hint">담임 비밀번호가 없거나 기억나지 않으면 부장에게 초기화를 요청하세요. 원래 기기에만 남은 자료는 그 기기에서 먼저 저장해야 합니다.</p>',
  btn('startRoom','담임으로 계속','edit','soft')+btn('enterHead','부장으로 계속','lock','primary'),'continue-help')
}
const inviteField=()=>'<label>학교 개설 코드<input id="invitation" autocomplete="off" maxlength="48" placeholder="마스터에게 받은 1회용 코드"></label>'
const gateField=label=>'<label>'+label+'<input id="entrance" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="숫자 6~12자리"></label>'
let foundSchools=[],selectedCard
function lookup(){
 dialog('우리 학교 검색','<div class="pin-fields"><label>학교명<input id="schoolQuery" maxlength="40" autocomplete="off" placeholder="학교 이름 두 글자 이상"></label><div id="results" role="status"><p class="hint">학교가 나오지 않으면 부장 선생님께 검색 연결을 요청하세요.</p></div></div>',finish('searchSchools','검색'),'campus-form')
 $('#schoolQuery').focus()
}
async function searchSchools(){
 await lockTask('searchSchools',async()=>{
  $('#results').replaceChildren()
  foundSchools=await directory.findSchools(baseFirebase,$('#schoolQuery').value)
  $('#results').innerHTML=foundSchools.map((card,i)=>btn('chooseSchool:'+i,'<span><b>'+esc(card.displayName)+'</b><small>'+esc(card.binding?'기존 작업 학교':card.groups.map(groupTitle).join(' · '))+' / '+esc((card.tenant||card.cert.id).slice(0,5).toUpperCase())+'</small></span>'+icon('next'),'','school-option')).join('')||'<p class="hint">일치하는 학교가 없습니다. 학교 이름을 확인하거나 부장 선생님께 검색 연결을 요청하세요.</p>'+btn('requestSchool','학교 개설 신청','plus','soft')
 })
}
function chooseSchool(i){
 selectedCard=foundSchools[i]
 const card=selectedCard,groups=card.groups
 if(card.binding){
  return dialog(card.displayName,'<div class="pin-fields"><p>기존 명단과 비밀번호를 그대로 사용합니다.</p><p class="hint">부장 선생님이 기존 배정 비밀번호로 한 번 입장하면 학년과 반을 학교 검색에서 바로 선택할 수 있습니다. 그전에도 담임은 연결된 기기나 학교 공통 주소로 입장할 수 있습니다.</p></div>',
   btn('lookup','다시 검색')+btn('joinSchool','학교 공통 주소','open','soft')+btn('startRoom:1','연결된 반 열기','edit','soft')+btn('enterHead','부장 입장','lock','primary'),'campus-form')
 }
 dialog(card.displayName,'<div class="pin-fields"><div class="campus-select"><label>학년도 · 학년<select id="schoolGroup">'+groups.map(g=>opt(g,groupTitle(g),groups[0])).join('')+'</select></label><label>현재 반<select id="schoolRoom">'+roomOptions(1)+'</select></label></div><p class="hint">'+(card.gate?'처음 등록하는 반만 학교 공통 비밀번호를 확인합니다.':'새 반 등록은 부장 선생님께 문의하세요.')+' 등록한 반은 담임 비밀번호로 바로 입장합니다.</p></div>',btn('lookup','다시 검색')+btn('searchHead','부장 입장','lock','soft')+btn('pickSearchRoom','담임 입장','edit','primary'),'campus-form')
}
async function pickSearchRoom(){
 await lockTask('pickSearchRoom',async()=>{
  const [year,grade]=$('#schoolGroup').value.split('-')
  const room={year,grade,prev:$('#schoolRoom').value}
  const record=await directory.findAccess(baseFirebase,selectedCard,[year,grade,room.prev].join('-'))
  if(!record?.door&&!selectedCard.gate)throw Error('검색에 연결된 반이 없습니다. 기존 학교 공통 주소로 입장하거나 부장 선생님께 새 반의 첫 입장 번호 설정을 요청하세요.')
  searchForm(room,record?.door?'teacher':'first')
 })
}
function searchForm(room,kind){
 const first=kind==='first',isHead=kind==='head'
 const label=isHead?'부장 입장':room.year+'학년도 '+roomName(room)
 const inputs=first?'<p class="hint">처음 한 번만 부장 선생님께 받은 학교 공통 번호를 입력하세요. 다음 화면에서 우리 반 비밀번호를 정합니다.</p>'+gateField('학교 첫 입장 비밀번호'):isHead?pinField('searchPin','부장 배정용 비밀번호'):roomField('searchPin','담임 비밀번호')
 dialog(selectedCard.displayName+' · '+label,'<div class="pin-fields">'+inputs+'</div>',btn('chooseSchool:'+foundSchools.indexOf(selectedCard),'뒤로')+btn('unlockSearch',first?'첫 입장 확인':'입장하기','','primary'),'campus-form')
 modal.querySelector('[data-act=unlockSearch]').lookup={room,kind}
 $('#modal input').focus()
}
async function unlockSearch(){
 await lockTask('unlockSearch',async()=>{
  const {room,kind}=modal.querySelector('[data-act=unlockSearch]').lookup
  const card=selectedCard,pin=$('#modal input').value
  let key,code,credential
  if(kind==='head'){
   key=await headBySearch(baseFirebase,card,pin)
   code=key.school.code
  }else if(kind==='first')code=await directory.openGate(baseFirebase,card,pin)
  else{
   const auth=classCloud({...baseFirebase,uid:card.uid,tenant:card.tenant})
   const result=await auth.searchPassword(card,room,pin)
   code=result.code
   credential=result.credential
  }
  const next=await schoolConfig(baseFirebase,code,!!card.tenant)
  if(next.uid!==card.uid||await directory.schoolId(next)!==card.cert.id||next.profile?.name!==card.cert.name||(next.profile.gate||'')!==card.gate||room&&!next.profile.groups.includes(room.year+'-'+room.grade))throw Error('학교 설정이 바뀌었습니다. 학교를 다시 검색하세요.')
  const service=classCloud(next)
  let auth
  if(credential)auth=await service.teacher(room,credential,undefined,code)
  if(kind==='first'){
   if(await service.registered(room,code))throw Error('등록된 반입니다. 부장 선생님께 학교 설정을 한 번 더 저장해 달라고 요청하세요.')
   await service.admit(room,code,pin)
  }
  const nextWatch=next.tenant?(await import('./watch.js')).schoolWatch(next):null
  watcher?.clear()
  firebase=next
  assignmentPublicKey=next.publicKey||originalKey
  cloud=service
  watcher=nextWatch
  next.displayName=card.displayName
  identify(next.profile)
  registration=code
  scope=room?{year:room.year,grade:room.grade}:defaultScope()
  window.history.replaceState(null,'',staffURL(code,!!next.tenant))
  if(key)return switchRole('head',null,key)
  portal()
  if(kind==='first')return storedRoom(room,'create')
  if(auth.temporary)return storedRoom(room,'temporary',credential)
  const device=await accounts.openDevice(room,next.tenant)
  await useRemote(room,device,auth,{credential,code,connected:true})
 })
}
function schoolBar(){
 if(schoolLabel||registration)return '<div class="campus-bar"><strong>'+esc(schoolLabel||'학교 공통 주소')+'</strong>'+btn('staffAddress','공통 주소','copy','text')+btn('anotherSchool','학교 변경','','text')+'</div>'
 return '<div class="school-start"><h2>우리 학교 찾기</h2><p>학교를 검색하고 학년과 반을 선택하세요.</p>'+btn('lookup','학교 검색'+icon('right'),'search','primary school-search')
  +'<div class="opening-paths">'+btn('requestSchool','학교 개설 신청','plus','soft')+btn('newSchool','공통 번호로 개설','','soft')+'</div>'
  +'<div class="campus-bar">'+btn('joinSchool','학교 주소로 입장','open','text')+btn('requestStatus','신청 결과 확인','','text')+'</div></div>'
}
const groupTitle=key=>key.replace('-','학년도 ')+'학년'
function profileInputs(name,groups){
 const [year,grade]=groups[0]?.split('-')||[schoolYear(),'5']
 return '<label>학교명<input id="campusName" maxlength="40" value="'+esc(name)+'" placeholder="예) 한빛초등학교" autocomplete="off" autofocus></label>'+
  (groups.length?'<div class="opened-grades"><b>개설한 학년</b><div>'+groups.map(g=>'<span>'+esc(groupTitle(g))+'</span>').join('')+'</div></div>':'')+
  '<div class="campus-select"><label>학년도<select id="campusYear">'+years(year)+'</select></label><label>'+(groups.length?'추가할 학년':'개설할 학년')+'<select id="campusGrade">'+grades(grade)+'</select></label></div>'
}
const selectedGroup=()=>$('#campusYear').value+'-'+$('#campusGrade').value
async function schoolSettings(){
 const profile=onboarding?.profile||firebase.profile
 const approved=!!(onboarding?.binding||(onboarding?.key||headAuth)?.school?.grant)
 const id=await directory.schoolId(firebase)
 const note=approved?'검색에 등록된 학교입니다. 새 반이 검색으로 처음 입장할 때 사용할 공통 번호를 정할 수 있습니다. 기존 담임 비밀번호는 유지됩니다.':'기존 명단과 주소는 유지됩니다. 학교 검색은 아래에서 연결하세요.'
 const search=approved?gateField(profile.gate?'첫 입장 비밀번호 변경 · 비워 두면 유지':'새 반의 첫 입장 비밀번호 · 선택'):'<details class="enable-search" '+(onboarding?'':'open')+'><summary>학교 검색 연결 · 선택</summary><p class="hint">마스터에게 기존 학교 연결용 코드를 받으세요. 담임에게는 첫 입장 비밀번호만 알려 주세요.</p>'+(!firebase.tenant?'<small>마스터 승인 대상에서 ‘기존 작업 학교 연결’을 선택하세요.</small>':'<label>기존 학교 식별번호<input readonly value="'+id+'"></label>')+inviteField()+gateField('학교 첫 입장 비밀번호')+'</details>'
 dialog(onboarding?'기존 학교 이름 등록':'학교 설정 · 학년 개설','<div class="pin-fields"><p class="hint">'+note+'</p>'+profileInputs(profile.name,profile.groups)+search+'</div>',finish('saveProfile','저장'),'campus-form')
 $('#campusName').readOnly=approved
}
async function saveProfile(){
 await lockTask('saveProfile',async()=>{
  const key=onboarding?.key||headAuth,profile=onboarding?.profile||firebase.profile
  const choice=selectedGroup()
  const updated=await cloud.configureSchool(key,$('#campusName').value,[...profile.groups,choice],{binding:onboarding?.binding,invitation:$('#invitation')?.value.trim(),entrance:$('#entrance').value})
  registration=key.school.code
  identify(updated)
  const first=!!onboarding
  onboarding=null
  modal.close()
  if(first)switchRole('head',null,key)
  else{
   renderInbox()
   switchScope(choice)
  }
  toast(updated.name+' · '+groupTitle(choice)+' 저장 완료')
 })
}
function applicationForm(submit){
 const name=$('#schoolQuery')?.value||$('#requestName')?.value||''
 const hint=submit?'누구나 신청할 수 있습니다. 학교명과 직접 정한 비밀번호로 나중에 승인 결과를 확인하세요.':'신청할 때 쓴 학교명과 확인 비밀번호를 입력하세요. 승인된 학교는 바로 개설할 수 있습니다.'
 dialog(submit?'학교 개설 신청':'신청 결과 확인','<div class="pin-fields"><p class="hint">'+hint+'</p>'+
  '<label>학교명<input id="requestName" value="'+esc(name)+'" autocomplete="off" maxlength="40" placeholder="지역을 포함한 학교명" autofocus></label>'+
  pinField('requestPin','신청 확인 비밀번호'+(submit?' · 직접 설정':''))+
  (submit?pinField('requestConfirm','비밀번호 다시 입력')+'<small>신청 목록에 학교명이 표시됩니다. 연락처나 학생 이름은 적지 마세요.</small>':'')+'</div>',
  (submit?btn('requestStatus','신청 결과 확인','','text'):btn('requestSchool','학교 개설 신청','','text'))+
  (submit?btn('submitApplication','신청하기','','primary'):btn('checkApplication','결과 확인','','primary')),'campus-form')
 for(const el of $$('.campus-form input[type=password]'))el.placeholder='숫자 6~12자리'
 $('#requestName').focus()
}
async function checkApplication(submit){
 await lockTask(submit?'submitApplication':'checkApplication',async()=>{
  const name=$('#requestName').value,pin=$('#requestPin').value
  if(submit&&pin!==$('#requestConfirm').value)throw Error('비밀번호가 일치하지 않습니다.')
  const {application}=await import('./school-requests.js')
  const result=await application(baseFirebase,name,pin,submit)
  if(result.state==='approved')return newSchool(result)
  const [title,tip]={
   pending:['승인 대기 중','마스터가 승인하면 첫 화면의 ‘신청 결과 확인’에서 학교명과 신청 확인 비밀번호를 입력해 개설하세요. 다른 기기에서도 확인할 수 있습니다.'],
   rejected:['개설 미승인','신청이 반려되었거나 승인이 취소되었습니다. 재신청할 때는 새 확인 비밀번호를 정하세요.'],
   complete:['이미 개설한 학교입니다','첫 화면에서 학교를 검색해 입장하세요.']
  }[result.state]
  dialog(title,'<p><b>'+esc(result.name)+'</b> · 신청번호 '+esc(result.id.slice(0,8).toUpperCase())+'</p><p class="hint">'+tip+'</p>',btn('cancel','확인','','primary'),'campus-form')
 })
}
function newSchool(approval=null){
 const intro=approval?'<p class="hint">개설이 승인되었습니다. 학년과 비밀번호를 정해 주세요.</p>':
  '<label>공통 개설 번호<input id="invitation" autocomplete="off" maxlength="48" placeholder="숫자 12자리 또는 기존 1회용 코드" autofocus></label>'+
  '<small>마스터가 발급한 공통 번호로 바로 개설합니다. 번호가 없으면 '+btn('requestSchool','학교 개설 신청','','text')+'</small>'
 dialog(approval?'승인된 학교 개설':'공통 번호로 개설','<div class="pin-fields">'+intro+profileInputs(approval?.name||'',[])+
  pinField('campusPin','부장 배정용 비밀번호')+pinField('campusConfirm','배정용 비밀번호 확인')+
  gateField('학교 첫 입장 비밀번호 · 담임 공유')+'<small>두 번호는 다르게 정하세요. 부장 비밀번호는 다른 사람과 공유하지 마세요.</small></div>',
  finish('registerSchool','학교 등록'),'campus-form')
 for(const el of $$('.campus-form input[type=password]'))el.placeholder='숫자 6~12자리'
 modal.querySelector('.dbody').approval=approval
 $('#campusName').readOnly=!!approval
 $(approval?'#campusYear':'#invitation').focus()
}
async function registerSchool(){
 await lockTask('registerSchool',async()=>{
  const pin=$('#campusPin').value,approval=modal.querySelector('.dbody').approval
  if(pin!==$('#campusConfirm').value)throw Error('비밀번호가 일치하지 않습니다.')
  const name=approval?.name||$('#campusName').value
  const invitation=approval?.invitation||$('#invitation').value.trim()
  const code=invitation.replace(/[\s-]/g,'')
  const openingNumber=/^\d{12}$/.test(code)?code:null
  if(!approval&&!openingNumber&&code.length!==24)throw Error('공통 개설 번호는 숫자 12자리입니다. 번호가 없으면 학교 개설을 신청하세요.')
  if(approval)await directory.checkNewName(baseFirebase,name)
  const campus=await createCampus(baseFirebase,name,pin,[selectedGroup()],{invitation,openingNumber,entrance:$('#entrance').value})
  showAddress(campus.code,true,campus.name,true)
  if(campus.pending)message('학교는 개설됐습니다. 공통 주소로 입장한 뒤 부장 화면에서 학교 설정을 다시 저장해 검색을 연결하세요.')
  modal.addEventListener('close',()=>location.assign(staffURL(campus.code,true)),{once:true})
 })
}
function joinSchool(){
 dialog('학교 주소로 입장','<div class="pin-fields"><label>학교 공통 주소 또는 학교 코드<input id="campusAddress" placeholder="부장 선생님께 받은 주소를 붙여 넣으세요" autocomplete="off" autofocus></label><p class="hint">같은 학교의 모든 학년과 반이 한 주소를 사용합니다.</p></div>',finish('goSchool','입장'),'campus-form')
}
function goSchool(){
 const input=$('#campusAddress').value.trim()
 try{
  const old=sharedSchool(input)
  location.assign(staffURL(old||campusCode(input),!old))
 }catch(e){message(e.message)}
}
function showAddress(code,isCampus,name,created=false){
 const url=staffURL(code,isCampus)
 dialog(created?'학교 등록 완료':'학교 공통 주소','<p><b>'+esc(name)+'</b> 모든 학년과 반이 같은 주소를 씁니다.</p>'+
  '<label>학교 공통 주소<input id="staffUrl" readonly aria-label="학교 공통 주소" value="'+esc(url)+'"></label>'+
  (isCampus?'<label>학교 코드<input readonly value="'+esc(code)+'"></label>':'')+
  '<p class="hint">주소를 즐겨찾기에 저장하고 교직원에게만 공유하세요. 주소를 가진 사람은 빈 반을 등록할 수 있습니다. 부장 비밀번호는 공유하지 마세요.</p>',
  btn('copySchool','주소 복사','copy',created?'soft':'primary')+(created?'<a class="campus-go" href="'+esc(url)+'">우리 학교 입장</a>':btn('cancel','닫기')),'school-address')
}
// Keep the welcome preference in this browser only. It contains no school or account data.
const introPreference='sbClassSkipIntro'
function skipIntro(){
 try{return localStorage.getItem(introPreference)==='1'}catch{return false}
}
function firstGuide(){
 if(practice||role!=='home'||schoolError||modal.open)return
 const connected=registration||schoolLabel
 const section=(title,ic,steps)=>'<section><h3>'+icon(ic)+title+'</h3><ul>'+steps.map(line=>'<li>'+line+'</li>').join('')+'</ul></section>'
 dialog('처음 오신 선생님께',
  section('담임 선생님','edit',[
   (connected?'담임 선생님':'학교 검색')+' → 현재 학년·반 선택',
   '첫 입장 비밀번호 입력 → 담임 비밀번호 설정 <small>(처음 한 번)</small>',
   '명단·조건 입력 → 중간 저장 <small>(제출은 선택)</small>'
  ])+
  section('부장 선생님','users',[
   ...(connected?[]:['학교 개설 신청 → 마스터 승인 → 신청 결과 확인','공통 개설 번호가 있으면 승인 없이 바로 개설']),
   '<strong>첫 입장 비밀번호</strong> <small>(숫자 6~12자리)</small> 설정 → 담임에게 공유',
   connected?'부장 선생님 → 배정 비밀번호 입력 → 명단 수합':'학교 검색 → 부장 입장 → 명단 수합',
   '자동 반배정 → 조정 → 엑셀 받기 (인쇄 선택)'
  ])+
  '<p>학교 등록 시 공통 주소와 <strong>학교 코드(32자)</strong>가 자동 발급됩니다.</p>'+
  '<small id="introWarning" role="status" hidden>이 브라우저에서 설정을 저장할 수 없어요.</small>',
  '<label><input type="checkbox" id="skipIntro">다음부터 열지 않기</label>'+btn('cancel','확인','','primary','autofocus'),'first-guide')
 const skip=$('#skipIntro')
 skip.checked=skipIntro()
 skip.onchange=()=>{
  try{
   if(skip.checked)localStorage.setItem(introPreference,'1')
   else localStorage.removeItem(introPreference)
  }catch{
   skip.checked=skipIntro()
   $('#introWarning').hidden=false
  }
 }
}
function portal(){
 document.title='역할 선택 · 쨈\'s 반배정 노트'
 $('#steps').replaceChildren()
 $('#files').replaceChildren()
 if(schoolError){
  view.innerHTML='<section class="campus-error"><h1>학교를 열 수 없습니다</h1><p>'+esc(schoolError)+'</p>'+btn('retrySchool','다시 시도','','primary')+btn('anotherSchool','처음으로')+'</section>'
  return
 }
 const cover=$('#front-page').content.cloneNode(true)
 cover.querySelector('.school-entry').innerHTML=schoolBar()
 if(registration||schoolLabel)cover.querySelector('.role-heading h2').textContent='역할을 선택해 주세요'
 cover.querySelector('.practice-links').innerHTML=practiceLinks()
 cover.querySelector('.demo-links').outerHTML=demoLinks()
 const shared=cover.querySelector('#sharedPc')
 if(shared){
  if(practice)shared.closest('label').remove()
  else{
   shared.checked=sharedPc()
   shared.onchange=()=>{
    try{
     if(shared.checked)sessionStorage.setItem('sbClassSharedPc','1')
     else sessionStorage.removeItem('sbClassSharedPc')
    }catch{
     shared.checked=sharedPc()
     toast('브라우저 저장소를 열 수 없습니다. 사이트 데이터 저장을 허용하세요.')
    }
   }
  }
 }
 view.replaceChildren(cover)
 $('#foot').replaceChildren()
}
function go(t){
 if(!head()&&t!==0&&!(teacher()&&t===1))return

 if(t===2&&!s.plans.length){
  const other=savedCounts(s).find(k=>!missingStudents(s,groupFor(s,k)))
  if(s.people.length&&other)return changeK(other,groupFor(s,other).active)
  if(!s.people.length){toast('학생 명단을 먼저 입력해 주세요.');t=0}
  else{t=1;toast('조건을 확인한 뒤 자동 반배정을 눌러 주세요.')}
 }
 recent=[];lastChanges=[];tab=t;focusClass=0;query=filter='';render();window.scrollTo(0,0)
}
let readCriteria,openMarks,criteriaChecked=0
function configureTraits(){
 if(!practice&&headCopy().loading)return toast('학년 설정을 불러오는 중입니다.')
 const label=practice?'연습':scope.year+'학년도 '+scope.grade+'학년'
 readCriteria=traitForm({rubric:s.criteria,label,dialog,finish,practice,message})
}
function configureCriteria(){
 const label=practice?'연습':scope.year+'학년도 '+scope.grade+'학년'
 if(!practice&&headCopy().loading)return toast('학년 설정을 불러오는 중입니다.')
 readCriteria=settingsForm({rubric:s.criteria,dialog,finish,label,message,suggestions:async()=>practice?['과제 수행','자기 관리','의사소통']:(await directory.suggestions(baseFirebase)).names})
}
async function saveCriteria(){
 await lockTask('saveCriteria',async()=>{
  const selecting=modal.matches('.trait-editor')
  const next=readCriteria()
  if(!next)return
  const current=inbox
  if(!practice){
   const copy=headCopy()
   try{
    copy.criteria=await cloud.setCriteria(scope,headAuth,next)
   }catch(e){
    if(e.setting){copy.criteria=e.setting;s.criteria=e.setting;readCriteria=()=>e.setting}
    throw e
   }
   if(current!==inbox)return
   s.criteria=copy.criteria
  }else s.criteria=next
  modal.close();render()
  toast((selecting?'학생 특성 '+(inputTraits(s.criteria).length+axes(s.criteria).length)+'개를 '+(practice?'담임 연습에':'담임 화면에')+' 적용했습니다.':(s.criteria.advanced?'세부분류':'기본 체크')+' 설정을 저장했습니다.')+(s.plans.length?' 기존 배정안은 유지됩니다. 새 안을 만들면 반영됩니다.':''))
 })
}
function enterMarks(){
 if(!axes(s.criteria).length)return
 openMarks=markGrid({state:s,dialog,finish,message,filter})
}
function applyMarks(){
 const updates=openMarks.updates()
 if(!updates.length)return modal.close()
 if(plan())return review({kind:'batch',updates,id:updates[0].id,label:updates.length+'명 분류 반영'})
 remember()
 for(const {id,marks} of updates)person(id).marks=marks
 modal.close();render()
 toast(updates.length+'명의 분류를 저장했습니다.')
}
const canDismiss=()=>!modal.matches('.mark-grid')||!openMarks?.dirty()||confirm('명단에 저장하지 않은 분류 입력을 취소할까요?')
async function checkCriteria(force){
 const auth=teacherSync?.auth,code=registration||drafts?.storage?.value.code
 if(!auth?.registrar||!code||modal.open||!force&&Date.now()-criteriaChecked<15000)return
 criteriaChecked=Date.now()
 const next=await cloud.teacherCriteria(s.room,auth.registrar,code)
 if(auth!==teacherSync?.auth||modal.open||next.version===auth.criteria?.version)return
 auth.criteria=next
 s.criteria=next
 render()
 toast('부장 선생님이 이 학년의 분류 설정을 변경했습니다.')
}
function render(){
 cancelBoardDrag()
 document.body.dataset.role=role
 if(role==='home')return portal()
 if(!practice&&head()&&headCopy().criteria)s.criteria=headCopy().criteria
 if(!practice&&teacher()&&teacherSync?.auth?.criteria)s.criteria=teacherSync.auth.criteria
 const pages=teacher()?teacherTitles:titles
 document.title=(schoolLabel?schoolLabel+' · ':practice?'[연습] ':'')+pages[tab]+' · 쨈\'s 반배정 노트'
 $('#steps').innerHTML=pages.map((title,i)=>btn('tab:'+i,'<span>'+(i+1)+'</span>'+title,'',tab===i?'current':'',tab===i?'aria-current="step"':'')).join('')
 const fileButtons=teacher()?btn('draft','중간 저장','save','primary')+btn('roomSave','제출 (선택)','next','soft',s.people.length?'':'disabled'):
  btn('headSync','자동 저장','','soft')+square('load','작업 파일 열기','open')+square('save','파일 받기 · 엑셀 또는 복원용 백업','download',s.people.length?'':'disabled')
 $('#files').innerHTML=practice?labActions():fileButtons+btn('leave','나가기','exit','quiet','title="역할 선택으로 돌아가기"')
 if(!practice&&head())headStatus()
 if(tour){
  const start=teacher()&&!s.people.length
  const waiting=head()&&lab.pending
  $('.brand small').textContent=teacher()?'담임 선생님':'부장 선생님'
  if(start||waiting){
   $('#steps').replaceChildren()
   document.title=(waiting?'학급별 제출 현황':'반배정 전 과정 시연')+' · 쨈\'s 반배정 노트'
   view.innerHTML=start?tour.intro():tour.inbox()
   $('#foot').textContent=''
   return
  }
 }
 const ss=stats(s.people),depart=s.people.filter(p=>p.tags.includes('out')).length
 const counts=ss.n?'<div class="counts">'+pill('전체 '+ss.n+'명')+pill('남 '+ss.m,'blue')+pill('여 '+ss.f,'rose')+(ss.u?pill('미입력 '+ss.u,'gray'):'')+(depart?pill('전출 예정 '+depart+' · 배정 기준 '+counted().length,'amber'):'')+'</div>':''
 let extra=practice?'':s.demo?pill('예시 명단','amber'):''
 if(!practice&&tab===0&&!ss.n&&head())extra+=practiceLinks('head')
 if(!practice&&teacher()&&ss.n)extra+=btn('rosterExcel','엑셀 받기','download','soft')+btn('interim','인쇄','print')+btn('backupRoom','백업 (.json)','lock','text')
 if(head()&&tab===0&&!tour)extra+=btn('configureCriteria',s.criteria?.advanced?'세부분류 설정':'분류 설정','settings','soft')
 if(ss.n&&tab!==2&&axes(s.criteria).length)extra+=btn('enterMarks',s.criteria.advanced?'세부분류 입력':'추가 항목 입력','edit','primary')
 if(!practice&&head()&&tab!==2)extra+=btn('pinSettings','배정 비밀번호 변경','lock','soft key-control')
 if(teacher()&&!practice)extra+=btn('otherDevice',schoolConnected()?'담임 비밀번호':'학교 연결','open','soft')+btn('load','이전 파일 열기','open','quiet')
 if(teacher())drafts?.update()
 if(ss.n)extra+='<div class="group">'+historyBtn()+'</div>'
 view.innerHTML='<div class="title"><div class="row"><h1>'+(teacher()?esc(roomName(s.room))+(tab?' 배정 조건':' 학생 명단'):tab===0?'학년 명단 수합':pages[tab])+'</h1>'+counts+'</div><div class="row">'+extra+'</div></div><div id="pane"></div>'
 if(!practice&&tab===0&&head()){
  $('#pane').insertAdjacentHTML('beforebegin','<section class="card cloud-inbox" id="inbox"></section>')
  renderInbox()
 }
 if(head()&&tab!==2){
  const unresolved=resolveApart(s,false)
  if(unresolved.length)$('#pane').insertAdjacentHTML('beforebegin','<section class="warnings pending-apart"><b>다른 반 함께·분리 조건 확인 대기 · '+unresolved.length+'건</b>'+
   unresolved.map(({id,ref,same,matches},i)=>'<div class="row"><span>'+esc(fullname(person(id)))+' · '+(same?'함께 ':'분리 ')+esc(ref)+'</span>'+
    (matches.length?'<label>동명이인 <select id="refPick'+i+'">'+opt(0,'출신 반·번호 선택',0)+matches.map(v=>opt(v,fullname(person(v)),0)).join('')+'</select></label>'+btn('connectRef:'+i,'연결','','soft'):
     '<span>명단에 없음 · 상대 반이 저장하면 다시 찾습니다.</span>'+btn('correctRef:'+i,'학생 찾기','search','soft'))+btn('dropRef:'+i,'조건 삭제','','text danger')+'</div>').join('')+'</section>')
 }
 if(!tour&&tab===1&&head())$('#pane').insertAdjacentHTML('beforebegin','<div class="search-note"><span><b>'+(s.criteria?.advanced?'세부분류 · '+axes(s.criteria).length+'개 항목':'기본 체크 방식')+'</b>　'+(s.criteria?.advanced?'각 등급의 인원과 반별 평균을 함께 고려합니다. 미입력은 제외합니다.':'분류 설정에서 항목을 추가하거나 5단계 등급을 사용할 수 있습니다.')+'</span>'+btn('configureCriteria','분류 설정','settings','soft')+'</div>')
 if(head()&&s.people.length&&tab!==2&&savedCounts(s).length)$('#pane').insertAdjacentHTML('beforebegin',planBar())
 if(tab===0)students()
 else if(tab===1)settings()
 else results()
 if(tour&&tab===1)$('#pane').insertAdjacentHTML('afterbegin',tour.banner())
 if(practice){
  $('#foot').textContent='연습용 가상 명단입니다. 새로고침하거나 창을 닫으면 연습 내용이 사라집니다.'
  return
 }
 if(teacher()){
  drafts.update()
  $('#foot').innerHTML='<span>'+(sharedPc()?'공용 PC 모드 · 자동 저장이 꺼져 있어요. ‘중간 저장’을 눌러야 학교에 저장됩니다. 나가면 이 기기의 내용이 지워져요.':schoolConnected()?'부장님과 자동 공유 · 같은 항목은 나중에 저장한 내용이 반영됩니다.':'이 기기에만 저장됩니다. ‘학교 연결’에서 학교 공통 주소를 입력하세요.')+'</span>'+btn('forgetRoom','이 기기에서 지우기','','text')
  return
 }
 $('#foot').innerHTML='<span>'+icon('shield')+' 학생 정보와 조건을 담임과 자동 공유합니다. 학급 수별 배정안은 자동 저장됩니다. 다른 기기로 옮기기 전 ‘학교 저장 ✓’을 확인하세요.</span>'+(ss.n&&head()?btn('reset','새 작업','','text'):'')
}
function steps(){
 return '<div class="stepper">'+square('less','학급 수 줄이기','minus',s.k===1?'disabled':'')+'<select id="classes" aria-label="학급 수">'+Array.from({length:12},(_,i)=>opt(i+1,(i+1)+'개 반',s.k)).join('')+'</select>'+square('more','학급 수 늘리기','plus',s.k===12?'disabled':'')+'</div>'
}
function conditions(full=false){
 const n=counted().length,low=Math.floor(n/s.k),high=Math.ceil(n/s.k)
 const size='<div class="countbox"><b>학급 수</b>'+steps()+'<small>'+(n?'반당 '+low+(low===high?'':'~'+high)+'명 예정':'최대 12개 반')+'</small></div>'
 if(!full)return '<div class="conditions">'+size+balanceChecks(s.balance,false,balanceItems.slice(0,3))+'</div>'
 const cap=opt(0,'자동 · 인원 차이 1명 이내',s.balance.cap)+Array.from({length:60},(_,i)=>opt(i+1,(i+1)+'명',s.balance.cap)).join('')
 const modes=Object.entries(sportModes).map(([k,t])=>opt(k,t,s.balance.sport)).join('')
 return '<div class="conditions setup-fields">'+size+'<label>반별 최대 인원<select id="cap">'+cap+'</select></label>'+
  '<label>축구·배구 조건<select id="sport">'+modes+'</select></label></div>'+
  '<div class="balance-grid">'+balanceChecks(s.balance)+'</div>'
}
function students(){
 if(practice&&!s.people.length){
  $('#pane').innerHTML='<section class="card quick"><h2>가상 학생을 추가하세요</h2><div class="row">'+btn('fast','빠른 입력','edit','primary')+btn('add','학생 추가','plus')+btn('practiceAgain','다시 시작')+'</div></section>'
  return
 }
 if(!s.people.length){
  const tools=teacher()?btn('fast','빠른 입력','edit','primary big')+btn('namesOnly','이름만 붙여넣기','copy','big'):
    btn('refresh','저장 현황 확인','users','primary big')+btn('join','이전 파일 수합','open','big')+btn('excel','엑셀 불러오기','upload','big')
  const intro=teacher()?btn('startGuide','입력 방법 따라하기','play','teacher-tour'):''
  const help=teacher()?'한글에서 이름만 복사해 명단부터 확정할 수 있어요. 성별과 조건은 빠른 입력에서 채우세요.':'담임이 저장·제출한 명단은 이 화면에 자동으로 반영됩니다.'
  $('#pane').innerHTML='<section id="drop" class="hero"><div class="art"></div><div class="lead">'+intro+'<h2>'+(teacher()?'우리 반 명단 작성':'학급 명단 기다리는 중')+'</h2><p>'+help+'</p><div class="row">'+tools+'</div><div class="links">'+
   (head()?btn('fast','빠른 입력','edit','text'):btn('excel','엑셀 불러오기','upload','text'))+'<i></i>'+btn('add','직접 입력','plus','text')+'<i></i>'+btn('paste','표 붙여넣기','copy','text')+'<i></i>'+btn('template','기본 양식 (.xlsx)','download','text')+'</div></div></section>'+
   (teacher()?'<div class="teacher-guide">'+icon('file')+'<span><b>중간 저장</b> · '+(schoolConnected()?'입력한 학생부터 부장님이 수합합니다. 제출은 선택입니다.':'현재는 이 기기에만 저장합니다. 학교 공통 주소로 열면 부장님이 수합할 수 있습니다.')+'</span></div>':
    '<section class="card quick"><div class="apart"><h2>기본 배정 조건</h2>'+btn('tab:1','상세 설정'+icon('next'),'','text')+'</div>'+conditions()+'</section>')
  return
 }
 const prevs=[...new Set(s.people.map(p=>p.prev).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}))
 const roomFilter=teacher()?'':'<select id="filter" aria-label="기존 반 필터">'+opt('','기존 반 전체',filter)+prevs.map(x=>opt(x,fmtClass(x),filter)).join('')+'</select>'
 const bottom=teacher()?btn('tab:1','우리 반 조건','settings'):'<b>학급 수</b>'+steps()+btn('tab:1','배정 조건 설정','settings')
 $('#pane').innerHTML=roomTools()+'<section class="card tablebox"><div class="tools apart"><div class="row"><label class="search">'+icon('search')+'<input id="query" placeholder="이름 또는 번호 검색" value="'+esc(query)+'"></label>'+roomFilter+requestButton()+btn('order',byRank?'성적순':sortByClass?'현 반·번호순':'입력 순서','','text')+'</div><div class="row">'+btn('fast',teacher()?'빠른 입력':'빠른 추가','edit','soft')+(inputTraits(s.criteria).length?btn('batchTraits','특성 입력','users'):'')+(practice?'':btn('paste','붙여넣기','copy'))+btn('add','학생 추가','plus')+(practice?'':btn('excel','엑셀 불러오기','upload','soft'))+'</div></div><div class="scroll"><table><thead><tr><th>순번</th><th>학생 이름</th><th>학년</th><th>출신 반</th><th>번호</th><th>점수</th><th>순위</th><th>5학년 반</th><th>지정 반</th><th>학생 특성</th>'+'<th>함께·분리</th>'+'<th>메모</th><th>수정</th></tr></thead><tbody id="roster"></tbody></table></div></section><div class="bottom apart"><div class="row">'+bottom+'</div><div class="row">'+(s.plans.length?btn('tab:2','배정표 보기','grid'):'')+nextButton()+'</div></div>'
 roster()
}
function fmtClass(x){return x?String(x).replace(/반$/,'')+'반':'—'}
function peerSummary(id){

 const links=[...s.rules,...(s.planRules||[])].filter(r=>r.a===id||r.b===id)
 const list=links.map(r=>{
  const p=person(r.a===id?r.b:r.a)
  return '<span class="'+(r.same?'connected':'separate')+'" title="'+esc(p.num+'번 '+p.name)+'">'+(r.same?'함께 ':'분리 ')+esc((teacher()?'':fmtClass(p.prev)+' ')+(p.num?p.num+'번'+(head()&&p.prev!==person(id).prev?' '+p.name:''):p.name))+'</span>'
 })
 if(teacher())for(const ref of person(id).togetherRefs||[])list.push('<span class="connected">함께 '+esc(ref)+' · 수합 시 연결</span>')
 if(teacher())for(const ref of person(id).apartRefs||[])list.push('<span class="separate">분리 '+esc(ref)+' · 수합 시 연결</span>')
 for(const label of received(person(id),true))list.push('<span class="received-peer" title="다른 반에서 입력한 함께 조건">함께 · '+esc(label)+'</span>')
 for(const label of received(person(id)))list.push('<span class="received-peer" title="다른 반에서 입력한 분리 조건">분리 · '+esc(label)+'</span>')
 return '<td class="peer-summary">'+list.join(' ')+'</td>'
}
function roster(){
 $('.tablebox').classList.toggle('no-grades',!s.people.some(p=>p.score!=null||p.rank))
 $('#roster').style.setProperty('--people',Math.max(1,s.people.length))
 const names=duplicateNames(s.people)
 const list=byRank?[...s.people].sort((a,b)=>(a.rank||Infinity)-(b.rank||Infinity)||order(a,b)):sortByClass?[...s.people].sort(order):[...s.people]
 if(head())list.sort(departuresLast)
 $('#roster').innerHTML=list.map((p,i)=>{
  if((filter&&filter!==p.prev)||query&&!(p.name+' '+p.num).includes(query))return ''
  const traits=esc(showTags(p))
  return '<tr data-act="edit:'+p.id+'"><td>'+(i+1)+'</td><td>'+nameBadge(p,true,s.criteria)+(names.has(normName(p))||gradeDuplicate(p)?' '+pill('동명이인','amber'):'')+'</td>'+[p.grade,p.prev,p.num,p.score,p.rank?p.rank+'위':'',p.past,destination(p)?fmtClass(destination(p)):''].map(x=>'<td>'+esc(x??'')+'</td>').join('')+'<td title="'+traits+'">'+traits+'</td>'+peerSummary(p.id)+'<td>'+esc(p.note)+'</td><td>'+square('edit:'+p.id,'학생 수정','edit')+'</td></tr>'
 }).join('')||'<tr><td colspan="13">검색 결과가 없습니다.</td></tr>'
}
function compareButton(){
 const n=savedCounts(s).reduce((n,k)=>n+groupFor(s,k).plans.length,0)
 return n?btn('comparePlans',n>1?'두 안 비교':'배정 조건 보기',n>1?'chart':'settings',n>1?'primary compare-plans':'quiet compare-plans'):''
}
function planBar(){
 const groups=savedCounts(s).map(k=>{
  const set=groupFor(s,k)
  const buttons=set.plans.map((_,i)=>{
   const label=planLabel(set,i),n=planNumber(set,i),current=k===s.k&&i===s.active
   const action=k===s.k?'plan:'+i:'otherPlan:'+(10*k+i)
   return '<span class="plan-tab'+(current?' chosen':'')+'">'+
    btn(action,n+'안','','plan-open','aria-pressed="'+current+'" aria-label="'+label+' 보기"')+
    btn('askDeletePlan:'+(10*k+i),'×','','plan-close','aria-label="'+label+' 삭제" title="'+label+' 삭제"')+'</span>'
  }).join('')
  return '<div class="saved-count"><b>'+k+'개 반</b>'+buttons+'</div>'
 }).join('')
 return '<div class="plan-bar" aria-label="학급 수별 배정안"><div class="saved-plans">'+groups+'</div>'+
  (plan()?btn('run','다른 안 만들기','plus','soft new-plan'):'')+compareButton()+'</div>'
}
function allowRepair(k){
 const missing=missingStudents(s,groupFor(s,k))
 return !missing||confirm(k+'개 반 배정 후 학생 '+missing+'명이 추가되었습니다. 기존 이동 고정을 유지하고 이 학급 수의 배정안을 최신 명단으로 다시 계산할까요?')
}
function changeK(k,index){
 if(k<1||k>12)return
 const open=index!==undefined
 if(k===s.k&&(!open||index===s.active)){if(open)go(2);return}
 try{
  if(!allowRepair(k)){render();return}
  const next=changeCount(s,k,index,true)
  if(!open)remember(false,false)
  s=next
  if(open){checkpointHead();go(2)}
  else render()
 }catch(e){render();toast(e.message)}
}
function askDeletePlan(key){
 const k=Math.floor(key/10),i=key%10,set=groupFor(s,k)
 if(!set?.plans[i])return
 const label=planLabel(set,i)
 dialog(label+'을 삭제할까요?',
  '<p>선택한 배정안과 그 안의 이동 고정만 삭제합니다. 학생 명단과 다른 배정안은 그대로 유지됩니다.</p>'+
  '<p class="hint">이 화면에서 실행 취소로 되돌릴 수 있습니다.</p>',
  btn('cancel','취소','','','autofocus')+btn('deletePlan:'+key,label+' 삭제','trash','danger'),'remove-plan')
 modal.planTarget=set.plans[i]
 modal.addEventListener('close',()=>{delete modal.planTarget},{once:true})
}
function deletePlan(key){
 const k=Math.floor(key/10),i=key%10,set=groupFor(s,k)
 if(!modal.open||!modal.matches('.remove-plan')||!set?.plans[i]||set.plans[i]!==modal.planTarget)return
 const label=planLabel(set,i)
 remember(false,false)
 removePlan(s,k,i)
 modal.close()
 if(!plan()&&k===s.k){
  const next=savedCounts(s).find(count=>!missingStudents(s,groupFor(s,count)))
  if(next)s=changeCount(s,next)
 }
 go(tab===2&&!plan()?1:tab)
 toast(label+'을 삭제했습니다. 실행 취소로 되돌릴 수 있습니다.')
}
function createPlan(){
 const read=$('#modal.variant-editor[open] .dbody')?.readVariant
 if(!read)return
 try{
  const {k,settings}=read()
  if(!allowRepair(k))return
  const next=additionalPlan(s,k,settings,true)
  remember(false,false)
  s=next;modal.close();go(2)
  toast(planLabel(s)+'을 추가했습니다.')
 }catch(e){message(e.message)}
}
function studentForm(id,previous){
 const base=s.room||(previous?{grade:previous.grade,prev:previous.prev}:practice?{grade:'5',prev:'1'}:null)
 const p=person(id)||{...base,num:base?String(Math.max(0,...s.people.filter(v=>roomName(v)===roomName(base)).map(v=>Number(v.num)||0))+1):''}
 const field=(k,t,mode='text')=>'<label>'+t+'<input autocomplete="off" inputmode="'+mode+'" id="f-'+k+'" value="'+esc(p[k])+'" '+(k==='name'?'autofocus':'')+'></label>'
 const bound=teacher()||!!p.roomKey||head()&&previous&&s.submissions?.[keyFor({...scope,...previous})]
 const fixedClass=bound?'<input type="hidden" id="f-grade" value="'+esc(p.grade)+'"><input type="hidden" id="f-prev" value="'+esc(p.prev)+'">':field('grade','학년','numeric')+field('prev','기존 반','numeric')
 const buttons=id?btn('delete:'+id,'삭제','trash','danger left')+(nextRecord(id)?btn('nextStudent:'+id,'저장 후 다음','','soft'):''):btn('again','계속 추가','','soft left')
 const title=(bound?roomName(p)+' · ':'')+(id?'학생 정보 수정':'학생 추가')
 dialog(title,'<div class="record-grid">'+field('name','이름 *')+'<label>성별<select id="f-sex">'+['','남','여'].map(v=>opt(v,v||'미입력',p.sex)).join('')+'</select></label>'+field('score','점수','decimal')+field('num','번호','numeric')+fixedClass+field('past','5학년 때 반','numeric')+'<label>지정 반<select id="fixed">'+choices(p.fixed)+'</select></label>'+field('note','메모')+'</div><p id="rankHint" class="hint"></p>'+(inputTraits(s.criteria).length?'<h3 class="sub">학생 특성 <small>여러 개 선택 가능</small></h3>'+manual.flagFields(p.tags):'')+markFields(s.criteria,p)+manual.peerFields(id)+(s.plans.length?'<p class="hint">수정 후 고정된 학생은 유지하고 배정안을 다시 계산합니다. 지정 반을 바꾸면 해당 학생의 이동 고정은 해제됩니다.</p>':'')+'<div class="entry-keys">Enter로 '+(id?(nextRecord(id)?'저장 후 다음 학생으로 이동':'수정 완료'):'계속 추가')+' · Ctrl + Enter로 저장하고 닫기</div>',
 buttons+finish('submit:'+(id||0),id?(plan()?'수정 후 재배정':'수정 완료'):'추가'),'record')
 modal.savedTraits=p.tags
 recordNumberChoice(modal,p,teacher(),esc)
 const previousFifth=fifthRoom(p)?'':p.past||''
 const past=$('#f-past')
 const rankedRooms=new Set(s.people.filter(q=>q.rank).map(roomName))
 let lastRoom
 function syncRoom(){
  const room={grade:$('#f-grade').value,prev:$('#f-prev').value}
  const name=roomName(room)
  if(name!==lastRoom){
   lastRoom=name
   $('#f-rank')?.parentElement.remove()
   const hint=$('#rankHint')
   const rank=id&&roomName(p)===name?p.rank:null
   if(rankedRooms.has(name)){
    $('#f-score').parentElement.insertAdjacentHTML('afterend',field('rank','학급 순위(선택)','numeric'))
    $('#f-rank').value=rank??''
    hint.textContent=rank?'학급 성적 '+rank+'위 · 성적 균형에는 확정 순위를 사용합니다. 원점수를 바꿔도 순위는 유지됩니다.':''
   }else hint.textContent='순위는 ‘순위 입력(선택)’ 화면이나 엑셀의 ‘석차’ 열로 입력해요.'
   hint.hidden=!hint.textContent
  }
  const fifth=fifthRoom(room)
  if(fifth)past.value=fifth
  else if(past.readOnly)past.value=previousFifth
  past.readOnly=!!fifth
  past.parentElement.hidden=!!fifth
 }
 for(const input of [$('#f-grade'),$('#f-prev')])input.addEventListener('input',syncRoom)
 syncRoom()
 for(const input of $$('.record [data-list]'))manual.hint(input)
 manual.showReceived()
}
function closeRankGap(people,room){
 people.filter(p=>p.rank&&roomName(p)===room).sort((a,b)=>a.rank-b.rank).forEach((p,i)=>p.rank=i+1)
}
function deleteStudent(id){
 const p=person(id)
 if(!confirm(p.name+' 학생과 연결된 조건을 삭제할까요?'))return
 remember(true)
 s.people=s.people.filter(q=>q.id!==id)
 alignPlanSets(s)
 if(p.rank)closeRankGap(s.people,roomName(p))
 s.rules=s.rules.filter(r=>r.a!==id&&r.b!==id)
 modal.close()
 if(tab===2)go(0)
 else render()
}
function submit(id,again,next){
 if(!id&&s.people.length>=3000)return message('한 작업당 3,000명까지 가능합니다.')
 const p=Object.fromEntries(manualFields.map(k=>[k,$('#f-'+k).value.trim()]))
 p.past=fifthRoom(p)||p.past
 if(teacher()&&roomName(p)!==roomName(s.room))return message('현재 작성 중인 학년과 반을 확인해 주세요.')
 if(!p.name)return message('이름을 입력해 주세요.')
 if(p.score&&scoreOf(p.score)===null)return message('점수는 숫자로 입력하세요.')
 const key=id||serial+1,old=person(id),room=roomName(p)
 const oldRoom=old&&roomName(old),movedRoom=old&&oldRoom!==room
 const previousRank=movedRoom?null:old?.rank
 const value=$('#f-rank')?.value.trim()
 let ranks
 if(value!==undefined&&value!==String(previousRank??'')){
  if(!value)return message('순위를 지우려면 ‘순위 입력’ 화면에서 ‘비우기’를 사용하세요.')
  const peers=s.people.filter(q=>q.id!==id&&roomName(q)===room)
  const n=peers.length+1
  if(!/^\d+$/.test(value)||+value<1||+value>n)return message('순위는 1~'+n+' 사이의 정수로 입력하세요.')
  if(peers.some(q=>!q.rank))return message('다른 학생의 순위가 아직 없습니다. 먼저 ‘순위 입력’ 화면에서 전체 순위를 정해 주세요.')
  ranks=new Map(applyRank(peers,key,+value).map(q=>[q.id,q.rank]))
 }
 function updateRanks(people){
  if(movedRoom&&old.rank){
   delete people.find(q=>q.id===id).rank
   closeRankGap(people,oldRoom)
  }
  if(ranks)for(const q of people)if(ranks.has(q.id))q.rank=ranks.get(q.id)
 }
 p.tags=editTags(s.criteria,modal.savedTraits||person(id)?.tags,$$('input[name=flag]:checked').map(i=>i.value))
 p.numberFirst=p.tags.includes('multi')?modal.numberFirst??null:null
 if(axes(s.criteria).length)p.marks=readMarkFields(s.criteria,person(id))
 if(p.tags.includes('mid')&&p.tags.includes('high'))return message('생활지도 필요 상·중에서 하나만 선택하세요.')
 p.score=scoreOf(p.score);p.fixed=+$('#fixed').value
 let rules
 try{rules=manual.studentRules(key,p)}catch(e){return message(e.message)}
 if(id&&plan()){
  try{
   const draft=structuredClone(s)
   const target=draft.people.find(v=>v.id===id)
   if(target.fixed!==p.fixed)for(const lock of draft.locks)delete lock[id]
   Object.assign(target,p,{lead:!!target.lead&&p.fixed===draft.head})
   updateRanks(draft.people)
   draft.rules=rules
   const revised=reassign(draft)
   const old=plan()
   const moved=s.people.filter(v=>old[v.id]!==revised.plans[s.active][v.id]).length
   if(moved>5&&!confirm('이 조건을 반영하면 현재 안에서 '+moved+'명이 이동합니다. 수정하고 재배정할까요?'))return
   remember();s=revised
   recent=s.people.filter(v=>old[v.id]!==plan()[v.id]).map(v=>v.id);manualCount=0
   lastChanges=recent.map(i=>person(i).name+' '+old[i]+'반 → '+plan()[i]+'반')
   render()
   if(next)studentForm(next)
   else modal.close()
   toast('학생 정보와 배정안 수정 완료 · 현재 안 '+recent.length+'명 이동')
  }catch(e){message(e.message)}
  return
 }
 remember(true);s.rules=rules
 if(id)Object.assign(person(id),p,{lead:!!person(id).lead&&p.fixed===s.head})
 else s.people.push({...p,id:++serial})
 updateRanks(s.people)
 query=filter='';render()
 if(next){studentForm(next);$('#f-name').focus()}
 else if(again){studentForm(undefined,p);$('#f-name').focus();$('.entry-keys').textContent=p.name+' 학생을 추가했습니다. Enter로 계속 추가하세요.'}
 else {
  modal.close()
  if(practice)toast(id?'가상 학생 정보를 수정했습니다.':'가상 학생을 추가했습니다.')
 }
}
function leaderSection(){
 const lead=s.people.filter(p=>requiresHead(s,p)||s.head&&p.fixed===s.head)
 const required=lead.filter(mandatory)
 const summary=(s.head?s.head+'반':'미지정')+' · 지정 '+lead.length+'명'
 const hint=required.length?'추가 분류에서 체크한 '+required.length+'명은 부장님 반에 반드시 배정됩니다. 해제하려면 학생 정보에서 체크를 풀어 주세요.':'부장님 반을 선택하고 미리 배정할 학생을 여러 명 골라 보세요. 지정한 학생은 자동 조정할 때도 그 반에 남습니다.'
 return '<section class="card quick leader"><div class="apart"><h2>부장님 반 지정</h2>'+pill(summary,'amber')+'</div><p class="hint">'+hint+'</p>'+
  '<div class="row leadtools"><select id="head" aria-label="부장님 반">'+choices(s.head,'부장님 반 선택')+'</select>'+btn('leader','학생 선택','users','soft',s.head&&s.people.length?'':'disabled')+'</div>'+
  '<div class="row">'+lead.map(p=>mandatory(p)?btn('edit:'+p.id,esc(fullname(p))+' · 필수','','miniBtn','title="학생 정보에서 수정"'):btn('unfix:'+p.id,esc(fullname(p))+icon('x'),'','miniBtn','title="지정 해제"')).join('')+'</div></section>'
}
function chooseLeader(){
 const rows=[...s.people].sort(order).map(p=>{
  const required=mandatory(p),other=p.fixed&&p.fixed!==s.head
  return '<label class="row '+(other?'muted':'')+'"><input type="checkbox" name="leader" value="'+p.id+'" '+(required||other?'disabled ':'')+
   (required||p.lead||p.fixed===s.head?'checked':'')+'>'+esc(fullname(p))+(required?pill('필수','amber'):'')+
   (other?pill(p.fixed+'반 지정','gray'):'')+'<small>'+esc(showTags(p))+'</small></label>'
 }).join('')
 dialog('부장님 반 · '+s.head+'반 학생 선택','<label class="search">'+icon('search')+'<input id="findLead" placeholder="이름 또는 기존 반 검색"></label><div class="picklist">'+rows+'</div><p class="hint">체크한 학생을 '+s.head+'반에 지정합니다. 다른 반 지정은 먼저 해제해 주세요.</p>',finish('applyLead','지정 완료'))
}
function applyLead(){
 const checked=new Set($$('input[name=leader]:checked').map(t=>+t.value))
 const n=counted().filter(p=>checked.has(p.id)).length
 if(n>Math.ceil(counted().length/s.k)||s.balance.cap&&n>s.balance.cap)return message('선택한 학생이 반별 인원을 넘습니다. 인원을 줄이거나 학급 수를 확인하세요.')
 if(plan()){
  const placements=s.people.filter(p=>p.fixed||checked.has(p.id)).flatMap(p=>{
   if(mandatory(p)||p.fixed&&p.fixed!==s.head)return [{id:p.id,fixed:p.fixed,lead:!!p.lead}]
   return checked.has(p.id)?[{id:p.id,fixed:s.head,lead:true}]:[]
  })
  return run({placements})
 }
 remember(true)
 for(const p of s.people){
  if(mandatory(p))continue
  if(checked.has(p.id)){p.fixed=s.head;p.lead=true}
  else if(p.lead||p.fixed===s.head){p.fixed=0;p.lead=false}
 }
 modal.close();render()
}
function chips(p,board=false){
 const list=shownTraits(p).filter(k=>!board||!['high','mid'].includes(k)).map(k=>pill(tags[k],'tag-'+k)).concat(captions(s.criteria,p).map(t=>pill(esc(t),'level-card')))
 if(destination(p))list.push(pill(destination(p)===s.head?'부장님 반 지정':'지정 반','amber'))
 for(const r of [...s.rules,...(s.planRules||[])]){
  if(p.id===r.a||p.id===r.b)list.push(pill((r.same?'함께 ':'분리 ')+esc(person(p.id===r.a?r.b:r.a).name),r.same?'':'tag-high'))
 }
 return list.join('')
}
function changes(){
 if(!lastChanges.length)return ''
 return '<div class="changes">'+icon('check')+'<div><b>이동 결과</b> · '+lastChanges.map(v=>esc(v)).join('　')+'</div>'+btn('undo','되돌리기','undo','text')+'</div>'
}

function receivedRules(){
 return s.people.flatMap(p=>[false,true].flatMap(same=>received(p,same).map(label=>
  '<div class="rule">'+pill('다른 반에서 '+(same?'함께':'분리')+' 요청',same?'':'amber')+
  '<span>'+esc(p.num+'번 '+p.name)+' ↔ '+esc(label)+'</span>'+btn('edit:'+p.id,'카드 확인','','text')+'</div>'))).join('')
}
function requestedRules(){
 return s.people.flatMap(p=>['apart','together'].flatMap(key=>(p[key+'Refs']||[]).map(ref=>
  '<div class="rule">'+(key==='together'?pill('같은 반'):pill('다른 반','amber'))+'<span>'+esc(p.name)+' · '+esc(ref)+' (수합 시 연결)</span>'+btn('edit:'+p.id,'수정','','text')+'</div>'))).join('')
}
function numberCandidates(people=s.people){
 return inputTraits(s.criteria).includes('multi')?people.filter(p=>p.tags.includes('multi')):[]
}
function requestButton(){
 const rows=numberCandidates()
 if(!rows.length)return ''
 if(head())return numberingButton()
 const pending=rows.filter(p=>p.numberFirst==null).length
 return btn('numberRequests','새 번호 확인'+(pending?' · 미확인 '+pending+'명':''),'','soft')
}
function numberRequests(people){
 if(!teacher())return
 const rows=numberCandidates(people)
 askNumbers(rows,esc,answers=>{
  if(!rows.some((p,i)=>(p.numberFirst??null)!==answers[i]))return
  remember()
  rows.forEach((p,i)=>{p.numberFirst=answers[i]})
  render()
 })
}
function numberingButton(){
 const first=s.nameNumbering?.first
 return btn('numbering',first?'외국어 1번':'외국어 이름','',first?'soft':'quiet','title="외국어 이름 번호 설정 · '+(first?'1번부터':'가나다순')+'"')
}
function numbering(){
 if(!practice&&headCopy().loading)return toast('학년 설정을 불러오는 중입니다.')
 numberingDialog(s,{dialog,esc,finish})
}
function saveNumbering(){
 const next=$('#modal.number-choices .dbody')?.numbering?.()
 if(!next)return
 modal.close()
 const current=s.nameNumbering||{first:false,overrides:{}}
 if(current.first===next.first&&JSON.stringify(current.overrides||{})===JSON.stringify(next.overrides))return
 const previousDirty=dirty
 remember(false,false)
 // A preference made before the first roster arrives must not block collection.
 if(!s.people.length)dirty=previousDirty
 s.nameNumbering=next
 boardOrder='number'
 render()
 toast(next.first?'외국어 이름에 1번부터 번호를 매깁니다.':'가나다순으로 번호를 매깁니다.')
}
function settings(){
 const fixed=s.people.filter(p=>p.fixed)
 const names=[...inputTraits(s.criteria).map(key=>tags[key]),...axes(s.criteria).map(item=>item.name)]
 const choicesPanel='<div class="grade-traits"><div class="apart"><h3>학생 특성 분산 <small>담임 입력 '+names.length+'개</small></h3>'+
  btn('configureTraits','학생 특성 선택','settings','soft')+'</div><div class="row">'+(names.map(name=>pill(esc(name))).join('')||'선택한 항목이 없습니다.')+'</div></div>'
 const numberingPanel='<div class="grade-traits"><div class="apart"><h3>새 번호 순서 <small>'+(s.nameNumbering?.first?'외국어 이름 1번부터':'가나다순')+' · 전출 예정 맨 뒤</small></h3>'+
  btn('numbering','외국어 이름 번호 설정','settings','soft')+'</div></div>'
 const school=head()?'<section class="card quick"><div class="apart"><h2>우리 학교 배정 기준</h2>'+pill(balanceItems.filter(([key])=>s.balance[key]).length+'개 선택')+'</div>'+conditions(true)+numberingPanel+choicesPanel+
  '<p class="hint">필요한 항목을 체크하세요. 균형·분산은 입력한 값이 있는 학생에게 적용합니다.'+(plan()?' 조건을 바꾸면 기존 안을 유지한 채 새 안을 만들 수 있습니다.':'')+'</p></section>'+leaderSection():''
 $('#pane').innerHTML=(head()?school:'<p class="teacher-tip">‘떨어뜨릴 학생’이나 ‘같이 둘 학생’에 다른 반 친구의 성명을 적으세요. 부장 화면에서 수합하면 상대 반에도 표시됩니다. 성명까지 같으면 2반 3번처럼 적으세요.</p>')+'<section class="card quick"><h2>함께·분리 배정</h2>'+manual.ruleComposer()+(teacher()?'<div id="receivedRules">'+receivedRules()+'</div>':'')+(teacher()?requestedRules():'')+(s.planRules||[]).map(r=>'<div class="rule">'+pill('이 안만 · '+(r.same?'함께':'분리'),'amber')+'<span>'+esc(fullname(person(r.a)))+' · '+esc(fullname(person(r.b)))+'</span></div>').join('')+s.rules.map((r,i)=>'<div class="rule">'+pill(r.same?'같은 반':'다른 반',r.same?'':'amber')+'<span>'+esc(rosterLabel(person(r.a)))+' &nbsp;·&nbsp; '+esc(rosterLabel(person(r.b)))+'</span>'+square('unrule:'+i,'조건 삭제','x')+'</div>').join('')+'</section><section class="card quick"><h2>지정 반 배정</h2><p class="hint">반이 정해진 학생을 미리 지정하세요. 학생 명단에서 개별 수정할 수도 있습니다.</p>'+(s.people.length?'<div class="rule-grid assign">'+manual.listField('assigned','학생 이름 또는 번호','여러 명은 쉼표로 구분')+'<label>지정 반<select id="fixedTo">'+choices(1)+'</select></label>'+btn('fix','지정하기','check','soft')+'</div>':'')+fixed.map(p=>'<div class="rule">'+pill(p.fixed+'반')+'<span>'+esc(rosterLabel(p))+'</span>'+square('unfix:'+p.id,'지정 해제','x')+'</div>').join('')+'</section><div class="bottom apart">'+btn('tab:0','학생 명단','back')+(s.people.length?nextButton():btn('excel','엑셀 불러오기','upload','primary'))+'</div>'
 manual.mode()
}
function batchTraits(){
 dialog('학생 특성 한 번에 입력',manual.listField('traitStudents','학생 이름 또는 번호','예) 김봄, 이여름 또는 3, 8, 12')+
  '<h3 class="sub">학생 특성 <small>여러 개 선택 가능</small></h3>'+manual.flagFields([])+
  '<div class="trait-action"><label class="row"><input type="radio" name="applyMode" value="add" checked>선택한 특성 추가</label><label class="row"><input type="radio" name="applyMode" value="remove">선택한 특성 해제</label></div>'+
  '<p class="hint">다른 특성은 그대로 둡니다.'+(['high','mid'].every(k=>inputTraits(s.criteria).includes(k))?' 생활지도 필요 상·중은 마지막에 선택한 등급으로 바뀝니다.':'')+'</p>',finish('setTraits',plan()?'변경 미리보기':'명단에 적용'))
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
  const ask=teacher()&&mode==='add'&&flags.includes('multi')?ids.filter(id=>!person(id).tags.includes('multi')):[]
  const updates=ids.map(id=>{
   if(fix)return {id,fixed:to,lead:false}
   const chosen=new Set(person(id).tags)
   for(const f of flags){
    if(mode==='remove'){chosen.delete(f);continue}
    if(f==='high')chosen.delete('mid')
    if(f==='mid')chosen.delete('high')
    chosen.add(f)
   }
   return {id,tags:[...chosen],...(!chosen.has('multi')?{numberFirst:null}:{})}
  })
  const action=fix?(to?to+'반 지정':'지정 해제'):flags.map(k=>tags[k]).join(' · ')+(mode==='remove'?' 해제':' 추가')
  if(plan())return review({kind:'batch',id:ids[0],updates,label:action+' · '+ids.map(id=>fullname(person(id))).join(', ')})
  remember(true)
  for(const update of updates)Object.assign(person(update.id),update)
  if(modal.open)modal.close()
  render()
  toast(ids.length+'명 · '+action+' 완료')
  if(ask.length)numberRequests(ask.map(person))
 }catch(e){if(fix)toast(e.message);else message(e.message)}
}
let originFocus='',compact=true, recent=[], manualCount=0, boardOrder='number', expanded=false
function cardDetail(p,no,c){
 const about=[c+'반 '+no+'번',p.name,p.sex]
 if(p.prev||p.num)about.push('기존 '+[p.prev?fmtClass(p.prev):'',p.num?p.num+'번':''].filter(Boolean).join(' '))
 if(destination(p))about.push('지정 반 · 이동 불가')
 if(s.locks[s.active][p.id])about.push('이동 고정')
 if(showTagsOnCards){
  if(showTags(p))about.push(showTags(p))
  for(const r of [...s.rules,...(s.planRules||[])])if(p.id===r.a||p.id===r.b)about.push((r.same?'함께 ':'분리 ')+person(p.id===r.a?r.b:r.a).name)
 }
 return esc(about.filter(Boolean).join('  ·  '))
}
const boardList=group=>boardRows(s,group,boardOrder)
function orderPick(){
 return '<select id="boardOrder" aria-label="카드 정렬">'+opt('number','새 번호순',boardOrder)+opt('prev','현 반·번호순',boardOrder)+opt('name','이름순',boardOrder)+'</select>'+numberingButton()
}
function lockMark(p){
 return s.locks[s.active][p.id]?'<span class="lock-mark" title="이동 고정" aria-label="이동 고정">'+icon('pin')+'</span>':''
}
function studentAttrs(p,bad){
 const i=recent.indexOf(p.id)
 return 'data-origin="'+esc(p.prev)+'" data-fixed="'+(destination(p)?'yes':'no')+'" data-name="'+esc(p.name)+'" data-person="'+p.id+'" data-act="move:'+p.id+'" class="student'+
  (originFocus&&p.prev===originFocus?' from-selected':'')+(bad.has(p.id)?' bad':'')+(destination(p)?' fixed':'')+(s.locks[s.active][p.id]?' locked':'')+(i<0?'':i<manualCount?' relocated':' adjusted')+'"'
}
function excess(t){return s.balance.cap?Math.max(0,t.n-s.balance.cap):0}
function addSpace(c,t){
 const over=excess(t)
 return btn('addTo:'+c,'<span>'+icon('plus')+'추가</span>'+(over?'<strong>'+over+'명 초과</strong>':''),'','add-space'+(over?' over-limit':''),'aria-label="'+c+'반에 학생 추가" title="여기에 학생을 놓거나 눌러서 '+c+'반에 추가하세요."')
}
const dropHint='반 상단 ＋ 칸에 놓으면 추가 · 다른 반 학생 위에 놓으면 두 학생만 교체'
function careKey(){
 if(!showTagsOnCards)return ''
 const levels=inputTraits(s.criteria).filter(key=>key==='high'||key==='mid')
 if(!s.people.some(p=>levels.some(k=>p.tags.includes(k))))return ''
 return '<span class="care-key">생활지도 필요 '+levels.map(k=>'<strong class="care-'+k+'">'+(k==='high'?'상':'중')+'</strong>').join(' · ')+'</span>'
}
function resultActions(){
 const files=practice?btn('exportInfo','엑셀 저장','download','primary'):
  btn('quickExcel','엑셀 받기','download','primary','title="수정·저장 가능한 Excel 파일 (.xlsx) · 전출 예정, 메모, 학생 특성 포함"')+
  btn('customTemplate','학교 양식','upload','soft','title="빈 엑셀·한글 양식 여러 개를 선택하거나 배정표에 끌어다 놓으세요"')+
  btn('export','양식·상세','','quiet','title="기본 제출 양식과 상세 엑셀"')
 return files+btn('print','인쇄','print','','title="인쇄 · PDF"')
}
function fitBoard(data,tabs){
 const {issues,bad,groups,summary}=data
 const count=Math.max(...summary.map(b=>b.total),1)
 const cards=groups.map((group,i)=>{
  const c=i+1, t=summary[i], lead=c===s.head
  const rows=boardList(group).map(({p,no})=>{
   const detail=cardDetail(p,no,c)
   const origin=originText(p)
   return '<button type="button" '+studentAttrs(p,bad)+' data-detail="'+detail+'" aria-label="'+detail+'">'+
     '<span class="num">'+no+'</span><span class="identity'+(p.name.length>=4?' long-name':'')+'">'+nameBadge(p,showTagsOnCards,s.criteria)+lockMark(p)+'</span>'+
     (p.prev?'<small class="origin" title="출신 '+esc(roomName(p))+'">'+esc(origin)+'</small>':'')+(showTagsOnCards?shortFlags(s,p,destination(p),person):'')+'</button>'
  }).join('')
  return '<section data-target="'+c+'" aria-label="'+c+'반" class="classcard '+(lead?'leaderClass ':'')+(excess(t)?'over-cap':'')+'">'+
   '<div class="drop-header" data-add><button class="class-head" data-act="focus:'+c+'" title="'+c+'반 크게 보기"><span class="class-title"><b>'+(lead?'★ ':'')+c+'반</b><strong>'+t.n+'명'+(t.out&&s.balance.ignoreOut?' +'+t.out:'')+'</strong></span>'+
   '<span class="ratios">'+(originFocus?esc(fmtClass(originFocus))+' 출신 '+group.filter(p=>p.prev===originFocus).length+'명':'남 '+t.m+' · 여 '+t.f+(t.u?' · 기타 '+t.u:''))+'</span>'+ratioBar(t)+'</button>'+addSpace(c,t)+'</div>'+
   '<div class="kids">'+rows+'</div></section>'
 }).join('')
 const totals=stats(s.people),out=s.people.length-counted().length
 const origins=[...new Set(s.people.map(p=>p.prev).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}))
 const originPicker='<select id="originFocus" aria-label="출신 반 강조">'+opt('','출신 반 전체',originFocus)+origins.map(v=>opt(v,fmtClass(v),originFocus)).join('')+'</select>'
 const info=issues.length?issues.join(' '):originFocus?fmtClass(originFocus)+' 출신 '+s.people.filter(p=>p.prev===originFocus).length+'명 강조 · 전출 포함':dropHint
 const jumps=summary.map((b,i)=>btn('jump:'+(i+1),(i+1)+'반','','','data-add data-target="'+(i+1)+'"')).join('')
 const countLabel=out?'전체 '+totals.n+'명 · 배정 '+(totals.n-out)+'명 + 전출 '+out+'명':'전체 '+totals.n+'명'
 const status=btn('quickRules','조건 추가','plus','soft')+btn('report',data.provisional?'임시 배정 · 통계':issues.length?'통계 · 확인':'배정 통계','chart',issues.length?'danger':'')
 $('#pane').innerHTML='<div class="matrix-tools">'+
   '<div class="matrix-options"><div class="group"><button class="active" aria-pressed="true">'+icon('grid')+'한 화면</button>'+btn('layout','큰 카드')+'</div>'+
   btn('expand',expanded?'메뉴 보기':'표만 보기','','soft','aria-pressed="'+expanded+'"')+orderPick()+btn('toggleTags',showTagsOnCards?'조건 숨기기':'조건 보기','','quiet')+'</div>'+
   '<div class="board-actions"><div class="group">'+historyBtn()+'</div>'+status+resultActions()+'</div></div>'+
   tabs+'<div class="board-label">'+originPicker+(practice?pill('연습용','amber'):s.demo?pill('예시','amber'):'')+'<b>'+countLabel+'</b>'+careKey()+
   '<span class="board-readout'+(issues.length?' danger':'')+'" data-default="'+esc(info)+'">'+esc(info)+'</span>'+
   (lastChanges.length?btn('changes','이동 결과 '+lastChanges.length+'명','check','text'):'')+'</div>'+
   '<div class="jump">'+jumps+'</div><div class="board matrix'+(expanded?' expanded':'')+'" style="--cols:'+s.k+';--rows:'+count+'">'+cards+'</div>'
}
function statistics(playTour=false){
 if(practice&&s.showcase){
  dialog((tour?'5 / 5　배정 통계':'배정 통계 시연')+' · '+planLabel(s),dashboard(s,true),
   '<button type="button" class="soft" id="playStats" aria-pressed="false">자동 재생</button>'+
   '<span id="statsPosition" aria-live="polite"></span>'+
   '<button type="button" id="nextStats">다음'+icon('next')+'</button>'+
   btn('cancel','배정표 보기','grid','primary'),'review-stats stats-show')
  return presentStatistics(playTour===true)
 }
 dialog('배정 통계 · '+planLabel(s),dashboard(s),
  compareButton()+btn('statsExcel','통계 엑셀 받기','download','soft',practice?'disabled':'')+btn('statsPrint','통계 인쇄','print')+btn('cancel','닫기','','primary'),'review-stats')
}
function presentStatistics(playTour){
 const pages=$$('.stats-show [data-screen]'),tabs=$$('.stats-show [data-stats-tab]')
 const play=$('#playStats')
 const presenter=presentation.createPresenter(modal)
 let index=0,playing=false
 function display(i){
  index=i%pages.length
  pages.forEach((page,j)=>page.hidden=j!==index)
  tabs.forEach((tab,j)=>tab.setAttribute('aria-pressed',j===index))
  $('#statsPosition').textContent=(index+1)+' / '+pages.length
  modal.scrollTop=0
 }
 function autoplay(on){
  presenter.stop()
  playing=on
  play.setAttribute('aria-pressed',String(on))
  play.textContent=on?'일시 정지':'자동 재생'
  if(on)advance()
 }
 function advance(){
  const next=(index+1)%pages.length
  presenter.show(presentation.statCue(tabs[index].textContent,next),ready=>{
   if(!ready||!modal.open)return autoplay(false)
   display(next)
   advance()
  })
 }
 tabs.forEach((tab,i)=>tab.onclick=()=>{autoplay(false);display(i)})
 $('#nextStats').onclick=()=>{autoplay(false);display(index+1)}
 play.onclick=()=>autoplay(!playing)
 const pause=()=>{if(document.hidden)autoplay(false)}
 document.addEventListener('visibilitychange',pause)
 modal.addEventListener('close',()=>{
  presenter.stop()
  document.removeEventListener('visibilitychange',pause)
 },{once:true})
 display(0)
 if(playTour)autoplay(true)
}
function results(){
 const data=inspectResult(s,plan())
 const {issues,bad,groups,summary,size,gender,score}=data
 const tabs=planBar()
 if(compact&&!focusClass)return fitBoard(data,tabs)
 const strip=summary.map((b,i)=>btn('focus:'+(i+1),'<b>'+(s.head===i+1?'★ ':'')+(i+1)+'반</b><strong>'+b.n+'명</strong><small>남 '+b.m+' · 여 '+b.f+'</small>'+(b.out?'<small>+ 전출 '+b.out+'명</small>':''),'',focusClass===i+1?'selected':'','data-add data-target="'+(i+1)+'"')).join('')
 const cards=groups.map((group,i)=>{
  const c=i+1
  if(focusClass&&focusClass!==c)return ''
  const t=summary[i]
  const numberedGroup=boardList(group)
  const items=numberedGroup.map(({p,no})=>{
   const labels=showTagsOnCards?chips(p,true):''
   return '<button '+studentAttrs(p,bad)+' aria-label="'+cardDetail(p,no,c)+'"><span class="identity"><span class="num">'+no+'번</span>'+nameBadge(p,showTagsOnCards,s.criteria)+lockMark(p)+'<small class="origin" title="출신 '+esc(roomName(p))+'">'+esc(originText(p))+'</small>'+icon('next')+'</span>'+(labels?'<span class="flags">'+labels+'</span>':'')+'</button>'
  }).join('')
  return '<section class="classcard '+(c===s.head?'leaderClass':'')+'" data-target="'+c+'"><div class="drop-header" data-add><div class="apart"><h2>'+c+'반 '+(c===s.head?pill('부장님','amber'):'')+' <small>'+t.n+'명'+(t.out?' · 전출 '+t.out+'명':'')+'</small></h2><span>남 '+t.m+' · 여 '+t.f+(t.u?' · 미입력 '+t.u:'')+'</span></div>'+addSpace(c,t)+'</div>'+(t.avg===null?'':'<div class="average">평균 점수 '+avg(t.avg)+'</div>')+'<div class="kids">'+(items||'<p class="hint">위의 ＋ 칸에 학생을 놓으세요.</p>')+'</div></section>'
 }).join('')
 $('#pane').innerHTML='<div class="result-tools">'+tabs+'<div class="row">'+resultActions()+'</div></div><section class="card overview"><div class="apart"><h2>학급별 현황</h2><div class="row gaps">최대 차이 &nbsp; 인원 '+size+'명 &nbsp; 성별 '+gender+'명'+(s.people.some(p=>p.score!==null)?' &nbsp; 평균 '+avg(score)+'점':'')+btn('report','배정 통계','chart','soft')+'</div></div><div class="strip">'+strip+'</div>'+(issues.length?'<div class="warnings">'+issues.map(esc).join('<br>')+'</div>':'<div class="ok">'+icon('check')+' 인원과 필수 배정 조건을 모두 충족했습니다.</div>')+'</section><div class="apart board-top"><div>'+btn('fit','한 화면','grid')+btn('quickRules','조건 추가','plus','soft')+btn('focus:0','전체 큰 카드','users',focusClass?'':'soft')+orderPick()+btn('toggleTags',showTagsOnCards?'학생 조건 숨기기':'학생 조건 보기','','quiet')+'</div>'+careKey()+'<span>'+dropHint+'</span></div>'+changes()+'<div class="board '+(focusClass?'single':'')+'">'+cards+'</div>'
}
function correctRef(i){
 const {id,ref,same}=resolveApart(s,false)[i],p=person(id)
 const list=s.people.filter(q=>q.prev&&parseInt(q.prev)!==parseInt(p.prev)&&parseInt(q.grade)===parseInt(p.grade)).sort(order)
 if(!list.length)return toast('다른 반 학생을 수합한 후 선택하세요.')
 dialog('다른 반 학생 찾기','<p>'+esc(fullname(p))+' · '+(same?'함께 ':'분리 ')+esc(ref)+'</p><div class="pin-fields"><label>이름이나 출신 반으로 검색<input data-find="refPick'+i+'" autocomplete="off"></label>'+
  '<label>연결할 학생<select id="refPick'+i+'">'+opt(0,'학생을 선택하세요',0)+list.map(v=>opt(v.id,fullname(v))).join('')+'</select></label></div>',finish('connectRef:'+i,'연결'))
}
function dropRef(i){
 const {id,ref,same}=resolveApart(s,false)[i]
 if(!confirm(fullname(person(id))+' · '+ref+' 학생과의 '+(same?'함께':'분리')+' 조건을 삭제할까요?'))return
 remember()
 const prop=same?'togetherRefs':'apartRefs'
 person(id)[prop]=person(id)[prop].filter(v=>v!==ref)
 render()
}
function connectRef(i){
 if(!head())return
 const id=Number($('#refPick'+i)?.value)
 if(!id)return message('출신 반과 번호를 선택하세요.')
 try{
  const next=structuredClone(s)
  chooseReference(next,resolveApart(next,false)[i],id)
  const revised=next.plans.length?reassign(next):next
  remember();s=revised;if(modal.open)modal.close();render()
  toast(fullname(person(id))+' 학생에게 조건을 연결했습니다.')
 }catch(e){message(e.message)}
}
function run(preset={}){
 if(!head())return
 if(!s.people.length)return go(0)
 // A conflict can leave an older plan visible while a newer room waits.
 // Do not silently bypass a mandatory placement or a cross-class request.
 if(!practice&&!s.demo&&s.source&&pendingRooms().some(item=>
  item.state.people.some(p=>mandatory(p)||p.togetherRefs?.length))){
  go(0)
  return toast('함께 배정이나 부장님 반 필수 조건이 있는 반의 새 저장본이 있습니다. ‘최신 저장본 반영’ 후 배정하세요.')
 }
 if(!plan()&&!s.head&&s.people.some(p=>requiresHead(s,p))){
  go(1)
  $('#head').focus()
  return toast('부장님 반 필수 학생이 있습니다. 배정 조건에서 부장님 반을 먼저 선택하세요.')
 }
 let pending
 try{pending=resolveApart(s,!plan())}catch(e){return toast(e.message)}
 if(pending.length){
  const rooms=new Set(s.people.map(p=>parseInt(p.prev)))
  if(!s.source||pending.some(p=>p.matches.length||rooms.has(parseInt(p.ref)))){
   go(0);return toast('수합한 반의 함께·분리 조건 중 연결되지 않은 학생을 먼저 확인하세요.')
  }
  if(!confirm('아직 상대 학생을 찾지 못한 함께·분리 조건 '+pending.length+'건은 대기 중입니다. 수합된 학생만 임시 배정할까요? 나머지 반을 반영한 뒤 다시 배정하세요.'))return go(0)
 }
 if(practice&&!plan()){
  const {n,need,short}=capacity(s)
  if(short&&need<=60){
   dialog('연습 명단의 정원을 조정해 보세요','<p>배정할 학생은 <b>'+n+'명</b>입니다. 현재 '+s.k+'개 반에 반마다 '+s.balance.cap+'명씩 총 '+s.k*s.balance.cap+'명까지 들어갑니다.</p>'+
    '<p>가상 명단에서만 반별 정원을 '+need+'명으로 늘릴 수 있습니다. 학급 수를 바꾸려면 조건 수정을 누르세요.</p>',
    btn('conditions','조건 수정')+btn('practiceFit',need+'명으로 맞춰 배정','play','primary'))
   return
  }
 }
 if(!practice&&!s.demo&&(inbox.message||inbox.failures.length||inbox.items.some(r=>r.notice))&&!confirm('확인이 필요한 입력이나 학급이 있습니다. 현재 수합한 학생과 유효한 조건만으로 배정할까요?'))return go(0)
 if(!practice&&!s.demo&&pendingRooms().length&&!confirm('반영 대기 중인 저장본이 있습니다. 현재 명단으로 배정할까요?'))return go(0)
 if(plan())return planDialog(s,{dialog,btn,opt,esc,fullname,message},preset||{})
 try{
  const p=allocate(s)
  remember(false,false)
  addPlan(s,p)
  go(2)
 }catch(e){dialog('배정 조건을 확인해 주세요','<p>'+esc(e.message)+'</p>',btn('cancel','닫기')+btn('conditions','조건 수정','settings','primary'))}
}
function moveWithRebalance(id,c){
 const p=person(id)
 if(!p||c===plan()[id]||!c)return
 if(destination(p))return toast('지정 반을 바꾸려면 배정 조건에서 지정을 해제하세요.')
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
 const others=s.people.filter(p=>plan()[p.id]!==c&&!destination(p)).sort((a,b)=>plan()[a.id]-plan()[b.id]||order(a,b))
 if(!others.length)return toast('다른 반에서 추가할 수 있는 학생이 없습니다.')
 dialog(c+'반에 학생 추가','<label>옮길 학생<select id="incoming">'+opt(0,'학생 선택',0)+others.map(p=>opt(p.id,plan()[p.id]+'반 · '+fullname(p))).join('')+'</select></label><p class="hint">선택한 학생만 이동합니다. 정원이 넘으면 반 위에 초과 인원을 표시합니다.</p>',finish('include:'+c,'추가'))
}
function moveDialog(id){
 const p=person(id),locked=s.locks[s.active]?.[id]
 dialog('학생 이동','<div class="apart"><h3>'+esc(fullname(p))+'</h3>'+btn('edit:'+id,'학생 수정','edit')+btn('quickRules:'+id,'조건 추가','plus','soft')+'</div><div class="row compact">'+lockMark(p)+chips(p)+'</div><p>현재 '+plan()[id]+'반'+(destination(p)?' · 배정 조건에서 지정을 해제한 뒤 이동할 수 있습니다.':'')+'</p>'+
 (destination(p)?'':'<div class="formgrid"><label>이동할 반<select id="to">'+choices(plan()[id],'선택해 주세요')+'</select></label><label>이동 방법<select id="partner"><option value="">이 학생만 추가</option></select></label></div><p class="hint">두 학생만 바꾸려면 이동할 반을 선택한 뒤 교체할 학생을 고르세요.</p>')+
 (!destination(p)&&s.head&&s.head!==plan()[id]?btn('toHead:'+id,'부장님 반('+s.head+'반)에 추가','right','soft leadtools'):''),
 (locked?btn('unlock:'+id,'이동 고정 해제','','text left'):'')+(destination(p)?btn('cancel','닫기'):finish('transfer:'+id,'적용')))
}
const cancelBoardDrag=enableBoard(view,place,(id,c,partner)=>excess(editPlacement(s,id,c,partner).summary[c-1]))
// File drops on a result board are school forms. Keep roster imports on
// the roster screen and leave internal pointer-based card moves alone.
function templateTarget(){
 if(!canUse('customTemplate'))return null
 return modal.open?$('#templateEditor')||modal.querySelector('[data-act=customTemplate]'):
  tab===2?view.querySelector('[data-act=customTemplate]'):null
}
function clearDrag(){
 for(const el of $$('.over,.template-drag'))el.classList.remove('over','template-drag')
}
document.ondragover=e=>{
 if(!e.dataTransfer.types.includes('Files'))return
 e.preventDefault()
 const target=templateTarget()
 if(target){
  e.dataTransfer.dropEffect='copy'
  const zone=modal.open?target:view
  zone.classList.add('template-drag')
 }else if(!modal.open&&!practice)$('#drop')?.classList.add('over')
}
document.ondragleave=e=>{if(!e.relatedTarget)clearDrag()}
document.addEventListener('dragend',clearDrag)
window.addEventListener('blur',clearDrag)
document.ondrop=async e=>{
 e.preventDefault();clearDrag()
 if(practice||role==='home'||!e.dataTransfer.files.length)return
 const files=[...e.dataTransfer.files]
 const target=templateTarget()
 if(target&&(modal.open||!files.every(f=>/\.json$/i.test(f.name)))){
  if(modal.dataset.busy)return
  if(target.id==='templateEditor')return target.pickFiles(files)
  return customTemplate(files)
 }
 if(modal.open)return
 if(files.some(f=>/\.json$/i.test(f.name))){
  if(head())gather(files)
  else if(files.length===1)load(files[0])
  else toast('우리 반 파일 한 개만 열 수 있습니다.')
 }else readFiles(files)
}
const colName=n=>n>=26?colName(Math.floor(n/26)-1)+String.fromCharCode(65+n%26):String.fromCharCode(65+n)
function readFiles(files){
 if(practice||role==='home'||!files.length)return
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
   const sections=tables(sh.data,s.criteria)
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
  dialog('불러올 명단 확인','<div id="sheetbar"></div><div id="mapping"></div><div id="preview"></div>'+(data.errors.length?'<p class="warnings">'+data.errors.map(esc).join('<br>')+'</p>':'')+(s.people.length?'<label class="row">기존 명단 처리<select id="merge"><option value="add">기존 명단에 추가</option><option value="replace" '+(s.demo?'selected':'')+'>새 명단으로 교체</option></select></label>':'')+'<p class="hint">선택한 열만 가져옵니다. 학생 특성은 O, 1, 해당 등으로 표시하세요. 빈칸, X, 0은 제외합니다.</p>',btn('cancel','취소')+btn('import','명단 적용','','primary'),'wide workbook-import')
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
 const extra=axes(s.criteria).map(item=>[item.key,axisHeading(item)])
 const pos=(k,t,min)=>'<label>'+t+'<input id="'+k+'" type="number" value="'+sh[k]+'" min="'+min+'" max="'+sh.data.length+'"></label>'
 $('#mapping').innerHTML=rawView(sh)+'<div class="maptop">'+pos('header','제목 행 (없으면 0)',0)+pos('first','학생 시작 행',1)+pos('last','마지막 행',1)+'<label>빈 기존 반 채우기<input id="fallback" placeholder="예) 1반" value="'+esc(sh.fallback)+'"></label></div><div class="mapcols">'+Object.entries(fields).concat(extra).filter(([k])=>inputField(s.criteria,k)).map(([k,label],i)=>(i===9?'</div><details '+''+'><summary>특성·조건 열 연결</summary><div class="mapcols">':'')+'<label>'+esc(label)+(k==='name'?' *':'')+'<select data-column="'+k+'">'+opt('','사용 안 함',sh.map[k])+Array.from({length:sh.width},(_,i)=>opt(i,colName(i)+' · '+(sh.data[sh.header-1]?.[i]||sh.data[sh.first-1]?.[i]||'빈 열').slice(0,24),sh.map[k])).join('')+'</select></label>').join('')+'</div></details>'
 preview()
}
function validateSheet(sh){
 if(!(Number.isInteger(sh.first)&&Number.isInteger(sh.last)&&sh.first>=1&&sh.last>=sh.first&&sh.last<=sh.data.length))return '학생 행 범위를 확인하세요.'
 if(sh.map.name===undefined)return '이름에 해당하는 열을 선택하세요.'
 if(new Set(Object.values(sh.map)).size!==Object.values(sh.map).length)return '같은 열을 두 번 선택했습니다. 열 연결을 확인하세요.'
}
function importRows(sh){
 const parsed=parseRows(sh,s.criteria)
 for(const row of parsed.rows){
  const shown=shownTraits(row)
  if(shown.length!==row.tags.length)parsed.warnings.unselected=(parsed.warnings.unselected||0)+1
  row.tags=shown
 }
 if(teacher())for(const row of parsed.rows){
  row.grade ||= s.room.grade
  row.prev ||= s.room.prev
 }
 return parsed
}
const occupiedRooms=replace=>new Set(replace?[]:s.people.map(roomName))
function preview(){
 const sh=imports[which],problem=validateSheet(sh)
 const current=importRows({...sh,first:Math.max(1,sh.first),last:Math.min(sh.data.length,sh.last)})
 const {rows,warnings:w}=current
 const selected=[],rankedRooms=new Set()
 let invalid=0
 for(const sheet of imports){
  if(!sheet.use||validateSheet(sheet))continue
  const data=sheet===sh?current:importRows(sheet)
  selected.push(...data.rows)
  invalid+=data.warnings.rank
  if(sheet.map.rank!==undefined)for(const row of data.rows)rankedRooms.add(roomName(row))
 }
 const n=selected.length
 const warnings=[problem,w.mark,w.unselected?'선택하지 않은 학생 특성은 가져오지 않습니다. ('+w.unselected+'명)':'',sh.use?'':'현재 시트는 선택하지 않았습니다.',w.noName?'이름 없는 행 '+w.noName+'개 제외':'',w.skip?'제목·합계 '+w.skip+'개 제외':'',w.sex?'성별 확인 필요 '+w.sex+'명':'',w.score?'숫자가 아닌 점수 '+w.score+'개':''].filter(Boolean)
 // A classroom can span sheets. Only warn for classrooms with a mapped rank column.
 if(invalid)warnings.push('숫자가 아닌 순위 '+invalid+'개')
 if(rankedRooms.size){
  const copies=selected.filter(row=>rankedRooms.has(roomName(row))).map(row=>({...row}))
  const {discardedOccupied,discardedIncomplete,tieGroups,tieStudents}=settleRanks(copies,roomName,occupiedRooms($('#merge')?.value==='replace'))
  if(discardedOccupied)warnings.push('기존 명단이 있어 순위 열은 가져오지 않았습니다. 가져온 뒤 ‘순위 입력’에서 정해 주세요.')
  if(discardedIncomplete)warnings.push('순위가 빈 학생이 있어 그 반의 순위 열은 가져오지 않았습니다.')
  if(tieGroups)warnings.push('동점 '+tieGroups+'그룹('+tieStudents+'명)은 기존 번호순으로 임시 배치했습니다. ‘순위 입력’에서 확인하세요.')
 }
 const columns=[...manualFields]
 if(rows.some(row=>row.rank))columns.splice(columns.indexOf('score')+1,0,'rank')
 const extra=[['apart','분리'],['together','함께'],['destination','지정 반']].filter(([k])=>rows.some(p=>p[k]))
 if(teacher()&&rows.some(p=>!p.num))warnings.push('빈 번호는 사용하지 않은 번호로 순서대로 채웁니다.')
 $('#preview').innerHTML='<div class="apart"><b>미리보기 · '+rows.length+'명</b><small>선택 합계 '+n+'명</small></div>'+(warnings.length?'<div class="warnings">'+warnings.map(esc).join(' · ')+'</div>':'')+'<div class="scroll mini"><table><thead><tr>'+[...columns.map(k=>k==='rank'?'학급 순위':fields[k]),'학생 특성',...extra.map(x=>x[1])].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(0,100).map(r=>'<tr>'+[...columns.map(k=>r[k]),showTags(r),...extra.map(x=>r[x[0]])].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(rows.length>100?'<small>앞 100명을 표시하고 전체를 가져옵니다.</small>':'')
 $('#error').hidden=true
 $('[data-act="import"]').textContent=n+'명 가져오기'
}
function applyImport(){
 const rows=[]
 for(const [i,sh] of imports.entries()){
  if(!sh.use)continue
  const problem=validateSheet(sh),result=problem?null:importRows(sh)
  if(problem||result.warnings.mark||!result.rows.length){which=i;mapUI();return message(sh.title+' · '+(problem||result.warnings.mark||'이름이 있는 행이 없습니다.'))}
  rows.push(...result.rows)
 }
 if(!rows.length)return message('가져올 시트를 체크해 주세요.')
 if(teacher()&&rows.some(row=>roomName(row)!==roomName(s.room)))return message(roomName(s.room)+'만 선택하세요. 다른 반 명단이 포함되어 있습니다.')
 const replace=$('#merge')?.value==='replace'
 if(rows.length+(replace?0:s.people.length)>3000)return message('한 작업당 3,000명까지 가능합니다. 시트와 범위를 확인해 주세요.')
 if(replace&&!s.demo&&!confirm(savedCounts(s).length?'명단을 교체하면 모든 학급 수의 배정안도 초기화됩니다. 교체할까요?':'기존 학생 명단과 조건을 교체할까요?'))return
 if(!replace&&s.demo&&!confirm('예시 학생이 포함됩니다. 예시 명단에 추가할까요?'))return
 const seen=new Set((replace?[]:s.people).map(fullname))
 let dup=0
 for(const p of rows){if(seen.has(fullname(p)))dup++;seen.add(fullname(p))}
 if(dup&&!confirm('이름과 학년·반·번호가 같은 행이 '+dup+'개 있습니다. 중복을 포함해 가져올까요?'))return
 let incoming
 try{
  settleRanks(rows,roomName,occupiedRooms(replace))
  incoming=importClassRows(replace?[]:s.people,replace?[]:s.rules,rows,serial,s.k,teacher())
  if(teacher())for(const key of ['apart','together']){
   confirmOtherClass(incoming.people.slice(-rows.length).flatMap(p=>p[key+'Refs']||[]),[],undefined,key)
  }
 }
 catch(e){return message(e.message)}
 remember(true)
 if(replace){s.head=0;delete s.planSets;if(s.nameNumbering)s.nameNumbering.overrides={}}
 s.demo=false
 s.people=incoming.people;s.rules=incoming.rules;syncIds()
 const ranked=rows.filter(p=>p.rank).length
 modal.close();go(0);toast(rows.length+'명을 불러왔습니다.'+(ranked?' · 학급 순위 '+ranked+'명':''))
 if(teacher())numberRequests(incoming.people.slice(-rows.length))
}
async function openExcel(){
 if(!window.XLSX)await new Promise((resolve,reject)=>{
  const tag=document.createElement('script')
  tag.onload=resolve;tag.onerror=()=>reject(Error('엑셀 저장 기능을 열지 못했습니다. 새로고침 전 작업을 저장해 주세요.'))
  tag.src='./vendor/xlsx.js';document.head.append(tag)
 })
 if(!window.XLSX?.CFB)throw Error('엑셀 저장 기능을 열지 못했습니다. 다시 시도해 주세요.')
 return window.XLSX
}
async function workbook(kind,options={}){
 if(practice||!(teacher()||head()))return
 const result=kind==='result'||kind==='stats',roster=kind==='roster'
 if(result&&(!head()||!plan()))return
 const prefix=result?submissionWarning():''
 if(prefix===null)return
 const token=session
 try{
  // Keep the exported rows and their numbers from the same snapshot, even
  // when a teacher saves a change while the workbook library is loading.
  const state=roster&&teacher()?draftRoster({state:s,editor:drafts.editor()}).state:structuredClone(s)
  const progress=roster&&head()?progressRows():null
  if(roster&&!state.people.length&&!progress?.length)return message('먼저 학생 명단을 입력해 주세요.')
  const X=await openExcel()
  if(token!==session)return
  const {bytes,filename,type}=excelFile(X,state,kind,{...options,progress,review:!!prefix})
  downloadForm(bytes,filename,type)
  if(modal.open&&(!roster||modal.matches('.file-menu')))modal.close()
  toast(filename+' · 엑셀에서 열어 수정하고 저장할 수 있어요.')
 }catch(e){if(token===session)message(e.message)}
}
const customButton=()=>btn('customTemplate','우리 학교 양식 불러오기 · 엑셀·한글','upload','soft template-link',practice?'disabled':'')
const remarkChoices=prefix=>'<div class="row"><label class="row"><input type="checkbox" id="'+prefix+'Notes" checked> 메모 포함</label>'+
 '<label class="row"><input type="checkbox" id="'+prefix+'Traits" checked> 학생 특성·분류 포함</label></div>'
function exportDialog(){
 dialog('엑셀로 저장','<div class="form-choice"><div><b>제출용 엑셀</b><small>이전 반·진급 반 기준 양식, 반별 배정표, 명렬표</small></div>'+btn('schoolForms','양식 선택','next','soft')+'</div>'+customButton()+'<p>현재 '+planLabel(s)+'의 전체 배정표, 반별 현황, 각 반 명단을 시트로 나눠 저장합니다.</p>'+
  '<div class="form-privacy"><b>일반 엑셀 참고사항</b><span>전출 예정은 항상 표시합니다.</span>'+remarkChoices('result')+
  '<small>전체 배정표와 각 반 명단에 포함됩니다. 공유 전에 학생별 메모와 특성을 확인해 주세요.</small></div>'+
  '<label class="row"><input type="checkbox" id="includeDetails"> 점수·순위, 선택한 항목별 열과 상세 통계 포함하기</label><p class="hint">엑셀 파일에는 학생 이름이 그대로 들어 있어요. 저장한 뒤 엑셀이나 한셀의 암호 설정(통합 문서 보호) 기능으로 암호를 걸고, 공용 PC에서는 저장한 파일을 쓴 뒤 지워 주세요. 이 화면에서 암호를 걸어 주는 기능은 아직 없어요.</p>',practice?btn('cancel','닫기'):finish('xlsx','엑셀 받기 (.xlsx)'))
}
// The official forms have their own privacy controls. The general workbook's
// "include details" checkbox must never carry over into a submission file.
const formKinds=['old','next','matrix','list']
function schoolForms(){
 const year=Number(s.source?.year||scope.year)+1||2027
 const grade=Number(s.people.find(p=>p.grade)?.grade?.replace(/학년$/,''))||Number(scope.grade)||5
 const rooms=[...new Set(s.people.map(p=>Number(p.prev?.replace(/반$/,''))).filter(n=>n>0&&n<=12))].sort((a,b)=>a-b)
 const count=s.people.filter(p=>p.tags.includes('out')).length
 const unknown=s.people.filter(p=>!p.sex).length
 const choice=(i,label,hint)=>'<button type="button" class="form-option" data-act="saveForm:'+i+'" '+(practice?'disabled':'')+'><span><b>'+label+'</b><small>'+hint+'</small></span>'+icon('download')+'</button>'
 const line='<div class="form-meta"><label>진급 학년도<input type="number" id="formYear" min="2000" max="2199" value="'+year+'"></label>'+
  '<label>기존 학년<select id="formGrade">'+grades(grade)+'</select></label><label>진급 학년<select id="nextGrade">'+grades(grade===6?1:grade+1)+'</select></label></div>'
 const list='<div class="form-list">'+choice(1,'진급 반 기준','새 번호순 · 출신 반과 기존 번호')+choice(0,'이전 반 기준','기존 번호순 · 진급 반과 새 번호')+
  choice(2,'반별 배정표',s.k+'개 반을 가로로 나란히')+choice(3,'학생 명렬표','기존 반 · 성명 · 성별 · 참고사항 선택')+'</div>'+
  '<label class="form-roster">명렬표 출력 범위<select id="formRoom">'+opt('','전체 · 반별 시트','')+rooms.map(c=>opt(c,c+'반')).join('')+'</select></label>'
 const privacy='<div class="form-privacy"><b>지도 참고사항</b><span>전출 예정 '+count+'명은 빨간 글씨로 표시합니다.</span>'+
  remarkChoices('form')+
  '<label class="row"><input type="checkbox" id="formListRemarks" checked> 학생 명렬표에도 참고사항 열 추가</label>'+
  '<small>명렬표가 기존 세 열만 필요한 경우 마지막 체크를 해제하세요. 공유 전 참고사항을 확인하고 파일에 암호를 설정해 주세요.</small></div>'
 dialog('제출용 엑셀','<p>현재 <b>'+planLabel(s)+' · '+s.people.length+'명</b>　'+(practice?'연습에서는 파일을 저장할 수 없어요.':'원하는 양식을 누르면 각각 저장됩니다.')+'</p>'+line+privacy+
  (unknown?'<p class="warnings">성별 미입력 '+unknown+'명은 진급 양식의 남녀 합계에서 빠집니다.</p>':'')+
  list+customButton()+'<p class="hint" id="formStatus" role="status"></p>',btn(practice?'exportInfo':'export','일반 엑셀로 돌아가기','','text')+btn('cancel','닫기'),'school-forms')
 const update=()=>{
  const y=Number($('#formYear').value)
  $('[data-act="saveForm:1"] b').textContent=(y>=2000?y+'년 ':'')+'진급 반 기준 · '+$('#nextGrade').value+'학년 '+s.k+'개 반'
  $('[data-act="saveForm:0"] b').textContent=(y>2000?y-1+'년 ':'')+'이전 반 기준 · '+$('#formGrade').value+'학년 '+rooms.length+'개 반'
  $('#formStatus').textContent=''
 }
 $('#formGrade').onchange=()=>{$('#nextGrade').value=+$('#formGrade').value%6+1;update()}
 $('#nextGrade').onchange=update
 $('#formYear').oninput=update
 update()
}
function submissionWarning(snapshot=s){
 const issues=inspectResult(snapshot,snapshot.plans[snapshot.active]).issues,pending=snapshot.source&&inbox.items.some(item=>snapshot.submissions?.[keyFor(item.room)]!==item.revision)
 if(!issues.length&&!pending)return ''
 return confirm((pending?'최신 저장본이 반영되지 않은 반이 있습니다. ':'')+(issues.length?'배정 조건 경고가 '+issues.length+'건 있습니다. ':'')+'현재 안을 검토용으로 저장할까요?')?'검토용_':null
}
function downloadForm(bytes,filename,type){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([bytes],{type}))
 link.download=type===excelMime?excelName(filename):filename
 link.hidden=true
 document.body.append(link)
 try{link.click()}finally{
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
}
async function customTemplate(files){
 const source=templateTarget()
 if(!source||source.id==='templateEditor')return
 const year=Number($('#formYear')?.value)||Number(s.source?.year||scope.year)+1
 const grade=Number($('#formGrade')?.value)||parseInt(s.people.find(p=>p.grade)?.grade)||Number(scope.grade)||5
 const nextGrade=Number($('#nextGrade')?.value)||grade%6+1
 // Keep the chosen plan, its numbering and the preview together for the whole batch.
 const token=session,snapshot=structuredClone(s)
 try{
  const {templateDialog}=await import('./template-ui.js')
  if(token!==session||source!==templateTarget())return
  templateDialog({s:snapshot,year,grade,nextGrade,config:firebase,auth:headAuth,shared:sharedPc(),dialog,btn,opt,esc,openExcel,showWarning:()=>submissionWarning(snapshot),download:downloadForm})
  if(files)await $('#templateEditor').pickFiles(files)
 }catch(e){
  if(token===session)message('학교 양식 화면을 열지 못했습니다. 연결 상태를 확인한 뒤 다시 시도하세요.')
 }
}
function saveForm(i){
 if(practice||!head()||!plan()||!formKinds[i])return
 return lockTask('saveForm:'+i,async()=>{
  const opts={kind:formKinds[i],year:$('#formYear').value,grade:$('#formGrade').value,nextGrade:$('#nextGrade').value,
   notes:$('#formNotes').checked,traits:$('#formTraits').checked,listRemarks:$('#formListRemarks').checked,room:$('#formRoom').value}
  const status=$('#formStatus'),token=session,snapshot=structuredClone(s)
  status.textContent=''
  const prefix=submissionWarning()
  if(prefix===null)return
  const [X,{submissionFile}]=await Promise.all([openExcel(),import('./school-forms.js')])
  if(!status.isConnected||token!==session||!modal.open)return
  const {filename,bytes}=submissionFile(X,snapshot,opts)
  downloadForm(bytes,prefix+filename,excelMime)
  status.textContent='다운로드 · '+prefix+filename
 })
}
function printPlan(){
 dialog('배정 결과표 출력 · '+planLabel(s),'<div class="pin-fields"><label>출력할 자료<select id="printType">'+opt('all','학년 전체 배정표 · 이름과 출신 반')+opt('rooms','전체 반별 명단 · 한 반씩 인쇄')+opt('stats','반별 통계와 조건별 인원')+Array.from({length:s.k},(_,i)=>opt(i+1,(i+1)+'반 명단')).join('')+'</select></label><p class="hint">인쇄 창에서 용지를 A4로 선택하세요. PDF로 저장할 수도 있습니다. 반별 명단에는 성별과 기존 학급 정보가 포함됩니다. PDF로 저장한 파일에도 학생 이름이 들어 있어요.</p></div>',finish('doPrint','인쇄 · PDF'))
}
function output(type){
 if(inspectResult(s,plan()).issues.length&&!confirm('조건 경고가 있습니다. 검토용으로 인쇄할까요?'))return
 $('#printed').innerHTML=printReport(s,type)
 if(practice)$('#printed').insertAdjacentHTML('afterbegin','<div class="lab-watermark">연습용 · 가상 학생 명단</div>')
 modal.close()
 window.print()
}
window.onafterprint=()=>$('#printed').innerHTML=''
function download(contents,filename){
 if(practice)return
 downloadForm(JSON.stringify(contents),filename,'application/json')
}
async function save(){
 if(practice)return teacher()?submitPractice():toast('연습 내용은 이 탭에서만 유지됩니다.')
 if(teacher())return saveDraft()
 if(!head()||!s.people.length)return
 const assigned=!!plan()
 dialog('파일 받기','<p><b>'+(assigned?'현재 '+planLabel(s)+'의 배정표와 반별 명단':'현재 수합한 학생 명단과 진행 현황')+'</b></p>'+
  '<p>엑셀에서 열어 수정하고 저장할 수 있어요. 이름과 함께 전출 예정, 메모, 체크한 학생 특성이 포함되니 공유 전에 확인하세요.</p>'+
  btn(assigned?'quickExcel':'rosterExcel','엑셀 파일 받기 (.xlsx)','download','primary','autofocus')+
  (assigned?customButton():'')+
  '<p class="hint">모든 학급 수의 배정안과 명단·조건을 함께 보관하려면 작업 백업(.json)을 사용하세요.</p>',
  btn('backupWork','작업 백업 (.json)','lock','soft')+btn(assigned?'print':'interim','인쇄 · PDF','print'),'file-menu')
}
async function backupWork(){
 if(practice||!head()||!assignmentKey||!s.people.length)return
 const token=session,copy=structuredClone(s)
 const file=await seal({...copy,schoolId:firebase.uid},assignmentPublicKey)
 if(token!==session)return
 download(file,'반배정_작업_'+new Date().toISOString().slice(0,10)+'.json')
 if(modal.matches('.file-menu'))modal.close()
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
 if(state.schoolId&&state.schoolId!==firebase.uid)throw Error('다른 학교의 백업입니다. 해당 학교의 공통 주소에서 열어 주세요.')
 delete state.schoolId
 return validateWork({version:'class-1',state})
}
function validateWork({version,state:d}){
  const ok=(v)=>{if(!v)throw Error()}
  ok(version==='class-1'&&Number.isInteger(d.k)&&d.k>=1&&d.k<=12&&Array.isArray(d.people)&&d.people.length<=3000)
  const ids=new Set()
  for(const p of d.people){
   for(const same of [false,true]){
    const refs=p[same?'togetherRefs':'apartRefs']
    ok(refs==null||Array.isArray(refs)&&refs.every(validRef))
   }
   ok(p.numberFirst==null||typeof p.numberFirst==='boolean')
   ok(validMarks(p.marks))
   ok(Array.isArray(p.tags)&&p.tags.every(k=>Object.hasOwn(tags,k))&&typeof p.past==='string')
   ok(Number.isSafeInteger(p.id)&&p.id>0&&p.id<1e8&&!ids.has(p.id)&&typeof p.name==='string'&&p.name.trim())
   ids.add(p.id)
   ok(['','남','여'].includes(p.sex)&&Number.isInteger(p.fixed)&&p.fixed>=0&&p.fixed<=d.k)
   ok(p.rank==null||Number.isInteger(p.rank)&&p.rank>=1&&p.rank<=3000)
   ok(p.score===null||Number.isFinite(p.score))
   for(const k of ['grade','prev','num','note'])ok(typeof p[k]==='string')
  }
  ok(Array.isArray(d.rules)&&d.rules.every(r=>ids.has(r.a)&&ids.has(r.b)&&r.a!==r.b&&typeof r.same==='boolean'))
  checkPlans(d,ids,ok)
  if(d.criteria)d.criteria=criteria(d.criteria)
  if(d.room){
   ok(typeof d.room.grade==='string'&&typeof d.room.prev==='string')
   d.room={grade:d.room.grade,prev:d.room.prev}
  }
  return d
}
function useFile(d,fromCloud=false){
 if(teacher())d=teacherWork(d,s.room)
 else d.room=null
 if(s.people.length&&!confirm('현재 작업 대신 저장한 작업을 열까요?'))return false
 if(head()&&d.source&&gradeKey(d.source)!==gradeKey(scope))return toast('해당 학년도와 학년을 선택한 뒤 파일을 열어 주세요.')
 if(head()&&d.source&&/^20\d\d$/.test(d.source.year)&&/^[1-6]$/.test(d.source.grade)){
  scope={year:String(d.source.year),grade:String(d.source.grade)};inbox=initialInbox();cache=new Map();refresh()
 }
 s=d;history=[];future=[];syncIds();dirty=teacher()&&!fromCloud
 if(modal.open)modal.close()
 if(dirty)drafts?.schedule()
 if(head())checkpointHead()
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
  if(token===session)toast(teacher()?roomName(s.room)+'의 반 파일(.json)만 열 수 있습니다.':'배정용 비밀번호로 열 수 있는 작업 파일을 선택해 주세요.')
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
  if(token===session&&doc===pendingFile)useFile(d)
 })
}
let collection,revision
const pinField=(id,label)=>'<label>'+label+'<input type="password" id="'+id+'" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="숫자 '+(firebase?.tenant?'6':'4')+'~12자리" '+(id==='pin'?'autofocus':'')+'></label>'
function gate(change=false){
 if(role!==(change?'head':'home'))return
 const note=change?'변경 후 모든 기기에서 새 배정용 비밀번호로 입장합니다. 담임의 비밀번호는 유지됩니다.':'기존 배정 비밀번호를 입력하세요. 이전 기기에만 있는 배정안은 그 기기에서 먼저 해당 학년을 열어 ‘학교 저장 ✓’을 확인하세요.'
 dialog(change?'배정 비밀번호 변경':'부장 선생님 입장','<div class="pin-fields">'+pinField('pin',change?'현재 배정용 비밀번호':'배정용 비밀번호')+(change?pinField('nextPin','새 배정용 비밀번호')+pinField('repeatPin','새 비밀번호 확인'):'')+'<p class="hint">'+note+'</p></div>',finish('checkPin',change?'변경':'입장'))
}
async function checkPin(){
 const el=$('#pin'),value=el.value,next=$('#nextPin')?.value,changing=next!==undefined
 if(role!==(changing?'head':'home'))return
 const submit=$('[data-act="checkPin"]')
 if(submit.disabled)return
 const valid=firebase.tenant?/^\d{6,12}$/:/^\d{4,12}$/
 if(!valid.test(value))return message('숫자 '+(firebase.tenant?'6':'4')+'~12자리를 입력하세요.')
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
  if(!changing){
   let profile=await cloud.headProfile(key)
   let binding
   if(!firebase.tenant&&!profile.gate){
    // Directory availability must never prevent an existing head signing in.
    try{
     binding=await cloud.originalLink(key)
     if(binding&&key.school&&profile.groups.length){
      submit.textContent='기존 반 연결 중…'
      profile=await cloud.configureSchool(key,binding.cert.name,profile.groups,{binding})
      firebase.displayName=binding.displayName
     }
    }catch{
     key.linkPending=true
     toast('기존 학교로 입장합니다. 학교 검색 연결은 다음 부장 입장 때 다시 시도합니다.')
    }
   }
   if(!modal.open||!el.isConnected)return
   if(!profile.name){
    onboarding={key,profile:binding?{...profile,name:binding.cert.name}:profile,binding}
    return schoolSettings()
   }
   registration=key.school.code
   identify(profile)
  }
  modal.close()
  if(!changing)switchRole('head',null,key)
  else {headAuth=key;assignmentKey=key.privateKey;refresh();toast('배정용 비밀번호를 변경했습니다. 다음 입장부터 새 번호를 사용하세요.')}
 }catch(e){
  if(modal.open&&el.isConnected){message(e.message)}
 }finally{
  controls.forEach(c=>c.disabled=false)
  submit.textContent=label
  if(modal.open&&el.isConnected){el.focus();el.select()}
 }
}
modal.addEventListener('cancel',e=>{if(modal.dataset.busy||!canDismiss()||$('[data-act="checkPin"]')?.disabled||!manual.allowClose())e.preventDefault()})
let cloud=practice||schoolError?null:classCloud(firebase)
let watcher=cloud&&firebase.tenant?(await import('./watch.js')).schoolWatch(firebase):null
function defaultScope(){
 if(practice)return {year:'연습',grade:'5'}
 const groups=firebase.profile?.groups
 const year=String(schoolYear())
 const preferred=groups?.find(g=>g.startsWith(year+'-'))||groups?.[0]||year+'-5'
 const [y,grade]=preferred.split('-')
 return {year:y,grade}
}
const openYears=year=>firebase.profile?.groups?[...new Set(firebase.profile.groups.map(g=>g.slice(0,4)))].map(y=>opt(y,y+'학년도',year)).join(''):years(year)
const openGrades=(year,grade)=>firebase.profile?.groups?firebase.profile.groups.filter(g=>g.startsWith(year+'-')).sort().map(g=>opt(g.at(-1),g.at(-1)+'학년',grade)).join(''):grades(grade)
const years=year=>Array.from({length:6},(_,i)=>opt(schoolYear()-3+i,schoolYear()-3+i+'학년도',year)).join('')
const grades=g=>Array.from({length:6},(_,i)=>opt(i+1,(i+1)+'학년',g)).join('')
const roomOptions=n=>Array.from({length:12},(_,i)=>opt(i+1,(i+1)+'반',n)).join('')
const showTime=stamp=>new Date(stamp).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const initialInbox=()=>({progress:{},items:[],rooms:[],failures:[],message:'',stamp:0,loading:false})
let scope=defaultScope(),inbox=initialInbox(),headAuth,teacherSync,cache=new Map(),invite=null
let registration=!practice&&(firebase.code||sharedSchool(schoolHash))
function clearSync(){
 watcher?.clear()
 gradeSessions.clear();headCopies.clear()
 headAuth=teacherSync=invite=null
 scope=defaultScope();inbox=initialInbox();cache=new Map()
}
function readInvite(){
 const parts=location.hash.match(/^#class=(20\d\d)-([1-6])-([1-9]|1[0-2])\.([A-Za-z0-9_-]{43})$/)
 if(!parts)return
 window.history.replaceState(null,'',location.pathname)
 const [,year,grade,prev,pin]=parts
 invite={room:{year,grade,prev},pin}
 dialog(year+'학년도 '+roomName(invite.room)+' 연결','<p>이 브라우저에서 비밀번호 없이 이어 씁니다. 본인 전용 기기에서만 연결하세요.</p>',finish('openCloudRoom','연결하고 입장'))
}
function startRoom(linkedOnly=0){
 invite=null
 dialog('우리 반 선택','<div class="pin-fields"><div class="grade-pickers"><label>학년도<select id="roomYear">'+openYears(scope.year)+'</select></label><label>학년<select id="roomGrade">'+openGrades(scope.year,scope.grade)+'</select></label><label>현재 반<select id="roomNo">'+roomOptions(1)+'</select></label></div>'+
  '<p id="deviceStatus" role="status"></p><p class="hint">'+(linkedOnly?'이미 연결한 반을 선택하세요. 새 기기에서는 학교 공통 주소를 이용하세요.':registration?'학교에 자동 저장되며 부장님이 제출 전에도 명단과 조건을 확인하고 배정할 수 있습니다.':'학교에 자동 저장하려면 부장님이 공유한 학교 공통 주소로 접속하세요. 연결 전에는 이 기기에만 저장됩니다.')+' 다른 기기에서는 같은 학년과 반을 선택한 뒤 담임 비밀번호를 입력하세요.</p></div>',
  btn('newRoom','우리 반 열기','edit','primary'),'class-choice')
 const box=$('#deviceStatus')
 if(linkedOnly)modal.querySelector('[data-act=newRoom]').dataset.linkedOnly='1'
 async function check(){
  const room=selectedRoom()
  try{
   const {value}=await accounts.openDevice(room,firebase.tenant)
   if(!box.isConnected||keyFor(room)!==keyFor(selectedRoom()))return
   box.textContent=value.draft?'중간 저장한 내용이 있습니다. 우리 반 열기를 눌러 계속하세요.':value.connected?'이 기기에 연결된 반입니다.':'처음 사용하는 반은 담임 비밀번호를 정하고, 등록된 반은 기존 비밀번호로 열립니다.'
  }catch{box.textContent='기기 저장소를 사용할 수 없습니다. 사이트 데이터 저장 설정을 확인하세요.'}
 }
 $('#roomYear').addEventListener('change',()=>{$('#roomGrade').innerHTML=openGrades($('#roomYear').value,$('#roomGrade').value)})
 for(const el of $$('.grade-pickers select'))el.addEventListener('change',check)
 check()
}
const selectedRoom=()=>({year:$('#roomYear').value,grade:$('#roomGrade').value,prev:$('#roomNo').value})
const schoolConnected=()=>!!(drafts.storage?.value.connected||drafts.storage?.value.code||registration)
function enterTeacher(room,device,auth=null){
 const draft=device.value.draft
 const state=draft?validateWork({version:'class-1',state:structuredClone(draft.state)}):auth?.state
 if(state&&(!state.room||roomName(state.room)!==roomName(room)||state.plans.length||state.people.some(p=>roomName(p)!==roomName(room))))throw Error('중간 저장한 학급을 확인하세요.')
 switchRole('teacher',room,auth,device)
 if(draft){
  s={...state,room};syncIds();drafts.restore(draft)
  const synced=isSynced(device.value)
  toast(synced?'학교에 중간 저장한 내용을 불러왔습니다.':schoolConnected()?'기기 저장본을 열었습니다. 중간 저장을 눌러 학교에 반영하세요.':'이 기기에 저장한 내용을 불러왔습니다.')
 }else if(state?.people.length)useFile(teacherWork(validateWork({version:'class-1',state}),room),true)
}
async function useRemote(room,device,auth,changes={}){
 const info=device.value
 const pending=info.draft&&!isSynced(info)
 const same=info.draft?.id&&info.draft.id===auth.draft?.id
 if(pending&&!same&&info.baseline&&info.connected){
  await device.save(changes)
  enterTeacher(room,device,auth)
  drafts.schedule()
  return
 }
 if(pending&&!same&&info.base!==auth.revision){
  if(!confirm('이 기기에서만 저장한 내용과 학교 저장본이 다릅니다. 이 기기의 내용을 버리고 최신 학교 저장본을 불러올까요? 취소하면 기기 저장본만 엽니다.')){
   enterTeacher(room,device)
   return
  }
 }
 const draft=pending&&!same&&info.base===auth.revision?info.draft:auth.draft||null
 await device.save({...changes,base:auth.revision,baseline:auth.state,draft,syncedId:auth.draft?.id||null})
 enterTeacher(room,device,auth)
}
const deviceOnly=credential=>/^[a-f0-9]{48}$/.test(credential||'')
async function newRoom(){
 await lockTask('newRoom',async()=>{
  const room=selectedRoom(),device=await accounts.openDevice(room,firebase.tenant)
  const {draft,connected,credential,code,base}=device.value
  const school=code||registration
  if(!school&&!connected&&modal.querySelector('[data-act=newRoom]')?.dataset.linkedOnly)return joinSchool()
  if(connected&&(base||credential?.startsWith('p1:'))){
   let auth
   try{auth=await cloud.teacher(room,credential,undefined,school)}
   catch(e){
    if(e.cleared){
     dialog('이 기기의 저장 내용 지우기','<p>'+esc(room.year+'학년도 '+roomName(room))+'</p>'+forgetRoomNote,
      btn('cancel','취소')+btn('forgetCleared','이 기기에서 지우기','','danger'))
     $('[data-act=forgetCleared]').device=device
     return message(e.message)
    }
    if(e.badPin||e.notCurrent)return storedRoom(room)
    if(!draft||!confirm(e.message+' 이 기기의 저장본을 열까요?'))throw e
    return enterTeacher(room,device)
   }
   if(auth.temporary)return storedRoom(room)
   if(deviceOnly(credential))return storedRoom(room,'migrate',credential)
   return useRemote(room,device,auth,{code:school})
  }
  if(school){
   try{
    if(await cloud.registered(room,school))return storedRoom(room)
    return storedRoom(room,firebase.profile?.gate?'admit':'create')
   }catch(e){
    if(!draft||!confirm(e.message+' 이 기기에 저장된 내용을 먼저 열까요?'))throw e
    return enterTeacher(room,device)
   }
  }
  enterTeacher(room,device)
 })
}
function storedRoom(room,mode='login',prior=''){
 const login=mode==='login'
 const text={
  login:'다른 기기에서도 같은 비밀번호로 이어서 작업합니다. 비밀번호를 잊었거나 아직 설정하지 않았다면 부장 선생님께 초기화를 요청하세요.',
  admit:'처음 한 번만 학교 공통 번호를 입력하고, 우리 반 비밀번호를 정하세요.',
  create:'처음 한 번만 우리 반 비밀번호를 정하세요. 새 기기에서도 이 비밀번호로 들어옵니다.',
  migrate:'기존 명단과 작성 중인 내용을 그대로 유지합니다. 앞으로 다른 기기에서도 쓸 담임 비밀번호를 정하세요.',
  temporary:'임시 비밀번호가 확인되었습니다. 앞으로 사용할 비밀번호를 정하세요.'
 }[mode]
 dialog(room.year+'학년도 '+roomName(room),'<div class="pin-fields"><p class="hint">'+text+'</p>'+
  (mode==='admit'?gateField('학교 첫 입장 비밀번호'):'')+roomField('roomPassword',login?'담임 비밀번호':'새 담임 비밀번호')+
  (login?'':roomField('roomConfirm','비밀번호 확인'))+
  '<small>본인 전용 브라우저에서는 다음부터 바로 열립니다.</small></div>',finish('openCloudRoom',login?'우리 반 열기':'설정하고 열기'),'class-password')
 const button=modal.querySelector('[data-act=openCloudRoom]')
 button.roomAccess={room,mode,prior}
 ;($('#entrance')||$('#roomPassword')).focus()
}
async function openCloudRoom(){
 await lockTask('openCloudRoom',async()=>{
  const {room,mode,prior}=invite||modal.querySelector('[data-act=openCloudRoom]').roomAccess
  const device=await accounts.openDevice(room,firebase.tenant)
  const code=registration||device.value.code||''
  const password=$('#roomPassword')?.value
  let credential,auth
  if(invite){
   credential=accounts.newCredential()
   auth=await cloud.teacher(room,invite.pin,credential,code)
   invite=null
   await device.save({credential,code,connected:true,base:auth.revision})
   return storedRoom(room,'migrate',credential)
  }
  if(mode==='login'){
   const login=await cloud.passwordLogin(room,password,code)
   credential=login.credential
   auth=login.auth
   if(auth.temporary)return storedRoom(room,'temporary',credential)
  }else{
   if(password!==$('#roomConfirm').value)throw Error('비밀번호가 일치하지 않습니다.')
   credential=await cloud.credentialFor(room,password)
   if(mode==='create'||mode==='admit'){
    if(mode==='admit')await cloud.admit(room,code,$('#entrance').value)
    auth=await cloud.register(room,credential,code)
    if(auth.revision||!device.value.draft){
     const state={...init(),room}
     await cloud.submit(auth,state,{id:crypto.randomUUID(),state,tab:0,stamp:Date.now(),time:showTime(Date.now())})
    }
   }else if(mode==='temporary'){
    auth=await cloud.teacher(room,prior,credential,code)
   }else{
    auth=await cloud.teacher(room,prior,undefined,code)
    await cloud.changeClass(auth,prior,credential)
   }
  }
  if(!auth.revision){
   await device.save({credential,connected:true,code,base:null})
   enterTeacher(room,device,auth)
   if(device.value.draft)drafts.schedule()
  }else await useRemote(room,device,auth,{credential,connected:true,code})
  if(mode!=='login')toast('담임 비밀번호를 설정했습니다. 다른 기기에서 같은 학년과 반을 선택해 사용하세요.')
 })
}
// Use a second dialog so generating a code never closes an unfinished editor.
async function otherDevice(){
 if(!teacher()||practice||$('#handoff'))return
 const panel=document.createElement('dialog'),device=drafts.storage
 panel.id='handoff'
 panel.innerHTML='<div class="dhead"><h2>다른 기기에서 이어쓰기</h2></div><div class="dbody pin-fields"><b>'+esc(s.room.year+'학년도 '+roomName(s.room))+'</b><p role="status"></p></div><div class="dfoot"><button type="button">닫기</button></div>'
 document.body.append(panel)
 panel.querySelector('button').onclick=()=>panel.close()
 panel.onclose=()=>panel.remove()
 panel.showModal()
 const status=panel.querySelector('p'),code=device.value.code||registration
 if(!code){
  panel.querySelector('h2').textContent='학교에 연결하기'
  status.textContent='부장님이 공유한 학교 공통 주소를 붙여넣으세요. 연결하면 입력 중인 학생과 조건도 학교에 저장되고 부장님이 수합할 수 있습니다.'
  status.insertAdjacentHTML('afterend','<input id="linkAddress" type="url" autocomplete="off" aria-label="학교 공통 주소" placeholder="학교 공통 주소"><small role="alert"></small>')
  panel.querySelector('small').insertAdjacentHTML('beforebegin',teacherFields())
  const button=document.createElement('button')
  button.className='primary';button.textContent='연결하고 중간 저장'
  button.onclick=async()=>{
   const school=sharedSchool(panel.querySelector('input').value.trim())
   const warning=panel.querySelector('[role=alert]')
   button.disabled=true
   try{
    if(!school)throw Error('학교 공통 주소 전체를 입력하세요.')
    const exists=await cloud.registered(s.room,school)
    if(!panel.open)return
    if(exists&&!device.value.credential)throw Error('이미 등록된 반입니다. 학교 공통 주소에서 담임 비밀번호로 들어가세요.')
    await bindLocal(device,school)
    if(!await drafts.save())throw Error(drafts.problem||'중간 저장을 다시 눌러 주세요.')
    if(!panel.open)return
    panel.close()
    if(!modal.open)render()
    else for(const b of $$('[data-act=otherDevice]'))b.textContent='담임 비밀번호'
    toast('학교에 연결했습니다. 이제 중간 저장본이 자동으로 공유됩니다.')
   }catch(e){warning.textContent=e.message;button.disabled=false}
  }
  panel.querySelector('.dfoot').append(button)
  return
 }
 const setting=deviceOnly(device.value.credential)||!device.value.credential
 panel.querySelector('h2').textContent=setting?'담임 비밀번호 설정':'담임 비밀번호 변경'
 status.textContent='다른 기기에서는 학교 공통 주소에서 같은 학년과 반을 선택하고 담임 비밀번호를 입력하세요.'
 status.insertAdjacentHTML('afterend',(setting?'':roomField('oldTeacherPin','현재 담임 비밀번호'))+
  roomField('newTeacherPin','새 담임 비밀번호')+roomField('confirmTeacherPin','비밀번호 확인')+'<small role="alert"></small>')
 const button=document.createElement('button')
 button.textContent=setting?'설정하기':'변경하기'
 button.className='primary'
 panel.querySelector('.dfoot').append(button)
 panel.querySelector('input').focus()
 panel.onkeydown=e=>{
  if(e.key!=='Enter'||e.isComposing||!e.target.matches('input'))return
  e.preventDefault()
  const inputs=[...panel.querySelectorAll('input')],next=inputs[inputs.indexOf(e.target)+1]
  if(next)next.focus()
  else button.click()
 }
 panel.oncancel=e=>{if(button.disabled)e.preventDefault()}
 button.onclick=async()=>{
  if(button.disabled)return
  const warn=panel.querySelector('[role=alert]')
  const controls=panel.querySelectorAll('button,input')
  controls.forEach(el=>el.disabled=true)
  warn.textContent='저장 중…'
  try{
   const password=$('#newTeacherPin').value
   if(password!==$('#confirmTeacherPin').value)throw Error('새 비밀번호가 일치하지 않습니다.')
   const next=await cloud.credentialFor(s.room,password)
   const old=device.value.credential
   if(old&&!setting){
    const current=$('#oldTeacherPin').value
    if(old!==(old.startsWith('p1:')?await cloud.credentialFor(s.room,current):current))throw Error('현재 담임 비밀번호를 확인하세요.')
    if(current===password)throw Error('현재 비밀번호와 다른 비밀번호를 입력하세요.')
   }
   if(!device.value.connected){
    const auth=await cloud.register(s.room,next,code)
    await device.save({credential:next,connected:true,base:null,code})
    teacherSync=draftSync(cloud,device,s.room,auth)
    if(!await drafts.save())throw Error(drafts.problem||'중간 저장을 다시 눌러 주세요.')
   }else{
    if(drafts.busy&&!await drafts.save())throw Error(drafts.problem||'중간 저장을 다시 눌러 주세요.')
    await teacherSync.idle
    const auth=teacherSync.auth||await cloud.teacher(s.room,old,undefined,code)
    await cloud.changeClass(auth,old,next)
    await device.save({credential:next})
   }
   panel.close()
   for(const b of $$('[data-act=otherDevice]'))b.textContent='담임 비밀번호'
   toast('담임 비밀번호를 저장했습니다. 다른 기기에서는 새 비밀번호로 입장하세요.')
  }catch(e){warn.textContent=e.message}
  finally{controls.forEach(el=>el.disabled=false)}
 }
}
async function finishHeadWrites(){
 const copies=[...headCopies.values()]
 await Promise.all(copies.map(copy=>copy.restoring?.catch(()=>{})))
 await Promise.all(copies.map(copy=>copy.sending))
 await Promise.all(copies.map(copy=>copy.writing))
}
async function clearHeadDevice(){
 cleaning=true
 try{
  await finishHeadWrites()
  await accounts.forgetAll(firebase.tenant)
  switchRole('home')
  toast('이 기기의 저장 내용을 지웠습니다.')
 }finally{cleaning=false}
}
async function forgetHead(){
 if(headSavePending()&&!confirm('학교에 저장하지 못한 작업이 있습니다. 지우면 사라집니다. 그래도 지울까요?'))return
 await lockTask('forgetHead',clearHeadDevice)
}
const refreshBeforePurge='먼저 ‘새로고침’으로 저장 현황을 확인해 주세요.'
function cleanup(){
 const ready=inbox.stamp&&!inbox.loading&&!headCopy().loading
 dialog('자료 정리','<section><h3>이 기기에서 지우기</h3>'+
  '<p>이 브라우저에 남은 부장 작업 복사본과 담임 중간 저장을 지웁니다. 학교에 저장된 자료는 그대로이며, 다시 입장하려면 배정 비밀번호가 필요합니다. 학교에 저장하지 못한 변경은 사라집니다.</p>'+
  '<p class="hint">‘원본 별도’로 표시된 큰 양식은 이 기기의 원본도 지워집니다. 다음에 열 때 같은 파일을 선택하세요.</p>'+
  btn('forgetHead','이 기기에서 지우기','','danger')+
  '<p class="hint">다운로드한 파일(.json·엑셀·PDF)은 이 버튼으로 지워지지 않아요. 직접 삭제해 주세요.</p></section>'+
  '<section><h3>학년말 학교 자료 완전 삭제</h3><p>학교(클라우드)에 저장된 이 학년도·학년의 학생 명단과 부장 작업본을 영구 삭제합니다. 삭제하면 담임도, 부장도, 마스터도 되살릴 수 없습니다. 학교 검색 등록은 그대로 남습니다. (마스터 화면의 ‘학교 삭제’는 검색 목록에서 빼는 것일 뿐 학생 자료를 지우지 않습니다.)</p>'+
  '<p class="hint">학교 양식 보관함의 빈 양식과 열 연결은 다음 학년도에도 사용할 수 있습니다.</p>'+
  btn('purgeNext','삭제 준비','trash','danger',ready?'':'disabled')+
  (ready?'':'<p class="warnings">'+refreshBeforePurge+'</p>')+'</section>',btn('cancel','닫기'),'cleanup')
}
const purgeLabel=target=>target.year+'학년도 '+target.grade+'학년'
const schoolLine=()=>firebase.profile?.name?'<p>학교: '+esc(firebase.profile.name)+'</p>':''
function purgeNext(){
 if(!inbox.stamp||inbox.loading||headCopy().loading)return message(refreshBeforePurge)
 const names=inbox.items.map(item=>item.room.prev+'반')
 const count=inbox.items.reduce((n,item)=>n+item.state.people.length,0)
 dialog('학년말 학교 자료 완전 삭제 · 1/2',schoolLine()+
  '<h3>'+esc(purgeLabel(scope))+' · '+names.length+'개 반 · '+count+'명</h3><p>'+esc(names.join(', '))+'</p>'+
  (inbox.failures.length?'<p class="warnings">'+esc(inbox.failures.map(f=>f.room.prev+'반 '+f.message).join(' / '))+'</p>':'')+
  '<div class="pin-fields"><label class="row"><input type="checkbox" id="purgeBackup"> 결과표(PDF)와 작업 파일(.json)을 이미 저장했습니다.</label>'+
  '<label class="row"><input type="checkbox" id="purgeCriteria"> 분류 항목 설정도 함께 지우기</label>'+
  pinField('purgeHeadPin','부장 배정 비밀번호 확인')+'</div>',
  btn('cancel','취소')+btn('purgeConfirm','다음','','primary','disabled'),'cleanup')
 const refresh=()=>{$('[data-act=purgeConfirm]').disabled=!$('#purgeBackup').checked||!$('#purgeHeadPin').value}
 $('#purgeHeadPin').oninput=$('#purgeBackup').onchange=refresh
}
const purgeRequests=new WeakMap()
const normalizePhrase=value=>value.trim().replace(/\s+/g,' ').normalize('NFC')
function purgeConfirm(){
 if(!$('#purgeBackup')?.checked||!$('#purgeHeadPin').value)return
 const target={...scope},phrase=purgeLabel(target)+' 삭제'
 const request={target,pin:$('#purgeHeadPin').value,criteria:$('#purgeCriteria').checked,phrase}
 dialog('학년말 학교 자료 완전 삭제 · 2/2',schoolLine()+
  '<p class="warnings danger">되돌릴 수 없습니다. 아래 확인 문구를 정확히 입력해야 삭제 버튼이 켜집니다.</p>'+
  '<label for="purgePhrase">'+esc(phrase)+'</label><input id="purgePhrase" autocomplete="off" spellcheck="false">',
  btn('cancel','취소')+btn('purgeGrade','완전히 삭제','trash','danger','disabled'),'cleanup')
 const field=$('#purgePhrase')
 purgeRequests.set(field,request)
 field.oninput=()=>{$('[data-act=purgeGrade]').disabled=normalizePhrase(field.value)!==phrase}
 field.focus()
}
async function purgeGrade(){
 const field=$('#purgePhrase'),request=purgeRequests.get(field)
 if(!request||!inbox.stamp||inbox.loading||gradeKey(scope)!==gradeKey(request.target)||normalizePhrase(field.value)!==request.phrase)return
 await lockTask('purgeGrade',async()=>{
  cleaning=true
  try{
   await finishHeadWrites()
   const result=await cloud.purgeGrade(request.target,request.pin,{criteria:request.criteria})
   if(result.verified){
    const key=gradeKey(request.target),copy=headCopies.get(key)
    try{if(copy)await (await copy.device).save(null)}
    catch(e){result.local={status:'failed',message:e.message};result.verified=false}
    if(result.verified){
     watcher?.clear()
     headCopies.delete(key);gradeSessions.delete(key)
     s=init();inbox=initialInbox();cache=new Map()
     history=[];future=[];recent=[];lastChanges=[];dirty=false;serial=0;focusClass=0
     $('#roomNotice')?.remove()
     go(0)
    }
   }
   purgeReport(result,request.target)
  }catch(e){
   purgeNext()
   message(e.message)
  }finally{request.pin='';cleaning=false}
 })
}
function purgeReport(result,target){
 const labels={deleted:'삭제됨',none:'원래 없음',failed:'실패',skipped:'건너뜀'}
 const row=(label,item)=>'<li class="'+(item.status==='failed'?'danger':'')+'"><span>'+esc(label)+'</span><b>'+labels[item.status]+(item.message?'('+esc(item.message)+')':'')+'</b></li>'
 const reg=result.registrar
 dialog('삭제 결과','<h3>'+esc(purgeLabel(target))+'</h3><ul>'+
  result.rooms.map(r=>row(r.prev+'반',r)).join('')+row('부장 작업본',result.work)+
  row('학교 등록 정보 · 반 목록',reg.routes)+row('학교 등록 정보 · 저장 현황',reg.progress)+
  reg.login.filter(r=>r.status!=='none').map(r=>row(r.prev+'반 담임 로그인 별칭',r)).join('')+
  result.criteria.map((r,i)=>row('분류 항목 설정 · '+(i?'학교':'부장'),r)).join('')+
  row('부장 학급 목록',result.directory)+(result.local?row('이 기기에서 지우기',result.local):'')+'</ul>'+
  '<p class="hint">남아 있는 것: 담임 로그인 정보(학생 정보 없음), 학교 검색 등록, 내려받은 파일(작업 파일·엑셀·PDF)과 다른 기기에 저장된 중간 저장. 담임 선생님은 ‘이 기기에서 지우기’로, 부장은 ‘자료 정리’의 ‘이 기기에서 지우기’로 각자 지우고, 내려받은 파일은 직접 삭제해 주세요.</p>',
  btn('cancel','닫기')+(result.verified?'':btn('purgeNext','다시 시도','','primary')),'cleanup')
 if(result.verified)modal.addEventListener('close',()=>{if(head()&&gradeKey(scope)===gradeKey(target))resumeGrade()},{once:true})
}
const forgetRoomNote='<p>이 브라우저에 중간 저장한 내용과 학급 연결 정보가 사라집니다. 학교에 저장한 자료는 유지되지만 동기화하지 않은 내용은 사라집니다. 다시 열 때 담임 비밀번호가 필요합니다.</p>'
async function forgetCleared(){
 const device=modal.querySelector('[data-act=forgetCleared]')?.device
 if(!device)return
 await lockTask('forgetCleared',async()=>{
  await device.save(null)
  modal.close()
  toast('이 기기의 저장 내용을 지웠습니다.')
 })
}
function forgetRoom(){
 if(!teacher()||!drafts.storage)return
 dialog('이 기기의 저장 내용 지우기',forgetRoomNote,finish('forgetConfirm','이 기기에서 지우기'))
}
async function forgetTeacher(){
 cleaning=true
 try{
  drafts.cancel()
  await teacherSync.idle
  await drafts.storage.save(null)
  switchRole('home')
 }finally{cleaning=false}
}
async function forgetConfirm(){
 await lockTask('forgetConfirm',forgetTeacher)
}
function reviewMissing(){
 const n=s.people.filter(p=>!p.sex).length
 return n?btn('openMissing','성별 미입력 '+n+'명 확인','next','missing-action'):''
}
const teacherFields=()=>gateField('학교 첫 입장 비밀번호 · 검색 등록 학교만')+roomField('choosePin','담임 비밀번호 설정')+roomField('repeatTeacherPin','비밀번호 확인')
async function bindLocal(device,code){
 const password=$('#choosePin').value
 if(password!==$('#repeatTeacherPin').value)throw Error('비밀번호가 일치하지 않습니다.')
 const active=await schoolConfig(baseFirebase,code,false)
 if(active.profile)firebase.profile=active.profile
 if(active.profile?.gate){
  await cloud.admit(s.room,code,$('#entrance').value)
 }
 const credential=await cloud.credentialFor(s.room,password)
 const auth=await cloud.register(s.room,credential,code)
 await device.save({code,credential,connected:true,base:null})
 teacherSync=draftSync(cloud,device,s.room,auth)
 registration=code
}
function saveRoom(){
 if(practice)return submitPractice()
 if(!teacher()||!s.people.length)return
 if(s.people.some(p=>p.rank)&&s.people.some(p=>!p.rank)){
  toast('추가한 학생의 순위를 정한 뒤 다시 제출하세요.')
  return ranks()
 }
 const info=drafts.storage.value
 const address=!info.connected&&!registration&&!info.code?'<label>학교 공통 주소<input id="schoolURL" type="url" placeholder="교직원 공통 주소를 붙여넣으세요" autocomplete="off"></label>'+teacherFields():''
 const note='제출하면 부장님 화면에 제출 완료로 표시됩니다. 이후 수정하면 최신 중간 저장본으로 수합할 수 있습니다.'
 dialog('우리 반 제출 확인','<div class="pin-fields"><p class="save-summary"><b>'+esc(s.room.year+'학년도 '+roomName(s.room))+'</b> · 학생 '+s.people.length+'명 · 조건 '+conditionCount(s)+'건</p>'+reviewMissing()+address+'<p class="hint">'+note+'</p></div>',finish('sendRoom','제출하기'),'submit-room')
}
async function sendRoom(){
 if(practice||!teacher()||!drafts.storage)return
 await lockTask('sendRoom',async()=>{
  const work=classFile(s,roomName(s.room))
  if(work.people.length!==s.people.length||work.rules.length!==s.rules.length)throw Error('다른 반 학생이나 조건이 포함되어 있습니다.')
  const device=drafts.storage
  if(!await drafts.save(false,true))throw Error('기기에 중간 저장하지 못했습니다. 다른 탭이나 저장 공간을 확인하세요.')
  if(!device.value.connected&&!device.value.code){
   const code=sharedSchool($('#schoolURL')?.value.trim())
   if(!code)throw Error('부장 선생님이 공유한 학교 공통 주소 전체를 붙여넣으세요.')
   if(await cloud.registered(s.room,code))throw Error('학교에 이미 등록된 반입니다. 학교 공통 주소에서 기존 비밀번호로 들어가세요.')
   await bindLocal(device,code)
  }
  const sent=await teacherSync.push(null,work)
  updateReceived()
  if(sent.merged){s={...sent.state,room:s.room};syncIds()}
  syncNotice(roomName(s.room)+' 제출 완료',sent.incoming?'두 화면의 변경을 합쳤습니다. 같은 항목은 최신 저장값을 반영했습니다.':'부장 화면에 전달했습니다.','sent')
  drafts.attach(device)
  unsavedAt=0
  dirty=false;modal.close();render()
  toast(roomName(s.room)+' '+s.people.length+'명 · 저장과 제출을 완료했습니다.')
 })
}
const keyFor=room=>[room.year,room.grade,room.prev].join('-')
const pendingRooms=()=>inbox.items.filter(item=>s.submissions?.[keyFor(item.room)]!==item.revision)
const inboxCounts=()=> '중간 저장 '+inbox.items.filter(r=>r.draft).length+'개 반 · 제출 '+inbox.items.filter(r=>!r.draft).length+'개 반'
function progressRows(){
 return Array.from({length:12},(_,i)=>{
  const prev=String(i+1),draft=inbox.progress?.[prev],item=inbox.items.find(v=>v.room.prev===prev)
  const failed=inbox.failures.some(f=>f.room.prev===prev)
  const newer=!item?.draft&&draft&&(!item||draft.stamp>Date.parse(item.revision))
  const pending=item&&s.submissions?.[keyFor(item.room)]!==item.revision
  const status=failed?'확인 필요':newer?'기기 작성 중':item?.draft?(pending?'저장 · 대기':'중간 저장'):item?(pending?'제출 · 대기':'제출 완료'):'입력 전'
  const count=newer?draft.count:item?.state.people.length
  const stamp=newer?draft.stamp:item?.revision
  return [prev+'반',status,count==null?'—':count+'명',stamp?showTime(stamp):'—',item?s.people.filter(p=>roomName(p)===roomName(item.room)).length+'명':'—']
 })
}
function interim(){
 if(practice)return
 const isRoom=teacher(),progress=progressRows(),room=isRoom? s.room:scope
 const time=showTime(Date.now())
 const title=room.year+'학년도 '+(isRoom?roomName(room):room.grade+'학년')+' 중간 현황'
 const table=(cols,rows)=>'<table><thead><tr>'+cols.map(v=>'<th>'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(line=>'<tr>'+line.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 const people=isRoom?draftRoster({state:s,editor:drafts.editor()}).state.people.map(p=>[fmtClass(room.prev),p.num,p.name,p.sex||'—']):[...s.people].sort(departuresLast).map(p=>[fmtClass(p.prev),p.num,p.name,p.sex||'—',plan()?.[p.id]?fmtClass(plan()[p.id]):'미배정'])
 const total=progress.reduce((sum,row)=>sum+(parseInt(row[2])||0),0)
 const intro=isRoom?'작성 중인 학생 '+people.length+'명 · 출력해도 제출되지 않습니다.':
  '입력 '+total+'명 · '+inboxCounts()+' · 현재 작업 '+people.length+'명 · '+(plan()?'현재 '+planLabel(s):'배정 전')+' · 중간 저장본 포함'
 const section=(name,note,body)=>'<section class="result-page"><div><h2>'+esc(name)+'</h2><span>'+time+'</span></div><p>'+esc(note)+'</p>'+body+'</section>'
 let html=isRoom?'':section(title,intro,table(['출신 반','진행 상태','입력 인원','최근 저장','현재 수합'],progress))
 if(isRoom||people.length){
  const cols=['출신 반','기존 번호','이름','성별',...(isRoom?[]:['새 반'])]
  for(let i=0;i<people.length||!i;i+=28)html+=section(title+' · 명단 '+(Math.floor(i/28)+1),intro,table(cols,people.slice(i,i+28)))
 }
 if(!isRoom&&plan())html+=printReport(s,'all')
 $('#printed').innerHTML=html
 window.print()
}

function schoolSearchNote(){
 if(headAuth?.linkPending)return '<div class="search-note">학교 검색 연결 대기 중입니다. 기존 작업은 그대로 유지됩니다. 다시 입장하면 재시도합니다.</div>'
 if(firebase.profile?.gate)return ''
 const listed=firebase.profile?.listed
 const hint=listed?'기존 반은 학교 이름으로 검색해 입장할 수 있습니다. 새 반을 등록하려면 첫 입장 번호를 정하세요.':'학교 검색을 연결하면 담임이 학교명으로 입장할 수 있습니다.'
 return '<div class="search-note">'+hint+btn('schoolSettings',listed?'첫 입장 번호 설정':'검색 연결하기','search','soft')+'</div>'
}
function renderInbox(){
 const box=$('#inbox')
 if(!box||!head())return
 const pending=pendingRooms(),errors=[headCopy().syncError,inbox.message,...inbox.items.filter(v=>v.notice).map(v=>v.room.prev+'반 '+v.notice),...inbox.failures.map(f=>f.room.prev+'반 '+f.message)].filter(Boolean)
 const status=inbox.loading&&!inbox.stamp?'확인 중…':inbox.stamp?showTime(inbox.stamp)+' 확인':''
 const choices='<div class="row"><select aria-label="학년도" id="syncYear">'+openYears(scope.year)+'</select><select aria-label="기존 학년" id="syncGrade">'+openGrades(scope.year,scope.grade)+'</select><b>'+inboxCounts()+'</b>'+btn('rosterExcel','명단 엑셀 받기','download','soft')+btn('interim','현황 인쇄','print')+'</div>'
 const actions='<div class="row"><small>'+status+'</small>'+(inbox.authError?btn('renew','다시 인증','lock','primary'):btn('refresh','새로고침','','',inbox.loading?'disabled':''))+(inbox.items.length?btn('resetClass','담임 비밀번호 초기화','lock'):'')+btn('schoolSettings','학교 설정 · 학년 개설','settings')+(!practice?btn('cleanup','자료 정리','trash'):'')+btn('sharedAddress','학교 공통 주소','copy','soft')+'</div>'
 const rooms=progressRows().map(([room,status,count,time],i)=>'<div class="'+(status==='제출 완료'?'received':status==='입력 전'?'':'waiting')+'"><b>'+room+'</b><span>'+status+'</span><small>'+count+' · '+time+'</small>'+btn('manageRoom:'+(i+1),'관리','edit','manage-room','aria-label="'+room+' 관리"')+'</div>').join('')
 box.innerHTML=(sharedPc()?'<p class="warnings">공용 PC 모드 · 나갈 때 이 기기의 부장 작업 복사본을 지워요. 작업 파일(.json)·엑셀·PDF는 직접 지워 주세요.</p>':'')+'<div class="apart">'+choices+actions+'</div>'+(errors.length?'<p role="alert" class="danger">'+esc(errors.join(' '))+'</p>':'')+
  schoolSearchNote()+
  (rooms?'<div class="submission-list">'+rooms+'</div>':!errors.length&&inbox.stamp?'<p>모든 담임에게 같은 학교 공통 주소를 알려 주세요. 담임이 저장하면 반별 명단이 이곳에 모입니다.</p>':'')+
  (pending.length?'<div class="apart"><p>'+pending.map(item=>item.room.prev+'반').join(', ')+'의 새 저장본이 있습니다.</p>'+btn('acceptRooms','최신 저장본 반영','check','primary')+'</div>':'')
}
const roomFor=i=>({...scope,prev:String(i)})
function manageRoom(i){
 if(!head()||!headAuth||i<1||i>12)return
 const room=roomFor(i),key=keyFor(room),people=roomEditor(s,room).people
 const linked=!!s.submissions?.[key],waiting=pendingRooms().some(item=>item.room.prev===room.prev)
 const status=linked?'담임과 공유 중 · 변경 내용은 담임 화면에도 반영됩니다.':'학급 개설 전에는 부장 작업에만 저장됩니다.'
 const controls=btn('roomGrid:'+i,'빠른 입력·조건 수정','edit','primary')+
  btn('roomStudent:'+i,'학생 추가','plus')+btn('roomRanks:'+i,'성적 순위','chart','',people.length?'':'disabled')
 const item=inbox.items.find(v=>v.room.prev===room.prev)
 const mark=linked&&item&&people.length?btn('markRoom:'+i,item.draft?'부장 제출 처리':'중간 저장으로 변경','check','soft','data-revision="'+esc(item.revision)+'"'):''
 const account=linked?btn('relink:'+i,'비밀번호 초기화','lock','text'):
  btn('setupRoom:'+i,'학교에 학급 개설','users','soft',s.demo?'disabled':'')
 const table='<div class="scroll"><table><thead><tr><th>번호</th><th>이름</th><th>지정 반</th><th>함께·분리</th><th>수정</th></tr></thead><tbody>'+
  people.sort(order).map(p=>'<tr data-act="edit:'+p.id+'"><td>'+esc(p.num)+'</td><td>'+nameBadge(p,true,s.criteria)+'</td><td>'+(p.fixed?p.fixed+'반':'—')+'</td>'+peerSummary(p.id)+'<td>'+btn('edit:'+p.id,'수정','edit','text')+'</td></tr>').join('')+'</tbody></table></div>'
 dialog(roomName(room)+' 관리 · '+people.length+'명',waiting?'<p>이 반의 최신 저장본이 있습니다. 수합한 후 관리하세요.</p>':
  '<p class="hint">'+status+'</p><div class="row">'+controls+'</div>'+(people.length?table:'<p>빠른 입력에서 이름을 붙여넣거나 한 명씩 추가하세요.</p>'),
  (waiting?'':mark+account)+btn('cancel','닫기'),'room-manager')
}
async function markRoom(i){
 if(!headAuth||!head()||s.demo)return
 const room=roomFor(i),item=inbox.items.find(v=>v.room.prev===room.prev)
 const revision=modal.querySelector('[data-act="markRoom:'+i+'"]')?.dataset.revision
 if(!item||revision!==item.revision||revision!==s.submissions?.[keyFor(room)]||headCopy().edits.length)return message('저장본을 반영한 후 다시 열어 주세요.')
 const summary=item.draft?'부장 제출 처리':'중간 저장으로 변경'
 if(!confirm(roomName(room)+' · '+summary+'할까요? 입력 중인 내용은 보존되며 담임도 계속 수정할 수 있습니다.'))return
 await lockTask('markRoom:'+i,async()=>{
  const result=await cloud.editRoom(room,{submitted:item.draft,summary,revision},headAuth,cache)
  inbox.writes=(inbox.writes||0)+1
  inbox.items=inbox.items.map(v=>v.room.prev===room.prev?result:v)
  s.submissions[keyFor(room)]=result.revision
  checkpointHead();modal.close();renderInbox()
  syncNotice(roomName(room)+' · '+summary,'명단과 편집 중인 내용을 유지했습니다.','sent')
 })
}
function roomGrid(i){
 if(!head()||!headAuth)return
 editingRoom=roomEditor(s,roomFor(i))
 manual.fast()
 $('.grid-dialog [data-act=applyGrid]').textContent='변경사항 저장'
}
function roomRanks(i){
 if(!head()||!headAuth)return
 const {room,people,rules}=roomEditor(s,roomFor(i))
 if(!people.length)return
 rankEditor({people,dialog,modal,esc,message,save:rows=>{
  try{
   const byId=new Map(rows.map(v=>[v.id,v]))
   const next=updateRoom(s,room,people.map(p=>({...p,...byId.get(p.id)})),rules)
   remember();s=next;modal.close();render();toast(roomName(room)+' 성적 순위를 저장했습니다.')
  }catch(e){message(e.message)}
 }})
}
const temporaryFields=()=>roomField('temporaryPin','담임 임시 비밀번호')+roomField('temporaryRepeat','임시 비밀번호 확인')
async function temporaryCredential(room){
 const value=$('#temporaryPin').value
 if(value!==$('#temporaryRepeat').value)throw Error('임시 비밀번호가 일치하지 않습니다.')
 if(value===$('#resetHeadPin')?.value)throw Error('부장 비밀번호와 다르게 설정하세요.')
 return cloud.credentialFor(room,value)
}
function setupRoom(i){
 if(!headAuth||!head()||s.demo)return
 const room=roomFor(i)
 dialog(roomName(room)+' 학급 개설','<div class="pin-fields"><p>현재 부장 명단의 '+roomEditor(s,room).people.length+'명을 그대로 등록합니다. 담임은 처음 입장할 때 임시 비밀번호를 본인 비밀번호로 바꿉니다.</p>'+temporaryFields()+'</div>',finish('createRoom:'+i,'학급 개설'))
}
async function createRoom(i){
 if(!headAuth||!head()||s.demo||i<1||i>12)return
 const room=roomFor(i),key=keyFor(room)
 await lockTask('createRoom:'+i,async()=>{
  if(s.people.some(p=>parseInt(p.grade)!==+scope.grade))throw Error('현재 학년의 명단만 열어 주세요.')
  if(inbox.items.some(item=>item.room.prev===room.prev)||s.submissions?.[key])throw Error('이미 등록된 반입니다. 새로고침하세요.')
  const {code}=await cloud.school(headAuth,true)
  if(await cloud.registered(room,code))throw Error('이미 등록된 반입니다. 새로고침하세요.')
  const copy=structuredClone(s)
  for(const p of roomEditor(copy,room).people){p.roomId=p.id;p.roomKey=key}
  const state={...init(),k:s.k,...projectRoom(copy,room),room}
  const credential=await temporaryCredential(room)
  const login=await cloud.register(room,credential,code,true)
  const draft={id:crypto.randomUUID(),state,tab:0,stamp:Date.now(),time:showTime(Date.now())}
  const revision=await cloud.submit(login,state,draft,'','head')
  copy.source={...scope};copy.submissions={...s.submissions,[key]:revision}
  s=copy;history=[];future=[];dirty=true;checkpointHead()
  await refresh()
  dialog(roomName(room)+' 개설 완료','<p>담임 선생님에게 학교 공통 주소와 방금 정한 임시 비밀번호를 알려 주세요.</p>',btn('cancel','확인','','primary'))
 })
}
function resetClass(){
 if(!head()||!inbox.items.length)return
 const title=scope.year+'학년도 '+scope.grade+'학년'
 const rooms=inbox.items.map(v=>opt(v.room.prev,v.room.prev+'반 · '+v.state.people.length+'명')).join('')
 dialog('담임 비밀번호 초기화','<div class="pin-fields"><label>'+esc(title)+' · 대상 학급<select id="resetRoom"><option value="">반을 선택하세요</option>'+rooms+'</select></label>'+pinField('resetHeadPin','부장 배정 비밀번호 확인')+temporaryFields()+
  '<p class="hint">선택한 반의 학교 저장본은 그대로 유지됩니다. 기존 기기 연결이 해제되므로 기기에만 남은 내용은 먼저 저장하세요. 담임은 임시 비밀번호로 한 번 입장해 본인 비밀번호를 정합니다.</p></div>',finish('issueTemporary','임시 비밀번호 설정'))
 $('#resetRoom').focus()
}
async function issueTemporary(){
 if(!head())return
 const prev=$('#resetRoom').value
 if(!inbox.items.some(item=>item.room.prev===prev))return message('초기화할 학급을 선택하세요.')
 const room={...scope,prev}
 await lockTask('issueTemporary',async()=>{
  await cloud.resetTeacher(room,$('#resetHeadPin').value,await temporaryCredential(room))
  cache.delete(keyFor(room))
  dialog(roomName(room)+' 임시 비밀번호 설정 완료','<p>방금 정한 임시 비밀번호를 해당 담임 선생님에게만 알려 주세요. 담임은 학교 공통 주소에서 우리 반을 열어 새 비밀번호를 설정할 수 있습니다.</p>',btn('cancel','확인','','primary'))
  refresh()
 })
}
// Each signed-in head gets a serial queue per grade. A submitted teacher edit
// is replayed only on the originating device. A school checkpoint is published
// once the corresponding teacher writes are complete.
const headCopies=new Map()
const gradeKey=source=>source.year+'-'+source.grade
function headCopy(){
 const key=gradeKey(scope)
 if(!headCopies.has(key)){
  const device=accounts.openDevice({...scope,prev:'head'},firebase.tenant)
  headCopies.set(key,{key,device,store:headStorage(firebase,key),writing:Promise.resolve(),pending:0,edits:[],base:null})
 }
 return headCopies.get(key)
}
function headSavePending(){
 return [...headCopies.values()].some(copy=>copy.pending||copy.error||copy.conflict||copy.edits.length)
}
function headStatus(copy=headCopy()){
 const node=$('[data-act=headSync]')
 if(!node||!head()||headCopies.get(gradeKey(scope))!==copy)return
 node.textContent=copy.conflict?'저장본 선택':copy.error?'저장 재시도':copy.loading?'불러오는 중…':copy.pending||copy.sending?'저장 중…':copy.edits.length?'전송 대기':copy.base?'학교 저장 ✓':'자동 저장'
 node.title=copy.error||'학급 수별 배정안과 수동 조정 내역은 같은 학교와 학년에서 이어집니다. 누르면 바로 저장합니다.'
 node.classList.toggle('sync-failed',!!copy.error||!!copy.conflict)
 node.disabled=!!(copy.pending||copy.loading||copy.sending)
}
function checkedState(snapshot,key){
 const state=validateWork({version:'class-1',state:snapshot.state})
 if(state.source&&gradeKey(state.source)!==key)throw Error('해당 학년의 작업을 확인하세요.')
 return state
}
async function restoreHead(copy,auth){
 const device=await copy.device
 const local=device.value
 let remote
 try{remote=(await copy.store.read(auth))?.record}
 catch(e){
  copy.error=e.message
  if(!local.work)throw e
 }
 // A previously synchronized copy must not repopulate a cleared grade.
 if(!remote&&!copy.error&&local.baseId&&!local.unsynced)return null
 const pending=local.work&&(local.unsynced||!local.workId)
 copy.base=local.baseId||null
 let chosen=local
 if(remote&&(!pending||remote.id===local.workId)){
  chosen={work:remote.work,workId:remote.id,baseId:remote.id,unsynced:false}
  copy.base=remote.id
 }else if(remote&&pending&&remote.id!==copy.base){
  copy.conflict=remote
 }
 if(!chosen.work)return null
 const snapshot=await copy.store.unpack(chosen.work,auth)
 checkedState(snapshot,copy.key)
 if(chosen!==local&&(!local.work||local.workId!==chosen.workId||local.unsynced))await device.save(chosen)
 return {snapshot,upload:pending&&chosen===local&&!copy.conflict}
}
async function resumeGrade(){
 const current=inbox,copy=headCopy(),auth=headAuth
 copy.loading=true
 headStatus(copy)
 const setting=cloud.headCriteria(scope,auth).then(value=>{
  copy.criteria=value
  if(current===inbox){s.criteria=value;render()}
 }).catch(()=>{if(current===inbox)toast('분류 설정을 확인할 수 없습니다. 연결 후 다시 입장하세요.')})
 copy.restoring=Promise.all([restoreHead(copy,auth),setting]).then(([result])=>result)
 try{
  const result=await copy.restoring
  if(!result||current!==inbox||dirty||s.people.length)return
  copy.edits=result.snapshot.edits||[]
  s=result.snapshot.state;dirty=!!s.people.length;syncIds();go(0)
  if(result.upload){copy.migrating=true;checkpointHead()}
  if(copy.conflict)toast('이 기기와 학교에 각각 배정안이 있습니다. 상단에서 저장본을 선택하세요.')
  else toast(scope.grade+'학년 작업을 이어서 엽니다.'+(s.plans.length?' 반 배정표에서 배정안을 확인하세요.':''))
 }catch(e){
  copy.error=e.message
  if(current===inbox)toast('배정안을 불러오지 못했습니다. '+e.message)
 }finally{
  copy.loading=false
  if(current===inbox){headStatus(copy);refresh()}
 }
}
function checkpointHead(){
 if(cleaning||practice||!head()||!headAuth)return
 const key=gradeKey(scope),copy=headCopy(),auth=headAuth
 copy.pending++
 headStatus(copy)
 queueMicrotask(()=>{
  if(!head()||headCopies.get(key)!==copy){copy.pending--;return}
  const state=structuredClone(gradeKey(scope)===key?s:gradeSessions.get(key)?.state)
  const edits=structuredClone(copy.edits)
  copy.writing=copy.writing.then(async()=>{
   if(!state||state.source&&gradeKey(state.source)!==key)throw Error('작업 학년을 확인하세요.')
   await copy.restoring
   const device=await copy.device
   const item=await copy.store.pack(state,edits)
   await device.save({work:item.work,workId:item.id,baseId:copy.base,unsynced:true})
   if(copy.conflict||edits.length||copy.pending>1)return
   await copy.store.write(auth,copy.base,item)
   copy.base=item.id
   await device.save({baseId:item.id,unsynced:false})
   if(copy.migrating&&head()&&headCopy()===copy){
    copy.migrating=false
    syncNotice('기존 배정안을 학교에 저장했습니다',scope.grade+'학년 · 새 기기에서도 같은 배정 비밀번호로 이어갈 수 있습니다.','sent')
   }
   copy.error=''
  }).catch(e=>{
   if(e.different)copy.conflict=true
   copy.error=e.message
   if(head()&&scope&&gradeKey(scope)===key)toast(e.message)
  }).finally(()=>{copy.pending--;headStatus(copy)})
 })
}
async function headSync(){
 const copy=headCopy()
 if(copy.pending||copy.loading||copy.sending)return
 if(copy.edits.length){sendHeadEdits();return}
 if(!copy.conflict&&!copy.error){if(s.people.length||copy.base)checkpointHead();else toast('명단을 수합하거나 배정하면 자동으로 저장됩니다.');return}
 try{
  const auth=headAuth,record=(await copy.store.read(auth))?.record
  if(auth!==headAuth||copy!==headCopy())return
  if(record&&record.id!==copy.base){
   const snapshot=await copy.store.unpack(record.work,auth)
   const remote=checkedState(snapshot,copy.key)
   if(auth!==headAuth||copy!==headCopy())return
   copy.conflict={record,remote}
   const describe=state=>state.people.length+'명 · 배정안 '+state.plans.length+'개'
   dialog('이어갈 배정안 선택','<p>두 곳에서 변경한 내용이 다릅니다. 선택한 작업으로 이어갑니다.</p><p>다른 기기에서 저장한 작업　'+describe(remote)+'</p><p>현재 기기의 작업　'+describe(s)+'</p><p class="hint">두 작업을 모두 보관하려면 먼저 현재 기기의 작업을 파일로 저장하세요.</p>',btn('cancel','닫기')+btn('keepHead','현재 기기 사용')+btn('takeHead','학교 저장본 열기','','primary'))
  }else{
   copy.conflict=null
   copy.restoring=null
   checkpointHead()
  }
 }catch(e){toast(e.message)}
}
async function chooseHead(local){
 const copy=headCopy(),conflict=copy.conflict
 if(!conflict?.record)return
 if(local&&!confirm('다른 기기에서 저장한 배정안을 현재 기기의 내용으로 바꿀까요?'))return
 if(!local){
  const device=await copy.device
  await device.save({work:conflict.record.work,workId:conflict.record.id,baseId:conflict.record.id,unsynced:false})
  s=conflict.remote;history=[];future=[];dirty=true;syncIds()
 }
 copy.base=conflict.record.id;copy.conflict=null;copy.error='';copy.restoring=null
 modal.close()
 if(local)checkpointHead()
 go(0)
 refresh()
}
const gradeSessions=new Map()
function switchScope(choice){
 if(headCopy().sending||headCopy().loading){
  $('#syncYear').value=scope.year;$('#syncGrade').innerHTML=openGrades(scope.year,scope.grade)
  return toast('담임에게 수정 내용을 전송하고 있습니다. 잠시 후 학년을 전환하세요.')
 }
 $('#roomNotice')?.remove()
 const next=choice?{year:choice.slice(0,4),grade:choice.at(-1)}:{year:$('#syncYear').value,grade:$('#syncGrade').value}
 if(next.year===scope.year&&next.grade===scope.grade)return
 gradeSessions.set(scope.year+'-'+scope.grade,{state:s,history,future,dirty,originFocus})
 const saved=gradeSessions.get(next.year+'-'+next.grade)
 scope=next;cache=new Map();inbox=initialInbox();s=saved?.state||init()
 history=saved?.history||[];future=saved?.future||[];dirty=saved?.dirty||false
 originFocus=saved?.originFocus||''
 serial=0;syncIds();go(0);if(saved)refresh();else resumeGrade()
}
function mergeInbox(automatic=false){
 const pending=pendingRooms()
 if(!pending.length)return
 if(headCopy().edits.length)return toast('담임에게 전송할 수정 내용이 남아 있습니다. 먼저 새로고침하세요.')
 const base=s.demo?init():s
 if(s.source&&(s.source.year!==scope.year||s.source.grade!==scope.grade))throw Error('열어 둔 작업과 수합할 학년도·학년이 다릅니다.')
 const {state,removed}=mergeSubmissions(base,pending.map(item=>tagRoom(item.state,item.room)))
 if(!automatic){
  const text=pending.map(v=>v.room.prev+'반').join(', ')+'의 최신 저장본을 반영하면 '+state.people.length+'명이 됩니다. 해당 반의 직접 수정한 정보와 반 내부 조건은 최신 저장본으로 바뀝니다.'+(s.plans.length?' 현재 '+s.k+'개 반의 배정안과 이동 고정이 초기화됩니다.':'')+(removed?' 연결이 끊어지는 조건 '+removed+'건이 있습니다.':'')+' 반영할까요?'
  if(!confirm(text))return
  remember(false,false)
 }
 state.source={...scope}
 state.submissions={...base.submissions}
 for(const item of pending)state.submissions[keyFor(item.room)]=item.revision
 s=state;syncIds();render()
}
// A complete classroom document stays encrypted in its existing mailbox.
// Only changes made by an actual edit are published, never a file load,
// auto-collection, grade switch, or movement of a card on the plan.
function trackHeadEdits(current){
 if(practice||!head()||!current.source||!current.submissions)return
 const before=structuredClone(current),target=inbox,copy=headCopy()
 queueMicrotask(()=>{
  if(!head()||target!==inbox)return
  const jobs=headChanges(before,s,scope)
  if(!jobs.length)return
  copy.edits.push(...jobs)
  if(!navigator.onLine)syncNotice('기기에 저장했습니다','연결이 복구되면 담임 화면에 자동으로 반영합니다.','error')
  sendHeadEdits()
 })
}
function sendHeadEdits(){
 if(cleaning)return
 const copy=headCopy(),target=inbox,auth=headAuth,boxes=cache
 if(copy.sending||!copy.edits.length||!auth||!navigator.onLine)return
 const sent=[]
 copy.sending=(async()=>{
  while(copy.edits.length&&target===inbox&&head()){
   const job=copy.edits[0]
   if(gradeKey(job.room)!==gradeKey(scope))throw Error('동기화할 학년을 다시 확인하세요.')
   const item=await cloud.editRoom(job.room,job.delta,auth,boxes)
   if(target!==inbox)return
   copy.edits.shift()
   target.writes=(target.writes||0)+1
   target.items=target.items.filter(v=>v.room.prev!==job.room.prev).concat(item).sort((a,b)=>a.room.prev-b.room.prev)
   sent.push(item)
   copy.syncError=''
  }
  if(target!==inbox||!sent.length)return
  const names=[...new Set(sent.map(v=>roomName(v.room)))].join(', ')
  syncNotice(names+' 담임에게 반영했습니다',sent.length===1?sent[0].summary:'학생 정보와 조건을 저장했습니다.','sent')
 })().catch(e=>{
  copy.syncError='담임 동기화 대기 · '+e.message
  if(target===inbox)syncNotice('이 기기에 변경 내용을 보관합니다',copy.syncError,'error')
 }).finally(()=>{
  copy.sending=null
  if(target===inbox){
   if(!copy.edits.length)applyIncoming()
   checkpointHead()
   renderInbox()
  }
 })
}

// Older head checkpoints predate stable classroom IDs. Attach only
// unambiguous matches, even when no new submission is pending.
function attachClassIds(items){
 if(!s.source||gradeKey(s.source)!==gradeKey(scope)||!s.people.some(p=>!p.roomKey))return
 for(const {room,state} of items){
  const key=keyFor(room)
  if(!s.submissions?.[key])continue
  const local=s.people.filter(p=>roomName(p)===roomName(room))
  for(const p of local.filter(p=>!p.roomKey)){
   const matches=state.people.filter(q=>q.num===p.num&&q.num)
   if(matches.length!==1||local.filter(q=>q.num===p.num).length!==1)continue
   if(matches[0].name!==p.name&&state.people.some(q=>q.name===p.name))continue
   if(local.some(q=>q.roomId===matches[0].id))continue
   p.roomKey=key;p.roomId=matches[0].id
  }
 }
}

function applyIncoming(){
 if(cleaning||practice||!head()||headCopy().conflict||headCopy().sending||headCopy().edits.length||s.demo)return
 const pending=pendingRooms()
 if(!pending.length||$('#walkthrough'))return
 if(!s.source&&(s.people.length||dirty))return
 if(s.source&&gradeKey(s.source)!==gradeKey(scope))return
 const other=pending.filter(item=>item.actor!=='head'||roomDelta(projectRoom(s,item.room),item.state).changed)
 const detail=other.map(v=>roomName(v.room)+' · '+(v.summary||'저장본 갱신')).join(' / ')
 if(modal.open||$('#query')?.matches(':focus')||$('.in-flight')){
  if(detail&&inbox.alerted!==detail){
   inbox.alerted=detail
   syncNotice('새 저장본이 도착했습니다',detail+' · 편집을 마치면 반영합니다.')
  }
  return
 }
 try{
  const first=!s.source,hadPlans=!!s.plans.length
  if(first)mergeInbox(true)
  else{
   const changed=pending.filter(item=>roomDelta(projectRoom(s,item.room),item.state).changed||
    s.people.some(p=>!p.roomKey&&roomName(p)===roomName(item.room)))
   if(changed.length){
    s=reconcileGrade(s,changed)
    history=[];future=[];syncIds()
   }
   for(const item of pending)s.submissions[keyFor(item.room)]=item.revision
   if(changed.length)render()
   if(dirty||hadPlans)checkpointHead()
  }
  inbox.alerted=''
  if(other.length&&!first){
   const actor=other.every(item=>item.actor==='teacher')?'담임 선생님이 수정했습니다':'최신 저장본을 반영했습니다'
   syncNotice(actor,detail)
  }else if(first&&other.length)syncNotice('학급 저장본을 수합했습니다',other.length+'개 반 · '+s.people.length+'명')
  renderInbox()
 }catch(e){
  inbox.message='현재 배정표를 유지했습니다. '+(e.message||'학급 저장본을 확인하세요.')
  if(inbox.alerted!==inbox.message)syncNotice('최신 저장본 반영 대기',inbox.message,'error')
  inbox.alerted=inbox.message
  renderInbox()
 }
}

// Keep the teacher on the same tab, row and field, including unfinished
// text. Incoming edits never call the input handlers or trigger a save.
function showTeacherState(state,updated,previous){
 $('#numberRequest[open]')?.close()
 const room=s.room,focus=document.activeElement
 const row=focus?.closest('[data-uid]')?.dataset.uid
 const field=focus?.dataset.key,fieldId=focus?.id
 const caret=focus?.selectionStart,end=focus?.selectionEnd
 const scroll=$('.grid-scroll')?.scrollTop||0
 const editor=drafts.editor()
 const current={state:s,tab,editor,fields:tab===1?Object.fromEntries($$('.rule-grid input[id],.rule-grid select[id]').map(el=>[el.id,el.value])):null}
 const view=updated||alignDraft(current,previous||s,state,room)
 const valid=validateWork({version:'class-1',state:structuredClone(view.state)})
 if(valid.people.some(p=>roomName(p)!==roomName(room))||valid.plans.length)throw Error('수신한 반 정보를 확인하세요.')
 s={...valid,room};history=[];future=[];serial=0;syncIds()
 if(editor&&!view.editor)modal.close()
 drafts.attach(drafts.storage)
 drafts.restore(view)
 const active=row&&field?$('#gridBody tr[data-uid="'+row+'"] [data-key="'+field+'"]'):fieldId?document.getElementById(fieldId):null
 if(active){
  active.focus({preventScroll:true})
  if(caret!=null&&active.setSelectionRange)active.setSelectionRange(caret,end)
 }
 if($('.grid-scroll'))$('.grid-scroll').scrollTop=scroll
}
// Incoming requests are display data only. Refresh the read-only labels
// without replacing a focused input or signing the recipient up for a save.
function updateReceived(){
 if(!teacher()||practice)return
 const next=teacherSync?.auth?.incoming||[],together=teacherSync?.auth?.incomingTogether||[]
 const namesakes=teacherSync?.auth?.namesakes||[]
 if(next===incomingApart&&together===incomingTogether&&namesakes===gradeNamesakes)return
 const changed=JSON.stringify(namesakes)!==JSON.stringify(gradeNamesakes)
 gradeNamesakes=namesakes
 const diff=(a,b)=>{
  const previous=new Set(b.map(x=>JSON.stringify(x)))
  return a.filter(x=>!previous.has(JSON.stringify(x)))
 }
 const pairs=(apart,withPeers)=>[...apart,...withPeers.map(p=>({...p,same:true}))]
 const current=pairs(next,together),before=pairs(incomingApart,incomingTogether)
 const added=diff(current,before),removed=diff(before,current)
 if(!changed&&!added.length&&!removed.length)return
 incomingApart=next;incomingTogether=together
 if($('#roster'))roster()
 if($('#receivedRules'))$('#receivedRules').innerHTML=receivedRules()
 manual.showReceived()
 if(!added.length&&!removed.length)return
 const list=added.length?added:removed
 const pair=list[0]
 const detail=pair.num+'번 '+pair.name+' ↔ '+pair.from+'반 '+(pair.number?pair.number+'번 ':'')+pair.peer
 const kind=pair.same?'함께':'분리'
 syncNotice(added.length?'다른 반에서 '+kind+' 조건이 도착했습니다':'다른 반의 '+kind+' 조건이 해제됐습니다',detail+(list.length>1?' 외 '+(list.length-1)+'건':''))
}
function teacherSaved(result,explicit){
 if(result.merged)showTeacherState(result.state,result.draft)
 if(result.incoming){
  syncNotice('두 화면의 수정을 합쳤습니다',(result.incoming.summary||'학생 정보')+' · 같은 항목은 나중에 저장한 값이 적용됩니다.')
 }else if(result.summary||explicit){
  syncNotice('부장 화면에 전달했습니다',roomName(s.room)+' · '+(result.summary||'중간 저장 완료'),'sent')
 }
 updateReceived()
}
let checking=false,connectionError=false,lastBackgroundCheck=0
async function liveCheck(force=false){
 if(practice||cleaning||$('#numberRequest[open]')||modal.matches('.cleanup[open]')||checking||!navigator.onLine||role==='home')return
 if(document.hidden){
  if(!head()||Date.now()-lastBackgroundCheck<12000)return
  lastBackgroundCheck=Date.now()
 }
 const active=session
 checking=true
 try{
  if(teacher()){
   await checkCriteria(force).catch(()=>{})
   if(active!==session)return
   if(watcher){
    const changes=watcher.changes(cloud.watchTargets(teacherSync.auth),force)
    if(changes?.size===0){updateReceived();return}
   }
   const ready=()=>!cleaning&&!$('#numberRequest[open]')&&!unsavedAt&&active===session&&teacher()&&!drafts.busy&&!drafts.problem&&!$('#handoff')&&!$('#walkthrough')&&
    (!modal.open||modal.matches('.record,.grid-dialog,.ranking:not(.drag-rank)'))
   await teacherSync.pull(ready,(auth,previous,delta)=>{
    if(delta?.changed){
     showTeacherState(auth.state,null,previous)
     syncNotice(auth.actor==='head'?'부장 선생님이 수정했습니다':'다른 기기에서 수정했습니다',roomName(s.room)+' · '+(auth.summary||delta.summary))
    }else{
     drafts.attach(drafts.storage);drafts.update()
     if(auth.actor==='head'&&['부장 제출 처리','중간 저장으로 변경'].includes(auth.summary))syncNotice('부장 선생님이 저장 상태를 변경했습니다',roomName(s.room)+' · '+auth.summary)
    }
   })
   if(active===session)updateReceived()
  }else if(head()){
   const target=inbox,copy=headCopy()
   if(target.loading||copy.loading||copy.sending||target.authError)return
   if(!target.stamp){if(force||target.message&&Date.now()-(target.lastAttempt||0)>15000)await refresh();return}
   if(copy.edits.length&&(!copy.syncError||force)){sendHeadEdits();return}
   if(!modal.open&&!copy.edits.length&&!target.message)applyIncoming()
   if(watcher){
    if(!force&&target.message&&Date.now()-target.lastAttempt<15000)return
    const changed=watcher.changes(cloud.watchTargets(null,headAuth,scope,cache),force||!!target.message)
    if(!changed||changed.size)await refresh(changed)
    return
   }
   if(force||Date.now()-target.stamp>30000||!headAuth.registrar){await refresh();return}
   const tick=await cloud.gradeTick(headAuth)
   if(target!==inbox||!tick||tick===target.tick)return
   target.tick=tick
   await refresh()
  }
  connectionError=false
 }catch(e){
  if(active===session&&!connectionError){
   connectionError=true
   syncNotice('변경 사항 확인 대기',e.message||'연결 후 다시 확인합니다.','error')
  }
 }finally{checking=false}
}

async function refresh(changed=null){
 if(practice||cleaning||modal.matches('.cleanup[open]')||!headAuth||inbox.loading||headCopy().loading||headCopy().sending||$('#walkthrough'))return
 const target=inbox,writes=target.writes
 target.loading=true
 target.lastAttempt=Date.now()
 if(!target.stamp)renderInbox()
 else if($('#inbox [data-act=refresh]'))$('#inbox [data-act=refresh]').disabled=true
 try{
  const result=await cloud.readGrade(scope,headAuth,cache,changed instanceof Set?changed:null)
  if(target!==inbox||writes!==target.writes)return
  target.message='';target.authError=false
  const items=[]
  for(const item of result.items){
   try{
    const state=validateWork({version:'class-1',state:item.state})
    if(!state.people.length&&!state.rules.length&&state.room&&roomName(state.room)===roomName(item.room)){
     items.push({...item,state:{...init(),room:item.room}})
    }else items.push({...item,state:teacherWork(state,item.room)})
   }
   catch{result.failures.push({room:item.room,message:'명단 형식을 확인하세요.'})}
  }
  Object.assign(target,{...result,items,stamp:Date.now()})
  attachClassIds(items)
  const copy=headCopy()
  if(copy.edits.length){sendHeadEdits();return}
  applyIncoming()

 }catch(e){if(target===inbox){target.message=e.message;target.authError=!!e.authError}}
 finally{target.loading=false;if(target===inbox)renderInbox()}
}
if(!practice){
 setInterval(liveCheck,2400)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)liveCheck(true)})
 window.addEventListener('online',()=>liveCheck(true))
 window.addEventListener('focus',()=>liveCheck(true))
 modal.addEventListener('close',()=>{if(head()&&!modal.open)applyIncoming()})
}
function renew(){
 dialog('배정용 비밀번호 재확인','<div class="pin-fields">'+pinField('renewPin','배정용 비밀번호')+'<p class="hint">현재 작업을 유지하면서 학급 저장 현황을 다시 확인합니다.</p></div>',finish('renewAccess','다시 인증'))
}
async function renewAccess(){
 await lockTask('renewAccess',async()=>{
  const auth=await openAssignment(firebase,$('#renewPin').value)
  if(!auth)throw Error('배정용 비밀번호가 맞지 않습니다.')
  headAuth=auth;assignmentKey=auth.privateKey;cache=new Map()
  modal.close();refresh()
 })
}
async function sharedAddress(){
 const user=headAuth
 if(!user)return
 dialog('학교 공통 주소','<p>공통 주소를 확인하고 있습니다.</p>',btn('cancel','닫기'),'school-address')
 try{
  const info=await cloud.school(user,true)
  if(user!==headAuth||!modal.open||!modal.classList.contains('school-address'))return
  registration=info.code
  showAddress(registration,!!firebase.tenant,firebase.profile?.name||'')
 }catch(e){if(user===headAuth&&modal.classList.contains('school-address'))message(e.message)}
}
async function copySchool(){
 const input=$('#staffUrl')
 input.select()
 try{
  await navigator.clipboard.writeText(input.value)
  if(input.isConnected)modal.querySelector('[data-act=copySchool]').textContent='복사 완료'
 }catch{message('선택한 학교 공통 주소를 복사하세요.')}
}
function nextRecord(id){
 const rows=[...s.people].sort(order)
 return rows[rows.findIndex(p=>p.id===id)+1]?.id
}
function roomTools(){
 if(practice)return labTools()
 const rooms=new Set(s.people.filter(p=>p.prev).map(roomName))
 if(teacher())return '<div class="room-tools apart"><span data-save-note>'+esc(s.room.year)+'학년도 · '+(dirty||drafts.storage?.value.draft?'중간 저장 · 수정 중':teacherSync?.auth?.revision?'제출 완료 · '+showTime(teacherSync.auth.revision):'아직 제출하지 않았습니다.')+'</span><div class="row">'+reviewMissing()+btn('ranks',s.people.some(p=>p.rank)?'성적 순위 수정':'순위 입력 (선택)','chart','soft')+'</div></div>'
 return '<div class="room-tools apart"><b>'+rooms.size+'개 반 · '+s.people.length+'명</b><div class="row">'+btn('backupRoom','반별 백업 (.json)','lock','text')+btn('join','이전 파일 수합','open','text')+'</div></div>'
}
function chooseRoom(){
 const rooms=[...new Set(s.people.filter(p=>p.grade&&p.prev).map(roomName))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}))
 if(!rooms.length)return toast('학년과 반을 확인하세요.')
 const option='<label>백업할 학급<select id="exportRoom">'+rooms.map(v=>opt(v,v,rooms[0])).join('')+'</select></label>'
 dialog('반 파일 백업 (.json)','<div class="pin-fields">'+option+roomField('classPin','파일 비밀번호')+roomField('classConfirm','비밀번호 확인')+'<p class="hint">반배정 노트에서 다시 여는 암호화 백업입니다. 엑셀로 보려면 ‘엑셀 받기’를 선택하세요. 부장 선생님께 제출하려면 저장·제출을 눌러 주세요.</p></div>',finish('downloadRoom','백업 저장 (.json)'))
}
async function downloadRoom(){
 const token=session
 await lockTask('downloadRoom',async()=>{
  const name=$('#exportRoom').value
  const file=classFile(s,name)
  const value=$('#classPin').value
  if(value!==$('#classConfirm').value)throw Error('비밀번호 두 칸이 일치하지 않습니다.')
  const access=await classAccess(value)
  const doc=await seal({...file,schoolId:firebase.uid},assignmentPublicKey,access)
  if(token!==session)return
  download(doc,name.replace(/\s/g,'_')+'_반파일.json')
  modal.close()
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
 dialog('배정 조건 추가','<div class="formgrid">'+picker('who','학생',id)+'<label>추가할 조건<select id="quickKind">'+opt('apart','다른 반으로')+opt('same','같은 반으로')+opt('fixed','지정 반 변경')+(inputTraits(s.criteria).length?opt('tags','학생 특성 수정'):'')+'</select></label></div><div id="otherPicker">'+manual.listField('otherNames','상대 학생 · 쉼표로 여러 명 입력','예) 김봄, 이여름, 2반 7번')+'</div><div id="quickDetails"></div><p class="hint">기존 배정과 이동 고정을 최대한 유지합니다. 적용하기 전에 바뀌는 학생을 먼저 보여 드립니다.</p>',finish('tryRule','변경 미리보기'))
 quickDetails()
}
function quickDetails(){
 const p=person(+$('#who').value),kind=$('#quickKind').value
 $('#otherPicker').hidden=['fixed','tags'].includes(kind)
 $('#otherNames').dataset.list=p?.id||0
 manual.hint($('#otherNames'))
 $('#quickDetails').innerHTML=kind==='fixed'?'<label>지정 반<select id="quickTo">'+choices(p?.fixed)+'</select></label>':kind==='tags'?'<div class="taglist">'+Object.entries(tags).filter(([k])=>inputTraits(s.criteria).includes(k)).map(([k,t])=>'<label class="row"><input type="checkbox" name="qtag" value="'+k+'" '+(p?.tags.includes(k)?'checked':'')+'>'+t+'</label>').join('')+'</div>':''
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
 if(change.kind==='tags')change.tags=editTags(s.criteria,person(change.id).tags,change.tags)
 if(change.tags.includes('mid')&&change.tags.includes('high'))return message('생활지도 필요 상·중에서 하나만 선택하세요.')
 review(change)
}
function review(change){
 if(!head())return
  try{
   revision=revise(s,change)
   const {changes,draft}=revision
   const p=draft.people.find(p=>p.id===change.id)
   const what=change.kind==='tags'?(showTags(p)||'학생 특성 없음'):change.kind==='fixed'?(p.fixed?p.fixed+'반 지정':'지정 해제'):change.label
   dialog('변경 미리보기','<p>'+(change.kind==='batch'?'':'<b>'+esc(fullname(p))+'</b>　')+esc(what)+'</p>'+(changes.length?'<p>'+s.plans.length+'개 배정안에서 총 '+changes.length+'건이 이동합니다.</p><div class="room-summary">'+changes.map(m=>'<div class="apart"><b>'+planLabel(s,m.i)+' · '+esc(m.name)+'</b><span>'+m.from+'반 → '+m.to+'반</span></div>').join('')+'</div>':'<p class="ok">이동 없이 조건만 반영됩니다.</p>')+'<p class="hint">적용 후 실행 취소로 이전 상태를 복원할 수 있습니다.</p>',finish('applyRevision','조건 적용'))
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

function ranks(draft){
 if(!teacher()||!s.people.length)return
 rankEditor({people:s.people,draft:draft||null,dialog,modal,esc,message,save:rows=>{
  remember(true)
  const updates=new Map(rows.map(v=>[v.id,v]))
  for(const p of s.people)Object.assign(p,updates.get(p.id))
  byRank=true;modal.close();render();toast(practice?'연습 순위를 확정했습니다. 제출 연습을 눌러 보세요.':'성적 순위를 확정했습니다. 중간 저장됩니다.')
 }})
}
// The practice document never loads services.js or an authenticated session.
function labPortal(){
 document.body.dataset.role='home'
 $('#files').innerHTML=btn('leave','연습 종료','exit','quiet')
 $('#steps').replaceChildren()
 view.innerHTML='<section class="entry"><div class="entry-art"></div><div class="entry-content">'+
  '<h1>가상 명단으로 연습하기</h1><p>비밀번호 없이 연습할 수 있습니다. 실제 학생 정보는 입력하지 마세요.</p><div class="doors">'+
  btn('practiceTeacher','<span class="door-icon">'+icon('edit')+'</span><span><b>담임 연습</b><small>1반 명단을 수정하고 부장 역할로 이어서 배정해 보세요.</small></span>'+icon('next'),'','door')+
  btn('practiceHead','<span class="door-icon">'+icon('users')+'</span><span><b>부장 연습</b><small>10개 반 220명으로 바로 배정해 보세요.</small></span>'+icon('next'),'','door')+
  '</div>'+demoLinks()+'</div></section>'
 $('#foot').textContent='연습 내용은 이 탭에서만 유지됩니다. 실제 학급에 저장하거나 전송하지 않습니다.'
}
function labActions(){
 if(tour)return (teacher()&&!s.people.length?'':tour.playButton())+
  btn('practiceAgain','다시 시작','redo','quiet')+btn('leave','시연 종료','exit','quiet')
 return (teacher()?btn('roomSave','제출 연습','next','soft'):btn('practiceTeacher','담임 연습','edit','soft'))+
  btn('practiceAgain','다시 시작','redo','quiet')+btn('leave','연습 종료','exit','quiet')
}
function labTools(){
 if(tour)return tour.banner()
 const banner=(title,tip,actions)=>'<section class="lab-tools"><div><b>'+title+'</b><span>'+tip+'</span></div><div class="row">'+actions+'</div></section>'
 if(teacher()){
  const ranked=s.people.every(p=>p.rank)
  const tip=apartExample?'1번은 다른 반에서 분리 요청을 받았습니다. 2번과 3번은 성이 달라도 이름이 같아 서로 다른 반에 배정됩니다.':ranked?'순위가 정해졌습니다. 제출 연습을 눌러 부장 역할로 이어가세요.':
   s.rules.length?'관계 조건 '+s.rules.length+'건을 입력했습니다. 제출 연습을 눌러 부장 역할로 이어가세요.':
   '빠른 입력에서 1번의 떨어뜨릴 학생 칸에 4, 5를 적어 보세요.'
  return banner('담임 · 가상 1반',tip,btn('ranks',ranked?'순위 수정':'순위 입력 (선택)','chart'))
 }
 const count=new Set(s.people.map(p=>p.prev)).size
 const tip=lab.submitted?'담임 제출본 · 1반 '+lab.submitted.count+'명 · 관계 조건 '+lab.submitted.conditions+'건'+(lab.submitted.removed?' · 연결 해제 '+lab.submitted.removed+'건':''):
  '학생을 직접 수정하거나 배정 조건을 확인한 뒤 배정해 보세요.'
 return banner('부장 · 가상 '+count+'개 반 수합',tip,
  btn('practiceSize','명단 크기 변경','users')+btn('run',plan()?'다른 안 만들기':'자동 반배정','play','primary'))
}
function fastInput(){
 manual.fast()
 if(!practice)return
 if(tour)tour.grid()
 const rows=[...$('#gridBody').rows]
 if(teacher()){
  rows[0]?.querySelector('[data-key=name]').select()
 }else{
  const renumber=()=>{
   const next=Math.max(0,...s.people.filter(v=>v.grade===$('#batchGrade').value&&v.prev===$('#batchRoom').value).map(v=>Number(v.num)||0))
   if(!rows.some(r=>r.querySelector('[data-key=name]').value))rows.forEach((r,i)=>r.querySelector('[data-key=num]').value=next+i+1)
  }
  renumber()
  $('#batchGrade').onchange=$('#batchRoom').onchange=renumber
 }
}
function practiceFit(){
 if(!head())return
 const {short,need}=capacity(s)
 if(!short||need>60)return
 modal.close()
 remember(true)
 s.balance.cap=need
 run()
}
function labTeacher(){
 if(head())lab.keepHead(s)
 switchRole('teacher')
}
function labHead(){
 if(teacher())lab.keepTeacher(s)
 switchRole('head')
}
function submitPractice(){
 if(!teacher()||!s.people.length)return
 if(s.people.some(p=>p.rank)&&s.people.some(p=>!p.rank)){
  toast('추가한 학생의 순위를 정한 뒤 다시 제출하세요.')
  return ranks()
 }
 if(tour){
  const totals=stats(s.people)
  const out=s.people.filter(p=>p.tags.includes('out')).length
  dialog('5학년 1반 제출','<p class="save-summary">가상 학생 <b>'+totals.n+'명</b> · 함께·분리 <b>'+conditionCount(s)+'건</b></p>'+
   '<p>남 '+totals.m+'명 · 여 '+totals.f+'명'+(totals.u?' · 성별 미입력 '+totals.u+'명':'')+' · 전출 예정 '+out+'명</p>'+
   '<p>제출 후 부장 선생님 화면에서 10개 반의 명단을 확인합니다. 시연에서는 비밀번호 입력을 생략합니다.</p>'+
   (lab.submitted?'<p>다시 수합하면 1반 명단이 교체되고 이전 배정표가 초기화됩니다.</p>':''),
   tour.playButton()+btn('cancel','수정')+btn('practiceReceive','제출하고 부장 화면으로','next','primary'),'lab-submit')
  return
 }
 const previous=lab.head()
 const warning=(lab.submitted?'부장 화면에서 수정한 1반은 이 제출본으로 바뀝니다. ':'')+(previous.plans.length?'앞서 만든 연습 배정표는 초기화됩니다.':'')
 dialog('1반 제출 연습','<p class="save-summary">가상 학생 <b>'+s.people.length+'명</b> · 함께·분리 <b>'+conditionCount(s)+'건</b></p>'+
  '<p>이 탭에서만 1반 명단을 교체하고 부장 화면으로 이동합니다. 실제 학급에는 전송되지 않습니다.</p><p>'+warning+'</p>',finish('practiceReceive','부장 역할로 이어서 배정'),'lab-submit')
}
function receivePractice(){
 if(!teacher())return
 try{
  if(tour){lab.send(s);switchRole('head')}
  else {lab.receive(s);labHead()}
 }catch(e){message(e.message)}
}
function collectPractice(){
 if(!tour||!head()||!lab.pending)return
 try{lab.collect();switchRole('head')}catch(e){message(e.message)}
}
function startAgain(size=lab.size){
 if(!confirm('두 역할의 연습 내용과 배정표를 지우고 새 가상 명단으로 시작할까요?'))return
 if(tour){
  const url=new URL(location.href)
  url.searchParams.delete('play')
  return location.replace(url.href)
 }
 if(s.showcase&&size===220)return location.reload()
 lab=practiceSession(init,size,false,apartExample,practiceRole==='levels')
 switchRole(teacher()?'teacher':'head')
}
function leavePractice(){
 if(role!=='home'&&!confirm('연습을 종료하면 이 탭에서 작성한 내용이 사라집니다. 종료할까요?'))return
 if(new URLSearchParams(location.search).has('new')&&window.history.length===1)window.close()
 location.replace('./')
}
function practiceSizes(){
 dialog('새 가상 명단 선택','<p>새 명단을 선택하면 두 역할의 연습을 처음부터 시작합니다.</p><div class="lab-sizes">'+
  btn('practiceSize:72','72명 · 3개 반')+btn('practiceSize:220','220명 · 9개 반 · 전출 예정 4명')+btn('practiceSize:288','288명 · 12개 반')+'</div>',btn('cancel','취소'))
}

const acts={
 configureCriteria,configureTraits,saveCriteria,numberRequests:()=>numberRequests(),numbering,saveNumbering,enterMarks,applyMarks,
 gridMarks:()=>{manual.applyGrid();if(!modal.open)enterMarks()},
 tourPlay:()=>tour.play(),tourSample:()=>tour.sample(),tourCollect:collectPractice,
 practiceTeacher:labTeacher,practiceHead:labHead,practiceAgain:()=>startAgain(),practiceSize:n=>n?startAgain(n):practiceSizes(),practiceReceive:receivePractice,

 ranks,
 practiceFit,
 fast:fastInput,namesOnly:()=>{fastInput();$('#pasteNames').click()},startGuide:()=>{
  if(!teacher())return
  manual.fast()
  showGuide('grid',$('#batchNames'))
 },openMissing:manual.openMissing,lines:manual.lines,fillNames:manual.fillNames,applyGrid:manual.applyGrid,resolve:manual.resolve,
 lookup,searchSchools,chooseSchool,pickSearchRoom,searchHead:()=>searchForm(null,'head'),unlockSearch,
 firstGuide,continueGuide,schoolSettings,saveProfile,newSchool:()=>newSchool(),registerSchool,joinSchool,
 requestSchool:()=>applicationForm(true),requestStatus:()=>applicationForm(false),
 submitApplication:()=>checkApplication(true),checkApplication:()=>checkApplication(false),goSchool,anotherSchool:()=>location.assign(location.pathname),retrySchool:()=>location.reload(),
 staffAddress:()=>showAddress(registration,!!firebase.tenant,firebase.profile?.name||''),
 checkPin,pinSettings:()=>gate(true),enterHead:()=>gate(),leave,
 startRoom,newRoom,openCloudRoom,otherDevice,forgetRoom,forgetConfirm,forgetCleared,draft:saveDraft,interim,sendRoom,roomSave:saveRoom,backupRoom:chooseRoom,unlockRoom,downloadRoom,
 refresh,renew,renewAccess,resetClass,issueTemporary,sharedAddress,copySchool,acceptRooms:()=>{try{mergeInbox()}catch(e){message(e.message)}},join:()=>$('#rooms').click(),
 combine:()=>{remember(false,false);s=collection.state;collection=null;syncIds();modal.close();go(0);toast(s.people.length+'명으로 명단을 합쳤습니다.')},
 quickRules,tryRule,applyRevision,

 fit:()=>{compact=true;focusClass=0;results();window.scrollTo(0,0)},
 layout:()=>{compact=false;focusClass=0;results();window.scrollTo(0,0)},
 jump:c=>$('.matrix [data-target="'+c+'"]')?.scrollIntoView({block:'start',inline:'nearest'}),
 changes:()=>dialog('방금 이동한 학생','<p>'+lastChanges.map(esc).join('<br>')+'</p>',btn('reverseMove','되돌리기','undo')+btn('cancel','확인','','primary')),
 reverseMove:()=>{modal.close();undo(true)},
 headerRow:i=>{const sh=imports[which];Object.assign(sh,infer(sh.data,i,0,Infinity,s.criteria));mapUI()},
 leader:chooseLeader,applyLead,toggleTags:()=>{showTagsOnCards=!showTagsOnCards;results()},
 expand:()=>{expanded=!expanded;results();window.scrollTo(0,0)},
 addTo,include:c=>{const id=+$('#incoming').value;if(!id)return message('학생을 선택하세요.');modal.close();place(id,c)},
 toHead:id=>{modal.close();place(id,s.head)},
 unlock:id=>{remember();delete s.locks[s.active][id];modal.close();render();toast('이동 고정을 해제했습니다.')},

 order:()=>{
  if(teacher()&&s.people.some(p=>p.rank)){byRank=!byRank;sortByClass=true}
  else {byRank=false;sortByClass=!sortByClass}
  render()
 },report:statistics,comparePlans:()=>showComparison(s,{dialog,modal,opt}),
 cleanup,purgeNext,purgeConfirm,purgeGrade,forgetHead,headSync,keepHead:()=>chooseHead(true),takeHead:()=>chooseHead(false),tab:go,load:()=>$('#load').click(),save,excel:()=>$('#excel').click(),add:()=>studentForm(),edit:studentForm,
 paste:()=>dialog('표 붙여넣기','<p>엑셀에서 명단을 복사해 붙여넣으세요. 이름만 한 줄에 한 명씩 입력해도 됩니다.</p><textarea id="pasted" autofocus rows="9" placeholder="이름&#9;성별&#9;기존 반&#10;김지우&#9;여&#9;1"></textarea>',finish('pasted','열 확인')),
 pasted:()=>{const t=$('#pasted').value;if(!t.trim())return message('명단을 붙여넣어 주세요.');readFiles([new File([t],'붙여넣기.tsv')])},
 template:()=>workbook('template'),backupWork,rosterExcel:()=>workbook('roster'),quickExcel:()=>workbook('result'),
 less:()=>changeK(s.k-1),more:()=>changeK(s.k+1),run,
 manageRoom,roomGrid,roomRanks,setupRoom,createRoom,markRoom,
 roomStudent:i=>studentForm(0,roomFor(i)),relink:i=>{resetClass();if($('#resetRoom'))$('#resetRoom').value=String(i)},
 correctRef,dropRef,connectRef,conditions:()=>{modal.close();go(1)},rule:manual.addRule,unrule:i=>{remember();removeRule(s,i);render()},
 fix:()=>massEdit(true),batchTraits,setTraits:()=>massEdit(false),
 unfix:id=>{remember();person(id).fixed=0;person(id).lead=false;render()},
 undo:()=>undo(true),redo:()=>undo(false),submit:id=>submit(id,false),nextStudent:id=>submit(id,false,nextRecord(id)),again:()=>submit(0,true),
 delete:deleteStudent,
 reset:()=>{if(confirm('새 작업을 시작할까요? 저장하지 않은 작업과 실행 취소 기록이 지워집니다.')){s=init();history=[];future=[];dirty=false;checkpointHead();go(0)}},
 cancel:()=>{if(canDismiss()&&manual.allowClose())modal.close()},sheet:i=>{which=i;mapUI()},
 allSheets:()=>{for(const sh of imports)sh.use=!sh.hidden;mapUI()},
 import:applyImport,move:moveDialog,transfer:id=>{const c=+$('#to').value;if(!c)return message('반을 선택하세요.');if(c===plan()[id])return message('다른 반을 선택하세요.')
  const how=$('#partner').value
  modal.close()
  if(how==='auto')moveWithRebalance(id,c)
  else place(id,c,how?Number(how):null)
 },
 focus:c=>{focusClass=focusClass===c?0:c;results();window.scrollTo(0,0)},
 plan:i=>changeK(s.k,i),otherPlan:key=>changeK(Math.floor(key/10),key%10),askDeletePlan,deletePlan,createPlan,
 print:printPlan,doPrint:()=>output($('#printType').value),statsPrint:()=>output('stats'),statsExcel:()=>workbook('stats'),export:exportDialog,exportInfo:exportDialog,
 customTemplate:()=>customTemplate(),nextRoster:()=>lockTask('nextRoster',()=>$('#templateEditor')?.saveNext()),
 fillTemplate:()=>lockTask('fillTemplate',()=>$('#templateEditor')?.save()),
 fillBatch:async()=>{
  const editor=$('#templateEditor')
  if(!editor||modal.dataset.busy)return
  await lockTask('fillBatch',()=>editor.saveBatch())
  if(editor.isConnected)editor.updateQueue()
 },
 saveTemplate:()=>$('#templateEditor')?.library('save'),loadTemplate:()=>$('#templateEditor')?.library('load'),
 refreshTemplates:()=>$('#templateEditor')?.library('refresh'),deleteTemplate:()=>$('#templateEditor')?.library('remove'),
 schoolForms,saveForm,xlsx:()=>workbook('result',{details:$('#includeDetails').checked,notes:$('#resultNotes').checked,traits:$('#resultTraits').checked})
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
 if(practice&&t.type==='file'){t.value='';return}
 if(role==='home'){if(t.type==='file')t.value='';return}
 if(t.closest('.variant-editor'))return
 if(!head()&&(t.dataset.balance||['classes','head','sport','cap','boardOrder','to','who','quickKind'].includes(id)))return
 if(head()&&['syncYear','syncGrade'].includes(id)){
  if(id==='syncYear')$('#syncGrade').innerHTML=openGrades(t.value,scope.grade)
  return switchScope()
 }
 if(id==='rooms'){const files=[...t.files];t.value='';gather(files)}
 else if(id==='who'||id==='quickKind')quickDetails()
 else if(id==='excel'){readFiles([...t.files]);t.value=''}
 else if(id==='load'){if(t.files[0])load(t.files[0]);t.value=''}
 else if(id==='filter'){filter=t.value;roster()}
 else if(id==='originFocus'){originFocus=t.value;results()}
 else if(id==='boardOrder'){boardOrder=t.value;results()}
 else if(id==='to'){
  const c=+t.value
  const list=boardList(s.people.filter(p=>plan()[p.id]===c)).filter(({p})=>!destination(p))
  $('#partner').innerHTML=opt('','이 학생만 추가','')+opt('auto','다른 학생 자동 조정')+
   list.map(({p,no})=>opt(p.id,'교체 · '+no+'번 '+p.name)).join('')
 }
 else if(id==='classes')changeK(+t.value)
 else if(id==='head'){
  const next=+t.value
  if(plan()){render();return run({head:next})}
  remember(true);s.head=next
  for(const p of s.people)if(p.lead)p.fixed=next
  render()
 }
 else if(id==='sport'||id==='cap'||t.dataset.balance){
  const key=t.dataset.balance||id,value=t.dataset.balance?t.checked:id==='sport'?t.value:+t.value
  if(plan()){render();return run({balance:{[key]:value}})}
  remember(true);s.balance[key]=value;render()
  if(t.dataset.balance)view.querySelector('[data-balance="'+key+'"]')?.focus({preventScroll:true})
 }
 else if(t.dataset.use!==undefined){which=+t.dataset.use;imports[which].use=t.checked;mapUI()}
 else if(id==='merge')preview()
 else if(imports.length){
  const sh=imports[which]
  if(id==='header'){
   const v=Math.max(0,Math.min(sh.data.length,Math.trunc(+t.value)))
   Object.assign(sh,infer(sh.data,v,0,Infinity,s.criteria));mapUI()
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
 if(e.isComposing||e.keyCode===229||$('#handoff')?.open||$('#numberRequest[open]'))return
 if(!practice&&teacher()&&!modal.dataset.busy&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
  e.preventDefault();saveDraft();return
 }
 if(e.key==='Enter'&&manual.enter(e)){e.preventDefault();return}
 if(e.key==='Enter'&&e.target.id==='assigned'){e.preventDefault();massEdit(true);return}
 if(modal.open){
  if(e.key==='Enter'&&modal.matches('.campus-form')){
   e.preventDefault()
   const inputs=$$('#modal input'),next=inputs[inputs.indexOf(e.target)+1]
   if(next)next.focus()
   else $('#modal .dfoot .primary')?.click()
   return
  }
  if(e.key==='Enter'&&e.target.type==='password'&&($('#roomPassword')||$('#temporaryPin')||$('#renewPin')||$('#resetHeadPin'))){
   e.preventDefault()
   const inputs=$$('#modal input[type=password]'),next=inputs[inputs.indexOf(e.target)+1]
   if(next)next.focus()
   else $('#modal .dfoot .primary')?.click()
   return
  }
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
window.addEventListener('pagehide',e=>{if(!practice&&e.persisted&&role!=='home')switchRole('home')})
if(practice)window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('beforeunload',e=>{if(!practice&&(modal.matches('[open].mark-grid')&&openMarks?.dirty()||(teacher()?drafts.busy||sharedPc()&&unsavedAt:cleaning||headSavePending()||[...headCopies.values()].some(c=>c.sending)||manual.hasEdits()))){e.preventDefault();e.returnValue=''}})
if(practice){
 if(tour){
  document.body.classList.add('full-tour')
  switchRole('teacher')
  if(new URLSearchParams(location.search).get('play')==='1')tour.play()
 }else if(practiceRole==='stats'||practiceRole==='levels'){
  switchRole('head')
  const origin=new URLSearchParams(location.search).get('origin')
  if(origin&&s.people.some(p=>p.prev===origin))originFocus=origin
  run()
  if(plan()&&!originFocus)statistics()
 }else if(practiceRole==='head'||practiceRole==='teacher')switchRole(practiceRole)
 else labPortal()
}else{
 render()
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{})
 readInvite()
 if(!skipIntro())firstGuide()
}
