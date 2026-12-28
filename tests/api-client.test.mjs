import assert from 'node:assert/strict';
import test from 'node:test';
import { createPublicApiClient, decodeApplicationInfo, parseApiOrigin } from '../src/services/api/client.ts';

const response = (body, status = 200) => new Response(JSON.stringify(body), { status });
const valid = { name: 'YSuper', version: '1.0.0' };
const isKind = kind => error => error.kind === kind;

test('configuration is explicit, strict and HTTPS except local development', () => {
  assert.equal(parseApiOrigin('https://api.example.invalid/'), 'https://api.example.invalid');
  assert.equal(parseApiOrigin('http://localhost:5297', true), 'http://localhost:5297');
  for (const value of [undefined, '', 'http://example.invalid', 'https://user:secret@example.invalid', 'https://example.invalid/path', 'https://example.invalid?x=y', 'https://example.invalid/#x', ' https://example.invalid', 'https://example.invalid/../', 'http://localhost:5297']) {
    assert.throws(() => parseApiOrigin(value), isKind('configuration'));
  }
});

test('public info calls fixed origin with no cookies or redirects and validates shape', async () => {
  const client = createPublicApiClient('https://api.example.invalid', { fetcher: async (url, init) => {
    assert.equal(url, 'https://api.example.invalid/api/v1/info');
    assert.equal(init.method, 'GET');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.redirect, 'error');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.headers.Authorization, undefined);
    return response(valid);
  } });
  assert.deepEqual(await client.getInfo(), valid);
});

test('untrusted paths cannot escape the configured origin', async () => {
  const client = createPublicApiClient('https://api.example.invalid', { fetcher: async () => assert.fail('must not fetch') });
  for (const path of ['https://other.invalid/a', '//other.invalid/a', '/\\other.invalid', '/../info', '/api?token=xxx']) {
    await assert.rejects(client.get(path, decodeApplicationInfo), isKind('configuration'));
  }
});

test('malformed DTO and malformed JSON fail safely', async () => {
  for (const value of [null, [], {}, { name: 'Other', version: '1.0.0' }, { name: 'YSuper', version: '<script>' }]) {
    assert.throws(() => decodeApplicationInfo(value), isKind('invalid-response'));
  }
  const client = createPublicApiClient('https://api.example.invalid', { fetcher: async () => new Response('not json') });
  await assert.rejects(client.getInfo(), isKind('invalid-response'));
});

test('transient errors retry at most once; authorization and rate limit do not retry', async () => {
  let attempts = 0;
  let client = createPublicApiClient('https://api.example.invalid', { fetcher: async () => ++attempts === 1 ? response({}, 503) : response(valid) });
  assert.deepEqual(await client.getInfo(), valid);
  assert.equal(attempts, 2);
  attempts = 0;
  client = createPublicApiClient('https://api.example.invalid', { fetcher: async () => { attempts++; return response({}, 503); } });
  await assert.rejects(client.getInfo(), err => err.kind === 'http' && err.status === 503);
  assert.equal(attempts, 2);
  for (const status of [400, 401, 403, 429]) {
    attempts = 0;
    client = createPublicApiClient('https://api.example.invalid', { fetcher: async () => { attempts++; return response({}, status); } });
    await assert.rejects(client.getInfo(), err => err.kind === 'http' && err.status === status);
    assert.equal(attempts, 1);
  }
});

test('whole-request deadline and cancellation work even with an uncooperative transport', async () => {
  const fetcher = () => new Promise(() => {});
  const client = createPublicApiClient('https://api.example.invalid', { fetcher, timeoutMs: 20 });
  await assert.rejects(client.getInfo(), isKind('timeout'));
  const abort = new AbortController();
  const pending = client.getInfo(abort.signal);
  abort.abort();
  await assert.rejects(pending, isKind('cancelled'));
  await assert.rejects(client.getInfo(abort.signal), isKind('cancelled'));
});

test('network failure is generic and bounded', async () => {
  let attempts = 0;
  const client = createPublicApiClient('https://api.example.invalid', { fetcher: async () => { attempts++; throw new Error('secret internal error'); } });
  await assert.rejects(client.getInfo(), err => err.kind === 'network' && !err.message.includes('secret'));
  assert.equal(attempts, 2);
});

test('real local HTTP fixture returns the contract and does not send credentials', async () => {
  const { createServer } = await import('node:http');
  const server = createServer((req, res) => {
    if (req.url !== '/api/v1/info' || req.headers.authorization || req.headers.cookie) {
      res.writeHead(400).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(valid));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const client = createPublicApiClient(`http://127.0.0.1:${server.address().port}`, { allowLocalHttp: true });
    assert.deepEqual(await client.getInfo(), valid);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
