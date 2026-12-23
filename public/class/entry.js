// Resolve against the roster, never against row position or a partial name.
export const parts=text=>text.split(/[,，\n]/u).map(v=>v.trim()).filter(Boolean)
const compact=v=>String(v||'').trim().replace(/\s+/g,'')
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
  if(row.tags.includes('high')&&row.tags.includes('mid'))throw Error(row.name+' 학생의 생활지도 상·중을 하나만 선택하세요.')
  return {...row,past:fifthRoom(row)||row.past||'',fixed:Number(fixed),id:++serial}
 })
 const all=[...existing,...additions],added=[]
 for(const [i,p] of additions.entries()){
  for(const key of ['apart','together']){
   const value=rows[i][key]
   if(!value)continue
   const list=all.filter(q=>room(q.prev)===room(p.prev)&&q.grade===p.grade)
   try{
    const {local,refs}=splitApart(value,key==='apart'?p.prev:null)
    if(refs.length)p.apartRefs=refs
    for(const id of parseList(list,local,p.id))added.push({a:p.id,b:id,same:key==='together'})
   }catch(e){throw Error(shortName(p)+' · '+(key==='apart'?'분리':'함께')+' · '+e.message)}
  }
 }
 return {people:all,rules:mergeRules(all,rules,added)}
}

// A teacher can name a different class without reading its roster. Keep these
// references on the submitting student until the head has both classrooms.
export function splitApart(text,prev){
 const local=[],refs=new Set()
 for(const term of parts(text)){
  const match=term.match(/^(\d{1,2})\s*(?:반\s*|-)\s*(.+)$/)
  if(!prev||!match||+match[1]===+room(prev)){local.push(term);continue}
  const key=match[2].trim(),number=key.match(/^(\d+)번?$/)
  if(+match[1]<1||+match[1]>12||!key||key.startsWith('#')||number&&!+number[1])throw Error('다른 반 학생은 2반 3번 또는 2반 김봄처럼 적어 주세요.')
  refs.add(Number(match[1])+'반 '+(number?Number(number[1])+'번':key))
 }
 return {local:local.join(', '),refs:[...refs]}
}

export function resolveApart(state,apply=true){
 const pending=[],extra=[]
 const rooms=new Map()
 for(const p of state.people){
  const key=room(p.prev)
  if(!rooms.has(key))rooms.set(key,[])
  rooms.get(key).push(p)
 }
 for(const p of state.people)for(const same of [false,true])for(const ref of p[same?'togetherRefs':'apartRefs']||[]){
  const key=ref.match(/^(\d+)반 (.+)$/)
  if(!key)throw Error('다른 반 분리 조건의 학급과 번호를 확인하세요.')
  const matches=identify(rooms.get(key[1])||[],key[2])
  if(matches.length===1)extra.push({a:p.id,b:matches[0].id,same,fromClass:true})
  else pending.push({id:p.id,ref})
 }
 if(!apply)return pending
 const manual=state.rules.filter(r=>!r.fromClass)
 state.rules=extra.length?mergeRules(state.people,manual,extra):manual
 return pending
}
