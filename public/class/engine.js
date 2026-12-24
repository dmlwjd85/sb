import {planContext} from './plan-settings.js'
import {axes,dimensions,measurements,markedForHead} from './criteria.js'
import {distributedTraits,inputTraits,tags} from './traits.js'
export {tags}
const basics={name:'이름',sex:'성별',grade:'학년',prev:'기존 반',num:'번호',score:'점수',rank:'학급 순위(석차)',past:'5학년 때 반',note:'메모'}
export const fields={...basics,...tags,life:'생활지도 등급',sport:'운동부',labels:'특성 묶음',apart:'떨어뜨릴 학생',together:'같이 둘 학생',fixed:'지정 반'}
export const clean=v=>String(v??'').trim()
const norm=s=>clean(s).toLowerCase().replace(/[\s_·.\-:\[\]()/\\*]/g,'')
const aliases={
 apart:'분리 분리학생 분리대상 떨어뜨릴학생 다른반 분리배정',
 together:'함께 함께학생 함께할학생 같이둘학생 같은반 함께배정',
 fixed:'지정반 지정학급',
 multi:'다문화 다문화학생 다문화가정 다문화여부',
 special:'특수 특수학생 특수교육 특수교육대상자 특수반 특수교육대상 특수학급 통합학급',
 high:'생활지도필요상 생활지도지원집중 생활지원집중 생활집중 생활상 생활지도상 생활지도어려움 생활지도상더어려움',
 mid:'생활지도필요중 생활지도지원일반 생활지원일반 생활일반 생활중 생활지도중',
 life:'생활지도필요 생활지도 생활 생활지도등급 생활등급 생활지도수준',
 support:'학습부진 학습지원 기초학력 기초학력부진 학력부진 부진 학습지원대상',
 model:'모범행동 모범 모범학생 모범상 모범생',
 soccer:'축구 축구부 축구선수',
 volley:'배구 배구부 배구선수',
 out:'전출 전출예정 전출여부 전출예정여부 전출예정자 전학예정',
 sport:'운동부 종목 운동 운동종목 체육부',
 past:'5학년 5학년때반 5학년반 5학년학급 5학년당시반',
 labels:'특성 특성묶음 분류 특성태그 태그 학생특성',
 name:'이름 성명 학생명 학생이름 학생성명 아동명 아동성명 원아명 원아성명 한글성명 한글이름 성명한글 이름한글 이름필수 name student studentname fullname',
 sex:'성별 성 남여 남녀 성구분 남녀구분 성별남여 성별남녀 남여구분 gender sex mf',
 grade:'학년 현학년 원학년 현재학년 기존학년 전학년 이전학년 grade year',
 prev:'반 학급 소속반 학급명 학반 반명 기존반 이전반 원반 전반 구반 작년반 출신반 전년도반 현재반 원적반 현반 기존학급 현재학급 현재학년반 현학급 종전반 종전학급 재적반 학년반 반번호 class oldclass classroom homeroom',
 num:'번호 순번 출석번호 출석부번호 개인번호 학생번호 현번호 현재번호 출번호 기존번호 반번호표 학번 연번 번 no number studentid id roll',
 score:'점수 성적 평균 평균점수 성적평균 학업성취도 학업성적 종합점수 총점 합계 평가점수 score average points mark',
 rank:'학급석차 반석차 학급순위 반순위 학급등수 반등수 학년석차 전체석차 전교석차 학년순위 학년등수 석차 등수 순위 rank ranking classrank',
 note:'특이사항 비고 메모 특기사항 참고사항 전달사항 기타 note notes memo'
}
const lookup=new Map(Object.entries(aliases).flatMap(([key,v])=>v.split(' ').map(n=>[n,key])))
export function keyOf(v){return lookup.get(norm(v))||lookup.get(norm(clean(v).replace(/[(（\[].*$/,'')))}
export function sexOf(v){
 const s=norm(v)
 if(/^(남|남자|남성|남아|남학생|남자아이|m|male|boy|男)$/.test(s))return '남'
 if(/^(여|여자|여성|여아|여학생|여자아이|f|female|girl|女)$/.test(s))return '여'
 return ''
}
export function scoreOf(v){
 const s=clean(v).replace(/,/g,'').replace(/점$/,'')
 return s && Number.isFinite(Number(s))?Number(s):null
}
export function rankOf(v){
 const text=clean(v).replace(/^제\s*/,'').replace(/\s*(위|등수?)$/,'')
 // Accept thousands separators, but never turn "1,2" into twelfth place.
 const match=text.match(/^(\d+|\d{1,3}(?:,\d{3})+)(?:\.0+)?(?:\s*\/\s*\d+)?$/)
 if(!match)return null
 const rank=Number(match[1].replace(/,/g,''))
 return rank>=1&&rank<=3000?rank:null
}
// A rubric is optional. Resolve school-specific headers only for this grade.
export function axisHeading(item){
 return item.name+(item.key[0]==='r'?' 등급':keyOf(item.name)?' (추가)':'')
}
export function columnLookup(rubric){
 const names=new Map()
 const key=v=>clean(v).normalize('NFC').replace(/\s/g,'').toLowerCase()
 for(const item of axes(rubric)){
  if(!keyOf(item.name))names.set(key(item.name),item.key)
  names.set(key(axisHeading(item)),item.key)
 }
 return text=>names.get(key(text))||keyOf(text)
}
export function markValue(key,value){
 const text=clean(value).toLowerCase()
 if(!text)return 0
 if(key[0]==='r')return /^[1-5](?:\s*등급)?$/.test(text)?parseInt(text):null
 if(/^(1|o|○|◯|ㅇ|✓|✔|☑|y|yes|true|해당|예|네|체크|유)$/.test(text))return 1
 return /^(0|x|×|✗|✕|☐|n|no|false|해당없음|미해당|아니오|아니요|무|없음|-)$/.test(text)?0:null
}
export function infer(rows, header=null, start=0, end=Infinity,rubric){
 const lookupColumn=columnLookup(rubric)
 let best=-1, at=0
 if(header===null){
  rows.slice(0,100).forEach((r,i)=>{
   const keys=new Set(r.slice(start,end).map(lookupColumn).filter(Boolean))
   const points=(keys.has('name')?7:0)+keys.size
   if(points>best && points>=2){best=points;at=i+1}
  })
 }else at=header
 const map={}, labels=at ? (rows[at-1]||[]) : []
 labels.slice(start,end).forEach((label,i)=>{
   const k=lookupColumn(label)
   if(k && map[k]===undefined)map[k]=i+start
 })
 const sample=rows.slice(at,at+70)
 const width=Math.min(end,Math.max(labels.length,...sample.map(r=>r.length),0))
 for(const key of ['sex','name']){
  if(map[key]!==undefined) continue
  let high=0
  for(let col=start;col<width;col++){
   if(Object.values(map).includes(col))continue
   const vs=sample.map(r=>clean(r[col])).filter(Boolean)
   if(!vs.length)continue
   const valid=vs.filter(s=>key==='sex'?sexOf(s):(/^[가-힣]{2,5}$/.test(s)||/^[a-zA-Z][a-zA-Z .'-]{1,32}$/.test(s))&&!sexOf(s)&&!keyOf(s))
   const val=valid.length/vs.length
   const confidence=val*(key==='sex'?1:new Set(valid).size/vs.length)
   if(val>=.55 && confidence>high){high=confidence;map[key]=col}
  }
 }
 return {header:at,first:at+1,map}
}
export function tables(rows,rubric){
 const top=infer(rows,null,0,Infinity,rubric)
 const heads=(rows[top.header-1]||[]).flatMap((v,i)=>keyOf(v)==='name'?[i]:[])
 if(heads.length<2)return [top]
 const left=heads.map((x,i)=>i===0?0:Math.max(heads[i-1]+1,x-heads[0]))
 return left.map((n,i)=>infer(rows,top.header,n,left[i+1],rubric))
}
// Group Korean pupils by given name for balancing only. Roster lookups,
// teacher-entered references and identity checks still use the full name.
export function normName(p){
 const name=norm(clean(p.name).normalize('NFC'))
 if(!/^[가-힣]{2,}$/.test(name))return name
 const compound=/^(남궁|황보|제갈|사공|서문|독고|동방|어금|망절|황목|선우)/.test(name)
 const spaced=/^[가-힣]{2}\s+[가-힣]$/.test(clean(p.name).normalize('NFC'))
 return name.slice(compound&&(name.length>=4||spaced)?2:1)
}
export function duplicateNames(people){
 const seen=new Set(),duplicates=new Set()
 for(const p of people){
  const key=normName(p)
  if(seen.has(key))duplicates.add(key)
  seen.add(key)
 }
 return duplicates
}
export function flags(read){
 const has=k=>!['','0','×','✗','해당무','x','×','✕','아님','해당없음','무','없음','없','아니오','아니요','n','false','no','미해당'].includes(norm(read(k)))
 const selected=new Set(Object.keys(tags).filter(has))
 const life=norm(read('life'))
 if(life.startsWith('상')||life==='어려움')selected.add('high')
 else if(life.startsWith('중'))selected.add('mid')
 for(const label of (read('sport')+' '+read('labels')).replace(/생활\s*(?:지도\s*)?(?:필요|지원)?\s*(?:집중|일반|상|중|어려움)/g,v=>v.replace(/\s/g,'')).replace(/전출\s+예정/g,'전출예정').split(/[,，·\s;|/]+/)){
  const key=keyOf(label)
  if(Object.hasOwn(tags,key))selected.add(key)
 }
 return [...selected]
}
export function headCount(p,settings){return !(settings.ignoreOut&&p.tags?.includes('out'))}
export function parseRows(sheet,rubric){
 const rows=[],warnings={noName:0,sex:0,score:0,skip:0,rank:0}
 const {map,first,last,data}=sheet
 const extra=axes(rubric).filter(item=>map[item.key]!==undefined)
 for(let i=first-1;i<last;i++){
  const r=data[i]||[]
  const read=k=>clean(r[map[k]])
  const name=read('name')
  if(!name){if(Object.values(map).some(j=>clean(r[j]))) warnings.noName++;continue}
  if(keyOf(name)==='name'||/^(소계|합계|총계|계|총인원|전체|총[ :]*\d+명)$/.test(name.replace(/\s/g,''))||/^(※|※주의)/.test(name)){warnings.skip++;continue}
  const sex=sexOf(read('sex')),score=scoreOf(read('score')),rank=rankOf(read('rank'))
  if(!sex&&read('sex'))warnings.sex++
  if(score===null&&read('score'))warnings.score++
  if(rank===null&&read('rank'))warnings.rank++
  const marks={}
  for(const {key,name:label} of extra){
   const n=markValue(key,read(key))
   if(n===null)warnings.mark??=(i+1)+'행 · '+label+' 항목은 '+(key[0]==='r'?'1~5등급':'O 또는 X')+'으로 입력하세요.'
   if(n)marks[key]=n
  }
  rows.push({name,sex,...(Object.keys(marks).length?{marks}:{}),tags:flags(read),apart:read('apart'),together:read('together'),destination:read('fixed'),past:read('past'),grade:read('grade'),prev:read('prev')||sheet.fallback||'',num:read('num'),score,...(rank===null?{}:{rank}),note:read('note'),fixed:0})
 }
 return {rows,warnings}
}
export function stats(list){
 const m=list.filter(p=>p.sex==='남').length,f=list.filter(p=>p.sex==='여').length
 const scored=list.filter(p=>p.score!==null)
 return {n:list.length,m,f,u:list.length-m-f,avg:scored.length?scored.reduce((a,p)=>a+p.score,0)/scored.length:null}
}
function allRules({people,k,rules,balance,criteria,planRules=[]}){
 const enabled=distributedTraits(criteria,balance)
 const list=[...rules,...planRules]
 const names=new Map(),soccer=[],volley=[]
 for(const p of people){
  if(balance.names){
   const key=normName(p)
   if(!names.has(key))names.set(key,[])
   const matches=names.get(key)
   if(matches.length>=k)throw Error(p.name+' 동명이인 수가 학급 수보다 많습니다. 학급 수 또는 동명이인 분리 조건을 확인하세요.')
   for(const a of matches)list.push({a,b:p.id,same:false,reason:'동명이인'})
   matches.push(p.id)
  }
  if(enabled.includes('soccer')&&p.tags?.includes('soccer'))soccer.push(p.id)
  if(enabled.includes('volley')&&p.tags?.includes('volley'))volley.push(p.id)
 }
 if(balance.ignoreOut){
  const departing=people.filter(p=>!headCount(p,balance))
  if(departing.length>k)throw Error('전출 예정 학생이 반 수보다 많습니다. 전출 예정 학생은 반마다 한 명만 지정할 수 있습니다.')
  departing.forEach((p,i)=>departing.slice(i+1).forEach(q=>list.push({a:p.id,b:q.id,same:false,reason:'전출 예정 마지막 번호'})))
 }
 if(balance.sport==='split'){
  for(const a of soccer)for(const b of volley)list.push({a,b,same:false,reason:'축구·배구'})
 }
 if(balance.sport==='team'){
  for(const group of [soccer,volley]){
   if(group.length>k)throw Error('같은 종목 학생 수가 학급 수보다 많습니다. 운동부 조건을 바꿔 주세요.')
   group.forEach((a,i)=>group.slice(i+1).forEach(b=>list.push({a,b,same:false,reason:'같은 종목'})))
  }
 }
 return list
}
// A teacher's checkbox follows the head's chosen destination. Do not store
// that destination on the student's original record when deriving a plan.
export const requiresHead=(state,p)=>!!p.lead||markedForHead(state.criteria,p)
export const fixedRoom=(state,p)=>p.fixed||(requiresHead(state,p)?state.head:0)||0
// Called on a working copy only. A newly required classroom supersedes
// an older manual move, just like changing the numeric destination.
export function planWithLocks(draft,i){
 draft=planContext(draft,i)
 const locks=draft.locks[i]
 const people=draft.people.map(p=>{
  const fixed=fixedRoom(draft,p)
  if(fixed&&locks[p.id]&&locks[p.id]!==fixed)delete locks[p.id]
  return {...p,fixed:fixed||locks[p.id]||0}
 })
 return {...draft,people}
}
function headError(state,p){
 if(!requiresHead(state,p))return ''
 if(!state.head||state.head>state.k)return '부장님 반 필수 학생이 있습니다. 배정 조건에서 부장님 반을 먼저 선택하세요.'
 if(p.fixed&&p.fixed!==state.head)return p.name+' 학생의 지정 반('+p.fixed+'반)과 부장님 반('+state.head+'반)이 다릅니다. 지정 반이나 필수 조건을 확인하세요.'
 return ''
}
export function inspect(state,plan){
 const {people,k,balance}=state
 const rules=allRules(state)
 const issues=[],bad=new Set(),groups=Array.from({length:k},()=>[])
 const byId=new Map(people.map(p=>[p.id,p]))
 for(const p of people){
  const c=plan[p.id]
  if(!groups[c-1])throw Error('배정되지 않은 학생이 있습니다.')
  groups[c-1].push(p)
  const error=headError(state,p),fixed=fixedRoom(state,p)
  if(error||fixed&&fixed!==c){
   issues.push(error||p.name+' 학생의 지정 반은 '+fixed+'반입니다.')
   bad.add(p.id)
  }
 }
 for(const {a,b,same,reason} of rules){
  if((plan[a]===plan[b])!==same){
   bad.add(a);bad.add(b)
   issues.push((reason?'['+reason+'] ':'')+byId.get(a).name+' · '+byId.get(b).name+' 학생을 '+(same?'같은 반에 배정해 주세요.':'서로 다른 반에 배정해 주세요.'))
  }
 }
 const summary=groups.map(g=>{
  const active=g.filter(p=>headCount(p,balance))
  return {...stats(active),total:g.length,out:g.filter(p=>p.tags?.includes('out')).length}
 })
 // Manual edits may exceed capacity, but never override a placement rule.
 const conflicts=issues.slice()
 if(balance.cap)summary.forEach((t,i)=>{
  if(t.n>balance.cap)issues.push((i+1)+'반은 정원 '+balance.cap+'명을 '+(t.n-balance.cap)+'명 초과했습니다.')
 })
 const gap=arr=>arr.length?Math.max(...arr)-Math.min(...arr):0
 const size=gap(summary.map(s=>s.n))
 if(size>1)issues.push('가장 큰 반과 작은 반의 인원 차이가 '+size+'명입니다.')
 return {issues,conflicts,bad,groups,summary,size,gender:Math.max(gap(summary.map(s=>s.m)),gap(summary.map(s=>s.f))),score:gap(summary.map(s=>s.avg).filter(x=>x!==null))}
}
// Keep "01" and "1반" in the same group, as in the importer's roomName.
const rankRoom=p=>[clean(p.grade).replace(/학년$/,''),clean(p.prev).replace(/반$/,'')]
 .map(part=>part.replace(/^0+(?=\d+$)/,'')).join('-')
// Compare confirmed ranks across different class sizes without changing the
// teacher's original scores. Unranked students retain their numeric scores.
export function performance(people){
 const rooms=new Map()
 for(const p of people)if(p.rank){
  const group=rankRoom(p)
  rooms.set(group,Math.max(rooms.get(group)||0,p.rank))
 }
 return people.map(p=>{
  if(!p.rank)return p
  const n=rooms.get(rankRoom(p))
  return {...p,score:n>1?100*(n-p.rank)/(n-1):50}
 })
}
// Collapse together groups, then color the separation graph with capacity limits.
export function allocate(state,prior=null,movePenalty=120){
 const {k,balance}=state,people=performance(state.people).map(p=>{
  const error=headError(state,p)
  if(error)throw Error(error)
  const fixed=fixedRoom(state,p)
  return fixed===p.fixed?p:{...p,fixed}
 })
 const rules=allRules(state)
 const active=people.filter(p=>headCount(p,balance))
 if(balance.cap&&active.length>k*balance.cap)throw Error('배정 기준 인원 '+active.length+'명이 전체 정원 '+k*balance.cap+'명을 넘습니다. 학급 수 또는 반별 정원을 조정하세요.')
 if(active.length<k)throw Error('학생 수보다 학급 수가 많습니다. 학급 수를 줄여 주세요.')
 const parents=new Map(people.map(p=>[p.id,p.id]))
 function find(x){while(x!==parents.get(x)){parents.set(x,parents.get(parents.get(x)));x=parents.get(x)}return x}
 for(const r of rules)if(r.same)parents.set(find(r.a),find(r.b))
 const map=new Map()
 const columns=dimensions(state.criteria,active,balance)
 const enabled=distributedTraits(state.criteria,balance)
 const factor=1/Math.max(1,Math.sqrt(columns.length/3))
 const weights={t:7,p:columns.length?8:1,h:columns.length?4:1,d:5*factor,v:3*factor,a:2*factor}
 const global=stats(active),mean=active.length/k
 const scores=active.filter(p=>p.score!==null)
 const sd=Math.sqrt(scores.reduce((s,p)=>s+(p.score-global.avg)**2,0)/(scores.length||1))||1
 const bucket=()=>({n:0,m:0,f:0,z:0,sc:0,orig:new Map()})
 for(const p of people){
  const key=find(p.id)
  if(!map.has(key))map.set(key,{...bucket(),ids:[],avoid:new Set(),fixed:0,place:-1})
  const g=map.get(key)
  g.ids.push(p.id)
  if(p.fixed){
   if(p.fixed>k||g.fixed&&g.fixed!==p.fixed)throw Error('지정 반과 같은 반 조건이 맞지 않습니다. '+p.name+' 학생의 조건을 확인하세요.')
   g.fixed=p.fixed
  }
  if(!headCount(p,balance))continue
  g.n++;g.m+=Number(p.sex==='남');g.f+=Number(p.sex==='여')
  if(p.score!==null){g.z+=(p.score-global.avg)/sd;g.sc++}
  function inc(key,amount=1){g.orig.set(key,(g.orig.get(key)||0)+amount)}
  measurements(columns,p,inc)
  if(balance.prev&&p.prev)inc('p'+norm(p.prev).replace(/반$/,''))
  if(balance.past&&p.past&&(!balance.prev||p.past!==p.prev))inc('h'+norm(p.past).replace(/반$/,''))
  for(const tag of p.tags||[])if(enabled.includes(tag))inc('t'+tag)
 }
 for(const {a,b,same,reason} of rules)if(!same){
  const x=map.get(find(a)),y=map.get(find(b))
  if(x===y)throw Error((reason?'['+reason+'] ':'')+'같은 반과 분리 조건이 겹칩니다. '+people.find(p=>p.id===a).name+' 학생의 조건을 확인하세요.')
  x.avoid.add(y);y.avoid.add(x)
 }
 const nodes=[...map.values()]
 for(const g of nodes){
  if(g.n>Math.ceil(mean))throw Error('같은 반으로 묶인 인원이 반별 인원을 초과합니다.')
  if(g.fixed&&[...g.avoid].some(x=>x.fixed===g.fixed))throw Error('서로 분리할 학생들이 '+g.fixed+'반으로 지정되어 있습니다.')
 }
 const disruption=(g,c)=>prior?g.ids.reduce((sum,id)=>sum+Number(prior[id]!==c+1),0)*movePenalty:0
 for(let c=1;c<=k;c++){
  const locked=nodes.filter(g=>g.fixed===c).reduce((n,g)=>n+g.n,0)
  if(locked>Math.ceil(mean))throw Error(c+'반에 고정된 학생이 너무 많습니다. 지정 반이나 이동 고정을 해제하세요.')
 }
 const cost=(b,g)=>{
  let v=(2*b.n+g.n)*g.n*8
  if(balance.sex)v+=(columns.length?32:12)*((2*b.m+g.m)*g.m+(2*b.f+g.f)*g.f)
  if(balance.score)v+=.68*g.z*(2*b.z+g.z)+.3*g.sc*(2*b.sc+g.sc)
  for(const [o,n] of g.orig)v+=(weights[o[0]]||1)*n*(2*(b.orig.get(o)||0)+n)
  return v
 }
 function put(b,g,s){
  for(const key of ['n','m','f','z','sc'])b[key]+=g[key]*s
  for(const [o,n] of g.orig)b.orig.set(o,(b.orig.get(o)||0)+s*n)
 }
 // For edits, start with the exact prior groups. Resolve a one-student
 // surplus locally before trying a new global allocation.
 function repair(){
  if(!prior||people.some(p=>!p.fixed&&!prior[p.id]))return null
  const existing=Object.fromEntries(people.map(p=>[p.id,p.fixed||prior[p.id]]))
  const {groups,summary,issues,conflicts}=inspect(state,existing)
  if(conflicts.length)return null
  if(!issues.length)return existing
  const max=Math.max(...summary.map(v=>v.n)),min=Math.min(...summary.map(v=>v.n))
  let best=null,cost=Infinity
  for(const [i,group] of groups.entries()){
   if(summary[i].n!==max)continue
   for(const p of group){
    if(p.fixed||!headCount(p,balance))continue
    for(let c=0;c<k;c++){
     if(summary[c].n!==min)continue
     const next={...existing,[p.id]:c+1}
     const result=inspect(state,next)
     if(result.issues.length)continue
     const penalty=(balance.sex?result.gender*100:0)+(balance.score?result.score:0)
     if(penalty<cost){best=next;cost=penalty}
    }
   }
  }
  return best
 }
 // For equally balanced plans only, prefer separating the highest and
 // lowest confirmed ranks in each classroom. Never add a hard constraint.
 const ends=new Map()
 if(balance.score)for(const p of active)if(p.rank&&(p.score===0||p.score===100)){
  const group=rankRoom(p)
  if(!ends.has(group))ends.set(group,[])
  ends.get(group).push(map.get(find(p.id)))
 }
 const pairs=[...ends.values()].filter(group=>group.length===2)
 const repaired=repair()
 let best=null,bestCost=Infinity,bestPairs=Infinity
 const limit=Date.now()+1800
 for(let trial=0;trial<16&&Date.now()<limit;trial++){
  const classes=Array.from({length:k},bucket)
  for(const g of nodes){g.rand=Math.random();g.place=-1}
  nodes.sort((a,b)=>Number(!!b.fixed)-Number(!!a.fixed)||b.avoid.size-a.avoid.size||b.n-a.n||(balance.score?Math.floor(Math.abs(b.z))-Math.floor(Math.abs(a.z)):0)||a.rand-b.rand)
  const low=Math.floor(mean),high=Math.ceil(mean)
  const choices=[],deficit=[k*low]
  let i=0,steps=0,remaining=active.length
  if(trial===0&&repaired){
   for(const g of nodes){g.place=repaired[g.ids[0]]-1;put(classes[g.place],g,1)}
   i=nodes.length
  }
  while(i>=0&&i<nodes.length&&++steps<Math.max(8000,nodes.length*8)){
   if(steps%50===0&&Date.now()>limit)break
   const g=nodes[i]
   if(!choices[i]){
    const blocked=new Set(Array.from(g.avoid,t=>t.place))
    choices[i]=classes.flatMap((b,j)=>{
     if(g.fixed&&g.fixed!==j+1||blocked.has(j)||b.n+g.n>high)return []
     const need=deficit[i]-Math.min(g.n,Math.max(0,low-b.n))
     if(need>remaining-g.n)return []
     return [{j,need,v:cost(b,g)+(prior&&trial<4?1000:1)*disruption(g,j)+Math.random()*(trial%3+0.1)}]
    }).sort((a,b)=>b.v-a.v)
   }
   const next=choices[i].pop()
   if(!next){
    choices[i]=null
    if(--i<0)break
    const prev=nodes[i];put(classes[prev.place],prev,-1);prev.place=-1;remaining+=prev.n
   }else{
    g.place=next.j;put(classes[g.place],g,1);remaining-=g.n;deficit[++i]=next.need
   }
  }
  if(i!==nodes.length)continue
  // Pairwise swaps keep class sizes and all hard rules intact.
  for(let t=0;t<Math.min(12000,nodes.length*45);t++){
   const a=nodes[Math.floor(Math.random()*nodes.length)],b=nodes[Math.floor(Math.random()*nodes.length)]
   if(a===b||a.place===b.place||a.n!==b.n||a.fixed||b.fixed)continue
   if([...a.avoid].some(x=>x!==b&&x.place===b.place)||[...b.avoid].some(x=>x!==a&&x.place===a.place))continue
   const x=classes[a.place],y=classes[b.place]
   put(x,a,-1);put(y,b,-1)
   if(cost(x,b)+cost(y,a)+disruption(b,a.place)+disruption(a,b.place)<cost(x,a)+cost(y,b)+disruption(a,a.place)+disruption(b,b.place)-.00001){
    put(x,b,1);put(y,a,1);[a.place,b.place]=[b.place,a.place]
   }else{put(x,a,1);put(y,b,1)}
  }
  const value=classes.reduce((v,b)=>v+cost(bucket(),b),0)+nodes.reduce((v,g)=>v+disruption(g,g.place),0)
  const paired=pairs.reduce((n,[a,b])=>n+Number(a.place===b.place),0)
  if(value<bestCost||value===bestCost&&paired<bestPairs){
   const p={}
   for(const g of nodes)for(const id of g.ids)p[id]=g.place+1
   if(!inspect(state,p).issues.length){
    best=p;bestCost=value;bestPairs=paired
    if(trial===0&&repaired&&movePenalty>=12)break
   }
  }
 }
 if(!best)throw Error('인원 차이 1명 이내로 모든 조건을 만족하는 안을 찾지 못했습니다. 지정 반과 함께·분리 조건을 확인해 주세요.')
 return best
}

// Try a local exchange first. Fall back to recoloring for linked students and chains.
export function rebalance(state,prior,pins,id,to){
 const {balance}=state
 const from=prior[id], source=state.people.find(p=>p.id===id)
 if(!source||!Number.isInteger(to)||to<1||to>state.k)throw Error('이동할 반을 확인하세요.')
 if(fixedRoom(state,source))throw Error('지정된 학생입니다. 배정 조건에서 지정을 해제하세요.')
 const people=state.people.map(p=>({...p,fixed:fixedRoom(state,p)||(p.id===id?to:pins[p.id])||0}))
 const locked={...state,people}
 const candidate={...prior,[id]:to}
 if(!inspect(locked,candidate).issues.length)return candidate
 let best,bestCost=Infinity
 const extra=dimensions(state.criteria,state.people.filter(p=>headCount(p,balance)),balance)
 const enabled=distributedTraits(state.criteria,balance)
 const categories=p=>new Set([...extra.filter(x=>p.marks?.[x.key]).map(x=>x.key+'-'+p.marks[x.key]),
   ...p.tags.filter(key=>enabled.includes(key)),
   ...(balance.prev&&p.prev?['prev'+p.prev]:[]),...(balance.past&&p.past?['past'+p.past]:[])])
 const keys=categories(source)
 for(const q of people){
  if(prior[q.id]!==to||q.fixed||headCount(q,balance)!==headCount(source,balance))continue
  const swapped={...candidate,[q.id]:from}
  const check=inspect(locked,swapped)
  if(check.issues.length)continue
  const cmp=categories(q)
  const unmatched=[...new Set([...keys,...cmp])].filter(t=>cmp.has(t)!==keys.has(t))
  const cost=(balance.sex?(check.gender*50+(source.sex!==q.sex?10:0)):0)+unmatched.length*3+(balance.score?check.score:0)
  if(cost<bestCost){bestCost=cost;best=swapped}
 }
 return best||allocate(locked,prior)
}

// Counting a departure for balancing is independent of numbering. Give every
// pupil a consecutive number, with departures last even after a manual move.
export const departing=p=>!!p.tags?.includes('out')
export const departuresLast=(a,b)=>Number(departing(a))-Number(departing(b))
export function numbered(group,_balance,compare){
 const ordered=[...group].sort((a,b)=>departuresLast(a,b)||compare(a,b))
 return ordered.map((p,i)=>({p,no:i+1}))
}

export const originalOrder=(a,b)=>a.prev.localeCompare(b.prev,'ko',{numeric:true})||a.num.localeCompare(b.num,'ko',{numeric:true})||a.name.localeCompare(b.name,'ko')

// Numbering is a grade-level display and export preference. Only the letters
// in the name suggest a default. A trait alone never assigns priority.
const otherLetter=/(?!\p{Script_Extensions=Hangul})\p{Letter}/u
export const foreignScript=name=>otherLetter.test(name)
// A teacher's explicit answer is separate from both the trait and the
// head's grade-wide overrides. Missing answers keep the existing behavior.
export const priorityName=(settings,p,allowMulti=true)=>settings?.overrides?.[p.id]??
 (allowMulti&&p.tags?.includes('multi')?p.numberFirst:null)??foreignScript(p.name)

// A pin fixes the assigned class, never the new number.
const byName=new Intl.Collator('ko',{numeric:true})
const nameOrder=(a,b)=>byName.compare(a.name,b.name)||originalOrder(a,b)||byName.compare(a.id,b.id)
export function rosterNumbers(state,group){
 const settings=state.nameNumbering
 if(!settings?.first)return numbered(group,state.balance,nameOrder)
 const allowMulti=inputTraits(state.criteria).includes('multi')
 const first=new Set(group.filter(p=>!departing(p)&&priorityName(settings,p,allowMulti)))
 return numbered(group,state.balance,(a,b)=>Number(first.has(b))-Number(first.has(a))||nameOrder(a,b))
}

// Changing the visible sort must never alter the assigned numbers.
export function boardRows(state,group,mode='number'){
 const list=rosterNumbers(state,group)
 if(mode==='name'&&state.nameNumbering?.first)return list.sort(({p:a},{p:b})=>departuresLast(a,b)||nameOrder(a,b))
 if(mode!=='prev')return list
 return list.sort(({p:a},{p:b})=>departuresLast(a,b)||originalOrder(a,b))
}

// Only the identities named by the drop can change classes. Never fall back
// to the solver here, even if a class is full or the exchange is impossible.
export function editPlacement(state,id,to,partner=null){
 const prior=state.plans[state.active],from=prior[id]
 if(!from||!Number.isInteger(to)||to<1||to>state.k||from===to)throw Error('다른 반을 선택해 주세요.')
 if(partner!==null&&prior[partner]!==to)throw Error('교체할 학생의 반을 확인해 주세요.')
 const next={...prior,[id]:to}
 if(partner!==null)next[partner]=from
 const {conflicts,summary}=inspect(state,next)
 if(conflicts.length)throw Error(conflicts.join(' '))
 const seats={...state.seats?.[state.active]}
 for(const c of [from,to]){
  const group=state.people.filter(p=>next[p.id]===c)
  rosterNumbers(state,group).forEach(({p,no})=>{seats[p.id]=no})
 }
 return {next,seats,summary}
}
