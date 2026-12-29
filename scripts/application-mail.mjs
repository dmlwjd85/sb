// Read only pending public applications. The operator's scheduled task checks
// the stable reference in Sent before delivery. No SMTP keys or recipients
// belong in the web build, the queue or this script.
import {pathToFileURL} from 'node:url'
import base from '../public/class/firebase-config.js'
import {pendingApplications} from '../public/class/school-requests.js'

const url='https://dmlwjd85.github.io/sb/class/master.html'
const subject="[쨈's 반배정 노트] 신규 학교 개설 신청"
const localTime=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'long',timeStyle:'short'})
const safeName=name=>name.replace(/[^\p{L}\p{N}\p{M} ()·_-]/gu,' ').replace(/\s+/g,' ').trim()||'학교명 확인 필요'
export function mailQueue(rows){
 const items=rows.map(({id,name,time})=>({
  reference:'SBAPP'+id.toUpperCase(),
  school:safeName(name),
  when:localTime.format(time)
 }))
 return {subject,url,total:items.length,items}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const rows=await pendingApplications(base)
 console.log(JSON.stringify(mailQueue(rows)))
}
