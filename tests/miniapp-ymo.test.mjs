import {test} from 'node:test';import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';import {validateRequest,callbackFor,handshake,HOST,CALLBACK,CLIENT} from '../server/miniapp-ymo.mjs';
const token=()=>randomBytes(32).toString('base64url');const input={client:CLIENT,redirect:CALLBACK,method:'S256',challenge:token(),state:token(),nonce:token()};
test('strict D012 browser request, no identity/redirect injection',()=>{assert.deepEqual(validateRequest(input),input);for(const v of [{...input,redirect:'https://foreign.example.invalid/'},{...input,method:'plain'},{...input,subject:'fake'},{...input,state:'invalid'}])assert.equal(validateRequest(v),null);});
test('code-only callback, no arbitrary URL or extra fields',()=>{const code=token();const url=new URL(callbackFor({code,state:input.state},input.state));assert.equal(url.origin,'https://ymo-fe-user.vercel.app');assert.equal(url.pathname,'/api/superapp/callback');assert.equal(url.searchParams.get('code'),code);assert.equal(callbackFor({code,state:'other'},input.state),null);assert.equal(callbackFor({code,state:input.state,accessToken:'bad'},input.state),null);});
test('handshake defaults disabled, only exact origin, same-origin post CSP',async()=>{const req=new Request(HOST+'/api/miniapp-ymo');assert.equal(handshake(req,{}).status,404);const enabled={YSUPER_MINIAPP_YMO_ENABLED:'true'};assert.equal(handshake(new Request('https://foreign.example.invalid/api/miniapp-ymo'),enabled).status,404);const r=handshake(req,enabled);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.match(r.headers.get('content-security-policy'),/connect-src 'self'/);const page=await r.text();assert.match(page,/\/api\/auth\?action=miniapp-ymo/);assert(!page.includes('localStorage'));});

import {makeBff,FE_ORIGIN,ISSUER} from '../server/identity-bff.mjs';
test('BFF gates launch and authorize, fixed BE calls and no host-token disclosure',async()=>{
 const access='fixture-only-access',subject='00000000-0000-4000-8000-000000000001',sid='00000000-0000-4000-8000-000000000002',version='00000000-0000-4000-8000-000000000003';
 const browser=token(),handle=token(),code=token(),seen=[];
 const env={YSUPER_BFF_ENABLED:'true',YSUPER_BFF_COOKIE_KEY:token(),YSUPER_BFF_SERVICE_KEY:token(),YSUPER_MINIAPP_YMO_ENABLED:'true'};
 const vault={browserStatus:async(b,h)=>b===browser&&h===handle?{status:'active',material:{access,sub:subject,sid}}:{status:'signed_out'}};
 const fetcher=async(url,options)=>{seen.push(url);assert.equal(options.headers.Authorization,'Bearer '+access);assert.equal(options.redirect,'error');
  if(url===ISSUER+'api/v1/me')return Response.json({subject,session:sid,displayName:'Synthetic',version});
  if(url===ISSUER+'api/mini-apps/ymo/launch'){assert.equal(options.body,'{}');return Response.json({next:'https://ymo-fe-user.vercel.app/api/superapp/start'});}
  assert.equal(url,ISSUER+'api/mini-apps/ymo/authorize');assert.deepEqual(JSON.parse(options.body),input);return Response.json({code,state:input.state});};
 const build=(action,body,origin=FE_ORIGIN,withCookie=true)=>new Request(FE_ORIGIN+'/api/auth?action='+action,{method:'POST',headers:{Origin:origin,'X-YSuper-Bff':'1',...(withCookie?{cookie:'__Host-ysuper-web-browser='+browser+'; __Host-ysuper-web-session='+handle}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const bff=makeBff({env,vault,fetcher});
 assert.equal((await bff.auth(build('miniapp-launch',null,'https://foreign.example.invalid'))).status,400);
 assert.equal((await bff.auth(build('miniapp-launch',null,FE_ORIGIN,false))).status,401);
 assert.equal(seen.length,0);
 const launch=await bff.auth(build('miniapp-launch',null));assert.equal(launch.status,200);assert.deepEqual(await launch.json(),{next:'https://ymo-fe-user.vercel.app/api/superapp/start'});
 const authorize=await bff.auth(build('miniapp-ymo',input));assert.equal(authorize.status,200);const content=await authorize.text();assert(!content.includes(access));assert.equal(new URL(JSON.parse(content).callback).searchParams.get('code'),code);
 const off=makeBff({env:{...env,YSUPER_MINIAPP_YMO_ENABLED:'false'},vault,fetcher});assert.equal((await off.auth(build('miniapp-launch',null))).status,404);
});
