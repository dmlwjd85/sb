import './style.css';

// The existing welcome slideshow shares the same fullscreen document.
declare function play(): void
declare let run: boolean
declare let t: number
const files = import.meta.glob<string>('./artworks/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}', {
  eager: true, query: '?url', import: 'default'
})
const works = Object.keys(files).sort((a,b)=>a.localeCompare(b,'ko',{numeric:true})).map(key=>files[key])
const el = (id:string) => document.getElementById(id)!
const gallery = el('gallery'), viewer = el('viewer'), stage = el('stage')
const art = el('art') as HTMLImageElement
let current = 0, idle = 0
function resetIdle(){
  clearTimeout(idle)
  if (!gallery.hidden) idle = window.setTimeout(()=>{run=true; home()},90000)
}
function home(){
  history.replaceState(null,'',location.pathname+location.search)
  route()
}
function route(){
  const open = location.hash === '#gallery'
  gallery.hidden = !open
  viewer.hidden = true
  document.querySelectorAll('main,header,footer').forEach(node=>node.toggleAttribute('inert',open))
  clearTimeout(t)
  if(open){
    gallery.scrollTop=0
    gallery.querySelector<HTMLButtonElement>('.home')!.focus()
  } else play()
  resetIdle()
}
function zoom(value:boolean){
  stage.classList.toggle('large',value)
  el('zoom').textContent=value?'원래 크기':'확대 ＋'
  stage.scrollTo((stage.scrollWidth-stage.clientWidth)/2,(stage.scrollHeight-stage.clientHeight)/2)
}
function display(i:number){
  current=(i+works.length)%works.length
  viewer.hidden=false
  art.src=works[current]
  art.alt='수상작 '+(current+1)
  el('position').textContent=(current+1)+'　/　'+works.length
  zoom(false)
  el('back').focus({preventScroll:true})
}
function closeViewer(){
  viewer.hidden=true
  el('grid').querySelectorAll('button')[current]?.focus({preventScroll:true})
}
works.forEach((src,i)=>{
  const button=document.createElement('button')
  const img=new Image()
  img.src=src
  img.loading='lazy'
  img.alt='수상작 '+(i+1)+' 크게 보기'
  button.append(img,document.createTextNode('작품　'+String(i+1).padStart(2,'0')))
  button.onclick=()=>display(i)
  el('grid').append(button)
})
el('collection').hidden=!works.length
el('empty').hidden=!!works.length
el('before').hidden=el('after').hidden=works.length<2
el('visit').onclick=()=>{location.hash='gallery'}
gallery.querySelector<HTMLButtonElement>('.home')!.onclick=home
el('back').onclick=closeViewer
el('before').onclick=()=>display(current-1)
el('after').onclick=()=>display(current+1)
el('zoom').onclick=art.onclick=()=>zoom(!stage.classList.contains('large'))
let point:Touch|undefined
stage.ontouchstart=e=>{point=e.touches[0]}
stage.ontouchend=e=>{
  if(!point || stage.classList.contains('large'))return
  const dx=e.changedTouches[0].clientX-point.clientX
  if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-point.clientY)){
    e.preventDefault()
    display(current-Math.sign(dx))
  }
}
window.addEventListener('hashchange',route)
for(const event of ['pointerdown','touchmove','wheel','keydown'])window.addEventListener(event,resetIdle,{passive:true})
window.addEventListener('keydown',e=>{
  if(gallery.hidden)return
  if(e.key==='Escape')viewer.hidden?home():closeViewer()
  if(!viewer.hidden && e.key==='ArrowRight')display(current+1)
  if(!viewer.hidden && e.key==='ArrowLeft')display(current-1)
})
route()
el('galleryFull').innerHTML=el('full').innerHTML
el('galleryFull').onclick=()=>el('full').click()
