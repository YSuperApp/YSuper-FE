// DEV-only, server-side. Never import this module in Expo client code.
import { createCipheriv, createDecipheriv, createHash, createPublicKey, randomBytes, timingSafeEqual, verify } from 'node:crypto';

export const FE_ORIGIN = 'https://ysuper-fe-dev.vercel.app';
export const ISSUER = 'https://ysuper-be-dev.onrender.com/';
export const CLIENT = 'ysuper-web-dev';
export const CALLBACK = FE_ORIGIN + '/api/auth-callback';
export const SCOPE = 'openid profile.read';
const TX = '__Host-ysuper-oidc-tx';
const SESSION = '__Host-ysuper-web-session';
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
  return name + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=' + (name === TX ? 'Lax' : 'Strict') + '; Max-Age=' + age;
}
function readCookie(request, name) {
  const values = (request.headers.get('cookie') || '').split(';').map(x => x.trim()).filter(x => x.startsWith(name + '='));
  if (values.length !== 1) return null;
  const value = values[0].slice(name.length + 1);
  return value.length <= maxCookie ? value : null;
}
function config(env) {
  if (env.YSUPER_BFF_ENABLED !== 'true') return null;
  // Only a manually reviewed server secret, no origin/issuer/client from env or request.
  const key = env.YSUPER_BFF_COOKIE_KEY;
  if (!validB64(key) || Buffer.from(key, 'base64url').length !== 32) fail();
  return Buffer.from(key, 'base64url');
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
        data.exp > now + (name === TX ? TX_SECONDS : ACCESS_MAX)) return null;
    if (name === TX && ![data.state, data.nonce, data.verifier].every(v => validB64(v) && v.length === 43)) return null;
    if (name === SESSION && (!isId(data.sub) || !tokenString(data.access))) return null;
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
async function identityToken(fetcher, jwksUri, value, tx, access, now) {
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
      !exact(claims.nonce, tx.nonce) ||
      (claims.at_hash !== undefined && !exact(claims.at_hash, encode(hash(access).subarray(0, 16))))) fail();
  return claims;
}
async function profile(fetcher, access, subject) {
  const response = await upstream(fetcher, ISSUER + 'api/v1/me', { headers:{ Authorization:'Bearer ' + access, Accept:'application/json' } });
  if (response.status === 401 || response.status === 403) return null;
  const user = await boundedJson(response);
  if (!exact(user.subject, subject) || typeof user.displayName !== 'string' || user.displayName.length > 256 || !isId(user.version)) fail();
  return { displayName:user.displayName, version:user.version }; // no session ID, subject, token, or arbitrary upstream fields.
}
function authUrl(tx) {
  const url = new URL(ISSUER + 'connect/authorize');
  url.search = new URLSearchParams({ client_id:CLIENT, redirect_uri:CALLBACK, response_type:'code', response_mode:'query',
    scope:SCOPE, state:tx.state, nonce:tx.nonce, code_challenge:encode(hash(tx.verifier)), code_challenge_method:'S256' }).toString();
  return url.href;
}
function sameOriginPost(request) {
  return request.headers.get('origin') === FE_ORIGIN && request.headers.get('x-ysuper-bff') === '1' &&
    (!request.headers.has('sec-fetch-site') || request.headers.get('sec-fetch-site') === 'same-origin');
}
// Dependency injection only for isolated tests. Real handlers use defaults.
export function makeBff({env=process.env, fetcher=globalThis.fetch, clock=seconds}={}) {
  async function handle(request, callback) {
    let key;
    try { key = config(env); } catch { return json(503,{status:'unavailable'}); }
    if (!key) return json(404,{status:'disabled'});
    const url = new URL(request.url);
    if (url.origin !== FE_ORIGIN || url.pathname !== (callback ? '/api/auth-callback' : '/api/auth')) return json(404,{status:'disabled'});
    const now = clock();
    if (callback) {
      if (request.method !== 'GET') return json(405,{status:'method_not_allowed'});
      const tx = open(key, TX, readCookie(request, TX), now);
      const allowed = new Set(['code','state','error','error_description','error_uri','iss']);
      if (!tx || url.search.length > 12000 || [...url.searchParams.keys()].some(k => !allowed.has(k) || url.searchParams.getAll(k).length !== 1) ||
          !exact(url.searchParams.get('state'), tx.state)) return redirect('failed');
      const clear = [cookie(TX,'',0)];
      if (url.searchParams.has('iss') && url.searchParams.get('iss') !== ISSUER) return redirect('failed',clear);
      if (url.searchParams.has('error')) return redirect(url.searchParams.get('error') === 'access_denied' && !url.searchParams.has('code') ? 'denied' : 'failed',clear);
      const code = url.searchParams.get('code');
      if (!tokenString(code) || open(key,SESSION,readCookie(request,SESSION),now)) return redirect('failed',clear);
      try {
        const jwksUri = await metadata(fetcher);
        const token = await boundedJson(await upstream(fetcher,ISSUER+'connect/token',{
          method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},
          body:new URLSearchParams({grant_type:'authorization_code',client_id:CLIENT,redirect_uri:CALLBACK,code,code_verifier:tx.verifier})
        }));
        if (!tokenString(token.access_token) || typeof token.token_type !== 'string' || token.token_type.toLowerCase() !== 'bearer' ||
            !Number.isSafeInteger(token.expires_in) || token.expires_in <= 0 || token.expires_in > ACCESS_MAX ||
            token.refresh_token !== undefined || (token.scope !== undefined &&
              (typeof token.scope !== 'string' || token.scope.split(' ').sort().join(' ') !== SCOPE.split(' ').sort().join(' ')))) fail();
        const current = clock();
        const claims = await identityToken(fetcher,jwksUri,token.id_token,tx,token.access_token,current);
        if (!await profile(fetcher,token.access_token,claims.sub)) fail();
        const exp = Math.min(claims.exp,now+token.expires_in);
        const ttl = exp-clock();
        if (ttl <= 0) fail();
        return redirect('',[...clear,cookie(SESSION,seal(key,SESSION,{access:token.access_token,sub:claims.sub,exp}),ttl)]);
      } catch { return redirect('failed',clear); } // no upstream detail, no retry of used authorization code.
    }
    if (request.method==='GET' && !url.search) {
      const session=open(key,SESSION,readCookie(request,SESSION),now);
      if (!session) return json(200,{status:'signed_out'},[cookie(SESSION,'',0)]);
      try {
        const user=await profile(fetcher,session.access,session.sub);
        return user?json(200,{status:'signed_in',profile:user}):json(200,{status:'signed_out'},[cookie(SESSION,'',0)]);
      } catch { return json(503,{status:'unavailable'}); }
    }
    if (request.method!=='POST' || !sameOriginPost(request) || (url.search!=='?action=start' && url.search!=='?action=logout'))
      return json(400,{status:'rejected'});
    // No request body or caller-provided return URL, issuer, token, identity, scope or action parameters.
    if (request.body !== null) return json(400,{status:'rejected'});
    const session=open(key,SESSION,readCookie(request,SESSION),now);
    if (url.search==='?action=start') {
      if (session) return json(409,{status:'already_signed_in'});
      try {
        await metadata(fetcher); // fail closed when discovery/HTTPS is not ready.
        const tx={state:random(),nonce:random(),verifier:random(),exp:clock()+TX_SECONDS};
        return json(200,{authorize:authUrl(tx)},[cookie(TX,seal(key,TX,tx),TX_SECONDS),cookie(SESSION,'',0)]);
      } catch { return json(503,{status:'unavailable'}); }
    }
    const clear=[cookie(SESSION,'',0),cookie(TX,'',0)];
    if (!session) return json(200,{status:'signed_out'},clear);
    try {
      const response=await upstream(fetcher,ISSUER+'api/v1/me/logout',{method:'POST',headers:{Authorization:'Bearer '+session.access}});
      if (response.status===204) return json(200,{status:'signed_out'},clear);
      if (response.status===401) return json(200,{status:'signed_out'},clear);
    } catch { /* Explicitly report uncertain server revocation; do not retry. */ }
    return json(503,{status:'local_logout_only'},clear);
  }
  return {auth:request=>handle(request,false),callback:request=>handle(request,true)};
}
