import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allocate,inspect,numbered,rebalance,tables,parseRows} from '../public/class/engine.js'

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
