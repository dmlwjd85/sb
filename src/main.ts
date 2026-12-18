import './style.css'
import { setupInstall } from './install'
import { works } from './works'

setupInstall()

const el = (id:string) => document.getElementById(id)!
const home = el('home'), gallery = el('gallery'), tour = el('tour')
const viewer = el('viewer') as HTMLDialogElement
const stage = el('stage'), art = el('art') as HTMLImageElement
const frame = tour.querySelector('iframe')!
const pages = Math.ceil(works.length / 6)
let page = 0, current = 0, idle = 0, timer = 0, message = 0
const imageURL = (index:number) => import.meta.env.BASE_URL + 'exhibit/' + (index+1) + '.png'

for (let i=0; i<34; i++){
  const x=i<17 ? 20+i*20 : 1580-(i-17)*20
  const y=254+Math.min(i,33-i)*5+Math.sin(i*7.8)*35
  el('blossoms').insertAdjacentHTML('beforeend',
    '<g transform="translate('+x+' '+y+') rotate('+(i*31)+')"><ellipse rx="4" ry="11" fill="#fffcdf"/><ellipse rx="11" ry="4" fill="#fffcdf"/><circle r="3.5" fill="#f2b83f"/></g>')
}

function resetIdle(){
  clearTimeout(idle)
  if(gallery.hidden || timer) return
  idle=window.setTimeout(goHome,90000)
}
function goHome(){
  history.replaceState(null,'',location.pathname+location.search)
  route()
}
function route(){
  const target=location.hash.slice(1)
  closeArt()
  for(const item of document.querySelectorAll<HTMLButtonElement>('#shortcuts button')){
    if(item.dataset.go===target)item.setAttribute('aria-current','page')
    else item.removeAttribute('aria-current')
  }
  const scene = target==='sambong'||target==='dangjin'
  gallery.hidden=target!=='gallery'
  tour.hidden=!scene
  home.hidden=!gallery.hidden || scene
  if(scene){
    frame.title=target==='sambong'?'삼봉초등학교 둘러보기':'당진발전소 둘러보기'
    frame.src=import.meta.env.BASE_URL+target+'/?auto=1'
  }else if(frame.hasAttribute('src')){
    frame.removeAttribute('src')
  }
  if(!gallery.hidden) renderPage(0)
  resetIdle()
}

const events=['pointerdown','pointermove','wheel','keydown']
function watchInput(doc:Document) {
  for(const type of events)doc.addEventListener(type,resetIdle,{passive:true})
}
watchInput(document)
frame.onload=()=>{
  const doc=frame.contentDocument
  if(!doc || tour.hidden || !doc.querySelector('nav'))return
  watchInput(doc)
  doc.querySelector<HTMLElement>('.hint')!.hidden=true
  doc.querySelector('#reset span')!.textContent='시점 복원'
  doc.querySelector('#reset')!.setAttribute('title','시점 복원')
  const full=doc.getElementById('full')!
  full.onclick=toggleFull
  syncFullscreen()
  doc.addEventListener('keydown',e=>{if(e.key==='Escape')goHome()})
}
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-go]')){
  button.onclick=()=>{
    const target=button.dataset.go!
    if(location.hash==='#'+target) {
      if(viewer.open)closeArt()
      else if(target==='gallery')renderPage(0)
      else frame.contentDocument?.getElementById('reset')?.click()
    }else location.hash=target
  }
}
for(const button of document.querySelectorAll<HTMLButtonElement>('.return'))button.onclick=goHome
window.addEventListener('hashchange',route)

async function toggleFull(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{
    const notice=el('notice')
    if(viewer.open)viewer.append(notice)
    else document.body.append(notice)
    notice.hidden=false
    clearTimeout(message)
    message=window.setTimeout(()=>notice.hidden=true,3500)
  }
}
for(const button of document.querySelectorAll<HTMLButtonElement>('.full'))button.onclick=toggleFull
const fullscreenMode = matchMedia('(display-mode: fullscreen)')
function syncFullscreen(){
  // A fullscreen PWA has no Fullscreen API element to exit.
  const on=!!document.fullscreenElement
  const nativeFullscreen=fullscreenMode.matches && !on
  const tourButton=frame.contentDocument?.getElementById('full')
  if(tourButton)tourButton.hidden=nativeFullscreen
  for(const button of document.querySelectorAll<HTMLButtonElement>('.full')){
    button.hidden=nativeFullscreen
    const text=on?'전체 화면 종료':'전체 화면'
    button.setAttribute('aria-label',text)
    button.querySelector('use')!.setAttribute('href',on?'#shrink':'#expand')
    const label=button.querySelector('span')
    if(label)label.textContent=text
  }
}
fullscreenMode.addEventListener('change',syncFullscreen)
document.addEventListener('fullscreenchange',syncFullscreen)
syncFullscreen()

function badge(award:string){
  const span=document.createElement('span')
  span.className='award'
  span.dataset.kind=award
  span.textContent=award
  return span
}
function credit(i:number){
  return works[i].grade+'학년 '+works[i].name
}
function renderPage(p:number){
  page=(p+pages)%pages
  const grid=el('grid')
  grid.replaceChildren()
  works.slice(page*6,page*6+6).forEach((work,j)=>{
    const i=page*6+j,button=document.createElement('button')
    button.className='work'
    const mat=document.createElement('div')
    mat.className='mat'
    const image=new Image()
    image.alt=''
    image.src=imageURL(i)
    mat.append(image)
    const label=document.createElement('div')
    label.className='label'
    const title=document.createElement('span')
    title.className='title'
    title.textContent=work.title
    const by=document.createElement('span')
    by.className='by'
    by.textContent=credit(i)
    title.append(by)
    label.append(badge(work.award),title)
    button.append(mat,label)
    button.onclick=()=>display(i)
    grid.append(button)
  })
  el('page').textContent=(page+1)+' / '+pages
}
el('prev-page').onclick=()=>renderPage(page-1)
el('next-page').onclick=()=>renderPage(page+1)
function autoplay(on:boolean){
  clearTimeout(timer)
  timer=on?window.setTimeout(()=>display(current+1,true),9000):0
  el('auto').querySelector('use')!.setAttribute('href',on?'#pause-icon':'#play-icon')
  el('auto').querySelector('span')!.textContent=on?'일시 정지':'자동 감상'
  el('auto').setAttribute('aria-label',on?'일시 정지':'자동 감상')
  resetIdle()
}
function display(i:number,play=false){
  current=(i+works.length)%works.length
  const work=works[current]
  art.src=imageURL(current)
  art.alt=work.title
  el('caption').replaceChildren(badge(work.award),credit(current))
  viewer.querySelector('h3')!.textContent=work.title
  el('number').textContent=(current+1)+' / '+works.length
  if(!viewer.open){
    gallery.inert=true
    viewer.show()
  }
  transform(1)
  autoplay(play)
}
function closeArt(){
  autoplay(false)
  if(viewer.open){
    viewer.close()
    gallery.inert=false
    renderPage(Math.floor(current/6))
    el('grid').querySelectorAll('button')[current%6].focus({preventScroll:true})
  }
}
el('close').onclick=closeArt
viewer.oncancel=e=>{e.preventDefault();closeArt()}
el('show').onclick=()=>display(0,true)
el('prev').onclick=()=>display(current-1)
el('next').onclick=()=>display(current+1)
el('auto').onclick=()=>{transform(1);autoplay(!timer)}

// Tap or pinch to enlarge. Limit panning to the painted area, including portrait drawings.
let scale=1, x=0, y=0
const clamp=(v:number,limit:number)=>Math.max(-limit,Math.min(limit,v))
function transform(value:number,left=0,top=0){
  scale=Math.max(1,Math.min(4,value))
  const w=stage.clientWidth,h=stage.clientHeight
  const ratio=Math.min(w/art.naturalWidth,h/art.naturalHeight)
  x=clamp(left,Math.max(0,(art.naturalWidth*ratio*scale-w)/2)||0)
  y=clamp(top,Math.max(0,(art.naturalHeight*ratio*scale-h)/2)||0)
  art.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
  stage.classList.toggle('enlarged',scale>1)
  el('zoom').querySelector('span')!.textContent=scale>1?'원래 크기':'확대'
  el('zoom').setAttribute('aria-label',scale>1?'원래 크기':'확대')
}
el('zoom').onclick=()=>{autoplay(false);transform(scale>1?1:2)}
const touches=new Map<number,PointerEvent>()
let first:PointerEvent|null=null
stage.onpointerdown=e=>{
  if(e.button!==0)return
  stage.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,e)
  first=touches.size===1?e:null
  autoplay(false)
}
stage.onpointermove=e=>{
  const last=touches.get(e.pointerId)
  if(!last)return
  if(touches.size===2){
    const other=Array.from(touches.values()).find(t=>t!==last)!
    const distance=(v:PointerEvent)=>Math.max(1,Math.hypot(v.clientX-other.clientX,v.clientY-other.clientY))
    const factor=distance(e)/distance(last)
    transform(scale*factor,x*factor,y*factor)
  }else if(scale>1) transform(scale,x+e.clientX-last.clientX,y+e.clientY-last.clientY)
  touches.set(e.pointerId,e)
}
stage.onpointerup=e=>{
  touches.delete(e.pointerId)
  if(!first)return
  const dx=e.clientX-first.clientX,dy=e.clientY-first.clientY
  first=null
  if(Math.hypot(dx,dy)<12)transform(scale>1?1:2,stage.clientWidth/2-e.clientX,stage.clientHeight/2-e.clientY)
  else if(scale===1 && Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy))display(current-Math.sign(dx))
}
stage.onpointercancel=e=>{touches.delete(e.pointerId);first=null}
window.addEventListener('resize',()=>{if(viewer.open)transform(scale,x,y)})
window.addEventListener('keydown',e=>{
  if(viewer.open){
    if(e.key==='Escape')closeArt()
    if(e.key==='ArrowLeft')display(current-1)
    if(e.key==='ArrowRight')display(current+1)
  }else if(!home.hidden)return
  else if(e.key==='Escape')goHome()
  else if(!gallery.hidden && e.key==='ArrowRight')renderPage(page+1)
  else if(!gallery.hidden && e.key==='ArrowLeft')renderPage(page-1)
})
route()
