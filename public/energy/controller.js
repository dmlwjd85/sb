import {narrate} from './voice.js'
import {sections} from './story.js'
const $=selector=>document.querySelector(selector)
const panel=$('article'), spots=$('#spots')
const buttons=[...document.querySelectorAll('nav [data-page]')]
let section=0,index=0,lastInput=performance.now()
let stage
function openMenu(page,slide=0){
  lastInput=performance.now()
  narrate(page,slide,!!page)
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
  narrate(5,0)
 }
}
$('#spin').onclick=()=>{
 if(section||!spots.hidden) openMenu(0)
 else stage?.spin()
}
$('#sun').addEventListener('time-selected',event=>{
 // Only deliberate time changes have a narration, never the looping attract mode.
 if(!section && spots.hidden)narrate(5,event.detail+1)
})
$('#credits').onclick=()=>$('dialog').showModal()

for(const type of ['pointerdown','wheel','keydown'])document.addEventListener(type,()=>lastInput=performance.now(),{passive:true})
document.addEventListener('keydown',e=>{
 if($('dialog[open]'))return
 if(e.key==='Escape'||e.key==='Home')openMenu(0)
 if(/^[1-5]$/.test(e.key))openMenu(+e.key-1)
 if(section && e.key==='ArrowRight') advance(1)
 if(section && e.key==='ArrowLeft') advance(-1)
})
setInterval(()=>{
 if(performance.now()-lastInput>90000){
  $('dialog[open]')?.close()
  openMenu(0)
  stage?.play()
 }
},1500)
export function attachScene(scene){
 stage=scene
 if(section)openMenu(section,index)
 return {places:places.map(([,page,i])=>sections[page][1][i][2].slice(0,3)),cancelSpots(){if(!spots.hidden)narrate(0,0,false);spots.hidden=true;$('#guide').setAttribute('aria-pressed','false')}}
}

narrate(0)
