// Only the isolated practice document loads this presenter. Both the buttons
// and automatic playback operate on the same form, inbox and allocation.
export function createTour({lab,btn,esc,manual,modal,presenter,getState,isTeacher,getTab,actions}){
 const $=q=>document.querySelector(q)
 let playing=false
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
  presenter.stop()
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
   if(!manual.hasEdits()&&$('#batchNames').value&&$('#batchNames').dataset.example===$('#batchNames').value)return 'insert'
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
 function cue(key){
  const s=getState(),n=s.people.length,k=s.k
  const out=s.people.filter(p=>p.tags.includes('out')).length
  const op=action=>'[data-act="'+action+'"]'
  const bar=action=>'.tour-tools '+op(action)
  const pages={
   start:[1,4600,'5학년 1반 담임이 학생 명단을 작성합니다.',null,'.tour-start '+op('fast')],
   names:[1,3800,'한글에서 복사한 이름을 한 번에 붙여넣을 수 있습니다.',null,'#batchNames'],
   insert:[1,3900,'명단에 추가하면 입력한 순서대로 번호가 붙습니다.','#batchNames',op('fillNames')],
   traits:[1,6200,'학생별로 성별과 특성을 표시합니다. 여기서는 22명의 예시를 채웁니다.','#gridBody [data-key=name]',bar('tourSample')],
   apply:[1,7800,'함께 둘 친구와 떨어뜨릴 친구는 이름이나 번호를 쉼표로 구분해 적습니다.','#gridBody [data-key=apart]',op('applyGrid')],
   review:[2,6800,'우리 반 '+n+'명의 정보와 함께·분리 조건 '+s.rules.length+'건을 확인하고 제출합니다.','#roster .peer-summary',bar('roomSave')],
   submit:[2,6100,'제출할 인원과 전출 예정을 확인합니다. 이제 부장 선생님 화면으로 넘어갑니다.','.save-summary',op('practiceReceive')],
   collect:[3,7200,lab.submitted?'다시 제출한 1반만 바꾸고, 다른 반 명단은 유지합니다.':'부장 선생님이 1반을 포함해 열 개 반의 제출 현황을 확인하고 명단을 합칩니다.','.tour-rooms article',op('tourCollect')],
   roster:[3,6600,'수합한 '+n+'명의 명단을 확인하고 새 학급 수와 배정 조건을 정합니다.','.title .counts',bar('tab:1')],
   assign:[4,7800,(s.balance.ignoreOut&&out?'전출 예정 '+out+'명을 제외한 '+(n-out)+'명':n+'명')+'을 설정한 조건에 맞춰 '+k+'개 반에 배정합니다.','#classes',bar('run')],
   report:[4,9000,'카드의 ‘3반’은 이전 학년의 3반 출신이라는 뜻입니다. 출신 반을 고르면 같은 반이었던 학생들이 강조됩니다.','#originFocus',op('report')]
  }
  const [step,ms,text,look,click]=pages[key]
  return {label:step+' / 5　'+labels[step-1],text,ms,look,click}
 }
 function advance(){
  if(!playing)return
  const key=stage()
  if(!key)return stop()
  presenter.show(cue(key),ready=>{
   if(!ready||!playing||stage()!==key)return stop()
   if(key==='report'){
    stop()
    actions.report(true)
    return
   }
   if(key==='names'){
    const field=$('#batchNames')
    field.focus({preventScroll:true})
    field.value=field.dataset.example=lab.example().people.map(p=>p.name).join(', ')
   }else if(key==='insert'){
    if(!manual.fillNames())return stop()
    delete $('#gridBody').dataset.edited
    $('.grid-dialog .tour-tools').remove()
    grid(true,true)
    $('.grid-scroll').scrollTop=0
   }else if(key==='traits')sample()
   else actions[key]()
   if(stage()===key)return stop()
   advance()
  })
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
