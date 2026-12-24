import {balanceChecks,sportModes,traitChecklist,bindTraitChecklist} from './balance-options.js'
import {headCount} from './engine.js'
import {captureSettings} from './plan-settings.js'
import {groupFor,planLabel,planNumber} from './plan-sets.js'
import {links,mergeRules,parseList} from './entry.js'

// The entire editor is local to this dialog. Even temporary invalid choices
// must not schedule a checkpoint or send a change to a homeroom teacher.
export function planDialog(s,{dialog,btn,opt,esc,fullname,message},preset={}){
 const cfg=captureSettings(s),b=cfg.balance
 Object.assign(b,preset.balance)
 if(preset.head!==undefined)cfg.head=preset.head
 if(preset.placements)cfg.placements=preset.placements
 const people=new Map(s.people.map(p=>[p.id,p]))
 const options=(n,unit,value)=>Array.from({length:n},(_,i)=>opt(i+1,(i+1)+unit,value)).join('')
 const field=(title,id,html)=>'<label>'+title+'<select id="'+id+'">'+html+'</select></label>'
 const full=s.plans.length>=3
 const available=Array.from({length:12},(_,i)=>i+1).filter(k=>(groupFor(s,k)?.plans.length||0)<3)
 if(!available.length)return message('모든 학급 수에 3개 안이 있습니다. 필요 없는 안을 먼저 삭제하세요.')
 const initial=full?(available.find(k=>k>s.k)??available.at(-1)):s.k
 const counts=Array.from({length:12},(_,i)=>i+1).map(k=>opt(k,k+'개 반'+(available.includes(k)?'':' · 3개 저장됨'),initial)).join('')
 dialog('다른 안 만들기',
  '<p class="variant-note"><b>'+planLabel(s)+'</b>의 조건을 복사했습니다. 기존 배정안과 이동 고정은 그대로 남습니다.</p>'+
  '<div class="variant-fields">'+field('학급 수','newCount',counts)+field('반별 최대 인원','newCap',opt(0,'자동',b.cap)+options(60,'명',b.cap))+
  field('부장님 반','newHead','')+'</div><div id="planEstimate" role="status"></div>'+
  '<h3>배정 기준</h3><div class="variant-flags">'+balanceChecks(b,true)+'</div>'+
  field('축구·배구','newSport',Object.entries(sportModes).map(([key,label])=>opt(key,label,b.sport)).join(''))+
  traitChecklist(s.criteria,b)+
  '<details id="variantMore"><summary>학생별 지정 반 · 함께 · 분리 조건</summary>'+
   '<p class="hint">명단에 있는 함께·분리 조건 '+s.rules.length+'건과 부장님 반 필수 조건은 유지합니다. 여기서 추가한 조건은 새 안에만 적용됩니다.</p>'+
   '<div class="variant-add"><select id="newKind" aria-label="조건 종류">'+opt('same','함께 배정')+opt('apart','분리 배정')+opt('fixed','지정 반')+opt('lead','부장님 반')+'</select>'+
   '<input aria-label="학생 이름 또는 반과 번호" id="newNames" placeholder="이름, 이름 또는 1반 3번, 2반 5번"><select id="newRoom" aria-label="지정 반" hidden></select>'+
   '<button type="button" id="addVariantRule">추가</button></div><div id="variantRules"></div></details>'+
   '<p class="hint">학생 명단은 모든 안에서 공유합니다. 카드 이동 고정은 새 안에 복사되지 않습니다.</p>',
  btn('cancel','취소')+btn('createPlan','새 안 추가','plus','primary'),'variant-editor')
 const root=document.querySelector('#modal.variant-editor')
 const get=id=>root.querySelector('#'+id)
 const readTraits=bindTraitChecklist(root)
 if(preset.placements)get('variantMore').open=true
 const action=root.querySelector('[data-act=createPlan]')
 const num=id=>Number(get(id).value)
 function roomChoices(){
  const k=num('newCount')
  if(cfg.head>k)cfg.head=0
  get('newHead').innerHTML=opt(0,'미지정',cfg.head)+options(k,'반',cfg.head)
  get('newRoom').innerHTML=options(k,'반',num('newRoom')||1)
 }
 function drawRules(){
  const title=id=>esc(fullname(people.get(id)))
  const row=(text,attr)=>'<div>'+text+'<button type="button" class="text" '+attr+'>제외</button></div>'
  get('variantRules').innerHTML=cfg.placements.map((p,i)=>row(title(p.id)+' · '+(p.lead?'부장님 반':p.fixed+'반 지정'),'data-placement="'+i+'"')).join('')+
   cfg.extras.map((r,i)=>row(title(r.a)+' · '+title(r.b)+(r.same?' 함께':' 분리'),'data-pair="'+i+'"')).join('')
 }
 function update(){
  get('error').hidden=true
  const k=num('newCount')
  const group=groupFor(s,k)
  const taken=group?.plans.map((_,i)=>planNumber(group,i))||[]
  const slot=[1,2,3].find(n=>!taken.includes(n))
  const n=s.people.filter(p=>headCount(p,b)).length
  const low=Math.floor(n/k),high=Math.ceil(n/k)
  const problem=!slot?'이미 3개 안이 있습니다. 다른 학급 수를 선택하세요.':
   b.cap&&high>b.cap?'반별 최대 인원을 '+high+'명 이상이나 자동으로 바꿔 주세요.':
   cfg.placements.some(p=>!p.lead&&p.fixed>k)?'학생별 지정 반에 '+k+'반을 넘는 조건이 있습니다. 아래에서 확인하세요.':
   !cfg.head&&cfg.placements.some(p=>p.lead)?'부장님 반을 선택하세요.':''
  get('planEstimate').textContent='배정 '+n+'명 · 반당 '+low+(low===high?'':'~'+high)+'명 예상'+(problem?'　'+problem:'')
  get('planEstimate').classList.toggle('warn',!!problem)
  action.disabled=!!problem
  action.textContent=slot?k+'개 반 · '+slot+'안 추가':'새 안 추가'
 }
 function addRule(){
  const kind=get('newKind').value
  const ids=parseList(s.people,get('newNames').value)
  if(!ids.length)throw Error('학생 이름 또는 반과 번호를 입력하세요.')
  if(kind==='fixed'||kind==='lead'){
   cfg.placements=cfg.placements.filter(p=>!ids.includes(p.id))
   for(const id of ids)cfg.placements.push({id,lead:kind==='lead',fixed:kind==='lead'?cfg.head:num('newRoom')})
  }else{
   const added=links(ids,kind==='same')
   const prior=mergeRules(s.people,s.rules,cfg.extras)
   const changes=mergeRules(s.people,prior,added).slice(prior.length)
   if(!changes.length)throw Error('이미 적용된 조건입니다.')
   cfg.extras.push(...changes)
  }
  get('newNames').value=''
  drawRules();update()
 }
 get('addVariantRule').onclick=()=>{try{addRule()}catch(e){message(e.message)}}
 get('variantRules').onclick=e=>{
  const {pair,placement}=e.target.dataset
  if(pair!==undefined)cfg.extras.splice(+pair,1)
  else if(placement!==undefined)cfg.placements.splice(+placement,1)
  else return
  drawRules();update()
 }
 const body=root.querySelector('.dbody')
 body.onchange=e=>{
  const el=e.target
  if(el.id==='newCount')roomChoices()
  if(el.id==='newHead')cfg.head=num('newHead')
  if(el.id==='newCap')b.cap=num('newCap')
  if(el.id==='newSport')b.sport=el.value
  if(el.dataset.variant)b[el.dataset.variant]=el.checked
  if(el.id==='newKind')get('newRoom').hidden=el.value!=='fixed'
  update()
 }
 roomChoices();drawRules();update()
 body.readVariant=()=>{
  if(get('newNames').value.trim())addRule()
  const settings=structuredClone(cfg)
  settings.balance.traits=readTraits()
  const axes=[...root.querySelectorAll('[data-plan-axis]')]
  if(axes.length)settings.balance.omitAxes=axes.filter(el=>!el.checked).map(el=>el.value)
  for(const p of settings.placements)if(p.lead)p.fixed=settings.head
  return {k:num('newCount'),settings}
 }
}
