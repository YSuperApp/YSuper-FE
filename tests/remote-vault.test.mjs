import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRemoteVault } from '../server/web-session-vault.mjs';
import { makeBff, FE_ORIGIN } from '../server/identity-bff.mjs';
const key=()=>randomBytes(32).toString('base64url');
const serviceKey=key(),browser=key(),handle=key(),state=key(),lease='783bcdf9-fac9-4e80-89a8-ccc2fc569272';
const prefix='https://ysuper-be-dev.onrender.com/identity/web-vault/v1/';
test('actual server adapter calls exact gateway only; no browser credentials or redirects',async()=>{
  const calls=[];
  const vault=createRemoteVault({serviceKey,fetcher:async(url,opts)=>{
    assert.ok(url.startsWith(prefix));assert.equal(opts.method,'POST');assert.equal(opts.headers.Authorization,'YSuper-Web-Bff '+serviceKey);
    assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
    assert.ok(opts.signal);assert.equal(opts.headers.Cookie,undefined);
    const op=url.slice(prefix.length),payload=JSON.parse(opts.body);calls.push(op);
    if(op==='begin'||op==='claim'||op==='cancel')return Response.json({ok:true});
    if(op==='complete')return Response.json({value:{handle,ttl:50}});
    if(op==='status')return Response.json({status:'signed_out'});
    if(op==='logout')return Response.json({status:'revocation_required',proof:'fixture-proof'});
    if(op==='refresh-claim'){assert.equal(payload.browser,browser);return Response.json({status:'claimed',lease,material:{refresh:'fixture'}});}
    if(op==='refresh-complete'){assert.equal(payload.lease,lease);return Response.json({status:'refreshed'});}
    assert.fail('unexpected operation');
  }});
  assert.equal(await vault.begin(browser,state),true);assert.equal(await vault.claim(browser,state),true);
  assert.deepEqual(await vault.complete(browser,state,{},30,'proof'),{handle,ttl:50});
  assert.deepEqual(await vault.browserStatus(browser,handle),{status:'signed_out'});
  assert.deepEqual(await vault.refresh(handle,async old=>{assert.equal(old.refresh,'fixture');return {material:{refresh:'new'},accessSeconds:30};},browser),{status:'refreshed'});
  assert.equal((await vault.logoutBrowser(browser,handle)).status,'revocation_required');
  assert.deepEqual(calls,['begin','claim','complete','status','refresh-claim','refresh-complete','logout']);
});
test('uncertain exchange aborts lease; failed gateway and invalid credentials fail closed',async()=>{
  const calls=[];const vault=createRemoteVault({serviceKey,fetcher:async(url,opts)=>{
    const op=url.slice(prefix.length);calls.push(op);
    if(op==='refresh-claim')return Response.json({status:'claimed',lease,material:{refresh:'fixture'}});
    if(op==='refresh-abort')return Response.json({status:'signed_out'});
    return new Response('',{status:503});
  }});
  assert.deepEqual(await vault.refresh(handle,async()=>{throw Error('test');},browser),{status:'signed_out'});
  assert.deepEqual(calls,['refresh-claim','refresh-abort']);await assert.rejects(vault.begin(browser,state));
  assert.throws(()=>createRemoteVault({serviceKey:'invalid'}));
  const noCalls=()=>assert.fail('disabled BFF must not call network');
  assert.equal((await makeBff({env:{},fetcher:noCalls,vaultFetcher:noCalls}).auth(new Request(FE_ORIGIN+'/api/auth'))).status,404);
  assert.equal((await makeBff({env:{YSUPER_BFF_ENABLED:'true',YSUPER_BFF_COOKIE_KEY:key()},fetcher:noCalls,vaultFetcher:noCalls}).auth(new Request(FE_ORIGIN+'/api/auth'))).status,503);
});
