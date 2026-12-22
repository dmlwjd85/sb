import {protect,recover,importPrivate,seal,unseal} from './locked.js'
import {signIn,changePassword} from './firebase-auth.js'

// Storage must compare revisions before writing. Keep the previous wrapping
// until the auth service confirms the new password, so a dropped connection
// on either side of the change can still be recovered with the valid login.
export async function openKeyring({config,pin,next,publicKey,store,send,token:provided}){
 const token=provided||await signIn(config,pin,send)
 if(!token)return null
 const {record,revision}=await store.read(token)
 if(record?.publicKey!==publicKey||!record.active)throw Error('배정용 열쇠 설정이 다릅니다. 새로고침한 후 다시 입장하세요.')
 let secret,active
 for(const item of [record.active,record.pending]){
  if(!item)continue
  try{
   secret=await recover(item,pin)
   active=item
   break
  }catch{/* Only one of the two password wrappings is current. */}
 }
 if(!secret)throw Error('현재 번호에 맞는 최신 배정 열쇠를 선택하세요. 비밀번호를 바꾼 기기의 배정 조건에서 다시 백업할 수 있습니다.')
 const privateKey=await importPrivate(secret)
 // Validate a replacement key against the key used by the teachers before
 // caching it or changing the sign-in password.
 await unseal(await seal({check:true},publicKey),{privateKey})
 if(next===undefined){
  if(record.pending&&(active===record.pending||Date.now()-record.started>60000))await store.write(token,{publicKey,active},revision).catch(()=>{})
  return privateKey
 }
 if(record.pending&&Date.now()-record.started<60000)throw Error('다른 기기에서 비밀번호를 변경 중입니다. 잠시 후 다시 시도하세요.')
 const pending=await protect(secret,next)
 const order=await store.write(token,{publicKey,active,pending,started:Date.now()},revision)
 const fresh=await changePassword(config,token,next,send)
 if(fresh)await store.write(fresh,{publicKey,active:pending},order).catch(()=>{})
 return privateKey
}
