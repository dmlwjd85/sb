import {distributedTraits,validTraits} from './traits.js'
// A small record of the last allocation, independent of later edits. Do not
// copy names, per-student relationships or the roster into the run history.
import {distributionAxes,markedForHead} from './criteria.js'
import {fixedRoom,headCount,requiresHead} from './engine.js'
import {planContext} from './plan-settings.js'

const toggles=['sex','score','prev','past','tags','names','ignoreOut']
export function runConditions(s){
 const {people,balance,head,rules,planRules=[],criteria}=s
 const selected=people.filter(p=>headCount(p,balance))
 const pairs=(rules,same)=>rules.filter(r=>r.same===same).length
 return {
  head,cap:balance.cap,sport:balance.sport,traits:distributedTraits(criteria,balance),
  ...Object.fromEntries(toggles.map(key=>[key,!!balance[key]])),
  total:people.length,assigned:selected.length,
  ranked:selected.filter(p=>p.rank).length,scored:selected.filter(p=>!p.rank&&p.score!=null).length,
  fixed:people.filter(p=>fixedRoom(s,p)).length,
  lead:people.filter(p=>requiresHead(s,p)).length,
  mandatory:people.filter(p=>markedForHead(criteria,p)).length,
  together:pairs(rules,true),apart:pairs(rules,false),
  extraTogether:pairs(planRules,true),extraApart:pairs(planRules,false),
  pins:Object.keys(s.locks?.[s.active]||{}).length,
  advanced:!!criteria?.advanced,axes:distributionAxes(criteria,balance).map(x=>x.name)
 }
}

export function recordRun(state,i=state.active){
 state.planRuns??=state.plans.map(()=>null)
 state.planRuns[i]=runConditions(planContext(state,i))
}

export function validRun(value,k){
 if(value==null)return true
 const count=n=>Number.isSafeInteger(n)&&n>=0
 return (value.traits===undefined||validTraits(value.traits))&&count(value.head)&&value.head<=k&&count(value.cap)&&value.cap<=60&&
  ['none','even','team','split'].includes(value.sport)&&
  [...toggles,'advanced'].every(key=>typeof value[key]==='boolean')&&
  ['total','assigned','ranked','scored','fixed','lead','mandatory','together','apart','extraTogether','extraApart','pins'].every(key=>count(value[key]))&&
  Array.isArray(value.axes)&&value.axes.length<=64&&value.axes.every(n=>typeof n==='string'&&n.length<=18)
}
