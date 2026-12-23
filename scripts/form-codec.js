// fflate (MIT) licensed in public/class/vendor/FFLATE-LICENSE.txt.
import {zipSync,unzipSync,Inflate,deflateSync} from 'fflate'
const max=48*1024*1024
const limit=()=>{throw Error('양식이 너무 큽니다. 그림이나 사용하지 않는 시트를 줄여 주세요.')}
export const deflate=bytes=>deflateSync(bytes,{level:6})
export function inflate(bytes){
 const parts=[]
 let size=0
 const stream=new Inflate(data=>{
  size+=data.length
  if(size>max)limit()
  parts.push(data)
 })
 for(let i=0;i<bytes.length;i+=4096)stream.push(bytes.subarray(i,i+4096),i+4096>=bytes.length)
 const result=new Uint8Array(size)
 let offset=0
 for(const part of parts){result.set(part,offset);offset+=part.length}
 return result
}
export function unpack(bytes){
 const names=new Set()
 let total=0
 const files=unzipSync(bytes,{filter:entry=>{
  const path=entry.name
  if(names.has(path)||/(^|\/)(\.\.?|__proto__|constructor|prototype)(\/|$)|^\/|\\|\0/i.test(path))throw Error('양식 안의 파일 경로를 확인해 주세요.')
  names.add(path)
  total+=entry.originalSize
  if(total>max||names.size>1800)limit()
  return !path.endsWith('/')
 }})
 if(Object.values(files).reduce((n,v)=>n+v.length,0)>max)limit()
 return files
}
export function pack(files){
 // HWPX requires an uncompressed mimetype as its first local file entry.
 const data=Object.create(null)
 if(files.mimetype)data.mimetype=[files.mimetype,{level:0}]
 for(const [name,value] of Object.entries(files))if(name!=='mimetype')data[name]=value
 return zipSync(data,{level:5})
}
