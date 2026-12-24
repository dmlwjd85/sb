import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {excelFile,excelName,excelMime} from '../public/class/excel-file.js'
import {printReport} from '../public/class/reports.js'
import {allocate,editPlacement,boardRows} from '../public/class/engine.js'
import {simulatedYear} from '../public/class/practice.js'
import {submissionFile} from '../public/class/school-forms.js'

const context={}
runInNewContext(readFileSync(new URL('../public/class/vendor/xlsx.js',import.meta.url),'utf8'),context)
const X=context.XLSX
const init=()=>({active:0,head:0,balance:{ignoreOut:true,cap:24,sport:'even',names:true,tags:true},rules:[],seats:{},plans:[]})
function assigned(size=220){
 const s=simulatedYear(init,size)
 s.head=3
 s.plans=[allocate(s)]
 return s
}
const make=(s,kind,opts={})=>submissionFile(X,s,{year:2027,grade:5,kind,...opts})
const read=file=>X.read(file.bytes,{type:'array',cellStyles:true})
function collect(file){
 const book=read(file),pupils=new Map()
 for(const name of book.SheetNames){
  const sh=book.Sheets[name]
  assert.equal(sh['!merges'].length,8)
  assert.match(sh.A1.v,/^2027 .*양식변경불가$/)
  assert.equal(sh.F3.f,'COUNTIF($E$7:$E$36,"남")')
  assert.equal(sh.H3.f,'COUNTIF($E$7:$E$36,"여")')
  assert.equal(sh.D3.f,'F3+H3')
  let n=0
  for(let i=7;i<=36;i++){
   const row=[...'ABCDEFGHI'].map(k=>sh[k+i]?.v)
   if(!row[3])continue
   n++
   assert.ok(!pupils.has(row[3]))
   pupils.set(row[3],row)
  }
  assert.equal(sh.D3.v,n)
 }
 return {pupils,book}
}
test('10개 출신 반에서 9개 반으로, 두 양식의 220명 학적이 서로 일치한다',()=>{
 const s=assigned(),copy=structuredClone(s)
 const a=collect(make(s,'old')),b=collect(make(s,'next'))
 assert.equal(a.book.SheetNames.length,10)
 assert.equal(b.book.SheetNames.length,9)
 for(const p of s.people){
  const before=a.pupils.get(p.name),after=b.pupils.get(p.name)
  assert.deepEqual(before.slice(0,3),[5,+p.prev,+p.num])
  assert.deepEqual(before.slice(0,3),after.slice(5,8))
  assert.deepEqual(before.slice(5,8),after.slice(0,3))
  assert.equal(after[1],s.plans[0][p.id])
  assert.equal(after[0],6)
  assert.equal(after[4],p.sex)
  assert.equal(after[8],before[8])
  assert.equal(!!after[8]?.includes('전출 예정'),p.tags.includes('out'))
  if(p.tags.includes('out'))assert.equal(after[2],25)
 }
 assert.deepEqual(s,copy)
})
test('기본으로 메모와 특성을 모두 표시하고, 해제한 항목을 빼며 이름과 메모는 수식으로 해석하지 않는다',()=>{
 const s=assigned(72),p=s.people[0]
 p.name='=2+3';p.note='=가상 & <확인> "기록"';p.tags=['model']
 s.criteria={items:[{id:'x1234567890abcdef',name:'가상항목'}]}
 p.marks={cx1234567890abcdef:1}
 for(const opts of [{},{notes:false},{traits:false},{traits:false,notes:false}]){
  const book=read(make(s,'old',opts)),sh=book.Sheets[book.SheetNames[0]]
  assert.equal(sh.D7.v,p.name)
  assert.ok(!sh.D7.f&&!sh.I7?.f)
  const v=sh.I7?.v||''
  assert.equal(v.includes('가상항목'),opts.traits!==false)
  assert.equal(v.includes('모범 행동'),opts.traits!==false)
  assert.equal(v.includes(p.note),opts.notes!==false)
  assert.ok(!JSON.stringify(book.Sheets).includes('점수'))
 }
})
test('수동 추가 후 전출이 26번으로 밀려도 두 진급 양식과 가로표에서 마지막이다',()=>{
 const s=assigned()
 const out=s.people.find(p=>p.tags.includes('out')),to=s.plans[0][out.id]
 const p=s.people.find(q=>q.id!==out.id&&!q.tags.includes('out')&&s.plans[0][q.id]!==to)
 const {next,seats}=editPlacement(s,p.id,to)
 s.plans=[next];s.seats[0]=seats
 assert.equal(collect(make(s,'old')).pupils.get(out.name)[7],26)
 assert.equal(collect(make(s,'next')).pupils.get(out.name)[2],26)
 const book=read(make(s,'matrix')),sh=book.Sheets[book.SheetNames[0]]
 assert.equal(sh[X.utils.encode_col(4*(to-1)+1)+'27'].v,out.name)
 assert.equal(sh['!merges'].length,9)
 assert.match(sh.I1.v,/부장님반/)
})
test('기본 명렬표에 참고사항을 추가하고 세 열 옵션, 12반과 30번 초과도 보존한다',()=>{
 const s=assigned(288)
 const all=read(make(s,'list'))
 assert.equal(all.SheetNames.length,12)
 assert.equal(all.Sheets[all.SheetNames[0]].D1.v,'참고사항')
 const one=read(make(s,'list',{room:'10',listRemarks:false}))
 assert.equal(one.SheetNames.length,1)
 const sh=one.Sheets[one.SheetNames[0]]
 assert.deepEqual([sh.A1.v,sh.B1.v,sh.C1.v],['기존 반','성명','성별'])
 assert.equal(sh.A2.v,10);assert.equal(sh['!ref'],'A1:C25')
 s.people[0].num='31'
 const old=collect(make(s,'old'))
 assert.equal(old.pupils.size,288)
 assert.equal(old.book.SheetNames.length,13)
 assert.equal(old.pupils.get(s.people[0].name)[2],31)
 const matrix=read(make(s,'matrix'))
 assert.equal(matrix.Sheets[matrix.SheetNames[0]].AS1.v,'12반')
})
test('학적 누락, 중복과 잘못된 학년도는 제출 양식에서 알린다',()=>{
 const s=assigned()
 assert.throws(()=>make(s,'old',{year:''}),/학년도/)
 assert.throws(()=>make(s,'next',{grade:3}),/기존 학년/)
 s.people[0].num='2'
 assert.throws(()=>make(s,'next'),/중복/)
 s.people[0].num=''
 assert.throws(()=>make(s,'old'),/기존 번호/)
 s.people[0].prev=''
 assert.throws(()=>make(s,'old'),/기존 반/)
})
test('진급 양식의 실제 XML에서 전출 행만 빨간 글씨이고 생략한 메모는 파일에 남지 않는다',()=>{
 const s=assigned(),p=s.people.find(q=>q.tags.includes('out'))
 p.note='가상숨김메모'
 const zip=X.CFB.read(make(s,'next',{notes:false}).bytes,{type:'array'})
 const decode=part=>new TextDecoder().decode(part.content)
 const file=name=>decode(X.CFB.find(zip,name))
 const styles=file('styles.xml')
 const fonts=styles.match(/<font>.*?<\/font>/g)
 const formats=styles.split('<cellXfs ')[1].split('</cellXfs>')[0].match(/<xf [^>]+>/g)
 const sheet=file('sheet'+s.plans[0][p.id]+'.xml')
 for(const col of 'ABCDEFGHI')for(const row of [30,31]){
  const format=sheet.match(new RegExp('<c r="'+col+row+'" s="(\\d+)"'))[1]
  const font=fonts[formats[format].match(/fontId="(\d+)"/)[1]]
  assert.equal(font.includes('FFFF0000'),row===31)
 }
 for(const item of zip.FileIndex.filter(i=>i.name.endsWith('.xml')))assert.ok(!decode(item).includes(p.note))
 assert.match(sheet,/orientation="portrait"/)
 assert.match(sheet,/width="40.875"/)
 assert.match(sheet,/ht="21.6"/)
})

test('엑셀은 정확한 확장자와 형식으로 만들고 수정 후 다시 열 수 있다',()=>{
 const s=assigned()
 s.locks=[{}]
 const copy=structuredClone(s)
 for(const name of ['반배정표.xlsx.xlsx','반배정표.XLS','반배정표.xlsm.xlsx','반배정표'])assert.equal(excelName(name),'반배정표.xlsx')
 assert.equal(excelMime,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
 for(const [kind,title] of [['template','학생 명단'],['roster','학생 명단'],['result','전체 배정표'],['stats','반별 현황']]){
  const f=excelFile(X,s,kind)
  assert.equal(f.type,excelMime)
  assert.match(f.filename,/^[^.]+\.xlsx$/)
  assert.deepEqual([...f.bytes.slice(0,4)],[80,75,3,4])
  const book=read(f)
  assert.equal(book.SheetNames[0],title)
  if(kind==='result')assert.equal(book.SheetNames.length,11)
  const sheet=book.Sheets[title]
  assert.equal(sheet['!protect'],undefined)
  sheet.A1={t:'s',v:'가상 수정'}
  assert.equal(read({bytes:X.write(book,{type:'array',bookType:'xlsx'})}).Sheets[title].A1.v,'가상 수정')
 }
 assert.deepEqual(copy,s)
})
test('담임 명단과 부장 기본 배정표에 참고사항이 포함되고 학급 순위는 상세 엑셀에만 나온다',()=>{
 const s=assigned(72)
 s.locks=[{}]
 const p=s.people[0]
 p.note='가상 비공개 메모'
 const room={grade:'5',prev:'1'}
 const roster={room,people:[p],plans:[],active:0}
 const f=excelFile(X,roster,'roster')
 assert.equal(f.filename,'5학년_1반_학생명단.xlsx')
 const teacher=read(f).Sheets['학생 명단']
 assert.equal(teacher.D2.v,p.name)
 assert.equal(teacher.F1.v,'참고사항')
 assert.ok(teacher.F2.v.includes(p.note))
 for(const details of [false,true]){
  const sheet=read(excelFile(X,s,'result',{details})).Sheets['전체 배정표']
  assert.ok(JSON.stringify(sheet).includes(p.note))
  assert.equal(JSON.stringify(sheet).includes('학급 순위'),details)
 }
})
test('220명 새 번호가 카드, 인쇄, 수합·기본·상세 엑셀, 진급 양식, 반별 가로표에서 일치한다',()=>{
 const s=assigned(),byOld=collect(make(s,'old')),byNew=collect(make(s,'next'))
 s.locks=[{}]
 const matrix=read(make(s,'matrix'))
 const roster=read(excelFile(X,s,'roster')).Sheets['학생 명단']
 const lookup=new Map(s.people.map((_,i)=>[roster['D'+(i+2)].v,[roster['F'+(i+2)].v,roster['G'+(i+2)].v]]))
 for(const details of [false,true]){
  const book=read(excelFile(X,s,'result',{details}))
  let index=2
  for(let c=1;c<=s.k;c++){
   const group=s.people.filter(p=>s.plans[0][p.id]===c)
   const list=boardRows(s,group)
   const regular=group.filter(p=>!p.tags.includes('out')).map(p=>p.name).sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}))
   assert.deepEqual(list.slice(0,24).map(x=>x.p.name),regular)
   const print=printReport(s,String(c))
   for(const {p,no} of list){
    const next=[c,no]
    assert.deepEqual(lookup.get(p.name),next)
    assert.deepEqual(byNew.pupils.get(p.name).slice(1,3),next)
    assert.deepEqual(byOld.pupils.get(p.name).slice(6,8),next)
    assert.equal(matrix.Sheets[matrix.SheetNames[0]][X.utils.encode_col(4*(c-1)+1)+(no+1)].v,p.name)
    assert.ok(print.includes('<td>'+no+'</td><td>'+p.name+'</td>'))
    for(const [sheet,n] of [['전체 배정표',index++],[c+'반',no+1]]){
     const sh=book.Sheets[sheet]
     assert.deepEqual([sh['A'+n].v,sh['B'+n].v,sh['F'+n].v],[c,no,p.name])
    }
   }
  }
  assert.equal(index,222)
 }
})

test('전출이 있는 반에서 한 명을 옮기면 마지막 번호가 25에서 24로 줄고 모든 출력에 반영된다',()=>{
 const s=assigned()
 s.locks=[{}]
 const out=s.people.find(p=>p.tags.includes('out')),room=s.plans[0][out.id]
 const moving=s.people.find(p=>s.plans[0][p.id]===room&&p!==out)
 const {next,seats}=editPlacement(s,moving.id,room===1?2:1)
 s.plans[0]=next
 s.seats[0]=seats
 const sh=read(excelFile(X,s,'result')).Sheets[room+'반']
 assert.equal(sh.B25.v,24)
 assert.equal(sh.F25.v,out.name)
 assert.equal(sh.B26,undefined)
 assert.equal(collect(make(s,'old')).pupils.get(out.name)[7],24)
 assert.equal(collect(make(s,'next')).pupils.get(out.name)[2],24)
 const matrix=read(make(s,'matrix'))
 assert.equal(matrix.Sheets[matrix.SheetNames[0]][X.utils.encode_col(4*(room-1)+1)+'25'].v,out.name)
 assert.ok(printReport(s,String(room)).includes('<td>24</td><td>'+out.name+'</td>'))
})

test('담임 기본 양식과 상세 엑셀, 통계 엑셀은 학년에서 선택한 특성만 제공한다',()=>{
 const s=assigned(72)
 s.locks=[{}]
 s.criteria={traits:['high','support']}
 for(const kind of ['template','result','stats']){
  const book=read(excelFile(X,s,kind,{details:true}))
  const sheet=kind==='stats'?'학생 특성':book.SheetNames[0]
  const values=X.utils.sheet_to_json(book.Sheets[sheet],{header:1})
  const labels=kind==='stats'?values.slice(1).map(row=>row[0]):values[0]
  assert.ok(labels.includes('생활지도 필요 상')&&labels.includes('학습 지원'))
  assert.ok(!['생활지도 필요 중','특수교육 대상','모범 행동','다문화','축구','배구'].some(name=>labels.includes(name)))
 }
 s.criteria.traits=[]
 assert.ok(!read(excelFile(X,s,'stats')).SheetNames.includes('학생 특성'))
})

test('학년 추가 항목은 엑셀 기본 양식과 입력, 상세 결과 및 통계에서 같은 이름과 값을 쓴다',async()=>{
 const {parseRows,tables}=await import('../public/class/engine.js')
 const s=assigned(72)
 s.locks=[{}]
 const id='x00000000000000cd'
 s.criteria={items:[{id,name:'학급 임원'}]}
 const header=X.utils.sheet_to_json(read(excelFile(X,s,'template')).Sheets['학생 명단'],{header:1})[0]
 assert.ok(header.includes('학급 임원'))
 const data=[header,header.map(label=>({'이름':'가상가','학급 임원':'O'})[label]||'')]
 const sheet={...tables(data,s.criteria)[0],data,last:2}
 const {rows}=parseRows(sheet,s.criteria)
 assert.deepEqual(rows[0].marks,{['c'+id]:1})
 s.people[0].marks=rows[0].marks
 const book=read(excelFile(X,s,'result',{details:true}))
 assert.match(X.utils.sheet_to_csv(book.Sheets['전체 배정표']),/학급 임원/)
 assert.equal(book.Sheets['추가 분류 항목'].A2.v,'학급 임원')
 data[1][header.indexOf('학급 임원')]='모름'
 assert.match(parseRows(sheet,s.criteria).warnings.mark,/학급 임원/)
})

test('10개 출신 반의 217명 중 출신 8반 21명과 진급 8반 24명을 구분하고 선택한 9개 반 안을 유지한다',()=>{
 const s={...init(),k:9,people:[],active:1,plans:[{},{}]}
 const sizes=[22,22,22,22,22,23,21,21,21,21]
 sizes.forEach((size,index)=>{
  for(let n=1;n<=size;n++){
   const id=s.people.length+1
   const prev=String(index+1),num=String(index===1&&n===22?23:n)
   s.people.push({id,name:'가상'+id,sex:id%2?'남':'여',tags:[],grade:'5',prev,num})
   s.plans[0][id]=(id%9)+1
   s.plans[1][id]=id===217?6:Math.ceil(id/24)
  }
 })
 const old=make(s,'old'),next=make(s,'next')
 assert.equal(old.filename,'2027학년도 진급학년 편성 자료_26년 학급기준 5학년 10학급 (9학급 안).xlsx')
 assert.equal(next.filename,'2027학년도 진급학년 편성 자료_27년 학급기준 6학년 9학급 (9학급 안).xlsx')
 assert.equal(excelName('가'.repeat(95)+' (10학급 안).xlsx'),'가'.repeat(66)+' (10학급 안).xlsx')
 const a=collect(old),b=collect(next)
 assert.equal(a.book.SheetNames.length,10)
 assert.equal(b.book.SheetNames.length,9)
 assert.equal(a.pupils.size,217)
 assert.equal(b.pupils.size,217)
 assert.equal(a.book.Sheets['5학년 8반'].D3.v,21)
 assert.equal(a.book.Sheets['5학년 8반'].D28?.v,undefined)
 assert.equal(a.book.Sheets['5학년 2반'].D28?.v,undefined)
 assert.ok(a.book.Sheets['5학년 2반'].D29.v)
 for(const name of b.book.SheetNames){
  const sheet=b.book.Sheets[name],count=name==='6학년 6반'?25:24
  assert.equal(sheet.D3.v,count)
  for(let n=1;n<=count;n++){
   assert.equal(sheet['C'+(6+n)].v,n)
   assert.ok(sheet['D'+(6+n)].v)
  }
 }
 for(const p of s.people){
  const from=a.pupils.get(p.name),to=b.pupils.get(p.name)
  assert.deepEqual(from.slice(5,8),to.slice(0,3))
  assert.deepEqual(from.slice(0,3),to.slice(5,8))
  assert.equal(to[1],s.plans[1][p.id])
 }
})

test('외국어 이름 우선 번호가 전출, 이동과 교체 후에도 출력·기본·진급·출신 양식에 일치한다',()=>{
 const s=assigned(72),plan=s.plans[0],active=s.people.filter(p=>!p.tags.includes('out'))
 const first=active.find(p=>!p.fixed&&!s.rules.some(r=>[r.a,r.b].includes(p.id)))
 const second=active.find(p=>!p.fixed&&plan[p.id]!==plan[first.id]&&!s.rules.some(r=>[r.a,r.b].includes(p.id)))
 first.name='ZED'
 second.name='AMY'
 s.nameNumbering={first:true}
 s.locks=[{}]
 const originals=structuredClone(s.plans)
 function check(){
  const old=collect(make(s,'old')),next=collect(make(s,'next'))
  const sheet=read(excelFile(X,s,'result')).Sheets['전체 배정표']
  const rows=X.utils.sheet_to_json(sheet,{header:1}).slice(1)
  for(const p of [first,second]){
   const c=s.plans[0][p.id],no=p===first&&c===s.plans[0][second.id]?2:1
   assert.deepEqual(old.pupils.get(p.name).slice(6,8),[c,no])
   assert.deepEqual(next.pupils.get(p.name).slice(1,3),[c,no])
   assert.deepEqual(Array.from(rows.find(r=>r[5]===p.name).slice(0,2)),[c,no])
   assert.ok(printReport(s,String(c)).includes('<td>'+no+'</td><td>'+p.name+'</td>'))
  }
 }
 check()
 assert.deepEqual(s.plans,originals)
 s.plans[0]=editPlacement(s,first.id,plan[second.id],second.id).next
 check()
 s.plans[0]=editPlacement(s,first.id,plan[first.id]).next
 check()
})

test('다문화 학생의 한글 이름에 대한 담임 요청과 부장 변경이 제출용 두 양식과 엑셀·인쇄에 함께 반영된다',()=>{
 const s=assigned(72),plan=s.plans[0]
 const group=s.people.filter(p=>plan[p.id]===1&&!p.tags.includes('out'))
 s.locks=[{}]
 const target=group.at(-1)
 Object.assign(target,{name:'힣가상학생',tags:['multi'],numberFirst:true})
 const original=structuredClone(s.plans)
 for(const [overrides,no] of [[{},1],[{[target.id]:false},group.length]]){
  s.nameNumbering={first:true,overrides}
  assert.deepEqual(collect(make(s,'old')).pupils.get(target.name).slice(6,8),[1,no])
  assert.deepEqual(collect(make(s,'next')).pupils.get(target.name).slice(1,3),[1,no])
  const sheet=read(excelFile(X,s,'result')).Sheets['전체 배정표']
  const row=X.utils.sheet_to_json(sheet,{header:1}).find(r=>r[5]===target.name)
  assert.equal(row[1],no)
  assert.ok(printReport(s,'1').includes('<td>'+no+'</td><td>'+target.name+'</td>'))
  assert.deepEqual(s.plans,original)
 }
})

test('9·10학급의 기본·상세·수합·두 진급 양식·명렬표·가로표에 동일한 학생 참고사항이 들어간다',()=>{
 const s=assigned()
 s.locks=[{}]
 const p=s.people.find(q=>q.tags.includes('out'))
 s.criteria={traits:['multi','high','out'],items:[{id:'x00000000000000cd',name:'가상항목'},{id:'x00000000000000ab',name:'가상숨김',hidden:true}]}
 p.tags=['multi','out','high','model']
 p.marks={cx00000000000000cd:1,cx00000000000000ab:1}
 p.note='  =가상메모 & <관찰>  '
 const expected='전출 예정 · 다문화 · 생활지도 필요 상 · 가상항목 · =가상메모 & <관찰>'
 const noteIn=(sh,col)=>{
  const rows=X.utils.sheet_to_json(sh,{header:1})
  return rows.find(r=>r[col]===p.name)[rows[0].indexOf('참고사항')]
 }
 for(const k of [9,10]){
  s.k=k
  const plan=Object.fromEntries(s.people.map((q,i)=>[q.id,i%k+1]))
  s.plans=[plan]
  const copy=structuredClone(s)
  const c=plan[p.id]
  for(const details of [false,true]){
   const book=read(excelFile(X,s,'result',{details}))
   for(const key of ['전체 배정표',c+'반'])assert.equal(noteIn(book.Sheets[key],5),expected)
  }
  assert.equal(noteIn(read(excelFile(X,s,'roster')).Sheets['학생 명단'],3),expected)
  for(const kind of ['old','next'])assert.equal(collect(make(s,kind)).pupils.get(p.name)[8],expected)
  assert.equal(noteIn(read(make(s,'list')).Sheets['5학년 '+p.prev+'반'],1),expected)
  const matrix=read(make(s,'matrix'))
  const row=X.utils.sheet_to_json(matrix.Sheets[matrix.SheetNames[0]],{header:1}).find(r=>r.includes(p.name))
  assert.equal(row[row.indexOf(p.name)+2],expected)
  assert.deepEqual(s,copy)
 }
})

test('메모와 특성을 해제하면 상세 열·분류 통계·참고사항에 남지 않으며 전출 예정은 유지한다',()=>{
 const s=assigned(72)
 s.locks=[{}]
 const p=s.people[0]
 p.tags=['out','multi']
 p.note='가상생략문구'
 s.criteria={advanced:true,items:[{id:'life',name:'가상평가'}]}
 p.marks={rlife:3}
 assert.equal(collect(make(s,'old')).pupils.get(p.name)[8],'전출 예정 · 다문화 · 가상평가 3등급 · 가상생략문구')
 for(const details of [true,false]){
  const book=read(excelFile(X,s,'result',{details,notes:false,traits:false}))
  assert.doesNotMatch(JSON.stringify(book.Sheets),/가상생략문구|다문화|가상평가/)
  const rows=X.utils.sheet_to_json(book.Sheets['전체 배정표'],{header:1})
  assert.equal(rows.find(r=>r[5]===p.name).at(-1),'전출 예정')
 }
})
