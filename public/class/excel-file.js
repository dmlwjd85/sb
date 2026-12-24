import {inputTraits} from './traits.js'
import {planNumber} from './plan-sets.js'
import {axes} from './criteria.js'
import {textFor} from './school-forms.js'
import {departuresLast,fields,axisHeading,rosterNumbers,tags} from './engine.js'
import {breakdown,inspectResult} from './reports.js'

export const excelMime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
export function excelName(title){
 const stem=String(title).replace(/[\\/:?*"<>|\x00-\x1f]/g,'_').trim()
  .replace(/(?:\.(?:xlsx?|xlsm|xlsb|zip|json|pdf|hwpx?))+$/i,'').replace(/[. ]+$/,'')
 const suffix=stem.match(/ \(\d{1,2}학급 안\)$/)?.[0]||''
 const name=suffix?stem.slice(0,-suffix.length):stem
 return (Array.from(name).slice(0,75-suffix.length).join('').trimEnd()||'학생명단')+suffix+'.xlsx'
}

// Only workbook data goes to the Excel writer. Work backups use a separate
// encrypted format and must never be given an Excel extension.
export function excelFile(X,s,kind,{details=false,progress=null,review=false,notes=true,traits=true}={}){
 const remark=p=>textFor(s,p,{notes,traits})
 const book=X.utils.book_new()
 function add(name,data){
  const ws=X.utils.aoa_to_sheet(data)
  ws['!cols']=data[0].map(n=>({wch:n==='참고사항'?58:n==='메모'?30:n==='최근 저장'?24:16}))
  ws['!autofilter']={ref:ws['!ref']}
  X.utils.book_append_sheet(book,ws,name)
 }
 const keys=['grade','prev','num','name','sex','score','past',...inputTraits(s.criteria),'note']
 let title
 if(kind==='template'){
  title='학생명단_기본양식'
  const headers=[...keys.slice(0,6),'rank',...keys.slice(6),'apart','together','fixed'].map(k=>fields[k])
  add('학생 명단',[[...headers,...axes(s.criteria).map(axisHeading)]])
 }else if(kind==='roster'){
  const room=s.room
  title=room?room.grade+'학년_'+room.prev+'반_학생명단':'학년_수합명단'
  const plan=s.plans?.[s.active],numbers=new Map()
  if(plan)for(let i=1;i<=s.k;i++){
   const group=s.people.filter(p=>plan[p.id]===i)
   for(const {p,no} of rosterNumbers(s,group))numbers.set(p.id,no)
  }
  const header=['학년','출신 반','기존 번호','이름','성별',...(plan?['배정 반','새 번호']:[]),'참고사항']
  add('학생 명단',[header,...[...s.people].sort(departuresLast).map(p=>[
   p.grade||room?.grade||'',p.prev||room?.prev||'',p.num,p.name,p.sex,...(plan?[plan[p.id],numbers.get(p.id)]:[]),remark(p)
  ])])
  if(progress)add('수합 현황',[['출신 반','진행 상태','입력 인원','최근 저장','현재 수합'],...progress])
 }else{
  const plan=s.plans[s.active]
  if(!plan||!['result','stats'].includes(kind))throw Error('먼저 반배정을 완료하세요.')
  const statsOnly=kind==='stats'
  const {groups,summary,issues,provisional}=inspectResult(s,plan)
  title=(provisional?'임시_':review?'검토용_':'')+(statsOnly?'반배정통계_':'반배정표_')+s.k+'개반_'+planNumber(s)+'안'
  const cols=details?keys.filter(k=>k==='note'?notes:!Object.hasOwn(tags,k)||k==='out'||traits):keys.slice(0,5)
  const extra=details&&traits?axes(s.criteria):[]
  const head=['배정 반','새 번호',...cols.map(k=>k==='prev'?'출신 반':k==='grade'?'출신 학년':fields[k]),...(details?['학급 순위']:[]),...extra.map(axisHeading),'참고사항']
  const rows=statsOnly?[]:groups.map((g,i)=>rosterNumbers(s,g).map(({p,no})=>[
   i+1,no,...cols.map(k=>Object.hasOwn(tags,k)?(p.tags.includes(k)?'O':''):p[k]),...(details?[p.rank??'']:[]),
   ...extra.map(c=>p.marks?.[c.key]?(s.criteria.advanced?p.marks[c.key]:'O'):''),remark(p)
  ]))
  const {overview,sections,header,averages}=breakdown(s,{groups,summary},statsOnly||traits)
  if(!statsOnly)add('전체 배정표',[head,...rows.flat()])
  add('반별 현황',details||statsOnly?overview:overview.map(r=>r.slice(0,-1)))
  if(averages&&(details||statsOnly))add('분류 항목별 평균',[averages.header,...averages.rows])
  if(details||statsOnly)for(const section of sections)add(section.title,[header,...section.rows])
  if(!statsOnly)rows.forEach((r,i)=>add((i+1)+'반',[head,...r]))
  if(statsOnly&&issues.length)add('배정 점검',[['확인할 항목 수'],[issues.length]])
  if(!statsOnly&&issues.length)add('확인 필요',[['배정 조건 경고'],...issues.map(t=>[t])])
 }
 const bytes=new Uint8Array(X.write(book,{bookType:'xlsx',type:'array',compression:true}))
 return {filename:excelName(title),bytes,type:excelMime}
}
