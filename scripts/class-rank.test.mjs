import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fields,keyOf,infer,parseRows,rankOf,performance,allocate,inspect} from '../public/class/engine.js'
import {roomName} from '../public/class/workflow.js'
import {settleRanks,applyRank} from '../public/class/ranking.js'
import {importClassRows} from '../public/class/entry.js'
import {quickRows} from '../public/class/quick-entry.js'

const parse=data=>parseRows({...infer(data),data,last:data.length})
const ranked=(ranks,prev='1')=>ranks.map((rank,i)=>({
 id:i+1,grade:'5',prev,num:String(i+1),name:'가상학생'+(i+1),score:null,tags:[],rank
}))

test('석차 열은 총점과 별도로 연결하고 순위 열이 둘이면 앞의 열을 쓴다',()=>{
 for(const title of ['학급 석차','반석차','학급 순위','반 순위','학급등수','반등수','학년석차','전체석차',
  '전교 석차','학년 순위','학년등수','석차','등수','순위','rank','Ranking','Class Rank','석차 (반)','학급 순위(석차)'])
  assert.equal(keyOf(title),'rank',title)
 assert.equal(keyOf('총점'),'score')
 assert.equal(fields.rank,'학급 순위(석차)')
 assert.equal(Object.keys(fields)[Object.keys(fields).indexOf('score')+1],'rank')
 assert.deepEqual(infer([['이름','학급 석차','학년 석차','총점']]).map,{name:0,rank:1,score:3})
 for(const cols of [['석차'],['석차','총점'],['총점','석차']]){
  const data=[['번호','이름','성별',...cols],
   [1,'가상가','남',...cols.map(k=>k==='석차'?2:95)],
   [2,'가상나','여',...cols.map(k=>k==='석차'?1:97)]]
  const {rows}=parse(data)
  assert.deepEqual(rows.map(p=>p.rank),[2,1])
  assert.deepEqual(rows.map(p=>p.score),cols.length===1?[null,null]:[95,97])
 }
})

test('순위 서식과 범위, 빈칸과 잘못된 값의 경고를 구별한다',()=>{
 for(const [input,value] of [['3',3],['3위',3],['제2등',2],['  제 3 등수 ',3],['3/24',3],
  ['4.0',4],['1,234',1234],['3000',3000]])assert.equal(rankOf(input),value,input)
 const invalid=['공동2위','0','3001','2.5','1,2','-3','1e2','1/2/3','한글']
 for(const str of [...invalid,'','  ',null])assert.equal(rankOf(str),null)
 const {rows,warnings}=parse([['이름','학급 순위'],...[...invalid,'',' '].map((s,i)=>['가상'+i,s])])
 assert.equal(warnings.rank,invalid.length)
 assert(rows.every(p=>!Object.hasOwn(p,'rank')))
 const plain=parse([['이름','성별'],['가상가','남']])
 assert.equal(plain.warnings.rank,0)
 assert(!Object.hasOwn(plain.rows[0],'rank'))
})

test('여러 시트의 같은 반은 함께 정리하고, 동점은 번호순으로, 원본 명단 순서와 점수는 유지한다',()=>{
 const [a,b,c,d]=ranked([1,2,2,5])
 const rows=[a,c,b,d,...ranked([55,12,12,55,55],'2')]
 c.score=74
 const names=rows.map(p=>p.name)
 assert.deepEqual(settleRanks(rows,roomName,new Set()),{discardedOccupied:0,discardedIncomplete:0,tieGroups:3,tieStudents:7})
 assert.deepEqual(rows.map(p=>p.rank),[1,3,2,4,3,1,2,4,5])
 assert.equal(c.score,74)
 assert.deepEqual(rows.map(p=>p.name),names)
 const copy=importClassRows([],[],rows,0,9).people
 assert.deepEqual(copy.map(p=>p.rank),rows.map(p=>p.rank))
})

test('기존 반과 불완전한 반의 순위만 제외하고 다른 반의 순위와 원점수를 보존한다',()=>{
 const rows=[...ranked([3,1],'1'),...ranked([1,undefined],'2'),...ranked([9,4],'3')]
 rows[0].score=90
 assert.deepEqual(settleRanks(rows,roomName,new Set(['5학년 1반'])),
  {discardedOccupied:1,discardedIncomplete:1,tieGroups:0,tieStudents:0})
 assert(rows.slice(0,4).every(p=>!Object.hasOwn(p,'rank')))
 assert.equal(rows[0].score,90)
 assert.deepEqual(rows.slice(4).map(p=>p.rank),[2,1])
})

test('순위 이동과 새 학생 삽입은 기존 명단을 변경하지 않고 연속된 순위를 반환한다',()=>{
 const rows=ranked([2,3,1])
 const move=applyRank(rows,2,1)
 assert.deepEqual(move,[{id:2,rank:1},{id:3,rank:2},{id:1,rank:3}])
 assert.deepEqual(applyRank(rows,3,3).map(p=>p.id),[1,2,3])
 assert.deepEqual(applyRank(rows,4,2).map(p=>p.id),[3,4,1,2])
 assert.deepEqual(rows.map(p=>p.rank),[2,3,1])
})

test('점수 없이 순위로만 환산하고 24명을 3개 반에 배정한다',()=>{
 const people=ranked(Array.from({length:24},(_,i)=>i+1))
 people[0].grade='05학년'
 people[0].prev='01반'
 const scores=performance([...people,...ranked([1],'2')]).map(p=>p.score)
 assert.equal(scores[0],100)
 assert.equal(scores[11].toFixed(2),'52.17')
 assert.equal(scores[23],0)
 assert.equal(scores[24],50)
 const state={people,k:3,rules:[],balance:{score:true}}
 const plan=allocate(state)
 const result=inspect({...state,people:performance(people)},plan)
 assert.deepEqual(result.summary.map(c=>c.n),[8,8,8])
 assert(result.summary.every(c=>Math.abs(c.avg-50)<5))
 assert(people.every(p=>p.score===null))
})

test('같은 조건의 안에서는 양 끝 순위를 분산하되 함께 조건은 그대로 지킨다',t=>{
 let seed=20261223
 const random=Math.random
 t.after(()=>{Math.random=random})
 Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32)
 const people=ranked(Array.from({length:24},(_,i)=>i+1))
 const state={people,k:3,rules:[],balance:{score:true}}
 for(let i=0;i<5;i++){
  const plan=allocate(state)
  assert.notEqual(plan[1],plan[24])
 }
 state.rules.push({a:1,b:24,same:true})
 const plan=allocate(state)
 assert.equal(plan[1],plan[24])
})

test('빠른 입력에서는 석차가 들어 있는 여러 열과 한 열 붙여넣기를 모두 거절한다',()=>{
 for(const value of ['번호\t이름\t석차\n1\t가상가\t3','학급 순위\n1\n2','rank\n3','번호,이름,석차\n1,가상가,3'])
  assert.throws(()=>quickRows(value),{message:'석차·순위 열은 빠른 입력에서 붙여넣을 수 없습니다. 엑셀 불러오기나 ‘순위 입력’을 이용하세요.'})
 assert.deepEqual(quickRows('점수\n97\n81','score'),[{score:'97'},{score:'81'}])
})
