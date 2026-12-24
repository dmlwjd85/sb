import {visibleTags} from './traits.js'
import {axes} from './criteria.js'
import {columnLookup,markValue,sexOf,scoreOf,tags,flags} from './engine.js'
import {parts} from './entry.js'

// Parse the whole clipboard before editing any cell. Only touch columns that
// were actually supplied, so pasting scores never clears the rest of a row.
export function quickRows(text,target='name',room={},rubric){
 const lines=text.replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n')
 if(!lines.some(v=>v.trim()))return []
 const commaNames=!text.includes('\t')&&target==='name'&&/[,，]/.test(text)
 const table=lines.map(line=>line.split('\t').map(v=>v.trim()))
 const first=(commaNames?parts(lines[0]):table[0]).map(columnLookup(rubric))
 if(commaNames&&!first.includes('rank'))return parts(text).map(name=>({name}))
 if(table.length>3001)throw Error('한 작업당 3,000명까지 가능합니다.')
 const width=Math.max(...table.map(row=>row.length))
 let keys
 if(first.includes('name')||first.includes('rank')||(first.filter(Boolean).length>=2)||(table.length>1&&width===1&&['score','rank','num','sex','past','note','apart','together','fixed'].includes(first[0]))){
  keys=first
  table.shift()
 }else if(width===1)keys=[target]
 else if(['apart','together','fixed'].includes(target)){
  const order=['apart','together','fixed']
  keys=order.slice(order.indexOf(target))
 }else if(['sex','score','past','note'].includes(target)){
  const order=['sex','score','past','note']
  keys=order.slice(order.indexOf(target))
 }else{
  const numbered=table.every(row=>!row[0]||/^\d+번?$/.test(row[0]))
  keys=numbered?['num','name']:['name']
  const next=table.find(row=>row[keys.length])?.[keys.length]
  if(!next||scoreOf(next)===null)keys.push('sex')
  keys.push('score','past','note')
 }
 if(keys.includes('rank'))throw Error('석차·순위 열은 빠른 입력에서 붙여넣을 수 없습니다. 엑셀 불러오기나 ‘순위 입력’을 이용하세요.')
 if(width>keys.length||keys.some(k=>!k)||new Set(keys).size!==keys.length)
  throw Error('열을 구분하기 어렵습니다. 필요한 열만 복사하거나 명단 화면에서 ‘표 붙여넣기’를 이용하세요.')
 keys=keys.slice(0,width)
 const extra=axes(rubric).filter(item=>keys.includes(item.key))
 const hasTags=keys.some(k=>Object.hasOwn(tags,k)||['sport','labels','life'].includes(k))
 return table.map((row,i)=>{
  const values=Object.fromEntries(keys.map((k,j)=>[k,row[j]||'']))
  const fail=msg=>{throw Error('붙여넣기 '+(i+1)+'번째 줄 · '+msg)}
  for(const k of ['grade','prev']){
   if(values[k]&&room[k]&&parseInt(values[k])!==parseInt(room[k]))fail('선택한 학년·반과 다릅니다.')
   delete values[k]
  }
  if(values.fixed)values.fixed=values.fixed.replace(/반$/,'')
  if(values.num)values.num=values.num.replace(/번$/,'')
  if(values.sex){
   values.sex=sexOf(values.sex)
   if(!values.sex)fail('성별을 남 또는 여로 입력하세요.')
  }
  if(values.score&&scoreOf(values.score)===null)fail('점수는 숫자로 입력하세요.')
  for(const {key,name} of extra){
   const n=markValue(key,values[key])
   if(n===null)fail(name+' 항목은 '+(rubric.advanced?'1~5등급':'O 또는 X')+'으로 입력하세요.')
   if(values[key]){values.marks??={};values.marks[key]=n}
   delete values[key]
  }
  if(hasTags){
   values.tags=visibleTags(rubric,flags(k=>values[k]||''))
   if(values.tags.includes('high')&&values.tags.includes('mid'))fail('생활지도 필요 상·중에서 하나만 선택하세요.')
   for(const key of [...Object.keys(tags),'sport','life','labels'])delete values[key]
  }
  return values
 })
}

// A selection from Hancom can be a column or several table cells per line.
// Keep repeated names in source order. The teacher confirms the numbered preview.
export function nameOnlyRows(text){
 const cleaned=text.normalize('NFC').replace(/[\u200b\uFEFF]/gu,'').replace(/[\u0007\u000b\u000c\u2028\u2029]/gu,'\n')
 const names=[]
 for(const value of cleaned.split(/[\r\n\t,，;；、]+/u)){
  const cell=value.trim().replace(/^(?:[•●▪]|\(?\d+\s*(?:번|[.)])?)(?:\s+|(?=[가-힣A-Za-z]))/u,'').trim()
  if(!cell||/^(?:번호|순번|연번|이\s*름|성\s*명|학생\s*(?:이름|성명)|\d+\s*[.번)]?)$/u.test(cell))continue
  if(/^(?:남|여|남자|여자|성별|점수|학년|기존\s*반)$/u.test(cell)||!/[\p{L}]/u.test(cell))
   throw Error('이름 부분만 복사해 주세요. 성별·점수가 있는 표는 빠른 입력에 붙여넣으세요.')
  const words=cell.split(/\s+/u)
  const hangul=words.every(w=>/^[가-힣]+$/u.test(w))
  if(hangul&&words.length>1&&words.join('').length<=4&&words.some(w=>w.length===1))names.push(words.join(''))
  else if(hangul&&words.every(w=>w.length>1))names.push(...words)
  else names.push(cell)
  if(names.length>3000)throw Error('한 번에 3,000명까지 가능합니다.')
 }
 return names.map(name=>({name}))
}
