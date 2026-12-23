// Optional integration test. Only talks to the local Auth and Firestore
// emulators. Run with a fresh demo-classnote project and owner-only rules.
import assert from 'node:assert/strict'
import {createCampus,openCampus,campusCode} from '../public/class/campus.js'
import {openAssignment} from '../public/class/assignment.js'
import {classCloud} from '../public/class/cloud.js'
import {simulatedYear} from '../public/class/practice.js'
import {classFile,collectRooms} from '../public/class/workflow.js'
import {allocate,inspect} from '../public/class/engine.js'
import {firestore} from '../public/class/store.js'
import {newCredential} from '../public/class/device.js'

const base={projectId:'demo-classnote',apiKey:'demo'}
const scope={year:'2026',grade:'5'}
const size=Number(process.argv[2]||100)
assert.ok(Number.isInteger(size)&&size>=2&&size<=100)
const counts={read:0,write:0,auth:0}
async function send(url,options){
 const u=new URL(url)
 const auth=u.host==='identitytoolkit.googleapis.com'
 assert.ok(auth||u.host==='firestore.googleapis.com'&&u.pathname.startsWith('/v1/projects/demo-classnote/'))
 const local='http://127.0.0.1:'+(auth?'9099/identitytoolkit.googleapis.com':'8755')+u.pathname+u.search
 if(!auth&&options.body)assert.doesNotMatch(options.body,/학교별확인|가상초등학교/)
 counts[auth?'auth':options.body?'write':'read']++
 return fetch(local,options)
}
const init=()=>({k:9,head:0,rules:[],people:[],active:0,plans:[],locks:[],balance:{
 sex:true,score:false,tags:true,prev:true,past:true,ignoreOut:true,names:true,sport:'even',cap:24}})
const pin='09731248'
const schools=[]
const queue=Array.from({length:size},(_,i)=>i)
async function prepare(){
 while(queue.length){
  const id=queue.shift()
  const created=await createCampus(base,'가상초등학교',pin,['2026-5'],send)
  const cfg=await openCampus(base,campusCode('#campus='+created.code),send)
  assert.deepEqual(cfg,created)
  const cloud=classCloud(cfg,send),head=await openAssignment(cfg,pin,undefined,send)
  const students=simulatedYear(init)
  for(const p of students.people)p.note='학교별확인'+id
  const sessions=[]
  for(let n=1;n<=10;n++){
   const room={...scope,prev:String(n)}
   const state={...classFile(students,'5학년 '+n+'반'),room}
   const secret=newCredential()
   const auth=await cloud.register(room,secret,cfg.code)
   await cloud.submit(auth,state,{id:crypto.randomUUID(),state})
   sessions.push({auth,secret})
  }
  schools.push({id,cfg,head,cloud,sessions,cache:new Map()})
  if(schools.length%10===0)console.log('prepared',schools.length)
 }
}
await Promise.all(Array.from({length:Math.min(size,10)},prepare))
for(const key of ['code','uid','publicKey','tenant'])assert.equal(new Set(schools.map(s=>s.cfg[key])).size,size)
assert.equal(new Set(schools.flatMap(s=>s.sessions.map(x=>x.auth.box.uid))).size,size*10)
const verify=async ({id,cloud,head,cache})=>{
 const {items,failures,message}=await cloud.readGrade(scope,head,cache)
 assert.deepEqual(failures,[])
 assert.equal(message,'')
 assert.equal(items.length,10)
 assert.ok(items.every(item=>item.draft))
 const roster=collectRooms(init(),items.map(i=>i.state)).state
 assert.equal(roster.people.length,220)
 assert.ok(roster.people.every(p=>p.note==='학교별확인'+id))
 return roster
}
const rosters=await Promise.all(schools.map(verify))
console.log('collected',rosters.length,counts)
for(const roster of rosters){
 const {summary,issues}=inspect(roster,allocate(roster))
 assert.deepEqual(issues,[])
 assert.equal(summary.length,9)
 assert.ok(summary.every(g=>g.n===24))
 assert.equal(summary.filter(g=>g.out===1).length,4)
}
const [a,b]=schools,room={...scope,prev:'1'}
await assert.rejects(a.cloud.registered(room,b.cfg.code),/공통 주소/)
await assert.rejects(b.cloud.teacher(room,a.sessions[0].secret,undefined,b.cfg.code))
await assert.rejects(firestore(base,send).owner(b.cfg.uid,'classNoteVault').read(a.head.token),/권한/)
await assert.rejects(firestore(base,send).owner(b.sessions[0].auth.box.uid,'classNoteSubmission').read(a.sessions[0].auth.box.token),/권한/)
await assert.rejects(a.cloud.readGrade(scope,b.head,new Map()))
await assert.rejects(a.cloud.readGrade({...scope,grade:'4'},a.head,new Map()),/개설/)
await assert.rejects(a.cloud.register({...room,grade:'4'},newCredential(),a.cfg.code),/개설/)
await a.cloud.configureSchool(a.head,'가상한빛초등학교',['2026-4'])
const opened=await openCampus(base,a.cfg.code,send)
assert.equal(opened.profile.name,'가상한빛초등학교')
assert.deepEqual(opened.profile.groups,['2026-5','2026-4'])
assert.deepEqual((await openCampus(base,b.cfg.code,send)).profile.groups,['2026-5'])
assert.equal((await a.cloud.readGrade({...scope,grade:'4'},a.head,new Map())).items.length,0)
const next='09382745'
a.head=await openAssignment(a.cfg,pin,next,send)
assert.equal(await openAssignment(a.cfg,pin,undefined,send),null)
assert.ok(await openAssignment(b.cfg,pin,undefined,send))
await verify(a)
await verify(b)
console.log('PASS',size,'schools',10*size,'classes',220*size,'students',counts)
