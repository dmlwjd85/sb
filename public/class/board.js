// The compact roster uses pointer capture so a drop works anywhere in a class,
// including its header, other students, and the space below the last student.
export function enableBoard(root, move) {
  let drag, suppressClick = false
  const student = el => el.closest('.matrix .student')
  const destination = (x,y) => document.elementFromPoint(x,y)?.closest('.matrix [data-target], .jump [data-target]')
  const readout = text => {
    const output = root.querySelector('.board-readout')
    if(output) {
      output.textContent = text || output.dataset.default
      output.classList.toggle('reading-student',!!text)
    }
  }
  function hover(e) {
    if (!drag) readout(student(e.target)?.dataset.detail)
  }
  root.addEventListener('focusin',hover)
  root.addEventListener('pointerover',hover)
  root.addEventListener('pointerleave',()=>{if(!drag)readout()})

  function cancel() {
    if (!drag) return
    const {item,ghost,pointer,target} = drag
    drag = null
    ghost?.remove()
    document.body.classList.remove('carrying')
    target?.classList.remove('receiving')
    item.classList.remove('lifting')
    if(item.hasPointerCapture(pointer))item.releasePointerCapture(pointer)
    readout()
  }

  document.addEventListener('pointerdown',()=>{suppressClick=false},true)
  root.addEventListener('pointerdown',e=>{
    if (drag || !e.isPrimary || e.button !== 0) return
    const item = student(e.target)
    if (!item || item.dataset.fixed === 'yes') return
    // Use the name as the grab handle on small screens, leaving the number
    // and tags available for scrolling the roster vertically.
    if (e.pointerType==='touch' && matchMedia('(max-width:799px)').matches && !e.target.closest('.identity'))return
    drag = {item, pointer:e.pointerId, startX:e.clientX, startY:e.clientY,
      from:Number(item.closest('[data-target]').dataset.target), id:Number(item.dataset.person)}
    item.setPointerCapture(e.pointerId)
  })
  root.addEventListener('pointermove',e=>{
    if (!drag || drag.pointer!==e.pointerId) return
    const {item,from}=drag
    if (!drag.ghost) {
      if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5)return
      suppressClick=true
      drag.ghost=document.createElement('div')
      drag.ghost.className='drag-label'
      document.body.append(drag.ghost)
      document.body.classList.add('carrying')
      item.classList.add('lifting')
    }
    const target=destination(e.clientX,e.clientY)
    const to=Number(target?.dataset.target)
    const dest=to && to!==from ? target : null
    if (drag.target!==dest || !drag.ghost.textContent) {
      drag.target?.classList.remove('receiving')
      drag.target=dest
      dest?.classList.add('receiving')
      const label=item.dataset.name+'　'+from+'반'+(dest?' → '+to+'반':'')
      drag.ghost.textContent=label
      readout(dest?label+' · 놓으면 자동 조정됩니다.':'다른 반 위에 놓으세요. 취소하려면 원래 반에 놓거나 Esc를 누르세요.')
    }
    const left=Math.max(5,Math.min(innerWidth-drag.ghost.offsetWidth-5,e.clientX+12))
    const top=e.clientY>66?e.clientY-53:e.clientY+20
    drag.ghost.style.transform='translate('+left+'px,'+top+'px)'
  })
  root.addEventListener('pointerup',e=>{
    if(!drag||drag.pointer!==e.pointerId)return
    const {id,from,ghost}=drag
    const to=Number(destination(e.clientX,e.clientY)?.dataset.target)
    cancel()
    if(ghost && to && from!==to)move(id,to)
  })
  root.addEventListener('lostpointercapture',e=>{if(drag?.pointer===e.pointerId)cancel()})
  root.addEventListener('pointercancel',cancel)
  window.addEventListener('blur',cancel)
  document.addEventListener('keydown',e=>{
    if(drag && e.key==='Escape'){e.preventDefault();cancel()}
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
