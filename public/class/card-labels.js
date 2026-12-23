import {visibleTags} from './traits.js'
import {tags} from './engine.js'
import {axes} from './criteria.js'

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const shortTag={multi:'다문화',special:'특수',support:'학습',model:'모범',soccer:'축구',volley:'배구',out:'전출'}
const guidance=values=>values.includes('high')?'high':values.includes('mid')?'mid':''

// The text alternative stays available even when the compact card has no room for a badge.
export function nameBadge(p,show=true,rubric){
 const gender=p.sex==='남'?'boy':p.sex==='여'?'girl':'unknown'
 const level=show&&guidance(visibleTags(rubric,p.tags))
 const hint=(p.sex?p.sex+'학생':'성별 미입력')+(level?' · '+tags[level]:'')
 return '<b class="pupil-name '+gender+(level?' care-'+level:'')+'" title="'+hint+'" aria-label="'+esc(p.name)+' · '+hint+'">'+esc(p.name)+'</b>'
}

export function shortFlags(state,p,room,person){
 const flags=[]
 if(room)flags.push(['지정','amber',(room===state.head?'부장님 반 · ':'')+room+'반 지정'])
 for(const key of visibleTags(state.criteria,p.tags))if(shortTag[key])flags.push([shortTag[key],'tag-'+key,tags[key]])
 for(const {key,name} of axes(state.criteria)){
  const mark=p.marks?.[key]
  if(mark)flags.push([Array.from(name).slice(0,2).join('')+(state.criteria.advanced?mark:''),'level-card',name+(state.criteria.advanced?' '+mark+'등급':'')])
 }
 for(const {a,b,same} of [...state.rules,...(state.planRules||[])]){
  if(p.id!==a&&p.id!==b)continue
  const peer=person(p.id===a?b:a)
  const label=same?'함께':'분리'
  flags.push([label,same?'':'tag-high',label+' · '+peer.name])
 }
 if(!flags.length)return ''
 const full=flags.map(f=>esc(f[2])).join('  /  ')
 const items=flags.slice(0,2).map(([text,color],i)=>{
  const label=text==='다문화'?'<span class="full-label">다문화</span><span class="abbr">다</span>':esc(text)
  return '<span class="short-tag '+color+'">'+label+(flags.length>i+1?'<sup>+</sup>':'')+'</span>'
 })
 return '<span class="short-tags" data-tag-tip="'+full+'">'+items.join('')+'</span>'
}
