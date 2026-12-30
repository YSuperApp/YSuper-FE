import assert from 'node:assert/strict';
import test from 'node:test';
import { createWebSessionClient, decodeSession, validateAuthorize } from '../src/features/auth/model/web-session.ts';
import { createSessionController } from '../src/features/auth/model/session-controller.ts';

const version = '12345678-1234-1234-1234-123456789abc';
const signed = displayName => ({ status: 'signed_in', profile: { displayName, version } });
const response = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const opaqueSignal = () => new AbortController().signal;
function deferred() { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; }

test('strict BFF session decoder: never surfaces arbitrary/token fields and rejects invalid account payload', () => {
  assert.deepEqual(decodeSession({ ...signed('Account A'), access_token: 'fixture-token' }), signed('Account A'));
  for (const bad of [null, {}, { status: 'signed_in', profile: { displayName: '', version } }, { status: 'signed_in', profile: { displayName: 'A', version: 'wrong' } }, { status: 'admin' }]) assert.throws(() => decodeSession(bad));
  for (const url of ['https://wrong.invalid/connect/authorize', 'https://ysuper-be-dev.onrender.com/other', 'https://u:p@ysuper-be-dev.onrender.com/connect/authorize', 'https://ysuper-be-dev.onrender.com/connect/authorize#x']) assert.throws(() => validateAuthorize(url));
});
test('private transport fixed same-origin, no tokens, no retry on mutation, explicit local-only result', async () => {
  const seen = [];
  const api = createWebSessionClient(async (path, options) => {
    seen.push([path, options]); return path.includes('logout') ? response({ status: 'local_logout_only' }, 503) : response(signed('A'));
  });
  assert.deepEqual(await api.read(opaqueSignal()), signed('A'));
  assert.deepEqual(await api.action('logout', opaqueSignal()), { status: 'local_logout_only' });
  assert.equal(seen.length, 2);
  for (const [, options] of seen) { assert.equal(options.credentials, 'same-origin'); assert.equal(options.cache, 'no-store'); assert.equal(options.redirect, 'error'); assert.equal(options.headers.Authorization, undefined); }
  assert.equal(seen[0][0], '/api/auth'); assert.equal(seen[1][0], '/api/auth?action=logout'); assert.equal(seen[1][1].headers['X-YSUPER-BFF'], '1'); assert.equal(seen[1][1].body, undefined);
  let calls = 0;
  const failed = createWebSessionClient(async () => { calls++; throw Error('fixture outage'); });
  await assert.rejects(failed.action('refresh', opaqueSignal())); assert.equal(calls, 1);
});
test('read abort and logout double-submit, no stale previous account on delayed responses', async () => {
  const early = deferred(), logout = deferred(), later = deferred();
  let reads = 0, actions = 0, changes = 0;
  const controller = createSessionController({
    read: async () => ++reads === 1 ? signed('A') : reads === 2 ? early.promise : later.promise,
    action: async () => { actions++; return logout.promise; },
  }, () => {}, () => { changes++; });
  await controller.read(); assert.deepEqual(controller.getSnapshot().profile, signed('A').profile);
  const pending = controller.read(); assert.equal(controller.getSnapshot().status, 'loading'); assert.equal('profile' in controller.getSnapshot(), false);
  controller.invalidate(); // Supersede a prior account read, as on a peer tab or BFCache restore.
  early.resolve(signed('A')); await pending;
  assert.equal('profile' in controller.getSnapshot(), false);
  later.resolve(signed('B')); await new Promise(resolve => setImmediate(resolve));
  assert.equal(controller.getSnapshot().profile.displayName, 'B');
  const first = controller.action('logout'); const duplicate = controller.action('logout');
  assert.equal('profile' in controller.getSnapshot(), false);
  await duplicate; assert.equal(actions, 1);
  logout.resolve({ status: 'signed_out' }); await first;
  assert.equal(controller.getSnapshot().status, 'signed_out'); assert.equal(changes, 1);
});
test('refresh only when due, one request then revalidate; unavailable result clears profile', async () => {
  let reads = 0, refresh = 0;
  const controller = createSessionController({ read: async () => {
    reads++; if (reads === 1) return { status: 'refresh_due' }; if (reads === 2) return signed('A'); throw Error('fixture outage');
  }, action: async kind => { assert.equal(kind, 'refresh'); refresh++; return { status: 'refreshed' }; } }, () => {}, () => {});
  await controller.action('refresh'); assert.equal(refresh, 0);
  await controller.read(); await controller.action('refresh'); assert.equal(refresh, 1);
  assert.equal(controller.getSnapshot().profile.displayName, 'A');
  await controller.read(); assert.equal(controller.getSnapshot().status, 'unavailable'); assert.equal('profile' in controller.getSnapshot(), false);
});
test('native remains explicitly unavailable until a reviewed native client and secure platform adapter are supplied', async () => {
  let calls = 0;
  const controller = createSessionController({ read: async () => { calls++; return signed('A'); }, action: async () => { calls++; return {status:'signed_out'}; } }, () => {}, () => {}, true);
  await controller.read(); await controller.action('start');
  assert.equal(calls, 0); assert.equal(controller.getSnapshot().status, 'unsupported');
});

test('profile save uses only current version and explicit same-origin write, never retries', async () => {
  const calls=[];const client=createWebSessionClient(async (path,options)=>{
    calls.push([path,options]);return response({status:'updated'});
  });
  assert.equal(await client.writeProfile({displayName:'New name',version},opaqueSignal()),'updated');
  assert.equal(calls[0][0],'/api/auth?action=profile');
  assert.deepEqual(JSON.parse(calls[0][1].body),{displayName:'New name',version});
  assert.equal(calls[0][1].headers['X-YSUPER-BFF'],'1');
  let writes=0, reads=0;const pending=deferred();
  const controller=createSessionController({read:async()=>signed(++reads===1?'A':'New name'),writeProfile:async()=>{writes++;return pending.promise;},action:async()=>({status:'signed_out'})},()=>{},()=>{});
  await controller.read();await controller.writeProfile({displayName:'Wrong',version:'stale'});assert.equal(writes,0);
  const first=controller.writeProfile({displayName:'New name',version});await controller.writeProfile({displayName:'New name',version});
  assert.equal(writes,1);assert.equal('profile' in controller.getSnapshot(),false);
  pending.resolve('updated');await first;assert.equal(controller.getSnapshot().profile.displayName,'New name');
});
