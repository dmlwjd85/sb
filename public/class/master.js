import base from './firebase-config.js'
import issuer from './school-issuer.js'
import {masterLogin} from './authority.js'
import {changeListing,schoolId,suggestions,saveSuggestions} from './directory.js'
import {registry} from './registry.js'
import {createCampus} from './campus.js'
import {schoolYear} from './cloud.js'

const $=id=>document.getElementById(id)
const el=(tag,text,cls='')=>{const node=document.createElement(tag);node.textContent=text;node.className=cls;return node}
let master,timeout,book,rows=[],action,busy=false
const states={active:'개설 완료',waiting:'코드 발급',removed:'휴지통',unlinked:'연결 전'}
function logout(){master=book=null;rows=[];location.replace(location.pathname)}
function touch(){
 clearTimeout(timeout)
 if(master)timeout=setTimeout(logout,10*60*1000)
}
document.addEventListener('pointerdown',touch)
document.addEventListener('keydown',touch)
window.addEventListener('pagehide',()=>{
 master=book=null;rows=[]
 for(const input of document.querySelectorAll('input'))input.value=''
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
 catch(e){($('panel').open?$('warning'):$('feedback')).textContent=e.message||'연결을 확인하고 다시 시도하세요.'}
 finally{busy=false;root.inert=false}
}
function task(id,fn){$(id).onsubmit=e=>{e.preventDefault();run(fn)}}
task('login',async()=>{
 const pin=$('password').value
 $('login').reset()
 master=await masterLogin(base,issuer,pin)
 book=registry(base,master)
 touch()
 $('auth').hidden=true
 $('manage').hidden=false
 await refresh()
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
   add('코드 보기',()=>reveal(row.name,row.code,row.existing))
   add('발급 취소',()=>edit(row,'revoke'),'danger')
  }
  node.append(el('span',card?.binding&&state==='active'?'기존 연결':states[state],'status '+state),label,actions)
  return node
 })
 $('schools').replaceChildren(...cards.length?cards:[el('p',q?'검색 결과가 없습니다.':'표시할 학교가 없습니다.','empty')])
}
async function refresh(){
 const result=await book.list()
 rows=result
 render()
}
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
 $('guide').textContent=direct?'학교 전용 주소는 교직원에게만 전달하세요. 부장은 입장 후 배정 비밀번호를 변경하세요.':(existing?'기존 부장 화면의 ‘학교 설정 · 학년 개설’에서 입력하세요.':'첫 화면의 ‘개설 코드로 등록’에서 사용하세요.')+' 해당 부장에게만 전달하세요.'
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
  revoke:['코드 발급 취소','이 코드는 다시 사용할 수 없습니다. 필요하면 새 코드를 발급하세요.','발급 취소 확정']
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
