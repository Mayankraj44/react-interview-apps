# 04 · Client-Side Router with Protected Routes + Token-Refresh Mutex (React)

> **Round:** Machine coding · **Time box:** 75–90 min (SDE-2: router + protected routes + basic refresh in 60 min; SDE-3: single-flight refresh with all edge cases, security discussion) · **Stack:** TypeScript, React 18/19 (Vite), **no react-router, no axios**

## Prompt (as the interviewer says it)
> "Build a tiny router: path params, links, back/forward, a 404 page, and routes that require login. Logged-out users who open a protected URL should land back there after logging in. Our access tokens live 20 seconds. When one expires, the dashboard fires three requests at once; I want **one** refresh call, not three, and every request should transparently succeed. If the refresh token is dead, log the user out cleanly."

## Spec

### Backend (provided as `src/mockServer.ts`, exposed as a `fetch`-compatible `mockFetch`)
| Endpoint | Behaviour |
|---|---|
| `POST /auth/login {username, password}` | `demo` / `demo` → `{ accessToken, refreshToken, expiresIn, user }` |
| `POST /auth/refresh {refreshToken}` | **Rotates**: returns a new pair; the old refresh token becomes invalid. Replaying an old one = theft → the **whole family is revoked** (401 `refresh_token_reused`) |
| `POST /auth/logout {refreshToken}` | Revokes the family |
| `GET /api/me`, `/api/orders`, `/api/orders/:id`, `/api/notifications` | Need `Authorization: Bearer <access>`; expired → 401 `token_expired` |

Dev controls: `expireAllAccessTokens()`, `simulateStolenRefreshTokenReplay()`, `serverConfig.accessTtlMs`, and a live request log (`getRequestLog`/`subscribeLog`).

### Functional requirements
**Router**
1. `RouterProvider` on the History API; `navigate(to, { replace })`; back/forward work.
2. Route patterns with params (`/orders/:id`) and a trailing wildcard; first match wins; a 404 for no match.
3. `<Link>` renders a real `<a href>`: plain clicks navigate client-side; Cmd/Ctrl/middle-click open new tabs normally.
4. `<RequireAuth>`: anonymous users are redirected to `/login?next=<original path + query>`; after login, go to `next` (**only if it's a safe relative path**). Login uses `replace` so Back doesn't return to the form.

**Auth client**
5. `auth.fetch()` attaches the access token. On 401: refresh **once** (shared by all concurrent callers), then retry each request **once**.
6. A request that was sent with an old token and fails *after* another request already refreshed must reuse the new token, not refresh again.
7. Refresh fails with 401 → clear the session → protected pages redirect to login. A **network error** during refresh must **not** log the user out.
8. Logout clears local state immediately (even offline) and revokes server-side best-effort. A refresh that finishes after logout must not resurrect the session.

### Acceptance criteria
| # | Scenario | Expected |
|---|---|---|
| AC1 | Logged out, open `/orders/o2?tab=items` | Redirect to `/login?next=%2Forders%2Fo2%3Ftab%3Ditems`; after login you're on `/orders/o2?tab=items` |
| AC2 | Open `/login?next=//evil.com` and log in | You land on `/dashboard`, not evil.com |
| AC3 | After logging in, press Back | Does not show the login form again |
| AC4 | Expire access tokens → Reload data on the dashboard | Log: 3 × 401, **1** × `/auth/refresh` (rotated), 3 × 200 |
| AC5 | Repeat AC4 several times | Always exactly one refresh per expiry |
| AC6 | Replay stolen refresh token → expire tokens → Reload data | `REUSE DETECTED` in the log; you're logged out and redirected to login with `next` |
| AC7 | Navigate `/orders/o1` → `/orders/o2` | Page shows o2 (state reset); Back shows o1 |
| AC8 | Visit `/does-not-exist` | 404 page inside the layout |
| AC9 | Cmd/Ctrl-click a nav link | Opens a new tab; the current tab doesn't navigate |
| AC10 | Log out while a refresh is in flight | Stay logged out |

## How to run
```bash
npm create vite@latest router-demo -- --template react-ts
cd router-demo && npm install
cp <this-folder>/src/* ./src/      # App.tsx replaces the template's App
npm run dev
```
Vite's dev server already falls back to `index.html` for unknown paths, so deep links like `/orders/o2` work on reload. In production, configure the same SPA fallback (e.g. Nginx `try_files $uri /index.html;`). `authClient.ts` and `matchPath`/`safeNextPath` are framework-free and were verified with Node tests against `mockServer.ts` (AC4–AC6, AC10, the network-error rule, and the matcher/redirect edge cases).

## Reference solution walkthrough (`src/`)
| File | Responsibility |
|---|---|
| `router.tsx` | `matchPath`, `safeNextPath`, `RouterProvider`, `useRouter`/`useParams`/`useSearchParams`, `Link`, `Navigate`, `Routes`, `RequireAuth` |
| `authClient.ts` | Session store (`useSyncExternalStore`-compatible), login/logout, `fetch` with single-flight refresh |
| `mockServer.ts` | Fake backend with rotation, reuse detection and a request log |
| `App.tsx` / `App.css` | Layout, pages, the dashboard's 3 parallel requests, and the dev panel |

### The refresh mutex in 15 lines
```ts
async fetch(path, init) {
  const token = this.session?.accessToken;
  if (!token) throw new AuthRequiredError();
  const res = await this.send(path, init, token);
  if (res.status !== 401) return res;
  const fresh = await this.refresh(token);          // shared by every concurrent caller
  if (!fresh) throw new AuthRequiredError();
  return this.send(path, init, fresh);              // retry exactly once
}
private refresh(failedToken) {
  if (!this.session) return Promise.resolve(null);
  if (this.session.accessToken !== failedToken) return Promise.resolve(this.session.accessToken); // someone already refreshed
  this.refreshPromise ??= this.doRefresh().finally(() => { this.refreshPromise = null; });
  return this.refreshPromise;
}
```
It's a **single-flight** (share the in-flight promise) rather than a lock. Waiters don't refresh one after another; they all receive the same result. See [async mutex / single-flight](../../dsa/05-async-mutex-semaphore-single-flight.md).

### Key design decisions
1. **Stale-token check** (`failedToken !== current`): without it, a slow request that returns 401 just after a refresh finished starts a second refresh. With rotation, that second refresh would also **invalidate the token the other requests are using**.
2. **Retry once, then give up.** If a brand-new token gets a 401, the session was revoked; clear it instead of looping.
3. **Error classes matter.** 401/403 from refresh = session over → clear. Network error/5xx = transient → surface the error, keep the session (otherwise flaky Wi-Fi logs people out).
4. **Epoch counter** guards against a refresh that resolves after logout or re-login and overwrites the newer state.
5. **Auth state is an external store** (`subscribe`/`getSession`), read with `useSyncExternalStore`. Clearing the session anywhere (even deep in a fetch) re-renders `RequireAuth`, which redirects with `next`. No prop drilling or event bus is needed.
6. **Open-redirect protection:** `next` must start with `/` but not `//` or `/\`. Otherwise `?next=//evil.com` sends users to a phishing page after a legitimate login.
7. **`<Link>` is a real anchor.** It respects modifier keys and `target`, and is crawlable and accessible; `aria-current="page"` marks the active link.
8. **Routes keyed by pathname**, so `/orders/o1` → `/orders/o2` remounts the page: no stale data from the previous param, and effects re-run cleanly.

### Security notes (expect the discussion)
- **Where do tokens live?** The demo uses `sessionStorage` for simplicity. Production: the access token **in memory only**; the refresh token in an **`httpOnly; Secure; SameSite=Strict` cookie** scoped to `/auth/refresh`, so JS (and XSS) can't read it. Then `/auth/refresh` needs CSRF protection (SameSite plus a custom header or a CSRF token). After a reload, the app calls `/auth/refresh` once at boot to get an access token.
- **Rotation + reuse detection** turns a stolen refresh token into a detectable event: whichever side uses the old token second triggers revocation of the family.
- **Multiple tabs** each have their own memory and would refresh independently, and with rotation one tab invalidates the other. Fix: the Web Locks API (`navigator.locks.request('auth-refresh', …)`) + `BroadcastChannel` to share the new token, or keep the refresh token cookie-only and tolerate a short grace window server-side.
- **Proactive refresh** shortly before `expiresIn` (with jitter) avoids the 401 round trip; keep the reactive path anyway (clock skew, sleep/wake).

## Rubric
| Dimension | No hire | SDE-2 hire | SDE-3 hire |
|---|---|---|---|
| Router | Re-renders by `window.location` without history; full page reloads on links | pushState + popstate; params; 404; Link prevents default | Modifier-key-aware anchors, `replace` semantics, keyed remount on param change, wildcard, safe decoding |
| Protected routes | Checks auth inside each page | `RequireAuth` redirect with `next` | Safe `next` (open-redirect aware), `replace` on login, redirect also on mid-session expiry |
| Refresh logic | Refreshes in every failing request, or a boolean `isRefreshing` flag that drops requests | Shared promise; queued requests retry | Stale-token check, retry once, error classification, epoch guard, no refresh loops |
| Security | Tokens in localStorage without discussion | Knows the XSS risk of storage | httpOnly cookie + CSRF, rotation and reuse detection, multi-tab coordination, proactive refresh |
| Code structure | Logic inside components | Auth client separate from UI | Framework-agnostic auth client as an external store; testable with an injected `fetch` |
| Communication | — | Walks through the happy path | Narrates the race timelines (3 × 401, late 401 after refresh, logout during refresh) and proves each with the log |

## Follow-ups
1. **Axios-style interceptor:** implement the same with axios response interceptors. Where does the stale-token check go? (Compare `error.config.headers.Authorization` with the current token.)
2. **React Query integration:** the `queryFn` uses `auth.fetch`; on `AuthRequiredError`, clear the cache (`queryClient.clear()`) so the next user doesn't see the previous user's data.
3. **Nested layouts and lazy routes:** `React.lazy` + `Suspense` per route; preload the chunk on link hover.
4. **Scroll restoration and focus:** store scroll position per history entry (`history.state`); move focus to the new page's `<h1>` for screen readers.
5. **React Native equivalent:** React Navigation with an auth stack vs an app stack switched on session state; tokens in Keychain/Keystore; the same single-flight refresh in the API client. Deep links need the same `next` handling.
6. **Server side:** implement `/auth/refresh` with a `refresh_tokens` table (family id, hash of the token, `used_at`, `revoked_at`), reuse detection in one transaction; see [auth & security](../../../system-design/auth-and-security/README.md).
