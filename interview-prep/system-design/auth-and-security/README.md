# Auth & Security

> **One-liner:** **authentication** proves who the caller is; **authorization** decides what they may do. Around both, you defend the usual attack surface: XSS, CSRF, injection, IDOR, credential stuffing, and token theft, with least privilege at every layer.

```mermaid
sequenceDiagram
  participant U as User
  participant App as React web / RN app
  participant IdP as Auth server, OIDC
  participant API as API
  App->>App: create code_verifier, code_challenge = SHA256 of verifier
  App->>IdP: /authorize with code_challenge and state
  U->>IdP: login + MFA
  IdP-->>App: redirect to app with code and state
  App->>IdP: /token with code and code_verifier
  IdP-->>App: access token 15 min, refresh token, id token
  App->>API: GET /orders, Authorization Bearer access token
  API->>API: verify signature, iss, aud, exp, then authorize
  API-->>App: 200
  Note over App,IdP: On 401 - one refresh call with rotation, old refresh token is revoked
```

```mermaid
flowchart LR
  subgraph Web
    SPA[React SPA] -->|httpOnly SameSite cookie| BFF[BFF / API gateway]
  end
  subgraph Mobile
    RN[React Native] -->|Bearer access token<br/>refresh token in Keychain/Keystore| GW[API gateway]
  end
  BFF --> GW
  GW -->|verify JWT, rate limit, WAF| SVC[Services]
  SVC -->|mTLS + service identity| SVC2[Internal services]
  SVC --> VAULT[(Secrets manager / KMS)]
```

## 1. What it is & core usage

| Concept | What to know |
|---|---|
| **Sessions (stateful)** | Server stores the session; the browser holds an opaque ID in an `HttpOnly; Secure; SameSite` cookie. Easy revocation. Needs a shared session store (Redis) when scaled. |
| **JWT access tokens (stateless)** | Signed claims (`sub`, `exp`, `aud`, `scope`). Verified without a DB lookup. **Can't be revoked** before `exp`, so keep them short-lived (5–15 min). |
| **Refresh tokens** | Long-lived (days), opaque, stored hashed server-side, **rotated** on every use with **reuse detection**. |
| **OAuth 2.0 / OIDC** | Delegated login (Google, an enterprise IdP). Public clients (SPA, mobile) must use the **Authorization Code + PKCE** flow; the implicit flow is deprecated. |
| **Authorization models** | RBAC (roles), ABAC (attributes: owner, tenant, region), ReBAC (relationships, e.g. Zanzibar/OpenFGA). Always enforce **on the server**. |
| **Password storage** | Slow, salted hashes: Argon2id, scrypt, or bcrypt. Never a fast hash (SHA-256) or encryption. |
| **Service-to-service** | mTLS (service mesh), short-lived workload identities, scoped tokens. No shared static API keys. |
| **Secrets** | A secrets manager (Vault, AWS Secrets Manager); rotate. **Nothing secret ships in a web bundle or mobile binary.** |

**OWASP top risks to name:** broken access control (IDOR), injection (SQL/NoSQL/command), XSS, CSRF, SSRF, security misconfiguration, vulnerable dependencies, auth failures (credential stuffing, weak session handling).

## 2. Why it is used
- A breach costs more than any feature: data leaks, fraud, regulatory fines (e.g. India's DPDP Act, GDPR, PCI-DSS for cards).
- Correct token design lets you scale statelessly (JWT verification at the edge) while still revoking quickly (short TTL + refresh rotation).
- Centralised identity (OIDC) gives SSO, MFA, and account recovery without every team reinventing them.

## 3. When to use — and when NOT to use

| Decision | Use when | Avoid when |
|---|---|---|
| Cookie sessions | Server-rendered web or a web app behind a BFF on the same site | Native mobile clients (cookies are awkward); many third-party APIs |
| JWT access tokens | Many services or an edge layer verify identity without a central lookup | You need instant revocation of every request (use opaque tokens + introspection, or a very short TTL plus a denylist) |
| Tokens in `localStorage` | Practically never for long-lived tokens: any XSS can read them | Prefer an in-memory access token + an `HttpOnly` cookie refresh token |
| RN secure storage | Refresh tokens on mobile: Keychain (iOS) / Keystore (Android) via `expo-secure-store` / `react-native-keychain` | AsyncStorage/MMKV for secrets (plain files, readable on rooted devices or in backups) |
| Certificate pinning (mobile) | High-risk apps (banking) with a disciplined key rotation plan | Most apps: a botched rotation bricks every installed client until they update |
| ABAC/ReBAC | Multi-tenant, sharing, per-resource permissions (docs, workspaces) | A simple app with 2–3 roles: RBAC plus ownership checks is enough |

## 4. Disadvantages, failure modes & trade-offs

| Failure mode | Example | Mitigation |
|---|---|---|
| **IDOR** (broken access control) | `GET /orders/1234` returns another user's order | Scope every query by the principal (`WHERE id = $1 AND user_id = $2`); return 404 rather than 403 to avoid leaking existence; authorization tests |
| **XSS** → token theft | An injected script reads `localStorage` tokens | React escaping (avoid `dangerouslySetInnerHTML`), strict CSP, `HttpOnly` cookies, sanitise rich text |
| **CSRF** (cookie auth) | A malicious site POSTs to `/transfer` with the user's cookie | `SameSite=Lax/Strict`, CSRF token or double-submit cookie for unsafe methods, check `Origin` |
| JWT pitfalls | `alg: none`, HS/RS key confusion, missing `aud`/`iss` checks, no expiry | Pin `algorithms`, validate `iss`/`aud`/`exp`, use asymmetric keys (RS256/EdDSA) with JWKS rotation across services |
| Refresh token theft | A stolen refresh token gives indefinite access | Rotation + **reuse detection** (revoke the whole token family), bind to a device, short absolute lifetime |
| **Refresh race on the client** | 3 parallel 401s → 3 refresh calls → reuse detection logs the user out | Client-side **single-flight refresh** (see [machine coding 04](../../sde2-sde3-question-bank/machine-coding/04-router-token-refresh-mutex/README.md)); a small server grace window |
| Credential stuffing / brute force | Bots try leaked passwords | Rate limit per IP and per account, breached-password checks, MFA, CAPTCHA after failures, uniform error messages |
| Injection | String-concatenated SQL | Parameterised queries / an ORM; validate input at trust boundaries (zod) |
| SSRF | A "fetch this URL" feature hits `169.254.169.254` | Allowlist hosts, block private IP ranges after DNS resolution, egress proxy |
| Secrets in the client | An API key in the RN bundle gets extracted in minutes | Keep keys server-side; proxy calls; use per-user short-lived tokens |
| Open redirect | `/login?next=https://evil.com` | Allow only relative paths or an allowlist for `next` / `redirect_uri` |
| Timing attacks | Comparing tokens with `===` | `crypto.timingSafeEqual` on equal-length buffers |

## 5. Real-world example — login for an e-commerce React web app + React Native app

1. **Identity:** an OIDC provider (in-house or Auth0/Cognito/Keycloak) with phone OTP + password + optional MFA.
2. **Web:** a BFF on the same site runs the Code + PKCE flow server-side and sets `__Host-session` (`HttpOnly; Secure; SameSite=Lax; Path=/`). The SPA never sees tokens, so XSS can't exfiltrate them. Unsafe methods require a CSRF header.
3. **React Native:** Code + PKCE via the system browser (`expo-auth-session` / AppAuth), never an embedded WebView (phishing risk, and it bypasses password managers). The access token lives in memory; the refresh token in Keychain/Keystore. Biometrics can gate access to the refresh token.
4. **API:** verifies the JWT at the gateway (JWKS cached), then services do **authorization**: role checks plus ownership checks in SQL.
5. **Refresh:** rotation with reuse detection. Clients use a single-flight refresh, so parallel requests share one refresh call.
6. **Logout everywhere:** revoke all refresh token families for the user, and bump `token_version` (access tokens carry `ver`; the gateway rejects stale versions using a small cache).

## 6. Minimal reference implementation

### 6.1 Password hashing with the standard library (scrypt)
```ts
// password.ts
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }; // ~32 MB, ~50–100 ms per hash
const KEYLEN = 64;

const derive = (password: string, salt: Buffer, params = PARAMS) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, KEYLEN, params, (err, key) => (err ? reject(err) : resolve(key))),
  );

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64'), key.toString('base64')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, N, r, p, saltB64, keyB64] = stored.split('$');
  if (algo !== 'scrypt') return false;
  const expected = Buffer.from(keyB64, 'base64');
  const actual = await derive(password, Buffer.from(saltB64, 'base64'), {
    N: Number(N), r: Number(r), p: Number(p), maxmem: PARAMS.maxmem,
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
```

### 6.2 Access tokens (JWT via `jose`) + refresh rotation with reuse detection
```ts
// tokens.ts
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { withTransaction } from '../databases-and-indexing/db';

const secret = new TextEncoder().encode(process.env.JWT_SECRET); // ≥ 32 random bytes; use RS256/EdDSA + JWKS across services
const ISSUER = 'https://auth.shop.example';
const AUDIENCE = 'shop-api';
const REFRESH_TTL_DAYS = 30;

export type AuthUser = { sub: string; roles: string[] };
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export async function issueAccessToken(user: AuthUser): Promise<string> {
  return new SignJWT({ roles: user.roles })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.sub)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(secret);
}

export async function verifyAccessToken(token: string): Promise<AuthUser> {
  const { payload } = await jwtVerify(token, secret, { issuer: ISSUER, audience: AUDIENCE, algorithms: ['HS256'] });
  return { sub: payload.sub!, roles: (payload.roles as string[]) ?? [] };
}

/** Creates a new refresh token family at login. Only the hash is stored. */
export async function issueRefreshToken(userId: string, familyId: string = randomUUID()): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await withTransaction((tx) =>
    tx.query(
      `INSERT INTO refresh_tokens (id, user_id, family_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4, now() + make_interval(days => $5))`,
      [randomUUID(), userId, familyId, sha256(token), REFRESH_TTL_DAYS],
    ),
  );
  return token;
}

export class AuthError extends Error {}

/** Rotates a refresh token. Reusing an already-rotated token revokes the whole family (likely theft). */
export async function rotateRefreshToken(presented: string): Promise<{ userId: string; refreshToken: string }> {
  const hash = sha256(presented);
  const next = randomBytes(32).toString('base64url');

  const result = await withTransaction(async (tx) => {
    const { rows } = await tx.query(
      `SELECT id, user_id, family_id, revoked_at, expires_at < now() AS expired
         FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE`,
      [hash],
    );
    const row = rows[0];
    if (!row) return { error: 'unknown' as const };
    if (row.revoked_at) {
      await tx.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [row.family_id]);
      return { error: 'reuse' as const };
    }
    if (row.expired) return { error: 'expired' as const };

    const newId = randomUUID();
    await tx.query(
      `INSERT INTO refresh_tokens (id, user_id, family_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4, now() + make_interval(days => $5))`,
      [newId, row.user_id, row.family_id, sha256(next), REFRESH_TTL_DAYS],
    );
    await tx.query('UPDATE refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1', [row.id, newId]);
    return { userId: row.user_id as string };
  });

  // Throw outside the transaction so the family revocation above is committed, not rolled back
  if ('error' in result) throw new AuthError(`refresh token ${result.error}`);
  return { userId: result.userId, refreshToken: next };
}
```
```sql
CREATE TABLE refresh_tokens (
  id          UUID PRIMARY KEY,
  user_id     BIGINT NOT NULL,
  family_id   UUID NOT NULL,            -- one family per login session/device
  token_hash  TEXT NOT NULL UNIQUE,     -- never store raw tokens
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  replaced_by UUID
);
CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id) WHERE revoked_at IS NULL;
```

### 6.3 Express: authentication, authorization (RBAC + ownership), and secure cookies
```ts
// auth.middleware.ts
import type { RequestHandler } from 'express';
import express from 'express';
import { pool } from '../databases-and-indexing/orders.repo';
import { AuthError, issueAccessToken, rotateRefreshToken, verifyAccessToken, type AuthUser } from './tokens';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { user?: AuthUser }
  }
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'unauthenticated' });
  try {
    req.user = await verifyAccessToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'invalid_token' }); // the client refreshes once, then retries
  }
};

export const requireRole = (...roles: string[]): RequestHandler => (req, res, next) =>
  req.user && roles.some((r) => req.user!.roles.includes(r)) ? next() : res.status(403).json({ error: 'forbidden' });

const router = express.Router();

// Ownership check in the query itself: no IDOR even if a developer forgets a separate check
router.get('/orders/:id', requireAuth, async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, status, total_amount, created_at FROM orders WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user!.sub],
  );
  if (!rows[0]) return res.sendStatus(404); // 404, not 403: don't reveal that the order exists
  res.json(rows[0]);
});

router.post('/admin/refunds', requireAuth, requireRole('support_agent', 'admin'), async (_req, res) => {
  res.sendStatus(202);
});

// Web: refresh token in an HttpOnly cookie scoped to the refresh endpoint. Mobile: sends it in the body.
router.post('/auth/refresh', express.json(), async (req, res) => {
  const presented: string | undefined = req.cookies?.rt ?? req.body?.refreshToken; // req.cookies needs cookie-parser
  if (!presented) return res.sendStatus(401);
  try {
    const { userId, refreshToken } = await rotateRefreshToken(presented);
    const accessToken = await issueAccessToken({ sub: userId, roles: await rolesFor(userId) });
    res.cookie('rt', refreshToken, {
      httpOnly: true, secure: true, sameSite: 'strict', path: '/auth/refresh', maxAge: 30 * 24 * 3600 * 1000,
    });
    res.json({ accessToken, refreshToken: req.body?.refreshToken ? refreshToken : undefined });
  } catch (err) {
    if (err instanceof AuthError) return res.sendStatus(401);
    throw err;
  }
});

declare function rolesFor(userId: string): Promise<string[]>;
export default router;
```

### 6.4 Baseline hardening (Express)
```ts
import helmet from 'helmet';
app.use(helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'none'"] } },
  strictTransportSecurity: { maxAge: 63072000, includeSubDomains: true, preload: true },
}));
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));                // bound request bodies
// Rate limit /auth/* per IP and per account (see question bank: rate limiter primitives)
```

## 7. Interview checklist
- Sessions vs JWT: how do you revoke a JWT? Why keep access tokens short-lived?
- Walk through OAuth Authorization Code + PKCE. Why does PKCE matter for SPAs and mobile apps?
- Where do you store tokens on web, and on React Native? Defend the choice against XSS and device theft.
- What is refresh token rotation with reuse detection, and how does it interact with parallel client requests?
- How do you prevent IDOR systematically, not just endpoint by endpoint?
- CSRF vs XSS: which does `SameSite` help with? Which does CSP help with?
- How do services authenticate to each other?
- How do you store passwords, and how would you migrate from bcrypt to Argon2 without forcing resets? (Rehash on next successful login.)
