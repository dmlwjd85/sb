// One account-owned document per role. Mask every read/write so fields used by
// other applications in this Firebase project are never requested or replaced.
export function firestore(config,send=fetch){
 const base='https://firestore.googleapis.com/v1/projects/'+config.projectId+'/databases/(default)/documents/'
 async function request(token,path,options={}){
  if(!token)throw Error('다시 입장해 주세요.')
  let res,body
  try{
   res=await send(path===':commit'?base.slice(0,-1)+path:base+path,{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(18000),
    method:options.data?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:options.data?JSON.stringify(options.data):undefined})
   body=await res.json()
  }catch{throw Error('저장소에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도하세요.')}
  if(res.ok)return body
  if(!options.data&&res.status===404)return null
  if([409,412].includes(res.status)||['FAILED_PRECONDITION','ALREADY_EXISTS','ABORTED'].includes(body.error?.status)){
   const error=Error('다른 기기에서 먼저 저장했습니다. 현재 작업을 백업한 뒤 최신 명단을 다시 불러오세요.')
   error.conflict=true
   throw error
  }
  if(res.status===401)throw Object.assign(Error('인증 시간이 지났습니다. 비밀번호를 다시 확인하세요.'),{authError:true})
  if(res.status===403)throw Error('저장소 권한을 확인할 수 없습니다. 다시 입장해 주세요.')
  throw Error('저장소가 응답하지 않습니다. 잠시 후 다시 시도하세요.')
 }
 const readRecord=(doc,field)=>{
  const value=doc?.fields?.[field]
  if(!value)return doc?{record:null,revision:doc.updateTime}:null
  // A malformed field is not evidence that the data was removed.
  if(!value.stringValue)throw Error('저장한 자료를 확인할 수 없습니다.')
  const record=JSON.parse(value.stringValue)
  if(record==null)throw Error('저장한 자료를 확인할 수 없습니다.')
  return {record,revision:doc.updateTime}
 }
 function at(path,field){
  const mask='mask.fieldPaths='+field
  const name='projects/'+config.projectId+'/databases/(default)/documents/'+path
  const read=async token=>readRecord(await request(token,path+'?'+mask),field)
  return {
   // Read only Firestore metadata between updates. This mask omits the
   // encrypted roster and any fields belonging to other apps.
   async version(token){
    return (await request(token,path+'?mask.fieldPaths=classNoteWake'))?.updateTime
   },
   read,
   // Omitting just this field from a masked update removes it. Never
   // delete the document, which may be shared with another application.
   async clear(token,check){
    if(!/^classNote\w+$/.test(field))throw Error('삭제할 항목을 확인하세요.')
    for(let attempt=0;attempt<2;attempt++){
     const saved=await read(token)
     if(saved?.record==null)return false
     check?.(saved.record)
     const write={update:{name,fields:{}},updateMask:{fieldPaths:[field]},currentDocument:{updateTime:saved.revision}}
     try{
      await request(token,':commit',{data:{writes:[write]}})
      return true
     }catch(e){if(!e.conflict||attempt)throw e}
    }
   },
   async write(token,record,revision,{existing=false}={}){
    const value=JSON.stringify(record)
    if(new TextEncoder().encode(value).length>950000)throw Error('한 반의 저장 크기를 초과했습니다. 메모 길이와 명단을 확인하세요.')
    const currentDocument=existing?{exists:true}:revision?{updateTime:revision}:{exists:false}
    const update={name,fields:{[field]:{stringValue:value}}}
    const updateMask={fieldPaths:[field]}
    const doc=await request(token,':commit',{data:{writes:[{update,updateMask,currentDocument}]}})
    return doc.writeResults[0].updateTime
   }
  }
 }
 // During legacy onboarding, inspect only the fields for this app.
 async function populated(uid,token,fields){
  const mask=fields.map(f=>'mask.fieldPaths='+encodeURIComponent(f)).join('&')
  const doc=await request(token,'users/'+encodeURIComponent(uid)+'?'+mask)
  return Object.keys(doc?.fields||{}).filter(key=>fields.includes(key))
 }
 return {owner:(uid,field)=>at('users/'+encodeURIComponent(uid),field),populated}
}
