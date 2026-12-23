// Local Firebase emulators only. Run with demo-classnote, Auth :9099 and
// Firestore :8755 (owners can read/update only their own users/{uid}).
import assert from 'node:assert/strict'
import {classCloud} from '../public/class/cloud.js'
import {openAssignment} from '../public/class/assignment.js'
import {createCampus,openCampus} from '../public/class/campus.js'
import {login,makeSigner} from '../public/class/authority.js'
import {passwordFor} from '../public/class/firebase-auth.js'
import issuer from '../public/class/school-issuer.js'
import {issue} from '../public/class/directory.js'
import {generateKeys,protect,seal,unseal} from '../public/class/locked.js'
import {firestore} from '../public/class/store.js'
import {headStorage} from '../public/class/head-sync.js'
import {simulatedYear} from '../public/class/practice.js'
import {collectRooms,classFile} from '../public/class/workflow.js'
import {allocate} from '../public/class/engine.js'
import {newCredential} from '../public/class/device.js'

const base={projectId:'demo-classnote',apiKey:'demo'}
const scope={year:'2026',grade:'5'}
const pin='987641',entrance='954196'
let clears=0
function send(url,options){
 const u=new URL(url),auth=u.host==='identitytoolkit.googleapis.com'
 assert.ok(auth||u.host==='firestore.googleapis.com'&&u.pathname.startsWith('/v1/projects/demo-classnote/'))
 if(!auth&&options.body){
  const writes=JSON.parse(options.body).writes
  for(const w of writes){
   assert.ok(w.update.name.startsWith('projects/demo-classnote/databases/(default)/documents/users/'))
   if(Object.keys(w.update.fields).length)continue
   assert.equal(w.updateMask.fieldPaths.length,1)
   assert.match(w.updateMask.fieldPaths[0],/^classNote/)
   assert.ok(w.currentDocument.updateTime)
   clears++
  }
 }
 const target='http://127.0.0.1:'+(auth?'9099/identitytoolkit.googleapis.com':'8755')+u.pathname+u.search
 return fetch(target,{...options,redirect:'error'})
}
const operator=await makeSigner()
issuer.verify=operator.verify
const invitation=await issue(base,operator,'가상정리초등학교','',send)
const cfg=await createCampus(base,'가상정리초등학교',pin,['2026-5','2026-4','2025-5'],{invitation,entrance},send)
const head=await openAssignment(cfg,pin,undefined,send)
const cloud=classCloud(cfg,send)
const db=firestore(base,send)
const field=name=>db.owner(cfg.uid,name)
const contents=async(store,user=head)=>(await store.read(user.token))?.record
async function write(store,value,user=head){
 const prior=await store.read(user.token)
 await store.write(user.token,value,prior?.revision)
}
const init=()=>({k:3,head:0,rules:[],people:[],active:0,plans:[],locks:[],seats:{},balance:{
 sex:true,score:false,tags:true,prev:true,past:true,ignoreOut:true,names:true,sport:'even',cap:24}})
const demo=simulatedYear(init)
async function submit(target,prev,draft=false){
 const room={...target,prev},secret=newCredential()
 await cloud.admit(room,cfg.code,entrance)
 const auth=await cloud.register(room,secret,cfg.code)
 const state={...classFile(demo,'5학년 '+prev+'반'),room}
 for(const p of state.people)p.grade=room.grade
 await cloud.submit(auth,state,draft?{id:crypto.randomUUID(),state}:null)
 return {room,secret,auth,state}
}
const sessions=[]
for(const prev of ['1','2','3'])sessions.push(await submit(scope,prev,prev==='2'))
const [first,second]=sessions
const user=first.auth.registrar
const reg=name=>db.owner(user.uid,name)
const otherGrade=await submit({...scope,grade:'4'},'1')
const otherYear=await submit({...scope,year:'2025'},'1')
const count=async(target=scope)=>(await cloud.readGrade(target,head,new Map())).items.length
const grade=await cloud.readGrade(scope,head,new Map())
assert.deepEqual(grade.failures,[])
assert.equal(grade.items.length,3)
const work=collectRooms(init(),grade.items.map(i=>i.state)).state
work.plans=[allocate(work)]
const store=headStorage(cfg,'2026-5',send)
await store.write(head,null,await store.pack(work))
assert.equal((await store.unpack((await store.read(head)).record.work,head)).state.plans.length,1)
await cloud.setCriteria(scope,head,{advanced:true})
await write(reg('classNoteProgress2026_5'),{count:3},user)
await write(reg('classNoteLogin2026_5_12'),{alias:'fake'},user)
await write(field('classNoteWork2025_5'),{otherYear:true})
await write(field('classNoteWork2026_4'),{otherGrade:true})
console.log('PASS: three fictional classes, drafts, submissions, collection, assignment and saved plan')

// Masked clears, real revision conflicts, and a read-authorized client whose
// write credential is deliberately changed to a different emulated owner.
const box=first.auth.box
const other=db.owner(box.uid,'otherApp')
await write(other,{intact:true},box)
await assert.rejects(other.clear(box.token),/삭제할 항목/)
const email=crypto.randomUUID()+'@school.invalid'
const missingAccount=await login(base,email,await passwordFor(email,pin),true,send)
assert.equal(await db.owner(missingAccount.localId,'classNoteSubmission').clear(missingAccount.idToken),false)
assert.equal(await field('classNoteMissing').clear(head.token),false)
let status,attempts=0
const denied=firestore(base,async(url,options)=>{
 if(!options.body)return send(url,options)
 attempts++
 const res=await send(url,{...options,headers:{...options.headers,Authorization:'Bearer '+second.auth.box.token}})
 status=res.status
 return res
}).owner(box.uid,'classNoteSubmission')
const original=await contents(box.store,box)
await assert.rejects(denied.clear(box.token),/권한/)
assert.equal(status,403)
assert.equal(attempts,1)
assert.deepEqual(await contents(box.store,box),original)
const race=times=>firestore(base,async(url,options)=>{
 if(options.body&&times-->0)await write(field('otherApp'),{tick:++attempts})
 return send(url,options)
}).owner(cfg.uid,'classNoteProbe')
await write(field('classNoteProbe'),{test:true})
await assert.rejects(race(2).clear(head.token),e=>e.conflict===true)
assert.equal(await race(1).clear(head.token),true)
assert.equal(await contents(field('classNoteProbe')),null)
assert.deepEqual(await contents(field('otherApp')),{tick:4})
console.log('PASS: missing document/field, 403 no overwrite, one conflict retried, two conflicts stopped')

const directory=field('classNoteGrade2026_5')
const saved=await contents(directory)
const data=await unseal(saved,head)
const start=clears
await assert.rejects(cloud.purgeGrade(scope,'000000'),/배정용 비밀번호가 맞지 않습니다/)
await assert.rejects(cloud.purgeGrade({year:'2026',grade:'2'},pin),/개설/)
data.rooms[0].reset={alias:'fake'}
await write(directory,await seal(data,cfg.publicKey))
await assert.rejects(cloud.purgeGrade(scope,pin),/초기화가 진행 중/)
delete data.rooms[0].reset
assert.equal(clears,start)
assert.equal(await count(otherGrade.room),1)
assert.equal(await count(otherYear.room),1)
console.log('PASS: incorrect password, unopened grade and pending reset blocked before any deletion')

data.rooms.find(r=>r.prev==='2').seed=newCredential()
await write(directory,await seal(data,cfg.publicKey))
const broken=await cloud.purgeGrade(scope,pin)
assert.equal(broken.verified,false)
assert.deepEqual(broken.rooms.map(r=>r.status),['deleted','failed','deleted'])
assert.ok(broken.rooms[1].message)
assert.ok(await contents(directory))
assert.ok(await contents(reg('classNoteRoutes2026_5'),user))
assert.ok(await contents(second.auth.box.store,second.auth.box))
await write(directory,saved)
const done=await cloud.purgeGrade(scope,pin)
assert.ok(done.verified)
assert.deepEqual(done.rooms.map(r=>r.status),['none','deleted','none'])
assert.equal(done.registrar.login.length,12)
assert.equal(done.registrar.login[11].status,'deleted')
for(const r of [done.work,done.registrar.routes,done.registrar.progress,done.directory])assert.equal(r.status,'deleted')
for(const {auth} of sessions){
 assert.equal(await contents(auth.box.store,auth.box),null)
 assert.ok(await contents(auth.identity.store,auth.identity))
}
assert.deepEqual(await contents(other,box),{intact:true})
assert.equal(await contents(directory),null)
assert.equal((await store.read(head)).record,null)
assert.equal(await count(),0)
assert.equal((await cloud.headCriteria(scope,head)).advanced,true)
assert.equal((await cloud.teacherCriteria(scope,user,cfg.code)).advanced,true)
assert.equal((await openCampus(base,cfg.code,send)).uid,cfg.uid)
assert.deepEqual(await contents(field('classNoteWork2025_5')),{otherYear:true})
assert.deepEqual(await contents(field('classNoteWork2026_4')),{otherGrade:true})
for(const s of [otherYear,otherGrade]){
 assert.equal(await count(s.room),1)
 assert.equal((await cloud.teacher(s.room,s.secret,undefined,cfg.code)).state.people.length,s.state.people.length)
}
await assert.rejects(cloud.teacher(first.room,first.secret,undefined,cfg.code),e=>e.cleared&&e.message==='저장한 학급 명단이 없습니다.')
await assert.rejects(cloud.readTeacher(first.auth),e=>e.cleared)
await assert.rejects(cloud.submit(first.auth,first.state),e=>e.conflict===true)
console.log('PASS: failure isolation, retry, read-back, separate years/grades, unrelated app and teacher credentials retained')

// A registration never collected by the head is reachable only by its route.
const extra=await submit(scope,'4')
const retry=await cloud.purgeGrade(scope,pin,{criteria:true})
assert.ok(retry.verified)
assert.deepEqual(retry.rooms.map(r=>r.prev),['4'])
assert.equal(await contents(extra.auth.box.store,extra.auth.box),null)
assert.deepEqual(retry.criteria.map(r=>r.status),['deleted','deleted'])
assert.equal((await cloud.headCriteria(scope,head)).advanced,false)
assert.equal((await cloud.teacherCriteria(scope,user,cfg.code)).advanced,false)
const empty=await cloud.purgeGrade(scope,pin)
assert.ok(empty.verified)
assert.deepEqual(empty.rooms,[])
console.log('PASS: uncollected class, optional criteria on both accounts, idempotent rerun')

// Legacy head with no school registration, routing table, or teacher accounts.
const {publicKey,secret}=await generateKeys()
const legacy={...base,email,uid:missingAccount.localId,publicKey}
const legacyHead={token:missingAccount.idToken}
await write(db.owner(legacy.uid,'classNoteVault'),{publicKey,active:await protect(secret,pin)},legacyHead)
const legacyStore=headStorage(legacy,'2026-5',send)
await legacyStore.write(legacyHead,null,await legacyStore.pack(work))
const legacyResult=await classCloud(legacy,send).purgeGrade(scope,pin)
assert.ok(legacyResult.verified)
assert.equal(legacyResult.registrar.routes.status,'skipped')
assert.equal(legacyResult.work.status,'deleted')
assert.equal((await legacyStore.read(legacyHead)).record,null)
console.log('PASS: standalone legacy head without a registrar')
