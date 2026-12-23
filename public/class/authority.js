// A school can sign only its own directory card. Only the separate master
// account can certify a school name, namespace and signing key.
import {encode,protect,recover} from './locked.js'
import {authRequest,passwordFor} from './firebase-auth.js'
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
export async function masterLogin(base,issuer,pin,send=fetch){
 if(!/^\d{8}$/.test(pin))throw Error('마스터 인증 번호 8자리를 입력하세요.')
 const {email,uid,verify}=issuer
 const user=await login(base,email,await passwordFor(email,pin),false,send)
 if(!user||user.localId!==uid)throw Error('마스터 인증 번호를 확인하세요.')
 const store=firestore(base,send).owner(uid,'classNoteMaster')
 const {record}=await store.read(user.idToken)||{}
 if(!record?.active?.box||record.active.initial)throw Error('마스터 인증 설정을 확인하세요.')
 const {signer}=await unpack(record.active.box,pin)
 if(!signer||!await valid(verify,['check',uid],await sign(signer,['check',uid])))throw Error('마스터 계정 정보를 확인할 수 없습니다.')
 return {signer,token:user.idToken,uid}
}
