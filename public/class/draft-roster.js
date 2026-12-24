import {mergeMarks} from './criteria.js'
import {scoreOf} from './engine.js'
import {fifthRoom,mergeRules,parseList,links,splitApart,bareName} from './entry.js'
import {editPeers} from './peer-grid.js'
import {nameOnlyRows,quickRows} from './quick-entry.js'

// The original editor state is always retained for the teacher. Build a
// separate roster for the head, even before the teacher clicks Apply.
export function draftRoster({state,editor,fields}){
 const work=structuredClone(state),room=work.room,notes=new Set()
 const warn=()=>notes.add('입력 중인 조건 확인 필요')
 const clean=v=>String(v??'').trim()
 const old=new Map(work.people.map(p=>[p.id,p]))
 let serial=Math.max(0,...old.keys())
 const read=(id,values,tags=[],refs=[])=>{
  const name=clean(values.name)
  if(!name)return
  const fixed=clean(values.fixed).replace(/반$/,'')
  const destination=/^\d+$/.test(fixed)&&Number(fixed)<=state.k?Number(fixed):0
  const score=scoreOf(values.score)
  if((fixed&&!destination)||(clean(values.score)&&score===null))warn()
  return {...old.get(id),id,grade:room.grade,prev:room.prev,name,sex:values.sex||'',
   num:clean(values.num),score,past:fifthRoom(room)||clean(values.past),note:clean(values.note),
   fixed:destination,tags:[...tags],apartRefs:[...refs]}
 }
 const sync=(id,key,input,add=false,approved)=>{
  const p=work.people.find(v=>v.id===id)
  if(!p)return
  try{
   // The raw editor can contain a partial name. Only explicit room numbers
   // or names already confirmed in the editor may reach the grade roster.
   const known=approved||p[key+'Refs']||[]
   const {local,refs}=splitApart(input,room.prev,work.people,known)
   if(refs.some(ref=>bareName(ref)&&!known.includes(ref)))throw Error()
   work.rules=editPeers(work.people,work.rules,id,key,local,add)
   p[key+'Refs']=refs
  }catch{warn()}
 }
 if(editor?.kind==='grid'){
  const pending=[]
  work.people=[]
  let nextRow=0
  for(const [i,r] of editor.rows.entries()){
   const values=Object.fromEntries(Object.entries(r.fields).map(([key,pair])=>[key,pair[0]]))
   const p=read(r.uid,{...values,sex:r.sex},r.tags,r.refs)
   if(!p){
    if(old.has(r.uid)||r.sex||r.tags.length||Object.keys(r.marks||{}).length||Object.entries(values).some(([k,v])=>k!=='num'&&clean(v)))notes.add('이름 없는 줄 제외')
    continue
   }
   if(!p.tags.includes('multi'))delete p.numberFirst
   else if(r.numberFirst!==undefined)p.numberFirst=r.numberFirst
   if(r.marks)p.marks=mergeMarks({},r.marks)
   p.togetherRefs=r.withRefs||[]
   work.people.push(p)
   nextRow=i+1
   serial=Math.max(serial,p.id)
   for(const key of ['apart','together']){
    const mode=r.fields[key]?.[1]
    if(mode)pending.push([p.id,key,values[key],mode==='add'])
   }
  }
  const ids=new Set(work.people.map(p=>p.id))
  work.rules=editor.rules.filter(r=>ids.has(r.a)&&ids.has(r.b))
  if(work.rules.length!==editor.rules.length)warn()
  try{
   const entries=editor.namesOpen?nameOnlyRows(editor.names||''):quickRows(editor.batch||'','name',room,state.criteria)
   let last=Math.max(0,...editor.rows.map(r=>parseInt(r.fields.num[0])||0))
   for(const v of entries){
    const row=editor.rows[nextRow++]
    const num=v.num||row?.fields.num[0]||String(++last)
    const p=read(++serial,{...v,num},v.tags)
    if(!p){notes.add('이름 없는 줄 제외');continue}
    if(v.marks)p.marks=mergeMarks({},v.marks)
    work.people.push(p)
    for(const k of ['apart','together'])if(v[k])pending.push([p.id,k,v[k],true])
   }
  }catch{notes.add('붙여넣기 확인 필요')}
  for(const args of pending)sync(...args)
 }else if(editor?.kind==='record'){
  const v=Object.fromEntries(Object.entries(editor.values).map(([k,value])=>[k.replace(/^f-/,''),value]))
  const p=read(editor.id||++serial,v,editor.flags,old.get(editor.id)?.apartRefs)
  if(p){
   if(!p.tags.includes('multi'))delete p.numberFirst
   else if(editor.numberFirst!==undefined)p.numberFirst=editor.numberFirst
   const patch=Object.fromEntries(Object.entries(editor.values).filter(([key])=>key.startsWith('mark-')).map(([key,v])=>[key.slice(5),+v]))
   if(Object.keys(patch).length)p.marks=mergeMarks(p.marks,patch)
   if(editor.id)work.people=work.people.map(other=>other.id===p.id?p:other)
   else work.people.push(p)
   for(const k of ['apart','together'])sync(p.id,k,v[k]||'',false,k==='apart'?editor.refs:editor.withRefs)
  }else if(editor.id)notes.add('수정 중인 이름은 기존 이름 사용')
 }else if(editor?.kind==='ranking'){
  for(const p of work.people){
   const value=editor.editing[p.id]??editor.scores[p.id]
   p.score=scoreOf(value)
   if(clean(value)&&p.score===null)warn()
  }
  // An incomplete order or unresolved tie is never treated as a final rank.
  if(editor.order.length===work.people.length&&!editor.ties.length){
   for(const p of work.people)p.rank=editor.order.indexOf(p.id)+1
  }else notes.add('순위 미확정')
 }
 if(fields?.peerNames?.trim()){
  try{
   const anchor=['apartFrom','with'].includes(fields.kind)?parseList(work.people,fields.anchor):[]
   if(['apartFrom','with'].includes(fields.kind)&&anchor.length!==1)throw Error()
   const ids=parseList(work.people,fields.peerNames,anchor[0])
   work.rules=mergeRules(work.people,work.rules,links(ids,['with','together'].includes(fields.kind),anchor[0]))
  }catch{warn()}
 }
 const numbers=new Set()
 for(const p of work.people){
  const num=p.num.replace(/번$/,'').replace(/^0+(?=\d)/,'')
  if(!num||numbers.has(num))notes.add('번호 확인 필요')
  numbers.add(num)
 }
 return {state:work,notice:[...notes].join(' · ')}
}
