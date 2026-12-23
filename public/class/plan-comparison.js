import {distributedTraits,tags,traitKeys} from './traits.js'
import {headCount,performance} from './engine.js'
import {groupFor,missingStudents,planLabel,planNumber,savedCounts} from './plan-sets.js'
import {applySettings} from './plan-settings.js'
import {runConditions} from './plan-run.js'
import {breakdown,inspectResult,ratioBar} from './reports.js'

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const letter=i=>i?'B':'A'
const gap=values=>values.length?Math.max(...values)-Math.min(...values):null
const number=n=>n==null?'—':n.toFixed(1)
const percent=(n,total)=>total?number(100*n/total)+'%':'—'
const sport={none:'적용 안 함',team:'같은 종목 분리',split:'두 종목 분리',even:'골고루 분산'}
const people=n=>n+'명'
const yes=b=>b?'켜짐':'꺼짐'

export function comparisonChoices(s){
 const choices=savedCounts(s).flatMap(k=>{
  const group=groupFor(s,k)
  return group.plans.map((_,i)=>({k,i,label:planLabel(group,i),selected:i===group.active,missing:missingStudents(s,group)}))
 })
 const a=choices.find(v=>v.k===s.k&&v.selected)||choices.find(v=>!v.missing)||choices[0]
 const other=choices.filter(v=>v!==a)
 const preferred=other.filter(v=>!v.missing)
 const b=preferred.find(v=>v.k===(a?.k===9?10:9)&&v.selected)||
  preferred.find(v=>v.k!==a?.k&&v.selected)||preferred[0]||other[0]
 return {choices,a,b}
}

// Read only the two selected alternatives. Never activate, repair or checkpoint
// a plan just to view it. Incomplete rosters must not produce invented totals.
export function comparisonData(s,choice){
 const {k,i}=choice
 const set=groupFor(s,k),plan=set.plans[i]
 const stored=set.planSettings?.[i]
 const state={...s,k,active:i,plans:set.plans,locks:set.locks,seats:set.seats,
  ...(stored?applySettings(s,stored):{})}
 const current=runConditions(state)
 const run=set.planRuns?.[i]
 const result={...choice,number:planNumber(set,i),plan,state,current,conditions:run||current,recorded:!!run}
 const missing=missingStudents(s,set)
 if(missing)return {...result,warning:'명단에 추가된 '+missing+'명이 아직 배정되지 않았습니다. 배정표에서 해당 안을 먼저 확인해 주세요.'}
 let inspection
 try{inspection=inspectResult(state,plan)}
 catch{return {...result,warning:'현재 명단과 배정 조건을 함께 확인할 수 없습니다. 배정표에서 해당 안을 먼저 확인해 주세요.'}}
 const {groups,summary}=inspection
 const scores=new Map(performance(state.people).map(p=>[p.id,p.score]))
 const rooms=summary.map((row,index)=>{
  const values=groups[index].filter(p=>headCount(p,state.balance)).map(p=>scores.get(p.id)).filter(Number.isFinite)
  const average=values.length?values.reduce((a,b)=>a+b,0)/values.length:null
  return {...row,average,over:!!state.balance.cap&&row.n>state.balance.cap}
 })
 const averages=rooms.map(v=>v.average).filter(Number.isFinite)
 const data=breakdown(state,inspection)
 return {...result,rooms,data,inspection,spread:averages.length>1?gap(averages):null}
}

const head=(items,title)=>'<thead><tr><th scope="col">'+title+'</th>'+items.map((item,i)=>
 '<th scope="col" class="cmp-'+letter(i)+'" title="'+esc(item.label)+'">'+letter(i)+' · '+(items.length===2&&items[0].k===items[1].k?item.number+'안':item.k+'개 반')+'</th>').join('')+'</tr></thead>'
const flag=(v,i)=>'<span class="cmp-flag cmp-'+letter(i)+'">'+esc(v)+'</span>'
function comparisonTable(items,title,rows,mode=''){
 const body=rows.map(([label,read,preferLow])=>{
  const values=items.map(read)
  const diff=items.length===2&&values[0]!==values[1]
  const compare=preferLow&&diff&&values.every(v=>v!==null&&Number.isFinite(+v))
  return '<tr'+(diff?' class="cmp-diff"':'')+'><th scope="row">'+esc(label)+'</th>'+
   values.map((v,i)=>'<td>'+(compare&&+v<+values[1-i]?'<span class="cmp-lower" aria-label="더 낮음">✓ </span>':'')+esc(v??'—')+'</td>').join('')+'</tr>'
 }).join('')
 return '<table class="cmp-table '+mode+'">'+head(items,title)+'<tbody>'+body+'</tbody></table>'
}
function panel(title,body,cls=''){
 return '<section class="cmp-panel '+cls+'"><h3>'+title+'</h3>'+body+'</section>'
}
const spreadKeys=c=>c.traits??distributedTraits(null,c)
const spreadList=c=>spreadKeys(c).map(k=>tags[k]).join(', ')||'없음'
const basics=[
 ['반별 정원',c=>c.cap?people(c.cap):'자동'],
 ['부장님 반',c=>c.head?c.head+'반':'미지정'],
 ['남녀 균형',c=>yes(c.sex)],['성적 균형',c=>yes(c.score)],
 ['기존 반 분산',c=>yes(c.prev)],['5학년 반 분산',c=>yes(c.past)],
 ['학생 특성 분산',c=>spreadKeys(c).length+'개'],['동명이인 분리',c=>yes(c.names)],
 ['전출 예정',c=>c.ignoreOut?'별도 계산':'인원 포함'],
 ['축구·배구',c=>sport[c.sport]],
 ['분류 방식',c=>c.advanced?'세부분류':'기본 체크']
]
const specific=[
 ['지정 반 학생',c=>people(c.fixed)],['부장님 반 지정',c=>people(c.lead)],['부장님 반 필수',c=>people(c.mandatory)],
 ['공통 함께',c=>c.together+'건'],['공통 분리',c=>c.apart+'건'],
 ['이 안만 함께',c=>c.extraTogether+'건'],['이 안만 분리',c=>c.extraApart+'건'],
 ['이동 고정',c=>people(c.pins)],['순위 입력',c=>people(c.ranked)],['원점수만 입력',c=>people(c.scored)]
]
function conditions(items,rows){
 if(!rows.length)return ''
 return comparisonTable(items,'조건',rows.map(([name,value])=>[name,v=>value(v.conditions)]),'cmp-settings')
}
function summary(items){
 const range=v=>{
  const ns=v.rooms.map(r=>r.n)
  return people(v.inspection.size?Math.min(...ns)+'~'+Math.max(...ns):ns[0])
 }
 const metrics=[
  ['전체 명단',v=>people(v.current.total)],['전출 예정',v=>people(v.rooms.reduce((n,r)=>n+r.out,0))],
  ['배정 인원',v=>people(v.data.all.n)],['반당 인원',range],
  ['남 / 여',v=>v.data.all.m+' / '+v.data.all.f],
  ['반 인원 최대차',v=>v.inspection.size,true],
  ['성별 인원 최대차',v=>v.inspection.gender,true],
  ['평균 점수 편차',v=>number(v.spread),true],
  ['정원 초과 반',v=>v.rooms.filter(r=>r.over).length,true],
  ['점검 경고',v=>v.inspection.issues.length,true],
  ['이동 고정',v=>people(v.current.pins)]
 ]
 if(items.some(v=>v.data.all.u))metrics.splice(5,0,['성별 미입력',v=>people(v.data.all.u)])
 const moved=items.length===2?items[0].state.people.filter(p=>items[0].plan[p.id]!==items[1].plan[p.id]).length:null
 const note=moved===null?'':'<p class="cmp-caption">두 안에서 <b>반 번호가 다른 학생 '+moved+'명</b> · 전출 포함</p>'
 return panel('전체 지표',comparisonTable(items,'지표',metrics)+note)
}
function roomTable(items,mode){
 const count=Math.max(...items.map(item=>item.k))
 const lines=Array.from({length:count},(_,j)=>{
  const cells=items.map(v=>{
   const r=v.rooms[j]
   if(!r)return '<td class="cmp-absent" aria-label="해당 반 없음">—</td>'
   const content=mode==='score'?number(r.average):
    mode==='out'?r.total+'명 · 전출 '+r.out:
    mode==='ratio'?percent(r.m,r.n)+' / '+percent(r.f,r.n):
    '<div class="cmp-numbers"><b>'+r.n+'명</b><span>남 '+r.m+' · 여 '+r.f+'</span></div>'+ratioBar(r)
   return '<td'+(r.over?' class="cmp-over"':'')+'>'+content+'</td>'
  }).join('')
  return '<tr><th scope="row">'+(j+1)+'반</th>'+cells+'</tr>'
 }).join('')
 return '<table class="cmp-table cmp-rooms">'+head(items,'학급')+'<tbody>'+lines+'</tbody></table>'
}
function overview(items,mode){
 if(items.some(item=>item.warning))return conditionDetail(items)
 const picker='<select id="cmpMeasure" aria-label="반별 비교 항목">'+
  Object.entries({count:'배정 인원 · 남녀',ratio:'남녀 비율',out:'명단 · 전출 예정',score:'성적 평균'}).map(([k,l])=>'<option value="'+k+'" '+(mode===k?'selected':'')+'>'+l+'</option>').join('')+'</select>'
 const rooms=panel('반별 현황'+picker,'<div id="cmpRooms">'+roomTable(items,mode)+'</div><p class="cmp-caption">남녀 비율은 성별 미입력을 포함한 배정 인원 기준입니다.</p>')
 const settings=panel('배정 조건',conditions(items,basics)+'<p class="cmp-caption">'+(items.length>1?'노란색은 두 안의 조건이 다른 항목입니다.':'')+'</p>')
 return '<div class="cmp-overview">'+summary(items)+rooms+settings+'</div>'+
  '<p class="cmp-note">✓는 차이나 경고가 더 적은 쪽입니다. 평균 점수 편차는 반별 평균의 최댓값과 최솟값 차이입니다. 순위가 있으면 100점 기준으로 환산하고, 없으면 원점수를 사용합니다.</p>'
}
function conditionDetail(items){
 const metadata=items.map((v,i)=>{
  const c=v.conditions
  const fields=c.axes.length?c.axes.map(esc).join(', '):'없음'
  const diff=[...basics,...specific].filter(([,read])=>read(c)!==read(v.current)).map(([name,read])=>esc(name)+' '+esc(read(c))+' → '+esc(read(v.current)))
  if(spreadList(c)!==spreadList(v.current))diff.push('학생 특성 변경 → '+spreadList(v.current))
  if(c.axes.join('\n')!==v.current.axes.join('\n'))diff.push('분류 항목 변경')
  if(c.total!==v.current.total)diff.push('명단 '+c.total+'명 → '+v.current.total+'명')
  if(c.assigned!==v.current.assigned)diff.push('배정 인원 '+c.assigned+'명 → '+v.current.assigned+'명')
  return '<div class="cmp-meta">'+flag(letter(i),i)+' <b>'+esc(v.label)+'</b><p>'+people(c.total)+' 중 배정 '+people(c.assigned)+'</p>'+
   '<p>'+(v.recorded?'자동 배정 당시 조건':'이전 저장본의 조건')+'</p><p>분류 항목 · '+fields+'</p>'+
   (v.recorded&&diff.length?'<p class="cmp-changes">계산 후 변경<br>'+diff.join('<br>')+'</p>':'')+'</div>'
 }).join('')
 const traits=traitKeys.filter(key=>items.some(v=>spreadKeys(v.conditions).includes(key)))
 const detail=traits.length?comparisonTable(items,'학생 특성',traits.map(key=>[tags[key],v=>spreadKeys(v.conditions).includes(key)?'분산':'—']),'cmp-settings'):''
 return '<div class="cmp-overview cmp-detail">'+panel('학급과 균형',conditions(items,basics))+
  panel('지정과 관계',conditions(items,specific))+
  panel('조건 기록',detail+metadata+'<p class="cmp-caption">학생 수는 항목별로 중복될 수 있습니다. 함께·분리 조건은 두 학생을 한 쌍으로 셉니다. 성적은 배정 인원 기준입니다.</p>')+'</div>'
}
function distribution(items,selected){
 if(items.some(v=>v.warning))return conditionDetail(items)
 const sections=[...new Map(items.flatMap(v=>v.data.sections.map(g=>[g.title,g]))).values()]
 const options=sections.map((section,i)=>'<option value="'+i+'">'+esc(section.title)+'</option>').join('')
 const select='<select id="cmpSection" aria-label="통계 분류">'+options+(items[0].data.averages?'<option value="ratings">항목별 평균 등급</option>':'')+'</select>'
 const keys=new Set()
 const ratings=selected==='ratings'
 const series=items.map(item=>{
  const group=ratings?item.data.averages:item.data.sections.find(v=>v.title===sections[+selected]?.title)
  const byName=new Map()
  for(const [title,...nums] of group?.rows||[]){
   keys.add(title);byName.set(title,nums.slice(0,item.k))
  }
  return byName
 })
 const k=Math.max(...items.map(item=>item.k))
 const lines=[...keys].map(name=>{
  const values=series.map((data,i)=>data.get(name)||Array(items[i].k).fill(0))
  const peak=Math.max(1,...values.flat().filter(Number.isFinite))
  return values.map((ns,i)=>{
   const nums=ns.filter(Number.isFinite)
   const d=ratings?number(gap(nums)):gap(nums)
   const cells=Array.from({length:k},(_,j)=>{
    const n=ns[j]
    if(!Number.isFinite(n))return '<td class="cmp-absent">—</td>'
    return '<td'+(n>0?' style="background-color:rgb('+(i?'63 93 153':'34 104 86')+' / '+(.06+.22*n/peak)+')"':'')+'>'+esc(n)+'</td>'
   }).join('')
   return '<tr>'+(!i?'<th scope="rowgroup" rowspan="'+items.length+'">'+esc(name)+'</th>':'')+'<td>'+flag(letter(i),i)+'</td>'+cells+'<td><b>'+d+'</b></td></tr>'
  }).join('')
 }).join('')
 return '<div class="cmp-section">'+select+'<span>진한 칸일수록 값이 큽니다. 최대차는 각 안에서 가장 큰 값과 작은 값의 차이입니다.</span></div>'+
  '<div class="cmp-scroll"><table class="cmp-table cmp-grid"><thead><tr><th>항목</th><th>안</th>'+Array.from({length:k},(_,j)=>'<th>'+(j+1)+'반</th>').join('')+'<th>최대차</th></tr></thead><tbody>'+lines+'</tbody></table></div>'
}

export function comparisonBody(items,page='overview',measure='count',section='0'){
 const alerts=items.flatMap((item,i)=>{
  const title=letter(i)+' · '
  if(item.warning)return [title+esc(item.warning)]
  return item.inspection.provisional?[title+'임시 배정 · 수합 대기 중인 조건이 있어요.']:[]
 })
 const legacy=items.flatMap((item,i)=>item.recorded?[]:[letter(i)])
 const source=legacy.length===items.length?'이전 저장본의 조건은 각 안에 저장된 설정과 현재 명단의 공통 조건을 기준으로 표시합니다.':
  '조건은 마지막 자동 배정 시점, 통계는 현재 배정표 기준입니다.'+
  (legacy.length?' '+legacy.join('·')+'안은 이전 저장본의 설정과 현재 명단의 공통 조건을 기준으로 표시합니다.':'')
 const notice=alerts.length?'<div class="warnings">'+alerts.join('<br>')+'</div>':''
 const content=page==='settings'?conditionDetail(items):page==='distribution'?distribution(items,section):overview(items,measure)
 return notice+content+'<p class="cmp-note">'+source+'</p>'
}

export function showComparison(s,{dialog,modal,opt}){
 const {choices,a,b}=comparisonChoices(s)
 if(!a)return
 const picks=[a,b].filter(Boolean)
 const picker=(v,i)=>'<label class="cmp-pick">'+flag(letter(i),i)+'<select id="cmp'+letter(i)+'" aria-label="비교할 '+letter(i)+'안">'+
   choices.map((item,j)=>opt(j,item.label+(item.missing?' · 명단 확인':''),choices.indexOf(v))).join('')+'</select></label>'
 const pages={overview:'한눈에 보기',settings:'배정 조건',distribution:'항목별 통계'}
 const buttons=Object.entries(pages).map(([key,label])=>'<button type="button" data-cmp-page="'+key+'">'+label+'</button>').join('')
 dialog(b?'배정안 비교':'배정 조건 · '+a.label,
  '<div class="cmp-tools"><div class="cmp-pickers">'+picks.map(picker).join('')+'</div><div class="cmp-tabs" role="group" aria-label="비교 내용">'+buttons+'</div></div>'+
  '<div id="cmpResult" aria-live="polite"></div>','','comparison')
 const root=modal.querySelector('.dbody'),result=root.querySelector('#cmpResult')
 const selectors=[...root.querySelectorAll('.cmp-pick select')]
 let page=b?'overview':'settings',measure='count',section='0'
 let items
 function read(){
  items=picks.map(choice=>comparisonData(s,choice))
  const stale=items.some(v=>v.warning)
  if(stale)page='settings'
  for(const el of selectors)el.value=choices.indexOf(picks[selectors.indexOf(el)])
  for(const el of root.querySelectorAll('[data-cmp-page]'))el.disabled=stale&&el.dataset.cmpPage!=='settings'
  draw()
 }
 function draw(){
  for(const el of root.querySelectorAll('[data-cmp-page]'))el.setAttribute('aria-pressed',el.dataset.cmpPage===page)
  result.innerHTML=comparisonBody(items,page,measure,section)
  const field=result.querySelector('#cmpSection')
  if(field)field.value=section
  modal.scrollTop=0
 }
 root.onclick=e=>{
  const btn=e.target.closest('[data-cmp-page]')
  if(!btn)return
  page=btn.dataset.cmpPage;draw()
 }
 root.onchange=e=>{
  const input=e.target,index=selectors.indexOf(input)
  if(index>=0){
   const next=choices[+input.value]
   if(!next)return
   if(picks[1-index]===next)picks[1-index]=picks[index]
   picks[index]=next
   section='0';read()
  }else if(input.id==='cmpMeasure'){
   measure=input.value
   result.querySelector('#cmpRooms').innerHTML=roomTable(items,measure)
  }else if(input.id==='cmpSection'){
   section=input.value;draw()
   result.querySelector('#cmpSection').focus({preventScroll:true})
  }
 }
 read()
}
