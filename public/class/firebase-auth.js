// Only the Authentication REST API sees this request. Roster data never enters it.
// Firebase issues fresh credentials on each sign-in. Never persist tokens.
export async function passwordFor(email,pin){
 if(!/^\d{4,12}$/.test(pin))throw Error('비밀번호는 숫자 4~12자리로 입력하세요.')
 const utf8=new TextEncoder()
 const key=await crypto.subtle.importKey('raw',utf8.encode(pin),'PBKDF2',false,['deriveBits'])
 const bytes=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:utf8.encode('sb-class/1/'+email),iterations:600000},key,256)
 return 'Sb1!'+Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
}

export async function authRequest(apiKey,method,body,send=fetch){
 const url='https://identitytoolkit.googleapis.com/v1/accounts:'+method+'?key='+encodeURIComponent(apiKey)
 let response,data
 try{
  response=await send(url,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
   signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  data=await response.json()
 }catch{
  throw Error(method==='update'?'변경 결과를 확인할 수 없습니다. 인터넷 연결을 확인한 뒤 새 비밀번호로 다시 입장해 주세요.':'인터넷 연결을 확인해 주세요. 비밀번호는 온라인에서 확인합니다.')
 }
 if(!response.ok){
  const reason=data?.error?.message||''
  if(method==='signUp'&&reason.startsWith('EMAIL_EXISTS'))return null
  if(method==='signInWithPassword'&&/^(INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND)\b/.test(reason))return null
  if(response.status===429||reason.startsWith('TOO_MANY_ATTEMPTS'))throw Error('시도가 너무 많습니다. 잠시 후 다시 입력하세요.')
  if(/^TOKEN_EXPIRED|^INVALID_ID_TOKEN|^CREDENTIAL_TOO_OLD/.test(reason))throw Error('비밀번호가 변경되었거나 인증이 만료되었습니다. 다시 입장하세요.')
  throw Error('Firebase 인증 설정 또는 계정 상태를 확인해 주세요.')
 }
 return data
}

export async function signIn(config,current,send){
 const {email,apiKey,uid}=config
 if(!email||!apiKey||!uid)throw Error('Firebase 연결 설정이 필요합니다.')
 const session=await authRequest(apiKey,'signInWithPassword',{email,password:await passwordFor(email,current),returnSecureToken:true},send)
 if(!session)return null
 if(session.localId!==uid||!session.idToken)throw Error('등록한 배정용 계정과 일치하지 않습니다.')
 return session.idToken
}

export async function changePassword({email,apiKey,uid},idToken,next,send){
 const result=await authRequest(apiKey,'update',{idToken,password:await passwordFor(email,next),returnSecureToken:true},send)
 if(result?.localId!==uid)throw Error('비밀번호 변경 결과를 확인할 수 없습니다.')
 return result.idToken
}
export async function sharedPin(config,current,next,send){
 const token=await signIn(config,current,send)
 if(!token)return false
 if(next!==undefined)await changePassword(config,token,next,send)
 return true
}
