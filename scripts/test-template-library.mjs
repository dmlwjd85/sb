// This check only uses the local demo-classnote Auth and Firestore emulators.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createCampus} from '../public/class/campus.js'
import {makeSigner} from '../public/class/authority.js'
import issuer from '../public/class/school-issuer.js'
import {issue} from '../public/class/directory.js'
import {openAssignment} from '../public/class/assignment.js'
import {classCloud} from '../public/class/cloud.js'
import {firestore} from '../public/class/store.js'
import {templateStorage} from '../public/class/template-library.js'
import {headStorage} from '../public/class/head-sync.js'

const config={projectId:'demo-classnote',apiKey:'demo'}
const pin='987641',entrance='954196',nextPin='731842'
const groups=['2026-5','2027-5']
const scope={year:'2026',grade:'5'}
let writes=0,leaked=false
function send(url,options){
 const u=new URL(url),auth=u.hostname==='identitytoolkit.googleapis.com'
 const local=auth?'9099/identitytoolkit.googleapis.com':'8755'
 if(!auth){
  assert.equal(u.hostname,'firestore.googleapis.com')
  assert.ok(u.pathname.startsWith('/v1/projects/demo-classnote/databases/(default)/documents'))
  if(options.body){
   writes++
   if(/가상양식|테스트파일|private-marker/.test(options.body))leaked=true
  }
 }
 return fetch('http://127.0.0.1:'+local+u.pathname+u.search,{...options,redirect:'error'})
}
const signer=await makeSigner()
issuer.verify=signer.verify
async function school(label){
 const invitation=await issue(config,signer,label,'',send)
 const cfg=await createCampus(config,label,pin,groups,{invitation,entrance},send)
 const head=await openAssignment(cfg,pin,undefined,send)
 return {cfg,head,lib:templateStorage(cfg,head,send)}
}
const a=await school('가상하나초'),b=await school('가상둘초')
const other=templateStorage(a.cfg,await openAssignment(a.cfg,pin,undefined,send),send)
const context={}
runInNewContext(readFileSync(new URL('../public/class/vendor/xlsx.js',import.meta.url),'utf8'),context)
const X=context.XLSX,book=X.utils.book_new()
X.utils.book_append_sheet(book,X.utils.aoa_to_sheet([['성함','성별','출신반','진급반']]),'학생 명단')
const bytes=new Uint8Array(X.write(book,{bookType:'xlsx',type:'array'}))
const map={sheet:0,base:'next',scope:'bundle',header:1,first:2,end:32,slots:false,keys:['name','sex','prev','room']}
const data={title:'가상양식',filename:'테스트파일.xlsx',bytes,map:{...map,notes:true,traits:true,people:['private-marker']}}
const before=writes
assert.deepEqual(await a.lib.list(),[])
assert.deepEqual(await b.lib.list(),[])
assert.equal(writes,before)
const first=(await a.lib.remember(data))[0]
const received=(await other.list())[0]
assert.deepEqual(received.map,map)
assert.deepEqual(await other.original(received),bytes)
assert.deepEqual(await b.lib.list(),[])
await assert.rejects(templateStorage(a.cfg,b.head,send).list(),/권한/)
await assert.rejects(a.lib.remember(data),/같은 이름/)
assert.equal(await other.remember({...data,title:'용량',bytes:new Uint8Array(600000)},()=>false),null)
console.log('PASS 학교 간 격리, 다른 기기, 원본 및 열 연결 복원, 이름 중복과 용량 취소')
await other.remember({...data,previous:received,title:'수정',map:{...map,end:40}})
await assert.rejects(a.lib.remove(first),/다른 기기/)
await assert.rejects(a.lib.remember({...data,previous:first}),/다른 기기/)
await Promise.all([a.lib.remember({...data,title:'추가 1'}),other.remember({...data,title:'추가 2'})])
assert.equal((await other.list()).length,3)
console.log('PASS 동시 저장, 오래된 기기의 삭제·수정 거부')

const previous=await openAssignment(a.cfg,pin,nextPin,send)
const lib=templateStorage(a.cfg,previous,send)
assert.equal((await lib.list()).find(v=>v.id===first.id).map.end,40)
const db=firestore(a.cfg,send)
for(const key of groups){
 const store=headStorage(a.cfg,key,send)
 await store.write(previous,null,await store.pack({people:[{name:'private-marker'}]}))
}
const result=await classCloud(a.cfg,send).purgeGrade(scope,nextPin,{criteria:true})
assert.equal(result.verified,true)
const field=async key=>(await db.owner(a.cfg.uid,'classNoteWork'+key.replace('-','_')).read(previous.token)).record
assert.equal(await field(groups[0]),null)
const kept=await field(groups[1])
assert.ok(kept?.work)
const items=await lib.list()
assert.equal(items.length,3)
assert.deepEqual(await lib.original(items.find(v=>v.id===first.id)),bytes)
for(const item of items)await lib.remove(item)
assert.equal((await lib.list()).length,0)
assert.deepEqual(await field(groups[1]),kept)
assert.equal(leaked,false)
console.log('PASS 비밀번호 변경, 학년말 정리 후 학교 양식 보존, 양식 삭제 시 다음 학년도 배정본 보존')
