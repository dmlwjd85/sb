// Each snapshot gets a fresh AES key. The class password and the assignment
// key each unlock that one snapshot. Neither password is included in the file.
const text=new TextEncoder(),decoder=new TextDecoder()
const random=n=>crypto.getRandomValues(new Uint8Array(n))
const rsa={name:'RSA-OAEP',hash:'SHA-256'}
const aes={name:'AES-GCM',length:256}
export function encode(data){
 const bytes=new Uint8Array(data)
 let str=''
 for(let k=0;k<bytes.length;k+=16384)str+=String.fromCharCode(...bytes.subarray(k,k+16384))
 return btoa(str)
}
function bytes(str){
 if(typeof str!=='string')throw Error('암호화된 자료를 확인하세요.')
 return Uint8Array.from(atob(str),c=>c.charCodeAt(0))
}
async function encrypt(key,plain,label){
 const iv=random(12)
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:text.encode(label)},key,plain)
 return {iv:encode(iv),data:encode(data)}
}
async function decrypt(key,box,label){
 return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(box.iv),additionalData:text.encode(label)},key,bytes(box.data))
}
async function derive(password,salt,scope){
 if(typeof password!=='string'||password.length<4||password.length>64||!password.trim())throw Error('비밀번호는 4~64자로 입력하세요.')
 const raw=await crypto.subtle.importKey('raw',text.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:text.encode('classnote/v2/'+scope+'/'+salt),iterations:600000,hash:'SHA-256'},raw,aes,false,['encrypt','decrypt'])
}
export async function classAccess(password,salt=encode(random(16))){
 return {salt,key:await derive(password,salt,'teacher')}
}
export async function generateKeys(){
 const pair=await crypto.subtle.generateKey({...rsa,modulusLength:3072,publicExponent:new Uint8Array([1,0,1])},true,['encrypt','decrypt'])
 return {publicKey:encode(await crypto.subtle.exportKey('spki',pair.publicKey)),secret:await crypto.subtle.exportKey('pkcs8',pair.privateKey)}
}
export const importPrivate=raw=>crypto.subtle.importKey('pkcs8',raw,rsa,false,['decrypt'])
export async function protect(secret,password){
 const salt=encode(random(16))
 return {salt,...await encrypt(await derive(password,salt,'assignment'),secret,'classnote-vault')}
}
export async function recover(box,password){
 return decrypt(await derive(password,box.salt,'assignment'),box,'classnote-vault')
}
export async function seal(state,publicKey,access=null){
 const kind=access?'room':'work'
 const label='class-lock-2/'+kind
 const raw=random(32)
 const dataKey=await crypto.subtle.importKey('raw',raw,aes,false,['encrypt'])
 const pub=await crypto.subtle.importKey('spki',bytes(publicKey),rsa,false,['encrypt'])
 const head=encode(await crypto.subtle.encrypt({name:rsa.name,label:text.encode(label)},pub,raw))
 const teacher=access?{salt:access.salt,...await encrypt(access.key,raw,label+'/class')}:null
 const payload=await encrypt(dataKey,text.encode(JSON.stringify(state)),label)
 return {version:'class-lock-2',kind,head,teacher,payload}
}
export async function unseal(file,{privateKey,access}){
 if(file?.version!=='class-lock-2'||!['work','room'].includes(file.kind))throw Error('잠긴 파일 형식을 확인하세요.')
 const label='class-lock-2/'+file.kind
 if(!privateKey&&(!access||!file.teacher||file.kind!=='room'))throw Error('담임은 학급 파일만 열 수 있습니다.')
 try{
  const raw=privateKey?await crypto.subtle.decrypt({name:rsa.name,label:text.encode(label)},privateKey,bytes(file.head)):
   await decrypt(access.key,file.teacher,label+'/class')
  const key=await crypto.subtle.importKey('raw',raw,aes,false,['decrypt'])
  return JSON.parse(decoder.decode(await decrypt(key,file.payload,label)))
 }catch{
  throw Error(privateKey?'배정용 비밀번호로 열 수 없습니다. 자료를 확인하세요.':'학급 비밀번호가 맞지 않거나 파일이 손상되었습니다.')
 }
}

export async function verifyAccess(access,probe){
 const sample=await encrypt(access.key,random(32),'verify-class')
 try{await decrypt(probe.key,sample,'verify-class');return true}catch{return false}
}

// Change the teacher's access to an existing classroom snapshot. The roster
// ciphertext, the head's access and the original submission remain intact.
export async function rotateTeacherAccess(file,privateKey,access){
 if(file?.version!=='class-lock-2'||file.kind!=='room'||!privateKey)throw Error('학급 제출본을 확인하세요.')
 const label='class-lock-2/room'
 const raw=await crypto.subtle.decrypt({name:rsa.name,label:text.encode(label)},privateKey,bytes(file.head))
 try{
  return {...file,teacher:{salt:access.salt,...await encrypt(access.key,raw,label+'/class')}}
 }finally{new Uint8Array(raw).fill(0)}
}
