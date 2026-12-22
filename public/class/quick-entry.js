import {keyOf,sexOf,scoreOf,tags,flags} from './engine.js'
import {parts} from './entry.js'

// Parse the whole clipboard before editing any cell. Only touch columns that
// were actually supplied, so pasting scores never clears the rest of a row.
export function quickRows(text,target='name',room={}){
 const lines=text.replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n')
 if(!lines.some(v=>v.trim()))return []
 if(!text.includes('\t')&&target==='name'&&/[,，]/.test(text))return parts(text).map(name=>({name}))
 const table=lines.map(line=>line.split('\t').map(v=>v.trim()))
 const first=table[0].map(keyOf)
 if(table.length>3001)throw Error('한 작업당 3,000명까지 가능합니다.')
 const width=Math.max(...table.map(row=>row.length))
 let keys
 if(first.includes('name')||(first.filter(Boolean).length>=2)||(table.length>1&&width===1&&['score','num','sex','past','note','apart','together','fixed'].includes(first[0]))){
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
 if(width>keys.length||keys.some(k=>!k)||new Set(keys).size!==keys.length)
  throw Error('열을 구분하기 어렵습니다. 필요한 열만 복사하거나 명단 화면에서 ‘표 붙여넣기’를 이용하세요.')
 keys=keys.slice(0,width)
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
  if(hasTags){
   values.tags=flags(k=>values[k]||'')
   if(values.tags.includes('high')&&values.tags.includes('mid'))fail('생활지도 상·중에서 하나만 선택하세요.')
   for(const key of [...Object.keys(tags),'sport','life','labels'])delete values[key]
  }
  return values
 })
}
