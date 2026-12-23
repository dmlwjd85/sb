// Write just the OOXML parts required by the school forms, using the same
// local ZIP implementation as the existing spreadsheet reader. No uploaded
// workbook, shared strings, media, external references or metadata are copied.
const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const sheetNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const relNS='http://schemas.openxmlformats.org/package/2006/relationships'
const safe=v=>String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
const range=n=>Array.from({length:n},(_,i)=>i)
const encoder=new TextEncoder()
export function archive(X,files){
 const {utils,write}=X.CFB,zip=utils.cfb_new()
 for(const [path,data] of files)utils.cfb_add(zip,path,typeof data==='string'?encoder.encode(data):data)
 return new Uint8Array(write(zip,{type:'array',fileType:'zip',compression:true}))
}
export function column(n){
 let result=''
 for(;n>0;n=Math.floor((n-1)/26))result=String.fromCharCode(65+(n-1)%26)+result
 return result
}

// [size, bold, fill, border, alignment, wrap, shrink]. Generate a red variant
// of every style so the entire outgoing row retains its borders and alignment.
const styles={
 normal:[10],
 title:[16,true,2,1],
 total:[10,true,2,1],
 header:[10,false,2,1],
 guide:[9,false,2,1,'center',true],
 number:[10,false,0,1],
 name:[10,false,0,1,'center',false,true],
 note:[7,false,0,1,'left',true],
 room:[12,false,0,2],
 entry:[12,false,0,0,'center',false,true],
 detail:[10,false,0,0,'left',true],
 listTitle:[11,false,3,1,'center',true],
 listValue:[11,false,0,1,'general',true]
}
const keys=Object.keys(styles)
function styleSheet(){
 const fonts=[],formats=[]
 for(const red of [false,true])for(const key of keys){
  const [size,bold,fill=0,border=0,horizontal='center',wrap=false,shrink=false]=styles[key]
  const font='<font>'+(bold?'<b/>':'')+'<sz val="'+size+'"/><color rgb="'+(red?'FFFF0000':'FF000000')+'"/><name val="맑은 고딕"/><family val="2"/><charset val="129"/></font>'
  if(!fonts.includes(font))fonts.push(font)
  formats.push('<xf numFmtId="0" fontId="'+fonts.indexOf(font)+'" fillId="'+fill+'" borderId="'+border+'" xfId="0" applyFont="1" applyBorder="1" applyFill="1" applyAlignment="1"><alignment horizontal="'+horizontal+'" vertical="center"'+(wrap?' wrapText="1"':'')+(shrink?' shrinkToFit="1"':'')+'/></xf>')
 }
 const fills=['none','gray125'].map(t=>'<fill><patternFill patternType="'+t+'"/></fill>').concat(
  ['FFD0CECE','FFDDDDDD'].map(rgb=>'<fill><patternFill patternType="solid"><fgColor rgb="'+rgb+'"/><bgColor indexed="64"/></patternFill></fill>'))
 const borders=['','thin','medium'].map(t=>'<border>'+['left','right','top','bottom'].map(side=>t?'<'+side+' style="'+t+'"><color auto="1"/></'+side+'>':'<'+side+'/>').join('')+'<diagonal/></border>')
 const list=(name,items)=>'<'+name+' count="'+items.length+'">'+items.join('')+'</'+name+'>'
 return xml+'<styleSheet xmlns="'+sheetNS+'">'+list('fonts',fonts)+list('fills',fills)+list('borders',borders)+
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+list('cellXfs',formats)+
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
}
export const cell=(value,style,red=false)=>({value,style,red})
// Only trusted template code supplies formulas. Names and free text (including
// strings starting with "=") are always encoded as literal inline strings.
export const formula=(expression,value,style='header')=>({expression,value,style})
function encodeCell(c,ref){
 if(!c)return ''
 const id=keys.indexOf(c.style)
 if(id<0)throw Error('엑셀 셀 서식을 확인하세요.')
 const start='<c r="'+ref+'" s="'+(id+(c.red?keys.length:0))+'"'
 if(c.value==null||c.value==='')return start+'/>'
 if(typeof c.value==='number')return start+'>'+(c.expression?'<f>'+safe(c.expression)+'</f>':'')+'<v>'+c.value+'</v></c>'
 const text=String(c.value)
 if(text.length>32767)throw Error('메모가 한 칸에 들어갈 수 있는 길이를 넘었습니다. 내용을 줄여 주세요.')
 return start+' t="inlineStr"><is><t xml:space="preserve">'+safe(text.replace(/_x[0-9a-f]{4}_/gi,token=>'_x005F_'+token.slice(1)))+'</t></is></c>'
}
function sheetXml({widths,rows,merges=[],landscape=false,fit=false}){
 const last=column(widths.length)+rows.length
 const cols=widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>')
 const data=rows.map(({height,cells},i)=>'<row r="'+(i+1)+'" ht="'+height+'" customHeight="1">'+cells.map((c,j)=>encodeCell(c,column(j+1)+(i+1))).join('')+'</row>')
 return xml+'<worksheet xmlns="'+sheetNS+'">'+(fit?'<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>':'')+
  '<dimension ref="A1:'+last+'"/><sheetFormatPr defaultColWidth="9" defaultRowHeight="16.5"/><cols>'+cols.join('')+'</cols><sheetData>'+data.join('')+'</sheetData>'+
  (merges.length?'<mergeCells count="'+merges.length+'">'+merges.map(r=>'<mergeCell ref="'+r+'"/>').join('')+'</mergeCells>':'')+
  '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>'+
  '<pageSetup paperSize="9" orientation="'+(landscape?'landscape':'portrait')+'"'+(fit?' fitToWidth="1" fitToHeight="1"':'')+'/></worksheet>'
}
export function formFile(X,sheets){
 if(!sheets.length)throw Error('출력할 반을 확인하세요.')
 const rels=items=>xml+'<Relationships xmlns="'+relNS+'">'+items.map(([type,path],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+office+'/'+type+'" Target="'+path+'"/>').join('')+'</Relationships>'
 const paths=range(sheets.length).map(i=>'worksheets/sheet'+(i+1)+'.xml')
 const types=[['workbook.xml','sheet.main'],['styles.xml','styles'],...paths.map(path=>[path,'worksheet'])]
 const content=xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
  types.map(([path,kind])=>'<Override PartName="/xl/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+kind+'+xml"/>').join('')+'</Types>'
 const book=xml+'<workbook xmlns="'+sheetNS+'" xmlns:r="'+office+'"><sheets>'+
  sheets.map((s,i)=>'<sheet name="'+safe(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+
  '</sheets><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>'
 return archive(X,[['[Content_Types].xml',content],['_rels/.rels',rels([['officeDocument','xl/workbook.xml']])],
  ['xl/workbook.xml',book],['xl/_rels/workbook.xml.rels',rels([...paths.map(path=>['worksheet',path]),['styles','styles.xml']])],
  ['xl/styles.xml',styleSheet()],...sheets.map((sheet,i)=>['xl/'+paths[i],sheetXml(sheet)])])
}
