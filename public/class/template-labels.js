import {column} from './form-xlsx.js'

// Interpret the label of the roster, not the grade in the opposite set of
// columns. A 2027 promotion form can legitimately be based on 2026 classes.
export function rosterTitle(text,{base,grade,nextGrade,year},room,count){
 const value=base==='old'?grade:nextGrade
 const basis=base==='old'?year-1:year
 if(/^\s*학년\s*반\s*$/.test(text))return text
 let result=text
  .replace(/(?<!\d)(?:20\d{2}|[0０ㅇᄋ○◯Oo□×Xx]{4})(?=\s*(?:학년도|반\s*편성|학급\s*편성|진급\s*학년))/gu,String(year))
  .replace(/(?<!\d)(20\d{2}|\d\d)(?=\s*(?:학년도|년)\s*(?:학급|반)\s*기준)/g,n=>String(basis).slice(-n.length))
 // Never match "학년도", "진급학년" or bare column headings like "학년".
 result=result.replace(/(?<![\d０-９])(?:[0０ㅇᄋ○◯Oo□×Xx]{1,3}|_{2,}|[1-6１-６](?=\s*학년\s*(?:[0-9０-９ㅇᄋ○◯Oo□×Xx]{1,2}\s*반|$)))[ \t]*학년(?!도)/gu,
  value+'학년')
 // The provided forms also have empty spaces inside "(  학년  반)".
 result=result.replace(/(^|[(（\[])\s*학년(?=\s*(?:[0-9０-９ㅇᄋ○◯Oo□×Xx]{0,2}\s*반|[)）]))/gu,'$1'+value+'학년')
 const label=room?room+'반':'전체'
 result=result.replace(/(\d학년)\s*(?:[0０ㅇᄋ○◯Oo□×Xx]{1,2}|[1-9]|1[0-2])?\s*반(?![가-힣])/gu,
  (match,gradeLabel)=>result===text&&match.replace(/\s/g,'')===gradeLabel+label?match:gradeLabel+' '+label)
 result=result.replace(/(?<![\d０-９])[0０ㅇᄋ○◯Oo□×Xx]{1,2}\s*반(?![가-힣])/gu,label)
 if(count)result=result.replace(/(?<![\d０-９])[0０ㅇᄋ○◯Oo□×Xx]{1,2}\s*(개\s*)?학급(?![가-힣])/gu,(_,unit)=>count+(unit?'개':'')+'학급')
 return result
}

const key=name=>name.trim().toLowerCase()
export function checkSheetNames(originals,renames){
 const seen=new Set()
 for(const old of originals){
  const name=renames.get(old)??old
  if(renames.has(old)&&(!name.trim()||name.length>31||/[:\\/?*[\]]|^'|'$/.test(name)))throw Error('‘'+old+'’의 시트 이름을 확인하세요. 이름은 31자 이내여야 합니다.')
  if(seen.has(key(name)))throw Error('시트 이름 ‘'+name+'’이 겹칩니다. 중복되는 변경을 해제해 주세요.')
  seen.add(key(name))
 }
}

// A proposal contains only the differences. It never edits a parsed template,
// a school's saved mapping, or an in-memory student record.
export function labelProposal(doc,plan,o){
 const old=o.base==='old',rooms=plan.rooms||[]
 const count=rooms.filter(n=>n>0).length
 const single=Number(o.scope)||(count===1?rooms[0]:0)
 const changes=[]
 const file=rosterTitle(doc.base,o,single,count)
 if(file!==doc.base){
  const after=file.replace(/_+$/,'')
  const byRoom=new Map()
  if(o.scope==='bundle'){
   for(const {room} of plan.jobs){
    const title=rosterTitle(doc.base,o,room,count).replace(/_+$/,'')
    byRoom.set(room,title===after?room+'반_'+after:title)
   }
  }
  changes.push({kind:'file',label:'파일 이름',before:doc.base,after,byRoom})
 }
 const names=doc.sheetNames||doc.grids.map(g=>g.name)
 if(doc.ext==='xlsx')plan.jobs.forEach((job,index)=>{
  const g=job.grid
  const room=job.room||single
  const title=rosterTitle(g.name,o,room,count)
  const prefix=o.scope==='bundle'?room+'반 파일 · ':''
  if(title!==g.name&&!doc.structureLocked){
   changes.push({kind:'sheet',index,label:prefix+'시트 이름',before:g.name,after:title.trim()})
  }
  for(const [r,row] of g.rows){
   if(r>=o.first||r>60)continue
   for(const [c,cell] of row){
    if(!cell.caption||!/(?:학년|학급|반\s*편성|반\s*[)）]|[0０ㅇᄋ○◯Oo□×Xx]\s*반)/u.test(cell.caption))continue
    // Year-only group headings identify the old and new columns of a table.
    // They are not the title year of the form.
    if(/^\s*(?:20)?\d{2}\s*학년도\s*$/.test(cell.caption))continue
    if(/\d{4}\s*학년도/.test(cell.caption)&&!/(?:학년(?!도)|편성|배정|명단|명렬|진급|학급|학생부)/.test(cell.caption))continue
    if(r===o.header&&!/[0０ㅇᄋ○◯Oo□×Xx]\s*(?:학년|반)/u.test(cell.caption))continue
    const after=rosterTitle(cell.caption,o,room,count)
    if(after!==cell.caption)changes.push({kind:'title',index,r,c,label:prefix+g.name+' · '+column(c)+r,before:cell.caption,after})
   }
  }
 })
 return {changes,names,base:old?'이전 반':'진급 반',grade:old?o.grade:o.nextGrade,count,bundle:o.scope==='bundle',ext:doc.ext}
}

export function checkSelection(proposal,changes){
 const sheets=changes.filter(v=>v.kind==='sheet')
 if(!sheets.length)return
 if(proposal.bundle){
  for(const sheet of sheets)checkSheetNames(proposal.names,new Map([[sheet.before,sheet.after]]))
 }else checkSheetNames(proposal.names,new Map(sheets.map(v=>[v.before,v.after])))
}

export function withLabels(doc,plan,changes=[]){
 if(!changes.length)return {doc,plan}
 const file=changes.find(v=>v.kind==='file')
 const jobs=plan.jobs.map((job,index)=>{
  const edits=changes.filter(v=>v.index===index)
  const rename=edits.find(v=>v.kind==='sheet')
  const titles=edits.filter(v=>v.kind==='title').map(({r,c,before,after})=>{
   if(job.grid.rows.get(r)?.get(c)?.caption!==before)throw Error('제목이 변경되었습니다. 양식을 다시 불러오세요.')
   return {r,c,value:after}
  })
  if(rename&&rename.before!==job.grid.name)throw Error('시트가 변경되었습니다. 양식을 다시 불러오세요.')
  return {...job,rename:rename?.after,edits:[...job.edits,...titles]}
 })
 return {doc:file?{...doc,outputBase:file.after,outputRooms:file.byRoom}:doc,plan:{...plan,jobs}}
}
