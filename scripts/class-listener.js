// Built into the class module directory. The application's regular REST writes
// still use updateTime preconditions. These memory-only listeners tell it which
// encrypted mailboxes have actually changed, including reconnects.
import {initializeApp,deleteApp} from '@firebase/app'
import {initializeAuth,inMemoryPersistence,signInWithEmailAndPassword} from '@firebase/auth'
import {initializeFirestore,doc,onSnapshot} from '@firebase/firestore'

export function watchDocument({apiKey,projectId},{uid,credentials,field},onData,onError){
 const app=initializeApp({apiKey,projectId},'classnote-'+crypto.randomUUID())
 let closed=false,unsubscribe
 async function start(){
  const auth=initializeAuth(app,{persistence:inMemoryPersistence})
  const db=initializeFirestore(app,{})
  const {email,password}=await credentials()
  if(closed)return
  const {user}=await signInWithEmailAndPassword(auth,email,password)
  if(closed)return
  if(user.uid!==uid)throw Error('학급 연결 정보를 확인하세요.')
  unsubscribe=onSnapshot(doc(db,'users',uid),{includeMetadataChanges:true},snapshot=>{
   if(!closed)onData(snapshot.metadata.fromCache?undefined:snapshot.get(field)||'')
  },onError)
 }
 start().catch(onError)
 return ()=>{
  closed=true
  unsubscribe?.()
  deleteApp(app).catch(()=>{})
 }
}
