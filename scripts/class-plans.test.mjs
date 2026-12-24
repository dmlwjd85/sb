import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allocate,inspect,planWithLocks} from '../public/class/engine.js'
import {simulatedYear} from '../public/class/practice.js'
import {captureSettings} from '../public/class/plan-settings.js'
import {additionalPlan,alignPlanSets,changeCount,checkPlans,groupFor,missingStudents,planNumber,planLabel,removePlan,savedCounts} from '../public/class/plan-sets.js'
import {classFile,reassign} from '../public/class/workflow.js'
import {comparisonChoices,comparisonData,comparisonBody} from '../public/class/plan-comparison.js'
import {printReport} from '../public/class/reports.js'

function legacy(n=220){
 const s=simulatedYear(()=>({active:0,head:0,balance:{sex:true,score:false,prev:true,names:true,sport:'even',ignoreOut:true,cap:24},rules:[],locks:[],plans:[]}),n)
 s.plans=[allocate(s)]
 s.locks=[{1:s.plans[0][1]}]
 s.seats={0:{1:13}}
 return s
}
function validate(s){
 checkPlans(s,new Set(s.people.map(p=>p.id)),assert.ok)
}
function restore(s){
 const copy=JSON.parse(JSON.stringify(s))
 validate(copy)
 return copy
}

test('이전 배정표와 수동 고정은 그대로 복원하고 10개 반은 별도 설정으로 만든다',()=>{
 const old=restore(legacy()),before=structuredClone(old)
 const settings=captureSettings(old)
 settings.balance.cap=22
 settings.balance.sex=false
 settings.head=7
 settings.placements.push({id:1,fixed:7,lead:true})
 settings.extras=[{a:2,b:3,same:true},{a:4,b:5,same:false}]
 const ten=restore(additionalPlan(old,10,settings))
 assert.deepEqual(old,before)
 assert.deepEqual(savedCounts(ten),[9,10])
 assert.equal(ten.plans[0][1],7)
 assert.equal(ten.plans[0][2],ten.plans[0][3])
 assert.notEqual(ten.plans[0][4],ten.plans[0][5])
 assert.equal(inspect(ten,ten.plans[0]).issues.length,0)
 assert.deepEqual(ten.locks,[{}])
 assert.equal(ten.planSets[9].people,undefined)
 const nine=restore(changeCount(ten,9))
 for(const key of ['plans','locks','seats','balance','k','head'])assert.deepEqual(nine[key],before[key])
 assert.equal(nine.people[0].fixed,0)
 assert.deepEqual(nine.planRules,[])
 const back=restore(changeCount(nine,10))
 assert.deepEqual(captureSettings(back),settings)
 assert.deepEqual(back.plans,ten.plans)
 assert.ok(!('planSets' in classFile(nine,'5학년 1반')))
})
test('같은 학급 수에서도 분리와 함께를 서로 다른 안에 설정하고 각 안의 조건으로 다시 계산한다',()=>{
 const s=legacy(72)
 const first=captureSettings(s)
 first.extras=[{a:2,b:3,same:true}]
 const second=additionalPlan(s,3,first)
 const other=captureSettings(second)
 other.extras[0].same=false
 other.head=3
 other.placements.push({id:4,fixed:3,lead:true})
 const third=restore(additionalPlan(second,3,other))
 assert.equal(third.plans[1][2],third.plans[1][3])
 assert.notEqual(third.plans[2][2],third.plans[2][3])
 assert.deepEqual(planWithLocks(third,1).planRules,first.extras)
 const recalculated=reassign(third)
 assert.equal(recalculated.plans[1][2],recalculated.plans[1][3])
 assert.notEqual(recalculated.plans[2][2],recalculated.plans[2][3])
 assert.equal(recalculated.plans[2][4],3)
 assert.deepEqual(captureSettings(changeCount(third,3,1)),first)
 assert.throws(()=>additionalPlan(third,3,first),/3개 안/)
})
test('선택 삭제는 나머지 안의 번호와 고정·좌석을 유지하고 새 안은 빈 번호를 쓴다',()=>{
 const s=legacy(72)
 let current=additionalPlan(s,3,captureSettings(s))
 current=additionalPlan(current,3,captureSettings(current))
 current.locks[2][2]=current.plans[2][2];current.seats[2]={2:11}
 const last=structuredClone(current.plans[2])
 removePlan(current,3,1)
 validate(current)
 assert.equal(planLabel(current),'3개 반 · 3안')
 assert.deepEqual(current.planNumbers,[1,3])
 assert.deepEqual(current.seats,{0:{1:13},1:{2:11}})
 assert.equal(current.locks[1][2],last[2])
 assert.match(printReport(current,'all'),/3개 반 · 3안/)
 current=restore(additionalPlan(current,3,captureSettings(current)))
 assert.equal(planNumber(current),2)
 assert.deepEqual(current.planNumbers,[1,2,3])
 assert.deepEqual(current.plans[2],last)
 assert.deepEqual(current.seats[2],{2:11})
 removePlan(current,3,1)
 assert.equal(planNumber(current),3)
 removePlan(current,3,1);removePlan(current,3,0)
 validate(current)
 assert.equal(current.people.length,72)
 assert.deepEqual(savedCounts(current),[])
})
test('숨은 학급 수의 안 하나만 지우고 취소용 복사본은 유지한다',()=>{
 const s=legacy(72)
 const two=additionalPlan(s,3,captureSettings(s))
 const four=additionalPlan(two,4,captureSettings(two))
 const backup=structuredClone(four)
 removePlan(four,3,0)
 const visible=restore(changeCount(four,3))
 assert.equal(planNumber(visible),2)
 assert.deepEqual(visible.plans[0],two.plans[1])
 removePlan(four,3,0)
 assert.deepEqual(savedCounts(four),[4])
 assert.deepEqual(four.plans,backup.plans)
 assert.equal(groupFor(backup,3).plans.length,2)
 assert.throws(()=>removePlan(four,3,0))
})
test('정원 부족·지정 반 오류가 나도 원래 안을 덮어쓰지 않는다',()=>{
 const s=legacy(72),before=structuredClone(s)
 const cfg=captureSettings(s)
 assert.throws(()=>additionalPlan(s,2,cfg),/정원/)
 cfg.placements=[{id:1,fixed:6,lead:false}]
 assert.throws(()=>additionalPlan(s,4,cfg),/지정 반/)
 assert.deepEqual(s,before)
})
test('기존 명단에서 빠진 학생 ID를 정리하고 새 학생은 확인 뒤에만 반영한다',()=>{
 const nine=legacy()
 const ten=additionalPlan(nine,10,captureSettings(nine))
 const before=structuredClone(ten.planSets[9])
 ten.people[0].id=400
 alignPlanSets(ten)
 const archived=ten.planSets[9]
 assert.equal(archived.locks[0][1],undefined)
 assert.equal(archived.seats[0][1],undefined)
 assert.equal(missingStudents(ten,archived),1)
 assert.throws(()=>changeCount(ten,9),/추가된 학생/)
 // Recreate the current plan as the roster editor does.
 ten.plans[0]=allocate(ten)
 const fixed=restore(changeCount(ten,9,0,true))
 assert.ok(fixed.plans[0][400])
 assert.equal(fixed.plans[0][1],undefined)
 assert.equal(before.plans[0][400],undefined)
})
test('깨진 보관함의 중복 번호, 다른 반으로 향하는 고정, 잘못된 학급 수 및 없는 학생 참조를 거부한다',()=>{
 const s=legacy(72)
 const state=additionalPlan(additionalPlan(s,3,captureSettings(s)),4,captureSettings(s))
 for(const breakSet of [
  t=>{t.planNumbers=[1,1]}, t=>{t.k=4}, t=>{t.plans[0][1]=0},
  t=>{t.locks[0][1]=12},t=>{t.planSettings[0].extras=[{a:1,b:911,same:true}]}
 ]){
  const clone=structuredClone(state)
  breakSet(clone.planSets[3])
  assert.throws(()=>validate(clone))
 }
 validate(state)
})

test('9개 반과 10개 반 비교는 각 안의 수치·순위 환산·배정 조건을 읽고 선택과 저장본을 보존한다',()=>{
 const old=legacy()
 for(const p of old.people)p.rank=Number(p.num)
 const settings=captureSettings(old)
 settings.head=7
 Object.assign(settings.balance,{cap:22,sex:false,score:true})
 settings.placements=[{id:1,fixed:7,lead:true}]
 settings.extras=[{a:2,b:3,same:true},{a:4,b:5,same:false}]
 const state=restore(additionalPlan(old,10,settings))
 const copy=structuredClone(state)
 const {a,b}=comparisonChoices(state)
 assert.deepEqual([a.k,b.k],[10,9])
 const [ten,nine]=[a,b].map(v=>comparisonData(state,v))
 assert.equal(ten.recorded,true)
 assert.equal(nine.recorded,false)
 assert.equal(ten.conditions.lead,1)
 assert.equal(ten.conditions.extraTogether,1)
 assert.equal(ten.conditions.extraApart,1)
 assert.equal(ten.conditions.ranked,216)
 assert.equal(nine.conditions.fixed,0)
 assert.equal(nine.conditions.pins,1)
 assert.deepEqual([ten.conditions.cap,nine.conditions.cap],[22,24])
 assert.deepEqual([ten.conditions.sex,nine.conditions.sex],[false,true])
 assert.deepEqual(nine.inspection.summary,inspect(old,old.plans[0]).summary)
 assert.equal(ten.rooms.filter(r=>r.n===21).length,4)
 assert.equal(ten.rooms.filter(r=>r.n===22).length,6)
 assert.ok(nine.rooms.every(r=>r.n===24))
 for(const item of [ten,nine]){
  assert.equal(item.data.all.n,216)
  assert.equal(item.rooms.reduce((total,r)=>total+r.out,0),4)
  assert.equal(item.inspection.issues.length,0)
  for(const [j,room] of item.rooms.entries()){
   const active=state.people.filter(p=>item.plan[p.id]===j+1&&!p.tags.includes('out'))
   const mean=active.reduce((n,p)=>n+100*(22-p.rank)/21,0)/active.length
   assert.ok(Math.abs(room.average-mean)<1e-9)
  }
 }
 const items=[nine,ten]
 const html=comparisonBody(items)
 assert.equal(html.match(/class="cmp-absent"/g).length,1)
 assert.match(html,/21~22명/)
 assert.match(html,/이전 저장본/)
 for(const page of ['overview','settings','distribution']){
  const content=comparisonBody(items,page)
  assert.ok(!state.people.some(p=>content.includes(p.name)))
  assert.doesNotMatch(content,/undefined|NaN/)
 }
 assert.match(comparisonBody(items,'settings'),/이 안만 함께/)
 assert.match(comparisonBody(items,'overview','ratio'),/%/)
 assert.match(comparisonBody(items,'overview','out'),/전출 1/)
 assert.match(comparisonBody(items,'overview','score'),/평균 점수 편차/)
 assert.deepEqual(state,copy)
})
test('조건 기록은 계산 직후 값을 보존하고 수정·삭제·복구·새 배정 뒤에도 해당 안을 따라간다',()=>{
 const old=legacy(72)
 const justOne=comparisonChoices(old)
 assert.equal(justOne.b,undefined)
 assert.equal(comparisonData(old,justOne.a).spread,null)
 const cfg=captureSettings(old)
 cfg.balance.cap=26
 const second=additionalPlan(old,3,cfg)
 cfg.balance.cap=28
 const third=additionalPlan(second,3,cfg)
 third.locks[2][3]=third.plans[2][3]
 const {a,b}=comparisonChoices(third)
 const data=comparisonData(third,a)
 assert.equal(data.conditions.pins,0)
 assert.equal(data.current.pins,1)
 const body=comparisonBody([data,comparisonData(third,b)],'settings')
 assert.match(body,/계산 후 변경/)
 assert.match(body,/A · 3안/)
 removePlan(third,3,1)
 assert.equal(third.planRuns[1].cap,28)
 cfg.balance.cap=30
 const fresh=restore(additionalPlan(third,3,cfg))
 assert.deepEqual(fresh.planRuns.map(r=>r?.cap),[undefined,30,28])
 const rerun=restore(reassign(fresh))
 assert.deepEqual(rerun.planRuns.map(r=>r.cap),[24,30,28])
 assert.equal(rerun.planRuns[2].pins,1)
 assert.equal(fresh.planRuns[2].pins,0)
 rerun.planRuns[0].axes=[42]
 assert.throws(()=>validate(rerun))
})
test('미배정 학생이 남은 안을 비교할 때 자동 재배정이나 불완전한 합계를 표시하지 않는다',()=>{
 const old=legacy(72)
 const state=additionalPlan(old,4,captureSettings(old))
 state.people[0].id=500
 alignPlanSets(state)
 state.plans[0]=allocate(state)
 const before=structuredClone(state)
 const {a,b}=comparisonChoices(state)
 const items=[a,b].map(choice=>comparisonData(state,choice))
 assert.match(items[1].warning,/1명이 아직 배정되지/)
 assert.equal(items[1].rooms,undefined)
 assert.doesNotMatch(comparisonBody(items),/cmp-rooms/)
 assert.deepEqual(state,before)
})

test('안별 분산 항목을 따로 저장하고 학년 공통 담임 양식을 변경하지 않는다',()=>{
 const old=legacy()
 old.criteria={traits:['multi','mid','special','out']}
 const settings=captureSettings(old)
 settings.balance.traits=['mid']
 const state=restore(additionalPlan(old,10,settings))
 const {a,b}=comparisonChoices(state)
 const items=[a,b].map(choice=>comparisonData(state,choice))
 assert.deepEqual(items[0].conditions.traits,['mid'])
 assert.deepEqual(items[1].conditions.traits,['multi','special','mid'])
 const html=comparisonBody(items,'settings')
 assert.match(html,/생활지도 필요 중/)
 assert.match(html,/특수교육 대상/)
 assert.doesNotMatch(html,/생활지도 필요 상/)
 const nine=restore(changeCount(state,9))
 assert.deepEqual(nine.criteria,old.criteria)
 assert.deepEqual(nine.plans,old.plans)
 assert.equal(nine.balance.traits,undefined)
 assert.deepEqual(changeCount(nine,10).balance.traits,['mid'])
})

test('사용자 추가 항목은 안별 분산 선택을 기억하고 부장님 반 필수 조건을 유지한다',()=>{
 const state=legacy()
 const first='x00000000000000af',second='x10000000000000af'
 state.criteria={items:[{id:first,name:'학급 임원'},{id:second,name:'부장님 반 필수'}],traits:[]}
 state.people[0].marks={['c'+second]:1}
 const cfg=captureSettings(state)
 cfg.head=4
 cfg.balance.omitAxes=[first]
 const next=restore(additionalPlan(state,10,cfg))
 assert.equal(next.plans[0][state.people[0].id],4)
 const {a,b}=comparisonChoices(next)
 assert.deepEqual(comparisonData(next,a).conditions.axes,[])
 assert.deepEqual(comparisonData(next,b).conditions.axes,['학급 임원'])
 assert.deepEqual(changeCount(changeCount(next,9),10).balance.omitAxes,[first])
 next.balance.omitAxes=['unknown']
 assert.throws(()=>validate(next))
})

test('외국어 이름 번호 설정은 학년 안의 9·10학급 안에 공통 적용하고 배정과 고정은 유지한다',()=>{
 const source=legacy(),copy=structuredClone(source)
 const ten=additionalPlan(source,10,captureSettings(source))
 ten.nameNumbering={first:true,overrides:{1:true,2:false}}
 const nine=restore(changeCount(restore(ten),9))
 assert.deepEqual(nine.plans,copy.plans)
 assert.deepEqual(nine.locks,copy.locks)
 assert.deepEqual(nine.nameNumbering,ten.nameNumbering)
 assert.deepEqual(changeCount(nine,10).plans,ten.plans)
 assert.deepEqual(source,copy)
 for(const value of [{first:1},{first:true,overrides:{1:'yes'}},{first:true,overrides:{302:true}}]){
  assert.throws(()=>validate({...nine,nameNumbering:value}))
 }
})
