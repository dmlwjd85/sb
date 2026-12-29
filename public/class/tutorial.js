// Contextual help only. Navigation never submits, assigns, or edits a record.
const practice=document.documentElement.hasAttribute('data-practice')
export function practiceLinks(role){
 const link=(key,title)=>'<a class="lab-link" href="./practice.html?role='+key+'&amp;new=1" target="_blank" rel="noopener noreferrer">'+title+' <span aria-hidden="true">↗</span></a>'
 if(role==='teacher')return link('teacher','담임 연습')
 if(role==='head')return link('head','부장 연습')
 return link('teacher','담임 연습')+link('head','부장 연습')
}
const act=key=>'[data-act="'+key+'"]'
const exercises={
 home:[
  [act('practiceTeacher'),'담임으로 시작해요','가상 1반 학생을 편집하고 제출 연습을 누르면 부장 화면으로 이어집니다.'],
  [act('practiceHead'),'부장으로 바로 시작해요','가상 220명이 있는 명단에서 조건을 설정하고 배정해 보세요. 실제 학생 명단은 바뀌지 않습니다.']
 ],
 head:[
  ['.lab-tools','가상 명단이 준비됐어요','기본 명단은 5학년 10개 반입니다. 전출 예정 4명은 따로 세고 216명을 9개 반에 배정합니다.'],
  [act('fast'),'부장도 직접 입력할 수 있어요','학생을 추가하거나 명단의 한 줄을 눌러 점수, 메모, 배정 조건을 수정하세요.'],
  [act('tab:1'),'배정 조건을 확인하세요','학급 수와 정원, 부장님 반을 정하세요. 점수나 순위를 반영하려면 성적 균형을 켜세요.'],
  [act('run'),'반배정을 직접 돌려 보세요','학생을 옮기고 두 학생을 교체해 보세요. 결과는 이 탭에서만 유지됩니다.']
 ],
 roster:[
  [act('fast'),'가상 학생으로 직접 입력하세요','빠른 입력에서 1번 학생의 특성을 바꾸고, 떨어뜨릴 학생 칸에 4, 5를 입력하세요.'],
  [act('ranks'),'점수와 순위는 선택 사항이에요','원하면 빠른 입력에서 점수 예시 넣기를 누르고 첫 점수를 채워 보세요. 순위 입력에서 동점 순서도 정할 수 있어요.'],
  [act('roomSave'),'부장 연습으로 이어집니다','제출 연습을 누르면 지금 입력한 명단과 조건이 다른 가상 학급과 합쳐집니다. 실제 학급에는 전송되지 않습니다.']
 ]
}
const steps={
 home:[
  [act('lookup'),'학교 이름으로 찾으세요','학교명을 검색한 다음 학년도와 학년을 고르세요. 담임 선생님은 현재 반도 선택하세요.'],
  [act('joinSchool'),'학교 주소를 받으셨나요?','교직원 공통 주소를 직접 열거나 여기에 붙여 넣으세요. 학교명과 개설된 학년을 확인한 뒤 시작하세요.'],
  [act('requestSchool'),'새 학교 개설을 신청하세요','학교명과 신청 확인 비밀번호를 정하세요. 마스터 승인 후 ‘신청 결과 확인’에서 같은 정보로 개설할 수 있어요.'],
  [act('newSchool'),'공통 개설 번호를 받으셨나요?','마스터가 발급한 12자리 번호로 승인 없이 바로 개설할 수 있습니다. 기존 학교는 학교 검색을 이용하세요.'],
  [act('continueGuide'),'기존 작업을 이어가세요','다른 기기에서 이어가려면 먼저 원래 기기에서 ‘학교 저장 ✓’ 표시를 확인하세요.'],
  [act('startRoom'),'우리 반에서 이어 쓰세요','학년도·학년·반을 고르세요. 학교 공통 주소에서는 중간 저장한 명단도 부장님께 전달됩니다. 명단 제출은 선택입니다.'],
  [act('enterHead'),'부장은 학년별로 관리해요','배정 비밀번호로 입장해 입력 인원과 제출 상태를 확인하고, 중간 저장된 반까지 수합해 배정합니다.'],
  ['#help','화면마다 다른 설명을 볼 수 있어요','명단 작성, 함께·분리, 성적 순위, 반 배정표에서 물음표를 누르세요. 원하는 단계에서 안내를 닫고 바로 작업할 수 있습니다.']
 ],
 choice:[
  ['.grade-pickers','현재 학년과 반을 고르세요','예를 들어 5학년 3반 학생들을 6학년으로 배정한다면 현재 소속인 5학년 3반을 선택합니다.'],
  [act('newRoom'),'우리 반 열기','처음이면 담임 비밀번호를 정하세요. 새 기기에서는 같은 학교와 반을 고르고 비밀번호만 입력하면 작업을 이어갈 수 있어요.']
 ],
 start:[
  [act('namesOnly'),'한글에서 이름만 복사해도 돼요','이름 열을 붙여넣고 번호와 인원을 확인한 뒤 명단 확정을 누르세요. 5학년은 선택한 반이 자동으로 들어갑니다. 성별과 조건은 빠른 입력에서 이어서 채우세요.'],
  [act('fast'),'한 반을 한 번에 입력해요','빠른 입력에서 이름을 쉼표로 나열하거나 엑셀 표를 붙여넣으세요. 성별, 점수, 특성과 함께·분리 조건까지 같은 창에서 작성할 수 있어요.'],
  [act('excel'),'가지고 있는 엑셀 파일을 써도 돼요','시트와 제목 줄을 확인하고 이름, 번호, 성별 등이 올바른 열에 연결됐는지 살펴보세요.'],
  [act('add'),'한 명씩 추가할 수도 있어요','학생별 메모나 특성을 자세히 작성하려면 직접 입력을 누르세요. 입력 후 Enter를 누르면 다음 학생으로 넘어갑니다.'],
  ['.teacher-guide','중간 저장과 제출','학교 공통 주소로 열면 입력한 이름과 조건이 자동 저장됩니다. ‘학교 저장 ✓’ 표시가 뜨면 부장님이 수합할 수 있어요.']
 ],
 submit:[
  ['.save-summary','학년도와 반을 확인하세요','현재 학년과 반, 학생 수를 확인하세요. 함께·분리는 학생 두 명 사이의 조건 하나를 한 건으로 셉니다.'],
  ['#schoolURL','공통 주소를 붙여넣으세요','부장 선생님이 안내한 주소 전체를 붙여넣으세요. 공통 주소로 바로 접속했다면 이 칸은 생략됩니다.'],

  [act('sendRoom'),'작성이 끝나면 제출할 수 있어요','중간 저장만 해도 부장님이 배정할 수 있어요. 제출 후 수정하면 최신 저장본으로 바뀝니다.']
 ],
 workbook:[
  ['#sheetbar','가져올 표를 선택하세요','시트가 여러 장이면 우리 반 명단이 들어 있는 시트를 체크하세요. 숨겨진 시트나 요약표가 함께 선택되지 않았는지 살펴보세요.'],
  ['.maptop','제목과 학생 명단 범위를 확인하세요','제목이 있는 줄을 제목 행에 입력하세요. 제목 없이 첫 줄부터 이름이 나오면 제목 행을 0으로 놓으세요.'],
  ['[data-column=name]','이름이 있는 열을 확인하세요','예를 들어 B열에 학생 이름이 있으면 이름 항목에서 B열을 고르세요. 번호, 성별, 점수도 같은 방법으로 바꿀 수 있어요.'],
  ['#mapping details:not(.raw) summary','특성과 조건을 연결하세요','필요할 때 이 부분을 펼쳐 운동부, 전출, 함께·분리 열을 지정하세요. 같은 반 친구의 이름이나 번호는 쉼표로 구분합니다.'],
  [act('import'),'인원과 미리보기를 비교하세요','원래 학생 수와 가져올 인원이 같은지 확인하고 가져오기를 누르세요. 가져온 뒤에도 빠른 입력에서 수정할 수 있습니다.']
 ],
 record:[
  ['#f-name','이름과 번호를 확인하세요','동명이인은 번호로 구분합니다. 점수와 메모는 필요한 학생만 입력해도 됩니다.'],
  ['.record .taglist','학생의 특성을 체크하세요','여러 개를 함께 선택할 수 있습니다. 생활지도 필요 상·중은 학생에게 해당하는 한 가지만 고르세요.'],
  ['#f-apart','떨어뜨릴 친구를 입력하세요','이름이나 번호를 쉼표로 나열합니다. 예를 들어 2, 5를 입력하면 이 학생과 2번, 이 학생과 5번이 각각 분리됩니다.'],
  ['.record .dfoot .primary','저장하고 명단을 확인하세요','담임은 명단을 수정한 후 필요하면 제출하세요. 부장 화면에서 배정 후 수정하면 변경된 조건에 맞춰 다시 배정합니다.']
 ],
 grid:[
  ['#pasteNames','이름만으로 명단부터 확정하세요','한글에서 이름을 복사해 붙이고 번호와 인원을 확인합니다. 기존 명단이 있으면 뒤에 추가됩니다. 엑셀 표는 옆 입력 칸에 붙여넣으세요.'],
  ['#gridBody tr:first-child [data-key=name]','한 줄씩 입력할 때','Enter는 아래로, Shift + Enter는 위로, Tab은 옆으로 이동합니다. 번호는 자동으로 채워지며 빈 줄은 건너뜁니다.'],
  ['#gridBody tr:first-child .pair','성별을 선택하세요','성별 칸에서 남·여를 누르거나 1은 남, 2는 여를 입력하세요. 점수는 선택 사항입니다. 필요할 때만 위의 점수 버튼으로 열을 펼치세요.'],
  ['.batch th.trait','해당하는 특성만 체크하세요','부장님이 선택한 학년 항목도 함께 표시됩니다. 추가 항목은 체크하고 세부분류는 1~5등급을 선택하세요. 12개를 넘으면 위에서 특성 열을 전환하세요.'],
  ['th.together','함께·분리 조건을 한 번만 적으세요','다른 반도 성명만 적으세요. 부장님이 수합하면 상대 담임에게 반·번호·이름이 초록색으로 표시됩니다. 성명까지 같으면 2반 3번처럼 적으세요.'],
  ['#gridBody tr:first-child [data-key=apart]','1번과 2번, 3번을 떨어뜨리려면','1번 줄의 떨어뜨릴 학생 칸에 “2, 3”을 적으세요. 2번과 3번은 서로 같은 반이 될 수 있어요. 세 명 모두를 나누려면 우리 반 조건에서 서로 다른 반을 선택하세요.','peers'],
  ['#peerPicker','이름을 눌러 선택해도 돼요','같이 둘 학생 또는 떨어뜨릴 학생 칸을 먼저 누르세요. 명단에서 이름을 누르면 양쪽에 반영되고 다시 누르면 해제됩니다. 동명이인은 번호를 확인하세요.','peers'],
  [act('applyGrid'),'반영하고 저장하세요','명단 적용을 누르면 우리 반 명단으로 돌아갑니다. 학교에 중간 저장한 학생은 제출 전에도 부장님이 수합합니다.']
 ],
 roster:[
  [act('fast'),'기본 정보와 관계를 한 번에 수정해요','빠른 입력에서 여러 학생의 정보를 고치거나 같은 줄의 함께·분리 칸에서 상대 학생을 선택하세요. 성별 미입력 표시를 누르면 빈칸으로 이동합니다.'],
  ['#roster tr:first-child','한 명만 고치려면 줄을 누르세요','점수, 메모, 특성이나 지정 반을 바꿀 수 있어요. 저장 후 다음을 누르면 바로 다음 학생이 열립니다.'],
  [act('batchTraits'),'여러 명의 특성을 같이 바꿔요','예를 들어 축구부 학생 번호를 쉼표로 적고 축구를 선택하면 한 번에 반영할 수 있습니다.'],
  [act('ranks'),'성적 순위는 선택 사항입니다','점수순으로 정렬하거나 학생 카드를 원하는 순서로 옮기세요. 확정한 순위는 점수를 수정해도 유지되니 순위를 다시 확인하세요.'],
  [act('tab:1'),'우리 반 조건을 확인하세요','다른 반 친구는 ‘같이 둘 학생’ 또는 ‘떨어뜨릴 학생’에 이름을 쓰고 확인하세요. 한쪽에서만 입력해도 부장이 수합하면 양쪽에 적용됩니다.'],
  [act('roomSave'),'제출은 선택입니다','부장님과 학생 정보와 조건을 공유합니다. 같은 항목은 나중에 저장한 값이 적용됩니다. 제출하면 작성 완료로 표시됩니다.']
 ],
 rank:[
  ['#waiting .rank-card,#waiting .rank-empty','카드를 오른쪽에 배치해요','이름을 누르면 순위 맨 아래에 붙습니다. 다른 두 학생 사이에 카드를 끌어다 놓으면 그 자리에 들어가요.'],
  ['[data-rank=sort]','점수가 있을 때는 점수순 정렬','점수가 높은 학생부터 정렬됩니다. 동점이 있으면 순서를 직접 정하고 동점 순서 확인을 누르세요.'],
  ['[data-rank=save]','순위를 확정하세요','모든 학생의 순위를 정한 뒤 확정합니다. 우리 반 명단으로 돌아가 필요하면 제출하세요.']
 ],
 conditions:[
  [act('configureTraits'),'학생 특성을 항목별로 선택하세요','우리 학년 항목에 이름을 입력하고 ‘항목 추가’를 누르세요. 체크해 적용한 항목은 담임의 빠른 입력과 새 배정, 통계에 반영됩니다.'],
  ['.conditions','학급 수와 균형을 정해요','다음 학년의 학급 수는 최대 12개 반까지 설정할 수 있어요. 필요한 조건을 체크하면 초록색으로 표시됩니다. 새 작업은 추천 항목부터 시작해요.'],
  ['[data-balance=names]','성이 달라도 동명이인이에요','김민준과 이민준은 이름이 같아 서로 다른 반에 배정됩니다. 학생을 직접 지정할 때는 성명 전체를 사용하세요.'],
  ['#head','부장님 반을 지정할 수 있어요','부장님 반 번호를 고르면 담임이 ‘부장님 반 필수조건’에 체크한 학생이 자동으로 지정됩니다. ‘학생 선택’으로 더 추가할 수 있어요.'],
  ['#kind','함께·분리 방식을 선택하세요','세 사람을 각각 다른 반에 두려면 서로 다른 반을, 한 사람과 나머지 둘만 나누려면 한 학생과 분리를 고르세요.'],
  ['#peerNames','이름이나 번호를 쉼표로 나열하세요','“김봄, 이여름” 또는 “3, 7”처럼 적으세요. 동명이인은 “2반 3번”처럼 적거나 후보 중 한 명을 고르세요.'],
  [act('rule'),'조건을 실제로 추가하세요','조건 추가를 누르고 아래 목록에 정확하게 들어갔는지 확인하세요. 다른 반과 분리할 때는 학생별 입력 칸을 사용하세요.'],
  [act('run'),'설정을 확인하고 배정하세요','자동 반배정을 누르면 반별로 배정된 학생 카드가 표시됩니다.']
 ],
 head:[
  [act('schoolSettings'),'새 학년도와 학년을 개설해요','현재 학생들이 소속된 학년을 선택하세요. 예를 들어 5학년을 6학년으로 배정할 때는 5학년을 개설하세요. 기존 명단은 유지됩니다.'],
  [act('sharedAddress'),'학교 공통 주소를 안내하세요','공통 주소는 교직원끼리만 공유하세요. 담임은 자신의 학년과 반을 고르면 됩니다.'],
  ['#syncGrade','학년별 진행 상황을 확인해요','저장 인원과 시각이 표시됩니다. 중간 현황 출력으로 진행 상황과 현재 배정 결과를 인쇄할 수 있습니다.'],
  ['#inbox .manage-room','반마다 관리 버튼이 있어요','빠른 입력에서 명단과 조건을 수정하거나 성적 순위를 정하세요. 빈 반은 부장이 먼저 개설한 뒤 담임에게 임시 비밀번호를 알려줄 수 있습니다.'],
  [act('resetClass'),'담임 비밀번호를 잊었을 때','부장이 해당 반의 임시 비밀번호를 지정하면 담임이 새 비밀번호를 정할 수 있습니다. 학교에 저장한 자료는 유지됩니다.'],
  [act('tab:1'),'새 학년의 반 수와 조건을 정하세요','배정 조건 화면에서 학급 수, 학급별 인원, 성별 균형과 함께·분리 조건을 확인하세요. 성적 균형은 필요할 때만 켜세요.'],
  [act('run'),'자동 배정 후 직접 조정해요','배정표에서 카드를 옮기거나 맞바꿀 수 있어요. ‘외국어 이름’에서 가나다순이나 1번부터를 선택하세요. 전출 예정 학생은 마지막입니다.'],
  [act('headSync'),'다른 기기에서도 이어서 작업해요','학교 저장 ✓이 뜨면 다른 기기에서도 같은 학교와 학년을 선택하고 배정 비밀번호로 이어서 작업할 수 있습니다.']
 ],
 board:[
  ['.new-plan','다른 조건으로 새 안을 추가해요','학급 수, 정원, 균형 기준을 바꿔도 기존 안은 유지됩니다. 학급 수마다 최대 3개까지 만들 수 있어요.'],
  ['.compare-plans','통계와 조건을 함께 확인해요','두 안 비교에서 A와 B를 고르세요. 배정 조건에서 기준 차이를, 항목별 통계에서 학생 특성과 출신 반 분포를 확인할 수 있습니다. 안이 하나면 배정 조건 보기로 열립니다.'],
  ['.saved-plans','학급 수별로 바로 확인해요','9개 반과 10개 반처럼 학급 수가 달라도 안 번호를 눌러 바로 볼 수 있어요. ×를 누르고 확인하면 선택한 안만 삭제됩니다.'],
  ['.pupil-name','이름의 배경과 글자색을 확인하세요','파란 배경은 남학생, 분홍 배경은 여학생입니다. 생활지도 필요 상은 빨간 글씨, 중은 주황 글씨입니다. 짧게 표시된 태그에 마우스를 올리면 전체 조건이 보입니다.'],
  ['.student','카드 위에 놓으면 두 학생이 교체돼요','학생 카드를 다른 반의 학생 카드 위로 끌어다 놓으세요. 직접 옮긴 두 학생은 핀으로 표시됩니다.'],
  ['.add-space','추가 칸에는 한 명만 이동해요','반 상단의 추가 칸에 놓으면 해당 학생만 이동합니다. 정원이 넘는 반은 인원 경고를 확인하세요.'],
  [act('quickRules'),'조건을 바꾸고 다시 조정하세요','학생별 함께·분리나 지정 반을 바꿀 수 있습니다. 변경 전 이동할 학생을 확인하세요.'],
  [act('report'),'반별 배정 결과를 비교하세요','인원, 남녀 비율과 학생 특성 분포를 확인하세요. 통계만 별도 엑셀로 내려받을 수도 있습니다.'],
  [act('quickExcel'),'엑셀에서 수정할 수 있어요','엑셀 받기로 배정표와 반별 명단을 저장하세요. 제출 양식과 상세 항목은 양식·상세에서 선택하세요.'],
  [act('customTemplate'),'학교 제출 양식을 한 번에 채워요','빈 엑셀·한글 양식을 클릭하거나 배정표에 끌어다 놓으세요. 여러 파일은 각각 미리 보고 ZIP으로 받을 수 있습니다.'],
  [act('print'),'인쇄 또는 PDF로 보관해요','전체 배정표, 각 반의 명단 또는 통계를 골라 인쇄하세요.'],
  [act('headSync'),'배정안과 고정 위치도 저장됩니다','다른 기기로 옮기기 전에 학교 저장 ✓을 확인하세요. 저장본 선택이 뜨면 이어갈 배정안을 고르세요.']
 ]
}

function pageGuide(){
 if(document.body.dataset.role==='home')return 'home'
 if(document.querySelector('.board'))return 'board'
 if(document.querySelector('#kind,.teacher-tip,#head'))return 'conditions'
 if(document.body.dataset.role==='head')return 'head'
 return document.querySelector('#roster')?'roster':'start'
}

export function guideButton(cls){
 const which=({'wide grid-dialog':'grid','class-choice':'choice',ranking:'rank','wide workbook-import':'workbook',record:'record','submit-room':'submit'})[cls]
 if(!which||which==='grid'&&document.body.dataset.role!=='teacher')return ''
 return '<button type="button" data-guide="'+which+'" aria-label="사용 안내" title="사용 안내" class="guide-start"><b>?</b><span>사용 안내</span></button>'
}

export function showGuide(name,trigger){
 const root=document.querySelector('dialog[open]')||document.body
 const grid=root.querySelector('#gridBody')?.peers
 const sample=grid&&![...root.querySelectorAll('#gridBody [data-key=name]')].some(el=>el.value.trim())
 const wasPeers=root.classList.contains('peer-grid')
 const scroller=root.querySelector('.grid-scroll')
 const original=[scrollX,scrollY,root.scrollTop,scroller?.scrollTop,scroller?.scrollLeft]
 const find=selector=>{
  const el=root.querySelector(selector)
  if(!grid||!el||el.getClientRects().length)return el
  if(selector==='th.together')return root.querySelector('#gridBody [data-key=together]')
  if(selector==='.batch th.trait')return root.querySelector('#gridBody [data-trait],#gridBody [data-mark]')
  return el
 }
 const source=practice?exercises[name]||steps[name]:steps[name]
 const list=source.filter(([selector])=>find(selector)).map(([sel,title,copy,mode])=>[sel,title,practice?copy.replace('학교에 중간 저장한 학생은 제출 전에도 부장님이 수합합니다.','연습용 명단은 이 탭에서만 저장됩니다.').replaceAll('저장·제출','제출 연습').replace('부장 선생님께 전달됩니다.','연습용 부장 화면으로 이어집니다.').replace('통계만 별도 엑셀로 내려받을 수도 있습니다.','실제 자료에는 반영되지 않습니다.'):copy,mode])
 if(!list.length||document.querySelector('#walkthrough'))return
 const layer=document.createElement('div')
 layer.id='walkthrough'
 layer.setAttribute('role','dialog')
 layer.setAttribute('aria-modal','true')
 layer.setAttribute('aria-labelledby','guideTitle')
 layer.innerHTML='<div class="guide-ring"></div><section class="guide-card"><div class="apart"><b class="guide-position"></b><button type="button" class="guide-close" aria-label="안내 닫기">×</button></div><div aria-live="polite"><h3 id="guideTitle"></h3><p></p></div><div class="guide-bottom"><button type="button" class="guide-previous">이전</button><button type="button" class="guide-next primary"></button></div></section>'
 if(!practice){
  const role=document.body.dataset.role
  layer.querySelector('.guide-bottom').insertAdjacentHTML('afterbegin','<div class="guide-try">'+practiceLinks(role)+'</div>')
 }
 if(layer.showPopover)layer.popover='manual'
 root.append(layer)
 layer.showPopover?.()
 const get=s=>layer.querySelector(s)
 const box=get('section'),ring=get('.guide-ring'),prev=get('.guide-previous'),next=get('.guide-next')
 let index=0,scheduled=0
 const events=new AbortController()
 const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal,capture:true})
 function close(){
  events.abort()
  cancelAnimationFrame(scheduled)
  layer.remove()
  if(grid&&wasPeers!==root.classList.contains('peer-grid'))grid.mode(wasPeers)
  trigger?.focus({preventScroll:true})
  window.scrollTo({left:original[0],top:original[1],behavior:'instant'})
  if(root!==document.body)root.scrollTop=original[2]
  if(scroller){scroller.scrollTop=original[3];scroller.scrollLeft=original[4]}
 }
 function place(){
  const target=find(list[index][0])
  if(!target||!layer.isConnected)return close()
  const w=layer.clientWidth,h=layer.clientHeight,margin=12
  const r=target.getBoundingClientRect()
  if(target.matches('th.trait')&&w>1030){
   const last=Array.from(root.querySelectorAll('th.trait')).at(-1)
   r.width=last.getBoundingClientRect().right-r.left
  }
  const bw=box.offsetWidth,bh=box.offsetHeight
  const clamp=(x,n)=>Math.max(margin,Math.min(x,n-margin))
  const x=clamp(r.left+(r.width-bw)/2,w-bw)
  const y=clamp(r.top+(r.height-bh)/2,h-bh)
  let left=x,top=r.bottom+18
  if(top+bh>h-margin){
   if(r.top>bh+30)top=r.top-bh-18
   else if(r.left>bw+30){left=r.left-bw-18;top=y}
   else if(r.right+bw+30<w){left=r.right+18;top=y}
   else top=r.top<h/2?h-bh-margin:margin
  }
  Object.assign(ring.style,{top:(r.top-5)+'px',left:(r.left-5)+'px',width:(r.width+10)+'px',height:(r.height+10)+'px'})
  Object.assign(box.style,{top:clamp(top,h-bh)+'px',left:clamp(left,w-bw)+'px'})
 }
 function move(offset){
  index=Math.max(0,index+offset)
  if(index>=list.length)return close()
  const [selector,title,body,mode]=list[index]
  if(grid&&(mode==='peers')!==root.classList.contains('peer-grid'))grid.mode(mode==='peers')
  const target=find(selector)
  if(!target)return close()
  target.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'})
  const rect=target.getBoundingClientRect()
  if(root===document.body&&rect.top<75&&!target.closest('header'))target.scrollIntoView({behavior:'instant',block:'center'})
  get('.guide-position').textContent='사용 안내　'+(index+1)+' / '+list.length
  // Examples belong to the guide layer only, never to a real input.
  ring.replaceChildren()
  if(sample){
   const examples={
    1:'<span>김봄</span>',
    5:'<span>2, 3</span>',
    6:'<div class="example-picker"><b>예시　1번 김봄 · 떨어뜨릴 학생</b><div><span>2　이여름　✓</span><span>3　박가을　✓</span></div></div>'
   }
   if(examples[index])ring.innerHTML=examples[index]
  }
  get('h3').textContent=title
  get('p').textContent=body
  prev.disabled=!index
  next.textContent=index===list.length-1?'안내 마치기':'다음 →'
  place()
  next.focus({preventScroll:true})
 }
 function resize(){cancelAnimationFrame(scheduled);scheduled=requestAnimationFrame(place)}
 listen(window,'scroll',resize)
 listen(window,'resize',resize)
 listen(window,'keydown',e=>{
  e.stopPropagation()
  if(e.key==='Escape'){e.preventDefault();close()}
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
  if(e.key==='Tab'){
   e.preventDefault()
   const choices=[...layer.querySelectorAll('button:enabled,a[href]')]
   choices[(choices.indexOf(document.activeElement)+(e.shiftKey?-1:1)+choices.length)%choices.length].focus()
  }
 })
 listen(layer,'wheel',e=>{if(!box.contains(e.target))e.preventDefault()})
 listen(layer,'click',e=>{
  e.stopPropagation()
  if(e.target===next)move(1)
  else if(e.target===prev)move(-1)
  else if(e.target.closest('.guide-close'))close()
 })
 if(root!==document.body)listen(root,'close',close)
 move(0)
}

document.addEventListener('click',e=>{
 const button=e.target.closest('[data-guide]')
 if(button)showGuide(button.dataset.guide||pageGuide(),button)
})
