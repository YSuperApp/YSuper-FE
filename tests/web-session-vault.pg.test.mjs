import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createSessionVault, SESSION_MAX } from './fixtures/pg-session-vault.mjs';

// Never connect to real Neon. No external URL, env credentials or provider hostname accepted.
if(process.env.GITHUB_ACTIONS!=='true') throw new Error('Disposable GitHub PostgreSQL fixture required');
const base={host:'127.0.0.1',port:55432,database:'ysuper_session_fixture',ssl:false,connectionTimeoutMillis:3000,query_timeout:5000};
const admin=new pg.Pool({...base,user:'postgres',password:'ci_fixture_owner_not_a_secret'});
const options={...base,user:'ysuper_web_bff',password:'ci_fixture_runtime_not_a_secret'};
const first=new pg.Pool(options), second=new pg.Pool(options);
const key=randomBytes(32).toString('base64url');
const one=createSessionVault({pool:first,key}), two=createSessionVault({pool:second,key});
const TABLE='public."IdentityWebSessions"';
const sub='c74841ac-c2d4-4d70-ad59-833ea564bcde';
const material={access:'synthetic-access-v1',refresh:'synthetic-refresh-v1',sub,nonce:randomBytes(32).toString('base64url')};
const rotated={...material,access:'synthetic-access-v2',refresh:'synthetic-refresh-v2'};
const result={material:rotated,accessSeconds:300};
const digest=handle=>createHash('sha256').update(handle).digest('hex');
const row=async handle=>(await admin.query(`SELECT *, extract(epoch from expires_at-created_at)::int AS ttl FROM ${TABLE} WHERE id_digest=$1`,[digest(handle)])).rows[0];
const due=handle=>admin.query(`UPDATE ${TABLE} SET access_expires_at=clock_timestamp()-interval '1 second' WHERE id_digest=$1`,[digest(handle)]);
const terminal=async handle=>{const r=await row(handle);assert.equal(r.state,'terminal');assert.equal(r.ciphertext,null);assert.equal(r.lease_until,null);};
const latch=()=>{let release;const promise=new Promise(r=>{release=r;});return {promise,release};};

test('real disposable PostgreSQL: least privilege, encrypted opaque sessions and serialized refresh with two independent pools', {timeout:60000}, async t=>{
  t.after(async()=>{await Promise.all([first.end(),second.end(),admin.end()]);});
  await admin.query(`CREATE ROLE ysuper_web_bff LOGIN NOINHERIT PASSWORD 'ci_fixture_runtime_not_a_secret';
    REVOKE CREATE ON SCHEMA public FROM PUBLIC; CREATE TABLE public.private_account_fixture(secret text);`);
  await admin.query(await readFile(new URL('../scripts/web-session-candidate.sql',import.meta.url),'utf8'));
  await t.test('least privilege, no token or identity in handle or database plaintext, restart/read across independent pools',async()=>{
    const h=await one.create(material,600), r=await row(h);
    assert.match(h,/^[A-Za-z0-9_-]{43}$/);assert.equal(r.id_digest,digest(h));assert.notEqual(r.id_digest,h);
    assert.equal(r.ttl,SESSION_MAX);assert.equal(r.state,'active');assert.ok(!r.ciphertext.includes(material.refresh));
    assert.ok(!JSON.stringify(r).includes(sub));assert.equal((await two.inspect(h)).material.refresh,material.refresh);
    assert.deepEqual(await two.inspect(h+'x'),{status:'signed_out'});
    assert.deepEqual(await two.refresh(h,()=>assert.fail('valid access must not refresh')),{status:'active'});
    await assert.rejects(first.query(`DELETE FROM ${TABLE} WHERE id_digest=$1`,[digest(h)]),{code:'42501'});
    await assert.rejects(first.query(`UPDATE ${TABLE} SET expires_at=expires_at WHERE id_digest=$1`,[digest(h)]),{code:'42501'});
    await assert.rejects(first.query('SELECT * FROM public.private_account_fixture'),{code:'42501'});
    await assert.rejects(first.query('CREATE TABLE public.forbidden_fixture(id int)'),{code:'42501'});
    await assert.rejects(one.create(material,901),/Web session operation rejected/);
    assert.deepEqual(await one.terminate(h),{status:'revocation_required',access:material.access});await terminal(h);
    assert.deepEqual(await two.inspect(h),{status:'signed_out'});
  });
  await t.test('two concurrent server instances exchange exactly once, rotate material and version without extending absolute expiry',async()=>{
    const h=await one.create(material,600);const before=await row(h);await due(h);
    assert.deepEqual(await two.inspect(h),{status:'refresh_due'});
    const started=latch(),finish=latch();let calls=0;
    const winner=one.refresh(h,async old=>{calls++;assert.deepEqual(old,material);started.release();await finish.promise;return result;});
    await started.promise;
    try {assert.deepEqual(await two.refresh(h,()=>{calls++;assert.fail('second exchange');}),{status:'refreshing'});}
    finally {finish.release();}
    assert.deepEqual(await winner,{status:'refreshed'});assert.equal(calls,1);
    const after=await row(h);assert.notEqual(after.version,before.version);assert.notEqual(after.ciphertext,before.ciphertext);
    assert.equal(after.expires_at.getTime(),before.expires_at.getTime());assert.deepEqual((await two.inspect(h)).material,rotated);
    assert.deepEqual(await two.refresh(h,()=>assert.fail('stale concurrent request must not rotate again')),{status:'active'});
  });
  await t.test('uncertain exchange, wrong subject or nonrotated token terminalizes; no retry of old token',async()=>{
    for(const exchange of [()=>{throw Error('synthetic network timeout');},()=>({...result,material:{...rotated,sub:'580c5ce2-c402-4408-85c1-8a8de707b3b3'}}),()=>({...result,material:{...rotated,refresh:material.refresh}}),()=>({...result,accessSeconds:901})]){
      const h=await one.create(material,600);await due(h);
      assert.deepEqual(await one.refresh(h,exchange),{status:'signed_out'});await terminal(h);
      assert.deepEqual(await two.refresh(h,()=>assert.fail('replay after unknown exchange')),{status:'signed_out'});
    }
  });
  await t.test('expired lease never retries or resurrects, even if first server later receives success',async()=>{
    const h=await one.create(material,600);await due(h);const started=latch(),finish=latch();
    const pending=one.refresh(h,async()=>{started.release();await finish.promise;return result;});await started.promise;
    try {await admin.query(`UPDATE ${TABLE} SET lease_until=clock_timestamp()-interval '1 second' WHERE id_digest=$1`,[digest(h)]);
      assert.deepEqual(await two.refresh(h,()=>assert.fail('expired lease retry')),{status:'signed_out'});}
    finally {finish.release();}
    assert.deepEqual(await pending,{status:'signed_out'});await terminal(h);
  });
  await t.test('logout wins during refresh, and old opaque handle cannot access a newly created account session',async()=>{
    const h=await one.create(material,600);await due(h);const started=latch(),finish=latch();
    const pending=one.refresh(h,async()=>{started.release();await finish.promise;return result;});await started.promise;
    try {assert.deepEqual(await two.terminate(h),{status:'local_logout_only'});}
    finally {finish.release();}
    assert.deepEqual(await pending,{status:'signed_out'});await terminal(h);
    const newer=await two.create({...material,sub:'580c5ce2-c402-4408-85c1-8a8de707b3b3'},300);
    assert.notEqual(newer,h);assert.deepEqual(await one.inspect(h),{status:'signed_out'});
    assert.notEqual((await one.inspect(newer)).material.sub,sub);
  });
  await t.test('absolute expiry and AEAD copy between rows are rejected; no token leaks from driver errors',async()=>{
    const expired=await one.create(material,300);
    await admin.query(`UPDATE ${TABLE} SET created_at=statement_timestamp()-interval '8 days',expires_at=statement_timestamp()-interval '2 days',access_expires_at=statement_timestamp()-interval '2 days' WHERE id_digest=$1`,[digest(expired)]);
    assert.deepEqual(await two.inspect(expired),{status:'signed_out'});await terminal(expired);
    const a=await one.create(material,300),b=await one.create(material,300);
    await admin.query(`UPDATE ${TABLE} SET ciphertext=(SELECT ciphertext FROM ${TABLE} WHERE id_digest=$1) WHERE id_digest=$2`,[digest(a),digest(b)]);
    await assert.rejects(two.inspect(b),{message:'Web session operation rejected'});
    assert.deepEqual(await two.terminate(b),{status:'local_logout_only'});await terminal(b);
    const failing=createSessionVault({key,pool:{query:()=>{throw Error('fixture secret or SQL');}}});
    await assert.rejects(failing.inspect(a),{message:'Web session operation rejected'});
  });
});
