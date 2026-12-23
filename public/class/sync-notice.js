// Non-blocking and keyboard-neutral, including over a native modal.
export function syncNotice(title,detail='',type='received'){
 let card=document.getElementById('roomNotice')
 if(!card){
  card=document.createElement('aside')
  card.id='roomNotice'
  card.setAttribute('role','status')
  card.setAttribute('aria-live','polite')
  if(card.showPopover)card.popover='manual'
  card.innerHTML='<div><strong></strong><span></span></div><button type="button" aria-label="동기화 알림 닫기">×</button>'
  card.querySelector('button').onclick=()=>card.remove()
 }
 const parent=document.querySelector('dialog[open]')||document.body
 if(card.parentElement!==parent)parent.append(card)
 card.dataset.type=type
 card.querySelector('strong').textContent=title
 card.querySelector('span').textContent=detail
 if(card.showPopover&&!card.matches(':popover-open'))card.showPopover()
 clearTimeout(card.timer)
 card.timer=setTimeout(()=>card.remove(),type==='error'?14000:type==='sent'?3700:7700)
}
