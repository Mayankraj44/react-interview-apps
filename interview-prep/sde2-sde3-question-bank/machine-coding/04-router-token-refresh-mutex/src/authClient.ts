// Authenticated fetch with a single-flight token refresh:
// N requests that hit 401 at the same time cause exactly ONE /auth/refresh, then all N retry once.

export type User = { id: string; name: string };
export type Session = { accessToken: string; refreshToken: string; user: User };
type FetchLike = (path: string, init?: RequestInit) => Promise<Response>;

export class AuthRequiredError extends Error {
  constructor() {
    super('Authentication required');
    this.name = 'AuthRequiredError';
  }
}

export type AuthClientOptions = {
  fetch: FetchLike;
  /** Demo default: sessionStorage. Production: access token in memory, refresh token in an httpOnly cookie. */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  storageKey?: string;
};

export class AuthClient {
  private session: Session | null;
  private refreshPromise: Promise<string | null> | null = null;
  /** Bumped on login/logout so a refresh that started under an old session can't resurrect it. */
  private epoch = 0;
  private readonly listeners = new Set<() => void>();
  private readonly fetchImpl: FetchLike;
  private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  private readonly storageKey: string;

  constructor(opts: AuthClientOptions) {
    this.fetchImpl = opts.fetch;
    this.storage = opts.storage === undefined ? (globalThis.sessionStorage ?? null) : opts.storage;
    this.storageKey = opts.storageKey ?? 'auth:session';
    this.session = this.load();
  }

  // ----- external store (useSyncExternalStore) -----
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getSession = (): Session | null => this.session;

  // ----- commands -----

  async login(username: string, password: string): Promise<void> {
    const res = await this.fetchImpl('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
    if (!res.ok) throw new Error(res.status === 401 ? 'Wrong username or password' : `Login failed (${res.status})`);
    const data = (await res.json()) as Session;
    this.epoch++;
    this.setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
  }

  async logout(): Promise<void> {
    const refreshToken = this.session?.refreshToken;
    this.epoch++;
    this.setSession(null); // clear locally first: logout must work even if the network call fails
    if (refreshToken) {
      await this.fetchImpl('/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }) }).catch(() => undefined);
    }
  }

  /**
   * fetch() with the access token attached. On 401: refresh (single-flight) and retry once.
   * The body must be re-sendable (string/FormData/Blob), not a one-shot stream.
   */
  async fetch(path: string, init: RequestInit = {}): Promise<Response> {
    const token = this.session?.accessToken;
    if (!token) throw new AuthRequiredError();
    const res = await this.send(path, init, token);
    if (res.status !== 401) return res;

    const fresh = await this.refresh(token);
    if (!fresh) throw new AuthRequiredError();
    const retried = await this.send(path, init, fresh);
    if (retried.status === 401) {
      // A brand-new token was rejected: the server revoked the session. Don't loop.
      this.epoch++;
      this.setSession(null);
      throw new AuthRequiredError();
    }
    return retried;
  }

  /** Convenience: authenticated JSON GET that throws on non-2xx. */
  async getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
    const res = await this.fetch(path, { signal });
    if (!res.ok) throw new Error(`${path} failed (${res.status})`);
    return (await res.json()) as T;
  }

  // ----- internals -----

  private send(path: string, init: RequestInit, token: string): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return this.fetchImpl(path, { ...init, headers });
  }

  /**
   * Returns a valid access token, or null if the session is over.
   * `failedToken` is the token the caller's request used: if the session already holds a different
   * one, another request refreshed in the meantime, so there's no need to refresh again.
   */
  private refresh(failedToken: string): Promise<string | null> {
    if (!this.session) return Promise.resolve(null);
    if (this.session.accessToken !== failedToken) return Promise.resolve(this.session.accessToken);
    if (!this.refreshPromise) {
      this.refreshPromise = this.doRefresh().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }

  private async doRefresh(): Promise<string | null> {
    const startedEpoch = this.epoch;
    const refreshToken = this.session?.refreshToken;
    if (!refreshToken) return null;

    // A network error propagates to callers as a normal failure. It must NOT log the user out.
    const res = await this.fetchImpl('/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }) });

    if (startedEpoch !== this.epoch) return this.session?.accessToken ?? null; // logged out / in again meanwhile
    if (res.ok) {
      const data = (await res.json()) as Session;
      if (startedEpoch !== this.epoch) return this.session?.accessToken ?? null;
      this.setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
      return data.accessToken;
    }
    if (res.status === 401 || res.status === 403) {
      this.epoch++;
      this.setSession(null); // refresh token expired, revoked or reused: the session is over
      return null;
    }
    throw new Error(`Token refresh failed (${res.status})`);
  }

  private setSession(session: Session | null): void {
    this.session = session;
    try {
      if (session) this.storage?.setItem(this.storageKey, JSON.stringify(session));
      else this.storage?.removeItem(this.storageKey);
    } catch {
      // storage unavailable (private mode / quota): keep the in-memory session
    }
    for (const l of [...this.listeners]) l();
  }

  private load(): Session | null {
    try {
      const raw = this.storage?.getItem(this.storageKey);
      if (!raw) return null;
      const s = JSON.parse(raw) as Partial<Session>;
      return typeof s.accessToken === 'string' && typeof s.refreshToken === 'string' && s.user ? (s as Session) : null;
    } catch {
      return null;
    }
  }
}
