// All narration is local. One player prevents overlap on rapid menu changes.
const speech = document.querySelector('#speech')
const control = document.querySelector('#voice')
const sound = document.querySelector('#sound')
const music = document.querySelector('#music')
const effects = document.querySelector('#effects')
const crane = document.querySelector('#unload')
let current = 0, pending = 0
let mix = 1, interrupted = false
const muted = () => sound.getAttribute('aria-pressed') === 'false'
function update() {
 const playing = !speech.paused
 control.setAttribute('aria-pressed', String(playing))
 control.ariaLabel = control.querySelector('span').textContent = playing ? '해설 정지' : '해설 듣기'
}
function stop(){
 interrupted = false
 clearTimeout(pending)
 speech.pause()
 update()
}
function read(){
 interrupted = false
 if(muted() || document.hidden) return
 speech.src = 'voice-'+current+'.mp3'
 speech.play().catch(update)
}
export function narrate(section, index=0, play=true) {
 stop()
 current = (section === 'extra' ? 16 : [0,1,4,9][section])+index
 if(play && !muted()){
   if(section) read()
   else pending=setTimeout(read, 1350)
 }
}
control.onclick=()=>{
 if(!speech.paused) return stop()
 stop()
 if(muted())sound.click()
 read()
}
// Browsers may have blocked the welcome clip. Retry on the first intentional visit.
document.addEventListener('click', event => {
 const target = event.target
 if (target.closest('canvas,#full,#sound') && speech.paused && !muted() && document.querySelector('#tour').dataset.mode === 'playing') {
   stop()
   read()
 }
}, {once:true})
sound.addEventListener('click',()=>{ if(!muted())stop() })
for(const event of ['playing','ended','pause','error'])speech.addEventListener(event,update)
export function pauseSpeech(){
 clearTimeout(pending)
 if (!speech.paused) {
   interrupted = true
   speech.pause()
 }
}
export function resumeSpeech(){
 if (interrupted && !muted() && !document.hidden) {
   interrupted = false
   speech.play().catch(update)
 }
}

setInterval(()=>{
 const target = speech.paused ? 1 : .18
 mix += (target-mix)*(target===1?.11:.54)
 music.volume=mix
 effects.volume=mix*(effects.fade??1)
 crane.volume=mix
},60)
update()
