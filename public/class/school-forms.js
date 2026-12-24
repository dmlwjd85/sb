import {visibleTags} from './traits.js'
import {departing,originalOrder,rosterNumbers,tags} from './engine.js'
import {captions} from './criteria.js'
import {cell,column,formula,formFile} from './form-xlsx.js'

const seq=n=>Array.from({length:n},(_,i)=>i+1)
const row=(height,cells)=>({height,cells})
const number=value=>Number(String(value??'').trim().replace(/(?:학년|반|번)$/,''))
const isNumber=n=>Number.isInteger(n)&&n>0
const count=(rows,sex)=>rows.filter(v=>v.p.sex===sex).length
export const textFor=(s,p,opts)=>{
 const notes=departing(p)?[tags.out]:[]
 if(opts.traits){
  notes.push(...visibleTags(s.criteria,p.tags).filter(key=>key!=='out').map(key=>tags[key]),...captions(s.criteria,p))
 }
 if(opts.notes&&p.note?.trim())notes.push(p.note.trim())
 return [...new Set(notes)].join(' · ')
}

// Use a single snapshot for both directions. The same pupil must have the
// identical (old room, old number) ↔ (new room, new number) in both books.
export function formGroups(s){
 const rooms=seq(s.k).map(()=>[]),plan=s.plans[s.active]
 for(const p of s.people){
  const group=rooms[plan?.[p.id]-1]
  if(!group)throw Error('현재 배정안을 확인하세요. 배정되지 않은 학생이 있습니다.')
  group.push(p)
 }
 const previous=new Map()
 const next=rooms.map((group,i)=>rosterNumbers(s,group).map(({p,no})=>{
  const prev=number(p.prev)
  const entry={p,prev,oldNo:number(p.num),room:i+1,no}
  if(!previous.has(prev))previous.set(prev,[])
  previous.get(prev).push(entry)
  return entry
 }))
 const old=[...previous].sort(([a],[b])=>a-b).map(([room,people])=>({
  room,people:people.sort((a,b)=>a.oldNo-b.oldNo||originalOrder(a.p,b.p))
 }))
 return {old,next}
}

function validate(old,grade,kind){
 if(!isNumber(grade)||grade>6)throw Error('기존 학년을 1~6학년 중에서 선택하세요.')
 if(kind==='matrix')return
 for(const {room,people} of old){
  if(!isNumber(room)||room>12)throw Error('기존 반이 없거나 1~12반 범위를 벗어난 학생이 있습니다. 명단을 확인하세요.')
  const numbers=new Set()
  for(const {p,oldNo} of people){
   if(p.grade&&number(p.grade)!==grade)throw Error('학생 명단의 학년과 기존 학년이 다릅니다. 기존 학년을 확인하세요.')
   if(kind==='list')continue
   if(!isNumber(oldNo)||oldNo>3000)throw Error(room+'반 명단의 기존 번호를 확인하세요. 번호가 없거나 잘못된 학생이 있습니다.')
   if(numbers.has(oldNo))throw Error(room+'반 '+oldNo+'번이 중복됩니다. 기존 번호를 확인하세요.')
   numbers.add(oldNo)
  }
 }
}

const advisory='3.1.자 이전 전출예정학생은 적색 글자. 진급학급 뒷 번호로 배정'
const widths=[4.125,4.125,4.125,9.875,4.125,4.125,4.125,4.125,40.875]
const merges=['A1:I1','A5:A6','B5:B6','C5:C6','D5:D6','E5:E6','F5:H5','I5:I6']
function promotion(s,opts,room,group,offset){
 const {year,grade}=opts,byOld=opts.kind==='old',base=byOld?grade:opts.nextGrade
 const title=year+' 반편성내역['+(byOld?'이전반기준':'진급반기준')+']_'+room+'('+base+'학년 '+room+'반) _양식변경불가'
 const guide='(학습부진.생활지도.전출예정.다문화.가정형편 등 학생 지도시 참고사항 자세히 기록('+String(year).slice(-2)+' 담임에게만 공개됩니다) '
 const pupils=[...group.values()]
 const tally=sex=>formula('COUNTIF($E$7:$E$36,"'+sex+'")',count(pupils,sex))
 const rows=[
  row(26.25,seq(9).map(i=>cell(i===1?title:'','title'))),
  row(6,[]),
  row(12.75,[null,null,cell('합계','total'),formula('F3+H3',count(pupils,'남')+count(pupils,'여'),'total'),cell('남','total'),tally('남'),cell('여','total'),tally('여')]),
  row(6,[]),
  row(13.5,['학년','반 ','번호','성명','성별',byOld?'진급학적':'이전학적','','',guide].map((v,i)=>cell(v,i===8?'guide':'header'))),
  row(13.5,['','','','','','학년','반','번호',''].map((v,i)=>cell(v,i===8?'guide':'header')))
 ]
 for(const index of seq(30)){
  const num=offset+index,entry=group.get(num),p=entry?.p,red=!!p&&departing(p)
  const other=!entry?['','','']:byOld?[opts.nextGrade,entry.room,entry.no]:[grade,entry.prev,entry.oldNo]
  const note=p?textFor(s,p,opts):index===30?advisory:''
  const values=[p?base:'',p||index===1?room:'',num,p?.name,p?.sex,...other,note]
  const height=p?Math.max(21.6,remarkHeight(note,50,10)):21.6
  rows.push(row(height,values.map((v,i)=>cell(v,i===8?'note':i===3?'name':'number',red||i===8&&!p&&!!note))))
 }
 return {name:base+'학년 '+room+'반'+(offset?' ('+(offset/30+1)+')':''),widths,merges,rows}
}

// Preserve the original 30 slots and COUNTIF ranges on every page. A vacant
// roll number stays vacant. Split large classes instead of dropping anyone.
function promotionBook(s,opts,old,next){
 const rooms=opts.kind==='old'?old:next.map((people,i)=>({room:i+1,people}))
 const sheets=[]
 for(const {room,people} of rooms){
  const pages=new Map()
  for(const entry of people){
   const num=opts.kind==='old'?entry.oldNo:entry.no
   const offset=Math.floor((num-1)/30)*30
   if(!pages.has(offset))pages.set(offset,new Map())
   pages.get(offset).set(num,entry)
  }
  if(!pages.size)pages.set(0,new Map())
  for(const [offset,group] of pages)sheets.push(promotion(s,opts,room,group,offset))
 }
 return sheets
}

// Wrapped cells with a fixed one-line height hide longer remarks in Excel.
// Reserve space for both full-width characters and explicit line breaks.
function remarkHeight(text,width,line){
 const lines=text.split(/\r\n?|\n/).reduce((sum,part)=>{
  const units=part.replace(/[^\x00-\x7F]/gu,'xx').length
  return sum+Math.max(1,Math.ceil(units/(width-2)))
 },0)
 return Math.min(405,lines*line)
}
function matrix(s,opts,next){
 const n=Math.max(24,...next.map(g=>g.length)),rows=[],merges=[]
 const titles=next.flatMap((_,i)=>{
  merges.push(column(4*i+1)+'1:'+column(4*i+4)+'1')
  return [(i+1)+'반'+(s.head===i+1?'(부장님반)':''),'','',''].map(v=>cell(v,'room'))
 })
 rows.push(row(18,titles))
 for(let i=0;i<n;i++){
  const cells=next.flatMap(group=>{
   const p=group[i]?.p
   if(!p)return [null,null,null,null]
   return [number(p.prev)||p.prev,p.name,p.sex,textFor(s,p,opts)].map((v,j)=>cell(v,j===3?'detail':'entry',departing(p)))
  })
  const height=Math.max(18,...next.map((_,j)=>remarkHeight(cells[j*4+3]?.value||'',21,16)))
  rows.push(row(height,cells))
 }
 for(const label of ['남','여','총']){
  rows.push(row(18,next.flatMap((group,i)=>{
   const col=column(4*i+3),names=column(4*i+2)
   const result=label==='총'?formula('COUNTA('+names+'2:'+names+(n+1)+')',group.length,'entry'):
    formula('COUNTIF('+col+'2:'+col+(n+1)+',"'+label+'")',count(group,label),'entry')
   return [cell(label,'entry'),result,null,null]
  })))
 }
 return {name:opts.year+' 반순 정리('+s.k+'반)',rows,merges,landscape:true,fit:true,widths:next.flatMap(()=>[4.5,13,4,21])}
}
function roster(s,opts,{room,people}){
 const {grade,listRemarks}=opts
 const titles=['기존 반','성명','성별']
 if(listRemarks)titles.push('참고사항')
 const rows=[row(18,titles.map(v=>cell(v,'listTitle')))]
 for(const {p} of people){
  const values=[room,p.name,p.sex]
  if(listRemarks)values.push(textFor(s,p,opts))
  rows.push(row(listRemarks?remarkHeight(values[3],46,18):18,values.map(v=>cell(v,'listValue',departing(p)))))
 }
 return {name:grade+'학년 '+room+'반',rows,widths:listRemarks?[9,16,8,46]:[7.125,14.25,28.625]}
}
// A 10-class source roster and a 9-class destination can belong to the
// same plan. Keep the source label and mark the chosen plan separately.
export function formFilename(stem,k,ext='xlsx'){
 if(!Number.isInteger(k)||k<1||k>12)throw Error('선택한 배정안의 학급 수를 확인하세요.')
 const title=stem.replace(/\s*\(\d{1,2}학급\s*안\)/g,'').trim()
 return (title||'배정표')+' ('+k+'학급 안).'+ext
}
export function submissionFile(X,s,options){
 const opts={notes:true,traits:true,listRemarks:true,...options,year:Number(options.year),grade:Number(options.grade)}
 const {year,grade,kind}=opts
 opts.nextGrade=Number(opts.nextGrade??(grade===6?1:grade+1))
 if(!isNumber(opts.nextGrade)||opts.nextGrade>6)throw Error('진급 학년을 확인하세요.')
 if(!Number.isInteger(year)||year<2000||year>2199)throw Error('진급 학년도를 네 자리로 입력하세요.')
 const {old,next}=formGroups(s)
 validate(old,grade,kind)
 let sheets,title
 if(kind==='old'||kind==='next'){
  const before=kind==='old',base=before?year-1:year
  title=year+'학년도 진급학년 편성 자료_'+String(base).slice(-2)+'년 학급기준 '+(before?grade:opts.nextGrade)+'학년 '+(before?old.length:s.k)+'학급'
  sheets=promotionBook(s,opts,old,next)
 }else if(kind==='matrix'){
  title=s.k+'개반배정표_'+year+'학년도'
  sheets=[matrix(s,opts,next)]
 }else if(kind==='list'){
  const selected=old.filter(({room})=>!opts.room||room===Number(opts.room))
  title=grade+(opts.room?'-'+Number(opts.room):'학년')+'학생명렬표_반배정'
  sheets=selected.map(group=>roster(s,opts,group))
 }else throw Error('제출용 양식을 선택하세요.')
 return {filename:formFilename(title,s.k),bytes:formFile(X,sheets)}
}
