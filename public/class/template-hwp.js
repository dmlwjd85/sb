// HWP 5.0 BodyText: a table contains LIST_HEADER cells with paragraph records.
// Limit edits to plain, single-paragraph cells. Leave controls and merged cells
// alone, and keep all other record payloads (especially paragraph styles) intact.
import {grid,put,at} from './template-map.js'
const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
const u16=(v,i)=>view(v).getUint16(i,true)
const u32=(v,i)=>view(v).getUint32(i,true)
const set32=(v,i,n)=>view(v).setUint32(i,n,true)
const text=new TextDecoder('utf-16le')
const fail=()=>{throw Error('한글 문서의 표 구조를 확인하세요. 한글에서 HWPX로 다시 저장한 뒤 시도할 수 있습니다.')}
function records(bytes){
 const list=[]
 for(let i=0;i<bytes.length;){
  if(i+4>bytes.length)fail()
  const h=u32(bytes,i)
  i+=4
  let size=h>>>20
  if(size===4095){size=u32(bytes,i);i+=4}
  if(size+i>bytes.length||list.length>250000)fail()
  list.push({tag:h&1023,level:h>>>10&1023,data:bytes.subarray(i,i+size)})
  i+=size
 }
 return list
}
function binary(list){
 const size=list.reduce((n,r)=>n+(r.data.length>=4095?8:4)+r.data.length,0)
 const bytes=new Uint8Array(size)
 let i=0
 for(const {level,tag,data} of list){
  set32(bytes,i,tag|level<<10|Math.min(4095,data.length)<<20)
  i+=4
  if(data.length>=4095){set32(bytes,i,data.length);i+=4}
  bytes.set(data,i);i+=data.length
 }
 return bytes
}
function tables(list,path,grids){
 let table=null
 for(let i=0;i<list.length;i++){
  const {tag,data,level}=list[i]
  if(tag===77){
   table=grid('표 '+(grids.length+1))
   grids.push(Object.assign(table,{path,level}))
   continue
  }
  if(!table||tag!==72||level!==table.level||data.length<34)continue
  const r=u16(data,10)+1,c=u16(data,8)+1
  const p=list[i+1]
  if(p?.tag!==66||p.data.length<18)continue
  let end=i+2
  while(end<list.length&&list[end].level>p.level)end++
  const children=list.slice(i+2,end)
  const chars=children.find(v=>v.tag===67)
  const value=chars?text.decode(chars.data).replace(/\r$/,''):''
  const locked=u16(data,0)!==1||children.some(v=>![67,68,69].includes(v.tag))||
   children.filter(v=>v.tag===68).length!==1||children.some(v=>v.tag===68&&v.data.length!==8)||
   children.filter(v=>v.tag===67).length>1||/[\x00-\x1f]/.test(value)||u32(p.data,4)!==0
  put(table,r,c,value,locked,u16(data,14),u16(data,12))
  const item=at(table,r,c)
  if(item)Object.assign(item,{from:i+1,end})
 }
}
function paragraph(list,item,value,red){
 const p=list[item.from],hdr=p.data.slice()
 const content=String(value).replace(/[\x00-\x1f]/g,' ')+'\r'
 if(content.length>32767)throw Error('한글 표에 넣을 메모가 너무 깁니다.')
 const data=new Uint8Array(content.length*2)
 for(let i=0;i<content.length;i++)view(data).setUint16(i*2,content.charCodeAt(i),true)
 set32(hdr,0,(u32(hdr,0)&0x80000000)|content.length)
 const result=[{...p,data:hdr},{tag:67,level:p.level+1,data}]
 for(const child of list.slice(item.from+1,item.end)){
  if(child.tag===67)continue
  if(child.tag===68&&red){
   const shape=child.data.slice()
   set32(shape,4,red(u32(shape,4)))
   result.push({...child,data:shape})
  }else result.push(child)
 }
 return result
}
// A new character style avoids changing non-departing cells with the same font.
function redStyles(list){
 const counts=list.find(v=>v.tag===17),shapes=list.filter(v=>v.tag===21),cache=new Map()
 return id=>{
  if(cache.has(id))return cache.get(id)
  const base=shapes[id]
  if(!counts||counts.data.length<40||!base||base.data.length<56||u32(counts.data,36)!==shapes.length)fail()
  const data=base.data.slice()
  set32(data,52,255)
  const added={...base,data}
  const next=shapes.length
  list.splice(list.lastIndexOf(shapes.at(-1))+1,0,added)
  shapes.push(added)
  set32(counts.data,36,shapes.length)
  cache.set(id,next)
  return next
 }
}
export function binaryTemplate(X,codec,bytes){
 const {read,find,write}=X.CFB
 const parsed=read(bytes,{type:'array'})
 const header=find(parsed,'FileHeader')?.content
 if(!header||header.length<40||header[35]!==5||new TextDecoder().decode(header.subarray(0,17))!=='HWP Document File')fail()
 const flags=u32(header,36)
 if(flags&6)throw Error('암호 또는 배포용 보호가 적용된 한글 파일입니다. 편집 가능한 빈 양식을 사용하세요.')
 const decode=v=>flags&1?codec.inflate(v):v.slice()
 const encode=v=>flags&1?codec.deflate(v):v
 const grids=[]
 let total=0
 for(const path of parsed.FullPaths.filter(f=>/\/BodyText\/Section\d+$/i.test(f)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))){
  const data=decode(find(parsed,path).content)
  if((total+=data.length)>48*1024*1024)fail()
  tables(records(data),path,grids)
 }
 return {ext:'hwp',grids:grids.filter(g=>g.height),write(jobs){
  const doc=read(bytes,{type:'array'})
  function replace(item,content){
   item.content=content;item.size=content.length
  }
  const info=find(doc,'DocInfo'),details=records(decode(info.content))
  const color=redStyles(details)
  const changes=new Map()
  for(const {grid:g,edits} of jobs){
   if(!changes.has(g.path))changes.set(g.path,new Map())
   const patches=changes.get(g.path)
   for(const {r,c,value,red} of edits){
    const item=at(g,r,c)
    if(!item||item.locked||patches.has(item.from))fail()
    patches.set(item.from,{item,value,red})
   }
  }
  for(const [path,patches] of changes){
   const section=find(doc,path),list=records(decode(section.content)),next=[]
   for(let i=0;i<list.length;i++){
    const patch=patches.get(i)
    if(!patch){next.push(list[i]);continue}
    const {item,value,red}=patch
    next.push(...paragraph(list,item,value,red?color:null))
    i=item.end-1
   }
   replace(section,encode(binary(next)))
  }
  replace(info,encode(binary(details)))
  return new Uint8Array(write(doc,{fileType:'cfb',type:'array'}))
 }}
}
