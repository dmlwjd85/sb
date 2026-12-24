import {validTraits,inputTraits} from './traits.js'
// Immutable identifiers keep historical marks intact through renames,
// disabling an item or switching between binary and detailed entry.
export const defaults=[
 {id:'life',name:'생활 습관'},
 {id:'study',name:'학습 참여'},
 {id:'social',name:'또래 협력'}
]
export const scale=['매우 긍정','긍정','보통','부정','매우 부정']
const known=new Set(defaults.map(x=>x.id))
const validId=id=>known.has(id)||/^x[a-f0-9]{16}$/.test(id)
export const custom=id=>!known.has(id)
// Only explicit, affirmative head-class labels in checkbox mode are binding.
// Ratings, hidden columns and similarly named notes remain ordinary criteria.
export function headCriterion(item){
 if(!custom(item.id)||item.hidden)return false
 const name=item.name.normalize('NFC').replace(/[\s·_()[\]＊*]/g,'')
 return /^부장(?:님|교사|선생님)?(?:반|학급)(?:필수(?:조건)?(?:배정|지정)?|(?:배정|지정)(?:필수(?:조건)?)?)?$/.test(name)
}
export const markedForHead=(rubric,p)=>!!(p.marks&&!rubric?.advanced&&rubric?.items?.some(item=>p.marks['c'+item.id]===1&&headCriterion(item)))
export function criteria(value){
 const items=value?.items??defaults
 if(!Array.isArray(items)||items.length>64)throw Error('분류 항목 수를 확인하세요.')
 const ids=new Set(),names=new Set()
 const normalized=items.map(raw=>{
  const {id,hidden}=raw,name=String(raw.name??'').trim().normalize('NFC')
  if(!validId(id)||ids.has(id))throw Error('분류 항목을 다시 확인하세요.')
  const key=name.replace(/\s/g,'').toLowerCase()
  if(!key||name.length>18||/[\p{Cc}\p{Cf}<>]/u.test(name)||/^[=+\-@]/.test(name))throw Error('항목명은 1~18자로 입력하세요. 수식과 특수 기호는 사용할 수 없습니다.')
  if(names.has(key))throw Error('같은 항목이 이미 있습니다. 숨긴 항목도 확인하세요.')
  ids.add(id);names.add(key)
  return {id,name,hidden:!!hidden}
 })
 if(value?.traits!==undefined&&!validTraits(value.traits))throw Error('학생 특성 항목을 다시 확인하세요.')
 return {advanced:!!value?.advanced,items:normalized,version:String(value?.version||''),
  ...(value?.traits!==undefined?{traits:inputTraits(value)}:{})}
}
export function axes(value){
 const {advanced,items}=criteria(value)
 return items.filter(x=>!x.hidden&&(advanced||custom(x.id))).map(x=>({...x,key:(advanced?'r':'c')+x.id}))
}
export function validMarks(marks){
 return !marks||typeof marks==='object'&&!Array.isArray(marks)&&Object.entries(marks).every(([k,v])=>
  validId(k.slice(1))&&(k[0]==='c'?v===1:k[0]==='r'&&Number.isInteger(v)&&v>=1&&v<=5))
}
export function mergeMarks(base,changed){
 const result={...base}
 for(const [k,v] of Object.entries(changed||{})){
  if(v)result[k]=v
  else delete result[k]
 }
 if(!validMarks(result))throw Error('등급은 1~5 사이의 정수로 입력하세요.')
 return result
}
export function difference(before,after){
 const keys=new Set([...Object.keys(before||{}),...Object.keys(after||{})])
 return Object.fromEntries([...keys].filter(k=>before?.[k]!==after?.[k]).map(k=>[k,after?.[k]||null]))
}
export const captions=(rubric,p)=>axes(rubric).filter(x=>p.marks?.[x.key]).map(x=>x.name+(rubric.advanced?' '+p.marks[x.key]+'등급':''))
// The grade owns the list. An alternative may skip individual columns
// without suppressing future additions or overriding a required placement.
export const validOmissions=ids=>Array.isArray(ids)&&ids.length<=64&&ids.every(validId)&&new Set(ids).size===ids.length
export const optionalAxes=rubric=>axes(rubric).filter(item=>rubric?.advanced||!headCriterion(item))
export function distributionAxes(rubric,balance){
 if(!rubric?.advanced&&balance.tags===false&&!rubric?.traits&&!balance.omitAxes)return []
 return optionalAxes(rubric).filter(item=>!balance.omitAxes?.includes(item.id))
}
// Center each measured value against that item's observed mean. A missing
// value contributes neither a score nor a count. Separate counts per level
// distinguish a 1+5 pair from two 3s even when the averages match.
export function dimensions(rubric,active,balance){
 const columns=distributionAxes(rubric,balance)
 return columns.flatMap(({key})=>{
  const values=active.map(p=>p.marks?.[key]).filter(Boolean)
  if(!values.length)return []
  const mean=values.reduce((a,b)=>a+b,0)/values.length
  return [{key,mean}]
 })
}
export function measurements(columns,p,inc){
 for(const {key,mean} of columns){
  const n=p.marks?.[key]
  if(!n)continue
  if(key[0]==='c')inc('t'+key)
  else{
   inc('d'+key+'_'+n)
   inc('v'+key)
   inc('a'+key,n-mean)
  }
 }
}
