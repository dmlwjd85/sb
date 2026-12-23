import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {allocate,editPlacement} from '../public/class/engine.js'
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
  assert.equal(after[8],p.tags.includes('out')?'전출 예정':undefined)
  if(p.tags.includes('out'))assert.equal(after[2],25)
 }
 assert.deepEqual(s,copy)
})
test('메모와 특성은 명시적으로 선택한 항목만 포함하며 이름과 메모는 수식으로 해석하지 않는다',()=>{
 const s=assigned(72),p=s.people[0]
 p.name='=2+3';p.note='=가상 & <확인> "기록"';p.tags=['model']
 s.criteria={items:[{id:'x1234567890abcdef',name:'가상항목'}]}
 p.marks={cx1234567890abcdef:1}
 for(const opts of [{},{notes:true},{traits:true},{traits:true,notes:true}]){
  const book=read(make(s,'old',opts)),sh=book.Sheets[book.SheetNames[0]]
  assert.equal(sh.D7.v,p.name)
  assert.ok(!sh.D7.f&&!sh.I7?.f)
  const v=sh.I7?.v||''
  assert.equal(v.includes('가상항목'),!!opts.traits)
  assert.equal(v.includes('모범 행동'),!!opts.traits)
  assert.equal(v.includes(p.note),!!opts.notes)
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
test('기존 명렬표의 세 열만 한 반 또는 전체 반에 출력하고, 12반과 30번 초과도 보존한다',()=>{
 const s=assigned(288)
 const all=read(make(s,'list'))
 assert.equal(all.SheetNames.length,12)
 const one=read(make(s,'list',{room:'10',notes:true,traits:true}))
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
 const zip=X.CFB.read(make(s,'next').bytes,{type:'array'})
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
