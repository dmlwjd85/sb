// Resolve against the roster, never against row position or a partial name.
export const parts=text=>text.split(/[,，\n]/u).map(v=>v.trim()).filter(Boolean)
const compact=v=>String(v||'').normalize('NFC').trim().replace(/\s+/g,'')
const no=v=>compact(v).replace(/^0+(?=\d)/,'').replace(/번$/,'')
const room=v=>no(v).replace(/반$/,'')
export const shortName=p=>[p.prev?room(p.prev)+'반':'',p.num?no(p.num)+'번':'',p.name].filter(Boolean).join(' ')

export function identify(people,term){
 const key=compact(term)
 if(/^#\d+$/.test(key))return people.filter(p=>p.id===Number(key.slice(1)))
 const pair=key.match(/^(\d+)(?:반|-)(\d+)번?$/)
 if(pair)return people.filter(p=>room(p.prev)===room(pair[1])&&no(p.num)===no(pair[2]))
 const named=key.match(/^(\d+)반(.+)$/)
 if(named)return people.filter(p=>room(p.prev)===room(named[1])&&(compact(p.name)===named[2]||compact(shortName(p))===key))
 if(/^\d+번?$/.test(key))return people.filter(p=>no(p.num)===no(key))
 return people.filter(p=>compact(p.name)===key||compact(shortName(p))===key)
}
export function entryToken(people,p){
 if(identify(people,p.name).length===1&&!/[,，\n]/.test(p.name))return p.name
 if(p.prev&&p.num){
  const key=room(p.prev)+'반 '+no(p.num)+'번'
  if(identify(people,key).length===1)return key
 }
 return '#'+p.id
}
export function resolveList(people,text,except=0){
 const ids=new Set(),problems=[]
 for(const term of parts(text)){
  const found=identify(people,term)
  if(!found.length)problems.push({term,error:'명단에 없습니다',found})
  else if(found.length>1)problems.push({term,error:'여러 명입니다. 반과 번호로 선택하세요',found})
  else if(found[0].id===except)problems.push({term,error:'본인은 제외하세요',found:[]})
  else ids.add(found[0].id)
 }
 return {ids:[...ids],problems}
}
export function parseList(people,text,except=0){
 const {ids,problems}=resolveList(people,text,except)
 if(problems.length)throw Error(problems.map(v=>v.term+' · '+v.error).join(' / '))
 return ids
}

// Without a reference pupil every pair must be split. With one, its listed
// peers are independent. Only one link per new member is needed for a group.
export function links(ids,same,anchor=0){
 const list=[...new Set(ids)]
 if(anchor){
  if(!list.length||list.includes(anchor))throw Error('기준 학생을 제외하고 상대 학생을 입력하세요.')
  return list.map(b=>({a:anchor,b,same}))
 }
 if(list.length<2)throw Error('서로 다른 학생을 두 명 이상 입력하세요.')
 return list.flatMap((a,i)=>same&&i?[]:list.slice(i+1).map(b=>({a,b,same})))
}
export function mergeRules(people,current,added){
 const lookup=new Map(people.map(p=>[p.id,p]))
 const roots=new Map()
 function root(i){
  let r=i
  while(roots.has(r))r=roots.get(r)
  if(r!==i)roots.set(i,r)
  return r
 }
 const pairs=new Map()
 for(const r of [...current,...added]){
  const {a,b,same}=r
  if(a===b||!lookup.has(a)||!lookup.has(b))throw Error('서로 다른 두 학생을 선택하세요.')
  const key=[Math.min(a,b),Math.max(a,b)].join('/')
  if(pairs.has(key)){
   if(pairs.get(key).same!==same)throw Error(shortName(lookup.get(a))+' · '+shortName(lookup.get(b))+'의 함께·분리 조건이 겹칩니다.')
   continue
  }
  pairs.set(key,r)
  if(same&&root(a)!==root(b))roots.set(root(a),root(b))
 }
 for(const r of pairs.values()){
  if(!r.same&&root(r.a)===root(r.b))throw Error(shortName(lookup.get(r.a))+' · '+shortName(lookup.get(r.b))+'의 함께·분리 조건이 겹칩니다.')
 }
 return [...pairs.values()]
}

// The selected fifth-grade room already supplies the previous fifth-grade class.
export function fifthRoom({grade,prev}){
 if(!/^0?5(?:학년)?$/.test(String(grade??'').trim()))return ''
 return String(prev??'').trim().replace(/반$/,'').trim().replace(/^0+(?=\d)/,'')
}

// Resolve the links after all rows have IDs. This lets a spreadsheet refer
// to a student on a later row without committing a partial import.
export function importClassRows(existing,rules,rows,serial,k,autoNumbers=false){
 const numberKey=n=>String(n).trim().replace(/번$/,'').replace(/^0+(?=\d)/,'')
 const used=new Set([...existing,...rows].map(p=>numberKey(p.num)))
 let next=1
 const additions=rows.map(({apart,together,destination,...row})=>{
  if(autoNumbers&&!row.num){
   while(used.has(String(next)))next++
   row.num=String(next++)
  }
  const fixed=String(destination||'0').replace(/반$/,'')
  if(!/^\d+$/.test(fixed)||Number(fixed)>k)throw Error(row.name+' 학생의 지정 반을 1~'+k+'반 중에서 선택하세요.')
  if(row.tags.includes('high')&&row.tags.includes('mid'))throw Error(row.name+' 학생의 생활지도 지원(집중·일반)을 하나만 선택하세요.')
  return {...row,past:fifthRoom(row)||row.past||'',fixed:Number(fixed),id:++serial}
 })
 const all=[...existing,...additions],added=[]
 for(const [i,p] of additions.entries()){
  for(const key of ['apart','together']){
   const value=rows[i][key]
   if(!value)continue
   const list=all.filter(q=>room(q.prev)===room(p.prev)&&q.grade===p.grade)
   try{
    const {local,refs}=splitApart(value,p.prev,list)
    if(refs.length)p[key+'Refs']=refs
    for(const id of parseList(list,local,p.id))added.push({a:p.id,b:id,same:key==='together'})
   }catch(e){throw Error(shortName(p)+' · '+(key==='apart'?'분리':'함께')+' · '+e.message)}
  }
 }
 const result={people:all,rules:mergeRules(all,rules,added)}
 if(!autoNumbers)resolveApart(result)
 return result
}

// A teacher can name a different class without reading its roster. Keep these
// references on the submitting student until the head has both classrooms.
export const bareName=term=>/^\p{L}[\p{L}\p{M}\d .·'’\-]*$/u.test(term)
export const validRef=ref=>typeof ref==='string'&&(/^(?:[1-9]|1[0-2])반 .+$/.test(ref)||bareName(ref))
export function splitApart(text,prev,people=null,confirmed=[]){
 const local=[],refs=new Set()
 for(const term of parts(text)){
  // A number without a room always refers to the current classroom.
  if(prev&&people&&bareName(term)&&(confirmed.includes(term)||!identify(people,term).length)){
   refs.add(term)
   continue
  }
  const match=term.match(/^(\d{1,2})\s*(?:반\s*|-)\s*(.+)$/)
  if(!prev||!match||+match[1]===+room(prev)){local.push(term);continue}
  const key=match[2].trim(),number=key.match(/^(\d+)번?$/)
  if(+match[1]<1||+match[1]>12||!key||key.startsWith('#')||number&&!+number[1])throw Error('다른 반 학생은 2반 3번 또는 2반 김봄처럼 적어 주세요.')
  refs.add(Number(match[1])+'반 '+(number?Number(number[1])+'번':key))
 }
 return {local:local.join(', '),refs:[...refs]}
}

// Never ask while typing or from a background autosave. Call on commit only.
export function confirmOtherClass(refs,known=[],ask=globalThis.confirm,key='apart'){
 const names=[...new Set(refs.filter(term=>bareName(term)&&!known.includes(term)))]
 if(!names.length)return
 const action=key==='together'?'같은 반에 배정합니다.':'분리 조건을 적용합니다.'
 if(!ask(names.join(', ')+' — 우리 반 명단에 없습니다.\n다른 반 학생인가요?\n\n확인을 누르면 부장님이 같은 학년 명단을 수합할 때 '+action+' 이름을 고치려면 취소를 누르세요.')){
  throw Error('다른 반으로 등록하지 않았습니다. 이름을 확인해 주세요.')
 }
}

// Removing a linked condition in a saved file or practice session must
// also remove the originating name, or the next run will recreate the link.
export function removeRule(state,i){
 const [r]=state.rules.splice(i,1)
 if(!r?.fromClass)return
 for(const [a,b] of [[r.a,r.b],[r.b,r.a]]){
  const p=state.people.find(v=>v.id===a),q=state.people.find(v=>v.id===b)
  const prop=r.same?'togetherRefs':'apartRefs'
  if(p[prop])p[prop]=p[prop].filter(ref=>!identify([q],ref).length)
 }
}

const grade=p=>compact(p.grade).replace(/학년$/,'').replace(/^0+(?=\d)/,'')
function matchReferences(people){
 const pending=[],extra=[],grades=new Map()
 for(const p of people){
  const g=grade(p)
  if(!grades.has(g))grades.set(g,{rooms:new Map(),names:new Map()})
  const {rooms,names}=grades.get(g)
  for(const [map,key] of [[rooms,room(p.prev)],[names,compact(p.name)]]){
   if(!map.has(key))map.set(key,[])
   map.get(key).push(p)
  }
 }
 for(const p of people)for(const same of [false,true])for(const ref of p[same?'togetherRefs':'apartRefs']||[]){
  if(!validRef(ref))throw Error('다른 반 조건의 이름이나 반과 번호를 확인하세요.')
  const {rooms,names}=grades.get(grade(p))
  const key=ref.match(/^(\d+)반 (.+)$/)
  const list=key?identify(rooms.get(key[1])||[],key[2]):names.get(compact(ref))||[]
  const matches=list.filter(q=>q.id!==p.id&&room(q.prev)!==room(p.prev))
  if(matches.length===1)extra.push({a:p.id,b:matches[0].id,same,fromClass:true})
  else pending.push({id:p.id,ref,same,matches:matches.map(q=>q.id)})
 }
 return {pending,extra}
}

export function resolveApart(state,apply=true){
 const {pending,extra}=matchReferences(state.people)
 if(!apply)return pending
 const manual=state.rules.filter(r=>!r.fromClass)
 state.rules=extra.length?mergeRules(state.people,manual,extra):manual
 return pending
}

// Save a head's choice as a classroom and roll number, never a grade-local ID.
export function chooseReference(state,request,id){
 const {ref,same,matches}=request
 const p=state.people.find(v=>v.id===request.id),q=state.people.find(v=>v.id===id)
 const prop=same?'togetherRefs':'apartRefs'
 if(!p?.[prop]?.includes(ref)||!q||grade(p)!==grade(q)||room(p.prev)===room(q.prev)||
    matches.length&&!matches.includes(id))throw Error('수합한 명단을 다시 확인하세요.')
 const value=room(q.prev)+'반 '+no(q.num)+'번'
 if(!/^(?:[1-9]|1[0-2])반 [1-9]\d*번$/.test(value)||identify(state.people.filter(v=>grade(v)===grade(p)),value).length!==1)throw Error('선택한 학생의 출신 반과 번호를 확인하세요.')
 p[prop]=[...new Set(p[prop].map(term=>term===ref?value:term))]
 resolveApart(state)
}

// Only the grade session can see both rosters. Render the other end of an
// explicit request as a read-only notice, never as a second teacher rule.
// Classroom-local IDs can repeat, so index the combined view independently.
export function separationNotices(scope,items,same=false){
 const prop=same?'togetherRefs':'apartRefs'
 const people=[],byRoom=new Map()
 for(const {room,state} of items){
  if(room.year!==scope.year||room.grade!==scope.grade||byRoom.has(room.prev))throw Error('수합할 학년도와 학급을 확인하세요.')
  byRoom.set(room.prev,[])
  for(const p of state.people){
   if(grade(p)!==scope.grade||String(parseInt(p.prev))!==room.prev)throw Error('학생의 출신 반을 확인하세요.')
   people.push({id:people.length,local:p.id,grade:scope.grade,prev:room.prev,
    name:p.name,num:p.num,[prop]:p[prop]})
  }
 }
 const sent=new Set()
 for(const {a,b} of matchReferences(people).extra){
  const key=a+'/'+b
  if(sent.has(key))continue
  sent.add(key)
  const source=people[a],target=people[b]
  byRoom.get(target.prev).push({id:target.local,name:target.name,num:target.num,
   from:source.prev,peer:source.name,number:source.num})
 }
 for(const list of byRoom.values())list.sort((a,b)=>a.id-b.id||a.from-b.from||a.number.localeCompare(b.number,'ko',{numeric:true})||a.peer.localeCompare(b.peer))
 return byRoom
}

export function receivedPeers(notices,p){
 if(!p)return []
 return (notices||[]).filter(n=>n.id===p.id&&compact(n.name)===compact(p.name)&&no(n.num)===no(p.num))
  .map(n=>shortName({prev:n.from,num:n.number,name:n.peer}))
}
