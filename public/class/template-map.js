import {departing} from './engine.js'
import {formGroups,textFor} from './school-forms.js'

export const fields={
 skip:'그대로 두기',seq:'순번',name:'성명',sex:'성별',
 grade:'기존 학년',prev:'기존 반',oldNo:'기존 번호',oldClass:'기존 학년-반',
 nextGrade:'진급 학년',room:'진급 반',no:'새 번호',newClass:'진급 학년-반',
 remark:'지도 참고사항',out:'전출 예정',score:'점수',rank:'학급 순위'
}
export function grid(name,expandable=false){
 return {name,expandable,rows:new Map(),height:0,width:0,extent:0}
}
export function put(g,r,c,value,locked=false,down=1,across=1){
 if(!Number.isInteger(r)||!Number.isInteger(c)||c<1||r<1)return
 if(r>5000||c>256){
  if(value)throw Error('표가 너무 큽니다. 사용할 표만 따로 저장해 주세요.')
  return
 }
 if(!g.rows.has(r))g.rows.set(r,new Map())
 g.rows.get(r).set(c,{value:String(value??'').trim(),locked,down,across})
 g.height=Math.max(r,g.height)
 g.extent=Math.max(c,g.extent)
 if(value!==''&&value!=null)g.width=Math.max(c,g.width)
}
const norm=t=>String(t??'').normalize('NFKC').toLowerCase().replace(/[\s·,:./_()\-※*[\]【】]+/g,'')
export const at=(g,r,c)=>g.rows.get(r)?.get(c)
const val=(g,r,c)=>at(g,r,c)?.value||''
function headerAt(g,r,c){
 const exact=val(g,r,c)
 if(exact)return exact
 // Spans are read only for heading recognition, never expanded into data cells.
 for(let y=r;y>0&&y>=r-3;y--){
  for(const [x,v] of g.rows.get(y)||[]){
   if(x<=c&&x+v.across>c&&y+v.down>r&&v.value)return v.value
  }
 }
 return ''
}
const old=/기존|출신|현재|현행|종전|이전|지난학년|원래|전학년|구학적|원적|진급전|배정전|편성전|전년도|금년|전반기준|^(구|현|전)(반|번호|학년|학급|학반|번)|^(old|previous|current)/
const promoted=/진급|배정|새로운|신규|새학|신학|다음|내년|차기|편성후|새반|새번호|신반|신번호|^(new|next|assigned)/
function side(text,base,year){
 if(old.test(text))return 'old'
 const y=text.match(/^(?:20)?(\d{2})(?:학년도|년)/)
 if(y&&y[1]===String(year-1).slice(-2))return 'old'
 if(y&&y[1]===String(year).slice(-2))return 'next'
 if(promoted.test(text)||/^신(반|학급|번호)/.test(text))return 'next'
 return base
}
function field(label,parent,base,year){
 const k=norm(label).replace(/(?:필수입력|필수|한글|띄어쓰기없이|기입)$/,'')
 if(!k)return 'skip'
 if(/^(?:(?:학생|아동|한글|진급학생|대상학생|신입생|재학생|해당학생|학생의|아동의)?(?:성명|이름|성함)|학생명|아동명|성명이름|이름성명|(?:student|full|studentfull)?name)$/.test(k))return 'name'
 if(/^(?:학생|아동)?(?:(?:성별|성구분|남녀구분|성별구분)(?:남여|남녀|남자여자|mf)?|남녀|남여|남자여자|sex|gender)$/.test(k))return 'sex'
 if(/^(순|순번|연번|일련번호|no|번호순|순서|연번호|번호순서|일련순번|연번no|serialno|seq)$/.test(k))return 'seq'
 if(/^(전출|전학예정|전출예정|전출여부|전출예정여부|전출예정자|전출예정학생|전출유무)$/.test(k))return 'out'
 if(/^(비고|참고사항|참고|특이사항|메모|특기사항|지도사항|학생특성|유의사항|remarks?|notes?)|지도시참고사항|지도참고사항/.test(k))return 'remark'
 if(/^(학번|나이스번호|주민등록번호|학생번호뒤|전화번호|연락처)/.test(k))return 'skip'
 const key=k.replace(/^(?:20)?\d\d(?:학년도|년)?/,'')
   .replace(/^(?:진급전|배정전|편성전|종전|현행|금년|이전학년|지난학년|원래|old|current|previous)(?=학년|학반|학급|반|번호|번|grade|class|number|no$)/,'')
   .replace(/^(?:진급후|배정후|편성후|차기|다음|내년|신규|새로운|배정된|진급할|new|next|assigned)(?=학년|학반|학급|반|번호|번|grade|class|number|no$)/,'')
   .replace(/출석번호$|명렬번호$|출결번호$|학급번호$|반번호$|학급내번호$|배정번호$|^no$/,'번호')
 const direction=side(k,side(norm(parent),base,year),year)
 const prior=direction==='old'
 if(/학년반$|학년학급$/.test(key))return prior?'oldClass':'newClass'
 if(/^(?:신|구|현|전|새|학생|원|반|학급|배정|진급|기존|이전|원적|출신|현재|진급전|진급후|새학년|신학년|다음학년|전학년|전년도|배정학급|진급학급|기존학급|기존학년|출신학년|현재학년|진급학년|배정학년|진급반|기존반|이전반|출신반|현학년|학급내)?(?:학년|반|학급|학반|번호|번|class|grade|number)$/.test(key)){
  const isOld=prior||/^(구|현|전|원)/.test(key)
  if(/학년$|grade$/.test(key))return isOld?'grade':'nextGrade'
  if(/번호$|번$|number$/.test(key))return isOld?'oldNo':'no'
  return isOld?'prev':'room'
 }
 return 'skip'
}
export function guessBasis(g,filename='',year){
 const text=norm([...g.rows].filter(([r])=>r<=12).flatMap(([,row])=>[...row.values()].map(v=>v.value)).join(' '))
 if(/이전반기준|기존반기준|출신반기준/.test(text))return 'old'
 if(/진급반기준|새반기준|배정반기준/.test(text))return 'next'
 const basis=norm(filename).match(/(?:20)?\d\d(?:학년도|년)(?:학급|반)기준/)
 if(basis&&year)return side(basis[0],'next',year)
 if(/진급학적|진급후학적/.test(text))return 'old'
 if(/이전학적|기존학적|출신학적/.test(text))return 'next'
 if(/이전반기준|기존반기준|출신반기준|구반기준|현재반기준/.test(norm(filename)))return 'old'
 if(/진급반기준|새반기준|배정반기준|신반기준/.test(norm(filename)))return 'next'
 return /이전반|기존반|출신반|명렬/.test(norm(filename+g.name))?'old':'next'
}
export function columns(g,header,base,year,width){
 return Array.from({length:width},(_,i)=>{
  const label=headerAt(g,header,i+1)
  const upper=headerAt(g,header-1,i+1)
  const parent=upper!==label&&upper.length<=14?upper:''
  return {label,key:field(label,parent,base,year),parent}
 })
}
export const MAX_COLUMNS=64
export function detect(g,filename,year){
 const base=guessBasis(g,filename,year)
 let header=1,best=-1,width=Math.min(MAX_COLUMNS,Math.max(1,g.width||g.extent))
 for(let r=1;r<=Math.min(g.height,60);r++){
  const keys=columns(g,r,base,year,width).map(v=>v.key)
  const score=new Set(keys.filter(k=>k!=='skip')).size+(keys.includes('name')?6:0)
  if(score>best){header=r;best=score}
 }
 const first=header+1
 let end=g.height
 for(const [r,row] of g.rows){
  if(r<first)continue
  const texts=[...row.values()].map(c=>norm(c.value)).filter(Boolean)
  if(['계','총','남','여'].includes(texts[0])&&texts.length<=2||
     texts.some(t=>/^(합계|소계|총계|총인원|총원|통계|작성자|담임교사|확인자|남학생수|여학생수)$/.test(t))){
   end=r-1;break
  }
 }
 // Some Excel templates contain only the headings. Blank cells can be created.
 if(g.expandable&&g.height<first)end=first+29
 const keys=columns(g,header,base,year,width).map(v=>v.key)
 if(hasSlots(g,{keys,base,first})){
  const c=keys.indexOf(base==='old'?'oldNo':'no')+1
  let r=first+2
  while(r<=end&&integer(val(g,r,c)))r++
  if(r-first>=3)end=r-1
 }
 return {header,first,end,width,base,best,cols:columns(g,header,base,year,width)}
}
export function roomOf(g){
 const match=g.name.match(/(?:^|\D)(1[0-2]|[1-9])\s*반/)||g.name.trim().match(/^(?:\d[-_])?0?([1-9]|1[0-2])$/)
 if(match)return Number(match[1])
 for(const [r,row] of g.rows){
  if(r>5)break
  for(const {value} of row.values()){
   const m=value.match(/(?:^|\D)(1[0-2]|[1-9])\s*반(?:\s|$|\))/)
   if(m)return Number(m[1])
  }
 }
 return 0
}
export function rosters(s,base){
 const {old,next}=formGroups(s)
 return base==='old'?old:next.map((people,i)=>({room:i+1,people}))
}
function rowValues(s,e,seq,o){
 const {p,prev,room,no,oldNo}=e
 const grade=String(p.grade||o.grade).replace(/학년$/,'').trim()
 const before=prev||p.prev||''
 return {seq,name:p.name,sex:p.sex,grade:Number(grade)||grade,prev:before,oldNo:oldNo||p.num||'',
  nextGrade:+o.nextGrade,room,no,oldClass:before?grade+'-'+before:'',newClass:o.nextGrade+'-'+room,
  remark:textFor(s,p,o),out:departing(p)?'전출 예정':'',score:p.score??'',rank:p.rank??''}
}
const integer=t=>/^\d+번?$/.test(t)?Number(t.replace('번','')):0
export function hasSlots(g,opts){
 const col=opts.keys.indexOf(opts.base==='old'?'oldNo':'no')+1
 if(!col)return false
 return [0,1].every(i=>integer(val(g,opts.first+i,col))===i+1)
}
export function planTable(s,g,people,o){
 const {first,end,keys}=o
 if(g.protected)throw Error('보호된 시트입니다. 편집할 수 있는 빈 양식을 선택하세요.')
 if(!Number.isInteger(first)||!Number.isInteger(end)||first<1||end<first||end>5000||!g.expandable&&end>g.height)throw Error(g.name+'의 첫 줄과 마지막 줄을 확인하세요.')
 if(!keys.includes('name'))throw Error('학생 이름을 넣을 열을 ‘성명’에 연결하세요.')
 const repeated=keys.find((key,i)=>key!=='skip'&&keys.indexOf(key)<i)
 if(repeated)throw Error('‘'+fields[repeated]+'’에 여러 열이 연결됐습니다. 기존·진급 항목을 구분하거나 ‘그대로 두기’를 선택하세요.')
 if(!people.length)throw Error('선택한 반의 학생이 없습니다.')
 if(people.length>end-first+1)throw Error(g.name+'에 '+people.length+'명을 넣으려면 '+(people.length-end+first-1)+'줄이 더 필요합니다. 범위를 늘리거나 반을 선택하세요.')
 const slots=new Map(),index=keys.indexOf(o.base==='old'?'oldNo':'no')+1
 if(o.slots){
  if(!index)throw Error('번호에 맞추려면 기준 반의 번호 열을 연결하세요.')
  for(let r=first;r<=end;r++){
   const no=integer(val(g,r,index))
   if(!no||slots.has(no))throw Error(g.name+'의 '+r+'행 번호를 확인하거나 번호 맞춤을 해제하세요.')
   slots.set(no,r)
  }
 }
 const used=new Set(),edits=[],preview=[]
 let replaced=0
 for(const [i,e] of people.entries()){
  const no=o.base==='old'?e.oldNo:e.no
  const r=o.slots?slots.get(no):first+i
  if(!r||used.has(r))throw Error(g.name+'에 '+(no||'미입력')+'번을 넣을 자리가 없거나 번호가 겹칩니다. 번호 맞춤을 확인하세요.')
  used.add(r)
  const values=rowValues(s,e,i+1,o)
  const line=[]
  for(const [j,key] of keys.entries()){
   if(key==='skip')continue
   const c=j+1,cell=at(g,r,c),v=values[key]
   if(v===undefined)throw Error('연결할 항목을 확인하세요.')
   if(cell?.locked||cell?.down>1||cell?.across>1||!g.expandable&&!cell)throw Error(g.name+'의 '+r+'행 '+c+'열은 병합·수식·보호 칸입니다. 범위를 조정하거나 ‘그대로 두기’를 선택하세요.')
   const changing=cell?.value&&String(v)!==cell.value
   if(changing)replaced++
   edits.push({r,c,value:v,red:departing(e.p)})
   line.push(v)
  }
  preview.push({r,line,red:departing(e.p)})
 }
 return {grid:g,edits,preview,replaced,keys}
}

// Resolve every destination before the first byte is written. Each class
// must have exactly one matching sheet in automatic mode.
export function destinations(doc,groups,g){
 const targets=groups.map(({room})=>doc.grids.filter(sheet=>roomOf(sheet)===room))
 if(targets.length>1&&targets.every(list=>list.length===1)&&targets.some(([sheet])=>sheet===g)){
  return targets.map(([sheet])=>sheet)
 }
 return null
}
export function prepare(s,doc,g,options){
 const groups=rosters(s,options.base)
 const {scope,year}=options
 if(!Number.isInteger(year)||year<2000||year>2199)throw Error('진급 학년도를 확인하세요.')
 if(![options.grade,options.nextGrade].every(n=>Number.isInteger(n)&&n>=1&&n<=6))throw Error('기존 학년과 진급 학년을 확인하세요.')
 if(!Number.isInteger(options.header)||options.header<1||options.header>=options.first)throw Error('제목 줄 다음에 학생을 넣을 첫 줄을 지정하세요.')
 if(options.keys.length<1||options.keys.length>MAX_COLUMNS)throw Error('열 수는 1~'+MAX_COLUMNS+' 사이로 입력하세요.')
 const job=(sheet,people,o)=>planTable(s,sheet,people,{notes:doc.ext==='xlsx',traits:doc.ext==='xlsx',...o})
 let jobs
 if(scope==='auto'){
  const sheets=destinations(doc,groups,g)
  if(!sheets)throw Error('반별 시트가 일치하지 않습니다. 반을 직접 선택하세요.')
  const expected=columns(g,options.header,options.base,year,options.keys.length)
  jobs=groups.map(({people,room},i)=>{
   const target=sheets[i]
   if(target===g)return {...job(g,people,options),room}
   const current=columns(target,options.header,options.base,year,options.keys.length)
   const keys=current.map(({key,label,parent},j)=>{
    const custom=options.keys[j]!==expected[j].key
    // A manual link is safe to copy only when both original headings match.
    if(custom&&(norm(label)!==norm(expected[j].label)||norm(parent)!==norm(expected[j].parent)))throw Error(target.name+'의 열 제목이 다릅니다. 해당 표를 따로 선택하세요.')
    return custom?options.keys[j]:key
   })
   const signature=items=>items.filter(k=>k!=='skip').sort().join(',')
   if(signature(keys)!==signature(options.keys)||guessBasis(target,doc.base,year)!==guessBasis(g,doc.base,year))throw Error(target.name+'의 열 구성이 다릅니다. 해당 표를 따로 선택하거나 동일한 양식을 사용하세요.')
   return {...job(target,people,{...options,keys}),room}
  })
 }else if(scope==='bundle'){
  jobs=groups.filter(gr=>gr.people.length).map(({people,room})=>({...job(g,people,options),room}))
 }else{
  const people=scope==='all'?groups.flatMap(room=>room.people):groups.find(group=>group.room===+scope)?.people||[]
  jobs=[job(g,people,options)]
 }
 return {jobs,rooms:groups.map(v=>v.room),changed:jobs.reduce((n,j)=>n+j.replaced,0),count:jobs.reduce((n,j)=>n+j.preview.length,0)}
}
