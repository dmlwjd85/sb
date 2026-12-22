import {openKeyring} from './keyring.js'
import {signIn} from './firebase-auth.js'
import {firestore} from './store.js'
import {assignmentPublicKey} from './assignment-public.js'
export {assignmentPublicKey}

// Nothing has to be provisioned on the computer. Reauthenticate with the new
// password following rotation so the active page can continue checking updates.
export async function openAssignment(config,pin,next,send=fetch){
 const token=await signIn(config,pin,send)
 if(!token)return null
 const store=firestore(config,send).owner(config.uid,'classNoteVault')
 const privateKey=await openKeyring({config,pin,next,publicKey:assignmentPublicKey,store,token,send})
 const current=next===undefined?token:await signIn(config,next,send)
 if(!current)throw Error('새 배정용 비밀번호로 다시 입장하세요.')
 return {privateKey,token:current}
}
