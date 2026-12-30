import assert from 'node:assert/strict';
import test from 'node:test';
import { createNativeSpike } from '../src/features/auth/model/native-spike.ts';
const config = { issuer: 'https://ysuper-be-dev.onrender.com/', clientId: 'ysuper-native-android-dev', redirectUri: 'https://native.example.invalid/auth/callback', verifiedAppLink: true };
const tx = Object.fromEntries(['state','nonce','verifier','challenge'].map((k,i) => [k, String.fromCharCode(65+i).repeat(43)]));
function fixture(callback) {
  let opened = 0, exchanged = 0, cleared = 0;
  const ports = {
    prepare: async () => tx,
    authorize: async ({ authorizationUrl, redirectUri }) => {
      opened++;
      const u = new URL(authorizationUrl);
      assert.equal(u.origin, new URL(config.issuer).origin);
      assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
      assert.equal(u.searchParams.get('code_challenge'), tx.challenge);
      assert.equal(u.searchParams.has('code_verifier'), false);
      return { type: 'success', url: callback(redirectUri) };
    },
    exchangeAndStore: async ({ verifier, nonce }) => { exchanged++; assert.equal(verifier, tx.verifier); assert.equal(nonce, tx.nonce); },
    clear: async () => { cleared++; },
  };
  return { ports, counts: () => ({opened, exchanged, cleared}) };
}
test('unverified native association fails closed without opening a browser; valid fixture calls a secure exchange port', async () => {
  const f = fixture(uri => uri + '?code=fixture&state=' + tx.state);
  await assert.rejects(createNativeSpike({...config, verifiedAppLink:false},f.ports).start());
  assert.deepEqual(f.counts(),{opened:0,exchanged:0,cleared:0});
  const adapter = createNativeSpike(config, f.ports);
  assert.equal(await adapter.start(),'stored'); assert.equal(await adapter.logout(),'cleared');
  assert.deepEqual(f.counts(),{opened:1,exchanged:1,cleared:1});
});
test('wrong callback origin/state or duplicate code never reaches exchange/storage, clears fixture port', async () => {
  for (const endpoint of [
    'https://wrong.invalid/auth/callback?code=x&state='+tx.state,
    config.redirectUri+'?code=x&state=wrong',
    config.redirectUri+'?code=x&code=y&state='+tx.state,
  ]) {
    const f = fixture(() => endpoint);
    await assert.rejects(createNativeSpike(config,f.ports).start());
    assert.deepEqual(f.counts(),{opened:1,exchanged:0,cleared:1});
  }
});
