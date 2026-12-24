import {inputTraits} from './traits.js'
import {planLabel} from './plan-sets.js'
import {axes,scale} from './criteria.js'
import {duplicateNames,normName,stats,headCount,tags,inspect,rosterNumbers,fixedRoom,requiresHead} from './engine.js'
import {resolveApart} from './entry.js'

// Show unresolved cross-class links on previews without changing the solver.
export function inspectResult(s,plan){
 const result=inspect(s,plan)
 const pending=resolveApart(s,false).length
 result.provisional=!!pending
 if(pending)result.issues.unshift('임시 배정 · 다른 반 함께·분리 '+pending+'건 수합 대기')
 return result
}

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const decimal=n=>n==null?'—':Number(n.toFixed(1))
const pct=(n,d)=>d?decimal(n/d*100)+'%':'—'
const label=n=>n+'반'
const titles=k=>Array.from({length:k},(_,i)=>label(i+1))
const table=(header,rows,cls='')=>'<table class="'+cls+'"><thead><tr>'+header.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
const clean=v=>String(v).trim().replace(/반$/,'').replace(/^0+(?=\d)/,'')
export function breakdown(s,data=inspect(s,s.plans[s.active]),includeTraits=true){
 const {summary,groups}=data
 const active=groups.map(g=>g.filter(p=>headCount(p,s.balance)))
 const all=stats(active.flat())
 const both=[...summary,{...all,total:s.people.length,out:summary.reduce((n,b)=>n+b.out,0)}]
 const overview=[['반','명단','전출 예정','배정 인원','남','여','미입력','남 비율','여 비율','평균 점수'],...both.map((b,i)=>[i===s.k?'전체':label(i+1),b.total,b.out,b.n,b.m,b.f,b.u,pct(b.m,b.n),pct(b.f,b.n),decimal(b.avg)])]
 const names=duplicateNames(s.people)
 const section=(title,rows,key)=>({title,key,rows:rows.map(([name,test,includeOut])=>{
  const counts=(includeOut?groups:active).map(g=>g.filter(test).length)
  return [name,...counts,counts.reduce((a,b)=>a+b,0),Math.max(...counts)-Math.min(...counts)]
 })})
 const linked=same=>new Set([...s.rules,...s.planRules||[]].filter(r=>r.same===same).flatMap(r=>[r.a,r.b]))
 const together=linked(true),apart=linked(false)
 const byClass=(key,title)=>section(title,[...new Set(active.flat().map(p=>clean(p[key])).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true})).map(v=>[label(v),p=>clean(p[key])===v]),key)
 const columns=includeTraits?axes(s.criteria):[]
 const enabled=includeTraits?inputTraits(s.criteria):[]
 const sections=[
  section('학생 특성',Object.entries(tags).filter(([k])=>k!=='out'&&enabled.includes(k)).map(([k,name])=>[name,p=>p.tags.includes(k)])),
  ...(columns.length?[section(s.criteria.advanced?'세부분류 등급별 분포':'추가 분류 항목',
    columns.flatMap(({key,name})=>s.criteria.advanced?
     [...scale.map((text,i)=>[name+' · '+(i+1)+'등급',p=>p.marks?.[key]===i+1]),[name+' · 미입력',p=>!p.marks?.[key]]]:
     [[name,p=>!!p.marks?.[key]]]))]:[]),
  ...(s.people.some(p=>p.rank)?[section('학급 성적 순위',[
   ['1~5위',p=>p.rank&&p.rank<=5],['6~10위',p=>p.rank>=6&&p.rank<=10],['11~15위',p=>p.rank>=11&&p.rank<=15],['16~20위',p=>p.rank>=16&&p.rank<=20],['21위 이하',p=>p.rank>=21],['순위 미입력',p=>!p.rank]
  ])]:[]),
  section('지정과 관계 조건 · 전출 포함',[
   ['지정 반',p=>fixedRoom(s,p),true],['부장님 반 지정',p=>requiresHead(s,p),true],['이동 고정',p=>s.locks[s.active]?.[p.id],true],
   ['함께 배정',p=>together.has(p.id),true],['분리 배정',p=>apart.has(p.id),true],['동명이인',p=>names.has(normName(p)),true]
  ]),byClass('prev','기존 반별 분산'),byClass('past','5학년 때 반별 분산')
 ].filter(g=>g.rows.length)
 const header=['인원',...titles(s.k),'합계','최대차']
 const averages=s.criteria?.advanced&&columns.length?{
  header:['항목별 평균',...titles(s.k),'학년 평균','입력 인원'],
  rows:columns.map(({name,key})=>{
   const ratings=list=>list.map(p=>p.marks?.[key]).filter(Boolean)
   const mean=ns=>ns.length?Number((ns.reduce((a,b)=>a+b,0)/ns.length).toFixed(2)):'—'
   const all=ratings(active.flat())
   return [name,...active.map(g=>mean(ratings(g))),mean(all),all.length]
  })
 }:null
 return {overview,sections,header,all,averages}
}

export function ratioBar(b){
 return '<span class="sexbar" aria-hidden="true"><i style="width:'+100*b.m/(b.n||1)+'%"></i><i style="width:'+100*b.f/(b.n||1)+'%"></i></span>'
}
const caption=s=>(s.criteria?.advanced?'세부분류는 1등급이 가장 긍정적이고 5등급은 매우 부정입니다. 미입력은 등급 계산에서 제외합니다. ':'')+(s.balance.ignoreOut?'전출 예정은 배정 인원과 비율, 평균, 분산에서 제외합니다. ':'')+'비율은 성별 미입력을 포함한 배정 인원 기준입니다. 평균은 입력한 원점수 기준입니다.'
const grade=s=>{
 const grades=[...new Set(s.people.map(p=>p.grade.replace(/학년$/,'')).filter(Boolean))]
 const next=grades.length===1&&/^[1-5]$/.test(grades[0])?Number(grades[0])+1:0
 return (resolveApart(s,false).length?'[임시 배정] ':'')+(next?next+'학년 ':'')+'반 배정 결과 · '+planLabel(s)
}
export function dashboard(s,showcase=false){
 const data=inspectResult(s,s.plans[s.active]),{overview,all,sections,header,averages}=breakdown(s,data)
 const {summary,size,gender,issues}=data
 const cards=[['배정 인원',all.n+'명','명단 '+s.people.length+'명 · 전출 예정 '+overview.at(-1)[2]+'명'],['남녀 비율',pct(all.m,all.n)+' / '+pct(all.f,all.n),'남 '+all.m+'명 · 여 '+all.f+'명'+(all.u?' · 미입력 '+all.u+'명':'')],['반별 최대 차이',size+'명','성별 인원 차이 최대 '+gender+'명'],['배정 점검',issues.length?issues.length+'건 확인':'통과','함께·분리 '+(s.rules.length+(s.planRules?.length||0))+'건 · 정원 '+(s.balance.cap?s.balance.cap+'명':'제한 없음')]]
 const summaryCards='<div class="metric-row">'+cards.map(([t,n,h])=>'<div><small>'+t+'</small><strong>'+n+'</strong><span>'+h+'</span></div>').join('')+'</div>'
 const showUnknown=!showcase||all.u>0,showScore=!showcase||all.avg!=null
 const rows=summary.map((b,i)=>'<tr><th scope="row">'+(s.head===i+1?'★ ':'')+label(i+1)+'</th><td>'+b.total+'</td><td>'+b.out+'</td><td class="'+(s.balance.cap&&b.n>s.balance.cap?'warn-cell':'')+'"><b>'+b.n+'</b></td><td class="gender-band"><span>남 '+b.m+' · '+pct(b.m,b.n)+'</span>'+ratioBar(b)+'<span>여 '+b.f+' · '+pct(b.f,b.n)+'</span></td>'+(showUnknown?'<td>'+b.u+'</td>':'')+(showScore?'<td>'+decimal(b.avg)+'</td>':'')+'</tr>').join('')
 const bands='<div class="scroll"><table class="bands"><thead><tr><th>학급</th><th>명단</th><th>전출</th><th>배정</th><th>남녀 인원과 비율</th>'+(showUnknown?'<th>미입력</th>':'')+(showScore?'<th>평균 점수</th>':'')+'</tr></thead><tbody>'+rows+'</tbody></table></div>'
 const grids=sections.map(section=>'<h3>'+section.title+'</h3><div class="scroll"><table class="spread"><thead><tr>'+header.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+section.rows.map(([name,...counts])=>{
  const highest=Math.max(...counts.slice(0,s.k))
  return '<tr><th scope="row">'+esc(name)+'</th>'+counts.map((v,i)=>'<td'+(i<s.k&&v?' style="background:rgba(32,135,109,'+(0.07+v/highest*0.23)+')"':'')+'>'+v+'</td>').join('')+'</tr>'
 }).join('')+'</tbody></table></div>')
 const ratingSummary=averages?'<section class="level-summary"><h3>세부분류 균형</h3><p>1등급은 매우 긍정, 5등급은 매우 부정입니다. 미입력과 배정 제외 학생은 평균에 포함하지 않습니다.</p><div class="scroll">'+table(averages.header,averages.rows.map(([name,...numbers])=>[name,...numbers.slice(0,-1).map(v=>typeof v==='number'?v.toFixed(2):v),numbers.at(-1)+'명']))+'</div></section>':''
 const summaryTop=summaryCards+ratingSummary+(issues.length?'<div class="warnings">'+issues.map(esc).join('<br>')+'</div>':'')
 if(showcase){
  const pages=[{title:'남녀 비율',body:bands,tip:(s.balance.ignoreOut?'전출 예정은 배정 인원과 남녀 비율에서 제외합니다. ':'')+(s.head?'★ 표시는 부장님 반입니다. ':'')+'배정표에서 학생을 옮긴 뒤 배정 통계를 다시 열어 보세요.'}]
  sections.forEach(({title,key},i)=>{
   if(key==='past'&&s.people.every(p=>p.prev===p.past))return
   const relation=title.startsWith('지정과 관계')
   const tip=relation?'학생 수로 표시합니다. 함께 두거나 분리한 두 학생은 각각 한 명씩 셉니다.':
    key?'각 행은 이전 학급, 각 열은 새 학급입니다. 진한 칸일수록 같은 반에서 온 학생이 많습니다.':
    '진한 칸일수록 해당 학생이 많습니다. 최대차는 가장 많은 반과 적은 반의 인원 차이입니다.'
   pages.push({title:relation?'지정·함께·분리':title,tip,body:grids[i]})
  })
  return summaryTop+'<div class="stats-tabs" role="group" aria-label="통계 선택">'+
   pages.map(({title},i)=>'<button type="button" data-stats-tab="'+i+'">'+title+'</button>').join('')+'</div><div class="stats-pages">'+
   pages.map(({body,tip},i)=>'<section data-screen="'+i+'"'+(i?' hidden':'')+'>'+body+'<p class="report-note">'+tip+'</p></section>').join('')+'</div>'
 }
 return summaryTop+'<h3>반별 배정 현황</h3>'+bands+'<p class="report-note">'+caption(s)+'</p><p class="report-note">진한 칸일수록 해당 조건의 학생이 많습니다. 최대차는 가장 많은 반과 적은 반의 인원 차이입니다.</p>'+grids.join('')
}
export function printReport(s,type){
 const data=inspectResult(s,s.plans[s.active]),{groups,summary}=data
 const {overview,sections,header,averages}=breakdown(s,data)
 const page=(title,desc,body)=>'<section class="result-page"><div><h2>'+esc(title)+'</h2><span>'+esc(grade(s))+'</span></div><p>'+esc(desc)+'</p>'+body+'</section>'
 const numbered=groups.map(g=>rosterNumbers(s,g))
 if(type==='all'){
  const nos=[...new Set(numbered.flat().map(v=>v.no))].sort((a,b)=>a-b)
  const columns=numbered.map(g=>new Map(g.map(({p,no})=>[no,p.name+(p.prev?' ('+label(clean(p.prev))+')':'')])))
  return page('학년 전체 배정표','전체 '+s.people.length+'명 · '+s.k+'개 반　 |　 괄호 안은 출신 반입니다.',table(['번호',...titles(s.k)],nos.map(n=>[n,...columns.map(m=>m.get(n)||'')]),'wall-list'))
 }
 if(type==='stats'){
  const traits=sections[0]?.title==='학생 특성'?sections[0]:null
  let html=page('반별 배정 통계',caption(s),table(overview[0],overview.slice(1))+(traits?'<h3>학생 특성별 인원</h3>'+table(header,traits.rows):''))
  let chunk='',lines=0
  function flush(){
   if(chunk)html+=page('조건별 배정 현황','단위는 명입니다. 최대차는 가장 많은 반과 적은 반의 인원 차이입니다.',chunk)
   chunk='';lines=0
  }
  if(averages)for(let i=0;i<averages.rows.length;i+=24){
   chunk='<h3>세부분류 평균 · 미입력 제외</h3>'+table(averages.header,averages.rows.slice(i,i+24))
   lines=averages.rows.slice(i,i+24).length+3
   if(lines>24)flush()
  }
  for(const section of sections.slice(traits?1:0)){
   for(let i=0;i<section.rows.length;i+=24){
    const rows=section.rows.slice(i,i+24)
    if(lines+rows.length+3>27)flush()
    chunk+='<h3>'+section.title+'</h3>'+table(header,rows)
    lines+=rows.length+3
   }
  }
  flush()
  return html
 }
 return numbered.map((g,i)=>type==='rooms'||type===String(i+1)?page(label(i+1)+' 학생 명단','명단 '+g.length+'명 · 배정 '+summary[i].n+'명 · 남 '+summary[i].m+'명 · 여 '+summary[i].f+'명 · 전출 예정 '+summary[i].out+'명',table(['번호','이름','성별','출신 반','기존 번호'],g.map(({p,no})=>[no,p.name,p.sex,p.prev,p.num]))):'').join('')
}
