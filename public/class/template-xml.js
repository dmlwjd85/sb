import {checkSheetNames} from './template-labels.js'
import {grid,put,at} from './template-map.js'

const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true})
const all=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name))
const one=(node,name)=>node?.getElementsByTagNameNS('*',name)[0]
const attr=(node,key)=>node?.getAttribute(key)
const chars=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'')
function xml(files,path){
 if(!Object.hasOwn(files,path))throw Error('양식에서 '+path+' 부분을 찾지 못했습니다.')
 const text=decoder.decode(files[path])
 if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('외부 선언이 있는 문서는 사용할 수 없습니다.')
 const doc=new DOMParser().parseFromString(text,'application/xml')
 if(!doc.documentElement||one(doc,'parsererror'))throw Error('문서의 표를 읽을 수 없습니다. 원본 프로그램에서 다시 저장해 주세요.')
 return doc
}
function saveXml(files,path,doc){
 files[path]=encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+new XMLSerializer().serializeToString(doc.documentElement))
}
function element(node,name){
 return node.ownerDocument.createElementNS(node.namespaceURI,(node.prefix?node.prefix+':':'')+name)
}
const str=node=>all(node,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('')
function excelText(node,strings){
 const raw=one(node,'v')?.textContent||''
 if(attr(node,'t')==='s')return strings[+raw]??''
 if(attr(node,'t')==='inlineStr')return str(node)
 return raw
}
function pathOf(target){
 const path=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'')
 if(path.includes('..')||!path.startsWith('xl/'))throw Error('다른 파일을 참조하는 시트는 사용할 수 없습니다.')
 return path
}
function parseSheet(X,doc,name,strings){
 const g=grid(name,true),rows=all(doc,'row')
 if(one(doc,'sheetProtection'))g.protected=true
 const data=one(doc,'sheetData')
 if(!data)return null
 for(const row of rows){
  const r=+attr(row,'r')
  for(const cell of Array.from(row.children)){
   const ref=attr(cell,'r')
   if(!ref||cell.localName!=='c')continue
   const c=X.utils.decode_cell(ref).c+1
   const text=excelText(cell,strings)
   const locked=!!one(cell,'f')||g.protected
   put(g,r,c,text,locked)
   // Merged headings may be updated at the anchor, never in the other
   // cells in the span. Formulas and protected cells are not candidates.
   if(!locked&&r<=60&&text&&['s','inlineStr','str'].includes(attr(cell,'t'))&&at(g,r,c))at(g,r,c).caption=text
  }
 }
 let merged=0
 for(const merge of all(doc,'mergeCell')){
  const {s,e}=X.utils.decode_range(attr(merge,'ref'))
  const down=e.r-s.r+1,across=e.c-s.c+1
  if((merged+=down*across)>100000)throw Error('병합 범위가 너무 큽니다. 명단 표만 남겨 주세요.')
  for(let r=s.r+1;r<=e.r+1;r++)for(let c=s.c+1;c<=e.c+1;c++){
   if(!at(g,r,c))put(g,r,c,'',true)
   const cell=at(g,r,c)
   if(!cell)continue
   cell.locked=true
   if(r===s.r+1&&c===s.c+1)Object.assign(cell,{down,across})
   else delete cell.caption
  }
 }
 return g
}
function excelRed(files){
 const cache=new Map(),path='xl/styles.xml'
 let doc
 function red(style){
  if(cache.has(style))return cache.get(style)
  if(!files[path])return style
  doc??=xml(files,path)
  const fonts=one(doc,'fonts'),formats=one(doc,'cellXfs')
  const source=formats?.children[+style]||formats?.firstElementChild
  const base=fonts?.children[+attr(source,'fontId')]
  if(!source||!base)return style
  const font=base.cloneNode(true),xf=source.cloneNode(true)
  const color=element(font,'color')
  color.setAttribute('rgb','FFFF0000')
  const old=one(font,'color')
  if(old)old.replaceWith(color)
  else font.insertBefore(color,one(font,'sz')||null)
  xf.setAttribute('fontId',String(fonts.children.length))
  xf.setAttribute('applyFont','1')
  const id=String(formats.children.length)
  fonts.append(font);formats.append(xf)
  for(const list of [fonts,formats])list.setAttribute('count',String(list.children.length))
  cache.set(style,id)
  return id
 }
 return {red,save(){if(doc)saveXml(files,path,doc)}}
}
// Refresh only the standard promotion form's headcounts. Other formulas
// still need Excel to recalculate, including indirect or shared references.
function cacheHeadcounts(rows){
 const cell=(r,letter)=>Array.from(rows.get(r)?.children||[]).find(n=>attr(n,'r')===letter+r)
 const totals=['D','F','H'].map(c=>cell(3,c))
 const expected=['F3+H3','COUNTIF(E7:E36,"남")','COUNTIF(E7:E36,"여")']
 if(!totals.every((c,i)=>one(c,'f')?.textContent.trim().replaceAll('$','').toUpperCase()===expected[i]))return
 let male=0,female=0
 for(let r=7;r<=36;r++){
  const e=cell(r,'E')
  if(!e)continue
  if(one(e,'f')||one(e,'v'))return
  const value=one(e,'is')?.textContent
  if(value==='남')male++
  if(value==='여')female++
 }
 const counts=[male+female,male,female]
 totals.forEach((c,i)=>{
  const v=element(c,'v')
  v.textContent=String(counts[i])
  c.removeAttribute('t')
  one(c,'f').after(v)
 })
}
function writeSheet(X,files,path,edits,styles){
 const doc=xml(files,path),data=one(doc,'sheetData')
 const rows=new Map(all(data,'row').map(row=>[+attr(row,'r'),row]))
 const dim=one(doc,'dimension')
 const range=dim&&X.utils.decode_range(attr(dim,'ref'))
 for(const {r,c,value,red} of edits){
  let row=rows.get(r)
  if(!row){
   row=element(data,'row');row.setAttribute('r',String(r))
   const next=Array.from(data.children).find(child=>+attr(child,'r')>r)
   data.insertBefore(row,next||null);rows.set(r,row)
  }
  const ref=X.utils.encode_cell({r:r-1,c:c-1})
  let cell=Array.from(row.children).find(n=>attr(n,'r')===ref)
  if(!cell){
   cell=element(row,'c');cell.setAttribute('r',ref)
   const next=Array.from(row.children).find(n=>n.localName!=='c'||X.utils.decode_cell(attr(n,'r')).c>=c)
   row.insertBefore(cell,next||null)
  }
  if(one(cell,'f'))throw Error('수식이 있는 '+ref+' 칸은 변경할 수 없습니다.')
  if(red)cell.setAttribute('s',styles.red(attr(cell,'s')||'0'))
  for(const child of Array.from(cell.children))if(['is','v'].includes(child.localName))child.remove()
  cell.removeAttribute('t')
  if(typeof value==='number'){
   const v=element(cell,'v');v.textContent=String(value);cell.prepend(v)
  }else if(value!==''&&value!=null){
   // Never turn roster values (including "=...") into formulas.
   cell.setAttribute('t','inlineStr')
   const inline=element(cell,'is'),t=element(cell,'t')
   t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve')
   t.textContent=chars(value).replace(/_x[0-9a-f]{4}_/gi,token=>'_x005F_'+token.slice(1))
   inline.append(t);cell.prepend(inline)
  }
  if(range){
   range.s.r=Math.min(r-1,range.s.r);range.s.c=Math.min(c-1,range.s.c)
   range.e.r=Math.max(r-1,range.e.r);range.e.c=Math.max(c-1,range.e.c)
  }
 }
 if(dim)dim.setAttribute('ref',X.utils.encode_range(range))
 for(const f of all(doc,'f'))one(f.parentNode,'v')?.remove()
 cacheHeadcounts(rows)
 saveXml(files,path,doc)
}

// Replace exact sheet qualifiers, including escaped apostrophes. Text in
// ordinary string literals (e.g. an IF message) is not a worksheet reference.
export function renameReferences(expression,renames){
 const replace=title=>renames.get(title.toLowerCase())??title
 return expression.replace(/"(?:[^"]|"")*"|('(?:[^']|'')+'|[\p{L}\p{N}\p{M}_.:]+)!/gu,(match,ref)=>{
  if(!ref)return match
  const name=ref.startsWith("'")?ref.slice(1,-1).replaceAll("''","'"):ref
  if(name.includes('['))return match
  const next=name.split(':').map(replace).join(':')
  return name===next?match:"'"+next.replaceAll("'","''")+"'!"
 })
}

function renameSheets(files,book,jobs){
 const renames=new Map(jobs.filter(v=>v.rename).map(v=>[v.grid.name,v.rename]))
 if(!renames.size)return
 const sheets=all(book,'sheet')
 checkSheetNames(sheets.map(n=>attr(n,'name')),renames)
 const names=new Map([...renames].map(([a,b])=>[a.toLowerCase(),b]))
 for(const node of sheets){
  const name=attr(node,'name')
  if(renames.has(name))node.setAttribute('name',renames.get(name))
 }
 for(const n of all(book,'definedName'))n.textContent=renameReferences(n.textContent,names)
 // Formulas can also live in a summary or hidden sheet, validation, tables
 // and charts. Leave XML parts with no affected references untouched.
 for(const path of Object.keys(files)){
  if(!/^xl\/(?:worksheets|charts|tables|pivotCache)\/[^/]+\.xml$/.test(path)&&path!=='docProps/app.xml')continue
  const doc=xml(files,path)
  let changed=false
  for(const node of all(doc,'*')){
   const tag=node.localName
   if(['f','formula','formula1','formula2','calculatedColumnFormula','totalsRowFormula'].includes(tag)&&!node.children.length){
    const next=renameReferences(node.textContent,names)
    if(next!==node.textContent){
     node.textContent=next
     if(tag==='f'&&node.parentNode.localName==='c')one(node.parentNode,'v')?.remove()
     changed=true
    }
   }else if(tag==='hyperlink'&&attr(node,'location')){
    const next=renameReferences(attr(node,'location'),names)
    if(next!==attr(node,'location')){node.setAttribute('location',next);changed=true}
   }else if(tag==='worksheetSource'&&renames.has(attr(node,'sheet'))){
    node.setAttribute('sheet',renames.get(attr(node,'sheet')));changed=true
   }else if(tag==='lpstr'&&node.parentNode?.parentNode?.localName==='TitlesOfParts'&&renames.has(node.textContent)){
    node.textContent=renames.get(node.textContent);changed=true
   }
  }
  if(changed)saveXml(files,path,doc)
 }
}
export function excelTemplate(X,source){
 const bookPath='xl/workbook.xml'
 const book=xml(source,bookPath)
 const rels=xml(source,'xl/_rels/workbook.xml.rels')
 const links=new Map(all(rels,'Relationship').filter(r=>attr(r,'Type')?.endsWith('/worksheet')&&attr(r,'TargetMode')!=='External')
  .map(r=>[attr(r,'Id'),pathOf(attr(r,'Target'))]))
 const strings=source['xl/sharedStrings.xml']?all(xml(source,'xl/sharedStrings.xml'),'si').map(str):[]
 const grids=[]
 for(const sheet of all(book,'sheet')){
  if(['hidden','veryHidden'].includes(attr(sheet,'state')))continue
  const id=Array.from(sheet.attributes).find(a=>a.localName==='id')?.value
  const path=links.get(id)
  if(!path)continue
  const parsed=parseSheet(X,xml(source,path),attr(sheet,'name'),strings)
  if(parsed?.height)grids.push(Object.assign(parsed,{path}))
 }
 const sheetNames=all(book,'sheet').map(n=>attr(n,'name'))
 const structureLocked=['1','true'].includes(attr(one(book,'workbookProtection'),'lockStructure'))
 return {grids,ext:'xlsx',sheetNames,structureLocked,write(jobs){
  const files={...source},styles=excelRed(files)
  for(const {grid,edits} of jobs)writeSheet(X,files,grid.path,edits,styles)
  styles.save()
  const doc=xml(files,bookPath)
  if(!structureLocked)renameSheets(files,doc,jobs)
  let calc=one(doc,'calcPr')
  if(!calc){
   calc=element(doc.documentElement,'calcPr')
   const after=Array.from(doc.documentElement.children).find(n=>['oleSize','customWorkbookViews','pivotCaches','extLst'].includes(n.localName))
   doc.documentElement.insertBefore(calc,after||null)
  }
  calc.setAttribute('fullCalcOnLoad','1');calc.setAttribute('calcMode','auto')
  saveXml(files,bookPath,doc)
  return files
 }}
}

const coord=(tc,key)=>Number(attr(one(tc,'cellAddr'),key))+1
function hangulRed(files){
 const path='Contents/header.xml',cache=new Map()
 let doc
 function red(id){
  if(cache.has(id))return cache.get(id)
  if(!files[path])return id
  doc??=xml(files,path)
  const list=one(doc,'charProperties')
  if(!list)return id
  const items=Array.from(list.children)
  const base=items.find(n=>attr(n,'id')===id)||items[0]
  if(!base)return id
  const next=String(Math.max(...items.map(n=>+attr(n,'id')))+1)
  const copy=base.cloneNode(true)
  copy.setAttribute('id',next);copy.setAttribute('textColor','#FF0000')
  list.append(copy);list.setAttribute('itemCnt',String(items.length+1))
  cache.set(id,next)
  return next
 }
 return {red,save(){if(doc)saveXml(files,path,doc)}}
}
function hangulCells(table){
 return Array.from(table.children).filter(n=>n.localName==='tr').flatMap(tr=>Array.from(tr.children).filter(n=>n.localName==='tc'))
}
function simpleCell(tc){
 return !['1','true'].includes(attr(tc,'protect'))&&all(tc,'p').length===1&&!['tbl','pic','ctrl','fieldBegin','equation','container','ole'].some(name=>one(tc,name))&&!!one(tc,'run')
}
export function hwpxTemplate(source){
 const grids=[]
 for(const path of Object.keys(source).filter(f=>/^Contents\/section\d+\.xml$/i.test(f)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))){
  const doc=xml(source,path)
  for(const [index,table] of all(doc,'tbl').entries()){
   const g=grid('표 '+(grids.length+1))
   for(const tc of hangulCells(table)){
    const span=one(tc,'cellSpan')
    put(g,coord(tc,'rowAddr'),coord(tc,'colAddr'),str(tc),!simpleCell(tc),+attr(span,'rowSpan')||1,+attr(span,'colSpan')||1)
   }
   if(g.height)grids.push(Object.assign(g,{path,index}))
  }
 }
 return {ext:'hwpx',grids,write(jobs){
  const files={...source},styles=hangulRed(files)
  const docs=new Map()
  for(const {grid:g,edits} of jobs){
   if(!docs.has(g.path))docs.set(g.path,xml(files,g.path))
   const table=all(docs.get(g.path),'tbl')[g.index]
   const cells=new Map(hangulCells(table).map(tc=>[coord(tc,'rowAddr')+','+coord(tc,'colAddr'),tc]))
   for(const {r,c,value,red} of edits){
    const tc=cells.get(r+','+c)
    if(!tc||!simpleCell(tc))throw Error(g.name+'의 '+r+'행 '+c+'열은 단순한 글자 칸이 아닙니다.')
    const run=one(tc,'run'),t=element(run,'t')
    for(const old of all(tc,'t'))old.remove()
    t.textContent=chars(value).replace(/[\r\n\t]+/g,' ')
    run.append(t)
    if(red)run.setAttribute('charPrIDRef',styles.red(attr(run,'charPrIDRef')||'0'))
    for(const item of all(tc,'linesegarray'))item.remove()
   }
  }
  for(const [path,doc] of docs)saveXml(files,path,doc)
  styles.save()
  // Do not use the old preview as a source of student data.
  if(files['Preview/PrvText.txt'])files['Preview/PrvText.txt']=encoder.encode('반 편성 자료')
  return files
 }}
}
