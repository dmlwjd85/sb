// Use the same pointer targets for mouse, pen and touch in both roster views.
export function enableBoard(root, place, check) {
  let drag, suppressClick = false
  const student = el => el.closest('.board .student')
  const destination = (x,y) => {
    const hit = document.elementFromPoint(x,y)?.closest('.board .student,[data-add]')
    if (!hit) return null
    const to = Number(hit.closest('[data-target]')?.dataset.target)
    return to && to !== drag.from ? {hit,to,partner:hit.dataset.person ? Number(hit.dataset.person) : null} : null
  }
  function readout(text) {
    const output = root.querySelector('.board-readout')
    if(output) {
      output.textContent = text || output.dataset.default
      output.classList.toggle('reading-student',!!text)
    }
  }
  // Keep the full text outside the clipped grid cells. It must never catch a drop.
  let tip,anchor
  function hideTip(){
    tip?.remove()
    tip=anchor=null
  }
  function hover(e) {
    if(drag)return
    const card=student(e.target)
    readout(card?.dataset.detail)
    const tag=e.type==='focusin'?card?.querySelector('[data-tag-tip]'):e.target.closest('[data-tag-tip]')
    if(tag===anchor)return
    hideTip()
    if(!tag||e.pointerType==='touch')return
    anchor=tag
    tip=document.createElement('div')
    tip.className='tag-tooltip'
    tip.setAttribute('role','tooltip')
    tip.textContent=tag.dataset.tagTip
    root.append(tip)
    const rect=tag.getBoundingClientRect()
    const left=Math.max(6,Math.min(innerWidth-tip.offsetWidth-6,rect.right-tip.offsetWidth))
    const above=rect.top-tip.offsetHeight-6
    tip.style.left=left+'px'
    tip.style.top=(above>=4?above:rect.bottom+6)+'px'
  }
  root.addEventListener('focusout',hideTip)
  root.addEventListener('pointerout',e=>{
    if(anchor&&!anchor.contains(e.relatedTarget))hideTip()
  })
  window.addEventListener('scroll',hideTip,true)
  window.addEventListener('resize',hideTip)
  root.addEventListener('focusin',hover)
  root.addEventListener('pointerover',hover)
  root.addEventListener('pointerleave',()=>{if(!drag)readout()})

  function cancel() {
    hideTip()
    if (!drag) return
    const {item,ghost,pointer,target,frame} = drag
    drag = null
    cancelAnimationFrame(frame)
    ghost?.remove()
    document.body.classList.remove('carrying')
    target?.classList.remove('receiving','blocked')
    item.classList.remove('lifting')
    if(item.hasPointerCapture(pointer))item.releasePointerCapture(pointer)
    readout()
  }

  function preview(){
    const {item,from,x,y,ghost}=drag
    const dest=destination(x,y)
    if (drag.target!==dest?.hit || !ghost.textContent) {
      drag.target?.classList.remove('receiving','blocked')
      drag.target=dest?.hit
      const name=item.dataset.name
      let label=name+' · '+from+'반'
      let mode='idle',reason=''
      if(dest){
        const {hit,to,partner}=dest
        hit.classList.add('receiving')
        mode=partner ? 'swap' : 'add'
        try{
          const over=check(drag.id,to,partner)
          if(partner)label=from+'반 '+name+' ↔ '+to+'반 '+hit.dataset.name+' · 교체'
          else label=name+' → '+to+'반에 추가'+(over?' · 정원 '+over+'명 초과':'')
        }catch(error){
          mode='blocked'
          hit.classList.add('blocked')
          reason=error.message
          label=partner?hit.dataset.name+' · 교체 불가':to+'반 · 추가 불가'
        }
      }
      ghost.textContent=label
      ghost.dataset.mode=mode
      readout(dest?reason||label:'반 위쪽 ＋ 칸에 추가하거나 다른 반 학생 위에 놓아 교체하세요.')
    }
    const left=Math.max(4,Math.min(innerWidth-ghost.offsetWidth-4,x+12))
    const top=y>68?y-56:y+24
    ghost.style.transform='translate('+left+'px,'+top+'px)'
  }
  // Reach rows outside the current viewport without releasing the student.
  function scrollEdge(){
    if(!drag?.ghost)return
    const {scroller,x,y}=drag
    const box=scroller===document.scrollingElement?
      {left:0,right:innerWidth,top:0,bottom:innerHeight}:scroller.getBoundingClientRect()
    const speed=(p,lo,hi)=>p<lo+24?-9:p>hi-24?9:0
    const beforeX=scroller.scrollLeft,beforeY=scroller.scrollTop
    if(drag.target?.matches('.jump button')){
      drag.frame=requestAnimationFrame(scrollEdge)
      return
    }
    if(scroller.scrollWidth>scroller.clientWidth)scroller.scrollLeft+=speed(x,box.left,box.right)
    if(scroller.scrollHeight>scroller.clientHeight)scroller.scrollTop+=speed(y,box.top,box.bottom)
    if(beforeX!==scroller.scrollLeft||beforeY!==scroller.scrollTop)preview()
    drag.frame=requestAnimationFrame(scrollEdge)
  }

  document.addEventListener('pointerdown',()=>{suppressClick=false},true)
  root.addEventListener('pointerdown',e=>{
    hideTip()
    if (drag || !e.isPrimary || e.button !== 0) return
    const item = student(e.target)
    if (!item || item.dataset.fixed === 'yes') return
    const matrix=item.closest('.matrix')
    const scrollPage=!matrix||matchMedia('(max-width:799px)').matches
    if(e.pointerType==='touch'&&scrollPage&&!e.target.closest('.identity'))return
    drag = {item, pointer:e.pointerId, startX:e.clientX, startY:e.clientY,
      scroller:scrollPage?document.scrollingElement:matrix,
      from:Number(item.closest('[data-target]').dataset.target), id:Number(item.dataset.person)}
    item.setPointerCapture(e.pointerId)
  })
  root.addEventListener('pointermove',e=>{
    if (!drag || drag.pointer!==e.pointerId) return
    if (!drag.ghost) {
      if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5)return
      suppressClick=true
      drag.ghost=document.createElement('div')
      drag.ghost.className='drag-label'
      document.body.append(drag.ghost)
      document.body.classList.add('carrying')
      drag.item.classList.add('lifting')
      drag.frame=requestAnimationFrame(scrollEdge)
    }
    drag.x=e.clientX
    drag.y=e.clientY
    preview()
  })
  root.addEventListener('pointerup',e=>{
    if(!drag||drag.pointer!==e.pointerId)return
    const {id,ghost}=drag
    const dest=ghost && destination(e.clientX,e.clientY)
    cancel()
    if(dest)place(id,dest.to,dest.partner)
  })
  root.addEventListener('lostpointercapture',e=>{if(drag?.pointer===e.pointerId)cancel()})
  root.addEventListener('pointercancel',cancel)
  window.addEventListener('blur',cancel)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();cancel()}
  })
  document.addEventListener('click',e=>{
    if(suppressClick && e.detail!==0){
      e.preventDefault()
      e.stopImmediatePropagation()
      suppressClick=false
    }
  },true)
  return cancel
}
