(function(g){
'use strict';
// Session credentials are closure-only, never persisted or exposed to UI.
function create(auth,request,isCurrent){
 let token=auth?.access_token,refreshToken=auth?.refresh_token||'',pending=null,closed=false;
 if(typeof token!=='string'||!token||typeof refreshToken!=='string')throw Error('invalid auth');
 const check=()=>{if(closed||!isCurrent())throw {code:'P155_SCOPE'}};
 async function renew(previous){
  check();if(token!==previous)return;
  if(!refreshToken)throw {code:'P155_SESSION_EXPIRED',status:401};
  if(!pending){
   pending=(async()=>{
    let next;try{next=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:refreshToken})}
    catch(e){check();if(e?.status===400||e?.status===401||e?.status===403){refreshToken='';throw {code:'P155_SESSION_EXPIRED',status:401}}throw e}
    check();if(typeof next?.access_token!=='string'||!next.access_token||typeof next?.refresh_token!=='string'||!next.refresh_token){refreshToken='';throw {code:'P155_SESSION_EXPIRED',status:401}}
    token=next.access_token;refreshToken=next.refresh_token;
   })().finally(()=>{pending=null});
  }
  await pending;check();
 }
 async function call(path,body){
  check();const used=token;
  try{const r=await request(path,body,used);check();return r}
  catch(e){
   check();if(e?.status!==401)throw e;
   // HTTP 401 is an explicit rejection, not an ambiguous transport failure.
   // A single retry is allowed, after refreshing the authenticated session.
   await renew(used);check();
   const r=await request(path,body,token);check();return r;
  }
 }
 function dispose(){closed=true;token='';refreshToken=''}
 return Object.freeze({call,dispose});
}
const api={create};if(typeof module!=='undefined')module.exports=api;else g.P155Session=api;
})(globalThis);
