import {optionalAxes,distributionAxes} from './criteria.js'
import {tags,coreTraits,inputTraits,distributedTraits,sports} from './traits.js'
// Initial values only. Existing work and copied plans keep their explicit selections.
export const defaultBalance={sex:true,score:false,prev:true,past:true,tags:true,names:true,sport:'even',ignoreOut:true,cap:24}
export const balanceItems=[
 ['sex','남녀 균형','성별 인원을 고르게'],
 ['score','성적 균형','입력한 순위 또는 점수 반영'],
 ['prev','기존 반 분산','같은 반 친구를 고르게'],
 ['past','5학년 때 반 분산','5학년 때 같은 반이었던 학생을 고르게'],
 ['names','동명이인 분리','성이 달라도 이름이 같으면 다른 반으로'],
 ['ignoreOut','전출 예정 별도 계산','정원과 균형에서 제외하고 마지막 번호로 배정']
]
export const sportModes={even:'종목별로 골고루 분산 (추천)',split:'축구부와 배구부를 서로 다른 반에',team:'같은 종목끼리 반드시 다른 반에',none:'적용 안 함'}

export function balanceChecks(balance,variant=false,items=balanceItems){
 return items.map(([key,title,description])=>
  '<label class="balance-check"><input type="checkbox" data-'+(variant?'variant':'balance')+'="'+key+'" '+(balance[key]?'checked':'')+'>'+
  '<span><b>'+title+(defaultBalance[key]?' <em>(추천)</em>':'')+'</b>'+(variant?'':'<small>'+description+'</small>')+'</span></label>').join('')
}

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function axisChoice(item,selected,variant=false){
 return '<label class="balance-check"><input type="checkbox" data-'+(variant?'plan':'grade')+'-axis value="'+item.id+'" '+(selected?'checked':'')+'><span><b>'+esc(item.name)+'</b></span></label>'
}
export function traitChecklist(rubric,balance,editor=''){
 const variant=!!balance
 const selected=variant?distributedTraits(rubric,balance):inputTraits(rubric)
 const available=variant?inputTraits(rubric).filter(k=>k!=='out'):Object.keys(tags)
 const extraAxes=variant?optionalAxes(rubric):[]
 const enabled=variant?distributionAxes(rubric,balance):[]
 if(!available.length&&!extraAxes.length)return '<p class="hint">이 학년에 선택한 분산 항목이 없습니다.</p>'
 const group=(keys,extra=false)=>keys.filter(k=>available.includes(k)).map(k=>
  '<label class="balance-check"><input type="checkbox" data-'+(variant?'plan':'grade')+'-trait value="'+k+'" '+(selected.includes(k)?'checked':'')+'>'+
  '<span><b>'+tags[k]+(extra||variant?'':' <em>(추천)</em>')+'</b></span></label>').join('')
 const other=group([...sports,'out'],true)
 return '<div class="trait-choices">'+
  '<div class="apart"><b>'+(variant?'이 안의 학생 특성 분산':'담임 입력 항목')+'</b>'+
  '<div class="row"><small data-choice-count></small><button type="button" class="text" data-choose-traits="all">전체 선택</button>'+
  '<button type="button" class="text" data-choose-traits="none">전체 해제</button></div></div>'+
  '<div class="trait-grid">'+group(coreTraits)+'</div>'+
  (other?'<div class="trait-grid trait-other">'+other+'</div>':'')+
  (extraAxes.length?'<div class="trait-grid trait-other">'+extraAxes.map(item=>axisChoice(item,enabled.some(x=>x.id===item.id),true)).join('')+'</div>':editor)+
  '<p class="hint">'+(variant?'이 안에서만 적용됩니다. 담임 입력 항목은 바뀌지 않습니다.':
   '체크한 항목만 이 학년의 담임 화면에 표시합니다. 해제한 항목은 분산에서 제외하고 기존 입력값은 보관합니다.')+'</p>'+
  (!variant?'<p class="hint">축구·배구는 선택한 종목에 운동부 조건을 적용합니다. 전출 예정은 입력란만 숨겨지며 기존 전출 처리는 유지됩니다.</p>':'')+'</div>'
}
export function bindTraitChecklist(root){
 const box=root.querySelector('.trait-choices')
 if(!box)return ()=>[]
 const inputs=()=>[...box.querySelectorAll('input[type=checkbox]')]
 // lockTask disables dialog controls while it reads them.
 const excluded=el=>sports.includes(el.value)&&root.querySelector('#newSport')?.value==='none'
 const selected=()=>inputs().filter(el=>el.checked&&!excluded(el))
 const checked=()=>selected().filter(el=>el.matches('[data-plan-trait],[data-grade-trait]')).map(el=>el.value)
 function update(){
  for(const el of inputs())if(sports.includes(el.value))el.disabled=excluded(el)
  box.querySelector('[data-choice-count]').textContent=selected().length+'개 선택'
 }
 box.addEventListener('click',e=>{
  const mode=e.target.dataset.chooseTraits
  if(!mode)return
  for(const el of inputs())if(!el.disabled)el.checked=mode==='all'
  update()
 })
 box.addEventListener('change',update)
 root.querySelector('#newSport')?.addEventListener('change',update)
 update()
 return checked
}
