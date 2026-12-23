// A school can sign only its own directory card. Only the separate master
// account can certify a school name, namespace and signing key.
import {encode,protect,recover} from './locked.js'
import {authRequest} from './firebase-auth.js'
import {firestore} from './store.js'

const text=new TextEncoder()
const bytes=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0))
const curve={name:'ECDSA',namedCurve:'P-256'}
const algorithm={name:'ECDSA',hash:'SHA-256'}
const payload=body=>text.encode(JSON.stringify(body))
export const hex=buf=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('')
export const randomId=(size=16)=>hex(crypto.getRandomValues(new Uint8Array(size)))
export const hashId=async input=>hex(await crypto.subtle.digest('SHA-256',text.encode(input))).slice(0,32)
export const pack=(obj,secret)=>protect(payload(obj),secret)
export const unpack=async (box,secret)=>JSON.parse(new TextDecoder().decode(await recover(box,secret)))
export const login=(base,email,password,create,send)=>authRequest(base.apiKey,create?'signUp':'signInWithPassword',{email,password,returnSecureToken:true},send)

export async function makeSigner(){
 const pair=await crypto.subtle.generateKey(curve,true,['sign','verify'])
 return {verify:encode(await crypto.subtle.exportKey('spki',pair.publicKey)),signer:encode(await crypto.subtle.exportKey('pkcs8',pair.privateKey))}
}
export async function sign(signer,body){
 const key=await crypto.subtle.importKey('pkcs8',bytes(signer),curve,false,['sign'])
 return encode(await crypto.subtle.sign(algorithm,key,payload(body)))
}
export async function valid(verify,body,sig){
 try{
  const key=await crypto.subtle.importKey('spki',bytes(verify),curve,false,['verify'])
  return await crypto.subtle.verify(algorithm,key,bytes(sig),payload(body))
 }catch{return false}
}
export const normalizeCode=value=>value.replace(/[-\s]/g,'').toUpperCase()
export function newCode(){
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
 return Array.from(crypto.getRandomValues(new Uint8Array(24)),v=>alphabet[v%32]).join('').match(/.{4}/g).join('-')
}
export const masterPassword=async (email,value)=>'Sb1!'+await hashId('master/1/'+email+'/'+value)
export async function masterLogin(base,issuer,input,next,send=fetch){
 const {email,uid,verify}=issuer
 const secret=next===undefined?input:normalizeCode(input)
 if(next!==undefined&&(next.length<10||next.length>64||next!==next.trim()||next===secret))throw Error('새 비밀번호는 앞뒤 공백 없이 10~64자로 정하세요.')
 const user=await login(base,email,await masterPassword(email,secret),false,send)
 if(!user||user.localId!==uid)throw Error(next===undefined?'마스터 비밀번호를 확인하세요. 처음이라면 최초 인증을 선택하세요.':'인증 코드가 맞지 않거나 이미 사용했습니다.')
 const store=firestore(base,send).owner(uid,'classNoteMaster')
 const {record,revision}=await store.read(user.idToken)||{}
 let current,signer
 for(const item of [record?.active,record?.pending]){
  if(!item)continue
  try{signer=(await unpack(item.box,secret)).signer;current=item;break}catch{}
 }
 if(!current||!await valid(verify,['check',uid],await sign(signer,['check',uid])))throw Error('마스터 계정 정보를 확인할 수 없습니다.')
 if(current.initial!==(next!==undefined))throw Error(current.initial?'최초 인증에서 마스터 비밀번호를 설정하세요.':'이미 최초 인증을 마쳤습니다. 마스터 비밀번호로 입장하세요.')
 if(current.initial){
  if(record.pending&&Date.now()-record.started<60000)throw Error('인증이 진행 중입니다. 1분 뒤 다시 시도하세요.')
  const pending={initial:false,box:await pack({signer},next)}
  const saved=await store.write(user.idToken,{active:current,pending,started:Date.now()},revision)
  const updated=await authRequest(base.apiKey,'update',{idToken:user.idToken,password:await masterPassword(email,next),returnSecureToken:true},send)
  if(updated?.localId!==uid)throw Error('다시 로그인해 주세요.')
  await store.write(updated.idToken,{active:pending},saved).catch(()=>{})
  return masterLogin(base,issuer,next,undefined,send)
 }
 if(record.pending)await store.write(user.idToken,{active:current},revision).catch(()=>{})
 return {signer,token:user.idToken,uid}
}
