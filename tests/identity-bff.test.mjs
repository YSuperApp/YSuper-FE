import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createSessionVault } from './fixtures/pg-session-vault.mjs';
import { makeBff, FE_ORIGIN, ISSUER, CLIENT, CALLBACK, SCOPE } from '../server/identity-bff.mjs';
import authRoute from '../api/auth.mjs';
import callbackRoute from '../api/auth-callback.mjs';

if(process.env.GITHUB_ACTIONS!=='true')throw Error('Disposable CI PostgreSQL only');
const base={host:'127.0.0.1',port:55432,database:'ysuper_session_fixture',ssl:false,connectionTimeoutMillis:3000,query_timeout:5000};
const admin=new pg.Pool({...base,user:'postgres',password:'ci_fixture_owner_not_a_secret'});
const pgOptions={...base,user:'ysuper_web_bff',password:'ci_fixture_runtime_not_a_secret'};
const pools=[new pg.Pool(pgOptions),new pg.Pool(pgOptions)];
const env={YSUPER_BFF_ENABLED:'true',YSUPER_BFF_COOKIE_KEY:randomBytes(32).toString('base64url'),
  YSUPER_BFF_VAULT_KEY:randomBytes(32).toString('base64url'),YSUPER_BFF_SERVICE_KEY:randomBytes(32).toString('base64url')};
const vaults=pools.map(pool=>createSessionVault({pool,key:env.YSUPER_BFF_VAULT_KEY}));
before(async()=>{
  await admin.query("CREATE ROLE ysuper_web_bff LOGIN NOINHERIT PASSWORD 'ci_fixture_runtime_not_a_secret'; REVOKE CREATE ON SCHEMA public FROM PUBLIC;");
  await admin.query(await readFile(new URL('../scripts/web-session-v2-candidate.sql',import.meta.url),'utf8'));
});
after(async()=>{
  await Promise.all(pools.map(p=>p.end()));
  await admin.query('DROP TABLE IF EXISTS public."IdentityWebBrowsers"; DROP TABLE IF EXISTS public."IdentityWebSessions"; DROP OWNED BY ysuper_web_bff; DROP ROLE ysuper_web_bff;');
  await admin.end();
});
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const {privateKey:wrongKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'fixture',use:'sig',alg:'RS256'};
const now=()=>Math.floor(Date.now()/1000);
const sub='c74841ac-c2d4-4d70-ad59-833ea564bcde',sub2='580c5ce2-c402-4408-85c1-8a8de707b3b3';
const sid='bad41e90-040d-4401-88af-a17e8ded0155',version='105158b5-f8a2-4707-92fa-a798cb95199d';
const ACCESS='fixture-access-token-not-a-live-secret',REFRESH='fixture-refresh-token-not-a-live-secret',PROOF='fixture-revocation-not-a-live-secret';
const TX='__Host-ysuper-oidc-tx',BROWSER='__Host-ysuper-web-browser',SESSION='__Host-ysuper-web-session';
const json=(body,status=200)=>Response.json(body,{status});
const get=(path='/api/auth',cookie='',origin=FE_ORIGIN)=>new Request(origin+path,{headers:cookie?{cookie}:{}});
const post=(action,cookie='',origin=FE_ORIGIN,header='1')=>new Request(FE_ORIGIN+'/api/auth?action='+action,{method:'POST',headers:{origin,'x-ysuper-bff':header,...(cookie?{cookie}:{})}});
const take=(r,name)=>r.headers.getSetCookie().find(x=>x.startsWith(name+'='))?.split(';')[0];
const digest=value=>createHash('sha256').update(value).digest('hex');
const setDue=async session=>admin.query('UPDATE public."IdentityWebSessions" SET access_expires_at=statement_timestamp()-interval \'1 second\' WHERE id_digest=$1',[digest(session.split('=')[1])]);
const jwt=(claims,header={alg:'RS256',kid:'fixture'},signingKey=privateKey)=>{
  const base=[header,claims].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.');
  return base+'.'+sign('RSA-SHA256',Buffer.from(base),signingKey).toString('base64url');
};
const latch=()=>{let release;const promise=new Promise(r=>{release=r;});return {promise,release};};
const discovery={issuer:ISSUER,authorization_endpoint:ISSUER+'connect/authorize',token_endpoint:ISSUER+'connect/token',
  jwks_uri:ISSUER+'.well-known/jwks',code_challenge_methods_supported:['S256'],id_token_signing_alg_values_supported:['RS256']};

function fixture(change={}) {
  const transactions=new Map(),activity=[];let timeOffset=0,refreshCalls=0,revokeCalls=0,sequence=0;
  const families=new Map(),tokenMap=new Map(),profiles=new Map();let writes=0;
  function grant(subject) {
    const id=++sequence,f={subject,sid:id===1?sid:'bad41e90-040d-4401-88af-'+String(id).padStart(12,'0'),deadline:now()+3600,revoked:false,
      access:ACCESS+'-'+id,refresh:REFRESH+'-'+id,proof:PROOF+'-'+id};
    families.set(f.proof,f);tokenMap.set(f.access,f);if(!profiles.has(subject))profiles.set(subject,{displayName:'Synthetic tester',version});return f;
  }
  const fetcher=async(url,opts)=>{
    activity.push(url);assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');
    if(url===ISSUER+'.well-known/openid-configuration')return json({...discovery,...change.metadata});
    if(url===ISSUER+'.well-known/jwks')return json({keys:change.keys??[jwk]});
    if(url===ISSUER+'connect/token') {
      const p=opts.body;assert.equal(opts.method,'POST');assert.equal(p.get('client_id'),CLIENT);
      if(p.get('grant_type')==='authorization_code'){
        const a=transactions.get(p.get('code'));if(!a||a.used)return json({error:'invalid_grant'},400);a.used=true;
        assert.equal(p.get('redirect_uri'),CALLBACK);
        assert.equal(createHash('sha256').update(p.get('code_verifier')).digest('base64url'),a.url.searchParams.get('code_challenge'));
        if(change.beforeCode)await change.beforeCode();
        const f=grant(a.subject);
        return json({access_token:f.access,refresh_token:f.refresh,token_type:'Bearer',expires_in:600,
          id_token:jwt({iss:ISSUER,aud:CLIENT,sub:f.subject,exp:now()+600,iat:now(),nonce:a.url.searchParams.get('nonce'),
            at_hash:createHash('sha256').update(f.access).digest().subarray(0,16).toString('base64url'),...change.claims},change.header,change.signingKey),...change.token});
      }
      assert.equal(p.get('grant_type'),'refresh_token');refreshCalls++;
      const f=[...families.values()].find(x=>x.refresh===p.get('refresh_token'));
      if(!f||f.revoked)return json({error:'invalid_grant'},400);
      if(change.beforeRefresh)await change.beforeRefresh();
      if(f.revoked)return json({error:'invalid_grant'},400);
      tokenMap.delete(f.access);f.access+='-rot';f.refresh+='-rot';tokenMap.set(f.access,f);
      return json({access_token:f.access,refresh_token:f.refresh,token_type:'Bearer',expires_in:600,...change.refreshToken,
        ...(change.refreshClaims?{id_token:jwt({iss:ISSUER,aud:CLIENT,sub:f.subject,exp:now()+600,iat:now(),...change.refreshClaims})}:{})});
    }
    if(url===ISSUER+'api/v1/me'||url===ISSUER+'api/v1/me/web-session'){
      const f=tokenMap.get(opts.headers.Authorization?.slice(7));if(!f||f.revoked)return json({},401);
      const profile=profiles.get(f.subject);
      if(opts.method==='PATCH'){
        writes++;const input=JSON.parse(opts.body);
        assert.deepEqual(Object.keys(input).sort(),['displayName','version']);
        if(change.writeDenied)return json({},403);
        if(input.version!==profile.version)return json({},409);
        const next={displayName:input.displayName,version:'105158b5-f8a2-4707-92fa-a798cb95199e'};
        profiles.set(f.subject,next);return json(next);
      }
      return json({subject:f.subject,session:f.sid,...profile,
        ...(url.endsWith('web-session')?{sessionExpiresAt:f.deadline,revocationProof:f.proof,...change.bound}:{}),...change.profile});
    }
    if(url===ISSUER+'api/v1/me/revoke-web-session'){
      revokeCalls++;const f=families.get(opts.headers.Authorization?.slice('YSuper-Session-Revoke '.length));
      if(!f||change.logoutFails)return json({},503);f.revoked=true;return new Response(null,{status:204});
    }
    if(url===ISSUER+'api/v1/me/logout'){const f=tokenMap.get(opts.headers.Authorization?.slice(7));if(f)f.revoked=true;return new Response(null,{status:204});}
    throw Error('unreviewed endpoint');
  };
  const bffs=vaults.map(vault=>makeBff({env,fetcher,vault,clock:()=>now()+timeOffset}));
  async function start(existing='',index=0,subject=sub) {
    const response=await bffs[index].auth(post('start',existing));
    assert.equal(response.status,200);
    const u=new URL((await response.json()).authorize),browser=take(response,BROWSER),tx=take(response,TX),code='fixture-code-'+randomBytes(8).toString('hex');
    assert.match(response.headers.getSetCookie().find(x=>x.startsWith(TX+'=')),/Secure; HttpOnly; SameSite=Lax; Max-Age=300/);
    assert.equal(u.origin,new URL(ISSUER).origin);assert.equal(u.pathname,'/connect/authorize');assert.equal(u.searchParams.get('scope'),SCOPE);
    assert.equal(u.searchParams.get('redirect_uri'),CALLBACK);assert.equal(u.searchParams.get('code_challenge_method'),'S256');
    assert.ok(!u.searchParams.has('code_verifier'));transactions.set(code,{url:u,subject});
    return {u,code,browser,tx,cookies:browser+'; '+tx};
  }
  function callback(t,index=0,params={},cookies=t.cookies){
    return bffs[index].callback(get('/api/auth-callback?'+new URLSearchParams({state:t.u.searchParams.get('state'),code:t.code,...params}),cookies));
  }
  async function login(existing='',index=0,subject=sub){
    const t=await start(existing,index,subject),r=await callback(t,index);
    assert.equal(r.headers.get('location'),FE_ORIGIN+'/profile');
    const session=take(r,SESSION);assert.match(session,/=[A-Za-z0-9_-]{43}$/);
    assert.match(r.headers.getSetCookie()[0],/Secure; HttpOnly; SameSite=Strict/);
    assert.ok(!JSON.stringify(r.headers.getSetCookie()).includes(ACCESS));
    assert.ok(!JSON.stringify(r.headers.getSetCookie()).includes(REFRESH));
    return {...t,session,cookies:t.browser+'; '+session};
  }
  return {bffs,start,callback,login,activity,families,profiles,writes:()=>writes,counts:()=>({refreshCalls,revokeCalls}),advance:v=>{timeOffset=v;}};
}

test('disabled and incomplete-config routes fail closed; no connection or downstream call',async()=>{
  const disabled=makeBff({env:{},fetcher:()=>assert.fail()});
  assert.equal((await disabled.auth(get())).status,404);
  assert.equal((await disabled.callback(get('/api/auth-callback'))).status,404);
  assert.equal((await makeBff({env:{YSUPER_BFF_ENABLED:'true'},fetcher:()=>assert.fail()}).auth(get())).status,503);
  assert.equal((await makeBff({env,fetcher:()=>assert.fail(),vault:vaults[0]}).auth(get('/api/auth','','https://wrong.invalid'))).status,404);
  assert.equal(typeof authRoute.fetch,'function');assert.equal(typeof callbackRoute.fetch,'function');
});
test('real PG callback claim single use, opaque handle; exact browser binding/CSRF and server-side profile',async()=>{
  const f=fixture(),t=await f.login();
  assert.deepEqual(await (await f.bffs[1].auth(get('/api/auth',t.cookies))).json(),{status:'signed_in',profile:{displayName:'Synthetic tester',version}});
  assert.deepEqual(await (await f.bffs[1].auth(get('/api/auth',t.session))).json(),{status:'signed_out'});
  assert.deepEqual(await (await f.bffs[1].auth(get('/api/auth',t.browser))).json(),{status:'logout_required'});
  assert.equal((await f.callback(t,1,{},t.browser+'; '+t.tx)).headers.get('location'),FE_ORIGIN+'/profile?identity=failed');
  assert.equal((await f.bffs[0].auth(post('start',t.cookies))).status,409);
  assert.equal((await f.bffs[0].auth(post('refresh',t.cookies,'https://wrong.invalid'))).status,400);
  assert.equal((await f.bffs[0].auth(post('logout',t.cookies,FE_ORIGIN,'bad'))).status,400);
  assert.deepEqual(await (await f.bffs[0].auth(post('logout',t.cookies))).json(),{status:'signed_out'});
  assert.deepEqual(await (await f.bffs[1].auth(get('/api/auth',t.cookies))).json(),{status:'signed_out'});
});
test('body-less POST accepts empty adapter streams, but never accepts payloads or bypasses same-origin checks',async()=>{
  const f=fixture();
  const stream=(action,chunks=[],extra={},search='?action='+action)=>new Request(FE_ORIGIN+'/api/auth'+search,{
    method:'POST',headers:{origin:FE_ORIGIN,'x-ysuper-bff':'1','sec-fetch-site':'same-origin',...extra},
    body:new ReadableStream({start(c){for(const chunk of chunks)c.enqueue(chunk);c.close();}}),duplex:'half'
  });
  for(const request of [
    stream('start',[new Uint8Array([32])]),stream('start',[new Uint8Array([1])],{'content-length':'0'}),
    stream('start',[],{'content-length':'1'}),stream('start',[],{origin:'https://wrong.invalid'}),
    stream('start',[],{'x-ysuper-bff':'0'}),stream('start',[],{'sec-fetch-site':'cross-site'}),
    stream('start',[],{},'?action=start&extra=1')
  ])assert.equal((await f.bffs[0].auth(request)).status,400);
  assert.equal(f.activity.length,0);
  const started=await f.bffs[0].auth(stream('start',[new Uint8Array(0)],{'content-length':'0'}));
  assert.equal(started.status,200);
  assert.equal(new URL((await started.json()).authorize).origin,new URL(ISSUER).origin);
  assert.ok(take(started,BROWSER));assert.ok(take(started,TX));
  assert.equal((await f.bffs[0].auth(stream('logout',[],{cookie:take(started,BROWSER)}))).status,200);
});
test('parallel starts, duplicate callbacks, late callback after logout/account switch cannot publish old account', {timeout:15000},async()=>{
  const entered=latch(),resume=latch();let first=true;const f=fixture({beforeCode:async()=>{if(first){first=false;entered.release();await resume.promise;}}});
  const t=await f.start(),pending=f.callback(t);await entered.promise;
  try {
    assert.equal((await f.callback(t,1)).headers.get('location'),FE_ORIGIN+'/profile?identity=failed');
    assert.equal((await f.bffs[1].auth(post('logout',t.browser))).status,503); // inflight, upstream not yet confirmed
    const current=await f.login(t.browser,1,sub2);
    resume.release();
    const late=await pending;assert.equal(late.headers.get('location'),FE_ORIGIN+'/profile?identity=failed');assert.equal(take(late,SESSION),undefined);
    assert.deepEqual(await (await f.bffs[0].auth(get('/api/auth',current.cookies))).json(),{status:'signed_in',profile:{displayName:'Synthetic tester',version}});
    assert.ok([...f.families.values()].find(x=>x.subject===sub).revoked);
    assert.ok(![...f.families.values()].find(x=>x.subject===sub2).revoked);
  }finally{resume.release();}
  const g=fixture(),old=await g.start(),latest=await g.start(old.browser,1);
  assert.equal((await g.callback(old)).headers.get('location'),FE_ORIGIN+'/profile?identity=failed');
  assert.equal((await g.callback(latest,1)).headers.get('location'),FE_ORIGIN+'/profile');
});
test('wrong state, issuer, duplicate and altered cookies, denial and expired transaction never exchange',async()=>{
  const f=fixture(),t=await f.start();
  for(const r of [await f.callback(t,0,{state:'wrong'}),await f.callback(t,0,{iss:'https://wrong.invalid/'}),
    await f.callback(t,0,{},t.cookies+'; '+t.tx),await f.callback(t,0,{},t.browser+'; '+t.tx+'x'),
    await f.bffs[0].callback(get('/api/auth-callback?state='+t.u.searchParams.get('state')+'&state=duplicate&code='+t.code,t.cookies))])
    assert.equal(r.headers.get('location'),FE_ORIGIN+'/profile?identity=failed');
  f.advance(301);assert.equal((await f.callback(t)).headers.get('location'),FE_ORIGIN+'/profile?identity=failed');
  assert.ok(!f.activity.includes(ISSUER+'connect/token'));
  const g=fixture(),d=await g.start();
  const r=await g.bffs[0].callback(get('/api/auth-callback?'+new URLSearchParams({state:d.u.searchParams.get('state'),error:'access_denied'}),d.cookies));
  assert.equal(r.headers.get('location'),FE_ORIGIN+'/profile?identity=denied');assert.ok(!g.activity.includes(ISSUER+'connect/token'));
});
test('cryptographic, exact scope/token, same-subject and excessive deadline rejections never issue session',async()=>{
  for(const change of [{claims:{nonce:'bad'}},{claims:{iss:'https://wrong.invalid/'}},{claims:{aud:'other'}},{claims:{azp:'other'}},
    {claims:{exp:now()-1}},{claims:{iat:now()+300}},{claims:{at_hash:'bad'}},{signingKey:wrongKey},{header:{alg:'none',kid:'fixture'}},
    {header:{alg:'RS256',kid:'fixture',jku:'https://wrong.invalid'}},{keys:[jwk,jwk]},{profile:{subject:sub2}},{token:{expires_in:901}},
    {token:{refresh_token:undefined}},{token:{scope:'openid admin.read'}},{bound:{sessionExpiresAt:now()+700000}}]){
    const f=fixture(change),t=await f.start();const r=await f.callback(t);
    assert.equal(r.headers.get('location'),FE_ORIGIN+'/profile?identity=failed');assert.equal(take(r,SESSION),undefined);
  }
  const invalid=fixture({metadata:{jwks_uri:'https://wrong.invalid/.well-known/jwks'}});
  assert.equal((await invalid.bffs[0].auth(post('start'))).status,503);
});
test('due refresh explicit same-origin POST only, exactly one exchange from two instances, stable absolute deadline + family logout', {timeout:15000},async()=>{
  const entered=latch(),resume=latch(),f=fixture({beforeRefresh:async()=>{entered.release();await resume.promise;}}),t=await f.login();
  await setDue(t.session);
  const before=(await admin.query('SELECT expires_at FROM public."IdentityWebSessions" WHERE id_digest=$1',[digest(t.session.split('=')[1])])).rows[0].expires_at;
  assert.deepEqual(await (await f.bffs[0].auth(get('/api/auth',t.cookies))).json(),{status:'refresh_due'});assert.equal(f.counts().refreshCalls,0);
  const pending=f.bffs[0].auth(post('refresh',t.cookies));await entered.promise;
  try{assert.deepEqual(await (await f.bffs[1].auth(post('refresh',t.cookies))).json(),{status:'refreshing'});}
  finally{resume.release();}
  assert.deepEqual(await (await pending).json(),{status:'refreshed'});assert.equal(f.counts().refreshCalls,1);
  const after=(await admin.query('SELECT expires_at FROM public."IdentityWebSessions" WHERE id_digest=$1',[digest(t.session.split('=')[1])])).rows[0].expires_at;
  assert.equal(after.getTime(),before.getTime());
  await setDue(t.session);assert.deepEqual(await (await f.bffs[1].auth(post('logout',t.cookies))).json(),{status:'signed_out'});
  assert.equal(f.counts().revokeCalls,1);assert.ok([...f.families.values()][0].revoked);
});
test('logout during refresh; reject changed subject/SID/deadline/invalid refresh; explicit uncertain upstream logout', {timeout:15000},async()=>{
  const entered=latch(),resume=latch(),f=fixture({beforeRefresh:async()=>{entered.release();await resume.promise;}}),t=await f.login();await setDue(t.session);
  const pending=f.bffs[0].auth(post('refresh',t.cookies));await entered.promise;
  try{assert.deepEqual(await (await f.bffs[1].auth(post('logout',t.cookies))).json(),{status:'signed_out'});}
  finally{resume.release();}
  await pending;assert.deepEqual(await (await f.bffs[0].auth(get('/api/auth',t.cookies))).json(),{status:'signed_out'});
  for(const change of [{refreshClaims:{sub:sub2}},{refreshToken:{scope:'openid admin.read'}},{refreshToken:{refresh_token:REFRESH+'-1'}}]){
    const g=fixture(change),s=await g.login();await setDue(s.session);
    assert.deepEqual(await (await g.bffs[0].auth(post('refresh',s.cookies))).json(),{status:'signed_out'});
    assert.ok([...g.families.values()][0].revoked);
  }
  const bad=fixture({logoutFails:true}),b=await bad.login();const r=await bad.bffs[0].auth(post('logout',b.cookies));
  assert.equal(r.status,503);assert.deepEqual(await r.json(),{status:'local_logout_only'});
  assert.deepEqual(await (await bad.bffs[1].auth(get('/api/auth',b.cookies))).json(),{status:'signed_out'});
});

test('profile write: exact scope, CSRF, bounded DTO, stale version, isolated account and logout denial',async()=>{
  const a=fixture(),t=await a.login(),b=await a.login('',1,sub2);
  const edit=(cookie,payload,origin=FE_ORIGIN,header='1')=>new Request(FE_ORIGIN+'/api/auth?action=profile',{method:'POST',headers:{origin,'x-ysuper-bff':header,'content-type':'application/json',cookie},body:JSON.stringify(payload)});
  const valid={displayName:'Updated synthetic A',version};
  for(const request of [edit(t.cookies,valid,'https://wrong.invalid'),edit(t.cookies,valid,FE_ORIGIN,'0'),edit(t.cookies,{...valid,subject:sub2}),edit(t.cookies,{...valid,displayName:'x'.repeat(81)}),edit(t.cookies,{...valid,version:'bad'})])
    assert.equal((await a.bffs[0].auth(request)).status,400);
  assert.equal(a.writes(),0);
  assert.equal((await a.bffs[0].auth(edit('',valid))).status,401);
  assert.deepEqual(await (await a.bffs[0].auth(edit(t.cookies,valid))).json(),{status:'updated'});
  assert.equal(a.writes(),1);
  assert.equal(a.profiles.get(sub).displayName,valid.displayName);
  assert.equal(a.profiles.get(sub2).displayName,'Synthetic tester');
  assert.equal((await a.bffs[0].auth(edit(t.cookies,valid))).status,409);
  assert.equal(a.writes(),1);
  await a.bffs[0].auth(post('logout',t.cookies));
  assert.equal((await a.bffs[0].auth(edit(t.cookies,valid))).status,401);
  assert.equal((await a.bffs[1].auth(get('/api/auth',b.cookies))).status,200);
  const denied=fixture({writeDenied:true}),d=await denied.login();
  assert.equal((await denied.bffs[0].auth(edit(d.cookies,valid))).status,403);
});
