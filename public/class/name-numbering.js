import {departing,foreignScript,originalOrder,priorityName,rosterNumbers} from './engine.js'

// The draft stays local to the dialog. The preview and all exports use the
// same roll-number calculation, including when a class has multiple matches.
export function numberingDialog(state,{dialog,esc,finish}){
 const draft={first:!!state.nameNumbering?.first,overrides:{...state.nameNumbering?.overrides}}
 const choice=(value,title,detail)=>'<label><input type="radio" name="nameMode" value="'+value+'" '+
  (draft.first===(value==='first')?'checked':'')+'><span><b>'+title+'</b><small>'+detail+'</small></span></label>'
 dialog('외국어 이름 번호 설정',
  '<div class="number-modes">'+choice('normal','가나다순','모두 기존 이름순으로 정렬')+
  choice('first','외국어 이름 1번부터','여러 명이면 1번, 2번 순서로 배정')+'</div>'+
  '<section id="nameSelection"><p>한글 이외의 글자가 있는 이름을 자동으로 체크합니다. 숫자·기호는 제외합니다. 한글로 적은 이름은 검색해 직접 체크하세요.</p>'+
  '<div class="number-search"><input id="numberQuery" type="search" autocomplete="off" aria-label="이름 또는 출신 반 검색" placeholder="이름 또는 출신 반 검색">'+
  '<label class="row"><input type="checkbox" id="allNames">전체 명단</label></div>'+
  '<div class="apart"><strong id="priorityCount" aria-live="polite"></strong><button type="button" class="text" id="autoNames">자동 선택으로 복원</button></div>'+
  '<div id="numberList"></div></section>'+
  '<p class="hint">이 학년의 모든 안에 적용됩니다. 배정된 반과 기존 번호는 그대로 두고 배정표·엑셀·인쇄의 새 번호만 바꿉니다. 전출 예정 학생은 항상 맨 뒤에 둡니다.</p>',
  finish('saveNumbering','적용'),'number-choices')
 const root=document.querySelector('#modal .number-modes').parentElement
 const get=id=>root.querySelector('#'+id)
 const plan=state.plans[state.active],people=[...state.people].sort(originalOrder)
 const assigned=p=>plan?.[p.id]
 const groups=Array.from({length:state.k},()=>[])
 if(plan)for(const p of people)groups[assigned(p)-1].push(p)
 const list=get('numberList'),query=get('numberQuery'),all=get('allNames')
 const key=text=>text.normalize('NFC').toLowerCase().replace(/\s/g,'')
 const origin=p=>[p.prev&&p.prev.replace(/반$/,'')+'반',p.num&&p.num.replace(/번$/,'')+'번'].filter(Boolean).join(' ')
 function draw(){
  get('nameSelection').hidden=!draft.first
  if(!draft.first)return
  const term=key(query.value)
  const checked=p=>priorityName(draft,p)
  const matches=people.filter(p=>term?key(origin(p)+' '+p.name).includes(term):all.checked||foreignScript(p.name)||checked(p))
  const preview=new Map()
  const work={...state,nameNumbering:draft}
  if(plan)for(const group of groups)for(const {p,no} of rosterNumbers(work,group))preview.set(p.id,no)
  get('priorityCount').textContent='우선 번호 '+people.filter(p=>!departing(p)&&checked(p)).length+'명'+(plan?' · 적용 미리보기':'')
  list.innerHTML=matches.map(p=>{
   const target=plan?assigned(p)+'반 '+preview.get(p.id)+'번':''
   return '<label><input type="checkbox" data-number-id="'+p.id+'" '+(checked(p)&&!departing(p)?'checked ':'')+(departing(p)?'disabled':'')+'>'+
    '<span><b>'+esc(p.name)+'</b><small>'+esc(origin(p))+'</small></span><strong>'+(departing(p)?'전출 예정 · ':'')+target+'</strong></label>'
  }).join('')||'<p class="hint">'+(term?'검색 결과가 없습니다.':people.length?'자동 선택된 이름이 없습니다. 이름을 검색하거나 전체 명단에서 선택하세요.':'명단을 가져오면 자동 선택됩니다.')+'</p>'
 }
 root.querySelector('.number-modes').onchange=e=>{draft.first=e.target.value==='first';draw()}
 query.oninput=draw
 all.onchange=()=>{query.value='';draw()}
 get('autoNames').onclick=()=>{draft.overrides={};query.value='';all.checked=false;draw()}
 list.onchange=e=>{
  const id=Number(e.target.dataset.numberId),p=state.people.find(v=>v.id===id)
  if(!p||departing(p))return
  if(e.target.checked===foreignScript(p.name))delete draft.overrides[id]
  else draft.overrides[id]=e.target.checked
  const top=list.scrollTop
  draw()
  list.scrollTop=top
  list.querySelector('[data-number-id="'+id+'"]')?.focus({preventScroll:true})
 }
 draw()
 root.numbering=()=>draft
}
