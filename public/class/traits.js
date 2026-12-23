// The grade sets the input columns. A simulation can use a subset of these
// columns without changing the form for the rest of the school.
export const tags={multi:'다문화',special:'특수교육 대상',high:'생활지도 필요 상',mid:'생활지도 필요 중',support:'학습 지원',model:'모범 행동',soccer:'축구',volley:'배구',out:'전출 예정'}
export const traitKeys=Object.keys(tags)
export const sports=['soccer','volley']
export const coreTraits=traitKeys.filter(key=>key!=='out'&&!sports.includes(key))
export const validTraits=keys=>Array.isArray(keys)&&keys.length<=traitKeys.length&&
 keys.every(key=>traitKeys.includes(key))&&new Set(keys).size===keys.length

export function inputTraits(rubric){
 return Array.isArray(rubric?.traits)?traitKeys.filter(key=>rubric.traits.includes(key)):traitKeys
}
export function inputField(rubric,key){
 const allowed=inputTraits(rubric)
 if(key==='life')return allowed.includes('high')||allowed.includes('mid')
 if(key==='sport')return sports.some(k=>allowed.includes(k))
 if(key==='labels')return allowed.length>0
 return !Object.hasOwn(tags,key)||allowed.includes(key)
}
export function visibleTags(rubric,values=[]){
 const keys=inputTraits(rubric)
 return values.filter(key=>keys.includes(key))
}
export function distributedTraits(rubric,balance){
 return inputTraits(rubric).filter(key=>{
  if(key==='out')return false
  if(sports.includes(key)&&balance.sport==='none')return false
  if(Array.isArray(balance.traits))return balance.traits.includes(key)
  return sports.includes(key)||!!balance.tags||Array.isArray(rubric?.traits)
 })
}

// Retain the hidden values and the original order on a no-op edit. An
// explicit change of guidance level replaces the other (exclusive) level.
export function editTags(rubric,previous=[],checked=[]){
 const visible=inputTraits(rubric)
 const selected=checked.filter(key=>visible.includes(key))
 const keep=previous.filter(key=>visible.includes(key)?selected.includes(key):
  !(key==='high'&&selected.includes('mid')||key==='mid'&&selected.includes('high')))
 return [...new Set([...keep,...selected])]
}
