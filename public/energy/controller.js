import {createTour} from './tour.js'
import {narrate,pauseSpeech,resumeSpeech} from './voice.js'
import {sections} from './story.js'
const $=selector=>document.querySelector(selector)
const panel=$('article'), spots=$('#spots')
const buttons=[...document.querySelectorAll('nav [data-page]')]
let section=0,index=0
let stage
function openMenu(page,slide=0,automatic=false){
  if(!automatic) manual()
  narrate(page,slide,automatic || !!page)
  section=page
  index=slide
  buttons.forEach((b,i)=>i===section?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'))
  document.body.classList.toggle('reading',!!page)
  panel.hidden=!page
  spots.hidden=true
  $('#guide').setAttribute('aria-pressed','false')
  if(!page){stage?.home();return}
  const [title,items]=sections[page]
  const [heading,body,pose,illustration]=items[index]
  $('#section').textContent=title
  $('#count').textContent=(index+1)+' / '+items.length
  $('article h2').textContent=heading
  $('#notes').textContent=body
  panel.scrollTop=0
  $('#figure').innerHTML=illustration||''
  $('#back').textContent=index?'이전':'전경'
  $('#forward').textContent=index===items.length-1?'전경으로':'다음　→'
  stage?.focus(pose)
}
function advance(n){
  const next=index+n
  if(section && next>=0 && next<sections[section][1].length)openMenu(section,next)
  else openMenu(0)
}
const places=[['하역 부두',2,0],['보일러',2,2],['터빈·발전기',2,3],['환경 설비',3,0],['송전',2,4]]
for(const [label,page,n] of places){
 const button=document.createElement('button')
 button.textContent=label
 button.onclick=()=>openMenu(page,n)
 spots.appendChild(button)
}
buttons.forEach((b,i)=>b.onclick=()=>openMenu(i))
$('#forward').onclick=()=>advance(1)
$('#back').onclick=()=>advance(-1)
$('#reset').onclick=()=>openMenu(0)
$('#guide').onclick=()=>{
 if(!stage)return
 const enable=spots.hidden
 openMenu(0)
 if(enable){
  spots.hidden=false
  $('#guide').setAttribute('aria-pressed','true')
  stage.overview()
  narrate('extra',0)
 }
}
$('#spin').onclick=()=>{
 manual()
 if(section||!spots.hidden) openMenu(0)
 else stage?.spin()
}
$('#sun').addEventListener('time-selected',event=>{
 // Only deliberate time changes have a narration, never the looping attract mode.
 if(!section && spots.hidden)narrate('extra',event.detail+1)
})
$('#credits').onclick=()=>$('dialog').showModal()

const tour = createTour(sections.slice(1).map(([, items]) => items.length))
const control = $('#tour')
const speech = $('#speech')
const guided = () => tour.mode === 'playing' || tour.mode === 'paused'
let lastFrame, blocked = false
function updateControl(){
 const playing = tour.mode === 'playing'
 const paused = tour.mode === 'paused'
 control.dataset.mode = tour.mode
 control.setAttribute('aria-pressed',String(playing))
 control.title = control.ariaLabel = playing ? '자동 관람 일시정지' : paused ? '자동 관람 계속' : '자동 관람 시작'
 control.querySelector('span').textContent = playing ? '자동 관람 중' : paused ? '관람 계속' : '자동 관람'
}
function manual(){
 const previous = tour.mode
 tour.interact()
 if(previous !== tour.mode) updateControl()
}
function showStep([page, slide]){
 openMenu(page,slide,true)
 updateControl()
}
control.onclick = () => {
 const step = tour.toggle()
 lastFrame = performance.now()
 if(step){
   stage?.play()
   showStep(step)
 } else {
   if(tour.mode === 'paused') pauseSpeech()
   else resumeSpeech()
   updateControl()
 }
}
for(const type of ['pointerdown','wheel','keydown','pointerup']){
 document.addEventListener(type,()=>tour.touch(),{passive:true})
}
function checkVisibility(){
 const suspended = document.hidden || !!$('dialog[open]')
 if(blocked === suspended)return
 blocked = suspended
 lastFrame = undefined
 if(blocked) pauseSpeech()
 else if(tour.mode !== 'paused') resumeSpeech()
}
document.addEventListener('visibilitychange',checkVisibility)
const dialogObserver=new MutationObserver(checkVisibility)
for(const dialog of document.querySelectorAll('dialog')){
 dialogObserver.observe(dialog,{attributes:true,attributeFilter:['open']})
}
function tick(now){
 requestAnimationFrame(tick)
 if(blocked || (!stage && !document.body.classList.contains('still')))return
 if(lastFrame !== undefined && now-lastFrame < 30)return
 const delta = lastFrame === undefined ? 0 : now-lastFrame
 lastFrame = now
 const wasManual = tour.mode === 'manual'
 const step = tour.step(delta,!speech.paused)
 if(step){
   if(wasManual)stage?.play()
   showStep(step)
 }
 if(tour.mode === 'playing'){
   if(!section)stage?.orbit(tour.orbit)
   control.style.setProperty('--progress',tour.progress.toFixed(3))
 }
}
checkVisibility()
updateControl()
requestAnimationFrame(tick)
document.addEventListener('keydown',e=>{
 if($('dialog[open]'))return
 if(e.key==='Escape'||e.key==='Home')openMenu(0)
 if(/^[1-9]$/.test(e.key) && +e.key <= buttons.length)openMenu(+e.key-1)
 if(section && e.key==='ArrowRight') advance(1)
 if(section && e.key==='ArrowLeft') advance(-1)
})
export function attachScene(scene){
 stage=scene
 if(section)openMenu(section,index)
 return {guided,places:places.map(([,page,i])=>sections[page][1][i][2].slice(0,3)),cancelSpots(){manual();if(!spots.hidden)narrate(0,0,false);spots.hidden=true;$('#guide').setAttribute('aria-pressed','false')}}
}

narrate(0)
