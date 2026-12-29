// DEV candidate, server-only. Not called by deployed BFF routes until the owner-approved release gates pass.
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';

export const SESSION_MAX = 7 * 24 * 60 * 60;
export const ACCESS_MAX = 900;
const LEASE_SECONDS = 45;
const TABLE = 'public."IdentityWebSessions"';
const context = 'ysuper-bff-session-v1|https://ysuper-fe-dev.vercel.app|https://ysuper-be-dev.onrender.com/|ysuper-web-dev|';
const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const b64 = /^[A-Za-z0-9_-]+$/;
const token = value => typeof value === 'string' && value.length > 0 && value.length <= 8192 && /^[\x21-\x7e]+$/.test(value);
const canonical = (value, size) => typeof value === 'string' && b64.test(value) && Buffer.from(value,'base64url').length === size && Buffer.from(value,'base64url').toString('base64url') === value;
const digest = handle => canonical(handle,32) ? createHash('sha256').update(handle).digest('hex') : null;
const bad = () => { throw new Error('Web session operation rejected'); };
function material(v) {
  if (!v || !token(v.access) || !token(v.refresh) || v.access === v.refresh || !guid.test(v.sub) || typeof v.sub !== 'string' || !canonical(v.nonce,32)) bad();
  return {access:v.access,refresh:v.refresh,sub:v.sub,nonce:v.nonce};
}
function lifetime(value) { if (!Number.isInteger(value) || value < 1 || value > ACCESS_MAX) bad(); return value; }
function seal(key,id,version,value) {
  const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(Buffer.from(context+id+'|'+version));
  const encrypted=Buffer.concat([cipher.update(JSON.stringify(material(value)),'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64url');
}
function unseal(key,row) {
  try {
    if (typeof row.ciphertext !== 'string' || row.ciphertext.length > 32768 || !b64.test(row.ciphertext)) bad();
    const raw=Buffer.from(row.ciphertext,'base64url');
    if(raw.length<29 || raw.toString('base64url')!==row.ciphertext) bad();
    const decipher=createDecipheriv('aes-256-gcm',key,raw.subarray(0,12));
    decipher.setAAD(Buffer.from(context+row.id_digest+'|'+row.version));
    decipher.setAuthTag(raw.subarray(12,28));
    return material(JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)),decipher.final()]).toString('utf8')));
  } catch { return bad(); }
}

/** Each query is an autocommitted statement. Database time governs leases/expiry, not an instance clock.
 * Query errors are intentionally generic; callers must not log DB parameters, upstream bodies or crypto errors. */
export function createSessionVault({pool,key}) {
  if (!pool || typeof pool.query !== 'function' || !canonical(key,32)) bad();
  const encryptionKey=Buffer.from(key,'base64url');
  async function query(sql,params) {
    try { return (await pool.query(sql,params)).rows; } catch { return bad(); }
  }
  async function create(value,accessSeconds) {
    const handle=randomBytes(32).toString('base64url'), id=digest(handle), version=randomUUID();
    const ciphertext=seal(encryptionKey,id,version,value);
    await query(`INSERT INTO ${TABLE} (id_digest,version,expires_at,access_expires_at,state,ciphertext)
      SELECT $1,$2,t+($4::int*interval '1 second'),t+($5::int*interval '1 second'),'active',$3
      FROM (SELECT statement_timestamp() t) clock`,[id,version,ciphertext,SESSION_MAX,lifetime(accessSeconds)]);
    return handle; // the only value permitted in the __Host cookie, never a token or subject
  }
  async function expire(id) {
    await query(`UPDATE ${TABLE} SET state='terminal',ciphertext=NULL,lease_until=NULL
      WHERE id_digest=$1 AND state <> 'terminal' AND (expires_at<=clock_timestamp() OR
      (state='refreshing' AND lease_until<=clock_timestamp()))`,[id]);
  }
  async function inspect(handle) {
    const id=digest(handle); if(!id)return {status:'signed_out'};
    await expire(id);
    const [row]=await query(`SELECT id_digest,version,ciphertext,state,access_expires_at>clock_timestamp() AS access_valid
      FROM ${TABLE} WHERE id_digest=$1 AND expires_at>clock_timestamp()`,[id]);
    if(!row || row.state==='terminal')return {status:'signed_out'};
    if(row.state==='refreshing')return {status:'refreshing'};
    if(!row.access_valid)return {status:'refresh_due'};
    // Server-only; a route must never serialize this return value to the browser.
    return {status:'active',material:unseal(encryptionKey,row)};
  }
  async function terminate(handle) {
    const id=digest(handle);if(!id)return {status:'signed_out'};
    // Serialize with claim/completion. Retain previous ciphertext only in the statement's private result.
    const [row]=await query(`WITH previous AS MATERIALIZED (SELECT id_digest,version,state,ciphertext,
      expires_at>clock_timestamp() AND access_expires_at>clock_timestamp() AS access_valid
      FROM ${TABLE} WHERE id_digest=$1 AND state<>'terminal' FOR UPDATE),
      cleared AS (UPDATE ${TABLE} s SET state='terminal',ciphertext=NULL,lease_until=NULL
      FROM previous p WHERE s.id_digest=p.id_digest RETURNING s.id_digest)
      SELECT p.* FROM previous p JOIN cleared c USING(id_digest)`,[id]);
    if(!row)return {status:'signed_out'};
    // An in-flight refresh or expired access token is not evidence of upstream revocation.
    if(row.state!=='active' || !row.access_valid)return {status:'local_logout_only'};
    try {return {status:'revocation_required',access:unseal(encryptionKey,row).access};}
    catch {return {status:'local_logout_only'};}
  }
  /** exchange must validate fixed issuer/client/scope and fresh token response, including subject and nonce.
   * Call only after trusted same-origin POST. Never retry an uncertain exchange, including after lease expiry. */
  async function refresh(handle,exchange) {
    const id=digest(handle);if(!id)return {status:'signed_out'};
    await expire(id);
    const [claimed]=await query(`UPDATE ${TABLE} SET state='refreshing',
      lease_until=LEAST(expires_at,clock_timestamp()+($2::int*interval '1 second'))
      WHERE id_digest=$1 AND state='active' AND access_expires_at<=clock_timestamp()
      AND expires_at>clock_timestamp() RETURNING id_digest,version,ciphertext`,[id,LEASE_SECONDS]);
    if(!claimed) {
      // Never return server material to the refresh response.
      const result=await inspect(handle);return {status:result.status};
    }
    const abandon=()=>query(`UPDATE ${TABLE} SET state='terminal',ciphertext=NULL,lease_until=NULL
      WHERE id_digest=$1 AND version=$2 AND state='refreshing'`,[id,claimed.version]);
    try {
      const old=unseal(encryptionKey,claimed);
      const answer=await exchange({...old});
      const next=material(answer?.material), ttl=lifetime(answer?.accessSeconds);
      if(next.sub!==old.sub || next.nonce!==old.nonce || next.refresh===old.refresh || next.access===old.access) bad();
      const version=randomUUID(), ciphertext=seal(encryptionKey,id,version,next);
      const rows=await query(`UPDATE ${TABLE} SET version=$3,ciphertext=$4,state='active',lease_until=NULL,
        access_expires_at=LEAST(expires_at,clock_timestamp()+($5::int*interval '1 second'))
        WHERE id_digest=$1 AND version=$2 AND state='refreshing' AND lease_until>clock_timestamp()
        AND expires_at>clock_timestamp() RETURNING id_digest`,[id,claimed.version,version,ciphertext,ttl]);
      if(rows.length===1)return {status:'refreshed'};
      await abandon();return {status:'signed_out'};
    } catch {
      // Even if cleanup fails, the committed lease makes the old token non-retryable; expiry is terminal.
      try {await abandon();} catch {return {status:'unavailable'};}
      return {status:'signed_out'};
    }
  }
  return {create,inspect,refresh,terminate};
}
