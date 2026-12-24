import {axes,mergeMarks,scale} from './criteria.js'

// Both the grid and the separate classification editor use the same mark keys.
export function markColumns(rubric,esc){
 const fields=axes(rubric)
 const options=scale.map((label,i)=>'<option value="'+(i+1)+'">'+(i+1)+' · '+label+'</option>')
 const headers=fields.map(({key,name})=>'<th class="trait grade-mark" data-axis="'+key+'" title="'+esc(name)+'"><div>'+esc(name)+'</div></th>').join('')
 function cells(number,p,offset){
  return fields.map(({key,name},i)=>{
   const n=p.marks?.[key],title=esc(name)
   const attrs=' data-mark="'+key+'" title="'+title+'" aria-label="'+number+'번째 '+title+'"'
   const control=rubric.advanced?
    '<select'+attrs+'><option value="">–</option>'+options.map((option,j)=>n===j+1?option.replace('<option','<option selected'):option).join('')+'</select>':
    '<button type="button"'+attrs+' data-caption="'+title+'" tabindex="'+(i+offset?-1:0)+'" aria-pressed="'+!!n+'"></button>'
   return '<td class="trait grade-mark" data-caption="'+title+'">'+control+'</td>'
  }).join('')
 }
 return {headers,cells,count:fields.length}
}

export function markPatch(row){
 const patch={}
 for(const el of row.querySelectorAll('[data-mark]')){
  patch[el.dataset.mark]=el.tagName==='SELECT'?Number(el.value):Number(el.getAttribute('aria-pressed')==='true')
 }
 return patch
}

export function rowMarks(row,previous){
 const base=row.savedMarks??previous
 const marks=mergeMarks(base,markPatch(row))
 return base||Object.keys(marks).length?{marks}:{}
}

export function paintMarks(row,values={},reset=false){
 for(const el of row.querySelectorAll('[data-mark]')){
  const key=el.dataset.mark
  if(!reset&&!Object.hasOwn(values,key))continue
  if(el.tagName==='SELECT')el.value=values[key]||''
  else el.setAttribute('aria-pressed',!!values[key])
 }
}

// Keep names in view even when a school uses dozens of additional columns.
// Only presentation changes across pages. All controls stay in the table.
export function traitPages(table,bar,count){
 const limit=12
 table.classList.toggle('many-traits',count>9)
 table.style.setProperty('--trait-count',Math.max(1,Math.min(count,limit)))
 if(count<=limit)return
 const picker=document.createElement('select')
 picker.className='trait-pages'
 picker.setAttribute('aria-label','학생 특성 열 선택')
 for(let i=0;i<count;i+=limit)picker.add(new Option('특성 '+(i+1)+'~'+Math.min(i+limit,count)+' / '+count,i))
 bar.append(picker)
 const show=()=>{
  const start=+picker.value
  table.style.setProperty('--trait-count',Math.min(limit,count-start))
  for(const row of table.rows){
   let i=0,first=true
   for(const td of row.querySelectorAll('.trait')){
    td.hidden=i<start||i>=start+limit
    const button=td.querySelector('button')
    if(button){
     button.tabIndex=first&&!td.hidden?0:-1
     if(!td.hidden)first=false
    }
    i++
   }
  }
 }
 picker.onchange=show
 show()
 return show
}
