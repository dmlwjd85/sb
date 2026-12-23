import {binaryTemplate} from './template-hwp.js'
import {excelTemplate,hwpxTemplate} from './template-xml.js'

export const maxFile=20*1024*1024
export function openTemplate(X,codec,name,bytes){
 const ext=name.split('.').at(-1).toLowerCase()
 if(!['hwp','hwpx','xlsx','xls'].includes(ext))throw Error('엑셀(.xlsx, .xls) 또는 한글(.hwpx, .hwp) 양식을 선택하세요.')
 if(bytes.length>maxFile)throw Error('20MB 이하의 빈 양식을 선택하세요.')
 const hasZip=bytes[0]===80&&bytes[1]===75
 let doc,converted=false
 if(ext==='hwp'&&!hasZip){
  doc=binaryTemplate(X,codec,bytes)
 }else{
  if(ext==='xls'&&!hasZip){
   const book=X.read(bytes,{type:'array',cellStyles:true,bookVBA:true,cellHTML:false})
   if(book.vbaraw)throw Error('매크로를 제거한 문서로 다시 시도하세요.')
   bytes=new Uint8Array(X.write(book,{bookType:'xlsx',type:'array',cellStyles:true}))
   converted=true
  }else if(!hasZip)throw Error('암호가 없고 편집할 수 있는 빈 양식을 사용하세요.')
  const files=codec.unpack(bytes)
  if(Object.keys(files).some(n=>/vbaProject\.bin|^xl\/(?:externalLinks|activeX|embeddings|macrosheets)\/|^xl\/connections\.xml|_xmlsignatures|document-signatures/i.test(n)))throw Error('매크로, 외부 데이터 연결, 서명이 없는 빈 양식을 선택하세요.')
  if(files['xl/workbook.xml'])doc=excelTemplate(X,files)
  else if(files['Contents/section0.xml'])doc=hwpxTemplate(files)
  else throw Error('문서 형식을 읽지 못했습니다. 엑셀이나 한글에서 다시 저장한 뒤 시도하세요.')
 }
 if(!doc.grids.length)throw Error('작성할 표가 없습니다. 행과 열로 만든 명단 표가 있는 파일을 선택하세요.')
 const base=name.replace(/\.[^.]+$/,'').replace(/[\\/:?*"<>|\x00-\x1f]/g,'_').slice(0,80)
 return {ext:doc.ext,grids:doc.grids,base,converted,sheetNames:doc.sheetNames,structureLocked:doc.structureLocked,write(jobs){
  const out=doc.write(jobs)
  return doc.ext==='hwp'?out:codec.pack(out)
 }}
}
