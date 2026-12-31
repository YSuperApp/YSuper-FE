// DEV-only, server-side. Never import this module in Expo client code.
import { createRemoteVault, SESSION_MAX } from './web-session-vault.mjs';
import { readMiniAppInput, callbackFor } from './miniapp-ymo.mjs';
import { notificationAction, notificationInput, notificationPage } from './notifications.mjs';
import { createCipheriv, createDecipheriv, createHash, createPublicKey, randomBytes, timingSafeEqual, verify } from 'node:crypto';

export const FE_ORIGIN = 'https://ysuper-fe-dev.vercel.app';
export const ISSUER = 'https://ysuper-be-dev.onrender.com/';
export const CLIENT = 'ysuper-web-dev';
export const CALLBACK = FE_ORIGIN + '/api/auth-callback';
export const SCOPE = 'openid offline_access profile.read profile.write';
const TX = '__Host-ysuper-oidc-tx';
const SESSION = '__Host-ysuper-web-session';
const BROWSER = '__Host-ysuper-web-browser';
const TX_SECONDS = 300;
const ACCESS_MAX = 900;
const maxCookie = 3800;
const jsonHeaders = { 'Cache-Control': 'no-store', Pragma: 'no-cache', 'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'" };
const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const b64 = /^[A-Za-z0-9_-]+$/;
const encode = value => Buffer.from(value).toString('base64url');
const random = () => randomBytes(32).toString('base64url');
const hash = value => createHash('sha256').update(value).digest();
const seconds = () => Math.floor(Date.now() / 1000);
const exact = (a, b) => typeof a === 'string' && typeof b === 'string' &&
  Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const fail = () => { throw new Error('Identity operation rejected'); };
const isId = v => typeof v === 'string' && guid.test(v);
const validB64 = v => typeof v === 'string' && v.length > 0 && b64.test(v) && encode(Buffer.from(v, 'base64url')) === v;
function json(status, payload, cookies = []) {
  const headers = new Headers({ ...jsonHeaders, 'Content-Type': 'application/json; charset=utf-8' });
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(JSON.stringify(payload), { status, headers });
}
function redirect(result, cookies = []) {
  const headers = new Headers({ ...jsonHeaders, Location: FE_ORIGIN + '/profile' + (result ? '?identity=' + result : '') });
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(null, { status: 303, headers });
}
function cookie(name, value, age) {
  return name + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=' + (name === SESSION ? 'Strict' : 'Lax') + '; Max-Age=' + age;
}
function readCookie(request, name) {
  const values = (request.headers.get('cookie') || '').split(';').map(x => x.trim()).filter(x => x.startsWith(name + '='));
  if (values.length !== 1) return null;
  const value = values[0].slice(name.length + 1);
  return value.length <= maxCookie ? value : null;
}
function config(env) {
  if (env.YSUPER_BFF_ENABLED !== 'true') return null;
  const key=env.YSUPER_BFF_COOKIE_KEY, serviceKey=env.YSUPER_BFF_SERVICE_KEY;
  if(![key,serviceKey].every(k=>validB64(k)&&Buffer.from(k,'base64url').length===32) || key===serviceKey) fail();
  return {key:Buffer.from(key,'base64url'),serviceKey};
}
function liveVault(cfg,fetcher) {
  return createRemoteVault({serviceKey:cfg.serviceKey,fetcher});
}
function seal(key, name, data) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from('ysuper-bff-v1|' + name + '|' + FE_ORIGIN + '|' + ISSUER + '|' + CLIENT));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
  const sealed = encode(Buffer.concat([iv, cipher.getAuthTag(), encrypted]));
  if (sealed.length > maxCookie) fail(); // fail closed; no splitting or unencrypted token fallback.
  return sealed;
}
function open(key, name, value, now) {
  try {
    if (!validB64(value) || value.length > maxCookie) return null;
    const raw = Buffer.from(value, 'base64url');
    if (raw.length < 29) return null;
    const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
    decipher.setAAD(Buffer.from('ysuper-bff-v1|' + name + '|' + FE_ORIGIN + '|' + ISSUER + '|' + CLIENT));
    decipher.setAuthTag(raw.subarray(12, 28));
    const data = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'));
    if (!plain(data) || !Number.isSafeInteger(data.exp) || data.exp <= now ||
        data.exp > now + TX_SECONDS) return null;
    if (name === TX && ![data.state, data.nonce, data.verifier].every(v => validB64(v) && v.length === 43)) return null;
    return data;
  } catch { return null; }
}
function tokenString(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 8192 && /^[\x21-\x7e]+$/.test(value);
}
async function upstream(fetcher, url, options = {}) {
  // Only call reviewed issuer endpoints. Do not forward browser headers/cookies. No redirects, retries or raw error bodies.
  const target = new URL(url);
  if (target.origin !== new URL(ISSUER).origin || target.username || target.password || target.hash || target.search) fail();
  return fetcher(url, { ...options, redirect: 'error', cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(12000) });
}
async function boundedJson(response) {
  if (!response.ok || !response.body || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) fail();
  const reader = response.body.getReader(); let size = 0; const chunks = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 65536) fail();
      chunks.push(Buffer.from(value));
    }
  } finally { await reader.cancel().catch(() => {}); }
  const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!plain(data)) fail();
  return data;
}
async function metadata(fetcher) {
  const data = await boundedJson(await upstream(fetcher, ISSUER + '.well-known/openid-configuration'));
  // The JWKS URL is learned only from authenticated, fixed-origin discovery and must remain a canonical same-origin path.
  const jwks = new URL(data.jwks_uri);
  if (data.issuer !== ISSUER || data.authorization_endpoint !== ISSUER + 'connect/authorize' ||
      data.token_endpoint !== ISSUER + 'connect/token' || jwks.origin !== new URL(ISSUER).origin ||
      jwks.username || jwks.password || jwks.search || jwks.hash || !jwks.pathname.startsWith('/.well-known/') ||
      jwks.href !== data.jwks_uri || !data.code_challenge_methods_supported?.includes('S256') ||
      !data.id_token_signing_alg_values_supported?.includes('RS256')) fail();
  return jwks.href;
}
async function identityToken(fetcher, jwksUri, value, tx, access, now, refreshed=false) {
  if (!tokenString(value)) fail();
  const parts = value.split('.');
  if (parts.length !== 3 || !parts.every(validB64)) fail();
  const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
  const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  if (!plain(header) || !plain(claims) || header.alg !== 'RS256' || typeof header.kid !== 'string' ||
      !header.kid || header.kid.length > 256 || header.crit !== undefined || header.jku !== undefined ||
      header.jwk !== undefined || header.x5u !== undefined || header.b64 !== undefined) fail();
  const jwks = await boundedJson(await upstream(fetcher, jwksUri));
  if (!Array.isArray(jwks.keys) || jwks.keys.length > 12) fail();
  const matches = jwks.keys.filter(k => plain(k) && k.kid === header.kid);
  if (matches.length !== 1) fail();
  const key = matches[0];
  if (key.kty !== 'RSA' || key.use !== 'sig' || (key.alg !== undefined && key.alg !== 'RS256') ||
      !validB64(key.n) || !validB64(key.e) || key.d !== undefined) fail();
  const publicKey = createPublicKey({ key: {kty:'RSA', n:key.n, e:key.e}, format:'jwk' });
  if (publicKey.asymmetricKeyDetails?.modulusLength < 2048 ||
      !verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), publicKey, Buffer.from(parts[2], 'base64url'))) fail();
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== ISSUER || audience.length !== 1 || audience[0] !== CLIENT ||
      (claims.azp !== undefined && claims.azp !== CLIENT) || !isId(claims.sub) ||
      !Number.isSafeInteger(claims.exp) || claims.exp <= now || claims.exp > now + ACCESS_MAX + 30 ||
      !Number.isSafeInteger(claims.iat) || claims.iat > now + 30 || claims.iat < now - TX_SECONDS - 30 ||
      (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > now + 30)) ||
      (refreshed ? (claims.nonce!==undefined && !exact(claims.nonce,tx.nonce)) : !exact(claims.nonce,tx.nonce)) ||
      (claims.at_hash !== undefined && !exact(claims.at_hash, encode(hash(access).subarray(0, 16))))) fail();
  return claims;
}
async function profile(fetcher, access, subject, sid) {
  const response = await upstream(fetcher, ISSUER + 'api/v1/me', { headers:{ Authorization:'Bearer ' + access, Accept:'application/json' } });
  if (response.status === 401 || response.status === 403) return null;
  const user = await boundedJson(response);
  if (!exact(user.subject, subject) || !exact(user.session,sid) || typeof user.displayName !== 'string' || user.displayName.length > 256 || !isId(user.version)) fail();
  return { displayName:user.displayName, version:user.version }; // no session ID, subject, token, or arbitrary upstream fields.
}
function validateTokens(token, scope=SCOPE) {
  if(!tokenString(token.access_token)||!tokenString(token.refresh_token)||token.access_token===token.refresh_token||
    typeof token.token_type!=='string'||token.token_type.toLowerCase()!=='bearer'||!Number.isSafeInteger(token.expires_in)||
    token.expires_in<1||token.expires_in>ACCESS_MAX||(token.scope!==undefined&&
    (typeof token.scope!=='string'||token.scope.split(' ').sort().join(' ')!==scope.split(' ').sort().join(' '))))fail();
}
async function providerSession(fetcher,access,subject,now) {
  const data=await boundedJson(await upstream(fetcher,ISSUER+'api/v1/me/web-session',{
    headers:{Authorization:'Bearer '+access,Accept:'application/json'}
  }));
  if(!exact(data.subject,subject)||!isId(data.session)||!Number.isSafeInteger(data.sessionExpiresAt)||
    data.sessionExpiresAt<=now||data.sessionExpiresAt>now+SESSION_MAX+30||
    !tokenString(data.revocationProof)||data.revocationProof.length>4096||!isId(data.version)||
    typeof data.displayName!=='string'||data.displayName.length>256)fail();
  return {sid:data.session,deadline:data.sessionExpiresAt,proof:data.revocationProof};
}
async function revokeFamily(fetcher,proof) {
  try {
    if(!tokenString(proof)||proof.length>4096)return false;
    const result=await upstream(fetcher,ISSUER+'api/v1/me/revoke-web-session',{
      method:'POST',headers:{Authorization:'YSuper-Session-Revoke '+proof}
    });
    return result.status===204;
  }catch{return false;}
}
const handleValue=v=>validB64(v)&&Buffer.from(v,'base64url').length===32;
function totalDeadline(fetcher) {
  const deadline=AbortSignal.timeout(35000);
  return (url,opts)=>fetcher(url,{...opts,signal:AbortSignal.any([deadline,opts.signal])});
}
function authUrl(tx,scope=SCOPE) {
  const url = new URL(ISSUER + 'connect/authorize');
  url.search = new URLSearchParams({ client_id:CLIENT, redirect_uri:CALLBACK, response_type:'code', response_mode:'query',
    scope, state:tx.state, nonce:tx.nonce, code_challenge:encode(hash(tx.verifier)), code_challenge_method:'S256' }).toString();
  return url.href;
}
function sameOriginPost(request) {
  return request.headers.get('origin') === FE_ORIGIN && request.headers.get('x-ysuper-bff') === '1' &&
    (!request.headers.has('sec-fetch-site') || request.headers.get('sec-fetch-site') === 'same-origin');
}
// Fetch adapters may represent a body-less POST as an empty stream instead of null.
// Read only bounded empty chunks; never accept a payload or a nonzero length.
async function emptyPostBody(request) {
  const length=request.headers.get('content-length');
  if(length!==null&&length!=='0')return false;
  if(request.body===null)return true;
  let reader,timer,done=false;
  try {
    reader=request.body.getReader();
    const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000);});
    for(let i=0;i<4;i++) {
      const item=await Promise.race([reader.read(),timeout]);
      if(item===null)return false;
      if(item.done){done=true;return true;}
      if(!(item.value instanceof Uint8Array)||item.value.byteLength!==0)return false;
    }
    return false;
  }catch{return false;}finally{
    clearTimeout(timer);
    if(reader){if(!done)void reader.cancel().catch(()=>{});reader.releaseLock();}
  }
}
// A profile edit is the only body-bearing operation. No arbitrary upstream body/route or identity.
async function profileInput(request) {
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json' || !request.body)return null;
  const declared=request.headers.get('content-length');
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>2048))return null;
  let reader,timer,done=false;
  try {
    reader=request.body.getReader();const chunks=[];let size=0;
    const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000);});
    for(let i=0;i<16;i++){
      const part=await Promise.race([reader.read(),timeout]);
      if(!part)return null;
      if(part.done){done=true;break;}
      if(!(part.value instanceof Uint8Array)||(size+=part.value.byteLength)>2048)return null;
      chunks.push(Buffer.from(part.value));
    }
    if(!done)return null;
    const value=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!plain(value)||Object.keys(value).sort().join(',')!=='displayName,version'||
      typeof value.displayName!=='string'||!isId(value.version)||value.version==='00000000-0000-0000-0000-000000000000')return null;
    const displayName=value.displayName.trim();
    if(!displayName||displayName.length>80||/[\u0000-\u001f\u007f-\u009f]/u.test(displayName))return null;
    return {displayName,version:value.version};
  }catch{return null;}finally{
    clearTimeout(timer);
    if(reader){if(!done)void reader.cancel().catch(()=>{});reader.releaseLock();}
  }
}
function rejectPost(reason) {
  // Fixed reason labels only; never log a request, cookie, token or identity.
  console.warn('YSuper DEV BFF rejected POST: '+reason);
  return json(400,{status:'rejected'});
}
// Dependency injection only for isolated tests. Real handlers remain disabled without complete reviewed config.
export function makeBff({env=process.env, fetcher=globalThis.fetch, clock=seconds, vault:fixtureVault, vaultFetcher=globalThis.fetch}={}) {
  let sharedVault;
  const notificationEnabled=env.YSUPER_NOTIFICATIONS_ENABLED==='true';
  const scope=notificationEnabled?SCOPE+' notifications.read notifications.write':SCOPE;
  async function handle(request, callback) {
    if(env.YSUPER_BFF_ENABLED!=='true')return json(404,{status:'disabled'});
    const url=new URL(request.url);
    if(url.origin!==FE_ORIGIN||url.pathname!==(callback?'/api/auth-callback':'/api/auth'))return json(404,{status:'disabled'});
    let cfg,vault;
    try {cfg=config(env);vault=fixtureVault??(sharedVault??=liveVault(cfg,vaultFetcher));}catch{return json(503,{status:'unavailable'});}
    const key=cfg.key, now=clock(), browser=readCookie(request,BROWSER), handle=readCookie(request,SESSION);
    const validBrowser=handleValue(browser)?browser:null;
    const clear=[cookie(SESSION,'',0),cookie(TX,'',0)];
    async function logout(expected) {
      const result=await vault.logoutBrowser(validBrowser,expected);
      if(result.status==='revocation_required')return await revokeFamily(fetcher,result.proof)?'signed_out':'local_logout_only';
      return result.status;
    }
    if(callback) {
      if(request.method!=='GET')return json(405,{status:'method_not_allowed'});
      const tx=open(key,TX,readCookie(request,TX),now);
      const allowed=new Set(['code','state','error','error_description','error_uri','iss']);
      if(!validBrowser||!tx||url.search.length>12000||[...url.searchParams.keys()].some(k=>!allowed.has(k)||url.searchParams.getAll(k).length!==1)||
        !exact(url.searchParams.get('state'),tx.state)||(url.searchParams.has('iss')&&url.searchParams.get('iss')!==ISSUER))return redirect('failed');
      // Do not clear a transaction cookie in any callback response: a late response must not clear a newer start.
      let proof, trustedAccess;
      try {
        if(!await vault.claim(validBrowser,tx.state))return redirect('failed');
        if(url.searchParams.has('error')) {
          await vault.cancel(validBrowser,tx.state);
          return redirect(url.searchParams.get('error')==='access_denied'&&!url.searchParams.has('code')?'denied':'failed');
        }
        const code=url.searchParams.get('code');if(!tokenString(code))fail();
        const wire=totalDeadline(fetcher);
        const jwksUri=await metadata(wire);
        const requested=clock();
        const token=await boundedJson(await upstream(wire,ISSUER+'connect/token',{
          method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},
          body:new URLSearchParams({grant_type:'authorization_code',client_id:CLIENT,redirect_uri:CALLBACK,code,code_verifier:tx.verifier})
        }));
        validateTokens(token,scope);
        const claims=await identityToken(wire,jwksUri,token.id_token,tx,token.access_token,clock());
        trustedAccess=token.access_token;
        const bound=await providerSession(wire,token.access_token,claims.sub,clock());proof=bound.proof;
        const ttl=Math.min(requested+token.expires_in-1,claims.exp,bound.deadline)-clock();
        if(ttl<1)fail();
        const published=await vault.complete(validBrowser,tx.state,{access:token.access_token,refresh:token.refresh_token,
          sub:claims.sub,nonce:tx.nonce,sid:bound.sid,deadline:bound.deadline},ttl,proof);
        if(!published)fail();
        return redirect('',[cookie(SESSION,published.handle,Math.min(published.ttl,SESSION_MAX))]);
      }catch {
        // Late/failed publication: revoke only the newly issued family, never a later browser generation.
        if(proof)await revokeFamily(fetcher,proof);
        else if(trustedAccess)try {await upstream(fetcher,ISSUER+'api/v1/me/logout',{method:'POST',headers:{Authorization:'Bearer '+trustedAccess}});}catch {}
        try{await vault.cancel(validBrowser,tx.state);}catch {}
        return redirect('failed');
      }
    }
    if(request.method==='GET'&&!url.search) {
      try {
        const state=await vault.browserStatus(validBrowser,handle);
        if(state.status!=='active')return json(200,{status:state.status});
        const user=await profile(fetcher,state.material.access,state.material.sub,state.material.sid);
        if(!user)return json(200,{status:'logout_required'});
        // Do not report a previous account after concurrent explicit logout/account switch.
        if((await vault.browserStatus(validBrowser,handle)).status!=='active')return json(200,{status:'logout_required'});
        return json(200,{status:'signed_in',profile:user});
      }catch{return json(503,{status:'unavailable'});}
    }
    const noticeAction=notificationAction(url.search);
    if(request.method!=='POST'||(!noticeAction&&!['?action=start','?action=logout','?action=refresh','?action=profile','?action=miniapp-ymo','?action=miniapp-launch'].includes(url.search)))return rejectPost('method-or-action');
    if(!sameOriginPost(request))return rejectPost('same-origin');
    if(noticeAction){
      if(!notificationEnabled)return json(404,{status:'disabled'});
      const input=await notificationInput(request,noticeAction);if(!input)return rejectPost('invalid-notification');
      try{
        const state=await vault.browserStatus(validBrowser,handle);
        if(state.status!=='active')return json(401,{status:'session_required'});
        const material=state.material,wire=totalDeadline(fetcher);
        const user=await profile(wire,material.access,material.sub,material.sid);
        if(!user||(await vault.browserStatus(validBrowser,handle)).status!=='active')return json(401,{status:'session_required'});
        const result=await upstream(wire,ISSUER+'api/v1/me/notifications/'+noticeAction,{
          method:'POST',headers:{Authorization:'Bearer '+material.access,Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify(input)
        });
        if(result.status===401||result.status===403)return json(result.status,{status:'session_required'});
        if(result.status===404)return json(404,{status:'unavailable'});
        if(noticeAction==='list'){
          const data=notificationPage(await boundedJson(result));if(!data)fail();
          if((await vault.browserStatus(validBrowser,handle)).status!=='active')return json(401,{status:'session_required'});
          return json(200,data);
        }
        if(result.status!==204)fail();
        if((await vault.browserStatus(validBrowser,handle)).status!=='active')return json(401,{status:'session_required'});
        return json(200,{status:'updated'});
      }catch{return json(503,{status:'unavailable'});}
    }
    if(url.search==='?action=miniapp-launch'){
      if(env.YSUPER_MINIAPP_YMO_ENABLED!=='true')return json(404,{status:'disabled'});
      if(!await emptyPostBody(request))return rejectPost('nonempty-miniapp-launch');
      try{
        const state=await vault.browserStatus(validBrowser,handle);
        if(state.status!=='active')return json(401,{status:'session_required'});
        const material=state.material,wire=totalDeadline(fetcher);
        const user=await profile(wire,material.access,material.sub,material.sid);
        if(!user||(await vault.browserStatus(validBrowser,handle)).status!=='active')return json(401,{status:'session_required'});
        const result=await upstream(wire,ISSUER+'api/mini-apps/ymo/launch',{
          method:'POST',headers:{Authorization:'Bearer '+material.access,Accept:'application/json','Content-Type':'application/json'},body:'{}'
        });
        if(result.status===401||result.status===403)return json(401,{status:'session_required'});
        if(result.status===404)return json(404,{status:'disabled'});
        const data=await boundedJson(result);
        if(Object.keys(data).join(',')!=='next'||data.next!=='https://ymo-fe-user.vercel.app/api/superapp/start')fail();
        if((await vault.browserStatus(validBrowser,handle)).status!=='active')return json(401,{status:'session_required'});
        return json(200,{next:data.next});
      }catch{return json(503,{status:'unavailable'});}
    }
    if(url.search==='?action=miniapp-ymo'){
      if(env.YSUPER_MINIAPP_YMO_ENABLED!=='true')return json(404,{status:'disabled'});
      const input=await readMiniAppInput(request);if(!input)return rejectPost('invalid-miniapp');
      try{
        const state=await vault.browserStatus(validBrowser,handle);
        if(state.status!=='active')return json(401,{status:'session_required'});
        const material=state.material,wire=totalDeadline(fetcher);
        const user=await profile(wire,material.access,material.sub,material.sid);
        if(!user||(await vault.browserStatus(validBrowser,handle)).status!=='active')return json(401,{status:'session_required'});
        const result=await upstream(wire,ISSUER+'api/mini-apps/ymo/authorize',{
          method:'POST',headers:{Authorization:'Bearer '+material.access,Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify(input)
        });
        if(result.status===401||result.status===403)return json(401,{status:'session_required'});
        if(result.status===404)return json(404,{status:'disabled'});
        const callback=callbackFor(await boundedJson(result),input.state);
        if(!callback)fail();
        if((await vault.browserStatus(validBrowser,handle)).status!=='active')return json(401,{status:'session_required'});
        return json(200,{callback});
      }catch{return json(503,{status:'unavailable'});}
    }
    if(url.search==='?action=profile'){
      const input=await profileInput(request);
      if(!input)return rejectPost('invalid-profile');
      try {
        const state=await vault.browserStatus(validBrowser,handle);
        if(state.status!=='active')return json(401,{status:'session_required'});
        const wire=totalDeadline(fetcher), material=state.material;
        // Confirm the cookie maps to the same authenticated subject AND the version displayed.
        const current=await profile(wire,material.access,material.sub,material.sid);
        if(!current)return json(401,{status:'session_required'});
        if(current.version!==input.version)return json(409,{status:'conflict'});
        if((await vault.browserStatus(validBrowser,handle)).status!=='active')return json(401,{status:'session_required'});
        // BE owns authorization, optimistic concurrency and the subject. No subject ever accepted from browser.
        const result=await upstream(wire,ISSUER+'api/v1/me',{
          method:'PATCH',headers:{Authorization:'Bearer '+material.access,Accept:'application/json','Content-Type':'application/json'},
          body:JSON.stringify(input)
        });
        if(result.status===409)return json(409,{status:'conflict'});
        if(result.status===403)return json(403,{status:'forbidden'});
        if(result.status===401)return json(401,{status:'session_required'});
        if(result.status===400)return json(400,{status:'invalid'});
        const updated=await boundedJson(result);
        if(updated.displayName!==input.displayName||!isId(updated.version)||updated.version===input.version)fail();
        // Never expose a stale account or claim success after account switched during request.
        if((await vault.browserStatus(validBrowser,handle)).status!=='active')return json(401,{status:'session_required'});
        return json(200,{status:'updated'});
      }catch{return json(503,{status:'unavailable'});}
    }
    if(!await emptyPostBody(request))return rejectPost('nonempty-or-unreadable-body');
    if(url.search==='?action=start') {
      try {
        // Invalid/duplicate browser cookie fails closed; an absent one bootstraps a fresh opaque handle.
        if(browser===null && (request.headers.get('cookie')||'').split(';').some(v=>v.trim().startsWith(BROWSER+'=')))return rejectPost('browser-cookie');
        if(browser!==null&&!validBrowser)return rejectPost('browser-cookie');
        await metadata(fetcher);
        const bid=validBrowser??random(),tx={state:random(),nonce:random(),verifier:random(),exp:clock()+TX_SECONDS};
        if(!await vault.begin(bid,tx.state))return json(409,{status:'logout_required'});
        // Do not clear an existing session in a late concurrent start response.
        return json(200,{authorize:authUrl(tx,scope)},[cookie(BROWSER,bid,SESSION_MAX),cookie(TX,seal(key,TX,tx),TX_SECONDS)]);
      }catch{return json(503,{status:'unavailable'});}
    }
    if(url.search==='?action=logout') {
      try {
        const status=!validBrowser&&handleValue(handle)?'local_logout_only':await logout(undefined);
        return json(status==='local_logout_only'?503:200,{status},clear);
      }catch{return json(503,{status:'unavailable'});} // DB failure: do not falsely claim local invalidation.
    }
    try {
      const previous=await vault.browserStatus(validBrowser,handle);
      if(previous.status!=='refresh_due')return json(200,{status:previous.status==='active'?'active':previous.status});
      const result=await vault.refresh(handle,async old=>{
        const wire=totalDeadline(fetcher),jwksUri=await metadata(wire),requested=clock();
        const token=await boundedJson(await upstream(wire,ISSUER+'connect/token',{
          method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},
          body:new URLSearchParams({grant_type:'refresh_token',client_id:CLIENT,refresh_token:old.refresh})
        }));
        validateTokens(token,scope);
        let idExpiry=old.deadline;
        if(token.id_token!==undefined) {
          const claims=await identityToken(wire,jwksUri,token.id_token,{nonce:old.nonce},token.access_token,clock(),true);
          if(!exact(claims.sub,old.sub))fail();idExpiry=claims.exp;
        }
        const bound=await providerSession(wire,token.access_token,old.sub,clock());
        if(bound.sid!==old.sid||bound.deadline!==old.deadline)fail();
        const ttl=Math.min(requested+token.expires_in-1,idExpiry,old.deadline)-clock();
        if(ttl<1)fail();
        return {material:{...old,access:token.access_token,refresh:token.refresh_token},accessSeconds:ttl};
      },validBrowser);
      if(result.status==='signed_out') {
        const status=await logout(handle);
        // No Set-Cookie here: a stale refresh response must never erase a newer account's cookie.
        return json(status==='local_logout_only'?503:200,{status});
      }
      return json(result.status==='unavailable'?503:200,{status:result.status});
    }catch{return json(503,{status:'unavailable'});}
  }
  return {auth:request=>handle(request,false),callback:request=>handle(request,true)};
}
