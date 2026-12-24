import {recordRun} from './plan-run.js'
import {planContext} from './plan-settings.js'
import {alignPlanSets} from './plan-sets.js'
import {mergeMarks,difference} from './criteria.js'
// A grade has its own IDs. Only classroom-local IDs and teacher-editable
// fields cross the boundary. Plans, locks and the head's keys stay private.
import {mergeRules,resolveApart,entryToken,identify} from './entry.js'
import {allocate,inspect,planWithLocks} from './engine.js'

export const roomKey=r=>[r.year,r.grade,r.prev].join('-')
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const index=rows=>new Map(rows.map(p=>[p.id,p]))
const pair=r=>Math.min(r.a,r.b)+'/'+Math.max(r.a,r.b)
const pairs=rules=>new Map(rules.map(r=>[pair(r),r]))
const fields={name:'이름',num:'번호',sex:'성별',past:'이전 반',note:'메모',score:'점수',rank:'순위',numberFirst:'새 번호 순서',fixed:'지정 반',tags:'특성',marks:'분류 항목',apartRefs:'분리',togetherRefs:'함께'}
const keys=Object.keys(fields)
const val=(p,k)=>p?.[k]??(k==='marks'?{}:k.endsWith('Refs')||k==='tags'?[]:null)
const cleanPerson=(p,room,id)=>({id,grade:room.grade,prev:room.prev,...Object.fromEntries(keys.map(k=>[k,val(p,k)]))})
const belongs=(p,r)=>parseInt(p.grade)===+r.grade&&parseInt(p.prev)===+r.prev

export function roomDelta(base,next){
 const was=index(base.people),now=index(next.people)
 const changes=[],labels=new Set(),numbers=new Set()
 function add(id,patch){
  const num=(now.get(id)||was.get(id)).num
  if(num)numbers.add(num)
  changes.push({id,...patch})
 }
 for(const [id,p] of now){
  const old=was.get(id)
  if(!old){add(id,{insert:p});labels.add('학생 추가');continue}
  const changed=keys.filter(k=>!same(val(old,k),val(p,k)))
  if(!changed.length)continue
  for(const k of changed)labels.add(fields[k])
  const values=Object.fromEntries(changed.map(k=>[k,val(p,k)]))
  const flags=values.tags?{add:values.tags.filter(k=>!old.tags.includes(k)),remove:old.tags.filter(k=>!values.tags.includes(k))}:null
  if(flags)delete values.tags
  const marks=values.marks?difference(old.marks,p.marks):null
  delete values.marks
  add(id,{values,flags,...(marks?{marks}:{})})
 }
 for(const id of was.keys())if(!now.has(id)){add(id,{remove:true});labels.add('학생 삭제')}
 const prev=pairs(base.rules),current=pairs(next.rules),links=[]
 for(const key of new Set([...prev.keys(),...current.keys()])){
  const r=current.get(key),old=prev.get(key)
  if(r?.same===old?.same)continue
  const {a,b}=r||old
  links.push({a,b,same:r?.same})
  labels.add('함께·분리')
 }
 const summary=(numbers.size===1?[...numbers][0]+'번 · ':numbers.size>1?numbers.size+'명 · ':'')+[...labels].join(', ')
 return {changes,links,summary,changed:!!(links.length||changes.length)}
}

// Replay only fields edited in this window on top of the last committed
// document. A revision check at commit orders simultaneous writes.
export function applyDelta(latest,delta,room){
 const out=structuredClone(latest),people=index(out.people)
 for(const {id,insert,values,flags,marks,remove} of delta.changes){
  if(remove){people.delete(id);continue}
  const existing=people.get(id)
  if(insert){
   const p=cleanPerson(insert,room,id)
   if(existing&&!same(cleanPerson(existing,room,id),p))throw Error('두 기기에서 학생을 동시에 추가했습니다. 최신 명단과 번호를 확인하세요.')
   people.set(id,p)
  }else{
   if(!existing)throw Error('다른 화면에서 삭제한 학생입니다. 최신 명단을 확인하세요.')
   Object.assign(existing,values)
   if(marks)existing.marks=mergeMarks(existing.marks,marks)
   if(flags){
    const tags=new Set(existing.tags)
    for(const tag of flags.remove)tags.delete(tag)
    for(const tag of flags.add){
     if(tag==='high'||tag==='mid')tags.delete(tag==='high'?'mid':'high')
     tags.add(tag)
    }
    existing.tags=[...tags]
   }
   if(!existing.tags.includes('multi'))delete existing.numberFirst
  }
 }
 out.people=[...people.values()]
 out.k=Math.max(out.k,...out.people.map(p=>p.fixed||0))
 const rules=pairs(out.rules.filter(r=>people.has(r.a)&&people.has(r.b)))
 for(const r of delta.links){
  if(r.same==null)rules.delete(pair(r))
  else rules.set(pair(r),r)
 }
 out.rules=mergeRules(out.people,[],[...rules.values()])
 return out
}

// Keep unfinished text, score positions and pending inputs. When a saved
// preview is materialized, names pasted in the scratch area become rows once.
export function alignDraft(source,before,after,room){
 if(!source)return null
 const draft=structuredClone(source),editor=draft.editor
 const old=index(before.people),now=index(after.people)
 draft.state={...structuredClone(after),room:{...room}}
 draft.id=crypto.randomUUID()
 draft.stamp=Date.now()
 draft.time=new Date().toLocaleTimeString('ko-KR',{hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'})
 const peerChanged=id=>['apartRefs','togetherRefs'].some(k=>!same(val(old.get(id),k),val(now.get(id),k)))||
  !same(...[before,after].map(s=>s.rules.filter(r=>r.a===id||r.b===id).map(r=>[pair(r),r.same])))
 if(editor?.kind==='grid'){
  const seen=new Set()
  function update(r,p){
   const prev=r.fields.name?.[0]?.trim()?old.get(p.id):null
   seen.add(p.id)
   r.uid=p.id
   r.numberFirst=p.numberFirst??null
   r.marks=p.marks
   r.tags=p.tags;r.sex=p.sex;r.refs=p.apartRefs||[];r.withRefs=p.togetherRefs||[]
   for(const k of ['name','num','past','note','score','fixed']){
    if(!prev||!r.fields[k]||val(prev,k)!==val(p,k))r.fields[k]=[String(k==='fixed'?p.fixed||'':p[k]??'')]
   }
   for(const k of ['apart','together'])if(!r.fields[k]||peerChanged(p.id))r.fields[k]=['']
   return r
  }
  const rows=editor.rows.filter(r=>!old.has(r.uid)||now.has(r.uid))
  for(const r of rows)if(now.has(r.uid))update(r,now.get(r.uid))
  const extra=after.people.filter(p=>!seen.has(p.id))
  for(const p of extra)rows.push(update({fields:{}},p))
  // Rows created by pasting can already have an unused grid ID.
  if(before.people.some(p=>!source.editor.rows.some(r=>r.uid===p.id&&r.fields.name?.[0]?.trim()))){
   editor.batch='';editor.names='';editor.namesOpen=false
  }
  editor.rows=rows;editor.rules=after.rules
 }else if(editor?.kind==='record'){
  const id=editor.id||before.people.find(p=>!source.state.people.some(o=>o.id===p.id))?.id
  const p=now.get(id)
  if(id&&!p)delete draft.editor
  else if(p){
   editor.id=id
   const v=editor.values
   for(const k of ['name','num','sex','note','past','score','fixed'])if(val(old.get(id),k)!==val(p,k))
    v[k==='fixed'?k:'f-'+k]=String(p[k]??'')
   editor.numberFirst=p.numberFirst??null
   editor.flags=p.tags
   for(const key of Object.keys(v))if(key.startsWith('mark-'))v[key]=String(p.marks?.[key.slice(5)]||'')
   editor.refs=p.apartRefs||[]
   editor.withRefs=p.togetherRefs||[]
   if(peerChanged(id)||after.people.some(q=>old.get(q.id)?.name!==q.name||old.get(q.id)?.num!==q.num)){
    for(const [k,withPeer] of [['apart',false],['together',true]]){
     const names=after.rules.filter(r=>r.same===withPeer&&(r.a===id||r.b===id))
      .map(r=>entryToken(after.people,now.get(r.a===id?r.b:r.a)))
     v['f-'+k]=[...names,...(p[k+'Refs']||[])].join(', ')
    }
   }
  }
 }else if(editor?.kind==='ranking'){
  if(after.people.some(p=>val(old.get(p.id),'rank')!==val(p,'rank'))){
   editor.order=after.people.filter(p=>p.rank).sort((a,b)=>a.rank-b.rank).map(p=>p.id)
   editor.ties=[]
  }else editor.order=editor.order.filter(id=>now.has(id))
  for(const p of after.people)if(!old.has(p.id)||old.get(p.id).score!==p.score){
   editor.scores[p.id]=p.score;editor.editing[p.id]=String(p.score??'')
  }
  if(!after.people.length)delete draft.editor
 }
 return draft
}

export function projectRoom(state,room){
 const key=roomKey(room)
 const map=new Map(),people=[]
 for(const p of state.people){
  if(p.roomKey!==key||!belongs(p,room))continue
  map.set(p.id,p.roomId)
  people.push(cleanPerson(p,room,p.roomId))
 }
 const rules=state.rules.filter(r=>map.has(r.a)&&map.has(r.b)).map(r=>({a:map.get(r.a),b:map.get(r.b),same:r.same}))
 return {people,rules}
}

// Convert an edited cross-room pair to one reference on the originating
// pupil. Never send any other room's roster, names or notes.
// An edited pair can disappear because the target's name became ambiguous.
// Keep the teacher's original request until the head resolves it.
function sharedLinks(before,after){
 const prev=pairs(before.rules),next=pairs(after.rules),students=index(after.people)
 const pending=resolveApart(after,false)
 for(const [key,r] of prev){
  if(next.get(key)?.same===r.same)continue
  for(const [a,b] of [[r.a,r.b],[r.b,r.a]]){
   const p=students.get(a),q=before.people.find(v=>v.id===b)
   if(!p||!q||p.prev===q.prev)continue
   const prop=r.same?'togetherRefs':'apartRefs'
   if(p[prop])p[prop]=p[prop].filter(term=>!identify([q],term).length||students.has(b)&&pending.some(t=>t.id===a&&t.same===r.same&&t.ref===term))
  }
 }
 for(const [key,r] of next){
  if(prev.get(key)?.same===r.same&&prev.get(key).fromClass)r.fromClass=true
  if(prev.get(key)?.same===r.same||r.fromClass)continue
  const p=students.get(r.a),q=students.get(r.b)
  if(!p||!q||p.prev===q.prev||!p.roomKey||!q.roomKey||!/^\d+번?$/.test(q.num))continue
  const prop=r.same?'togetherRefs':'apartRefs'
  p[prop]=[...new Set([...(p[prop]||[]),parseInt(q.prev)+'반 '+parseInt(q.num)+'번'])]
  r.fromClass=true
 }
}

export function headChanges(before,after,scope){
 if(!before.source||!after.source||!before.submissions||before.demo||after.demo||
   [before.source,after.source].some(src=>src.year!==scope.year||src.grade!==scope.grade))return []
 const jobs=[]
 const known=index(before.people)
 for(const p of after.people){
  if(!known.has(p.id)&&!p.roomKey){
   const key=roomKey({...scope,prev:String(parseInt(p.prev))})
   if(before.submissions[key]&&+scope.grade===parseInt(p.grade)){
    p.roomKey=key
    p.roomId=1000000+crypto.getRandomValues(new Uint32Array(1))[0]%60000000
   }
  }
 }
 sharedLinks(before,after)
 for(let i=1;i<=12;i++){
  const room={...scope,prev:String(i)},key=roomKey(room)
  if(!before.submissions[key]||!after.submissions?.[key])continue
  const delta=roomDelta(projectRoom(before,room),projectRoom(after,room))
  if(delta.changed)jobs.push({room,key,delta})
 }
 return jobs
}

export function tagRoom(state,room){
 return {...state,room,people:state.people.map(p=>({...p,roomId:p.id,roomKey:roomKey(room)}))}
}

// Reuse grade IDs so a name/number correction doesn't lose pinned positions.
export function reconcileGrade(base,items){
 const out=structuredClone(base)
 let serial=Math.max(0,...out.people.map(p=>p.id))
 let structural=false
 for(const item of items){
  const {room,state,revision}=item,key=roomKey(room)
  const prior=out.people.filter(p=>p.roomKey===key)
  if(out.people.some(p=>belongs(p,room)&&p.roomKey!==key))throw Error('이전 명단과 연결할 학생을 확인한 후 최신 저장본을 반영하세요.')
  const byId=new Map(prior.map(p=>[p.roomId,p])),ids=new Map(),oldIds=new Set(prior.map(p=>p.id))
  const additions=[]
  for(const p of state.people){
   const existing=byId.get(p.id),id=existing?.id||++serial
   ids.set(p.id,id)
   const values={...cleanPerson(p,room,p.id),roomId:p.id,roomKey:key,id,lead:!!existing?.lead&&(!p.fixed||p.fixed===out.head)}
   // A resubmitted classroom may predate the head's selection.
   if(values.lead)values.fixed=out.head
   if(existing){
    if(existing.fixed!==values.fixed)for(const locks of out.locks)delete locks[id]
    Object.assign(existing,values)
   }else additions.push(values)
  }
  const kept=new Set(ids.values())
  const removed=new Set([...oldIds].filter(id=>!kept.has(id)))
  if(removed.size||additions.length)structural=true
  out.people=out.people.filter(p=>!removed.has(p.id)).concat(additions)
  for(const id of removed){
   for(const locks of out.locks)delete locks[id]
   for(const seats of Object.values(out.seats||{}))delete seats[id]
   for(const plan of out.plans)delete plan[id]
  }
  out.k=Math.max(out.k,...additions.map(p=>p.fixed),...state.people.map(p=>p.fixed))
  out.rules=out.rules.filter(r=>!removed.has(r.a)&&!removed.has(r.b)&&!(oldIds.has(r.a)&&oldIds.has(r.b)))
  out.rules.push(...state.rules.map(r=>({a:ids.get(r.a),b:ids.get(r.b),same:r.same})))
  out.submissions[key]=revision
 }
 if(out.k!==base.k&&(base.plans.length||out.planSets?.[out.k]))throw Error('새 지정 반이 현재 학급 수를 넘습니다. 학급 수와 지정 반을 확인하세요.')
 if(structural)alignPlanSets(out)
 resolveApart(out)
 out.plans=out.plans.map((plan,i)=>{
  if(!structural&&!inspect(planContext(out,i),plan).conflicts.length)return plan
  const locked=planWithLocks(out,i)
  const next=allocate(locked,plan,16)
  recordRun(out,i)
  if(out.seats?.[i])for(const id in plan)if(plan[id]!==next[id])delete out.seats[i][id]
  return next
 })
 return out
}
