import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { makeBff, FE_ORIGIN, ISSUER, CLIENT, CALLBACK, SCOPE } from '../server/identity-bff.mjs';
import authRoute from '../api/auth.mjs';
import callbackRoute from '../api/auth-callback.mjs';

const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const {privateKey:wrongKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'fixture',use:'sig',alg:'RS256'};
const now=1890000000;
const subject='c74841ac-c2d4-4d70-ad59-833ea564bcde';
const version='105158b5-f8a2-4707-92fa-a798cb95199d';
const ACCESS='fixture-access-token-not-a-live-secret';
const key=randomBytes(32).toString('base64url');
const env={YSUPER_BFF_ENABLED:'true',YSUPER_BFF_COOKIE_KEY:key};
const json=(body,status=200)=>Response.json(body,{status});
const get=(path='/api/auth',cookie='',origin=FE_ORIGIN)=>new Request(origin+path,{headers:cookie?{cookie}:{}});
const post=(action,cookie='',origin=FE_ORIGIN,header='1')=>new Request(FE_ORIGIN+'/api/auth?action='+action,{method:'POST',headers:{origin,'x-ysuper-bff':header,...(cookie?{cookie}:{})}});
const take=(r,name)=>r.headers.getSetCookie().find(x=>x.startsWith(name+'='))?.split(';')[0];
const TX='__Host-ysuper-oidc-tx', SESSION='__Host-ysuper-web-session';
const metadata={issuer:ISSUER,authorization_endpoint:ISSUER+'connect/authorize',token_endpoint:ISSUER+'connect/token',
  jwks_uri:ISSUER+'.well-known/jwks',code_challenge_methods_supported:['S256'],id_token_signing_alg_values_supported:['RS256']};
function jwt(claims,header={alg:'RS256',kid:'fixture'},signingKey=privateKey){
  const base=[header,claims].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.');
  return base+'.'+sign('RSA-SHA256',Buffer.from(base),signingKey).toString('base64url');
}
function fixture(change={}){
  let auth, consumed=false, activity=[], time=now, revoked=false;
  const fetcher=async (url,opts)=>{
    activity.push(url);
    assert.equal(opts.redirect,'error'); assert.equal(opts.credentials,'omit');
    if(url===ISSUER+'.well-known/openid-configuration')return json({...metadata,...change.metadata});
    if(url===ISSUER+'.well-known/jwks')return json({keys:change.keys??[jwk]});
    if(url===ISSUER+'connect/token'){
      assert.equal(opts.method,'POST');
      const p=opts.body;
      assert.equal(p.get('client_id'),CLIENT);assert.equal(p.get('redirect_uri'),CALLBACK);
      assert.equal(p.get('grant_type'),'authorization_code');assert.equal(p.get('code'),'fixture-code');
      assert.equal(createHash('sha256').update(p.get('code_verifier')).digest('base64url'),auth.searchParams.get('code_challenge'));
      if(consumed)return json({error:'invalid_grant'},400);
      consumed=true;
      return json({access_token:change.access??ACCESS,token_type:'Bearer',expires_in:600,
        id_token:jwt({iss:ISSUER,aud:CLIENT,sub:subject,exp:now+600,iat:now,nonce:auth.searchParams.get('nonce'),
          at_hash:createHash('sha256').update(change.access??ACCESS).digest().subarray(0,16).toString('base64url'),
          ...change.claims},change.header,change.signingKey),...change.token});
    }
    if(url===ISSUER+'api/v1/me'){
      assert.equal(opts.headers.Authorization,'Bearer '+(change.access??ACCESS));
      if(revoked)return json({},401);
      return json({subject,displayName:'Synthetic tester',version,session:'not-for-browser',...change.profile});
    }
    if(url===ISSUER+'api/v1/me/logout'){
      assert.equal(opts.method,'POST');assert.equal(opts.headers.Authorization,'Bearer '+(change.access??ACCESS));
      if(change.logoutFails)return json({},503);
      revoked=true;return new Response(null,{status:204});
    }
    throw new Error('unreviewed URL');
  };
  const bff=makeBff({env,fetcher,clock:()=>time});
  async function start(){
    const response=await bff.auth(post('start'));
    assert.equal(response.status,200);
    auth=new URL((await response.json()).authorize);
    const cookie=take(response,TX);
    assert.ok(cookie);assert.match(response.headers.getSetCookie()[0],/Secure; HttpOnly; SameSite=Lax; Max-Age=300/);
    assert.equal(auth.origin,new URL(ISSUER).origin);assert.equal(auth.pathname,'/connect/authorize');
    assert.equal(auth.searchParams.get('redirect_uri'),CALLBACK);
    assert.equal(auth.searchParams.get('scope'),SCOPE);
    assert.equal(auth.searchParams.get('code_challenge_method'),'S256');
    assert.notEqual(auth.searchParams.get('state'),auth.searchParams.get('nonce'));
    assert.ok(!auth.searchParams.has('code_verifier'));
    return {cookie,auth};
  }
  function callback(cookie,params={}){const query=new URLSearchParams({state:auth.searchParams.get('state'),code:'fixture-code',...params});
    return bff.callback(get('/api/auth-callback?'+query,cookie));}
  return {bff,start,callback,activity,setTime:v=>{time=v;}};
}
test('disabled route exports, missing key, and wrong host fail closed without upstream',async()=>{
  const disabled=makeBff({env:{},fetcher:()=>assert.fail()});
  assert.equal((await disabled.auth(get())).status,404);
  assert.equal((await disabled.callback(get('/api/auth-callback?code=x'))).status,404);
  assert.equal((await makeBff({env:{YSUPER_BFF_ENABLED:'true'},fetcher:()=>assert.fail()}).auth(get())).status,503);
  assert.equal((await fixture().bff.auth(get('/api/auth','','https://evil.example.invalid'))).status,404);
  assert.equal(typeof authRoute.fetch,'function');assert.equal(typeof callbackRoute.fetch,'function');
});
test('PKCE, transaction binding, signed ID token, no browser-readable token, actual profile and revocation contract',async()=>{
  const f=fixture(); const {cookie}=await f.start();
  const callback=await f.callback(cookie); assert.equal(callback.status,303);assert.equal(callback.headers.get('location'),FE_ORIGIN+'/profile');
  const session=take(callback,SESSION);
  assert.ok(session);assert.ok(!session.includes(ACCESS));assert.ok(!session.includes(subject));
  assert.match(callback.headers.getSetCookie()[1],/Secure; HttpOnly; SameSite=Strict; Max-Age=600/);
  assert.match(callback.headers.getSetCookie()[0],/Max-Age=0/);
  assert.equal(callback.headers.get('cache-control'),'no-store');
  const profile=await f.bff.auth(get('/api/auth',session));
  assert.deepEqual(await profile.json(),{status:'signed_in',profile:{displayName:'Synthetic tester',version}});
  const replay=await f.callback(cookie);assert.equal(replay.headers.get('location'),FE_ORIGIN+'/profile?identity=failed');
  assert.equal(take(replay,SESSION),undefined);
  const logout=await f.bff.auth(post('logout',session));
  assert.deepEqual(await logout.json(),{status:'signed_out'});assert.match(logout.headers.getSetCookie()[0],/Max-Age=0/);
  assert.deepEqual(await (await f.bff.auth(get('/api/auth',session))).json(),{status:'signed_out'});
});
test('wrong origin, duplicate transaction, expired and altered state; no token call',async()=>{
  const f=fixture();assert.equal((await f.bff.auth(post('start','','https://evil.example.invalid'))).status,400);
  assert.equal((await f.bff.auth(post('start','',FE_ORIGIN,'bad'))).status,400);
  assert.equal((await f.bff.auth(new Request(FE_ORIGIN+'/api/auth?action=start',{method:'POST',headers:{origin:FE_ORIGIN,'x-ysuper-bff':'1'},body:'x'}))).status,400);
  const {cookie,auth}=await f.start();
  for(const res of [await f.callback(cookie,{state:'wrong'}), await f.callback(cookie+'; '+cookie),
    await f.callback(cookie+'x'), await f.bff.callback(get('/api/auth-callback?state='+auth.searchParams.get('state')+'&state=duplicate&code=fixture-code',cookie)),
    await f.callback(cookie,{iss:'https://evil.example.invalid/'})])assert.equal(res.headers.get('location'),FE_ORIGIN+'/profile?identity=failed');
  f.setTime(now+301);assert.equal((await f.callback(cookie)).headers.get('location'),FE_ORIGIN+'/profile?identity=failed');
  assert.ok(!f.activity.includes(ISSUER+'connect/token'));
});
test('explicit user denial consumes transaction, never exchanges a code',async()=>{
  const f=fixture();const {cookie,auth}=await f.start();
  const res=await f.bff.callback(get('/api/auth-callback?'+new URLSearchParams({state:auth.searchParams.get('state'),error:'access_denied',error_description:'untrusted'}),cookie));
  assert.equal(res.headers.get('location'),FE_ORIGIN+'/profile?identity=denied');assert.match(res.headers.getSetCookie()[0],/Max-Age=0/);
  assert.ok(!f.activity.includes(ISSUER+'connect/token'));
});
test('token cryptographic and protocol rejections: no session cookie',async()=>{
  for(const change of [{claims:{nonce:'bad'}},{claims:{iss:'https://attacker.example.invalid/'}},{claims:{aud:'other'}},
    {claims:{azp:'other'}},{claims:{exp:now-1}},{claims:{iat:now+300}},{claims:{at_hash:'bad'}},{signingKey:wrongKey},
    {header:{alg:'none',kid:'fixture'}},{header:{alg:'RS256',kid:'fixture',jku:'https://evil.example.invalid'}},
    {keys:[jwk,jwk]},{profile:{subject:'580c5ce2-c402-4408-85c1-8a8de707b3b3'}},{token:{expires_in:901}},
    {token:{refresh_token:'unexpected'}},{token:{scope:'openid admin.read'}},{access:'a'.repeat(4000)}]){
    const f=fixture(change);const {cookie}=await f.start();const response=await f.callback(cookie);
    assert.equal(response.headers.get('location'),FE_ORIGIN+'/profile?identity=failed');
    assert.equal(take(response,SESSION),undefined);
  }
});
test('metadata endpoint substitution denied, failed revocation reported, expired or tampered session rejected',async()=>{
  const bad=fixture({metadata:{jwks_uri:'https://evil.example.invalid/.well-known/jwks'}});
  assert.equal((await bad.bff.auth(post('start'))).status,503);
  assert.equal(bad.activity.length,1);
  const f=fixture({logoutFails:true});const {cookie}=await f.start();
  const response=await f.callback(cookie);const session=take(response,SESSION);
  assert.ok(session);assert.equal((await f.bff.auth(post('logout',session,'https://evil.example.invalid'))).status,400);
  assert.deepEqual(await (await f.bff.auth(get('/api/auth',session+'x'))).json(),{status:'signed_out'});
  const logout=await f.bff.auth(post('logout',session));assert.equal(logout.status,503);
  assert.deepEqual(await logout.json(),{status:'local_logout_only'});
  f.setTime(now+601);assert.deepEqual(await (await f.bff.auth(get('/api/auth',session))).json(),{status:'signed_out'});
});
