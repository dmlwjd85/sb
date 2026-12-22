// The protected keyring lives on the department computer. A new device needs
// the most recent encrypted backup once. It contains no names or roster data.
import {openKeyring} from './keyring.js'
import {signIn} from './firebase-auth.js'
import {assignmentPublicKey} from './assignment-public.js'
export {assignmentPublicKey}
const slot='classnote.assignment.v1'
export function savedRing(){
 try{
  const record=JSON.parse(localStorage.getItem(slot))
  return record?.publicKey===assignmentPublicKey?record:null
 }catch{return null}
}
export function backup(record=savedRing()){
 if(!record)throw Error('배정 열쇠를 먼저 등록하세요.')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}))
 link.download='반배정노트_배정열쇠_'+new Date().toISOString().slice(0,10)+'.json'
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function persist(record,revision){
 try{
  if(revision!==localStorage.getItem(slot))throw Error()
  const text=JSON.stringify(record)
  localStorage.setItem(slot,text)
  return text
 }catch{throw Error('브라우저 저장 공간 또는 다른 탭의 변경을 확인한 후 다시 입장하세요.')}
}
export async function openAssignment(config,pin,next){
 const token=await signIn(config,pin)
 if(!token)return null
 const file=document.querySelector('#keyfile')?.files[0]
 let record=savedRing()
 const initial=localStorage.getItem(slot)
 if(file){
  if(file.size>40000)throw Error('배정 열쇠 파일을 선택하세요.')
  try{record=JSON.parse(await file.text())}catch{throw Error('올바른 배정 열쇠 파일이 아닙니다.')}
  if(record?.publicKey!==assignmentPublicKey||!record.active)throw Error('이 반배정 노트의 배정 열쇠를 선택하세요.')
 }
 if(!record)throw Error('이 기기에서 처음 입장할 때는 배정 열쇠 파일을 선택하세요.')
 const store={
  async read(){return {record,revision:initial}},
  async write(token,data,revision){return persist(data,revision)}
 }
 // Use the Firebase credential only once, even when importing a backup.
 const privateKey=await openKeyring({config,pin,next,publicKey:assignmentPublicKey,store,token})
 if(file&&!next&&localStorage.getItem(slot)===initial)persist(record,initial)
 if(next!==undefined)backup()
 return privateKey
}
