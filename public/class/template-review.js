import {formFilename} from './school-forms.js'
import {checkSelection} from './template-labels.js'

// Ask once per download. None of the choices become part of a stored blank
// form: next year's grade, year and number of classes can all be different.
export async function reviewLabels(entries,esc,k){
 const pending=entries.filter(entry=>entry.labels?.changes.length)
 if(!pending.length)return new Map()
 const dlg=document.createElement('dialog')
 dlg.id='labelReview'
 dlg.setAttribute('aria-labelledby','labelQuestion')
 const sections=pending.map((entry,i)=>{
  const {base,grade,count,changes,ext,bundle}=entry.labels
  const rows=changes.map(({kind,label,before,after,byRoom},j)=>{
   const revised=kind==='file'?formFilename(after+(bundle?'_반별':''),k,bundle?'zip':ext):after
   const original=kind==='file'?entry.file.name:before
   const example=byRoom?.size?' · 묶음 안의 파일 예시 '+formFilename(byRoom.values().next().value,k,ext):''
   return '<label class="label-edit"><input type="checkbox" data-index="'+j+'" checked>'+
    '<span><small>'+esc(label+example)+'</small><span class="label-pair"><span>'+esc(original)+'</span><span aria-hidden="true">→</span><strong>'+esc(revised)+'</strong></span></span></label>'
  }).join('')
  return '<details class="label-file" '+(i===0?'open':'')+'><summary>'+esc(entry.file.name)+
   '<small>'+base+' 기준 · '+grade+'학년'+(count?' · '+count+'학급':'')+' · 수정 제안 '+changes.length+'건</small></summary>'+rows+'</details>'
 }).join('')
 dlg.innerHTML='<div class="dhead"><h2 id="labelQuestion">파일명과 시트 표기를 수정할까요?</h2></div>'+
  '<div class="dbody"><p>체크한 내용만 작성한 사본에 반영합니다. 받는 파일명 끝에는 ('+k+'학급 안)을 붙입니다. 원본과 보관함은 그대로 유지됩니다.</p>'+
  '<label class="label-all"><input type="checkbox" checked> 전체 선택 <b aria-live="polite"></b></label>'+sections+
  '<div role="alert" hidden></div></div>'+
  '<div class="dfoot"><button type="button" data-cancel>취소</button>'+
  '<button type="button" data-keep>원래 표기로 받기</button>'+
  '<button type="button" class="primary" data-apply>선택한 내용으로 받기</button></div>'
 const all=dlg.querySelector('.label-all input'),apply=dlg.querySelector('[data-apply]')
 const checks=[...dlg.querySelectorAll('[data-index]')],alert=dlg.querySelector('[role=alert]')
 const groups=[...dlg.querySelectorAll('.label-file')]
 function update(){
  const n=checks.filter(el=>el.checked).length
  all.checked=n===checks.length
  all.indeterminate=!!n&&!all.checked
  dlg.querySelector('.label-all b').textContent=n+' / '+checks.length+'건'
  apply.disabled=!n
  alert.hidden=true
 }
 dlg.onchange=e=>{
  if(e.target===all)for(const check of checks)check.checked=all.checked
  update()
 }
 update()
 document.body.append(dlg)
 try{
  return await new Promise(resolve=>{
   let result=null
   dlg.onclose=()=>resolve(result)
   dlg.querySelector('[data-cancel]').onclick=()=>dlg.close()
   dlg.querySelector('[data-keep]').onclick=()=>{result=new Map();dlg.close()}
   apply.onclick=()=>{
    const approved=new Map()
    for(const [i,entry] of pending.entries()){
     const selected=[...groups[i].querySelectorAll('[data-index]:checked')].map(el=>entry.labels.changes[+el.dataset.index])
     try{checkSelection(entry.labels,selected)}
     catch(e){
      groups[i].open=true
      alert.textContent=entry.file.name+' · '+e.message
      alert.hidden=false
      alert.scrollIntoView({block:'center'})
      return
     }
     approved.set(entry,selected)
    }
    result=approved
    dlg.close()
   }
   dlg.showModal()
  })
 }finally{dlg.remove()}
}
