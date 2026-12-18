const svg = content => '<svg viewBox="0 0 300 106" aria-hidden="true">'+content+'</svg>'
const flow = (d,c='#ef8c27')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 12" class="moving"/>'
const image = src=>'<img alt="" src="'+src+'">'
const fan=(x,y,r)=>'<g transform="translate('+x+' '+y+') scale('+r+')"><g fill="#0f7a84">'+[0,60,120,180,240,300].map(a=>'<path d="M0 0Q-9-17 3-28L10-25Z" transform="rotate('+a+')"/>').join('')+'<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="3s" repeatCount="indefinite"/></g><circle r="5" fill="#ffc356"/></g>'
const power=svg('<path d="M76 39H236" stroke="#7594a7" stroke-width="7"/><circle cx="76" cy="39" r="34" fill="#d6e9ee" stroke="#688f9f" stroke-width="2"/>'+fan(76,39,1.07)+flow('M7 14h44')+'<rect x="153" y="15" width="68" height="48" rx="9" fill="#26516d"/><path d="M193 21l-19 22h12l-4 14 19-23h-12z" fill="#ffc45a"/>'+flow('M223 39h70')+'<text x="76" y="96">증기 터빈</text><text x="187" y="96">발전기</text><text x="268" y="72">전기</text>')
const steam=svg('<rect x="90" y="11" width="112" height="56" rx="8" fill="#286188"/><path d="M20 65h100V48h55V33h-55V18h57V6h90" stroke="#c3e3eb" stroke-width="9" fill="none"/>'+flow('M20 65h100V48h55V33h-55V18h57V6h90')+'<path d="M122 74h48" stroke="#f18f25" stroke-width="6"/><text x="42" y="95">물</text><text x="147" y="95">열</text><text x="253" y="31">증기</text>')
const air=svg('<path d="M0 39H300" stroke="#cfdee3" stroke-width="21"/>'+flow('M3 39H292','#4e9eab')+[0,1,2].map((i)=>'<rect x="'+(29+99*i)+'" y="11" width="40" height="55" rx="5" fill="'+['#385a71','#207e8b','#4a967b'][i]+'"/><text x="'+(49+99*i)+'" y="94">'+['질소산화물','먼지','황산화물'][i]+'</text>').join('')+'<path d="M39 22l20 32m0-32L39 54m99-26v23m9-23v23m9-23v23m79-18 6-9m5 9 6-9m5 9 6-9m-23 28 6-9m5 9 6-9" stroke="white" fill="none" stroke-width="3"/>')
const renew=svg('<circle cx="48" cy="20" r="13" fill="#ffbc4d"/><path d="M24 71l15-33h60l15 33z" fill="#256386"/><path d="M32 54h75M58 38l-8 33m29-33 7 33" stroke="white" stroke-width="2"/>'+flow('M117 53h53')+'<rect x="175" y="31" width="43" height="40" rx="3" fill="#19796f"/><path d="M186 48h21m-10-10v20" stroke="white" stroke-width="3"/>'+flow('M221 53h66')+'<text x="69" y="95">태양광</text><text x="196" y="95">저장</text><text x="268" y="95">사용</text>')
const port=[-3.8,1.5,-9.31,2.83,.52,2.38]
const hall=[1.72,1.88,1.95,.11,.32,2.18]
const stacks=[1.62,5.81,-2.85,2.58,.45,1.96]
const line=[8.69,2.36,-.67,1.12,.39,2.45]
export const sections=[
 null,
 ['발전본부 소개',[
 ['서해를 마주한 발전소','충남 당진시 석문면에 자리한 한국동서발전 당진발전본부입니다. 바다 쪽 부두에서 내륙의 송전 설비까지 하나의 모형에 담았습니다.',[0,1,-2.5,.5,.76,.79]],
 ['바다와 육지를 잇는 부두','바다 위 하역장에서 육지로 길게 이어지는 구조물을 찾아보세요. 선박에서 내린 연료가 이송 설비를 따라 저장 시설로 이동합니다.',[-1.85,1.09,-7.64,2.65,.72,1.58]],
 ['발전소를 움직이는 사람들','전기를 만드는 일에는 여러 분야의 협업이 필요합니다. 운전과 정비, 환경 관리 담당자가 설비 상태를 살피고 안전한 작업을 준비합니다.',hall]
 ]],
 ['전기 생산 과정',[
 ['배에서 육지로','하역기가 화물선의 석탄을 들어 올립니다. 집게가 부두 쪽으로 돌아오면 석탄이 쏟아지는 모습을 관찰해 보세요.',port],
 ['연료를 준비하는 곳','하역한 석탄은 저장 시설을 거쳐 분쇄기로 옮겨집니다. 잘게 갈면 공기와 닿는 면적이 넓어져 연료가 잘 탑니다.',[-5,1.15,-4.77,-2.84,.64,2.33]],
 ['열로 증기를 만듭니다','보일러 안의 관을 흐르는 물은 연료가 타면서 내는 열을 받아 고온·고압의 증기로 변합니다.',[2.98,3.18,.36,.53,.34,2.45],steam],
 ['터빈과 발전기의 연결','증기가 터빈 날개를 돌리면 같은 축에 연결된 발전기의 회전자가 돌아갑니다. 자기장의 변화로 코일에 전압이 생깁니다.',hall,power],
 ['전기는 어디로 갈까요?','변압기에서 전압을 높이면 멀리 보낼 때 전력 손실을 줄일 수 있습니다. 송전망을 거친 전기는 알맞은 전압으로 낮춰 가정과 학교에 공급합니다.',line]
 ]],
 ['환경 관리와 에너지 전환',[
 ['배출가스 정화','연료가 타면서 생긴 배출가스에서 탈질 설비는 질소산화물을, 집진기는 먼지를, 탈황 설비는 황산화물을 줄입니다.',stacks,air],
 ['물과 증기의 순환','터빈을 지난 증기는 복수기에서 열을 빼앗겨 다시 물이 됩니다. 이 물을 보일러로 돌려보냅니다. 냉각수는 별도 통로로 흐릅니다.',[.33,.6,4.18,-.38,.58,2.23]],
 ['탄소를 줄이는 전환','대기오염물질을 줄여도 연료가 탈 때 이산화탄소가 발생합니다. 전력 생산에서 탄소 배출을 줄이려면 발전 효율을 높이고 저탄소 전원을 확대해야 합니다.',[1,2.37,-1,.73,.61,1.14]],
 ['햇빛을 모아 쓰는 방법','에너지 전환의 한 예입니다. 태양광 발전량이 많을 때 전기를 저장해 두면 해가 진 뒤에도 꺼내 쓸 수 있습니다.',[0,.93,-2.2,2.58,.66,.81],renew]
 ]]
]
