import {formFilename} from './school-forms.js'
import {withLabels} from './template-labels.js'
import {destinations,rosters,roomOf,prepare} from './template-map.js'

// A one-room form with no room specified must not silently export just class 1.
export function defaultScope(s,doc,g,base,space,slots){
 const groups=rosters(s,base)
 if(destinations(doc,groups,g))return 'auto'
 const named=roomOf(g)||roomOf({name:doc.base,rows:[]})
 if(named)return groups.some(v=>v.room===named)?String(named):''
 if(groups.length===1)return 'all'
 if(!slots&&space>=s.people.length)return 'all'
 return groups.every(v=>v.room>0)?'bundle':''
}

const suffix=scope=>scope==='bundle'?'반별':Number(scope)?scope+'반':'전체'
export function completedName(doc,o,k){
 const bundle=o.scope==='bundle'
 const stem=doc.outputBase?doc.outputBase+(bundle?'_반별':''):doc.base+'_'+suffix(o.scope)+'_작성완료'
 return formFilename(stem,k,bundle?'zip':doc.ext)
}

function* outputFiles(doc,plan,o,k){
 if(o.scope==='bundle'){
  for(const job of plan.jobs){
   const base=doc.outputRooms?.get(job.room)??(job.room+'반_'+doc.base)
   yield [formFilename(base,k,doc.ext),doc.write([job])]
  }
 }else yield [completedName(doc,o,k),doc.write(plan.jobs)]
}

const limit=80*1024*1024
export function singleOutput(doc,plan,o,codec,k){
 if(o.scope!=='bundle')return doc.write(plan.jobs)
 const files=Object.create(null)
 let total=0
 for(const [name,bytes] of outputFiles(doc,plan,o,k)){
  if((total+=bytes.length)>limit)throw Error('묶음 파일이 너무 큽니다. 한 반씩 저장해 주세요.')
  files[name]=bytes
 }
 return codec.pack(files)
}

// Keep only a File and per-file settings between previews. Re-open and check
// each form against the same assignment before adding it to the archive.
export async function batchOutput(s,entries,read,codec,progress,approved=new Map()){
 const files=Object.create(null),failures=[]
 let total=0,completed=0
 for(const [i,entry] of entries.entries()){
  if(!entry.ready)continue
  progress(i)
  try{
   const doc=await read(entry)
   const o=entry.options
   const plan=prepare(s,doc,doc.grids[o.sheet],o)
   if(plan.changed&&!entry.confirmed)throw Error('기존 값 덮어쓰기 확인이 필요합니다.')
   // Commit all rooms from this source together. A failed write must not
   // leave a partial class list in the ZIP.
   const output=withLabels(doc,plan,approved.get(entry))
   const parts=[]
   let size=0
   for(const [name,bytes] of outputFiles(output.doc,output.plan,o,s.k)){
    size+=bytes.length
    if(total+size>limit)throw Error('묶음 용량을 넘었습니다. 이 파일은 따로 받아 주세요.')
    parts.push([name,bytes])
   }
   total+=size
   // Prefix the input index, even for files from different folders with identical names.
   for(const [name,bytes] of parts)files[String(i+1).padStart(2,'0')+'_'+name]=bytes
   completed++
  }catch(e){
   failures.push({entry,message:/[가-힣]/.test(e.message)?e.message:'파일을 작성하지 못했습니다. 원본을 확인하세요.'})
  }
 }
 return {completed,failures,bytes:completed?codec.pack(files):null}
}
