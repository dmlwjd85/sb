import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allocate,inspect,numbered,rebalance,editPlacement,rosterNumbers,tables,parseRows} from '../public/class/engine.js'

const fixture=(k=9,n=220,out=4)=>({
  people:Array.from({length:n},(_,i)=>({id:i+1,name:'학생'+(i===43?0:i),num:String(i%22+1),
    sex:i%2?'남':'여',score:i%40+60,prev:String(Math.floor(i/22)+1),past:'',fixed:i===2?3:0,
    tags:i>=n-out?['out']:i%6===0?['soccer']:i%6===5?['volley']:[]})),
  k,rules:[{a:6,b:7,same:true},{a:8,b:9,same:false}],
  balance:{sex:true,score:true,tags:true,prev:true,past:true,ignoreOut:true,names:true,sport:'even',cap:24}
})
test('다른 양식, 상단 설명, 한 시트 안 여러 표의 열 연결',()=>{
 const data=[['학년 명단'],['번호','학생성명','성별','번호','학생성명','성별'],[3,'신하늘','M',5,'정유진','여자']]
 const list=tables(data).map(t=>parseRows({...t,data,last:3}).rows[0])
 assert.deepEqual(list.map(r=>[r.name,r.sex,r.num]),[['신하늘','남','3'],['정유진','여','5']])
})
test('220명 중 전출 4명은 다른 반의 25번, 나머지는 9반 24명씩',()=>{
 const s=fixture(),map=allocate(s)
 const {issues,groups,summary}=inspect(s,map)
 assert.equal(map[3],3)
 assert.notEqual(map[1],map[44])
 assert.equal(map[6],map[7])
 assert.notEqual(map[8],map[9])
 assert.deepEqual(issues,[])
 assert.equal(summary.filter(x=>x.out===1).length,4)
 for(const group of groups){
  const list=numbered(group,s.balance,(a,b)=>a.id-b.id)
  assert.equal(list.filter(x=>x.no<=24).length,24)
  assert.ok(list.every(({p,no})=>p.tags.includes('out')===(no===25)))
 }
 const to=map[6]===1?2:1
 const next=rebalance(s,map,{},6,to)
 assert.equal(next[6],to)
 assert.equal(next[7],to)
 assert.equal(next[3],3)
 assert.deepEqual(inspect(s,next).issues,[])
 const other=rebalance(s,next,{6:to},10,next[10]===1?2:1)
 assert.equal(other[6],to)
 assert.deepEqual(inspect(s,other).issues,[])
})
test('12반 지원과 모순 조건 검사',()=>{
 const s=fixture(12,288,0)
 assert.ok(inspect(s,allocate(s)).summary.every(c=>c.n===24))
 s.rules.push({a:1,b:44,same:true})
 assert.throws(()=>allocate(s),/동명이인/)
 assert.throws(()=>allocate(fixture(9,250,4)),/정원/)
})

function manualFixture(){
 const s=fixture()
 const plan=Object.fromEntries(s.people.map(({id})=>[id,id>216?id-216:Math.ceil(id/24)]))
 s.rules=[{a:6,b:7,same:true},{a:8,b:26,same:false}]
 s.people[2].fixed=1
 s.active=0
 s.plans=[plan]
 s.seats={}
 assert.deepEqual(inspect(s,plan).issues,[])
 return s
}
function rows(s){
 return inspect(s,s.plans[0]).groups.map(group=>rosterNumbers(s,group).map(({p,no})=>[p.id,no]))
}
function drop(s,...args){
 const {next,seats}=editPlacement(s,...args)
 s.plans[0]=next
 s.seats[0]=seats
}
test('추가로 23명·25명 허용, 전출 25번 유지, 초과 표시와 해소',()=>{
 const s=manualFixture(),prior=s.plans[0]
 drop(s,11,2)
 assert.deepEqual(s.plans[0],{...prior,11:2})
 const {issues,summary}=inspect(s,s.plans[0])
 assert.deepEqual(summary.map(t=>t.n),[23,25,24,24,24,24,24,24,24])
 assert.match(issues.join(' '),/2반.*1명 초과/)
 assert.deepEqual(rows(s)[1].slice(-2),[[218,25],[11,26]])
 drop(s,11,1)
 assert.deepEqual(inspect(s,s.plans[0]).issues,[])
 assert.deepEqual(s.plans[0],prior)
})
test('교체는 두 자리만 변경하고 초과된 반에서도 다른 학생의 번호를 보존',()=>{
 const s=manualFixture()
 drop(s,11,2)
 const expected=rows(s),prior=s.plans[0]
 const a=expected[0][3],b=expected[1][16]
 drop(s,a[0],2,b[0])
 assert.deepEqual(s.plans[0],{...prior,[a[0]]:2,[b[0]]:1})
 const id=a[0]
 a[0]=b[0]
 b[0]=id
 assert.deepEqual(rows(s),expected)
 assert.deepEqual(rows(JSON.parse(JSON.stringify(s))),expected)
 drop(s,218,1,217)
 assert.deepEqual(rows(s)[0].at(-1),[218,25])
 assert.deepEqual(rows(s)[1][24],[217,25])
})
test('지정 반·함께·분리·동명이인·전출 조건에 어긋나는 추가와 교체는 원본 유지',()=>{
 const s=manualFixture(),before=structuredClone(s)
 assert.throws(()=>editPlacement(s,27,1,3),/지정 반/)
 assert.throws(()=>editPlacement(s,6,2,40),/같은 반/)
 assert.throws(()=>editPlacement(s,8,2),/서로 다른 반/)
 assert.throws(()=>editPlacement(s,1,2,40),/동명이인/)
 assert.throws(()=>editPlacement(s,217,2),/전출 예정/)
 assert.throws(()=>editPlacement(s,12,2,54),/교체할 학생/)
 assert.deepEqual(s,before)
})

import {collectRooms,classFile,revise,teacherWork} from '../public/class/workflow.js'
test('담임은 선택한 학급과 일치하는 반 파일만 이어서 작성',()=>{
 const s=manualFixture()
 for(const p of s.people)p.grade='5'
 const file=classFile(s,'5학년 1반')
 const room={grade:'5',prev:'1'}
 const before=structuredClone(file)
 const own=teacherWork(file,room)
 assert.equal(own.people.length,22)
 assert.deepEqual(own.room,room)
 assert.deepEqual(own.plans,[])
 assert.deepEqual(own.rules,file.rules)
 for(const other of [{grade:'5',prev:'2'},{grade:'4',prev:'1'}]){
  assert.throws(()=>teacherWork(file,other),/선택한 학급/)
 }
 for(const patch of [{room:null},{plans:s.plans},{head:1},{people:[]},
   {people:[...file.people,{...file.people[0],prev:'2'}]}]){
  assert.throws(()=>teacherWork({...file,...patch},room),/선택한 학급/)
 }
 assert.deepEqual(file,before)
})
test('담임 파일은 해당 반만 포함, 수합 시 충돌하는 ID와 관계 연결을 함께 변환',()=>{
 const s=manualFixture()
 for(const p of s.people)p.grade='5'
 s.rules=[{a:1,b:2,same:true},{a:2,b:23,same:false}]
 const one=classFile(s,'5학년 1반')
 assert.equal(one.people.length,22)
 assert.deepEqual(one.rules,[{a:1,b:2,same:true}])
 assert.deepEqual(one.plans,[])
 const two=structuredClone(one)
 two.people.forEach(p=>p.prev='2')
 const base={...s,people:[],rules:[],plans:[],locks:[]}
 const merged=collectRooms(base,[one,two]).state
 assert.equal(merged.people.length,44)
 assert.equal(merged.rules[1].a,merged.people[22].id)
 assert.equal(merged.rules[1].b,merged.people[23].id)
 assert.notEqual(merged.rules[0].a,merged.rules[1].a)
 assert.throws(()=>collectRooms(base,[one,one]),/겹칩니다/)
 two.people.forEach(p=>p.grade='4')
 assert.throws(()=>collectRooms(base,[one,two]),/학년/)
 assert.deepEqual(base.people,[])
})
test('추가 조건 미리보기는 기존 고정을 지키고 원본을 변경하지 않음',()=>{
 const s=manualFixture()
 s.locks=[{4:1}]
 const prior=structuredClone(s)
 const {draft}=revise(s,{id:4,kind:'apart',other:5})
 assert.equal(draft.plans[0][4],1)
 assert.notEqual(draft.plans[0][5],1)
 assert.deepEqual(inspect(draft,draft.plans[0]).issues,[])
 assert.deepEqual(s,prior)
 assert.throws(()=>revise(s,{id:4,kind:'apart',other:3}),/지정/)
})
