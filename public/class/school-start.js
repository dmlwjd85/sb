// Earlier builds could save unprotected files. When an older worker still
// controls this first online visit, let the new cache activate before opening.
import * as school from './cloud.js'

if(!('schoolYear' in school && 'sharedSchool' in school)){
 const view=document.querySelector('#view')
 view.textContent='반배정 노트를 업데이트하고 있습니다.'
 if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true})
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
   .then(reg=>reg.update()).catch(()=>{})
 }
 setTimeout(()=>{view.textContent='인터넷 연결을 확인하고 새로고침하세요. 최신 버전에서 부장 비밀번호를 확인할 수 있습니다.'},8000)
}else{
 await import('./app.js')
}
