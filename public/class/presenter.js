// One visual cue at a time. The overlay is a child of the active dialog so it
// stays above the backdrop. It never receives mouse or keyboard input.
export function createPresenter(modal){
 const arrow=document.createElement('div')
 arrow.className='tour-pointer'
 arrow.setAttribute('aria-hidden','true')
 arrow.innerHTML='<i></i><svg viewBox="0 0 32 38"><path d="M3 3 L28 21 L17 22 L23 33 L17 36 L11 24 L3 32 Z" fill="#12392f" stroke="white" stroke-width="2.5" stroke-linejoin="round"/></svg>'
 const caption=document.createElement('aside')
 caption.className='tour-caption'
 caption.setAttribute('role','status')
 caption.setAttribute('aria-atomic','true')
 caption.innerHTML='<b></b><span></span><i></i>'
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let frame,target,x,y,progress
 function clear(){
  cancelAnimationFrame(frame)
  progress?.cancel()
  if(target)target.classList.remove('tour-aim','tour-click')
  arrow.classList.remove('clicking')
  target=null
 }
 function stop(){
  clear()
  caption.remove()
  arrow.remove()
  x=y=undefined
 }
 function show({label,text,ms,look,click},finish){
  clear()
  const host=modal.open?modal:document.body
  host.append(arrow)
  caption.querySelector('b').textContent=label
  caption.querySelector('span').textContent=text
  host.insertBefore(caption,modal.open?modal.querySelector('.dfoot'):null)
  if(!reduced.matches)progress=caption.querySelector('i').animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:ms,fill:'forwards'})
  x??=innerWidth*.48
  y??=innerHeight*.52
  const start=performance.now()
  const approach=look?ms-2950:Math.min(850,ms*.2)
  let last,fromX,fromY,began
  function draw(now){
   const elapsed=now-start
   const selector=elapsed<approach?look:click
   if(selector&&selector!==last){
    last=selector
    const el=host.querySelector(selector)
    if(el?.getClientRects().length){
     target?.classList.remove('tour-aim')
     target=el
     began=now
     fromX=x;fromY=y
     const bounds=el.getBoundingClientRect()
     const bottom=caption.getBoundingClientRect().top
     if(bounds.top<0||bounds.bottom>innerHeight||bounds.left<0||bounds.right>innerWidth||
      (host===document.body&&bounds.bottom>bottom&&!document.querySelector('.matrix'))){
      el.scrollIntoView({block:'center',inline:'nearest',behavior:reduced.matches?'instant':'smooth'})
     }
    }
   }
   if(target?.isConnected){
    const box=target.getBoundingClientRect()
    const destX=box.left+box.width*.61,destY=box.top+box.height*.66
    const t=reduced.matches?1:Math.min(1,(now-began)/1050)
    const k=t*t*(3-2*t)
    const arch=Math.min(46,Math.hypot(destX-fromX,destY-fromY)*.12)
    x=fromX+(destX-fromX)*k
    y=fromY+(destY-fromY)*k+Math.sin(k*Math.PI)*arch*(destY<120?1:-1)
    if(t>.78)target.classList.add('tour-aim')
    if(elapsed>=ms-460&&last===click&&target.matches(click)){
     arrow.classList.add('clicking')
     target.classList.add('tour-click')
    }
   }
   arrow.style.transform='translate3d('+Math.round(x-3)+'px,'+Math.round(y-3)+'px,0)'
   if(elapsed<ms){frame=requestAnimationFrame(draw);return}
   const ready=target?.isConnected&&target.matches(click)&&!target.disabled
   clear()
   finish(ready)
  }
  frame=requestAnimationFrame(draw)
 }
 return {show,stop}
}

export function statCue(title,next){
 const tips={
  '남녀 비율':'반별 인원과 남녀 비율을 비교합니다. 파란색은 남학생, 주황색은 여학생입니다.',
  '학생 특성':'각 특성에 해당하는 학생 수입니다. 색이 진한 칸일수록 인원이 많습니다.',
  '지정·함께·분리':'지정 반과 함께·분리 조건을 적용한 학생이 각 반에 몇 명인지 확인합니다.',
  '학급 성적 순위':'각 반에 배정된 학생 수를 기존 학급의 성적 순위별로 비교합니다.'
 }
 return {label:title,text:tips[title]||'왼쪽에서 기존 반을 찾고, 그 반 학생들이 새 학급에 어떻게 나뉘었는지 살펴봅니다.',
  ms:10000,look:'.stats-tabs [aria-pressed=true]',click:'[data-stats-tab="'+next+'"]'}
}
