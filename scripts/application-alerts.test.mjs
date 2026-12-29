import assert from 'node:assert/strict'
import test from 'node:test'
import {setImmediate} from 'node:timers/promises'
import {requestWatch} from '../public/class/application-alerts.js'
import {mailQueue} from './application-mail.mjs'

test('처음 신청 목록은 조용히 표시하고 새 신청만 한 번 알림',async t=>{
 let rows=[{id:'a'}],snapshot,unsubscribed=false
 const alerts=[],views=[],states=[]
 const watch=requestWatch({
  read:async()=>rows,
  subscribe:change=>{snapshot=change;return ()=>{unsubscribed=true}},
  status:s=>states.push(s),render:r=>views.push(r.map(x=>x.id)),
  notify:(items,total)=>alerts.push([items.map(x=>x.id),total])
 })
 t.after(watch.stop)
 await watch.refresh(true)
 watch.start()
 await setImmediate()
 snapshot('initial');await setImmediate()
 assert.deepEqual(alerts,[])
 assert.equal(states.at(-1),'live')
 rows=[{id:'b'},{id:'c'}]
 snapshot('next');await setImmediate()
 assert.deepEqual(alerts,[[['b','c'],2]])
 snapshot('next');await watch.refresh(true)
 rows=[{id:'c'}]
 snapshot('approved');await setImmediate()
 assert.deepEqual(views.at(-1),['c'])
 snapshot(undefined)
 assert.equal(states.at(-1),'poll')
 rows=[{id:'a'},{id:'b'},{id:'c'}]
 snapshot('reconnect');await setImmediate()
 assert.equal(alerts.length,1)
 watch.stop()
 assert.ok(unsubscribed)
 rows.push({id:'z'})
 snapshot('after logout');await setImmediate()
 assert.equal(alerts.length,1)
})
test('순서가 뒤바뀐 응답과 오류 뒤에도 새 신청이 유지됨',async()=>{
 const wait=Promise.withResolvers(),updates=[],statuses=[]
 const results=[[],wait.promise,[{id:'new'}],null,[{id:'new'}]]
 const watch=requestWatch({
  read:async()=>{const v=results.shift();if(!v)throw Error();return v},
  render:r=>updates.push(r.map(x=>x.id)),notify:()=>{},status:s=>statuses.push(s)
 })
 await watch.refresh()
 const slow=watch.refresh()
 await watch.refresh()
 wait.resolve([{id:'old'}])
 await slow
 await watch.refresh()
 assert.equal(statuses.at(-1),'retry')
 await watch.refresh()
 assert.deepEqual(updates,[[],['new']])
})
test('메일에는 신청번호, 학교명, 한국 시각과 집계만 포함',()=>{
 const r={name:'가상초 <a href="https://example.invalid">',id:'ab'.repeat(16),time:Date.parse('2026-12-29T22:02:00Z'),key:'never-share',pin:'never-share'}
 const m=mailQueue([r])
 assert.equal(m.total,1)
 assert.equal(m.items[0].reference,'SBAPP'+'AB'.repeat(16))
 assert.match(m.items[0].when,/12월 30일/)
 assert.doesNotMatch(JSON.stringify(m.items),/never-share|https:|[<>]/)
 assert.equal(mailQueue([]).items.length,0)
})
