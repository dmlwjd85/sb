import {allocate,inspect} from './engine.js'

export const roomName=p=>[p.grade.trim().replace(/학년$/,''),p.prev.trim().replace(/반$/,'')].map((v,i)=>v?(/^[0-9]+$/.test(v)?Number(v):v)+(i?'반':'학년'):'').filter(Boolean).join(' ')
const validRoom=p=>p.grade.trim()&&p.prev.trim()
export function classFile(s,room){
 const people=s.people.filter(p=>validRoom(p)&&roomName(p)===room)
 if(!people.length)throw Error('학년과 반을 확인해 주세요.')
 const ids=new Set(people.map(p=>p.id))
 const rules=s.rules.filter(r=>ids.has(r.a)&&ids.has(r.b))
 return {k:s.k,balance:s.balance,demo:s.demo,people:people.map(p=>({...p,lead:false})),rules,plans:[],active:0,seats:{},locks:[],head:0,room:{grade:people[0].grade,prev:people[0].prev}}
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
 return {state:{...merged,plans:[],locks:[],seats:{},active:0,room:null},summary}
}

// Keep a valid plan as it stands. Resolve only the affected plans, respecting
// earlier drag locks. Commit all plans together after the teacher reviews them.
export function revise(state,change){
 const draft=structuredClone(state)
 const p=draft.people.find(v=>v.id===change.id)
 if(!p)throw Error('학생을 선택하세요.')
 if(change.kind==='fixed'){
  p.fixed=change.to;p.lead=false
  for(const pins of draft.locks)delete pins[p.id]
 }else if(change.kind==='tags'){
  p.tags=change.tags
 }else{
  const b=change.other
  if(!b||b===p.id||!draft.people.some(v=>v.id===b))throw Error('두 번째 학생을 선택하세요.')
  const same=change.kind==='same'
  const prior=draft.rules.find(r=>r.a===p.id&&r.b===b||r.a===b&&r.b===p.id)
  if(prior?.same===same)throw Error('이미 적용된 조건입니다.')
  if(prior)throw Error('이미 반대 조건이 있습니다. 배정 조건에서 기존 조건을 해제하세요.')
  draft.rules.push({a:p.id,b,same})
 }
 const changes=[]
 draft.plans=draft.plans.map((plan,i)=>{
  const locked={...draft,people:draft.people.map(v=>({...v,fixed:v.fixed||draft.locks[i][v.id]||0}))}
  const {conflicts,issues}=inspect(locked,plan)
  const adjustTags=change.kind==='tags'&&draft.people.length>=draft.k
  if(!conflicts.length&&(!adjustTags||issues.length))return plan
  const next=allocate(locked,plan,adjustTags?4:120)
  for(const v of draft.people)if(plan[v.id]!==next[v.id]){
   changes.push({i,id:v.id,name:v.name,from:plan[v.id],to:next[v.id]})
   if(draft.seats?.[i])delete draft.seats[i][v.id]
  }
  return next
 })
 return {draft,changes}
}

// Local confirmation for shared classroom devices. This is not a server login.
const key='classnote.run-pin.v1'
async function derive(pin,salt){
 const input=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits'])
 const hash=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new Uint8Array(salt),iterations:600000,hash:'SHA-256'},input,256)
 return Array.from(new Uint8Array(hash)).join('.')
}
export async function matchesPin(pin){
 const record=JSON.parse(localStorage.getItem(key))
 return record?record.hash===await derive(pin,record.salt):pin==='0000'
}
export async function setPin(pin){
 const salt=Array.from(crypto.getRandomValues(new Uint8Array(16)))
 localStorage.setItem(key,JSON.stringify({salt,hash:await derive(pin,salt)}))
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
