// Only the isolated practice document loads this presenter. Both the buttons
// and automatic playback operate on the same form, inbox and allocation.
export function createTour({lab,btn,esc,manual,modal,getState,isTeacher,getTab,actions}){
 const $=q=>document.querySelector(q)
 let playing=false,timer
 const playButton=()=>btn('tourPlay',playing?'일시 정지':'자동 시연','','tour-play','aria-pressed="'+playing+'"')
 const labels=['학생 입력','담임 제출','학년 수합','반배정','통계 확인']
 const trail=step=>'<ol class="tour-path" aria-label="시연 순서">'+labels.map((text,i)=>
  '<li'+(i+1===step?' aria-current="step"':i+1<step?' class="done"':'')+'><i>'+(i+1<step?'✓':i+1)+'</i>'+text+'</li>').join('')+'</ol>'
 const bar=(role,tip,buttons)=>'<section class="lab-tools tour-tools"><div><b>'+role+'</b><span>'+tip+'</span></div><div class="row">'+buttons+'</div></section>'
 function intro(){
  return '<section class="hero tour-start"><div class="art"></div><div class="lead"><small>5학년 1반 담임 · 가상 학급</small>'+
   '<h2>반배정 전 과정 시연</h2><p>1반 명단을 작성하고 제출해 보세요. 부장 선생님이 되어 10개 반을 수합하고, 새 학급의 배정 결과와 통계를 확인합니다.</p>'+
   '<div class="row">'+btn('fast','직접 입력하기','edit','primary big')+btn('tourPlay','자동 시연','play','big tour-play')+'</div>'+
   '<button type="button" class="tour-example" data-act="tourSample">가상 학생 22명으로 시작하기 →</button></div></section>'+
   trail(1)+'<p class="tour-privacy">실제 학생 정보는 입력하지 마세요. 비밀번호 없이 이 탭에서만 연습합니다.</p>'
 }
 function inbox(){
  const list=lab.rooms,count=list.reduce((n,r)=>n+r.count,0)
  const again=!!lab.submitted
  return trail(3)+'<section class="card tour-inbox"><div class="apart"><div><small>부장 선생님 · 5학년</small><h1>학급별 제출 현황</h1></div><b>10개 반 제출 · '+count+'명</b></div>'+
   '<p>1반 담임이 제출한 명단입니다. '+(again?'수정된 1반만 다시 반영합니다. 기존 배정표는 초기화됩니다.':'나머지 9개 반은 가상 명단을 미리 제출했습니다.')+'</p>'+
   '<div class="tour-rooms">'+list.map((r,i)=>'<article><div><b>'+esc(r.room)+'반</b><span>'+(i===0?'직접 제출':'제출 완료')+'</span></div>'+
    '<strong>'+r.count+'명</strong><small>전출 예정 '+r.out+'명 · 관계 '+r.conditions+'건</small></article>').join('')+'</div>'+
   '<div class="apart"><span>가상 명단 · 실제 학교에 전송되지 않습니다.</span>'+btn('tourCollect',again?'1반 수정본 수합':'10개 반 수합','check','primary big')+'</div></section>'
 }
 function banner(){
  const s=getState()
  if(isTeacher())return bar('2 / 5　담임 제출','학생 '+s.people.length+'명 · 함께·분리 '+s.rules.length+'건을 확인한 뒤 제출하세요.',
   btn('ranks','순위 입력 (선택)','chart')+btn('roomSave','1반 제출','next','primary'))
  const notice=lab.submitted.removed?' · 연결 해제 '+lab.submitted.removed+'건':''
  if(getTab()===0)return bar('3 / 5　부장 수합 완료','1반 '+lab.submitted.count+'명 포함 · 전체 '+s.people.length+'명 · 함께·분리 '+s.rules.length+'건'+notice,
   btn('practiceTeacher','담임으로 돌아가기','edit')+btn('tab:1','배정 조건 확인','next','primary'))
  return bar('4 / 5　부장 반배정','새 학급 수와 정원, 균형 조건을 확인하세요. 배정표에서 직접 조정할 수 있어요.',
   btn('run','자동 반배정','play','primary'))
 }
 function grid(example=false,names=false){
  if(!isTeacher())return
  const empty=!getState().people.length
  const tip=names?'이름 22명을 입력했습니다. 다음으로 성별과 조건을 채웁니다.':
   example?'1번은 2번과 함께, 4·5번과 분리합니다. 명단 적용을 눌러 보세요.':
   '가상 이름과 성별을 입력하세요. 함께·분리는 번호를 쉼표로 구분하세요.'
  modal.querySelector('.dbody').insertAdjacentHTML('afterbegin',bar('1 / 5　담임 입력',tip,
   (empty&&(!example||names)?btn('tourSample',names?'성별·조건 채우기':'예시 22명 채우기','','primary'):'')+playButton()))
  if(names)$('#gridBody').dataset.namesExample='true'
  if(example&&!names)$('#gridBody').dataset.edited='true'
 }
 function sample(names=false){
  if(!isTeacher()||getState().people.length)return
  if((manual.hasEdits()||$('#batchNames')?.value.trim())&&!confirm('입력 중인 가상 명단을 22명 예시로 바꿀까요?'))return
  const data=lab.example()
  if(names){
   data.people.forEach(p=>{p.sex='';p.tags=[]})
   data.rules=[]
  }
  manual.fast(data)
  grid(true,names)
  $('#gridBody [data-key=name]').focus({preventScroll:true})
 }
 function update(on){
  clearTimeout(timer)
  playing=on
  for(const el of document.querySelectorAll('.tour-play')){
   el.textContent=on?'일시 정지':'자동 시연'
   el.setAttribute('aria-pressed',on)
  }
 }
 function stop(){if(playing)update(false)}
 // Never advance through a validation error, a user edit, or an unrelated dialog.
 function stage(){
  if(modal.open){
   if(!$('#error')?.hidden)return
   if(modal.classList.contains('lab-submit'))return 'submit'
   if(!$('#gridBody')||modal.classList.contains('names-open'))return
   if(!manual.hasEdits()&&!$('#batchNames').value.trim()){
    if($('#gridBody').dataset.namesExample)return 'traits'
    if(!getState().people.length&&!$('#gridBody [data-key=name]').value)return 'names'
   }
   return 'apply'
  }
  if(isTeacher())return getState().people.length?'review':'start'
  if(lab.pending)return 'collect'
  return ['roster','assign','report'][getTab()]
 }
 function advance(){
  if(!playing)return
  const key=stage()
  if(!key)return stop()
  if(key==='report'){
   stop()
   actions.report(true)
   return
  }
  if(key==='names'||key==='traits')sample(key==='names')
  else actions[key]()
  const next=stage()
  if(!next||next===key)return stop()
  const delays={names:1800,traits:2600,apply:4800,review:4200,submit:3700,collect:5000,roster:4200,assign:5000,report:6500}
  timer=setTimeout(advance,delays[next])
 }
 function play(){
  if(playing)return stop()
  update(true)
  advance()
 }
 function interrupt(e){
  if(e.isTrusted&&!e.target.closest?.('.tour-play'))stop()
 }
 for(const name of ['pointerdown','keydown','input','click'])document.addEventListener(name,interrupt,true)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 return {intro,inbox,banner,grid,sample,play,playButton}
}
