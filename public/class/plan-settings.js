// Keep roster information and homeroom requests shared. Only the head's
// allocation choices and extra simulation rules vary between alternatives.
export function captureSettings(s){
 const placements=s.people.filter(p=>p.fixed||p.lead).map(p=>({id:p.id,fixed:p.fixed,lead:!!p.lead}))
 return {head:s.head,balance:{...s.balance},placements,extras:structuredClone(s.planRules||[])}
}

export function planContext(s,i=s.active){
 const settings=s.planSettings?.[i]
 if(!settings||i===s.active)return s
 return {...s,...applySettings(s,settings),active:i}
}

export function applySettings(s,settings,prior){
 const fixed=new Map(settings.placements.map(p=>[p.id,p]))
 const people=s.people.map(p=>{
  if(prior&&!prior[p.id])return p
  const saved=fixed.get(p.id)
  return {...p,fixed:saved?.fixed||0,lead:!!saved?.lead}
 })
 return {people,head:settings.head,balance:{...settings.balance},planRules:structuredClone(settings.extras)}
}
