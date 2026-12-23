import base from './firebase-config.js'
import issuer from './school-issuer.js'
import {masterLogin} from './authority.js'
import {issue,schoolId} from './directory.js'

const $=id=>document.getElementById(id)
let master,timeout
function logout(){
 master=null
 location.replace(location.pathname)
}
function touch(){
 clearTimeout(timeout)
 if(master)timeout=setTimeout(logout,10*60*1000)
}
document.addEventListener('pointerdown',touch)
document.addEventListener('keydown',touch)
window.addEventListener('pagehide',()=>{
 master=null
 for(const input of document.querySelectorAll('input'))input.value=''
})
window.addEventListener('pageshow',e=>{if(e.persisted)logout()})
function mode(first){
 $('feedback').textContent=''
 $('initial').setAttribute('aria-pressed',String(first))
 $('returning').setAttribute('aria-pressed',String(!first))
 $('setup').hidden=!first
 $('login').hidden=first
 $(first?'proof':'password').focus()
}
$('initial').onclick=()=>mode(true)
$('returning').onclick=()=>mode(false)
$('logout').onclick=logout
try{if(localStorage.getItem('class-master-activated'))mode(false)}catch{}
function task(id,fn){
 $(id).onsubmit=async e=>{
  e.preventDefault()
  const form=e.currentTarget
  if(form.dataset.busy)return
  const buttons=[...document.querySelectorAll('button,input,select')]
  form.dataset.busy='true'
  buttons.forEach(el=>el.disabled=true)
  $('feedback').textContent='확인하고 있습니다…'
  try{
   await fn()
   $('feedback').textContent=''
  }catch(err){$('feedback').textContent=err.message||'연결을 확인하고 다시 시도하세요.'}
  finally{buttons.forEach(el=>el.disabled=false);delete form.dataset.busy}
 }
}
async function enter(first){
 if(first&&$('next').value!==$('again').value)throw Error('새 비밀번호가 일치하지 않습니다.')
 master=await masterLogin(base,issuer,$(first?'proof':'password').value,first?$('next').value:undefined)
 touch()
 $('setup').reset()
 $('login').reset()
 try{localStorage.setItem('class-master-activated','1')}catch{}
 $('auth').hidden=true
 $('manage').hidden=false
}
task('setup',()=>enter(true))
task('login',()=>enter(false))
function purpose(){
 const kind=$('kind').value
 $('idField').hidden=kind!=='existing'
 $('existingId').required=kind==='existing'
 $('note').textContent=kind==='new'?'새로운 학교 공간이 생성됩니다. 사용 중인 학교라면 기존 학교 연결을 선택하세요.':'사용하던 명단과 주소는 그대로 두고 학교 검색을 연결합니다. 부장 화면에 표시된 이름과 같게 입력하세요.'
}
$('kind').onchange=purpose
purpose()
task('issue',async()=>{
 const name=$('name').value.trim().normalize('NFC'),kind=$('kind').value
 const existing=kind==='new'?'':kind==='legacy'?await schoolId(base):$('existingId').value.trim().toLowerCase()
 if(kind!=='new'&&!existing)throw Error('기존 학교 식별번호를 확인하세요.')
 $('result').value=await issue(base,master,name,existing)
 $('recipient').textContent=name+' · 1회용 개설 코드'
 $('guide').textContent=(kind==='new'?'첫 화면의 ‘개설 코드로 등록’에서 사용하세요.':'기존 부장 화면의 ‘학교 설정 · 학년 개설’에서 입력하세요.')+' 이 화면을 닫기 전에 복사해서 해당 부장에게만 전달하세요.'
 $('issue').hidden=true
 $('issued').hidden=false
})
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('result').value);$('copy').textContent='복사 완료'}
 catch{$('result').select();$('feedback').textContent='선택한 코드를 복사하세요.'}
}
$('another').onclick=()=>{
 $('result').value=''
 $('copy').textContent='코드 복사'
 $('issue').reset()
 purpose()
 $('issue').hidden=false
 $('issued').hidden=true
}
