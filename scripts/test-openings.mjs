// Run with Firebase Auth + Firestore emulators and owner-only users/{uid}
// rules. No production endpoint or deployed master key is used.
import assert from 'node:assert/strict'
import {makeSigner,login,masterLogin,pack} from '../public/class/authority.js'
import {passwordFor} from '../public/class/firebase-auth.js'
import issuer from '../public/class/school-issuer.js'
import {firestore} from '../public/class/store.js'
import {application} from '../public/class/school-requests.js'
import {certifyNew,sharedOpening} from '../public/class/shared-opening.js'
import {directoryCards,approved,changeListing,findSchools,openGate} from '../public/class/directory.js'
import {createCampus,openCampus,headBySearch} from '../public/class/campus.js'
import {registry} from '../public/class/registry.js'
import {bulletin} from '../public/class/bulletin.js'

const base={projectId:'demo-classnote',apiKey:'demo'}
function send(url,options){
 const u=new URL(url),auth=u.host==='identitytoolkit.googleapis.com'
 assert.ok(auth||u.host==='firestore.googleapis.com'&&u.pathname.startsWith('/v1/projects/demo-classnote/'))
 const local='http://127.0.0.1:'+(auth?'9099/identitytoolkit.googleapis.com':'8755')+u.pathname+u.search
 return fetch(local,{...options,redirect:'error'})
}
const operator=await makeSigner(),email=crypto.randomUUID()+'@school.invalid'
const pass=String(10000000+crypto.getRandomValues(new Uint32Array(1))[0]%90000000)
const admin=await login(base,email,await passwordFor(email,pass),true,send)
Object.assign(issuer,{verify:operator.verify,email,uid:admin.localId})
await firestore(base,send).owner(admin.localId,'classNoteMaster').write(admin.idToken,{active:{box:await pack({signer:operator.signer},pass)}},null)
const master=await masterLogin(base,issuer,pass,send)
const book=registry(base,master,send),shared=sharedOpening(base,master,send)
const apply=(name,pin='008125')=>application(base,name,pin,true,send)
const status=(name,pin='008125')=>application(base,name,pin,false,send)
const create=(name,params)=>createCampus(base,name,'468279',['2026-5'],{...params,entrance:'789326'},send)
const name='가상 승인초등학교'
const first=await apply(name)
assert.equal(first.state,'pending')
assert.equal((await status(name)).state,'pending')
assert.equal(first.invitation,undefined)
assert.equal((await apply(name)).id,first.id)
assert.equal((await book.requests()).length,1)
await assert.rejects(status(name,'008123'),/확인/)
await assert.rejects(create(name,{}),/승인/)
assert.equal((await directoryCards(base,send)).length,0)
const second=await apply(name,'497732')
await book.decide(second.id,false)
assert.equal((await status(name,'497732')).state,'rejected')
await book.decide(first.id,true)
assert.equal((await book.requests()).length,0)
const ok=await status(name.replace(' ',''))
assert.equal(ok.state,'approved')
await assert.rejects(create('가상 다른학교',ok),/동일/)
assert.equal((await create(name,ok)).pending,undefined)
assert.equal((await status(name)).state,'complete')
await assert.rejects(create(name,ok),/사용/)
await assert.rejects(apply(name),/등록/)
const other=await apply('가상 취소초등학교')
await book.decide(other.id,true)
const revoked=await status(other.name)
await book.revoke((await book.list()).find(r=>r.request?.id===other.id))
assert.equal((await status(other.name)).state,'rejected')
await assert.rejects(create(other.name,revoked),/사용/)
console.log('PASS approval, denial, wrong PIN, applicant-only delivery, duplicate, revocation and replay')
assert.equal(await shared.current(),null)
const {pin,permit}=await shared.start()
assert.match(pin,/^\d{12}$/)
assert.equal((await sharedOpening(base,master,send).current()).pin,pin)
await assert.rejects(shared.start(),/중지/)
await assert.rejects(create('가상초등학교',{openingNumber:pass}),/공통 개설 번호/)
await assert.rejects(create('가상초등학교',{openingNumber:pin.slice(1)+' '+((Number(pin[0])+1)%10)}),/공통 개설 번호/)
const names=['가상 공통가학교','가상 공통나학교']
const schools=[]
for(const n of names){
 const cfg=await create(n,{openingNumber:pin.match(/.{4}/g).join('-')})
 assert.equal(cfg.pending,undefined)
 schools.push(cfg)
}
assert.notEqual(schools[0].tenant,schools[1].tenant)
await assert.rejects(create(names[0],{openingNumber:pin}),/등록/)
const found=await findSchools(base,'공통',send)
assert.equal(found.length,2)
const extra=await certifyNew(base,'가상 보류학교',pin,send)
const verify=()=>approved({...base,tenant:extra.tenant},extra.grant.cert.name,extra.grant,send)
assert.equal(await verify(),true)
await changeListing(base,master,found[1],names[1],true,send)
await shared.stop(permit.id)
assert.equal(await shared.current(),null)
assert.equal(await verify(),false)
await assert.rejects(create('가상 중지학교',{openingNumber:pin}),/중지/)
const cards=await directoryCards(base,send)
assert.equal(cards.length,3)
assert.equal(cards.filter(c=>c.removed).length,1)
assert.equal((await findSchools(base,'공통',send)).length,1)
for(const cfg of schools){
 const card=cards.find(c=>c.tenant===cfg.tenant)
 assert.equal((await openCampus(base,cfg.code,send)).uid,cfg.uid)
 assert.equal(await openGate(base,card,'789326',send),cfg.code)
 assert.equal((await headBySearch(base,card,'468279',send)).school.code,cfg.code)
}
const fresh=await shared.start()
assert.notEqual(fresh.pin,pin)
await assert.rejects(shared.stop(permit.id),/바뀌/)
await assert.rejects(certifyNew(base,'가상 중지학교',pin,send),/중지/)
await shared.stop(fresh.permit.id)
console.log('PASS shared number, independent schools, stop, head + teacher access, removed school, rotation')
// Replaying an old active flag must not re-enable the pre-stop grant.
const user=await bulletin(base,'opening-marker/'+permit.id,false,send)
const marker=user.field('classNoteOpening')
await marker.write(user.token,{active:true},(await marker.read(user.token)).revision)
assert.equal(await verify(),false)
console.log('PASS stale marker rejected')
