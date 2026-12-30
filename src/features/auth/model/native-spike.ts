/**
 * Disabled native integration spike. Real app-link association, native OIDC client,
 * development-build AuthSession/Crypto and OS secure storage are Phase 08 prerequisites.
 * No credentials are written by this module, and no runtime screen activates it.
 */
export type NativeConfig = Readonly<{
  issuer: string; clientId: string; redirectUri: string;
  verifiedAppLink: boolean;
}>;
export type NativeTransaction = Readonly<{ state: string; nonce: string; verifier: string; challenge: string }>;
export type NativePorts = {
  /** Platform CSPRNG and vetted S256 PKCE implementation, never Math.random. */
  prepare: () => Promise<NativeTransaction>;
  /** System authentication browser; never embedded WebView or FE web BFF cookie. */
  authorize: (input: { authorizationUrl: string; redirectUri: string }) => Promise<{ type: 'cancel' } | { type: 'success'; url: string }>;
  /** Reviewed OIDC library must validate issuer, audience, signature, nonce, expiry before secure write. */
  exchangeAndStore: (input: { code: string; verifier: string; nonce: string; config: NativeConfig }) => Promise<void>;
  /** OS-backed secure-store clear and provider revocation via reviewed adapter. */
  clear: () => Promise<void>;
};
const b64url43 = /^[A-Za-z0-9_-]{43}$/;
const safe = (url: URL) => url.protocol === 'https:' && !url.username && !url.password && !url.hash;
function requireConfig(config: NativeConfig) {
  const issuer = new URL(config.issuer), redirect = new URL(config.redirectUri);
  if (!config.verifiedAppLink || !safe(issuer) || issuer.pathname !== '/' || issuer.search ||
    issuer.href !== config.issuer || !safe(redirect) || redirect.search || redirect.pathname === '/' ||
    !/^ysuper-native-(android|ios)-dev$/.test(config.clientId) || issuer.hostname !== 'ysuper-be-dev.onrender.com') throw Error('Native client disabled/unverified');
  return { issuer, redirect };
}

export function createNativeSpike(config: NativeConfig, ports: NativePorts) {
  let busy = false;
  async function start() {
    if (busy) return 'busy';
    const { issuer, redirect } = requireConfig(config); // No verified client/link -> no browser, no token request.
    busy = true;
    try {
      const tx = await ports.prepare();
      if (![tx.state, tx.nonce, tx.verifier, tx.challenge].every(x => b64url43.test(x)) ||
          new Set([tx.state, tx.nonce, tx.verifier, tx.challenge]).size !== 4) throw Error('Invalid native protocol transaction');
      const url = new URL('/connect/authorize', issuer);
      url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: redirect.href, response_type: 'code',
        response_mode: 'query', scope: 'openid offline_access profile.read', state: tx.state, nonce: tx.nonce,
        code_challenge: tx.challenge, code_challenge_method: 'S256' }).toString();
      const result = await ports.authorize({ authorizationUrl: url.href, redirectUri: redirect.href });
      if (result.type === 'cancel') return 'cancelled';
      const callback = new URL(result.url);
      if (!safe(callback) || callback.origin !== redirect.origin || callback.pathname !== redirect.pathname ||
        [...callback.searchParams.keys()].some(k => !['code', 'state', 'iss'].includes(k) || callback.searchParams.getAll(k).length !== 1) ||
        callback.searchParams.get('state') !== tx.state ||
        (callback.searchParams.has('iss') && callback.searchParams.get('iss') !== config.issuer)) throw Error('Invalid native callback');
      const code = callback.searchParams.get('code');
      if (!code || code.length > 8192 || !/^[\x21-\x7e]+$/.test(code)) throw Error('Invalid native code');
      await ports.exchangeAndStore({ code, verifier: tx.verifier, nonce: tx.nonce, config });
      return 'stored';
    } catch { await ports.clear(); throw Error('Native auth failed'); }
    finally { busy = false; }
  }
  async function logout() {
    if (busy) return 'busy';
    busy = true;
    try { await ports.clear(); return 'cleared'; }
    finally { busy = false; }
  }
  return { start, logout };
}
