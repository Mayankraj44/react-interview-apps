// A fake backend behind a fetch-compatible function. Short-lived access tokens, rotating refresh tokens
// with reuse detection (token families), and a request log so you can watch what the client does.

export const serverConfig = {
  accessTtlMs: 20_000,
  minLatencyMs: 80,
  maxLatencyMs: 300,
};

export type LogEntry = { id: number; at: number; method: string; path: string; status: number; note?: string };

type User = { id: string; name: string; username: string; password: string };
type Family = { id: string; userId: string; current: string; revoked: boolean };

const users: User[] = [{ id: 'u1', name: 'Asha Demo', username: 'demo', password: 'demo' }];
const accessTokens = new Map<string, { userId: string; exp: number }>();
const families = new Map<string, Family>();
const refreshToFamily = new Map<string, string>(); // every refresh token ever issued → its family
const rotatedOut = new Map<string, string>();       // familyId → the most recently rotated-out token (for the theft demo)

let log: readonly LogEntry[] = []; // replaced (never mutated) so useSyncExternalStore sees a new snapshot
const logListeners = new Set<() => void>();
let logSeq = 0;

export function getRequestLog(): readonly LogEntry[] {
  return log;
}
export function subscribeLog(listener: () => void): () => void {
  logListeners.add(listener);
  return () => logListeners.delete(listener);
}
export function clearLog(): void {
  log = [];
  logListeners.forEach((l) => l());
}

function record(method: string, path: string, status: number, note?: string): void {
  log = [...log.slice(-199), { id: ++logSeq, at: Date.now(), method, path, status, note }];
  logListeners.forEach((l) => l());
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const delay = () => new Promise((r) => setTimeout(r, serverConfig.minLatencyMs + Math.random() * (serverConfig.maxLatencyMs - serverConfig.minLatencyMs)));
const randomToken = (prefix: string) => `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;

function issueTokens(userId: string, family?: Family) {
  const accessToken = randomToken('at');
  accessTokens.set(accessToken, { userId, exp: Date.now() + serverConfig.accessTtlMs });
  const refreshToken = randomToken('rt');
  const fam = family ?? { id: randomToken('fam'), userId, current: refreshToken, revoked: false };
  if (family) rotatedOut.set(fam.id, family.current);
  fam.current = refreshToken;
  families.set(fam.id, fam);
  refreshToFamily.set(refreshToken, fam.id);
  return { accessToken, refreshToken, expiresIn: Math.floor(serverConfig.accessTtlMs / 1000) };
}

function publicUser(u: User) {
  return { id: u.id, name: u.name };
}

/** Same signature as window.fetch for the paths this demo uses. */
export async function mockFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  await delay();
  const body = typeof init.body === 'string' && init.body ? (JSON.parse(init.body) as Record<string, unknown>) : {};

  if (method === 'POST' && path === '/auth/login') {
    const user = users.find((u) => u.username === body.username && u.password === body.password);
    if (!user) {
      record(method, path, 401, 'bad credentials');
      return json(401, { error: 'invalid_credentials' });
    }
    record(method, path, 200);
    return json(200, { ...issueTokens(user.id), user: publicUser(user) });
  }

  if (method === 'POST' && path === '/auth/refresh') {
    const token = String(body.refreshToken ?? '');
    const famId = refreshToFamily.get(token);
    const fam = famId ? families.get(famId) : undefined;
    if (!fam || fam.revoked) {
      record(method, path, 401, 'unknown or revoked');
      return json(401, { error: 'invalid_refresh_token' });
    }
    if (fam.current !== token) {
      // An old token was replayed: someone has a copy. Kill the whole family (legit client is logged out too).
      fam.revoked = true;
      record(method, path, 401, 'REUSE DETECTED: family revoked');
      return json(401, { error: 'refresh_token_reused' });
    }
    const user = users.find((u) => u.id === fam.userId)!;
    record(method, path, 200, 'rotated');
    return json(200, { ...issueTokens(user.id, fam), user: publicUser(user) });
  }

  if (method === 'POST' && path === '/auth/logout') {
    const famId = refreshToFamily.get(String(body.refreshToken ?? ''));
    if (famId) families.get(famId)!.revoked = true;
    record(method, path, 204);
    return new Response(null, { status: 204 });
  }

  // ----- protected API -----
  const auth = new Headers(init.headers).get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const session = accessTokens.get(token);
  if (!session) {
    record(method, path, 401, 'no/unknown token');
    return json(401, { error: 'unauthorized' });
  }
  if (session.exp <= Date.now()) {
    record(method, path, 401, 'token_expired');
    return json(401, { error: 'token_expired' });
  }
  const user = users.find((u) => u.id === session.userId)!;

  if (method === 'GET' && path === '/api/me') {
    record(method, path, 200);
    return json(200, publicUser(user));
  }
  if (method === 'GET' && path === '/api/orders') {
    record(method, path, 200);
    return json(200, [
      { id: 'o1', total: 1299, status: 'shipped' },
      { id: 'o2', total: 349, status: 'processing' },
      { id: 'o3', total: 4999, status: 'delivered' },
    ]);
  }
  const orderMatch = /^\/api\/orders\/([\w-]+)$/.exec(path);
  if (method === 'GET' && orderMatch) {
    record(method, path, 200);
    return json(200, { id: orderMatch[1], total: 1299, status: 'shipped', items: [{ sku: 'SKU-1', qty: 1 }] });
  }
  if (method === 'GET' && path === '/api/notifications') {
    record(method, path, 200);
    return json(200, [{ id: 'n1', text: 'Your order o1 has shipped' }]);
  }

  record(method, path, 404);
  return json(404, { error: 'not_found' });
}

// ----- demo controls -----

/** Make every issued access token expire now (as if the user came back after lunch). */
export function expireAllAccessTokens(): void {
  for (const s of accessTokens.values()) s.exp = 0;
}

/** An attacker replays a stolen, already-rotated refresh token → the server revokes the family. */
export async function simulateStolenRefreshTokenReplay(): Promise<boolean> {
  for (const [famId, oldToken] of rotatedOut) {
    const fam = families.get(famId);
    if (fam && !fam.revoked) {
      await mockFetch('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: oldToken }) });
      return true;
    }
  }
  return false; // nothing rotated yet: trigger a refresh first
}
