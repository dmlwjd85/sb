import {validOmissions} from './criteria.js'
import {validTraits} from './traits.js'
import {recordRun,validRun} from './plan-run.js'
import {applySettings,captureSettings} from './plan-settings.js'
// The open count keeps the original class-1 layout. Other counts store only
// assignments and per-count settings, never another copy of the roster.
import {allocate,planWithLocks} from './engine.js'

export const planNumber=(set,i=set.active)=>set.planNumbers?.[i]??i+1
export const planLabel=(set,i=set.active)=>set.k+'개 반 · '+planNumber(set,i)+'안'
export const groupFor=(s,k)=>k===s.k?s:s.planSets?.[k]
export const savedCounts=s=>[...Object.keys(s.planSets||{}).map(Number),...(s.plans.length?[s.k]:[])].sort((a,b)=>a-b)

export function emptyPlans(s){
 s.plans=[];s.locks=[];s.seats={};s.active=0
 delete s.planNumbers
 delete s.planRuns
 delete s.planSettings
 delete s.planRules
}

function settingsOf(s){
 return s.plans.map((_,i)=>i===s.active||!s.planSettings?.[i]?captureSettings(s):s.planSettings[i])
}

function snapshot(s){
 const {k,active,plans,locks,seats={},planNumbers}=s
 return {k,active,plans,locks,seats,planNumbers,planSettings:settingsOf(s),planRuns:s.planRuns||plans.map(()=>null)}
}

function activate(s,set,i){
 const {k,plans,locks,seats,planNumbers,planSettings}=set
 const applied=applySettings(s,planSettings[i],plans[i])
 Object.assign(s,{k,plans,locks,seats,planNumbers,planSettings,planRuns:set.planRuns,active:i},applied)
 // The live values are authoritative until switching to another plan.
 s.planSettings[i]=null
}

// Keep stable labels when the middle plan is removed. Move its associated
// locks, settings and legacy seats together with the surviving alternatives.
function reorder(set,indices,selected){
 const numbers=indices.map(i=>planNumber(set,i))
 const seats={}
 indices.forEach((i,j)=>{if(set.seats?.[i])seats[j]=set.seats[i]})
 set.plans=indices.map(i=>set.plans[i])
 set.locks=indices.map(i=>set.locks[i])
 set.planSettings=indices.map(i=>set.planSettings[i])
 set.seats=seats
 if(set.planRuns)set.planRuns=indices.map(i=>set.planRuns[i]??null)
 set.planNumbers=numbers
 set.active=Math.max(0,indices.indexOf(selected))
}

export function addPlan(s,plan,settings=captureSettings(s)){
 if(s.plans.length>=3)throw Error(s.k+'개 반에 이미 3개 안이 있습니다. 다른 학급 수를 선택하거나 필요 없는 안을 삭제하세요.')
 const set=snapshot(s)
 const numbers=set.plans.map((_,i)=>planNumber(set,i))
 set.planNumbers=[...numbers,[1,2,3].find(n=>!numbers.includes(n))]
 set.plans.push(plan);set.locks.push({});set.planSettings.push(settings)
 reorder(set,set.plans.map((_,i)=>i).sort((i,j)=>planNumber(set,i)-planNumber(set,j)),set.plans.length-1)
 activate(s,set,set.active)
 recordRun(s)
}

export function removePlan(s,k,i){
 const set=k===s.k?snapshot(s):groupFor(s,k)
 if(!set?.plans[i])throw Error('삭제할 배정안을 다시 확인하세요.')
 const keep=set.plans.map((_,j)=>j).filter(j=>i!==j)
 if(keep.length){
  const next=i===set.active?keep[Math.min(i,keep.length-1)]:set.active
  reorder(set,keep,next)
  if(k===s.k)activate(s,set,set.active)
 }else if(k===s.k)emptyPlans(s)
 else delete s.planSets[k]
}

export function missingStudents(s,set){
 return set?.plans.length?s.people.filter(p=>!set.plans[0][p.id]).length:0
}

// Prepare on a copy. A failed validation or a cancelled repair leaves even
// the active plan and its drag pins untouched.
export function changeCount(state,k,index,repair=false,creating=false){
 if(!Number.isInteger(k)||k<1||k>12)throw Error('학급 수는 1~12개 반으로 선택하세요.')
 const next=structuredClone(state)
 if(k===next.k){
  if(index===undefined||index===next.active)return next
  if(!next.plans[index])throw Error('배정안을 다시 선택하세요.')
  activate(next,snapshot(next),index)
  return next
 }
 const sets=next.planSets??={}
 const target=sets[k]
 if(next.plans.length)sets[next.k]=snapshot(next)
 if(!target){
  if(index!==undefined)throw Error('배정안을 다시 선택하세요.')
  if(!creating&&next.head>k)throw Error('학급 수를 줄이기 전에 부장님 반을 변경하세요.')
  if(!creating&&next.people.some(p=>p.fixed>k))throw Error('줄이려는 반에 지정 학생이 있습니다. 먼저 지정 반을 변경하세요.')
  next.k=k
  emptyPlans(next)
  return next
 }
 const missing=missingStudents(next,target)
 if(missing&&!repair)throw Error('명단에 추가된 학생이 있습니다. 배정안을 확인하세요.')
 if(!target.plans[index??target.active])throw Error('배정안을 다시 선택하세요.')
 activate(next,target,index??target.active)
 delete sets[k]
 if(missing){
  if(next.people.some(p=>p.fixed>k))throw Error('추가된 학생의 지정 반을 먼저 확인하세요.')
  for(const cfg of next.planSettings)if(cfg)for(const p of next.people){
   if(!next.plans[0][p.id]&&p.fixed)cfg.placements.push({id:p.id,fixed:p.fixed,lead:false})
  }
  next.plans=next.plans.map((prior,i)=>{
   const plan=allocate(planWithLocks(next,i),prior)
   recordRun(next,i)
   for(const id in next.seats?.[i])if(plan[id]!==prior[id])delete next.seats[i][id]
   return plan
  })
 }
 return next
}

export function additionalPlan(state,k,settings,repair=false){
 if(groupFor(state,k)?.plans.length>=3)throw Error(k+'개 반에 이미 3개 안이 있습니다. 다른 학급 수를 선택하거나 필요 없는 안을 삭제하세요.')
 const next=changeCount(state,k,undefined,repair,true)
 const work={...next,...applySettings(next,settings)}
 if(work.people.some(p=>p.fixed>k))throw Error('학급 수보다 큰 지정 반이 있습니다. 학생별 지정 반을 확인하세요.')
 const plan=allocate(work)
 addPlan(next,plan,settings)
 return next
}

// Drop departed IDs from every inactive set. On explicit classroom merges
// only carry across unambiguous matches, never a reused numeric ID.
export function alignPlanSets(s,idMap){
 const ids=new Set(s.people.map(p=>p.id))
 const current=id=>idMap?idMap.get(+id):+id
 function align(map){
  const result={}
  for(const [key,value] of Object.entries(map)){
   const id=current(key)
   if(ids.has(id))result[id]=value
  }
  return result
 }
 function alignRules(rules){
  return rules.map(r=>({...r,a:current(r.a),b:current(r.b)})).filter(r=>ids.has(r.a)&&ids.has(r.b))
 }
 function cleanSettings(set){
  for(const cfg of set.planSettings||[])if(cfg){
   cfg.placements=cfg.placements.map(p=>({...p,id:current(p.id)})).filter(p=>ids.has(p.id))
   cfg.extras=alignRules(cfg.extras)
  }
 }
 if(s.nameNumbering?.overrides)s.nameNumbering.overrides=align(s.nameNumbering.overrides)
 cleanSettings(s)
 if(s.planRules)s.planRules=alignRules(s.planRules)
 for(const set of Object.values(s.planSets||{})){
  set.plans=set.plans.map(align)
  set.locks=set.locks.map(align)
  for(const i in set.seats){
   const ranks=align(set.seats[i])
   for(const id in ranks)if(ranks[id]>Math.max(ids.size+1,25))delete ranks[id]
   set.seats[i]=ranks
  }
  cleanSettings(set)
 }
}

// Validation for both encrypted school snapshots and work files. A legacy
// work file need not contain either planNumbers or planSets.
export function checkPlans(s,ids,ok){
 const record=v=>v&&typeof v==='object'&&!Array.isArray(v)
 function validate(set,archived){
  const {k,plans,locks,active,seats,planNumbers,planSettings}=set
  ok(Number.isInteger(k)&&k>=1&&k<=12)
  ok(Array.isArray(plans)&&plans.length<=3&&Number.isInteger(active)&&active>=0&&active<Math.max(plans.length,1))
  ok(Array.isArray(locks)&&locks.length===plans.length)
  ok(set.planRuns===undefined||Array.isArray(set.planRuns)&&set.planRuns.length===plans.length&&set.planRuns.every(run=>validRun(run,k)))
  ok(planNumbers===undefined||Array.isArray(planNumbers)&&planNumbers.length===plans.length&&
   planNumbers.every((n,i)=>[1,2,3].includes(n)&&(!i||n>planNumbers[i-1])))
  const roster=archived?new Set(Object.keys(plans[0]).map(Number)):ids
  if(archived)ok([...roster].every(id=>ids.has(id)))
  function rules(list){
   ok(Array.isArray(list)&&list.every(r=>roster.has(r.a)&&roster.has(r.b)&&r.a!==r.b&&typeof r.same==='boolean'))
  }
  function settings({balance,head}){
   ok(Number.isInteger(head)&&head>=0&&head<=k)
   ok(balance.traits===undefined||validTraits(balance.traits))
   ok(balance.omitAxes===undefined||validOmissions(balance.omitAxes))
   ok(Number.isInteger(balance.cap)&&balance.cap>=0&&balance.cap<=60&&['split','team','even','none'].includes(balance.sport))
   ok(['sex','score','prev'].every(key=>typeof balance[key]==='boolean'))
  }
  if(!archived){
   settings(set)
   if(set.planRules!==undefined)rules(set.planRules)
  }
  if(archived||planSettings!==undefined){
   ok(Array.isArray(planSettings)&&planSettings.length===plans.length)
   planSettings.forEach((cfg,i)=>{
    if(!archived&&i===active)return ok(cfg===null)
    settings(cfg);rules(cfg.extras)
    ok(Array.isArray(cfg.placements)&&cfg.placements.every(p=>roster.has(p.id)&&Number.isInteger(p.fixed)&&p.fixed>=0&&p.fixed<=k&&typeof p.lead==='boolean'))
   })
  }
  for(const [i,plan] of plans.entries()){
   ok(record(plan)&&[...roster].every(id=>Number.isInteger(plan[id])&&plan[id]>=1&&plan[id]<=k))
   if(archived)ok(Object.keys(plan).length===roster.size)
   ok(record(locks[i])&&Object.entries(locks[i]).every(([id,c])=>roster.has(+id)&&c===plan[id]))
  }
  if(seats!==undefined){
   ok(record(seats))
   for(const [index,ranks] of Object.entries(seats)){
    ok(/^[012]$/.test(index)&&plans[index]&&record(ranks))
    ok(Object.entries(ranks).every(([id,n])=>roster.has(+id)&&Number.isInteger(n)&&n>0&&n<=Math.max(ids.size+1,25)))
   }
  }
 }
 if(s.nameNumbering!==undefined){
  const {first,overrides}=s.nameNumbering
  ok(record(s.nameNumbering)&&typeof first==='boolean')
  ok(overrides===undefined||record(overrides)&&Object.entries(overrides).every(([id,value])=>
   String(+id)===id&&ids.has(+id)&&typeof value==='boolean'))
 }
 validate(s,false)
 if(s.planSets===undefined)return
 ok(record(s.planSets))
 for(const [key,set] of Object.entries(s.planSets)){
  ok(record(set)&&String(set.k)===key&&set.k!==s.k&&set.plans?.length)
  validate(set,true)
 }
}
