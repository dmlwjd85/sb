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
test('추가로 23명·25명 허용, 전출을 맨 끝 번호로 이동, 초과 표시와 해소',()=>{
 const s=manualFixture(),prior=s.plans[0]
 drop(s,11,2)
 assert.deepEqual(s.plans[0],{...prior,11:2})
 const {issues,summary}=inspect(s,s.plans[0])
 assert.deepEqual(summary.map(t=>t.n),[23,25,24,24,24,24,24,24,24])
 assert.match(issues.join(' '),/2반.*1명 초과/)
 assert.deepEqual(rows(s)[1].at(-1),[218,26])
 assert.deepEqual(rows(s)[1].slice(0,2),[[44,1],[11,2]]) // 학생0, 학생10
 assert.deepEqual(rows(s)[0].at(-1),[217,24])
 drop(s,11,1)
 assert.deepEqual(inspect(s,s.plans[0]).issues,[])
 assert.deepEqual(s.plans[0],prior)
})
test('교체는 두 학생의 반만 변경하고 새 번호는 두 반 모두 가나다순으로 다시 매긴다',()=>{
 const s=manualFixture()
 drop(s,11,2)
 const expected=rows(s),prior=s.plans[0]
 const a=expected[0][3],b=expected[1][16]
 drop(s,a[0],2,b[0])
 assert.deepEqual(s.plans[0],{...prior,[a[0]]:2,[b[0]]:1})
 const id=a[0]
 a[0]=b[0]
 b[0]=id
 for(const group of expected.slice(0,2)){
  const name=id=>s.people.find(p=>p.id===id).name
  const ordered=group.slice(0,-1).map(([id])=>id).sort((a,b)=>name(a).localeCompare(name(b),'ko',{numeric:true}))
  ordered.forEach((id,i)=>{
   group[i]=[id,i+1]
   assert.equal(s.seats[0][id],i+1)
  })
 }
 assert.deepEqual(rows(s),expected)
 assert.deepEqual(rows(JSON.parse(JSON.stringify(s))),expected)
 drop(s,218,1,217)
 assert.deepEqual(rows(s)[0].at(-1),[218,24])
 assert.deepEqual(rows(s)[1].at(-1),[217,26])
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

import {entryToken,links,mergeRules,parseList,resolveList} from '../public/class/entry.js'
import {sharedPin} from '../public/class/firebase-auth.js'

test('쉼표 입력은 이름과 번호를 해석하고 동명이인, 없는 학생, 본인을 구별',()=>{
 const people=['한봄','이여름','최지민','최지민'].map((name,i)=>({id:11+i,name,prev:i===3?'2':'1',num:i===3?'3':String(i+1)}))
 assert.deepEqual(parseList(people,' 한봄, 2번, 1,，2반 3번, 1-3,'),[11,12,14,13])
 assert.equal(entryToken(people,people[2]),'1반 3번')
 assert.equal(resolveList(people,'최지민').problems[0].found.length,2)
 assert.throws(()=>parseList(people,'3'),/여러 명/)
 assert.throws(()=>parseList(people,'한봄, 누구'),/명단/)
 assert.throws(()=>parseList(people,'한봄',11),/본인/)
})
test('세 명 상호 분리와 한 학생만 분리, 중복 제거, 간접 충돌도 함께 검사',()=>{
 const {people}=fixture()
 const group=links([1,2,3],false),apart=links([2,3],false,1)
 assert.equal(group.length,3)
 assert.deepEqual(apart,[{a:1,b:2,same:false},{a:1,b:3,same:false}])
 assert.deepEqual(mergeRules(people,apart,links([3,1],false)),apart)
 const same=links([1,2,3],true)
 assert.throws(()=>mergeRules(people,same,links([2,3],false)),/겹칩니다/)
 assert.equal(same.length,2)
})
test('여러 조건을 배정 후 한 번에 추가하고 고정과 기존 명단 유지',()=>{
 const s=manualFixture()
 s.locks=[{4:1}]
 const before=structuredClone(s)
 const {draft}=revise(s,{id:4,kind:'apart',links:links([5,10],false,4)})
 for(const id of [5,10])assert.notEqual(draft.plans[0][id],draft.plans[0][4])
 assert.equal(draft.plans[0][4],1)
 assert.deepEqual(s,before)
 const batch=revise(s,{id:4,kind:'batch',updates:[{id:4,tags:['support']},{id:10,tags:['mid']}]})
 assert.deepEqual(batch.draft.people.find(v=>v.id===10).tags,['mid'])
 assert.equal(batch.draft.plans[0][4],1)
 assert.deepEqual(s,before)
})
test('부장 입장·변경은 항상 Firebase에서 재인증하며 저장한 PIN이나 오프라인 예외가 없음',async()=>{
 const cfg={uid:'mock',email:'head@example.invalid',apiKey:'mock-key'}
 const calls=[]
 const send=async(url,init)=>{
  const data=JSON.parse(init.body)
  calls.push({url,data})
  assert.equal(init.cache,'no-store')
  assert.equal(init.credentials,'omit')
  return Response.json({localId:cfg.uid,idToken:'mock-token'})
 }
 assert.ok(await sharedPin(cfg,'4512','923478',send))
 assert.equal(calls.length,2)
 assert.match(calls[0].url,/accounts:signInWithPassword/)
 assert.match(calls[1].url,/accounts:update/)
 assert.equal(calls[1].data.idToken,'mock-token')
 assert.notEqual(calls[1].data.password,calls[0].data.password)
 assert.deepEqual(Object.keys(calls[0].data).sort(),['email','password','returnSecureToken'])
 assert.equal(await sharedPin(cfg,'0000',undefined,async()=>Response.json({error:{message:'INVALID_LOGIN_CREDENTIALS'}},{status:400})),false)
 await assert.rejects(sharedPin(cfg,'0000',undefined,async()=>{throw Error()}),/인터넷/)
 await assert.rejects(sharedPin(cfg,'1234',undefined,async()=>Response.json({localId:'other',idToken:'other'})),/일치하지/)
})

import {mergeSubmissions} from '../public/class/workflow.js'
import {generateKeys,importPrivate,protect,recover,classAccess,seal,unseal,rotateTeacherAccess} from '../public/class/locked.js'
test('다른 학급 비밀번호는 거부하고 배정용 열쇠는 여러 반과 변경 이전 파일까지 열기',async()=>{
 const s=fixture()
 for(const p of s.people)p.grade='5'
 const {publicKey,secret}=await generateKeys()
 const first=classFile(s,'5학년 1반'),second=classFile(s,'5학년 2반')
 const a=await classAccess('teacher-one'),b=await classAccess('teacher-two')
 const one=await seal(first,publicKey,a),two=await seal(second,publicKey,b)
 assert.ok(!JSON.stringify(one).includes(first.people[0].name))
 assert.ok(!JSON.stringify(two).includes('teacher-two'))
 await assert.rejects(unseal(one,{access:await classAccess('teacher-two',one.teacher.salt)}))
 const opened=await unseal(one,{access:await classAccess('teacher-one',one.teacher.salt)})
 assert.deepEqual(opened,JSON.parse(JSON.stringify(first)))
 const other=await seal(second,publicKey,b)
 await assert.rejects(unseal({...one,payload:other.payload},{access:a}))
 const old=await protect(secret,'test-old-pass')
 const updated=await protect(await recover(old,'test-old-pass'),'test-new-pass')
 await assert.rejects(recover(updated,'test-old-pass'))
 const privateKey=await importPrivate(await recover(updated,'test-new-pass'))
 const files=await Promise.all([one,two].map(f=>unseal(f,{privateKey})))
 const joined=collectRooms({...s,people:[],rules:[]},files).state
 assert.equal(joined.people.length,44)
 const saved=await seal(joined,publicKey)
 await assert.rejects(unseal(saved,{access:a}))
 assert.deepEqual((await unseal(saved,{privateKey})).people,joined.people)
})
test('담임 수정본 재수합 시 인원 중복 없이 갱신하고 반 사이 조건 유지',()=>{
 const s=fixture()
 for(const p of s.people)p.grade='5'
 s.head=3;s.people[0].lead=true;s.people[0].fixed=3
 s.rules=[{a:1,b:2,same:false},{a:1,b:24,same:false}]
 const file=classFile(s,'5학년 1반')
 file.people[0].note='수정됨'
 file.rules=[{a:1,b:2,same:true}]
 const {state,revised,removed}=mergeSubmissions(s,[file])
 assert.deepEqual(revised,['5학년 1반'])
 assert.equal(removed,0)
 assert.equal(state.people.length,s.people.length)
 const changed=state.people.find(p=>p.note==='수정됨')
 assert.ok(changed.lead)
 assert.ok(state.rules.some(r=>r.a===changed.id&&r.b===24))
 assert.equal(state.rules.filter(r=>r.same).length,1)
 assert.throws(()=>mergeSubmissions(s,[file,file]),/겹칩니다/)
 assert.equal(s.people[0].note,undefined)
})

import {openKeyring} from '../public/class/keyring.js'
test('배정 비밀번호 변경 중 끊겨도 인증이 된 현재 비밀번호로 이전 자료 다시 열기',async()=>{
 const config={email:'demo@school.invalid',uid:'test',apiKey:'mock'}
 const {publicKey,secret}=await generateKeys()
 const work=await seal({sample:true},publicKey)
 let record={publicKey,active:await protect(secret,'4026')},revision=1,valid
 const store={
  read:async()=>({record,revision}),
  write:async(token,next,rev)=>{
   assert.equal(rev,revision)
   record=next
   return ++revision
  }
 }
 let disconnect='before'
 const send=async (url,{body})=>{
  const {password}=JSON.parse(body)
  if(url.includes('accounts:update')){
   if(disconnect==='before')throw Error()
   valid=password
   if(disconnect==='after')throw Error()
  }else{
   valid??=password
   if(password!==valid)return Response.json({error:{message:'INVALID_LOGIN_CREDENTIALS'}},{status:400})
  }
  return Response.json({localId:'test',idToken:'test-only'})
 }
 const open=(pin,next)=>openKeyring({config,pin,next,publicKey,store,send})
 await assert.rejects(open('4026','6790'),/인터넷/)
 assert.deepEqual(await unseal(work,{privateKey:await open('4026')}),{sample:true})
 assert.equal(await open('6790'),null)
 record.started=0;disconnect='after'
 await assert.rejects(open('4026','6790'),/인터넷/)
 assert.equal(await open('4026'),null)
 assert.deepEqual(await unseal(work,{privateKey:await open('6790')}),{sample:true})
 assert.ok(!record.pending)
})

import {schoolYear} from '../public/class/cloud.js'
import {insertRank,byScore} from '../public/class/ranking.js'
import {performance as rankScores} from '../public/class/engine.js'
import {reassign} from '../public/class/workflow.js'
import {breakdown,printReport,dashboard} from '../public/class/reports.js'
import {firestore} from '../public/class/store.js'

test('학년도 경계는 한국 시간 3월 1일',()=>{
 assert.equal(schoolYear(new Date('2027-02-28T14:59:59Z')),2026)
 assert.equal(schoolYear(new Date('2027-02-28T15:00:00Z')),2027)
})

test('순위판에서 위아래 이동, 중간 삽입, 반환과 동점 확인',()=>{
 const list=[{id:1,score:77},{id:2,score:99},{id:3,score:null},{id:4,score:99}]
 const {order,ties}=byScore(list)
 assert.deepEqual(order,[2,4,1])
 assert.deepEqual([...ties],[99])
 const middle=insertRank(order,3,1)
 assert.deepEqual(middle,[2,3,4,1])
 assert.deepEqual(insertRank(middle,1,0),[1,2,3,4])
 assert.deepEqual(insertRank(middle,2,3),[3,4,1,2])
 assert.deepEqual(insertRank(middle,3,null),order)
 assert.deepEqual(order,[2,4,1])
})

test('원점수를 보존하면서 반별 순위에 따라 균형 계산',()=>{
 const people=[{prev:'1',score:90,rank:1},{prev:'1',score:90,rank:2},{prev:'1',score:null,rank:3},{prev:'2',score:73}]
 assert.deepEqual(rankScores(people).map(p=>p.score),[100,50,0,73])
 assert.deepEqual(people.map(p=>p.score),[90,90,null,73])
})

test('수정 후 재배정은 직접 고정한 학생을 유지하고 초과된 한 자리부터 보정',()=>{
 const people=Array.from({length:8},(_,i)=>({id:i+1,name:'학생'+i,tags:[],prev:'1',sex:'남',fixed:0,score:null}))
 const draft={people,rules:[],plans:[{1:1,2:1,3:1,4:2,5:2,6:2,7:2,8:2}],locks:[{4:2}],k:2,active:0,balance:{cap:4}}
 const next=reassign(draft)
 assert.equal(next.plans[0][4],2)
 assert.equal(people.filter(p=>draft.plans[0][p.id]!==next.plans[0][p.id]).length,1)
 assert.deepEqual(inspect(next,next.plans[0]).issues,[])
})

test('가상 220명 집계와 9개 반 인쇄, 공개용 표에서 점수와 특성 제외',()=>{
 const s=fixture()
 s.people.forEach(p=>p.grade='5')
 Object.assign(s,{plans:[allocate(s)],active:0,locks:[{}]})
 const {overview}=breakdown(s)
 assert.deepEqual(overview.at(-1).slice(1,4),[220,4,216])
 assert.ok(overview.slice(1,-1).every(r=>r[3]===24))
 assert.equal(printReport(s,'rooms').match(/<section/g).length,9)
 const wall=printReport(s,'all')
 assert.equal(wall.match(/<tr>/g).length,26)
 assert.match(wall,/6학년/)
 assert.doesNotMatch(wall,/점수|특성|축구|전출/)
})

test('학년 필드는 기존 문서 버전을 확인하고 다른 필드는 유지',async()=>{
 let calls=0
 const db=firestore({projectId:'demo'},async(url,options)=>{
  if(++calls===1){
   assert.match(url,/users\/head\?mask.fieldPaths=classNoteGrade2026_5$/)
   return Response.json({fields:{},updateTime:'v1'})
  }
  const write=JSON.parse(options.body).writes[0]
  assert.equal(write.currentDocument.updateTime,'v1')
  assert.deepEqual(write.updateMask.fieldPaths,['classNoteGrade2026_5'])
  return Response.json({error:{status:'FAILED_PRECONDITION'}},{status:400})
 })
 const store=db.owner('head','classNoteGrade2026_5')
 const {revision}=await store.read('test')
 await assert.rejects(store.write('test',{opaque:true},revision),e=>e.conflict===true)
})

import {sharedSchool,classCloud} from '../public/class/cloud.js'

test('학교 공통 주소는 학년도·학년·반에 종속되지 않으며 일반 주소와 구별된다',()=>{
 const code='demo_01-'.repeat(4)
 assert.equal(sharedSchool('#school='+code),code)
 assert.equal(sharedSchool('https://example.invalid/class/#school='+code),code)
 for(const bad of ['',undefined,'#school='+code+'x','#class=2026-5-1.'+code,'?school='+code]){
  assert.equal(sharedSchool(bad),undefined)
 }
})

test('새 반 최초 등록은 유효한 학교 주소와 학급 선택을 확인한 뒤 진행한다',async()=>{
 const cloud=classCloud({projectId:'demo'},()=>{assert.fail('unexpected Firebase call')})
 const room={year:'2026',grade:'5',prev:'1'}
 await assert.rejects(cloud.register(room,'test-password',''),/공통 주소/)
 await assert.rejects(cloud.register({...room,prev:'13'},'test-password','A'.repeat(32)),/반을 확인/)
 await assert.rejects(cloud.register({...room,grade:'7'},'test-password','A'.repeat(32)),/학년/)
})

import {quickRows,nameOnlyRows} from '../public/class/quick-entry.js'
test('빠른 입력은 쉼표 이름과 제목 없는 표, 점수 한 열을 구분한다',()=>{
 assert.deepEqual(quickRows('김봄, 이여름， 박가을'),[{name:'김봄'},{name:'이여름'},{name:'박가을'}])
 assert.deepEqual(quickRows('김봄\n이여름\n'),[{name:'김봄'},{name:'이여름'}])
 assert.deepEqual(quickRows('1\t김봄\t여학생\t99.5\r\n2\t이여름\t남\t0\r\n'),[
  {name:'김봄',num:'1',sex:'여',score:'99.5'},{name:'이여름',num:'2',sex:'남',score:'0'}])
 assert.deepEqual(quickRows('박가을\t93'),[{name:'박가을',score:'93'}])
 assert.deepEqual(quickRows('점수\n99\n\n75.5','score'),[{score:'99'},{score:''},{score:'75.5'}])
 assert.throws(()=>quickRows('80\n오류','score'),/2번째/)
 assert.throws(()=>quickRows('김봄\t모름\t80'),/성별/)
})
test('열 순서를 읽고 특성을 함께 입력하되 다른 반과 모순된 생활지도 조건을 차단한다',()=>{
 const room={grade:'5',prev:'1'}
 const text='학년\t학급\t성명\t메모\t출석번호\t성별\t생활지도\t운동부\t전출 예정\r\n5학년\t1반\t김봄\t메모, 확인\t5번\t여\t상\t축구\tO'
 const [p]=quickRows(text,'name',room)
 assert.deepEqual({...p,tags:p.tags.sort()},{name:'김봄',num:'5',sex:'여',note:'메모, 확인',tags:['high','out','soccer']})
 assert.throws(()=>quickRows(text,'name',{...room,prev:'2'}),/학년·반/)
 assert.throws(()=>quickRows('이름\t생활 상\t생활 중\n김봄\tO\tO'),/생활지도/)
})
test('반 비밀번호 초기화 후 명단 원본과 배정용 접근은 유지되고 선택한 반의 기존 접근만 만료된다',async()=>{
 const {publicKey,secret}=await generateKeys()
 const privateKey=await importPrivate(secret)
 const first=await classAccess('first-class'),other=await classAccess('second-class'),next=await classAccess('new-class')
 const roster={people:[{id:1,name:'김봄',rank:2,score:92,tags:['multi'],note:'학급 메모'},{id:2,name:'이여름',rank:1}],rules:[{a:1,b:2,same:false}]}
 const one=await seal(roster,publicKey,first),two=await seal({room:2},publicKey,other)
 const changed=await rotateTeacherAccess(one,privateKey,next)
 assert.deepEqual(changed.payload,one.payload)
 assert.equal(changed.head,one.head)
 await assert.rejects(unseal(changed,{access:first}))
 assert.deepEqual(await unseal(changed,{access:next}),roster)
 assert.deepEqual(await unseal(changed,{privateKey}),roster)
 assert.deepEqual(await unseal(two,{access:other}),{room:2})
 await assert.rejects(rotateTeacherAccess(await seal(roster,publicKey),privateKey,next))
})

import {editPeers} from '../public/class/peer-grid.js'
import {importClassRows,fifthRoom} from '../public/class/entry.js'
test('빠른 입력과 엑셀에서 함께·분리, 지정 반 열을 같은 방식으로 읽는다',()=>{
 const text='학년\t반\t이름\t번호\t떨어뜨릴 학생\t같이 둘 학생\t지정 반\n5\t2\t김봄\t1\t2,3\t4\t3반'
 const [quick]=quickRows(text)
 assert.equal(quick.apart,'2,3')
 assert.equal(quick.together,'4')
 assert.equal(quick.fixed,'3')
 const data=text.split('\n').map(r=>r.split('\t'))
 const [file]=parseRows({...tables(data)[0],data,last:data.length}).rows
 assert.deepEqual([file.apart,file.together,file.destination],['2,3','4','3반'])
})
test('늦게 등장하는 학생도 번호로 연결하고 양쪽에서 수정하거나 해제할 수 있다',()=>{
 const rows=['김봄','이여름','이여름','박가을'].map((name,i)=>({grade:'5',prev:'3',name,num:i===1?'2':'',tags:[]}))
 Object.assign(rows[0],{apart:'2, 3',together:'4',destination:'2반'})
 const {people,rules}=importClassRows([],[],rows,10,9,true)
 assert.deepEqual(people.map(p=>p.num),['1','2','3','4'])
 assert.equal(people[0].fixed,2)
 assert.deepEqual(rules,[{a:11,b:12,same:false},{a:11,b:13,same:false},{a:11,b:14,same:true}])
 assert.equal(rows[0].num,'')
 assert.equal(people[0].apart,undefined)
 assert.deepEqual(editPeers(people,rules,12,'apart',''),rules.slice(1))
 assert.throws(()=>editPeers(people,rules,11,'apart','이여름'),/여러 명/)
 assert.throws(()=>editPeers(people,rules,11,'apart','1'),/본인/)
 assert.throws(()=>editPeers(people,rules,14,'together','이여름, 2'),/여러 명/)
 assert.throws(()=>editPeers(people,rules,14,'together','1, 2'),/겹칩니다/)
 assert.equal(rules.length,3)
})
test('엑셀의 번호는 우리 반에서, 없는 이름은 같은 학년 다른 반에서 찾는다',()=>{
 const existing=[{id:9,prev:'1',grade:'5',num:'1',name:'김봄'}]
 const rows=['박여름','오가을'].map((name,i)=>({grade:'5',prev:'2',name,num:String(i+1),tags:[]}))
 rows[1].apart='1'
 assert.deepEqual(importClassRows(existing,[],rows,9,9).rules,[{a:11,b:10,same:false}])
 rows[1].apart='김봄'
 const imported=importClassRows(existing,[],rows,9,9)
 assert.deepEqual(imported.people[2].apartRefs,['김봄'])
 assert.deepEqual(imported.rules,[{a:11,b:9,same:false,fromClass:true}])
 rows[1].apart='9번'
 assert.throws(()=>importClassRows(existing,[],rows,9,9),/명단에 없습니다/)
 rows[1].destination='10반'
 assert.throws(()=>importClassRows(existing,[],rows,9,9),/지정 반/)
 assert.equal(existing.length,1)
})

import {practiceSession,tourSession,simulatedYear,capacity} from '../public/class/practice.js'
const practiceInit=()=>({...fixture(9,0,0),head:0,rules:[],active:0,plans:[],locks:[]})
test('전 과정 시연은 담임이 제출한 1반과 예시 9개 반을 수합하고 실제 배정 결과로 통계를 낸다',()=>{
 const demo=tourSession(practiceInit),teacher=demo.teacher()
 assert.deepEqual(teacher.people,[])
 assert.throws(()=>demo.send(teacher),/한 명 이상/)
 assert.throws(()=>demo.collect(),/먼저 제출/)
 const sample=demo.example()
 sample.people[0].name='명단수정'
 sample.people[0].note='연습 메모'
 demo.send(sample)
 sample.people[0].name='제출 후 변경'
 assert.equal(demo.pending,true)
 assert.equal(demo.head().people.length,0)
 assert.equal(demo.rooms.length,10)
 assert.deepEqual(demo.rooms[0],{room:'1',count:22,conditions:3,out:1})
 const head=demo.collect()
 assert.equal(demo.pending,false)
 assert.throws(()=>demo.collect(),/먼저 제출/)
 assert.equal(head.balance.score,false)
 assert.equal(head.people.length,220)
 assert.equal(new Set(head.people.map(p=>p.id)).size,220)
 assert.equal(head.people[0].name,'명단수정')
 assert.equal(head.people[0].note,'연습 메모')
 assert.equal(head.rules.length,12)
 const plan=allocate(head)
 head.plans=[plan]
 head.locks=[{}]
 const {issues,summary}=inspect(head,plan)
 assert.deepEqual(issues,[])
 assert.ok(summary.every(g=>g.n===24))
 for(const r of head.rules)assert.equal(plan[r.a]===plan[r.b],r.same)
 assert.deepEqual(breakdown(head).overview.at(-1).slice(1,6),[220,4,216,108,108])
 assert.equal(dashboard(head,true).match(/data-screen=/g).length,4)
 head.people.find(p=>p.prev==='3').note='유지'
 demo.keepHead(head)
 const revision=demo.teacher()
 revision.people[0].name='다시수정'
 revision.people.pop()
 demo.send(revision)
 assert.equal(demo.head().plans.length,1)
 const merged=demo.collect()
 assert.equal(merged.people.length,219)
 assert.equal(merged.people.filter(p=>p.name==='다시수정').length,1)
 assert.equal(merged.people.find(p=>p.prev==='3').note,'유지')
 assert.equal(merged.plans.length,0)
 assert.equal(tourSession(practiceInit).teacher().people.length,0)
})
test('통계 시연은 가상 220명을 배정하고 일반 연습과 분리된 네 화면을 제공한다',()=>{
 const s=practiceSession(practiceInit,220,true).head()
 assert.equal(s.showcase,true)
 assert.equal(practiceSession(practiceInit).head().showcase,undefined)
 s.plans=[allocate(s)]
 s.locks=[{}]
 const {issues,summary}=inspect(s,s.plans[0])
 assert.deepEqual(issues,[])
 assert.equal(summary.length,9)
 assert.ok(summary.every(b=>b.n===24))
 const {overview,sections}=breakdown(s)
 assert.deepEqual(overview.at(-1).slice(1,6),[220,4,216,108,108])
 assert.deepEqual(sections[0].rows.map(r=>r.at(-2)),[13,6,8,17,14,20,15,12])
 assert.deepEqual(sections[1].rows.map(r=>r.at(-2)),[2,2,0,8,12,2])
 assert.equal(dashboard(s,true).match(/data-screen=/g).length,4)
 assert.ok(!dashboard(s).includes('data-stats-tab'))
})
test('연습 상태는 탭과 역할별로 격리되고 성적 균형은 꺼져 있다',()=>{
 const a=practiceSession(practiceInit),b=practiceSession(practiceInit)
 const draft=a.teacher()
 assert.equal(draft.people.length,22)
 assert.equal(draft.balance.score,false)
 assert.ok(draft.people.every(p=>p.score===null&&p.prev==='1'))
 const old=draft.people[0].name
 draft.people[0].name='연습 전용'
 draft.people[0].tags.push('soccer')
 draft.people[0].score=91
 draft.rules=[{a:1,b:2,same:true},{a:1,b:4,same:false},{a:1,b:5,same:false}]
 assert.equal(a.head().people[0].name,old)
 const head=a.receive(draft)
 assert.equal(head.balance.score,false)
 assert.equal(head.people.length,220)
 assert.equal(new Set(head.people.map(p=>p.id)).size,220)
 const first=head.people.find(p=>p.name==='연습 전용')
 assert.equal(first.score,91)
 assert.ok(first.tags.includes('soccer'))
 assert.equal(head.rules.length,3)
 const result=allocate(head)
 assert.deepEqual(inspect(head,result).issues,[])
 for(const r of head.rules)assert.equal(result[r.a]===result[r.b],r.same)
 assert.deepEqual(capacity(head),{n:216,need:24,short:false})
 assert.equal(a.submitted.count,22)
 assert.equal(b.head().people[0].name,old)
 assert.equal(b.teacher().people[0].tags.includes('soccer'),false)
 assert.equal(b.submitted,null)
})
test('연습 중 담임이 다시 제출하면 1반만 교체하고 이전 배정표를 지운다',()=>{
 const lab=practiceSession(practiceInit),draft=lab.teacher()
 const all=lab.receive(draft)
 all.people.find(p=>p.prev==='2').note='유지'
 all.plans.push({});all.locks.push({})
 lab.keepHead(all)
 const next=lab.teacher()
 next.people[0].name='새 이름'
 const revised=lab.receive(next)
 assert.equal(revised.people.length,220)
 assert.equal(revised.people.find(p=>p.prev==='2').note,'유지')
 assert.equal(revised.plans.length,0)
 assert.equal(revised.people.filter(p=>p.name==='새 이름').length,1)
 next.people[0].prev='2'
 assert.throws(()=>lab.receive(next),/1반/)
 assert.deepEqual(lab.head(),revised)
})
test('연습 명단 크기 및 정원 계산은 전출 별도와 추가 인원을 구분한다',()=>{
 for(const [n,k] of [[72,3],[220,9],[288,12]]){
  const state=simulatedYear(practiceInit,n)
  assert.equal(state.k,k)
  assert.equal(state.people.length,n)
  assert.equal(capacity(state).short,false)
  state.people.push({...state.people[0],id:n+1})
  assert.deepEqual(capacity(state),{n:24*k+1,need:25,short:true})
  state.balance.cap=0
  assert.equal(capacity(state).short,false)
 }
 assert.throws(()=>simulatedYear(practiceInit,110),/연습 인원/)
})

test('한글의 이름 열과 여러 칸은 빈칸을 건너뛰고 원래 순서와 동명이인을 유지한다',()=>{
 const names=src=>nameOnlyRows(src).map(p=>p.name)
 assert.deepEqual(names('성 명\r\n김봄\r\n\r\n이여름\t박가을\u0007김봄'),['김봄','이여름','박가을','김봄'])
 assert.deepEqual(names('  김 민 준\n최하늘 최한별，윤지우\nAna Sofia'),['김민준','최하늘','최한별','윤지우','Ana Sofia'])
 assert.deepEqual(names('번호\t이름\n1\t김봄\n2. 이여름\n3번 박가을'),['김봄','이여름','박가을'])
 assert.deepEqual(names('  \t\r\n'),[])
 assert.throws(()=>nameOnlyRows('이름\t성별\n김봄\t남'),/이름 부분/)
 assert.throws(()=>nameOnlyRows('김봄\n'.repeat(3001)),/3,000명/)
})
test('5학년은 현재 반을 자동 사용하고 다른 학년의 과거 반은 그대로 둔다',()=>{
 assert.equal(fifthRoom({grade:'5학년',prev:'03반'}),'3')
 assert.equal(fifthRoom({grade:5,prev:10}),'10')
 assert.equal(fifthRoom({grade:'6',prev:'2'}),'')
 const rows=[{grade:'5',prev:'3',past:'',tags:[],name:'김봄'},{grade:'6',prev:'2',past:'8',tags:[],name:'이가을'}]
 const {people}=importClassRows([],[],rows,0,9,true)
 assert.deepEqual(people.map(p=>p.past),['3','8'])
 const file=classFile({...practiceInit(),people:rows},'5학년 3반')
 assert.equal(file.people[0].past,'3')
 assert.equal(rows[0].past,'')
})

import {mkdtempSync, readFileSync, writeFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {versionClassAssets} from './class-assets.mjs'

test('반배정 첫 화면과 연습 화면은 이전 캐시와 다른 경로에서 같은 버전의 모듈을 읽는다',t=>{
 const folder=mkdtempSync(join(tmpdir(),'class-build-'))
 t.after(()=>rmSync(folder,{recursive:true,force:true}))
 const read=file=>readFileSync(join(folder,file),'utf8')
 const write=(file,contents)=>writeFileSync(join(folder,file),contents)
 const pages=['index.html','practice.html']
 for(const page of [...pages,'master.html'])write(page,readFileSync(new URL('../public/class/'+page,import.meta.url),'utf8'))
 for(const name of ['audio.js','app.js','style.css','room.css','practice.css','reader.js','launch-note.js','master.js','master.css'])write(name,'')
 write('manual.js','export const version=1')
 write('style.css','body{background:url(classroom.webp)}')
 const build=()=>{
  const original=versionClassAssets(folder)
  assert.ok(!original.has('launch-note.js')&&!original.has('reader.js'))
  const release=read('index.html').match(/data-note="\.\/(ui-[a-f0-9]+)\/app.js"/)[1]
  for(const page of pages){
   const html=read(page)
   for(const name of ['audio.js','app.js','style.css','room.css'])assert.ok(html.includes('./'+release+'/'+name))
   assert.ok(html.includes('src="launch-note.js"'))
  }
  for(const asset of ['master.js','master.css'])assert.ok(read('master.html').includes('./'+release+'/'+asset))
  assert.ok(read('practice.html').includes('./'+release+'/practice.css'))
  assert.equal(read(release+'/manual.js'),read('manual.js'))
  assert.ok(read(release+'/style.css').includes('url(../classroom.webp)'))
  return release
 }
 const first=build()
 assert.equal(build(),first)
 write('manual.js','export const version=2')
 assert.notEqual(build(),first)
})

import {splitApart,resolveApart,confirmOtherClass,chooseReference,removeRule} from '../public/class/entry.js'
import {statCue} from '../public/class/presenter.js'
test('다른 반과의 분리는 한쪽에서만 입력해도 수합 순서와 관계없이 한 쌍에 한 번 적용된다',()=>{
 const school=simulatedYear(practiceInit)
 const first=classFile(school,'5학년 1반'),second=classFile(school,'5학년 2반')
 const {local,refs}=splitApart('3, 4, 2반 7번, 2-7, 2반 '+second.people[8].name,'1')
 assert.equal(local,'3, 4')
 assert.equal(refs.length,2)
 first.people[0].apartRefs=refs
 const waiting=mergeSubmissions(practiceInit(),[first]).state
 assert.equal(resolveApart(waiting,false).length,2)
 const merged=mergeSubmissions(waiting,[second]).state
 assert.equal(resolveApart(merged,false).length,0)
 assert.equal(merged.rules.length,2)
 second.people[6].apartRefs=['1반 1번']
 const again=mergeSubmissions(merged,[second]).state
 assert.equal(again.rules.length,2)
 for(const r of again.rules)assert.equal(r.same,false)
 first.people[0].apartRefs=[]
 const updated=mergeSubmissions(again,[first]).state
 assert.equal(updated.rules.length,1)
 assert.equal(mergeSubmissions(practiceInit(),[second,first]).state.rules.length,1)
 assert.throws(()=>splitApart('13반 2번','1'),/다른 반/)
})
test('학년도와 학년이 다른 제출본은 현재 작업에 반영하지 않는다',()=>{
 const one=classFile(simulatedYear(practiceInit),'5학년 1반')
 const base=practiceInit()
 base.source={year:'2026',grade:'4'}
 assert.throws(()=>mergeSubmissions(base,[one]),/학년/)
 base.source.grade='5';one.room.year='2025'
 assert.throws(()=>mergeSubmissions(base,[one]),/학년도/)
 assert.equal(base.people.length,0)
})
test('전체 결과표에 출신 반만 표시되고 자동 통계 자막은 10초씩 보인다',()=>{
 const state=practiceSession(practiceInit,220,true).head()
 state.plans=[allocate(state)];state.locks=[{}]
 const html=printReport(state,'all')
 assert.equal((html.match(/\(\d+반\)/g)||[]).length,220)
 assert.doesNotMatch(html,/\(5-\d+\)/)
 for(const title of ['남녀 비율','학생 특성','지정·함께·분리','기존 반별 분산']){
  const cue=statCue(title,1)
  assert.equal(cue.ms,10000)
  assert.ok(cue.text.length>12)
 }
})

import {draftRoster} from '../public/class/draft-roster.js'
import {draftSync,isSynced} from '../public/class/draft-sync.js'

function draftClass(){
 return {...practiceInit(),room:{year:'2026',grade:'5',prev:'1'}}
}
test('중간 저장만으로 빠른 입력표의 이름·특성·미확정 분리와 붙여넣은 이름을 수합한다',()=>{
 const state=draftClass()
 const editor={kind:'grid',rules:[],rows:['가상가','가상나',''].map((name,i)=>({
  uid:i+1,fields:{num:[String(i+1)],name:[name],note:['메모'],apart:i===0?['2, 3반 4번','edit']:['']},tags:i?[]:['soccer']
 })),namesOpen:true,names:'가상다\n가상라'}
 const original=structuredClone({state,editor})
 const {state:preview,notice}=draftRoster({state,editor})
 assert.equal(preview.people.length,4)
 assert.equal(preview.people[2].num,'3')
 assert.deepEqual(preview.people[0].tags,['soccer'])
 assert.deepEqual(preview.people[0].apartRefs,['3반 4번'])
 assert.deepEqual(preview.rules,[{a:1,b:2,same:false}])
 assert.match(notice,/이름 없는/)
 assert.deepEqual({state,editor},original)
})
test('개별 카드의 미확정 입력과 미완성 순위 보존, 잘못된 조건 안내',()=>{
 const state=draftClass()
 const editor={kind:'record',id:0,values:{'f-name':'가상학생','f-num':'2','f-score':'94','f-apart':'3반 7번',fixed:'2'},flags:['out']}
 const {state:preview}=draftRoster({state,editor})
 const p=preview.people[0]
 assert.equal(p.fixed,2);assert.equal(p.past,'1');assert.equal(p.score,94)
 assert.deepEqual(p.apartRefs,['3반 7번'])
 assert.equal(state.people.length,0)
 const rank={kind:'ranking',order:[],ties:[],editing:{1:'99'},scores:{1:92}}
 const ranked=draftRoster({state:preview,editor:rank})
 assert.equal(ranked.state.people[0].score,99)
 assert.equal(ranked.state.people[0].rank,undefined)
 assert.match(ranked.notice,/순위 미확정/)
 assert.match(draftRoster({state:preview,fields:{peerNames:'2, 3',kind:'apart'}}).notice,/조건 확인/)
})
test('마지막 학생을 삭제한 중간 저장은 해당 반만 교체한다',()=>{
 const first=draftClass(),other=draftClass()
 other.room.prev='2'
 const firstList=draftRoster({state:first,editor:{kind:'grid',rows:[],rules:[],batch:'가상가,가상나'}}).state
 const otherList=draftRoster({state:other,editor:{kind:'grid',rows:[],rules:[],batch:'가상다,가상라'}}).state
 const current=mergeSubmissions(practiceInit(),[firstList,otherList]).state
 const revised=mergeSubmissions(current,[first]).state
 assert.deepEqual(revised.people.map(p=>p.name),['가상다','가상라'])
 assert.equal(current.people.length,4)
})
test('저장 중 새 입력이 들어오면 최신 중간 저장까지 순서대로 전송하고 제출과 구분한다',async()=>{
 const state=draftClass()
 const draft=id=>({id,state,editor:{kind:'grid',rows:[],rules:[],batch:'가상'+id}})
 const device={value:{draft:draft('a'),code:'학교'},async save(v){Object.assign(this.value,v)}}
 const writes=[]
 let unblock,start
 const hold=new Promise(resolve=>unblock=resolve),writing=new Promise(resolve=>start=resolve)
 const cloud={register:async()=>({revision:null,opened:Date.now()}),async submit(auth,work,value){
  writes.push([auth.revision,work.people[0].name,value?.id])
  if(value?.id==='a'){start();await hold}
  return auth.revision='rev'+writes.length
 }}
 const sync=draftSync(cloud,device,state.room)
 const task=sync.push(device.value.draft)
 await writing
 await device.save({draft:draft('b')})
 const latest=sync.push(device.value.draft)
 unblock()
 await task
 assert.equal(isSynced(device.value),false)
 await latest
 assert.equal(isSynced(device.value),true)
 await sync.push(null,draftRoster(device.value.draft).state)
 assert.deepEqual(writes,[[null,'가상a','a'],['rev1','가상b','b'],['rev2','가상b',undefined]])
 assert.equal(device.value.draft,null)
})
test('다른 컴퓨터의 최신 저장본이 있으면 기존 작업을 덮어쓰지 않는다',async()=>{
 const state=draftClass(),draft={id:'old',state}
 const device={value:{connected:true,base:'old',draft}}
 const cloud={teacher:async()=>({revision:'new'}),submit:()=>assert.fail('stale write')}
 const sync=draftSync(cloud,device,state.room)
 await assert.rejects(sync.push(draft),{conflict:true})
 assert.equal(device.value.draft,draft)
})
import {inspectResult} from '../public/class/reports.js'
test('아직 저장하지 않은 반과의 분리는 임시 배정표와 인쇄물에 대기로 표시하고 수합 후 연결한다',()=>{
 const sample=simulatedYear(practiceInit)
 const first=classFile(sample,'5학년 1반'),second=classFile(sample,'5학년 2반')
 first.people[0].apartRefs=['2반 7번']
 const partial=mergeSubmissions(practiceInit(),[first]).state
 partial.plans=[allocate(partial)]
 partial.locks=[{}]
 assert.match(inspectResult(partial,partial.plans[0]).issues[0],/임시 배정/)
 assert.match(printReport(partial,'all'),/임시 배정/)
 const next=mergeSubmissions(partial,[second]).state
 assert.equal(resolveApart(next,false).length,0)
 assert.equal(next.rules.filter(r=>r.fromClass).length,1)
 assert.equal(next.plans.length,0)
})

import {roomKey,roomDelta,applyDelta,tagRoom,headChanges,reconcileGrade,alignDraft,projectRoom} from '../public/class/shared-room.js'
function syncRooms(){
 const a=draftClass(),b=draftClass()
 b.room.prev='2'
 const first=draftRoster({state:a,editor:{kind:'grid',rows:[],rules:[],batch:'가상가,가상나,가상다'}}).state
 const second=draftRoster({state:b,editor:{kind:'grid',rows:[],rules:[],batch:'가상라,가상마,가상바'}}).state
 const grade=mergeSubmissions(practiceInit(),[first,second].map(state=>tagRoom(state,state.room))).state
 grade.k=2
 grade.submissions={'2026-5-1':'a','2026-5-2':'b'}
 grade.source={year:'2026',grade:'5'}
 return {first,second,grade}
}
test('부장 수정은 원래 학급의 번호로 연결하고 다른 반 정보와 배정안은 보내지 않는다',()=>{
 const {first,second,grade}=syncRooms(),next=structuredClone(grade)
 next.people[3].name='변경'
 next.people[3].note='반영'
 next.people[4].fixed=2
 next.rules.push({a:4,b:5,same:false})
 const jobs=headChanges(grade,next,grade.source)
 assert.equal(jobs.length,1);assert.equal(jobs[0].key,'2026-5-2')
 assert.ok(!JSON.stringify(jobs).includes(first.people[0].name))
 const result=applyDelta(second,jobs[0].delta,second.room)
 assert.equal(result.people[0].name,'변경')
 assert.equal(result.people[1].fixed,2)
 assert.deepEqual(result.rules,[{a:1,b:2,same:false}])
 assert.deepEqual(result.plans,[])
 assert.deepEqual(headChanges(grade,next,{year:'2026',grade:'4'}),[])
})
test('같은 필드는 최신 저장을 적용하고 별도 필드와 독립 특성은 각각 유지한다',()=>{
 const {first}=syncRooms(),head=structuredClone(first),teacher=structuredClone(first)
 Object.assign(head.people[0],{name:'정정',note:'부장',tags:['soccer','mid']})
 Object.assign(teacher.people[0],{num:'11',note:'담임',tags:['volley','high']})
 for(const [prev,last] of [[head,teacher],[teacher,head]]){
  const result=applyDelta(prev,roomDelta(first,last),first.room)
  const p=result.people[0]
  assert.equal(p.note,last.people[0].note)
  assert.equal(p.name,'정정');assert.equal(p.num,'11')
  assert.deepEqual(p.tags.sort(),['soccer','volley',last.people[0].tags[1]].sort())
 }
})
test('교사 명단 정정 후에도 ID와 고정 위치를 유지하고 작성 중인 학년 전체 규칙은 전송하지 않는다',()=>{
 const {grade,second}=syncRooms(),id=grade.people[3].id
 grade.plans=[allocate(grade)];grade.locks=[{[id]:grade.plans[0][id]}]
 const isolated=structuredClone(grade)
 isolated.balance.score=true;isolated.plans=[];isolated.locks=[];isolated.head=2
 assert.deepEqual(headChanges(grade,isolated,grade.source),[])
 second.people[0].num='93';second.people[0].name='두번째반'
 const next=reconcileGrade(grade,[{state:second,room:second.room,revision:'new'}])
 assert.equal(next.people.find(p=>p.id===id).name,'두번째반')
 assert.deepEqual(next.plans,grade.plans);assert.deepEqual(next.locks,grade.locks)
 assert.equal(next.submissions[roomKey(second.room)],'new')
 assert.equal(roomDelta(projectRoom(next,second.room),second).changed,false)
})
test('반 간 함께·분리 조건은 상대 학생의 반·번호로 연결하고 제거도 동기화한다',()=>{
 for(const same of [true,false]){
  const {grade,first}=syncRooms(),next=structuredClone(grade)
  next.rules.push({a:1,b:4,same})
  const jobs=headChanges(grade,next,grade.source)
  assert.equal(jobs.length,1)
  const updated=applyDelta(first,jobs[0].delta,first.room)
  assert.deepEqual(updated.people[0][same?'togetherRefs':'apartRefs'],['2반 1번'])
  const merged=reconcileGrade(grade,[{state:updated,room:first.room,revision:'c'}])
  assert.equal(merged.rules[0].same,same)
  const removed=structuredClone(merged);removed.rules=[]
  const [clear]=headChanges(merged,removed,grade.source)
  assert.deepEqual(applyDelta(updated,clear.delta,first.room).people[0][same?'togetherRefs':'apartRefs'],[])
 }
})
test('입력 중인 한글 이름 목록에 부장 수정이 도착해도 행을 누락하거나 복제하지 않는다',()=>{
 const row=i=>({uid:i,fields:{name:[''],num:[String(i)],apart:[''],together:['']},tags:[],refs:[]})
 const source={state:draftClass(),editor:{kind:'grid',namesOpen:true,names:'가상가,가상나',rows:[row(1),row(2),row(3)],rules:[]}}
 const before=draftRoster(source).state
 const next=structuredClone(before)
 next.people[1].name='정정';next.people[0].note='저장'
 const rebuilt=alignDraft(source,before,next,before.room)
 const result=draftRoster(rebuilt).state
 assert.deepEqual(result.people.map(p=>p.name),['가상가','정정'])
 assert.equal(result.people[0].note,'저장')
 assert.equal(source.editor.names,'가상가,가상나')
})
test('저장 직전에 다른 화면이 먼저 저장하면 새 버전을 읽어 수정한 칸만 다시 반영한다',async()=>{
 const {first}=syncRooms(),updated=structuredClone(first)
 updated.people[0].note='부장 먼저';updated.people[0].num='12'
 const local=structuredClone(first)
 local.people[0].note='담임 나중'
 const draft={id:'local',state:local}
 const device={value:{draft,connected:true,baseline:first,base:'a'},async save(v){Object.assign(this.value,v)}}
 let tries=0
 const cloud={async readTeacher(){return {state:updated,revision:'b',actor:'head'}},
  async submit(auth,state){
   if(!tries++)throw Object.assign(Error('동시 저장'),{conflict:true})
   assert.equal(auth.revision,'b')
   assert.equal(state.people[0].note,'담임 나중')
   assert.equal(state.people[0].num,'12')
   return 'c'
  }}
 const result=await draftSync(cloud,device,first.room,{opened:Date.now(),state:first,revision:'a'}).push(draft)
 assert.equal(tries,2)
 assert.equal(result.merged,true);assert.equal(device.value.base,'c')
 assert.equal(device.value.draft.state.people[0].num,'12')
})

test('우리 반 명단에 없는 이름만 한 번 확인하고 취소하면 적용하지 않는다',()=>{
 const {first}=syncRooms()
 const {local,refs}=splitApart('가상나, 3, 가상라, 가상라, 가상마, 3반 4번','1',first.people)
 assert.equal(local,'가상나, 3')
 assert.deepEqual(refs,['가상라','가상마','3반 4번'])
 let prompt=''
 assert.throws(()=>confirmOtherClass(refs,['가상마'],text=>{prompt=text;return false}),/등록하지 않았/)
 assert.match(prompt,/다른 반 학생인가요/)
 assert.match(prompt,/가상라/)
 assert.doesNotMatch(prompt,/가상나|가상마|3반/)
 confirmOtherClass(refs,refs,()=>assert.fail('확인한 이름은 재확인하지 않음'))
 assert.equal(splitApart('77번, 5, #3','1',first.people).refs.length,0)
 assert.throws(()=>editPeers(first.people,[],1,'apart','77번'),/명단에 없습니다/)
 assert.throws(()=>editPeers(first.people,[],1,'apart','가상가'),/본인/)
})
test('빠른 입력과 개별 카드의 자동 저장은 다른 반 확인 전에는 적용하지 않는다',()=>{
 for(const kind of ['grid','record']){
  const {first}=syncRooms()
  const editor=kind==='record'?{kind,id:1,values:{'f-name':'가상가','f-num':'1','f-apart':'가상라'},flags:[]}:
   {kind,rules:[],rows:first.people.map(p=>({uid:p.id,fields:{num:[p.num],name:[p.name],apart:p.id===1?['가상라','edit']:['']}}))}
  const draft={state:first,editor}
  const pending=draftRoster(draft)
  assert.match(pending.notice,/조건 확인/)
  assert.deepEqual(pending.state.people[0].apartRefs,[])
  if(kind==='record')editor.refs=['가상라']
  else editor.rows[0].refs=['가상라']
  const approved=draftRoster(draft)
  assert.equal(approved.notice,'')
  assert.deepEqual(approved.state.people[0].apartRefs,['가상라'])
 }
})
test('한 반에서만 이름을 적어도 수합 순서와 부장님 반 지정에 관계없이 분리한다',()=>{
 const {first,second}=syncRooms()
 first.people[0].apartRefs=['가상라']
 const waiting=mergeSubmissions(practiceInit(),[first]).state
 assert.deepEqual(resolveApart(waiting,false)[0].matches,[])
 for(const parts of [[first,second],[second,first]]){
  const s=mergeSubmissions(practiceInit(),parts).state
  assert.equal(s.rules.length,1)
  assert.equal(resolveApart(s,false).length,0)
  const a=s.people.find(p=>p.name==='가상가'),b=s.people.find(p=>p.name==='가상라')
  s.k=2;s.head=1;a.fixed=1;a.lead=true
  const plan=allocate(s)
  assert.equal(plan[a.id],1);assert.equal(plan[b.id],2)
  b.fixed=1
  assert.throws(()=>allocate(s))
 }
 second.people[0].apartRefs=['가상가']
 assert.equal(mergeSubmissions(practiceInit(),[second,first]).state.rules.length,1)
})
test('같은 학년의 다른 반 동명이인만 보류하고 부장이 선택한 출신 반과 번호를 원래 반에 전달한다',()=>{
 const {grade,second}=syncRooms()
 const source=grade.people[0]
 source.apartRefs=['가상라']
 const p=grade.people[3]
 grade.people.push({...p,id:7,grade:'4',roomKey:'2026-4-2'},{...p,id:8,prev:'1',num:'7',roomId:7,roomKey:'2026-5-1'})
 assert.equal(resolveApart(grade).length,0)
 assert.deepEqual(grade.rules,[{a:1,b:4,same:false,fromClass:true}])
 grade.people.push({...p,id:9,prev:'3',roomKey:'2026-5-3'})
 const [request]=resolveApart(grade)
 assert.deepEqual(request.matches,[4,9])
 assert.equal(grade.rules.length,0)
 assert.throws(()=>chooseReference(grade,request,7),/명단/)
 const next=structuredClone(grade)
 chooseReference(next,request,4)
 assert.equal(next.rules[0].b,4)
 const jobs=headChanges(grade,next,grade.source)
 assert.equal(jobs.length,1)
 assert.equal(jobs[0].key,'2026-5-1')
 assert.deepEqual(next.people[0].apartRefs,['2반 1번'])
 second.people[0].name='가상변경'
 const latest=reconcileGrade(next,[{state:second,room:second.room,revision:'3'}])
 assert.equal(latest.rules[0].b,4)
})

import {roomEditor,updateRoom} from '../public/class/workflow.js'
test('부장 학급 관리에서 명단·순위와 조건을 변경해도 다른 반의 자료와 이동 고정을 지킨다',()=>{
 const {grade,first,second}=syncRooms()
 grade.people[0].apartRefs=['가상라']
 resolveApart(grade)
 grade.plans=[allocate(grade)]
 grade.locks=[{1:grade.plans[0][1]}]
 const view=structuredClone(roomEditor(grade,first.room))
 assert.equal(view.lastId,6)
 assert.equal(view.people.length,3)
 assert.deepEqual(view.rules,[])
 view.people[1].note='부장 입력'
 view.people[1].rank=1
 view.people[1].score=99
 view.people.push({...first.people[0],id:7,num:'4',name:'추가된학생'})
 const next=updateRoom(grade,first.room,view.people,[{a:2,b:3,same:false}])
 assert.equal(next.people.length,7)
 assert.equal(grade.people.length,6)
 assert.equal(next.plans[0][1],grade.plans[0][1])
 assert.notEqual(next.plans[0][1],next.plans[0][4])
 assert.notEqual(next.plans[0][2],next.plans[0][3])
 assert.ok(next.plans[0][7])
 const jobs=headChanges(grade,next,grade.source)
 assert.equal(jobs.length,1)
 assert.equal(jobs[0].key,roomKey(first.room))
 const updated=applyDelta(first,jobs[0].delta,first.room)
 assert.equal(updated.people.length,4)
 assert.equal(updated.people[1].note,'부장 입력')
 assert.equal(updated.people[1].rank,1)
 assert.equal(updated.people[1].score,99)
 assert.deepEqual(projectRoom(next,second.room),projectRoom(grade,second.room))
 assert.throws(()=>roomEditor(grade,{...first.room,grade:'6'}),/학년/)
 assert.throws(()=>updateRoom(grade,first.room,view.people,[{a:1,b:5,same:false}]),/해당 반/)
})
test('배정 뒤 추가 수합한 반에 동명이인이 있으면 이름 조건을 유지하고 출신 반을 고르게 한다',()=>{
 const {grade,second}=syncRooms()
 grade.people[0].apartRefs=['가상라']
 resolveApart(grade)
 grade.plans=[allocate(grade)];grade.locks=[{}]
 const room={...second.room,prev:'3'}
 const state={...second,room,people:[{...second.people[0],prev:'3'}]}
 const next=reconcileGrade(grade,[{room,state,revision:'late'}])
 assert.equal(next.people.length,7)
 assert.ok(next.plans[0][7])
 assert.equal(next.rules.length,0)
 assert.deepEqual(resolveApart(next,false)[0].matches,[4,7])
 const edited=updateRoom(grade,room,[{...state.people[0],id:7}],[])
 headChanges(grade,edited,grade.source)
 assert.deepEqual(edited.people[0].apartRefs,['가상라'])
})

test('양쪽에서 이름으로 입력한 조건도 부장이 삭제하면 재배정 때 되살아나지 않는다',()=>{
 const {grade}=syncRooms()
 grade.people[0].apartRefs=['가상라']
 grade.people[3].apartRefs=['가상가']
 resolveApart(grade)
 assert.equal(grade.rules.length,1)
 removeRule(grade,0)
 assert.deepEqual(resolveApart(grade),[])
 assert.equal(grade.rules.length,0)
 assert.deepEqual(grade.people[0].apartRefs,[])
 assert.deepEqual(grade.people[3].apartRefs,[])
})

import {normName,duplicateNames} from '../public/class/engine.js'
import {receivedPeers,separationNotices} from '../public/class/entry.js'
test('성씨가 달라도 이름이 같으면 동명이인 표시, 분리, 수동 이동 검사와 통계에 반영한다',()=>{
 const s=fixture(3,18,0)
 s.people[0].name='김민준'
 s.people[1].name='이 민준'
 s.people[2].name='박봄'
 s.people[3].name='최봄'
 s.people[4].name='남궁가을'
 s.people[9].name='유가을'
 assert.deepEqual([...duplicateNames(s.people)].sort(),['민준','봄','가을'].sort())
 assert.equal(normName({name:'Ada Park'}),'adapark')
 assert.equal(normName({name:'남궁 민'}),normName({name:'김민'}))
 const plan=allocate(s)
 for(const [a,b] of [[1,2],[3,4],[5,10]])assert.notEqual(plan[a],plan[b])
 s.plans=[plan];s.locks=[{}];s.active=0
 assert.throws(()=>editPlacement(s,1,plan[2]),/동명이인/)
 const row=breakdown(s).sections.flatMap(section=>section.rows).find(([label])=>label==='동명이인')
 assert.equal(row.at(-2),6)
 const moved={...plan,1:plan[2]}
 assert.ok(inspect(s,moved).conflicts.some(text=>text.includes('동명이인')))
 s.balance.names=false
 assert.ok(!inspect(s,moved).conflicts.some(text=>text.includes('동명이인')))
})
test('받은 분리 요청은 상대 반·번호·성명만 표시하고 편집 가능한 역방향 조건을 만들지 않는다',()=>{
 const {grade,first,second}=syncRooms()
 const a=first.people[0],b=second.people[1]
 a.name='박민수';a.apartRefs=['김봄','2반 2번'];a.note='개인 메모';a.tags=['support']
 b.name='김봄'
 second.people[2].name='이봄'
 const rooms=[second,first].map(state=>({state,room:state.room}))
 const before=structuredClone(rooms)
 const notes=separationNotices(grade.source,rooms)
 assert.deepEqual(rooms,before)
 assert.deepEqual(notes.get('1'),[])
 assert.equal(notes.get('2').length,1)
 assert.deepEqual(receivedPeers(notes.get('2'),b),['1반 1번 박민수'])
 assert.deepEqual(receivedPeers(notes.get('2'),second.people[2]),[])
 assert.deepEqual(receivedPeers(notes.get('2'),{...b,num:'9'}),[])
 assert.doesNotMatch(JSON.stringify(notes.get('2')),/개인 메모|support|이봄/)
 a.apartRefs=[]
 assert.deepEqual(separationNotices(grade.source,rooms).get('2'),[])
})
test('분리 요청은 성까지 같은 학생이 여럿이면 선택 전까지 두 반 모두 보류한다',()=>{
 const {grade,first,second}=syncRooms()
 const third=structuredClone(second)
 third.room.prev='3';third.people.forEach(p=>p.prev='3')
 first.people[1].apartRefs=[second.people[0].name]
 const items=[first,second,third].map(state=>({room:state.room,state}))
 assert.deepEqual([...separationNotices(grade.source,items).values()],[[],[],[]])
 first.people[1].apartRefs=['3반 1번']
 const notes=separationNotices(grade.source,items)
 assert.equal(notes.get('3').length,1)
 assert.equal(notes.get('2').length,0)
 assert.throws(()=>separationNotices({...grade.source,year:'2027'},items),/학년/)
 third.people[0].grade='4'
 assert.throws(()=>separationNotices(grade.source,items),/출신 반/)
})
test('받은 요청 연습에서 다른 반의 요청과 다른 성씨의 동명이인을 직접 확인하고 배정한다',()=>{
 const lab=practiceSession(practiceInit,220,false,true),draft=lab.teacher()
 assert.deepEqual(receivedPeers(lab.incoming,draft.people[0]),['2반 1번 신서현'])
 assert.equal(practiceSession(practiceInit).incoming.length,0)
 const s=lab.receive(draft),plan=allocate(s)
 const assigned=name=>plan[s.people.find(p=>p.name===name).id]
 assert.notEqual(assigned('김지우'),assigned('신서현'))
 assert.notEqual(assigned('강서준'),assigned('이서준'))
 assert.deepEqual(inspect(s,plan).issues,[])
})

import {campusCode,profileFor,staffCredentials} from '../public/class/campus.js'
import {schoolWatch} from '../public/class/watch.js'

test('학교 코드와 학년을 검증하고 이전 학교와 새 학교의 계정을 분리한다',async()=>{
 const code='Abc_8-z5'.repeat(4)
 assert.equal(campusCode('https://example.invalid/class/#campus='+code),code)
 assert.equal(campusCode(code),code)
 for(const value of [code+'x','#campus=','#school='+code,'#campus=x#campus='+code])assert.throws(()=>campusCode(value))
 assert.deepEqual(profileFor(' 가상초 ',['2026-4','2026-5','2026-4']),{name:'가상초',groups:['2026-5','2026-4']})
 for(const groups of [[],['2026-0'],['2026-7'],['2026-1x'],['26-1']])assert.throws(()=>profileFor('학교',groups))
 assert.throws(()=>profileFor('  ',['2026-1']))
 const legacy=await staffCredentials({uid:'original'},code)
 const school=await staffCredentials({tenant:true,code},code)
 assert.notEqual(legacy.email,school.email)
 await assert.rejects(staffCredentials({tenant:true,code},'B'.repeat(32)))
})
test('변경 알림은 바뀐 학급만 확인하고 학년 변경 및 나가기 때 기존 구독을 닫는다',async()=>{
 const subscriptions=new Map()
 const watch=schoolWatch({},async()=>({watchDocument(config,target,data,fail){
  subscriptions.set(target.uid,{data,fail})
  return ()=>subscriptions.delete(target.uid)
 }}))
 const targets=['one','two'].map(uid=>({uid,field:'classNoteSubmission',value:'draft'}))
 assert.equal(watch.changes(targets,false,100).size,0)
 await Promise.resolve()
 for(const s of subscriptions.values())s.data('draft')
 for(let i=1;i<100;i++)assert.equal(watch.changes(targets,false,i*2400).size,0)
 subscriptions.get('one').data('saved')
 assert.deepEqual([...watch.changes(targets,false,250000)],['one'])
 subscriptions.get('one').fail()
 assert.equal(watch.changes(targets,false,251000),null)
 watch.changes(targets.slice(1),false,252000)
 assert.ok(!subscriptions.has('one'))
 watch.clear()
 assert.equal(subscriptions.size,0)
})

import {restoreRoom} from '../public/class/cloud.js'
import {createCampus} from '../public/class/campus.js'
import {verifiedCard} from '../public/class/directory.js'
import {makeSigner,sign} from '../public/class/authority.js'

test('기존 5학년 10반 제출본을 중간 저장으로 바꿔도 원래 학년도와 편집 내용이 유지된다',()=>{
 const room={year:'2026',grade:'5',prev:'10'}
 const state={room:{grade:'5',prev:'10'},people:[{name:'가상학생'}]}
 const data={slot:'2026-5-10',state,draft:{state:structuredClone(state),editor:{batch:'작성 중'},id:'same'}}
 restoreRoom(data,room)
 assert.deepEqual(data.state.room,room)
 assert.deepEqual(data.draft.state.room,room)
 assert.equal(data.draft.editor.batch,'작성 중')
 assert.equal(data.draft.id,'same')
 assert.equal(data.draft.state.people[0].name,'가상학생')
 for(const prev of ['1','9','10','11','12']){
  const item={slot:'2024-5-'+prev,state:{room:{grade:'5학년',prev:prev+'반'}}}
  restoreRoom(item,{...room,prev,year:'2024'})
  assert.equal(item.state.room.year,'2024')
  assert.equal(item.state.room.prev,prev)
 }
 for(const wrong of [{year:'2025'},{prev:'1'},{grade:'6'}]){
  const copy=structuredClone(data)
  Object.assign(copy.draft.state.room,wrong)
  assert.throws(()=>restoreRoom(copy,room))
 }
 assert.throws(()=>restoreRoom({...data,slot:'2025-5-10'},room))
})
test('개설 코드가 없거나 임의로 서명한 학교는 등록 및 검색을 허용하지 않는다',async()=>{
 await assert.rejects(createCampus({},'테스트초','123456',['2026-5'],{},()=>assert.fail()),/개설 코드/)
 const {verify,signer}=await makeSigner()
 const {schoolId}=await import('../public/class/directory.js')
 const base={uid:'mock'},id=await schoolId(base)
 const cert={verify,id,name:'테스트초',sig:await sign(signer,['school-cert-v1',id,'테스트초',verify])}
 const card={uid:'mock',tenant:'',cert,gate:'e'.repeat(32),groups:['2026-5']}
 card.sig=await sign(signer,['school-card-v1','school-cert-v1',id,cert.name,verify,card.groups,card.gate,card.tenant,card.uid])
 assert.equal(await verifiedCard(base,card,id),false)
})

import {criteria,axes,mergeMarks,validMarks,captions} from '../public/class/criteria.js'
test('체크와 5단계 분류는 따로 저장하고 숨김·이름 변경·재사용 때 항목 ID를 유지한다',()=>{
 const rubric=criteria()
 assert.equal(rubric.advanced,false)
 assert.equal(axes(rubric).length,0)
 const id='x0123456789abcdef'
 rubric.items.push({id,name:'준비 습관'})
 const p={marks:mergeMarks({}, {['c'+id]:1,['r'+id]:5})}
 assert.deepEqual(captions(rubric,p),['준비 습관'])
 rubric.advanced=true
 assert.deepEqual(captions(rubric,p),['준비 습관 5등급'])
 rubric.items.at(-1).hidden=true
 assert.deepEqual(captions(rubric,p),[])
 Object.assign(rubric.items.at(-1),{hidden:false,name:'과제 수행'})
 assert.deepEqual(captions(rubric,p),['과제 수행 5등급'])
 for(const v of [0,6,-2,1.2,'1'])assert.equal(validMarks({rlife:v}),false)
 assert.throws(()=>criteria({...rubric,items:[...rubric.items,{id:'xabcdef0123456789',name:'과제수행'}]}))
 assert.throws(()=>criteria({items:[{id,name:'<script>'}]}))
})
test('동시 편집한 서로 다른 등급을 병합하고 삭제한 등급은 다시 살리지 않는다',()=>{
 const base=simulatedYear(practiceInit)
 const room={year:'2026',grade:'5',prev:'1'}
 const before=classFile(base,'5학년 1반')
 before.people[0].marks={rlife:1,rsocial:3}
 const edited=structuredClone(before)
 edited.people[0].marks={rlife:4}
 const latest=structuredClone(before)
 latest.people[0].marks.rstudy=5
 const result=applyDelta(latest,roomDelta(before,edited),room)
 assert.deepEqual(result.people[0].marks,{rlife:4,rstudy:5})
})
test('220명에 세부 등급을 적용해 9개 반으로 배정하고 통계·분리·지정·전출을 확인한다',()=>{
 const s=simulatedYear(practiceInit)
 s.criteria=criteria({advanced:true})
 s.rules=[{a:1,b:3,same:false},{a:5,b:6,same:true}]
 s.people[0].fixed=4
 for(const [i,p] of s.people.entries()){
  p.marks={rlife:Math.min(5,Math.floor(i/44)+1),...(i%2?{rstudy:1+i%5}:{})}
 }
 const plan=allocate(s)
 const data=inspect(s,plan)
 assert.equal(plan[1],4)
 assert.notEqual(plan[1],plan[3])
 assert.equal(plan[5],plan[6])
 assert.deepEqual(data.issues,[])
 assert.ok(data.summary.every(g=>g.n===24))
 s.plans=[plan];s.locks=[{}]
 const {sections}=breakdown(s)
 const section=sections.find(x=>x.title.startsWith('세부분류'))
 assert.equal(section.rows.length,18)
 assert.equal(section.rows.slice(0,5).reduce((n,row)=>n+row.at(-2),0),216)
 assert.equal(section.rows[11].at(-2),108)
 assert.equal(section.rows[17].at(-2),216)
 assert.ok(section.rows.slice(0,5).every(r=>r.at(-1)<=4))
 assert.match(dashboard(s),/세부분류 균형/)
 assert.match(printReport(s,'stats'),/생활 습관 · 5등급/)
 assert.doesNotMatch(printReport(s,'all'),/등급/)
})

test('처음 쓰던 학교 연결에는 마스터 승인과 원래 식별번호가 필요하고 새 반 입장은 열리지 않는다',async()=>{
 const {default:issuer}=await import('../public/class/school-issuer.js')
 const {linkOriginal,schoolId,openGate,originalInvitation}=await import('../public/class/directory.js')
 const base={uid:'demo-original',projectId:'demo-connect'},id=await schoolId(base)
 const {signer,verify}=await makeSigner()
 const previous=issuer.verify
 const pending={id,name:'가상기존학교',state:'waiting',existing:true,code:'example-only-private-approval'}
 let card
 const mock=async (url,{method,body})=>{
  if(url.includes('signInWithPassword'))return Response.json({localId:'public',idToken:'demo'})
  if(method==='GET')return Response.json({}, {status:404})
  assert.ok(url.endsWith(':commit'))
  const {update}=JSON.parse(body).writes[0]
  assert.deepEqual(Object.keys(update.fields),['classNoteIndex'])
  assert.ok(!body.includes(pending.code))
  card=JSON.parse(update.fields.classNoteIndex.stringValue)[id]
  return Response.json({writeResults:[{updateTime:'mock'}]})
 }
 try{
  issuer.verify=verify
  await assert.rejects(linkOriginal(base,{signer},{...pending,existing:false},mock))
  await linkOriginal(base,{signer},pending,mock)
  assert.equal(await verifiedCard(base,card,id),true)
  assert.equal(await verifiedCard({...base,uid:'other'},card,id),false)
  for(const patch of [{groups:['2026-5']},{gate:'f'.repeat(32)},{cert:{...card.cert,name:'다른 학교'}},{binding:{}}]){
   assert.equal(await verifiedCard(base,{...card,...patch},id),false)
  }
  await assert.rejects(openGate(base,card,'112233',()=>assert.fail()),/첫 입장/)
  await assert.rejects(originalInvitation(base,{},card,()=>assert.fail()))
  await assert.rejects(originalInvitation(base,{},{...card,removed:true},()=>assert.fail()))
 }finally{issuer.verify=previous}
})

test('함께 배정도 다른 반 이름을 확인하고, 분리와 따로 기억한다',()=>{
 let prompt=''
 assert.throws(()=>confirmOtherClass(['가상라'],[],text=>{prompt=text;return false},'together'),/등록하지 않았/)
 assert.match(prompt,/같은 반/)
 confirmOtherClass(['가상라'],['가상라'],()=>assert.fail('이미 확인한 친구'),'together')
 for(const kind of ['record','grid']){
  const {first}=syncRooms()
  const editor=kind==='record'?{kind,id:1,values:{'f-name':'가상가','f-num':'1','f-together':'가상라'},flags:[]}:
   {kind,rules:[],rows:first.people.map(p=>({uid:p.id,fields:{num:[p.num],name:[p.name],together:p.id===1?['가상라','edit']:['']}}))}
  const draft={state:first,editor},target=kind==='grid'?editor.rows[0]:editor
  target.refs=['가상라']
  const pending=draftRoster(draft)
  assert.match(pending.notice,/조건 확인/)
  assert.deepEqual(pending.state.people[0].togetherRefs||[],[])
  target.withRefs=['가상라']
  const saved=draftRoster(draft)
  assert.equal(saved.notice,'')
  assert.deepEqual(saved.state.people[0].togetherRefs,['가상라'])
 }
})
test('함께 조건은 수합 대기 후 양쪽에서 적어도 한 쌍만 만들고 상대 반에 분리와 구분해 알린다',()=>{
 const {grade,first,second}=syncRooms()
 first.people[0].togetherRefs=['가상라']
 const waiting=mergeSubmissions(practiceInit(),[first]).state
 const [pending]=resolveApart(waiting,false)
 assert.ok(pending.same)
 assert.deepEqual(pending.matches,[])
 const rooms=[first,second].map(state=>({state,room:state.room}))
 assert.deepEqual(separationNotices(grade.source,rooms).get('2'),[])
 const received=separationNotices(grade.source,rooms,true).get('2')
 assert.deepEqual(receivedPeers(received,second.people[0]),['1반 1번 가상가'])
 assert.deepEqual(receivedPeers(received,second.people[1]),[])
 second.people[0].togetherRefs=['가상가']
 for(const parts of [[first,second],[second,first]]){
  const s=mergeSubmissions(practiceInit(),parts).state
  assert.equal(s.rules.length,1)
  assert.ok(s.rules[0].same&&s.rules[0].fromClass)
  s.k=2
  const plan=allocate(s)
  assert.equal(plan[1],plan[4])
  removeRule(s,0)
  assert.ok(s.people.every(p=>!p.togetherRefs?.length))
 }
})
test('엑셀 함께 열은 타 반 이름을 보관하며 동명이인은 부장이 선택할 때까지 보류한다',()=>{
 const {first,second,grade}=syncRooms()
 const rows=[...first.people,...second.people].map((p,i)=>({...p,together:i?'':'가상라'}))
 const partial=importClassRows([],[],rows.slice(0,3),0,2,true)
 assert.deepEqual(partial.people[0].togetherRefs,['가상라'])
 const full=importClassRows([],[],rows,0,2)
 assert.deepEqual(full.rules,[{a:1,b:4,same:true,fromClass:true}])
 grade.people[0].togetherRefs=['가상라']
 grade.people.push({...grade.people[3],id:7,prev:'3',roomKey:'2026-5-3'})
 const [pending]=resolveApart(grade)
 assert.deepEqual(pending.matches,[4,7])
 assert.ok(pending.same)
 assert.equal(grade.rules.length,0)
 chooseReference(grade,pending,7)
 assert.deepEqual(grade.people[0].togetherRefs,['3반 1번'])
 assert.ok(grade.rules[0].same)
})
import {requiresHead} from '../public/class/engine.js'
const leadId='x1234567890abcdef',leadMark={['c'+leadId]:1}
const leadRubric=(name='부장님 반 필수조건',hidden=false)=>criteria({items:[{name,id:leadId,hidden}]})
test('부장님 반 필수 체크만 강제하고 비슷한 문구, 숨긴 항목, 등급, 체크 해제는 일반 조건으로 둔다',()=>{
 const {grade}=syncRooms(),p=grade.people[0]
 p.marks=leadMark
 for(const label of ['부장님 반 필수조건','부장반','부장님반(필수)','부장교사 반 배정 필수']){
  grade.criteria=leadRubric(label)
  assert.equal(requiresHead(grade,p),true)
 }
 for(const config of [leadRubric('부장님 반 제외'),leadRubric('부장반 추천'),leadRubric('부장반',true),{...leadRubric(),advanced:true}]){
  grade.criteria=config
  assert.equal(requiresHead(grade,p),false)
 }
 grade.criteria=leadRubric()
 p.marks={}
 assert.equal(requiresHead(grade,p),false)
})
test('부장님 반 필수 학생과 다른 반 친구가 함께 배정되고, 새 안과 재배정·맞교환에서도 지정이 유지된다',()=>{
 const {grade}=syncRooms(),p=grade.people[0]
 grade.criteria=leadRubric()
 grade.balance.tags=false
 p.marks=leadMark
 p.togetherRefs=['가상라']
 resolveApart(grade)
 assert.throws(()=>allocate(grade),/부장님 반을 먼저 선택/)
 for(const head of [1,2,1,2]){
  grade.head=head
  const plan=allocate(grade)
  assert.equal(plan[1],head)
  assert.equal(plan[4],head)
  assert.ok(!p.fixed)
  const other=3-head
  const partner=grade.people.find(q=>plan[q.id]===other)
  grade.plans=[plan];grade.locks=[{}]
  assert.ok(inspect(grade,{...plan,1:other}).issues.some(v=>v.includes('지정 반')))
  assert.throws(()=>editPlacement(grade,1,other,partner.id))
  assert.throws(()=>rebalance(grade,plan,{},1,other))
 }
 p.fixed=1
 assert.throws(()=>allocate(grade),/지정 반.*부장님 반/)
})
test('수합 뒤 담임의 필수 체크가 예전 이동 고정보다 앞서고, 부장의 직접 지정도 담임 수정 후 유지된다',()=>{
 const {grade,first}=syncRooms()
 grade.criteria=first.criteria=leadRubric()
 grade.head=2
 grade.plans=[{1:1,2:1,3:1,4:2,5:2,6:2}];grade.locks=[{1:1}]
 first.people[0].marks=leadMark
 first.people[0].togetherRefs=['가상라']
 const next=reconcileGrade(grade,[{state:first,room:first.room,revision:'added'}])
 assert.equal(next.plans[0][1],2)
 assert.equal(next.plans[0][4],2)
 assert.ok(!next.locks[0][1])
 assert.equal(grade.locks[0][1],1)
 next.people[1].lead=true;next.people[1].fixed=2
 first.people[1].note='가상 수정'
 const again=reconcileGrade(next,[{state:first,room:first.room,revision:'note'}])
 assert.ok(again.people[1].lead)
 assert.equal(again.plans[0][2],2)
})

import {boardRows} from '../public/class/engine.js'
test('실시간 전출 표시와 해제, 임의 좌석과 모든 카드 정렬에서 전출은 마지막이다',()=>{
 const s=manualFixture()
 const group=s.people.filter(p=>s.plans[0][p.id]===5)
 group[0].tags=['out']
 group[0].name='가상가'
 s.seats={0:{[group[0].id]:1}}
 for(const mode of ['number','name','prev']){
  const last=boardRows(s,group,mode).at(-1)
  assert.equal(last.p.id,group[0].id)
  assert.equal(last.no,24)
 }
 s.balance.ignoreOut=false
 group[1].tags=['out']
 const result=boardRows(s,group)
 assert.deepEqual(result.slice(-2).map(r=>r.no),[23,24])
 assert.equal(result.filter(r=>r.p.tags.includes('out')).length,2)
 assert.ok(result.slice(-2).every(r=>r.p.tags.includes('out')))
 group[0].tags=[]
 assert.equal(boardRows(s,group)[0].p.id,group[0].id)
 assert.deepEqual(s.seats,{0:{[group[0].id]:1}})
})

test('새 번호는 출신 반과 저장된 자리보다 가나다순을 우선하고 전출 변경과 동명이인을 처리한다',()=>{
 const student=(id,name,prev,num,out=false)=>({id,name,prev:String(prev),num:String(num),tags:out?['out']:[]})
 const people=[student(1,'하가상',1,1),student(2,'가가상',10,4),student(3,'다가상',5,2),
  student(4,'나가상',3,2),student(5,'가가상',2,5),student(6,'가가상',2,1),student(7,'가가람',1,2,true)]
 const s={active:0,seats:{0:{1:1,5:2,7:3}},balance:{ignoreOut:true}}
 const order=(mode,group=people)=>boardRows(s,group,mode).map(({p,no})=>[p.id,no])
 const sorted=[[6,1],[5,2],[2,3],[4,4],[3,5],[1,6],[7,7]]
 assert.deepEqual(order('number'),sorted)
 assert.deepEqual(order('name',[...people].reverse()),sorted)
 assert.deepEqual(order('prev').sort((a,b)=>a[1]-b[1]),sorted)
 people[6].tags=[]
 assert.deepEqual(order('number')[0],[7,1])
 people[0].name='가가가'
 assert.deepEqual(order('number')[0],[1,1])
 people[0].tags=['out']
 assert.deepEqual(order('number').at(-1),[1,7])
})

test('전출 별도 계산과 과거에 저장된 25번에 관계없이 새 번호는 1부터 마지막까지 이어진다',()=>{
 for(const count of [0,1,5,22,23,24,25,29,30,31,59]){
  for(const ignoreOut of [false,true]){
   const out={id:1,name:'가상가',tags:['out']}
   const regular=Array.from({length:count},(_,i)=>({id:i+2,name:'가상나'+(count-i),tags:[]}))
   const group=[out,...regular]
   const state={balance:{ignoreOut},active:0,seats:{0:{1:25}}}
   const rows=rosterNumbers(state,group)
   assert.deepEqual(rows.map(r=>r.no),Array.from({length:count+1},(_,i)=>i+1))
   assert.deepEqual(rows.at(-1),{p:out,no:count+1})
   assert.equal(group[0],out)
  }
 }
})

test('학생 카드의 성별 배경, 생활지도 색상, 조건을 숨긴 경우와 미입력을 구분한다',async()=>{
 const {nameBadge}=await import('../public/class/card-labels.js')
 const p={name:'가상<학생>',sex:'여',tags:['high']}
 assert.match(nameBadge(p),/girl care-high/)
 assert.match(nameBadge(p),/생활지도 필요 상/)
 assert.doesNotMatch(nameBadge(p),/<학생>/)
 assert.doesNotMatch(nameBadge(p,false),/care-high|생활지도/)
 assert.match(nameBadge({...p,sex:'남',tags:['mid']}),/boy care-mid/)
 assert.match(nameBadge({...p,sex:'',tags:[]}),/unknown.*성별 미입력/)
})
test('줄인 태그에 전체 명칭과 숨은 항목, 이름, 등급을 안전하게 표시한다',async()=>{
 const {shortFlags}=await import('../public/class/card-labels.js')
 const p={id:1,tags:['high','special','model'],marks:{rlife:3}}
 const state={criteria:{advanced:true},rules:[{a:1,b:2,same:true}]}
 const result=shortFlags(state,p,0,()=>({name:'가상"친구'}))
 assert.match(result,/data-tag-tip="특수교육 대상  \/  모범 행동  \/  생활 습관 3등급  \/  함께 · 가상&quot;친구"/)
 assert.equal(result.match(/class="short-tag /g).length,2)
 assert.doesNotMatch(result,/생활지도 필요 상/)
})
test('기존 생활 지원 집중·일반과 생활지도 필요 상·중은 같은 특성으로 불러온다',async()=>{
 const {keyOf,flags}=await import('../public/class/engine.js')
 for(const [key,old,now] of [['high','생활 지원 집중','생활지도 필요 상'],['mid','생활 지원 일반','생활지도 필요 중']]){
  for(const header of [old,now]){
   assert.equal(keyOf(header),key)
   assert.deepEqual(flags(k=>k==='labels'?header:''),[key])
  }
 }
})
test('기본 균형 조건과 학생 특성 추천을 각각 표시하고 새 안에 이어받는다',async()=>{
 const {balanceChecks,defaultBalance,traitChecklist}=await import('../public/class/balance-options.js')
 const form=balanceChecks(defaultBalance)
 assert.equal(form.match(/checked/g).length,5)
 assert.equal(form.match(/\(추천\)/g).length,5)
 assert.doesNotMatch(form,/data-balance="tags"/)
 const grade=traitChecklist()
 assert.equal(grade.match(/checked/g).length,9)
 assert.equal(grade.match(/\(추천\)/g).length,6)
 const variant=traitChecklist({traits:['special','out','high']},{...defaultBalance,traits:['high']})
 assert.match(variant,/value="high" checked/)
 assert.match(variant,/value="special"/)
 assert.doesNotMatch(variant,/value="special" checked|value="out"|value="mid"/)
 assert.doesNotMatch(form,/data-balance="score" checked/)
 const saved=balanceChecks({...defaultBalance,score:true,names:false},true)
 assert.match(saved,/data-variant="score" checked/)
 assert.doesNotMatch(saved,/data-variant="names" checked/)
 assert.ok(defaultBalance.names)
})

test('학년별 특성 설정은 비어 있는 선택과 이전 저장본을 구별한다',async()=>{
 const {criteria}=await import('../public/class/criteria.js')
 const {inputTraits,distributedTraits,inputField}=await import('../public/class/traits.js')
 const original=criteria()
 assert.equal(inputTraits(original).length,9)
 assert.equal(original.traits,undefined)
 assert.deepEqual(distributedTraits(original,{tags:false,sport:'even'}),['soccer','volley'])
 const none=criteria({traits:[]})
 assert.deepEqual(inputTraits(none),[])
 assert.deepEqual(distributedTraits(none,{tags:true,sport:'team'}),[])
 assert.equal(inputField(none,'labels'),false)
 const chosen=criteria(JSON.parse(JSON.stringify({...original,traits:['mid','special','out']})))
 assert.deepEqual(inputTraits(chosen),['special','mid','out'])
 assert.deepEqual(distributedTraits(chosen,{traits:['mid','high','out']}),['mid'])
 assert.deepEqual(['name','life','sport','mid','high','labels'].filter(key=>inputField(chosen,key)),['name','life','mid','labels'])
 for(const traits of [['high','high'],['unknown'],'special'])assert.throws(()=>criteria({traits}),/학생 특성/)
})
test('담임은 선택한 특성만 편집하고 숨긴 값과 전출 처리는 유지한다',async()=>{
 const {editTags,visibleTags}=await import('../public/class/traits.js')
 const {quickRows}=await import('../public/class/quick-entry.js')
 const {nameBadge,shortFlags}=await import('../public/class/card-labels.js')
 const rubric={traits:['special','mid']}
 const previous=['high','special','multi','out']
 assert.deepEqual(visibleTags(rubric,previous),['special'])
 assert.deepEqual(editTags(rubric,previous,['special']),previous)
 assert.deepEqual(editTags(rubric,previous,[]),['high','multi','out'])
 assert.deepEqual(editTags(rubric,previous,['mid']),['multi','out','mid'])
 const row=quickRows('이름\t다문화\t특수교육 대상\t생활지도 필요 상\t생활지도 필요 중\n가상가\tO\tO\tO\tO','name',{},rubric)[0]
 assert.deepEqual(row.tags,['special','mid'])
 const p={id:1,name:'가상가',tags:previous}
 assert.doesNotMatch(nameBadge(p,true,rubric),/care-high|생활지도/)
 const html=shortFlags({criteria:rubric,rules:[]},p,0)
 assert.match(html,/특수교육 대상/)
 assert.doesNotMatch(html,/다문화|전출/)
})
test('체크한 항목만 분산하고 해제한 운동부 조건은 배정과 점검에서 제외한다',async()=>{
 const {breakdown}=await import('../public/class/reports.js')
 const s=fixture(3,72,0)
 s.rules=[]
 s.locks=[{}];s.active=0
 s.people.forEach((p,i)=>{p.tags=i<12?['special','soccer']:['soccer'];p.fixed=0})
 Object.assign(s.balance,{prev:false,sex:false,names:false,past:false,score:false,sport:'team'})
 s.criteria={traits:['special']}
 s.plans=[allocate(s)]
 assert.deepEqual(inspect(s,s.plans[0]).issues,[])
 const rows=()=>breakdown(s).sections.find(x=>x.title==='학생 특성')?.rows
 assert.deepEqual(rows(),[['특수교육 대상',4,4,4,12,0]])
 s.criteria.traits=[]
 assert.equal(rows(),undefined)
 s.criteria.traits=['soccer']
 assert.throws(()=>allocate(s),/같은 종목/)
 s.balance.traits=[]
 assert.deepEqual(inspect(s,allocate(s)).issues,[])
})

test('빠른 입력의 학년 추가 항목은 붙여넣기·중간 저장·양방향 수정에서 체크와 해제를 보존한다',()=>{
 const id='x00000000000000ac',key='c'+id
 const state=draftClass()
 state.criteria=criteria({items:[{id,name:'독서 동아리'}],traits:[]})
 const paste='이름\t독서동아리\n가상가\t○\n가상나\tX'
 const entries=quickRows(paste,'name',state.room,state.criteria)
 assert.deepEqual(entries.map(v=>v.marks),[{[key]:1},{[key]:0}])
 const grid={kind:'grid',rules:[],rows:[],batch:paste}
 const before=draftRoster({state,editor:grid}).state
 assert.deepEqual(before.people.map(p=>captions(state.criteria,p)),[['독서 동아리'],[]])
 const editor={kind:'grid',rules:[],rows:before.people.map(p=>({uid:p.id,fields:{num:[p.num],name:[p.name]},marks:p.marks,tags:[]}))}
 const after=structuredClone(before)
 after.people[0].marks={}
 after.people[1].marks={[key]:1}
 const updated=alignDraft({state:before,editor},before,after,state.room)
 assert.deepEqual(draftRoster(updated).state.people.map(p=>p.marks),[{}, {[key]:1}])
 const advanced={...state.criteria,advanced:true}
 assert.equal(quickRows('이름\t독서 동아리 등급\n가상가\t4등급','name',{},advanced)[0].marks['r'+id],4)
 assert.throws(()=>quickRows('이름\t독서 동아리\n가상가\t6','name',{},advanced),/1~5/)
})

test('학년에서 선택한 추가 특성으로만 분산하고 통계와 인쇄에는 숨긴 항목을 표시하지 않는다',async()=>{
 const {dimensions}=await import('../public/class/criteria.js')
 const s=fixture(3,72,0)
 const id='x00000000000000ab',hidden='x00000000000000ac'
 s.criteria=criteria({items:[{id,name:'학급 임원'},{id:hidden,name:'숨긴 항목',hidden:true}],traits:[]})
 s.people.forEach((p,i)=>{p.grade='5';p.marks={['c'+hidden]:1,...(i<12?{['c'+id]:1}:{})};p.fixed=0})
 s.balance={cap:24,tags:false,sport:'none',ignoreOut:true}
 s.rules=[]
 s.locks=[{}];s.active=0;s.plans=[allocate(s)]
 assert.deepEqual(dimensions(s.criteria,s.people,s.balance).map(v=>v.key),['c'+id])
 const data=breakdown(s).sections.find(v=>v.title==='추가 분류 항목')
 assert.deepEqual(data.rows,[['학급 임원',4,4,4,12,0]])
 assert.match(printReport(s,'stats'),/학급 임원/)
 assert.doesNotMatch(dashboard(s),/숨긴 항목/)
 s.balance.omitAxes=[id]
 assert.deepEqual(dimensions(s.criteria,s.people,s.balance),[])
})

test('외국어 이름 1번은 글자와 부장의 개별 선택을 따르고 전출은 뒤로 보낸다',async()=>{
 const {foreignScript}=await import('../public/class/engine.js')
 for(const text of ['ALIX','Álex','Мира','あき','东海','가상A'])assert.equal(foreignScript(text),true)
 for(const text of ['가상 01','가-상·나','가상'.normalize('NFD'),'123','가상(2)'])assert.equal(foreignScript(text),false)
 const people=['가상가','ZED','AMY','가상나','가상A','ALEX','AMY'].map((name,i)=>({
  id:i+1,name,prev:i===2?'2':'1',num:String(i+1),tags:i===5?['out']:i===0?['multi']:[]
 }))
 const s={balance:{ignoreOut:true}}
 const ids=(mode='number')=>boardRows(s,people,mode).map(({p,no})=>[p.id,no])
 const before=ids()
 assert.equal(before[0][0],1)
 s.nameNumbering={first:true,overrides:{4:true,5:false}}
 const after=ids()
 assert.deepEqual(after,[[4,1],[7,2],[3,3],[2,4],[1,5],[5,6],[6,7]])
 assert.deepEqual(ids('name').map(([id])=>id),before.map(([id])=>id))
 for(const key of ['prev','name'])assert.deepEqual(ids(key).sort((a,b)=>a[1]-b[1]),after)
 people[5].tags=[]
 assert.equal(ids()[1][0],6)
 people[5].tags=['out']
 s.nameNumbering.first=false
 assert.deepEqual(ids(),before)
})

test('담임 반 재수합 시 수동 번호 선택은 일치한 학생만 따라가고 담임 파일로 복사되지 않는다',()=>{
 const s=fixture()
 s.people.forEach(p=>p.grade='5')
 s.nameNumbering={first:true,overrides:{1:true,2:true,23:false}}
 const file=classFile(s,'5학년 1반')
 assert.equal(file.nameNumbering,undefined)
 file.people[1].name='변경된가상'
 const {state}=mergeSubmissions(s,[file])
 const p=state.people.find(q=>q.prev==='1'&&q.num==='1')
 assert.notEqual(p.id,1)
 assert.deepEqual(state.nameNumbering.overrides,{[p.id]:true,23:false})
})

test('한글로 적은 이름도 담임의 명시적인 응답을 사용하고, 부장 선택과 전출 처리가 우선한다',()=>{
 const s={balance:{ignoreOut:true},people:['가상가','가상하','가상다','가상나','가상라','가상A'].map((name,i)=>({
  id:i+1,name,num:String(i+1),prev:'1',tags:i===4?['multi','out']:['multi'],numberFirst:[undefined,true,true,false,true,false][i]
 }))}
 const order=()=>rosterNumbers(s,s.people).map(({p})=>p.id)
 const normal=order()
 s.nameNumbering={first:true}
 assert.deepEqual(order(),[3,2,1,4,6,5])
 s.nameNumbering.overrides={2:false,4:true,5:true}
 assert.deepEqual(order(),[4,3,1,2,6,5])
 s.nameNumbering.first=false
 assert.deepEqual(order(),normal)
 s.nameNumbering={first:true}
 s.people[2].tags=[]
 assert.equal(order()[0],2)
 s.criteria={traits:['out']}
 assert.deepEqual(order(),[6,1,4,3,2,5])
})

test('빠른 입력·학생 수정의 새 번호 응답이 중간 저장, 수합, 다시 읽기와 해제를 거친다',()=>{
 const {first,grade}=syncRooms()
 const editor={kind:'grid',rules:[],rows:first.people.map(p=>({uid:p.id,fields:{name:[p.name],num:[p.num]},tags:['multi'],numberFirst:p.id===3?null:p.id===2}))}
 const next=draftRoster({state:first,editor}).state
 assert.deepEqual(next.people.map(p=>p.numberFirst),[false,true,null])
 const delta=roomDelta(first,next)
 assert.match(delta.summary,/새 번호 순서/)
 const saved=applyDelta(first,delta,first.room)
 const restored=alignDraft({state:first,editor},first,saved,first.room)
 assert.deepEqual(draftRoster(restored).state.people.map(p=>p.numberFirst),[false,true,null])
 const changes=state=>[{room:first.room,state,revision:'next'}]
 const merged=reconcileGrade(grade,changes(saved))
 const target=merged.people[1]
 merged.nameNumbering={first:true,overrides:{[target.id]:false}}
 assert.deepEqual(projectRoom(merged,first.room).people.map(p=>p.numberFirst),[false,true,null])
 const record={kind:'record',id:2,values:{'f-name':target.name,'f-num':'2'},flags:['multi'],numberFirst:false}
 const revised=draftRoster({state:saved,editor:record}).state
 assert.equal(revised.people[1].numberFirst,false)
 const updated=reconcileGrade(merged,changes(revised))
 assert.deepEqual(updated.nameNumbering,merged.nameNumbering)
 assert.equal(updated.people[1].numberFirst,false)
 record.flags=[]
 assert.equal(draftRoster({state:saved,editor:record}).state.people[1].numberFirst,undefined)
})
