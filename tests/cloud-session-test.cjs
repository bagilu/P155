const assert=require('node:assert/strict'),S=require('../cloud-session.js');
(async()=>{
 let auth={access_token:'expired',refresh_token:'refresh0'},renew=0,initial=0,retry=0,active=true;
 const requests=[];
 const req=async(path,body,token)=>{requests.push([path,body,token]);if(path.includes('grant_type=refresh_token')){renew++;assert.equal(body.refresh_token,'refresh0');await new Promise(r=>setTimeout(r,10));return {access_token:'valid',refresh_token:'refresh1'}}if(token==='expired'){initial++;throw {status:401}}retry++;return {ok:true}};
 const own=S.create(auth,req,()=>active);await Promise.all([own.call('/rpc',{}),own.call('/archive',{})]);assert.equal(renew,1);assert.equal(initial,2);assert.equal(retry,2);
 await own.call('/archive',{});assert.equal(renew,1);assert.equal(retry,3);
 own.dispose();await assert.rejects(own.call('/rpc',{}),e=>e.code==='P155_SCOPE');
 const expired=S.create({access_token:'old'},async()=>{throw {status:401}},()=>true);await assert.rejects(expired.call('/rpc',{}),e=>e.code==='P155_SESSION_EXPIRED');
 let attempts=0;const noRetry=S.create(auth,async()=>{attempts++;throw {status:500}},()=>true);await assert.rejects(noRetry.call('/rpc',{}),e=>e.status===500);assert.equal(attempts,1);
 let issue=0;const invalid=S.create(auth,async(path)=>{if(path.includes('grant_type')){issue++;throw {status:400}}throw {status:401}},()=>true);await assert.rejects(invalid.call('/rpc',{}),e=>e.status===401);await assert.rejects(invalid.call('/rpc',{}),e=>e.status===401);assert.equal(issue,1);
 let rotated=0,called=0;const sequential=S.create({access_token:'a',refresh_token:'r0'},async(path,body,token)=>{if(path.includes('grant_type')){assert.equal(body.refresh_token,'r'+rotated);rotated++;return {access_token:'a'+rotated,refresh_token:'r'+rotated}}if(called++%2===0)throw {status:401};return true},()=>true);await sequential.call('/rpc',{});await sequential.call('/rpc',{});assert.equal(rotated,2);
 let finish;const inFlight=S.create(auth,async(path)=>{if(path.includes('grant_type'))return new Promise(r=>finish=r);throw {status:401}},()=>active);const p=inFlight.call('/rpc',{});await new Promise(r=>setImmediate(r));active=false;finish({access_token:'new',refresh_token:'new2'});await assert.rejects(p,e=>e.code==='P155_SCOPE');
 console.log('PASS expired JWT, one retry, rotation, concurrent refresh, no ambiguous retry, revocation/scope disposal');
})().catch(e=>{console.error(e);process.exitCode=1});
