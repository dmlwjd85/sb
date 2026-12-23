import {criteria} from './criteria.js'
import {separationNotices,resolveApart} from './entry.js'
import {tags,headCount} from './engine.js'
import {classFile,mergeSubmissions} from './workflow.js'

// One fresh in-memory exercise per page. No credentials, persistence or network.
export function simulatedYear(init,n=220){
 if(![72,220,288].includes(n))throw Error('연습 인원을 확인하세요.')
 const s=init()
 s.balance.score=false
 s.k=n===220?9:n/24
 s.demo=true
 let serial=0
 const family='김이박최정한조강윤오신송임서장유남백배문안강차홍'
 const names=['지우','서준','하은','시윤','민서','도윤','예린','지호','서연','유준','채원','현우','수아','준호','윤서','시우','지유','은우','민아','선우','다은','지한','서현','건우','예은','태윤','유나','준서','하린','민재','가은','우진','지민','수현','나윤','시온','예서','이안','소윤','도현','하윤','지훈','다온','진우','다인','주원','시은','민준']
 // Vary given names as well as surnames. Repeating 48 given names made
 // every pupil in the larger examples a duplicate.
 for(const first of '서지하유시재예수도채연윤태민은준현주승정다아가나소진')
  for(const last of '윤아연민현준우진원빈영율은희린안')
   if(first!==last&&!names.includes(first+last))names.push(first+last)
 s.people=Array.from({length:n},(_,i)=>({id:++serial,name:family[(i*7+Math.floor(i/48))%family.length]+names[i],sex:i%2?'남':'여',grade:'5',prev:String(Math.floor(i/24)+1),num:String(i%24+1),score:null,note:'',fixed:0,past:String(Math.floor(i/24)+1),tags:[...(i%24<8?[Object.keys(tags)[i%24]]:[])]}))
 if(n===220){
  let active=0
  s.people.forEach((p,i)=>{
   p.prev=String(Math.floor(i/22)+1);p.past=p.prev;p.num=String(i%22+1)
   if([21,86,153,218].includes(i))p.tags=['out']
   else {p.tags=active%24<8?[Object.keys(tags)[active%24]]:[];active++}
  })
 }

 return s
}

// Use a separate fixture for the public walkthrough, keeping normal practice
// sessions and real submissions independent of the worked example.
export function statisticsYear(init){
 const s=simulatedYear(init)
 s.showcase=true
 const active=s.people.filter(p=>headCount(p,s.balance))
 // Varied counts make the distribution tables useful to explore.
 const totals={multi:13,special:6,high:8,mid:17,support:14,model:20,soccer:15,volley:12}
 active.forEach((p,i)=>{
  p.tags=Object.keys(totals).filter((key,j)=>((i*47+23*j)%active.length)<totals[key])
 })
 s.head=3
 for(const id of [12,54])Object.assign(s.people[id-1],{fixed:s.head,lead:true})
 s.people[87].name='윤'+s.people[6].name.slice(1)
 s.rules=Array.from({length:10},(_,i)=>({a:i*22+1,b:i*22+2,same:i%3===0}))
 return s
}

export function practiceSession(init,size=220,showcase=false,apartExample=false,levels=false){
 let year=showcase?statisticsYear(init):simulatedYear(init,size)
 if(levels){
  year.criteria=criteria({advanced:true})
  let seed=42103
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const value=()=>1+Math.floor(random()*5)
  for(const p of year.people){
   p.marks={rlife:value(),rstudy:value(),...(random()<.84?{rsocial:value()}:{})}
  }
  year.rules=[{a:1,b:3,same:false},{a:5,b:6,same:true}]
  year.people[0].fixed=2
 }
 if(apartExample){
  year.people[2].name='이서준'
  year.people.find(p=>p.prev==='2'&&p.num==='1').apartRefs=['1반 1번']
  resolveApart(year)
 }
 let draft=classFile(year,'5학년 1반')
 let submitted=null
 const room={grade:'5',prev:'1'}
 const copyTeacher=()=>({...structuredClone(draft),criteria:structuredClone(year.criteria),room:{...room},demo:true})
 return {
  size,
  teacher:copyTeacher,
  get incoming(){
   if(!apartExample)return []
   const scope={year:'연습',grade:'5'}
   const items=[...new Set(year.people.map(p=>p.prev))].filter(prev=>prev&&prev!=='1').map(prev=>({
    room:{...scope,prev},state:{people:year.people.filter(p=>p.grade==='5'&&p.prev===prev)}
   }))
   items.push({room:{...scope,prev:'1'},state:draft})
   return separationNotices(scope,items).get('1')
  },
  head:()=>structuredClone(year),
  get submitted(){return submitted},
  keepHead(state){year=structuredClone(state)},
  keepTeacher(state){draft=structuredClone(state)},
  receive(state){
   if(!state.people.length)throw Error('연습 명단에 학생을 한 명 이상 넣어 주세요.')
   const file=classFile(state,'5학년 1반')
   if(file.people.length!==state.people.length||file.rules.length!==state.rules.length)throw Error('연습 중인 1반 학생만 제출할 수 있습니다.')
   const result=mergeSubmissions(year,[file])
   result.state.demo=true
   year=structuredClone(result.state)
   draft=structuredClone(state)
   submitted={count:file.people.length,conditions:file.rules.length,removed:result.removed}
   return this.head()
  }
 }
}

export function capacity(state){
 const n=state.people.filter(p=>headCount(p,state.balance)).length
 const need=Math.ceil(n/state.k)
 return {n,need,short:!!state.balance.cap&&state.balance.cap<need}
}

// The walkthrough keeps submissions separate from the head's working copy.
// A second submission replaces only 1반, just as in the shared inbox.
export function tourSession(init){
 const sample=statisticsYear(init)
 const files=Array.from({length:10},(_,i)=>classFile(sample,'5학년 '+(i+1)+'반'))
 const example=structuredClone(files[0])
 example.people[0].tags=['model','soccer']
 example.rules.push({a:1,b:4,same:false},{a:1,b:5,same:false})
 // These students are picked by the head, not assigned by their teachers.
 const leaders=sample.people.filter(p=>p.lead)
 for(const file of [...files,example]){
  for(const p of file.people)if(leaders.some(v=>v.id===p.id))p.fixed=0
 }
 let draft={...structuredClone(example),people:[],rules:[]}
 let year={...init(),balance:{...sample.balance},demo:true,showcase:true,head:sample.head}
 let pending=false,submitted=null,collected=false
 const copy=structuredClone
 return {
  size:220,
  teacher:()=>copy(draft),
  example:()=>copy(example),
  head:()=>copy(year),
  get pending(){return pending},
  get submitted(){return submitted},
  get rooms(){return files.map(f=>({room:f.room.prev,count:f.people.length,conditions:f.rules.length,out:f.people.filter(p=>p.tags.includes('out')).length}))},
  keepHead(state){year=copy(state)},
  send(state){
   if(!state.people.length)throw Error('가상 학생을 한 명 이상 입력하세요.')
   const file=classFile(state,'5학년 1반')
   if(file.people.length!==state.people.length||file.rules.length!==state.rules.length)throw Error('5학년 1반의 명단과 조건만 제출하세요.')
   draft=copy(state)
   files[0]=copy(file)
   pending=true
  },
  collect(){
   if(!pending)throw Error('담임의 명단을 먼저 제출하세요.')
   const result=mergeSubmissions(year,collected?[files[0]]:files)
   if(!collected)for(const student of result.state.people){
    if(!student.fixed&&leaders.some(p=>p.prev===student.prev&&p.num===student.num&&p.name===student.name)){
     student.lead=true
     student.fixed=result.state.head
    }
   }
   year=copy(result.state)
   submitted={count:files[0].people.length,conditions:files[0].rules.length,removed:result.removed}
   pending=false
   collected=true
   return copy(year)
  }
 }
}
