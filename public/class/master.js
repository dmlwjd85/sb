import {requestWatch,alertBell} from './application-alerts.js'
import {applicationTarget} from './school-requests.js'
import {sharedOpening} from './shared-opening.js'
import base from './firebase-config.js'
import issuer from './school-issuer.js'
import {masterLogin} from './authority.js'
import {changeListing,schoolId,suggestions,saveSuggestions} from './directory.js'
import {registry} from './registry.js'
import {createCampus} from './campus.js'
import {schoolYear} from './cloud.js'

const $=id=>document.getElementById(id)
const el=(tag,text,cls='')=>{const node=document.createElement(tag);node.textContent=text;node.className=cls;return node}
let shared,current,watch,toastTimer
const bell=alertBell()
const originalTitle=document.title
const fresh=new Set()
let sound=true
function hideAlert(){
 clearTimeout(toastTimer)
 $('alertToast').hidden=true
 $('alertText').textContent=''
}
function newApplications(added,total){
 $('alertText').textContent=(added.length===1?added[0].name+' 개설 신청':'새 개설 신청 '+added.length+'건')+' · 승인 대기 '+total+'건'
 $('alertToast').hidden=false
 clearTimeout(toastTimer)
 toastTimer=setTimeout(hideAlert,12000)
 if(sound)bell.ring()
}
$('viewNew').onclick=()=>{
 hideAlert()
 $('requestTitle').focus()
 $('requestTitle').scrollIntoView({block:'center'})
}
$('soundToggle').onclick=async()=>{
 sound=!sound
 $('soundToggle').setAttribute('aria-pressed',String(sound))
 $('soundToggle').textContent=sound?'알림음 켬':'알림음 끔'
 if(sound){await bell.unlock();bell.ring()}
}
function monitor(book){
 return requestWatch({
  read:book.requests,
  async subscribe(onData,onError){
   const [target,{watchDocument}]=await Promise.all([applicationTarget(base),import('./listener.js')])
   return watchDocument(base,target,onData,onError)
  },
  status:mode=>{
   $('watchStatus').textContent=({live:'실시간',poll:'15초마다 확인',retry:'연결 재시도 중'})[mode]
   $('watchStatus').dataset.live=String(mode==='live')
  },
  render:showRequests,notify:newApplications
 })
}
function resumeWatch(){
 if(master&&!document.hidden)void watch?.refresh()
}
document.addEventListener('visibilitychange',resumeWatch)
window.addEventListener('online',resumeWatch)
function stopAlerts(){
 watch?.stop()
 watch=null
 fresh.clear()
 hideAlert()
 document.title=originalTitle
 bell.close()
}
let master,timeout,book,rows=[],action,busy=false
const states={active:'개설 완료',waiting:'코드 발급',removed:'휴지통',unlinked:'연결 전'}
function logout(){stopAlerts();master=book=null;rows=[];location.replace(location.pathname)}
function touch(){
 clearTimeout(timeout)
 if(master)timeout=setTimeout(logout,10*60*1000)
}
document.addEventListener('pointerdown',touch)
document.addEventListener('keydown',touch)
window.addEventListener('pagehide',()=>{
 stopAlerts()
 master=book=null;rows=[]
 for(const input of document.querySelectorAll('input'))input.value=''
 shared=current=null
 $('commonValue').textContent=''
 $('applicationList').replaceChildren()
 $('schools').replaceChildren()
})
window.addEventListener('pageshow',e=>{if(e.persisted)logout()})
$('logout').onclick=logout
async function run(fn){
 if(busy)return
 busy=true
 const root=$('panel').open?$('panel'):$('manage').hidden?$('auth'):$('manage')
 const message=root===$('panel')?$('warning'):$('feedback')
 message.textContent='처리 중입니다…'
 root.inert=true
 try{await fn();message.textContent=''}
 catch(e){
  const error=$('panel').open?$('warning'):$('feedback')
  error.textContent=e.message||'연결을 확인하고 다시 시도하세요.'
  error.scrollIntoView({block:'nearest'})
 }
 finally{busy=false;root.inert=false}
}
function task(id,fn){$(id).onsubmit=e=>{e.preventDefault();run(fn)}}
task('login',async()=>{
 void bell.unlock()
 const pin=$('password').value
 $('login').reset()
 master=await masterLogin(base,issuer,pin)
 book=registry(base,master)
 shared=sharedOpening(base,master)
 touch()
 $('auth').hidden=true
 $('manage').hidden=false
 watch=monitor(book)
 try{await refresh()}finally{watch?.start()}
})
function render(){
 const status=$('filter').value,q=$('query').value.trim().toLowerCase()
 const active=rows.filter(row=>row.state==='active')
 const gradeCount=active.reduce((n,r)=>n+r.card.groups.length,0)
 const grades=active.some(r=>r.card.binding)?(gradeCount?gradeCount+'개 + 대기':'확인 대기'):gradeCount+'개'
 const stats=[['개설 학교',active.length+'곳','active'],['개설 학년',grades,'active'],['개설 대기',rows.filter(r=>r.state==='waiting').length+'건','waiting'],['휴지통',rows.filter(r=>r.state==='removed').length+'곳','removed']]
 $('counts').replaceChildren(...stats.map(([name,count,key])=>{
  const stat=el('button',name);stat.append(el('b',count))
  stat.onclick=()=>{$('filter').value=key;render()}
  return stat
 }))
 const results=rows.filter(r=>(status?r.state===status:r.state!=='removed')&&[r.name,r.id,r.card?.cert.name,r.card?.tenant].some(v=>v?.toLowerCase().includes(q)))
 const cards=results.map(row=>{
  const {card,id,name,state,created}=row
  const node=el('article',''),label=el('div',''),actions=el('div','','actions')
  label.append(el('b',name))
  const groups=card?.groups.map(g=>g.replace('-','학년도 ')+'학년').join(' · ')
  const previous=card&&name!==card.cert.name?'승인명 '+card.cert.name+' · ':''
  label.append(el('small',previous+(row.legacy?'처음 쓰던 학교':(card?.tenant||id).slice(0,5).toUpperCase())+(created?' · '+new Date(created).toLocaleDateString('ko-KR')+' 발급':'')))
  if(groups)label.append(el('span',groups))
  if(card?.binding)label.append(el('span','기존 학교 연결됨 · 다음 부장 로그인 시 학년 자동 반영'))
  else if(card&&!card.gate)label.append(el('span','기존 반 입장 가능 · 새 반은 부장 화면에서 첫 입장 번호 설정'))
  const add=(title,fn,cls='')=>{const btn=el('button',title,cls);btn.onclick=fn;actions.append(btn)}
  if(state==='unlinked')add('기존 학교 연결',()=>start('link'))
  if(state==='active'){
   add('정보 수정',()=>edit(row,'rename'))
   add('삭제',()=>edit(row,'remove'),'danger')
  }
  if(state==='removed')add('복원',()=>edit(row,'restore'))
  if(state==='waiting'){
   if(row.legacy&&row.existing)add('기존 학교 연결',()=>run(async()=>{
    await book.connectOriginal()
    await refresh()
   }),'primary')
   if(row.request)label.append(el('span','승인 완료 · 신청자가 개설을 마칠 때까지 대기 중'))
   else add('코드 보기',()=>reveal(row.name,row.code,row.existing))
   add(row.request?'승인 취소':'발급 취소',()=>edit(row,'revoke'),'danger')
  }
  node.append(el('span',row.request?'개설 대기':card?.binding&&state==='active'?'기존 연결':states[state],'status '+state),label,actions)
  return node
 })
 $('schools').replaceChildren(...cards.length?cards:[el('p',q?'검색 결과가 없습니다.':'표시할 학교가 없습니다.','empty')])
}
function showCommon(value){
 current=value
 $('commonValue').textContent=value?value.pin.match(/.{4}/g).join(' '):'발급된 번호 없음'
 $('startCommon').hidden=!!value
 $('copyCommon').hidden=$('stopCommon').hidden=!value
 $('copyCommon').textContent='번호 복사'
}
function showRequests(requests,added){
 const active=new Set(requests.map(r=>r.id))
 for(const id of fresh)if(!active.has(id))fresh.delete(id)
 for(const r of added)fresh.add(r.id)
 if(!fresh.size)hideAlert()
 document.title=(requests.length?'('+requests.length+') ':'')+originalTitle
 $('requestCount').textContent=requests.length+'건'
 const list=requests.map(r=>{
  const node=el('article',''),label=el('div',''),actions=el('div','','actions')
  const id=r.id.slice(0,8).toUpperCase()
  label.append(el('b',r.name),el('small','신청번호 '+id+' · '+new Date(r.time).toLocaleString('ko-KR')))
  for(const accept of [true,false]){
   const title=accept?'승인':'반려'
   const button=el('button',title,accept?'primary':'danger')
   button.onclick=()=>run(async()=>{
    const tip=accept?'학교 소속을 확인하셨나요? 승인하면 신청자가 부장 비밀번호를 직접 설정할 수 있습니다.':'반려하면 이 신청으로 학교를 개설할 수 없습니다.'
    if(!confirm(r.name+' · '+id+'\n'+tip+'\n'+title+'하시겠습니까?'))return
    await book.decide(r.id,accept)
    await refresh()
   })
   actions.append(button)
  }
  node.classList.toggle('fresh',fresh.has(r.id))
  node.append(el('span',fresh.has(r.id)?'신규 신청':'승인 대기','status waiting'),label,actions)
  return node
 })
 $('applicationList').replaceChildren(...list.length?list:[el('p','승인을 기다리는 신청이 없습니다.','empty')])
}
async function refresh(){
 const [schools,common]=await Promise.allSettled([book.list(),shared.current(),watch.refresh(true)])
 if(schools.status==='fulfilled'){rows=schools.value;render()}
 if(common.status==='fulfilled')showCommon(common.value)
 else{
  current=null
  $('commonValue').textContent='번호 상태를 새로고침하세요.'
  $('startCommon').hidden=$('copyCommon').hidden=$('stopCommon').hidden=true
 }
 const failed=[schools,common].find(item=>item.status==='rejected')
 if(failed)throw failed.reason
}
$('reloadRequests').onclick=()=>run(refresh)
$('startCommon').onclick=()=>run(async()=>{
 if(!confirm('이 번호를 가진 사람은 누구나 학교를 개설할 수 있습니다. 공통 개설 번호를 발급할까요?'))return
 showCommon(await shared.start())
})
$('copyCommon').onclick=()=>run(async()=>{
 try{await navigator.clipboard.writeText(current.pin);$('copyCommon').textContent='복사 완료'}
 catch{throw Error('위의 공통 개설 번호를 직접 선택해 복사하세요.')}
})
$('stopCommon').onclick=()=>run(async()=>{
 if(!confirm('공통 개설 번호 사용을 중지할까요? 이미 개설한 학교는 계속 이용할 수 있습니다.'))return
 await shared.stop(current.permit.id)
 showCommon(null)
 await refresh()
})
$('reload').onclick=()=>run(refresh)
$('query').oninput=$('filter').onchange=render
function panel(title,area){
 $('title').textContent=title
 for(const k of ['issued','change','issue','library'])$(k).hidden=k!==area
 $('warning').textContent=''
 if(!$('panel').open)$('panel').showModal()
}
$('panel').oncancel=e=>{if(busy)e.preventDefault()}
$('panel').onclose=()=>{$('result').value='';$('issue').reset();action=null}
$('close').onclick=()=>$('panel').close()
function start(kind='new'){
 $('issue').reset()
 $('result').value=''
 $('kind').value=kind
 $('year').value=schoolYear()
 $('grade').replaceChildren(...Array.from({length:6},(_,i)=>new Option(i+1+'학년',String(i+1),false,i===4)))
 purpose()
 panel('학교 추가','issue')
 $('name').focus()
}
$('newSchool').onclick=() => start()
function purpose(){
 const kind=$('kind').value
 $('idField').hidden=kind!=='existing'
 $('existingId').required=kind==='existing'
 $('direct').hidden=$('direct').disabled=kind!=='direct'
 $('note').textContent=kind==='link'?'처음 쓰던 학교에 이 이름을 연결합니다. 기존 계정과 비밀번호를 유지하고 다음 부장 로그인 때 학년과 담임 입장을 자동으로 연결합니다.':kind==='direct'?'개설 후 부장에게 두 번호를 안전하게 전달하세요. 관리 화면에 번호가 남지 않습니다.':kind==='new'?'기존 학교는 새로 등록하지 마세요. 같은 이름의 학교는 지역을 함께 기재하면 편리합니다.':'기존 명단과 주소는 그대로 두고 학교 검색을 연결합니다. 부장 화면에 표시된 이름과 같게 입력하세요.'
 $('issueButton').textContent=kind==='link'?'기존 학교에 연결':kind==='direct'?'학교 개설':'1회용 개설 코드 발급'
}
$('kind').onchange=purpose
function reveal(name,code,existing,direct=false){
 panel(direct?'학교 개설 완료':'학교별 개설 코드','issued')
 $('result').value=code
 $('recipient').textContent=name+(direct?' · 교직원 전용 주소':' · 1회용 개설 코드')
 $('copy').textContent=direct?'주소 복사':'코드 복사'
 $('guide').textContent=direct?'학교 전용 주소는 교직원에게만 전달하세요. 부장은 입장 후 배정 비밀번호를 변경하세요.':(existing?'기존 부장 화면의 ‘학교 설정 · 학년 개설’에서 입력하세요.':'첫 화면의 ‘공통 번호로 개설’에서 기존 1회용 코드도 사용할 수 있습니다.')+' 해당 부장에게만 전달하세요.'
}
task('issue',async()=>{
 const name=$('name').value.trim().normalize('NFC'),kind=$('kind').value
 const existing=kind==='legacy'||kind==='link'?await schoolId(base):kind==='existing'?$('existingId').value.trim().toLowerCase():''
 if(kind==='existing'&&!existing)throw Error('기존 학교 식별번호를 확인하세요.')
 if((!existing||kind==='link')&&rows.some(r=>r.name===name&&r.state!=='unlinked'))throw Error('같은 이름의 학교나 발급한 코드가 있습니다. 기존 등록을 확인하거나 지역을 함께 적어 주세요.')
 const pin=$('headPin').value,entrance=$('firstPin').value
 if(kind==='direct'&&pin===entrance)throw Error('두 비밀번호를 다르게 설정하세요.')
 const code=await book.add(name,existing)
 if(kind==='link'){
  await book.connectOriginal()
  $('panel').close()
  $('filter').value=''
  $('query').value=''
 }else if(kind==='direct'){
  const campus=await createCampus(base,name,pin,[$('year').value+'-'+$('grade').value],{invitation:code,entrance})
  $('issue').reset()
  reveal(name,new URL('./#campus='+campus.code,location.href).href,false,true)
  if(campus.pending)$('guide').textContent+=' 검색 반영을 위해 부장 화면에서 학교 설정을 다시 저장하세요.'
 }else reveal(name,code,!!existing)
 await refresh()
})
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('result').value);$('copy').textContent='복사 완료'}
 catch{$('result').select();$('warning').textContent='선택한 값을 복사하세요.'}
}
$('another').onclick=()=>start()
let templateVersion
$('templates').onclick=()=>run(async()=>{
 const data=await suggestions(base)
 templateVersion=data.version
 $('presets').value=data.names.join('\n')
 panel('공통 분류 항목','library')
 $('presets').focus()
})
task('library',async()=>{
 const names=$('presets').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
 await saveSuggestions(base,master,names,templateVersion)
 $('panel').close()
 $('feedback').textContent='공통 항목 '+names.length+'개를 저장했습니다.'
})
function edit(row,type){
 action={row,type}
 const [title,tip,submit]={
  rename:['학교 정보 수정','검색 결과에 표시할 학교명입니다. 기존 승인명, 학교 주소, 명단은 유지됩니다.','변경 저장'],
  remove:['학교 삭제','검색 목록에서 제외하고 휴지통으로 옮깁니다. 학생 명단은 지워지지 않습니다(복원 가능). 학생 자료의 영구 삭제는 해당 학교 부장이 부장 화면 ‘자료 정리’에서 직접 합니다.','휴지통으로 이동'],
  restore:['학교 복원','다시 학교 검색에 표시합니다.','복원하기'],
  revoke:row.request?['개설 승인 취소','이 신청으로 학교를 개설할 수 없게 됩니다.','승인 취소 확정']:['코드 발급 취소','이 코드는 다시 사용할 수 없습니다. 필요하면 새 코드를 발급하세요.','발급 취소 확정']
 }[type]
 panel(title,'change')
 $('context').textContent=row.name+' · '+row.id
 $('rename').hidden=$('newName').disabled=type!=='rename'
 $('newName').value=row.name
 $('detail').textContent=tip
 $('apply').textContent=submit
 $('apply').classList.toggle('destructive',type==='remove'||type==='revoke')
}
task('change',async()=>{
 const {row,type}=action
 if(type==='revoke')await book.revoke(row)
 else await changeListing(base,master,row.card,$('newName').value.trim().normalize('NFC'),type==='remove')
 $('panel').close()
 $('filter').value=type==='remove'?'removed':''
 $('query').value=''
 await refresh()
})
