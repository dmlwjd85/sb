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
