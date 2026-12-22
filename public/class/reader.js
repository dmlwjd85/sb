importScripts('./vendor/xlsx.js')
function readFile(bytes,filename){
 const csv=/\.(txt|tsv|csv)$/i.test(filename)
 let source=bytes
 if(csv){
  if(bytes[0]===255&&bytes[1]===254)source=new TextDecoder('utf-16le').decode(bytes)
  else if(bytes[0]===254&&bytes[1]===255)source=new TextDecoder('utf-16be').decode(bytes)
  else try{source=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
   catch{source=new TextDecoder('euc-kr').decode(bytes)}
 }
 const book=XLSX.read(source,{type:csv?'string':'array',dense:true,raw:true,cellHTML:false,cellFormula:false,cellText:true,cellDates:false})
 const sheets=[]
 for(const title of book.SheetNames){
  const sheet=book.Sheets[title]
  if(!sheet?.['!ref'])continue
  const values=sheet['!data']
  if(!values)continue
  const data=[]
  let count=0,width=0
  for(const row of values){
   const r=[]
   if(row)row.forEach((c,i)=>{
    if(!c||c.v==null||c.t==='e')return
    const v=String(c.w??c.v).trim()
    if(!v)return
    if(i>=1024||++count>500000)throw Error('표가 너무 큽니다. 명단 부분만 복사해서 붙여넣어 주세요.')
    r[i]=v
   })
   if(r.length)width=Math.max(width,r.length)
   data.push(r)
  }
  while(data.length&&!data.at(-1).length)data.pop()
  if(!width)continue
  if(data.length>30000)throw Error('시트가 너무 깁니다. 명단이 있는 범위만 복사해서 붙여넣어 주세요.')
  // Fill vertically merged class, grade and similar cells without replicating titles.
  for(const {s,e} of sheet['!merges']||[]){
   if(s.c!==e.c||!data[s.r]?.[s.c])continue
   for(let i=s.r+1;i<=e.r&&i<data.length;i++)data[i][s.c]??=data[s.r][s.c]
  }
  sheets.push({title,filename,data,width,hidden:!!book.Workbook?.Sheets?.[book.SheetNames.indexOf(title)]?.Hidden})
 }
 return sheets
}
onmessage=async({data:files})=>{
 const sheets=[],errors=[]
 for(const file of files){
  try{
   if(file.size>24*1024*1024)throw Error('파일당 24MB까지 열 수 있습니다.')
   const contents=readFile(new Uint8Array(await file.arrayBuffer()),file.name)
   if(!contents.length)throw Error('값이 있는 표를 찾지 못했습니다.')
   sheets.push(...contents)
  }catch(e){
   errors.push(file.name+' · '+(/password|encrypt|crypto/i.test(e.message)?'암호를 해제한 사본을 선택해 주세요.':/[가-힣]/.test(e.message)?e.message:'열 수 없는 형식입니다. XLSX로 다시 저장하거나 표를 복사해 붙여넣으세요.'))
  }
 }
 postMessage({sheets,errors})
}
