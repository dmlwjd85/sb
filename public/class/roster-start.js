// Earlier builds could save unprotected files. When an older worker still
// controls this first online visit, let the new cache activate before opening.
import * as tutorial from './tutorial.js'
import * as quick from './quick-entry.js'

if(!tutorial.practiceLinks||!quick.nameOnlyRows){
 const view=document.querySelector('#view')
 view.textContent='반배정 노트를 업데이트하고 있습니다.'
 if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true})
  navigator.serviceWorker.getRegistration('./').then(reg=>reg?.update()).catch(()=>{})
 }
 setTimeout(()=>{view.textContent='인터넷 연결을 확인하고 새로고침하세요. 최신 버전에서 연습을 시작할 수 있습니다.'},8000)
}else{
 await import('./app.js')
}
