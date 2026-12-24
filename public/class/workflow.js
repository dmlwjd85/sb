import {recordRun} from './plan-run.js'
import {alignPlanSets,emptyPlans} from './plan-sets.js'
import {mergeRules,fifthRoom,resolveApart} from './entry.js'
import {allocate,inspect,planWithLocks} from './engine.js'

export const roomName=p=>[p.grade.trim().replace(/학년$/,''),p.prev.trim().replace(/반$/,'')].map((v,i)=>v?(/^[0-9]+$/.test(v)?Number(v):v)+(i?'반':'학년'):'').filter(Boolean).join(' ')
const validRoom=p=>p.grade.trim()&&p.prev.trim()
export function classFile(s,room){
 const people=s.people.filter(p=>validRoom(p)&&roomName(p)===room)
 if(!people.length)throw Error('학년과 반을 확인해 주세요.')
 const ids=new Set(people.map(p=>p.id))
 const rules=s.rules.filter(r=>ids.has(r.a)&&ids.has(r.b))
 return {k:s.k,balance:s.balance,demo:s.demo,...(s.criteria?{criteria:s.criteria}:{}),people:people.map(p=>({...p,past:fifthRoom(p)||p.past,lead:false})),rules,plans:[],active:0,seats:{},locks:[],head:0,room:{grade:people[0].grade,prev:people[0].prev}}
}

// Each submission has its own ID space. Only merge people and their local rules.
export function collectRooms(base,files){
 const merged=structuredClone(base)
 let serial=Math.max(0,...base.people.map(p=>p.id))
 const rooms=new Set(base.people.filter(validRoom).map(roomName))
 const grades=new Set(base.people.map(p=>p.grade.replace(/학년$/,'')).filter(Boolean))
 const summary=[]
 for(const file of files){
  if(!file.people.length||file.people.some(p=>!validRoom(p)))throw Error('모든 학생의 학년과 기존 반을 입력한 뒤 반 파일을 다시 저장하세요.')
  const room=roomName(file.people[0])
  if(file.people.some(p=>roomName(p)!==room))throw Error('여러 반이 섞여 있습니다. 담임용 반 파일을 한 반씩 저장해 주세요.')
  if(rooms.has(room))throw Error(room+' 파일이 겹칩니다. 이미 가져온 반이나 중복 선택한 파일을 제외하세요.')
  rooms.add(room)
  grades.add(file.people[0].grade.replace(/학년$/,''))
  if(grades.size>1)throw Error('서로 다른 학년이 있습니다. 같은 학년 파일만 선택하세요.')
  if(merged.people.length+file.people.length>3000)throw Error('한 작업당 3,000명까지 가능합니다.')
  const map=new Map()
  for(const p of file.people){
   map.set(p.id,++serial)
   merged.people.push({...p,id:serial,lead:false})
   merged.k=Math.max(merged.k,p.fixed)
  }
  for(const r of file.rules)merged.rules.push({a:map.get(r.a),b:map.get(r.b),same:r.same})
  summary.push({room,n:file.people.length,rules:file.rules.length})
 }
 resolveApart(merged)
 emptyPlans(merged)
 if(merged.planSets?.[merged.k])throw Error('해당 학급 수의 배정안이 있습니다. 먼저 그 배정안을 열고 수합해 주세요.')
 return {state:{...merged,room:null},summary}
}

// Keep a valid plan as it stands. Resolve only the affected plans, respecting
// earlier drag locks. Commit all plans together after the teacher reviews them.
export function revise(state,change){
 const draft=structuredClone(state)
 const p=draft.people.find(v=>v.id===change.id)
 if(!p)throw Error('학생을 선택하세요.')
 if(change.kind==='batch'){
  for(const update of change.updates){
   const student=draft.people.find(v=>v.id===update.id)
   if(!student)throw Error('대상 학생을 확인하세요.')
   Object.assign(student,update)
   if(update.tags&&!update.tags.includes('multi'))delete student.numberFirst
   if('fixed' in update)for(const pins of draft.locks)delete pins[student.id]
  }
 }else if(change.kind==='fixed'){
  p.fixed=change.to;p.lead=false
  for(const pins of draft.locks)delete pins[p.id]
 }else if(change.kind==='tags'){
  p.tags=change.tags
  if(!p.tags.includes('multi'))delete p.numberFirst
 }else{
  const next=mergeRules(draft.people,draft.rules,change.links||[{a:p.id,b:change.other,same:change.kind==='same'}])
  if(next.length===draft.rules.length)throw Error('이미 적용된 조건입니다.')
  draft.rules=next
 }
 const changes=[]
 draft.plans=draft.plans.map((plan,i)=>{
  const locked=planWithLocks(draft,i)
  const {conflicts,issues}=inspect(locked,plan)
  const adjustTags=(change.kind==='tags'||change.updates?.some(v=>v.tags||v.marks))&&draft.people.length>=draft.k
  if(!conflicts.length&&(!adjustTags||issues.length))return plan
  const next=allocate(locked,plan,adjustTags?4:120)
  recordRun(draft,i)
  for(const v of draft.people)if(plan[v.id]!==next[v.id]){
   changes.push({i,id:v.id,name:v.name,from:plan[v.id],to:next[v.id]})
   if(draft.seats?.[i])delete draft.seats[i][v.id]
  }
  return next
 })
 return {draft,changes}
}

// Reopen only the selected classroom. Rebuild its file so that unrelated
// plans, school settings and movement history cannot become teacher state.
export function teacherWork(file,room){
 const key=roomName(room)
 if(!file.room||roomName(file.room)!==key||file.plans.length||file.head||
    !file.people.length||file.people.some(p=>!validRoom(p)||roomName(p)!==key)){
  throw Error('선택한 학급의 반 파일만 열 수 있습니다.')
 }
 return {...classFile(file,key),room:{...room},demo:false}
}

// A resubmission replaces only that class. Carry forward cross-class constraints
// when both endpoints can still be matched unambiguously by room, number and name.
export function mergeSubmissions(base,files){
 // An empty draft (last student removed) must also replace that class.
 const incoming=new Set(files.map(f=>roomName(f.people[0]||f.room)))
 const revised=new Set(base.people.filter(p=>validRoom(p)&&incoming.has(roomName(p))).map(roomName))
 if(base.source&&files.some(f=>f.room?.grade&&f.room.grade.replace(/학년$/,'')!==base.source.grade||f.people.some(p=>p.grade.replace(/학년$/,'')!==base.source.grade)||f.room?.year&&f.room.year!==base.source.year))throw Error('학년도와 학년이 다른 제출본은 합칠 수 없습니다.')
 files=files.filter(f=>f.people.length)
 if(!revised.size)return {...collectRooms(base,files),revised:[],removed:0}
 const replaced=new Set(base.people.filter(p=>revised.has(roomName(p))).map(p=>p.id))
 const keep={...base,people:base.people.filter(p=>!replaced.has(p.id)),rules:base.rules.filter(r=>!replaced.has(r.a)&&!replaced.has(r.b))}
 const merged=collectRooms(keep,files)
 const index=people=>{
  const map=new Map()
  for(const p of people){
   const key=JSON.stringify([roomName(p),p.num,p.name])
   map.set(key,map.has(key)?null:p)
  }
  return map
 }
 const before=index(base.people),after=index(merged.state.people)
 const newIds=new Map()
 let removed=0
 for(const [key,p] of before){
  if(!p)continue
  const q=after.get(key)
  if(!q){
   if(p.lead)removed++
   continue
  }
  newIds.set(p.id,q.id)
  if(p.lead){q.lead=true;q.fixed=base.head}
 }
 const original=new Map(base.people.map(p=>[p.id,p]))
 const lookup=id=>replaced.has(id)?newIds.get(id):id
 for(const r of base.rules){
  if(r.fromClass)continue
  if(!replaced.has(r.a)&&!replaced.has(r.b))continue
  if(roomName(original.get(r.a))===roomName(original.get(r.b)))continue
  const a=lookup(r.a),b=lookup(r.b)
  if(a&&b)merged.state.rules.push({...r,a,b})
  else removed++
 }
 if(merged.state.planSets||merged.state.nameNumbering?.overrides){
  const map=new Map(base.people.map(p=>[p.id,lookup(p.id)]))
  alignPlanSets(merged.state,map)
 }
 resolveApart(merged.state)
 return {...merged,revised:[...revised],removed}
}

// Recompute each alternative in a new draft. A conflict must leave all original
// plans intact, including drag locks on each individual alternative.
export function reassign(draft){
 const next=draft.plans.map((prior,i)=>{
  const locked=planWithLocks(draft,i)
  return allocate(locked,prior,18)
 })
 const seats=structuredClone(draft.seats||{})
 next.forEach((plan,i)=>{
  for(const id of Object.keys(seats[i]||{}))if(plan[id]!==draft.plans[i][id])delete seats[i][id]
 })
 const result={...draft,plans:next,seats,planRuns:next.map(()=>null)}
 next.forEach((_,i)=>recordRun(result,i))
 return result
}

// Use grade IDs when the head opens just one classroom in the teacher grid.
// New grid rows must not reuse an ID from a different room.
export function roomEditor(state,room){
 if(state.source&&(state.source.year!==room.year||state.source.grade!==room.grade))throw Error('선택한 학년도와 학년을 확인하세요.')
 const people=state.people.filter(p=>roomName(p)===roomName(room))
 const ids=new Set(people.map(p=>p.id))
 const rules=state.rules.filter(r=>ids.has(r.a)&&ids.has(r.b))
 return {room,people,rules,criteria:state.criteria,k:state.k,plans:[],lastId:Math.max(0,...state.people.map(p=>p.id))}
}

export function updateRoom(state,room,rows,rules){
 const previous=roomEditor(state,room)
 const old=new Set(previous.people.map(p=>p.id)),incoming=new Map(rows.map(p=>[p.id,p]))
 if(rows.length!==incoming.size||previous.people.some(p=>!incoming.has(p.id))||
    rows.some(p=>roomName(p)!==roomName(room)||!old.has(p.id)&&p.id<=previous.lastId)||
    rules.some(r=>!incoming.has(r.a)||!incoming.has(r.b)))throw Error('해당 반의 학생과 번호를 확인하세요.')
 const draft=structuredClone(state)
 draft.people=draft.people.map(p=>{
  const q=incoming.get(p.id)
  if(!q)return p
  if(p.fixed!==q.fixed)for(const lock of draft.locks)delete lock[p.id]
  return {...p,...q,lead:!!p.lead&&q.fixed===draft.head}
 }).concat(rows.filter(p=>!old.has(p.id)))
 if(draft.people.length>3000)throw Error('한 작업당 3,000명까지 가능합니다.')
 draft.rules=mergeRules(draft.people,draft.rules.filter(r=>!r.fromClass&&(!old.has(r.a)||!old.has(r.b))),rules)
 resolveApart(draft)
 return draft.plans.length?reassign(draft):draft
}
