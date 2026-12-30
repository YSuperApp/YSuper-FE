/** Same-origin Web BFF session contract. No access/refresh tokens reach this client. */
export const ISSUER_ORIGIN = 'https://ysuper-be-dev.onrender.com';
export const ACCOUNT_URL = ISSUER_ORIGIN + '/identity/account';
export type Profile = Readonly<{ displayName: string; version: string }>;
export type AuthAction = 'start' | 'logout' | 'refresh';
export type ProfileWriteResult = 'updated' | 'conflict' | 'forbidden' | 'session_required' | 'invalid';
type SessionStatus = 'disabled' | 'signed_out' | 'refresh_due' | 'refreshing' | 'logout_required' | 'login_pending';
export type Session = { status: SessionStatus } | { status: 'signed_in'; profile: Profile };
export type AuthStatus = Session | { status: 'loading' | 'authenticating' | 'unavailable' | 'local_logout_only' | 'unsupported' };
export type AuthSnapshot = AuthStatus & { busy: AuthAction | 'profile' | null; notice: string };
type ActionResult = { status: 'authorize'; url: string } | { status: 'signed_out' | 'local_logout_only' | 'refreshed' | 'active' | 'refreshing' | 'refresh_due' | 'logout_required' | 'login_pending' };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const config = { credentials: 'same-origin', cache: 'no-store', redirect: 'error' } as const;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const reject = (): never => { throw new Error('Session unavailable'); };
export function decodeSession(value: unknown): Session {
  if (!object(value)) return reject();
  if (value.status === 'signed_in' && object(value.profile)) {
    const { displayName, version } = value.profile;
    if (typeof displayName === 'string' && displayName.trim().length > 0 && displayName.length <= 256 &&
      typeof version === 'string' && uuid.test(version)) return { status: 'signed_in', profile: { displayName, version } };
    return reject();
  }
  switch (value.status) {
    case 'disabled': case 'signed_out': case 'refresh_due': case 'refreshing': case 'logout_required': case 'login_pending':
      return { status: value.status };
    default: return reject();
  }
}
export function validateAuthorize(value: unknown): string {
  if (typeof value !== 'string' || value.length > 8192) return reject();
  const url = new URL(value);
  if (url.origin !== ISSUER_ORIGIN || url.pathname !== '/connect/authorize' || url.username || url.password || url.hash) return reject();
  return url.href;
}
export function createWebSessionClient(fetcher: typeof fetch = fetch) {
  async function request(path: string, method: 'GET' | 'POST', signal: AbortSignal, body?: string) {
    if (signal.aborted) return reject();
    const controller = new AbortController();
    let stop: () => void = () => {};
    const cancelled = new Promise<never>((_, fail) => { stop = () => { controller.abort(); fail(new Error('Session unavailable')); }; });
    signal.addEventListener('abort', stop, { once: true });
    const timer = setTimeout(stop, method === 'GET' ? 18000 : 45000);
    try {
      return await Promise.race([(async () => {
        const response = await fetcher(path, { ...config, method, signal: controller.signal,
          headers: { Accept: 'application/json', ...(method === 'POST' ? { 'X-YSUPER-BFF': '1' } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body });
        if (response.status === 404 && method === 'GET') return { code: 404, value: { status: 'disabled' } };
        if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) return reject();
        const text = await response.text();
        if (text.length > 16384 || controller.signal.aborted) return reject();
        return { code: response.status, value: JSON.parse(text) as unknown };
      })(), cancelled]);
    } finally { clearTimeout(timer); signal.removeEventListener('abort', stop); }
  }
  return {
    async read(signal: AbortSignal): Promise<Session> {
      const r = await request('/api/auth', 'GET', signal);
      if (r.code === 404) return { status: 'disabled' };
      if (r.code === 401 || r.code === 403) return { status: 'logout_required' };
      if (r.code !== 200) return reject();
      return decodeSession(r.value);
    },
    async writeProfile(profile: Profile, signal: AbortSignal): Promise<ProfileWriteResult> {
      const r = await request('/api/auth?action=profile', 'POST', signal, JSON.stringify({displayName:profile.displayName,version:profile.version}));
      if (!object(r.value)) return reject();
      if (r.code === 200 && r.value.status === 'updated') return 'updated';
      if (r.code === 409 && r.value.status === 'conflict') return 'conflict';
      if (r.code === 403 && r.value.status === 'forbidden') return 'forbidden';
      if (r.code === 401 && r.value.status === 'session_required') return 'session_required';
      if (r.code === 400 && r.value.status === 'invalid') return 'invalid';
      return reject();
    },
    async action(kind: AuthAction, signal: AbortSignal): Promise<ActionResult> {
      const r = await request('/api/auth?action=' + kind, 'POST', signal);
      if (!object(r.value)) return reject();
      if (kind === 'start') {
        if (r.code === 409 && r.value.status === 'logout_required') return { status: 'logout_required' };
        if (r.code !== 200) return reject();
        return { status: 'authorize', url: validateAuthorize(r.value.authorize) };
      }
      if (r.value.status === 'local_logout_only' && r.code === 503) return { status: 'local_logout_only' };
      if (r.code !== 200) return reject();
      switch (r.value.status) {
        case 'signed_out': case 'refreshed': case 'active': case 'refreshing': case 'refresh_due': case 'logout_required': case 'login_pending':
          return { status: r.value.status };
        default: return reject();
      }
    },
  };
}
export type SessionClient = ReturnType<typeof createWebSessionClient>;
