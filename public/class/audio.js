const tune=new Audio()
tune.src='./morning.mp3'
tune.loop=true
tune.preload='none'
tune.volume=.32
const toggle=document.querySelector('#music')
function sync(){
 toggle.setAttribute('aria-pressed',String(!tune.paused))
 toggle.title=tune.paused?'창가의 아침 · 배경음악 재생':'창가의 아침 · 일시 정지'
 toggle.setAttribute('aria-label',toggle.title)
}
toggle.onclick=async()=>{
 if(tune.paused){
  try{await tune.play()}catch{toggle.title='음악을 불러오지 못했습니다. 다시 눌러 주세요.'}
 }else tune.pause()
}
tune.onplaying=tune.onpause=sync
sync()
