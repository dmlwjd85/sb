import {test} from 'node:test'
import assert from 'node:assert/strict'
import {detect,grid,hasSlots,prepare,put,roomOf,rosters} from '../public/class/template-map.js'
import {labelProposal,rosterTitle,withLabels,checkSelection} from '../public/class/template-labels.js'
import {renameReferences} from '../public/class/template-xml.js'
import {batchOutput,completedName,defaultScope,singleOutput} from '../public/class/template-batch.js'
import {openTemplate,maxFile} from '../public/class/template-file.js'
import {layout,checkBlank} from '../public/class/template-library.js'
import * as codec from './form-codec.js'

function sample(){
 const people=Array.from({length:6},(_,i)=>({
  id:'id'+i,name:'가상'+i,prev:String(1+Math.floor(i/3)),num:String(i%3+1),grade:'5',
  sex:i%2?'남':'여',tags:i===0?['model','out']:[],note:'가상메모',score:96,rank:i%3+1
 }))
 return {people,active:0,k:2,plans:[Object.fromEntries(people.map((p,i)=>[p.id,i%2+1]))],balance:{cap:24,ignoreOut:true}}
}
function sheet(name,headers=['성명','성별','기존 반','기존 번호','진급 반','새 번호','지도 참고사항'],n=30){
 const g=grid(name,true)
 put(g,1,1,'진급 반 기준',true,1,headers.length)
 headers.forEach((v,i)=>put(g,4,i+1,v))
 for(let r=5;r<5+n;r++)put(g,r,1,'')
 put(g,5+n,1,'합계')
 return g
}
function opts(g){
 const a=detect(g,'양식',2027)
 const o={...a,year:2027,grade:5,nextGrade:6,scope:'all',keys:a.cols.map(c=>c.key)}
 return {...o,slots:hasSlots(g,o)}
}
const plan=(s,g,extra={},grids=[g])=>prepare(s,{grids,base:'양식'},g,{...opts(g),...extra})
test('두 단계 제목의 기존·진급 학년도 및 세로 병합을 구분한다',()=>{
 const g=sheet('5-10',['학년','반','번호','학년','반','번호',''])
 put(g,3,1,'2026학년도',true,1,3)
 put(g,3,4,'2027학년도',true,1,3)
 put(g,3,7,'성 명',true,2)
 const o=opts(g)
 assert.deepEqual([o.header,o.first,o.end,roomOf(g)],[4,5,34,10])
 assert.deepEqual(o.keys,['grade','prev','oldNo','nextGrade','room','no','name'])
 assert.deepEqual(plan(sample(),g).jobs[0].preview[0].line,[5,1,3,6,1,1,'가상2'])
})
test('열 순서를 따르고 알 수 없는 열과 점수·순위는 직접 고르기 전까지 제외한다',()=>{
 const g=sheet('명단',['성 별','연락처','학생 이름','점수','학급 순위','구반','새 번호','비고'])
 assert.deepEqual(opts(g).keys,['sex','skip','name','skip','skip','prev','no','remark'])
 const s=sample(),before=structuredClone(s)
 const j=plan(s,g).jobs[0]
 assert.equal(j.edits.length,30)
 assert.deepEqual(j.preview.find(x=>x.red).line,['여','가상0',1,3,'전출 예정'])
 assert.equal(plan(s,g,{notes:true,traits:true}).jobs[0].preview.find(x=>x.red).line.at(-1),'전출 예정 · 모범 행동 · 가상메모')
 assert.deepEqual(s,before)
})
test('번호가 미리 적힌 양식도 일반 학생 2명 다음인 3번에 전출 학생을 쓴다',()=>{
 const g=sheet('1반')
 for(let i=1;i<=30;i++)put(g,i+4,6,i)
 assert.equal(opts(g).slots,true)
 const s=sample(),j=plan(s,g,{scope:'1'})
 assert.deepEqual(j.jobs[0].preview.map(x=>x.r),[5,6,7])
 assert.equal(j.changed,0)
 put(g,7,6,'2')
 assert.throws(()=>plan(s,g,{scope:'1'}),/번호를 확인/)
 assert.equal(plan(s,g,{scope:'1',slots:false}).count,3)
})
test('기존 반별 파일과 진급 반별 파일에 각자 올바른 반 명단을 배치한다',()=>{
 const s=sample(),g=sheet('표 1')
 for(const base of ['old','next']){
  const result=plan(s,g,{scope:'bundle',base})
  assert.equal(result.jobs.length,2)
  const rows=rosters(s,base)
  for(const [i,j] of result.jobs.entries()){
   assert.equal(j.room,i+1)
   assert.deepEqual(j.preview.map(x=>x.line[0]),rows[i].people.map(e=>e.p.name))
  }
 }
})
test('반별 시트 연결은 순서가 달라도 인식하고 누락·중복·불일치는 막는다',()=>{
 const s=sample(),a=sheet('1반'),b=sheet('2반'),auto={scope:'auto'}
 const result=plan(s,b,auto,[b,a])
 assert.deepEqual(result.jobs.map(j=>j.grid.name),['1반','2반'])
 assert.equal(result.count,6)
 assert.throws(()=>plan(s,a,auto,[a]),/일치하지/)
 assert.throws(()=>plan(s,a,auto,[a,b,sheet('2반')]),/일치하지/)
 put(b,4,2,'미확인')
 assert.throws(()=>plan(s,a,auto,[a,b]),/열 구성/)
 const keys=opts(a).keys
 put(a,4,2,'다른 항목')
 assert.throws(()=>plan(s,a,{...auto,keys},[a,b]),/열 제목/)
})
test('표 제목과 범위의 오인식은 수동 연결로 고칠 수 있다',()=>{
 const g=sheet('반',['제출 대상','학생명부 번호','성별'])
 const s=sample()
 assert.throws(()=>plan(s,g),/성명/)
 assert.equal(plan(s,g,{keys:['name','seq','sex']}).count,6)
 assert.throws(()=>plan(s,g,{keys:['name','name','sex']}),/여러 열/)
 assert.throws(()=>plan(s,g,{first:4}),/제목 줄/)
 assert.throws(()=>plan(s,g,{end:5001}),/마지막 줄/)
})
test('빈 줄이 부족하거나 보호·수식·병합 칸이면 작성하지 않고 기존 값은 따로 센다',()=>{
 const s=sample(),g=sheet('명단')
 assert.throws(()=>plan(s,sheet('짧은 표',undefined,3)),/3줄이 더/)
 put(g,5,1,'기존값')
 assert.equal(plan(s,g).changed,1)
 put(g,5,2,'',true)
 assert.throws(()=>plan(s,g),/5행 2열/)
 put(g,5,2,'',false,1,2)
 assert.throws(()=>plan(s,g),/병합/)
 g.protected=true
 assert.throws(()=>plan(s,g),/보호된 시트/)
})
test('제목만 있는 엑셀과 칸이 빠진 한글 표는 서로 다르게 처리한다',()=>{
 const g=grid('제목만',true)
 put(g,1,1,'이름')
 assert.equal(opts(g).end,31)
 assert.equal(plan(sample(),g).count,6)
 g.expandable=false
 put(g,7,1,'')
 assert.throws(()=>plan(sample(),g),/2행 1열/)
})
test('한글 압축과 한글 파일명 ZIP, HWPX mimetype이 보존된다',()=>{
 const bytes=new TextEncoder().encode('가상자료'.repeat(10000))
 const mime=new TextEncoder().encode('application/hwp+zip')
 const zip=codec.pack({'1반_명단.hwpx':bytes,mimetype:mime})
 assert.equal(zip[8],0)
 assert.equal(new TextDecoder().decode(zip.subarray(30,38)),'mimetype')
 assert.deepEqual(codec.unpack(zip)['1반_명단.hwpx'],bytes)
 assert.deepEqual(codec.inflate(codec.deflate(bytes)),bytes)
})
test('잘못된 형식, 크기 초과, 외부 연결이나 매크로가 있는 파일은 거부한다',()=>{
 const open=(name,bytes)=>openTemplate(null,codec,name,bytes)
 assert.throws(()=>open('문서.pdf',new Uint8Array()),/한글/)
 assert.throws(()=>open('문서.xlsx',{length:maxFile+1}),/20MB/)
 assert.throws(()=>open('오류.xlsx',new Uint8Array(3)),/편집/)
 for(const entry of ['xl/externalLinks/externalLink1.xml','xl/vbaProject.bin']){
  assert.throws(()=>open('문서.xlsx',codec.pack({[entry]:new Uint8Array(3)})),/외부 데이터/)
 }
})

test('보관함에는 표와 열 설정만 남기고 미리보기·학년도·메모·특성·덮어쓰기 확인은 제외한다',()=>{
 const g=sheet('1반')
 const map=layout(0,{...opts(g),slots:true,scope:'bundle',notes:true,traits:true,people:sample().people,overwrite:true})
 assert.deepEqual(map,{sheet:0,base:'next',scope:'bundle',header:4,first:5,end:34,slots:true,
  keys:['name','sex','prev','oldNo','room','no','remark']})
 assert.throws(()=>layout(1,{...map,keys:['name','name']}),/중복/)
 assert.throws(()=>layout(1,{...map,keys:['name','unknown']}),/확인/)
 assert.throws(()=>layout(1,{...map,scope:'13'}),/확인/)
 assert.throws(()=>layout(1,{...map,first:4}),/확인/)
})
test('학교에 등록할 원본은 다른 반과 사용하지 않는 마지막 행까지 성명 칸을 검사한다',()=>{
 const a=sheet('1반'),b=sheet('2반')
 const doc={base:'명단',grids:[a,b]}
 const map=layout(0,{...opts(a),scope:'auto'})
 assert.doesNotThrow(()=>checkBlank(doc,map,2027))
 put(b,34,1,'가상예시')
 assert.throws(()=>checkBlank(doc,map,2027),/2반의 34행 성명/)
 put(a,4,1,'직접 연결')
 put(a,6,1,'가상예시')
 assert.throws(()=>checkBlank(doc,map,2027),/1반의 6행 성명/)
})

test('제목과 열 순서가 다른 100가지 가상 양식에서 이름·성별과 기존/진급 학적을 구분한다',()=>{
 const names=['성 명','학생 이름','학생성명','이름(필수)','아동명','학생 성함(한글)','성명(한글)','한글 성명','학생명','Student Name']
 const sex=['성별','남/여','남녀','남녀 구분','성 별(남,여)','성별 (남/여)','남/녀','성구분','학생 성별','Gender']
 const s=sample()
 for(const [i,name] of names.entries())for(const [j,gender] of sex.entries()){
  const list=[[name,'name'],[gender,'sex'],['기존 학급 번호','oldNo'],['현재 반','prev'],['진급후 반','room'],['새 출석번호','no'],['연락처','skip'],['학급 순위','skip'],['점수','skip']]
  list.push(...list.splice(0,(i*3+j)%list.length))
  const g=sheet('진급 명단',list.map(v=>v[0]))
  const o=opts(g)
  assert.deepEqual(o.keys,list.map(v=>v[1]))
  const rows=plan(s,g).jobs[0].preview
  assert.equal(rows.length,6)
  const vals=Object.fromEntries(o.keys.filter(k=>k!=='skip').map((k,n)=>[k,rows.find(x=>x.red).line[n]]))
  assert.deepEqual(vals,{name:'가상0',sex:'여',oldNo:1,prev:1,room:1,no:3})
 }
})
test('번호가 적힌 한 반 양식은 반마다 채우고 반 이름이나 시트 구성이 분명하면 해당 반에 맞춘다',()=>{
 const s=sample(),g=sheet('명단')
 const scope=(base,slots,space=30)=>defaultScope(s,{grids:[g],base},g,'next',space,slots)
 assert.equal(scope('전체',false),'all')
 assert.equal(scope('명단',true),'bundle')
 assert.equal(scope('명단',false,3),'bundle')
 assert.equal(scope('학생_2반',false),'2')
 assert.equal(scope('학생_3반',false),'')
 const a=sheet('1반'),b=sheet('2반')
 assert.equal(defaultScope(s,{grids:[b,a],base:'한 학년'},a,'next',30,false),'auto')
})
test('여러 양식의 ZIP은 원본 이름이 같아도 보존하고 실패한 양식의 일부 반과 미확인 덮어쓰기는 제외한다',async()=>{
 const s=sample(),g=sheet('명단')
 const entry=(scope='all')=>({ready:true,options:{...opts(g),sheet:0,scope}})
 const entries=[entry(),entry(),entry('bundle'),entry('bundle'),entry(),{ready:false}]
 const doc=item=>{
  const data=sheet('명단')
  if(item===entries[4])put(data,5,1,'이미 있는 값')
  return {base:'동일',ext:'xlsx',grids:[data],write(jobs){
   if(item===entries[2]&&jobs[0].room===2)throw Error('2반 작성 실패')
   return new Uint8Array([jobs[0].preview.length])
  }}
 }
 const out=await batchOutput(s,entries,doc,codec,()=>{})
 assert.equal(out.completed,3)
 assert.equal(out.failures.length,2)
 const files=codec.unpack(out.bytes)
 assert.deepEqual(Object.keys(files),['01_동일_전체_작성완료 (2학급 안).xlsx','02_동일_전체_작성완료 (2학급 안).xlsx','04_1반_동일 (2학급 안).xlsx','04_2반_동일 (2학급 안).xlsx'])
 assert.deepEqual(Object.values(files).map(b=>b[0]),[6,6,3,3])
})

test('공통 파일명은 이전·진급 기준에 맞는 학년도, 학년, 학급 수를 넣고 학년도와 학년을 구분한다',()=>{
 const o={year:2027,base:'old',grade:5,nextGrade:6}
 const name='2026학년도 진급학년 편성 자료_25년 학급기준 ㅇ학년 ㅇ학급'
 assert.equal(rosterTitle(name,o,0,10),'2027학년도 진급학년 편성 자료_26년 학급기준 5학년 10학급')
 o.base='next'
 assert.equal(rosterTitle(name,o,0,9),'2027학년도 진급학년 편성 자료_27년 학급기준 6학년 9학급')
 for(const text of ['0학년 1반','ㅇ학년1반','○학년 ○반','00학년 00반','０학년 ０반','5학년 1반']){
  assert.equal(rosterTitle(text,o,1,9),'6학년 1반',text)
 }
 for(const text of ['학년 반','학생 명렬표','진급학년 편성 자료','6학년1반','2027학년도'])assert.equal(rosterTitle(text,o,1,9),text)
 assert.equal(rosterTitle('2026 반편성내역(  학년  반)',o,9,9),'2027 반편성내역(6학년 9반)')
})

test('작성할 시트만 제안하고 원본·학적 열 제목·안내문·학생 데이터는 유지한다',()=>{
 const s=sample(),a=sheet('0학년 1반'),b=sheet('0학년 2반'),spare=sheet('0학년 3반')
 const doc={grids:[a,b,spare],ext:'xlsx',base:'ㅇ학년 ㅇ학급_'}
 const o={...opts(a),scope:'auto',base:'next'}
 const p=prepare(s,doc,a,o)
 for(const g of doc.grids){
  const caption=(r,text)=>g.rows.set(r,new Map([[1,{caption:text,value:text,locked:true}]]))
  caption(1,'2026 반편성내역(  학년  반)')
  caption(2,'2026학년도')
  caption(3,'2026학년도 교육청 지침 참조')
  caption(29,'0학년 1반')
 }
 const before=structuredClone({doc,p,s})
 const proposal=labelProposal(doc,p,o)
 const [file,tab,title,tab2,title2]=proposal.changes
 assert.deepEqual(proposal.changes.map(v=>v.kind),['file','sheet','title','sheet','title'])
 assert.deepEqual([file.after,tab.after,tab2.after],['6학년 2학급','6학년 1반','6학년 2반'])
 assert.equal(title2.after,'2027 반편성내역(6학년 2반)')
 assert.equal(withLabels(doc,p).plan,p)
 const output=withLabels(doc,p,[file,tab,title2])
 assert.equal(completedName(output.doc,o,s.k),'6학년 2학급 (2학급 안).xlsx')
 assert.equal(output.plan.jobs[0].rename,tab.after)
 assert.equal(output.plan.jobs[1].rename,undefined)
 assert.equal(output.plan.jobs[0].edits.length,p.jobs[0].edits.length)
 assert.deepEqual(output.plan.jobs[1].edits.at(-1),{r:1,c:1,value:title2.after})
 assert.deepEqual({doc,p,s},before)
 assert.throws(()=>withLabels(doc,p,[{...title,before:'다른 제목'}]),/변경/)
 assert.deepEqual(labelProposal({...doc,structureLocked:true},p,o).changes,[file,title,title2])
 assert.equal(labelProposal({...doc,ext:'hwpx'},p,o).changes.length,1)
 assert.equal(labelProposal({...doc,ext:'hwp',base:'명단'},p,o).changes.length,0)
})

test('숨긴 시트와 이름이 겹치거나 31자를 넘는 변경은 받기 전에 막는다',()=>{
 const proposal={names:['0학년 1반','6학년 1반']}
 const sheet={kind:'sheet',before:'0학년 1반',after:'6학년 1반'}
 assert.throws(()=>checkSelection(proposal,[sheet]),/겹칩니다/)
 assert.throws(()=>checkSelection(proposal,[{...sheet,after:'가'.repeat(32)}]),/31자/)
 assert.doesNotThrow(()=>checkSelection(proposal,[]))
 assert.doesNotThrow(()=>checkSelection({names:[sheet.before],bundle:true},[sheet,{...sheet,after:'6학년 2반'}]))
})

test('시트 수식·인쇄 범위는 함께 바꾸고 문자열 리터럴이나 외부 파일은 유지한다',()=>{
 const map=new Map([['0학년 1반','6학년 1반'],['0학년2반','6학년 2반'],["a'b","C'D"]])
 const change=s=>renameReferences(s,map)
 assert.equal(change("'0학년 1반'!$A$1:$K$30"),"'6학년 1반'!$A$1:$K$30")
 assert.equal(change('=IF(0학년2반!B1,"0학년2반!B1",0)'),"=IF('6학년 2반'!B1,\"0학년2반!B1\",0)")
 assert.equal(change("SUM('0학년 1반:0학년2반'!A1)"),"SUM('6학년 1반:6학년 2반'!A1)")
 assert.equal(change("'A''B'!A1"),"'C''D'!A1")
 assert.equal(change("'[other.xlsx]0학년 1반'!A1"),"'[other.xlsx]0학년 1반'!A1")
})

test('반별 나누기와 여러 양식 ZIP에서 승인한 파일 이름과 반별 탭만 바꾼다',async()=>{
 const s=sample(),g=sheet('0학년 0반'),o={...opts(g),sheet:0,base:'next',scope:'bundle'}
 const doc={grids:[g],base:'0학년 0반 학생 명단',ext:'xlsx',write:jobs=>new TextEncoder().encode(jobs[0].rename||g.name)}
 const p=prepare(s,doc,g,o)
 const {changes}=labelProposal(doc,p,o)
 const out=withLabels(doc,p,changes)
 const read=value=>new TextDecoder().decode(value)
 const files=codec.unpack(singleOutput(out.doc,out.plan,o,codec,s.k))
 assert.equal(read(files['6학년 1반 학생 명단 (2학급 안).xlsx']),'6학년 1반')
 assert.equal(read(files['6학년 2반 학생 명단 (2학급 안).xlsx']),'6학년 2반')
 const entries=[{ready:true,options:o},{ready:true,options:o}]
 const result=await batchOutput(s,entries,()=>doc,codec,()=>{},new Map([[entries[0],changes]]))
 const batch=codec.unpack(result.bytes)
 assert.equal(Object.keys(batch).length,4)
 assert.equal(read(batch['01_6학년 1반 학생 명단 (2학급 안).xlsx']),'6학년 1반')
 assert.equal(read(batch['02_2반_0학년 0반 학생 명단 (2학급 안).xlsx']),'0학년 0반')
})

test('학급 수 표시는 작성 기준과 무관하게 선택한 배정안을 따르고, 다시 넣어도 중복되지 않는다',()=>{
 const o={scope:'auto',base:'old'}
 const doc={base:'5학년 10학급',ext:'xlsx'}
 assert.equal(completedName(doc,o,9),'5학년 10학급_전체_작성완료 (9학급 안).xlsx')
 assert.equal(completedName({...doc,outputBase:'5학년 10학급'},o,9),'5학년 10학급 (9학급 안).xlsx')
 assert.equal(completedName({...doc,base:'명단 (9학급 안)',ext:'hwpx'},o,10),'명단_전체_작성완료 (10학급 안).hwpx')
 assert.equal(completedName({...doc,outputBase:'양식 (9학급 안)'},{scope:'bundle'},12),'양식_반별 (12학급 안).zip')
})

test('학교 양식의 출신 반과 진급 반 기준 모두 외국어 이름의 새 번호만 바꾼다',()=>{
 const s=sample(),g=sheet('배정표')
 s.people[4].name='ZED'
 s.people[0].name='ALIX'
 s.nameNumbering={first:true}
 for(const base of ['old','next']){
  const {preview}=plan(s,g,{base}).jobs[0]
  const numbers=name=>preview.find(r=>r.line[0]===name).line.slice(2,6)
  assert.deepEqual(numbers('ZED'),[2,2,1,1])
  assert.deepEqual(numbers('ALIX'),[1,1,1,3])
 }
})

test('업로드한 엑셀은 참고사항을 기본으로 채우고 명시적으로 뺀 항목과 한글 양식 기본값을 존중한다',()=>{
 const s=sample(),g=sheet('학급 명단')
 const note=(ext,settings={})=>prepare(s,{grids:[g],base:'명단',ext},g,{...opts(g),...settings}).jobs[0].preview.find(r=>r.red).line.at(-1)
 assert.equal(note('xlsx'),'전출 예정 · 모범 행동 · 가상메모')
 assert.equal(note('xlsx',{traits:false}),'전출 예정 · 가상메모')
 assert.equal(note('xlsx',{notes:false}),'전출 예정 · 모범 행동')
 assert.equal(note('xlsx',{notes:false,traits:false}),'전출 예정')
 for(const ext of ['hwp','hwpx'])assert.equal(note(ext),'전출 예정')
})
