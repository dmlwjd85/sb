import {scoreOf,originalOrder} from './engine.js'

export function insertRank(order,id,slot){
 const rest=order.filter(v=>v!==id)
 if(slot!==null)rest.splice(Math.min(Math.max(slot,0),rest.length),0,id)
 return rest
}
// Work on one classroom at a time. Sort the groups, never the input rows:
// their original positions are also used to resolve classroom conditions.
export function settleRanks(rows,groupOf,occupied=new Set()){
 const result={discardedOccupied:0,discardedIncomplete:0,tieGroups:0,tieStudents:0}
 const groups=new Map()
 for(const row of rows){
  const key=groupOf(row)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(row)
 }
 for(const [key,group] of groups){
  if(occupied.has(key)||group.some(p=>p.rank==null)){
   if(occupied.has(key))result.discardedOccupied++
   else result.discardedIncomplete++
   for(const p of group)delete p.rank
   continue
  }
  group.sort((a,b)=>a.rank-b.rank||originalOrder(a,b))
  for(let i=0;i<group.length;){
   let end=i+1
   while(end<group.length&&group[end].rank===group[i].rank)end++
   if(end-i>1){result.tieGroups++;result.tieStudents+=end-i}
   for(;i<end;i++)group[i].rank=i+1
  }
 }
 return result
}
// The caller supplies the selected classroom. New students may not exist yet.
export function applyRank(people,id,rank){
 const order=people.filter(p=>p.id!==id).sort((a,b)=>a.rank-b.rank).map(p=>p.id)
 return insertRank(order,id,rank-1).map((id,i)=>({id,rank:i+1}))
}
export function byScore(people){
 const scored=people.filter(p=>Number.isFinite(p.score)).sort((a,b)=>b.score-a.score)
 return {order:scored.map(p=>p.id),ties:new Set(scored.filter((p,i)=>p.score===scored[i-1]?.score).map(p=>p.score))}
}
export function rankEditor({people,dialog,modal,esc,message,save,draft}){
 const list=structuredClone(people).sort(originalOrder)
 const lookup=new Map(list.map(p=>[p.id,p]))
 let order=list.filter(p=>p.rank).sort((a,b)=>a.rank-b.rank).map(p=>p.id)
 let ties=new Set(),drag,undo=[]
 if(draft){order=draft.order;ties=new Set(draft.ties);for(const p of list)p.score=draft.scores[p.id]??null}
 const tool=(a,label,cls='')=>'<button type="button" class="'+cls+'" data-rank="'+a+'">'+label+'</button>'
 dialog('성적 순위 정하기','<div class="rank-toolbar"><span id="rankAdvice">왼쪽 카드를 오른쪽에 놓으세요. 이름을 누르면 맨 아래에 붙습니다.</span><div class="row">'+tool('sort','점수순 정렬','soft')+tool('undo','되돌리기')+tool('clear','비우기')+'</div></div>'+
 '<div class="rank-panes"><section><div class="rank-caption"><b>우리 반</b><span id="leftCount"></span><span>번호순 · 점수 입력</span></div><div id="waiting" class="rank-scroll"></div></section>'+
 '<section><div class="rank-caption"><b>성적 순위</b><span id="rightCount"></span><span>상위부터 아래로</span></div><div id="ranked" class="rank-scroll"></div></section></div>',
 '<span id="rankingStatus" role="status"></span>'+tool('approve','동점 순서 확인','soft')+tool('save','순위 확정','primary'),'ranking')
 const find=q=>modal.querySelector(q)
 const waiting=find('#waiting'),ranked=find('#ranked'),status=find('#rankingStatus')
 ranked.snapshot=()=>({kind:'ranking',order,ties:[...ties],scores:Object.fromEntries(list.map(p=>[p.id,p.score])),
  editing:Object.fromEntries([...modal.querySelectorAll('[data-rank-id] input')].map(el=>[el.closest('[data-rank-id]').dataset.rankId,el.value]))})
 const error=find('#error')
 const number=n=>String(n).padStart(2,'0')
 const max=list.length
 const clearing=()=>!order.length&&list.some(p=>p.rank)
 modal.style.setProperty('--rank-n',Math.max(1,max))
 function card(id,index){
  const p=lookup.get(id),inList=index>=0
  return '<div class="rank-card'+(ties.has(p.score)?' tied':'')+'" data-rank-id="'+id+'">'+
   '<button type="button" class="grab-name" aria-label="'+esc(p.name)+(inList?' 순위 이동':' 순위에 추가')+'"><i>⠿</i><b>'+(inList?number(index+1)+'위':esc(p.num)+'번')+'</b><span>'+esc(p.name)+'</span>'+(inList?'<small>'+esc(p.num)+'번</small>':'')+(ties.has(p.score)?'<em>동점</em>':'')+'</button>'+
   '<input aria-label="'+esc(p.name)+' 점수" inputmode="decimal" placeholder="점수" value="'+esc(p.score??'')+'">'+
   (inList?'<div class="rank-arrows">'+tool('up','↑')+tool('down','↓')+tool('remove','×')+'</div>':tool('add','＋'))+'</div>'
 }
 function info(){
  find('#leftCount').textContent='남은 학생 '+(max-order.length)+'명'
  find('#rightCount').textContent=order.length+' / '+max+'명'
  find('[data-rank=approve]').hidden=!ties.size
  find('[data-rank=undo]').disabled=!undo.length
  status.textContent=clearing()?'비우기':ties.size?'동점 '+ties.size+'그룹 · 교사가 순서를 정한 뒤 확인하세요.':order.length===max?'모든 학생의 순위를 정했습니다.':(max-order.length)+'명을 더 배치해 주세요.'
 }
 function render(focus){
  const scroll=[waiting.scrollTop,ranked.scrollTop],placed=new Set(order)
  waiting.innerHTML=list.filter(p=>!placed.has(p.id)).map(p=>card(p.id,-1)).join('')||'<div class="rank-empty">모두 배치했습니다.<small>카드를 이쪽으로 끌어오면 순위에서 빠집니다.</small></div>'
  ranked.innerHTML=order.map(card).join('')||'<div class="rank-empty"><b>＋</b>첫 학생을 여기에 놓으세요.<small>학생 사이에도 끼워 넣을 수 있습니다.</small></div>'
  waiting.scrollTop=scroll[0];ranked.scrollTop=scroll[1]
  error.hidden=true;info()
  if(draft){
   for(const el of modal.querySelectorAll('[data-rank-id] input')){
    const id=el.closest('[data-rank-id]').dataset.rankId
    if(id in draft.editing)el.value=draft.editing[id]
   }
   draft=null
  }else ranked.dispatchEvent(new Event('rank-changed',{bubbles:true}))
  if(focus){
   const node=find('[data-rank-id="'+focus+'"]')
   node?.scrollIntoView({block:'nearest'})
   node?.classList.add('snapped')
  }
 }
 function record(){
  undo.push({order:[...order],ties:new Set(ties)})
  if(undo.length>60)undo.shift()
 }
 function put(id,index){
  if(index===null&&!order.includes(id))return
  record();order=insertRank(order,id,index)
  render(id)
 }
 function read(){
  for(const field of modal.querySelectorAll('.rank-card input')){
   const value=field.value.trim(),p=lookup.get(+field.parentElement.dataset.rankId)
   const score=scoreOf(value)
   if(value&&score===null){field.focus();message(p.name+' 학생의 점수를 확인하세요.');return false}
   if(p.score!==score){p.score=score;ties=byScore(list).ties}
  }
  return true
 }
 modal.rankController?.abort()
 const controller=modal.rankController=new AbortController()
 const listen=(type,handler)=>modal.addEventListener(type,handler,{signal:controller.signal})
 listen('click',e=>{
  const btn=e.target.closest('button'),act=btn?.dataset.rank
  if(!act&&!btn?.classList.contains('grab-name'))return
  if(!read())return
  const id=+btn.closest('[data-rank-id]')?.dataset.rankId,index=order.indexOf(id)
  if(act==='sort'){
   const sorted=byScore(list)
   if(!sorted.order.length)return message('점수를 먼저 입력하세요. 점수 없이 카드를 직접 옮겨도 됩니다.')
   record();order=sorted.order;ties=sorted.ties;render()
   ranked.scrollTop=0
   if(ties.size)find('.tied')?.scrollIntoView({block:'nearest'})
  }else if(act==='clear'){
   record();order=[];ties=new Set();render()
  }else if(act==='undo'&&undo.length){
   const last=undo.pop();order=last.order;ties=last.ties;render()
  }else if(act==='approve'){
   ties=new Set();render()
  }else if(act==='save'){
   if(clearing())return save(list.map(({id,score})=>({id,score,rank:null})))
   if(order.length!==max)return message('모든 학생을 오른쪽 순위판으로 옮기세요.')
   if(ties.size)return message('동점 학생의 순서를 직접 조정한 뒤 동점 순서 확인을 누르세요.')
   save(order.map((id,i)=>({id,score:lookup.get(id).score,rank:i+1})))
  }else if(act==='up'||act==='down')put(id,index+(act==='up'?-1:1))
  else if(act==='remove')put(id,null)
  else if(id&&index===-1)put(id,order.length)
 })
 listen('keydown',e=>{
  if(e.isComposing)return
  const row=e.target.closest('[data-rank-id]')
  if(!row)return
  if(e.key==='Enter'&&e.target.matches('input')){
   e.preventDefault()
   const input=row.nextElementSibling?.querySelector('input')
   if(read()){input?.select();info()}
  }else if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault()
   const id=+row.dataset.rankId
   if(read()){
    put(id,order.indexOf(id)<0?order.length:order.indexOf(id)+(e.key==='ArrowUp'?-1:1))
    find('[data-rank-id="'+id+'"] .grab-name').focus()
   }
  }
 })
 const inside=(rect,x,y)=>x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom
 function preview(){
  const {x,y,ghost,slot,item}=drag
  ghost.style.transform='translate('+Math.min(innerWidth-ghost.offsetWidth-5,x+10)+'px,'+(y-ghost.offsetHeight-6)+'px)'
  const box=ranked.getBoundingClientRect()
  drag.target=inside(box,x,y)?ranked:inside(waiting.getBoundingClientRect(),x,y)?waiting:null
  waiting.classList.toggle('drop-back',drag.target===waiting&&order.includes(drag.id))
  if(drag.target!==ranked){slot.remove();return}
  const rows=[...ranked.querySelectorAll('.rank-card')].filter(node=>node!==item)
  const top=box.top+ranked.clientTop+parseFloat(getComputedStyle(ranked).paddingTop)
  const stride=drag.stride
  // Compute the target in the list with the moving card removed. The placeholder
  // stays stable while the pointer is over the expanded insertion gap.
  const offset=(y-top+ranked.scrollTop)/stride
  let index=Math.round(offset)
  if(slot.isConnected&&offset>=drag.index&&offset<=drag.index+1)index=drag.index
  else if(slot.isConnected&&offset>drag.index+1)index=Math.round(offset-1)
  index=Math.max(0,Math.min(rows.length,index))
  if(slot.isConnected&&index===drag.index)return
  drag.index=index
  slot.textContent=(index+1)+'위　'+lookup.get(drag.id).name
  ranked.insertBefore(slot,rows[index]||null)
 }
 function edge(){
  if(!drag?.ghost)return
  if(drag.target===ranked){
   const bounds=ranked.getBoundingClientRect(),before=ranked.scrollTop
   if(drag.y<bounds.top+28)ranked.scrollTop-=8
   if(drag.y>bounds.bottom-28)ranked.scrollTop+=8
   if(before!==ranked.scrollTop)preview()
  }
  drag.frame=requestAnimationFrame(edge)
 }
 function cancel(){
  if(!drag)return
  const {ghost,slot,item,frame,pointer}=drag
  drag=null;cancelAnimationFrame(frame)
  ghost?.remove();slot?.remove();item.classList.remove('in-flight')
  waiting.classList.remove('drop-back');modal.classList.remove('drag-rank')
  if(modal.hasPointerCapture(pointer))modal.releasePointerCapture(pointer)
 }
 listen('pointerdown',e=>{
  const item=e.target.closest('.grab-name')?.parentElement
  if(!item||!e.isPrimary||e.button!==0||!read())return
  drag={item,id:+item.dataset.rankId,pointer:e.pointerId,x:e.clientX,y:e.clientY,stride:item.getBoundingClientRect().height+2}
 })
 listen('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return
  if(!drag.ghost){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
   modal.setPointerCapture(e.pointerId)
   const ghost=document.createElement('span'),slot=document.createElement('div')
   ghost.className='rank-ghost';ghost.textContent=lookup.get(drag.id).name
   slot.className='rank-slot'
   Object.assign(drag,{ghost,slot})
   modal.append(ghost);modal.classList.add('drag-rank')
   drag.item.classList.add('in-flight')
   edge()
  }
  drag.x=e.clientX;drag.y=e.clientY;preview()
 })
 listen('pointerup',e=>{
  if(!drag||drag.pointer!==e.pointerId)return
  const {ghost,id,index,target}=drag
  cancel()
  if(ghost&&target)put(id,target===ranked?index:null)
 })
 listen('pointercancel',cancel)
 listen('lostpointercapture',e=>{if(e.target===modal)cancel()})
 listen('close',()=>{cancel();controller.abort();modal.style.removeProperty('--rank-n')})
 render()
}
