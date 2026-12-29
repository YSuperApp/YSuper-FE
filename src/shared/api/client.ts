/** Public API transport for the foundation phase. No identity or credentials are stored here. */
export type ApiErrorKind = 'configuration' | 'network' | 'timeout' | 'cancelled' | 'http' | 'invalid-response';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;

  constructor(kind: ApiErrorKind, status?: number) {
    super(kind);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}

export type ApplicationInfo = Readonly<{ name: string; version: string }>;
type Decoder<T> = (value: unknown) => T;
type ClientOptions = {
  allowLocalHttp?: boolean;
  timeoutMs?: number;
  fetcher?: typeof fetch;
};

export function parseApiOrigin(value: string | undefined, allowLocalHttp = false): string {
  if (!value || value !== value.trim()) throw new ApiError('configuration');
  let url: URL;
  try { url = new URL(value); } catch { throw new ApiError('configuration'); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(allowLocalHttp && local && url.protocol === 'http:')) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      (value !== url.origin && value !== url.origin + '/')) {
    throw new ApiError('configuration');
  }
  return url.origin;
}

export function decodeApplicationInfo(value: unknown): ApplicationInfo {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ApiError('invalid-response');
  const { name, version } = value as Record<string, unknown>;
  if (typeof name !== 'string' || name !== 'YSuper' || typeof version !== 'string' ||
      !/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(version) || version.length > 64) {
    throw new ApiError('invalid-response');
  }
  return { name, version };
}

export function createPublicApiClient(baseUrl: string | undefined, options: ClientOptions = {}) {
  const origin = parseApiOrigin(baseUrl, options.allowLocalHttp);
  const timeoutMs = options.timeoutMs ?? 12000;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) throw new ApiError('configuration');
  const requestFetch = options.fetcher ?? fetch;

  async function get<T>(path: string, decode: Decoder<T>, signal?: AbortSignal): Promise<T> {
    // Only explicit same-origin API paths; no arbitrary URL, query-token or cross-origin redirect.
    if (!/^\/(?!\/)[A-Za-z0-9/_-]+$/.test(path)) throw new ApiError('configuration');
    if (signal?.aborted) throw new ApiError('cancelled');
    const controller = new AbortController();
    let interruption: ApiErrorKind = 'cancelled';
    let rejectStop: (error: ApiError) => void = () => {};
    const stop = new Promise<never>((_, reject) => { rejectStop = reject; });
    const interrupt = (kind: ApiErrorKind) => {
      interruption = kind;
      controller.abort();
      rejectStop(new ApiError(kind));
    };
    const cancel = () => interrupt('cancelled');
    signal?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(() => interrupt('timeout'), timeoutMs);

    async function attempt(): Promise<T> {
      for (let index = 0; index < 2; index++) {
        if (controller.signal.aborted) throw new ApiError(interruption);
        let response: Response;
        try {
          response = await requestFetch(origin + path, {
            method: 'GET', headers: { Accept: 'application/json' },
            credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal,
          });
        } catch {
          if (controller.signal.aborted) throw new ApiError(interruption);
          if (index === 0) continue;
          throw new ApiError('network');
        }
        if (!response.ok) {
          if (index === 0 && [502, 503, 504].includes(response.status)) continue;
          throw new ApiError('http', response.status);
        }
        try {
          const value: unknown = await response.json();
          if (controller.signal.aborted) throw new ApiError(interruption);
          return decode(value);
        } catch {
          if (controller.signal.aborted) throw new ApiError(interruption);
          throw new ApiError('invalid-response');
        }
      }
      throw new ApiError('network');
    }

    try {
      return await Promise.race([attempt(), stop]);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }

  return Object.freeze({
    get,
    getInfo: (signal?: AbortSignal) => get('/api/v1/info', decodeApplicationInfo, signal),
  });
}
