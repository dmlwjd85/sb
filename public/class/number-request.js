// Keep the teacher's answer on the class record. The head's final selection
// lives in the grade instead, so it survives a new submission from this class.
export const answerLabel=value=>value===true?'1번부터':value===false?'가나다순':'미확인'
const choice=value=>value==='first'?true:value==='normal'?false:null
export function askNumbers(entries,esc,apply){
 if(!entries.length||document.querySelector('#numberRequest[open]'))return
 const box=document.createElement('dialog')
 box.id='numberRequest'
 box.setAttribute('aria-labelledby','numberQuestion')
 const single=entries.length===1
 const current=single&&entries[0].numberFirst!=null?' · 현재 '+answerLabel(entries[0].numberFirst):''
 const name=p=>esc([p.num&&p.num+'번',p.name].filter(Boolean).join(' ')||'입력 중인 학생')
 const options=p=>['','normal','first'].map(key=>'<option value="'+key+'" '+
  (choice(key)===(p.numberFirst??null)?'selected':'')+'>'+answerLabel(choice(key))+'</option>').join('')
 box.innerHTML='<div class="dhead"><h2 id="numberQuestion">새 반 번호를 어떻게 매길까요?</h2></div>'+
  '<div class="dbody">'+(single?'<b>'+name(entries[0])+current+'</b>':
   entries.map(p=>'<label><span>'+name(p)+'</span><select>'+options(p)+'</select></label>').join(''))+
  '<p class="hint">부장님이 ‘외국어 이름 1번부터’를 적용하면 선택한 순서를 반영합니다. 같은 반에 여러 명이면 이름순으로 1번부터 매깁니다. 전출 예정 학생은 맨 뒤에 둡니다.</p></div>'+
  '<div class="dfoot row"><button type="button" class="text left" autofocus>'+ (single?'나중에':'취소')+'</button>'+
  (single?'<button type="button" class="soft" data-answer="normal">가나다순</button><button type="button" class="soft" data-answer="first">1번부터</button>':
   '<button type="button" class="primary" data-answer="batch">적용</button>')+'</div>'
 box.onclick=e=>{
  const button=e.target.closest('button')
  if(!button)return
  const key=button.dataset.answer
  box.close()
  if(key)apply(single?[choice(key)]:Array.from(box.querySelectorAll('select'),el=>choice(el.value)))
 }
 box.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Escape'){e.preventDefault();box.close()}
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s')e.preventDefault()
 }
 box.onclose=()=>box.remove()
 document.body.append(box)
 box.showModal()
}

export function recordNumberChoice(modal,p,teacher,esc){
 modal.numberFirst=p.numberFirst??null
 modal.refreshNumberChoice=null
 const flag=modal.querySelector('[name=flag][value=multi]')
 if(!flag||!teacher)return
 const button=document.createElement('button')
 button.type='button'
 button.className='text'
 button.id='recordNumber'
 flag.closest('.taglist').after(button)
 function paint(){
  button.hidden=!flag.checked
  button.textContent='새 번호 · '+answerLabel(modal.numberFirst)+'  ›'
 }
 button.onclick=()=>askNumbers([{numberFirst:modal.numberFirst,name:modal.querySelector('#f-name').value,num:modal.querySelector('#f-num').value}],esc,([value])=>{
  if(!button.isConnected)return
  modal.numberFirst=value
  paint()
  button.dispatchEvent(new Event('change',{bubbles:true}))
 })
 flag.addEventListener('change',()=>{
  if(!flag.checked)modal.numberFirst=null
  paint()
  if(flag.checked)button.click()
 })
 modal.refreshNumberChoice=paint
 paint()
}
