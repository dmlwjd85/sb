import issuer from './school-issuer.js'
import {hashId,login} from './authority.js'
import {firestore} from './store.js'

// SiSort permits owner documents only. Public lookup partitions have no
// private privileges. Treat their entire contents as attacker-controlled:
// accept only issuer-certified, school-signed cards and sealed room links.
// Losing an index never changes a school's private account or roster.
const partitions=new Map()
export async function bulletin(base,id,create,send){
 const slot=await hashId('class-note-public-v1/'+issuer.verify+'/'+id)
 const key=base.projectId+'/'+slot
 const cached=partitions.get(key)
 if(cached?.until>Date.now())return cached
 const email='sb-info-'+slot+'@school.invalid'
 const password='Sb1!'+await hashId('public-index/'+slot)
 const user=await login(base,email,password,false,send)||
  (create&&(await login(base,email,password,true,send)||await login(base,email,password,false,send)))
 if(!user){
  if(!create)return null
  throw Error('학교 검색 연결을 확인해 주세요.')
 }
 const db=firestore(base,send)
 const result={
  field:name=>db.owner(user.localId,name),token:user.idToken,until:Date.now()+3000000,
  target:field=>({field,uid:user.localId,credentials:async()=>({email,password})})
 }
 partitions.set(key,result)
 return result
}
export async function updateIndex(user,field,merge){
 const store=user.field(field)
 for(let i=0;i<6;i++){
  const saved=await store.read(user.token)
  try{return await store.write(user.token,merge(saved?.record),saved?.revision)}
  catch(e){if(!e.conflict||i===5)throw e}
 }
}
