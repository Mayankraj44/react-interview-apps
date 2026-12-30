# 04 · Rate Limiter Primitives — Token Bucket & Sliding Window

> **Round:** DSA / low-level design · **Time box:** 45–60 min · **Level:** SDE-2 (in-memory, correct) / SDE-3 (distributed, atomic, trade-offs)

## Prompt (as the interviewer says it)
> "Implement a rate limiter for our API: each API key may make at most N requests per window. Start in-memory with an injectable clock so we can test it. Then make it work across 20 API servers."

## Clarifying questions a strong candidate asks
1. Allow bursts (e.g. 10 at once, then a steady 1/s), or a strict per-window count? → Show both: token bucket (bursty) and sliding window (smooth).
2. Exact or approximate? Memory budget per key? → Approximate is fine if O(1) memory.
3. What happens on reject? → `429` + `Retry-After`; never queue.
4. Key space size? → Millions of keys, so idle keys must be evicted.
5. If the shared store (Redis) is down → fail open or closed? → Fail open for the public API, closed for login/OTP.

## Solution

### Algorithms at a glance
| Algorithm | Memory/key | Bursts | Accuracy | Notes |
|---|---|---|---|---|
| Fixed window counter | O(1) | Up to 2N at a window edge | Low | Simplest; `INCR` + `EXPIRE` |
| Sliding window **log** | O(N) | No | Exact | Stores every timestamp |
| Sliding window **counter** | O(1) | Smoothed | ~Approximate (weighted previous window) | Great default for "N per minute" |
| **Token bucket** | O(1) | Yes, up to capacity | Exact for its model | Industry favourite (AWS, Stripe); rate + burst are separate knobs |
| Leaky bucket | O(1) | No (smooths output) | — | Traffic shaping, queues |

### 1. Token bucket (in-memory, injectable clock)
```ts
export class TokenBucket {
  private tokens: number;
  private lastRefill: number;
  private readonly capacity: number;
  private readonly refillPerSecond: number;
  private readonly now: () => number;

  constructor(capacity: number, refillPerSecond: number, now: () => number = Date.now) {
    if (capacity <= 0 || refillPerSecond <= 0) throw new RangeError('capacity and rate must be positive');
    this.capacity = capacity;
    this.refillPerSecond = refillPerSecond;
    this.now = now;
    this.tokens = capacity; // start full: allow an initial burst
    this.lastRefill = now();
  }

  tryConsume(cost = 1): boolean {
    this.refill();
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return true;
    }
    return false;
  }

  /** For the Retry-After header. */
  msUntilAvailable(cost = 1): number {
    this.refill();
    return this.tokens >= cost ? 0 : Math.ceil(((cost - this.tokens) / this.refillPerSecond) * 1000);
  }

  private refill(): void {
    const t = this.now();
    const elapsedSec = (t - this.lastRefill) / 1000;
    if (elapsedSec > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + elapsedSec * this.refillPerSecond); // lazy refill: no timers
      this.lastRefill = t;
    }
  }
}
```

### 2. Sliding window log (exact; the "brute force" baseline)
```ts
export class SlidingWindowLog {
  private readonly hits = new Map<string, number[]>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;

  constructor(limit: number, windowMs: number, now: () => number = Date.now) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.now = now;
  }

  allow(key: string): boolean {
    const t = this.now();
    const log = this.hits.get(key) ?? [];
    while (log.length > 0 && log[0] <= t - this.windowMs) log.shift(); // drop expired timestamps
    if (log.length >= this.limit) {
      this.hits.set(key, log);
      return false;
    }
    log.push(t);
    this.hits.set(key, log);
    return true;
  }
}
```
O(limit) memory per key; `shift()` is O(n). A ring buffer fixes that, but memory is the real problem at scale.

### 3. Sliding window counter (O(1) memory, smooth)
Estimate = `previousWindowCount × (portion of the previous window still inside the sliding window) + currentWindowCount`.
```ts
export class SlidingWindowCounter {
  private readonly windows = new Map<string, { start: number; curr: number; prev: number }>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;

  constructor(limit: number, windowMs: number, now: () => number = Date.now) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.now = now;
  }

  allow(key: string): boolean {
    const t = this.now();
    const windowStart = Math.floor(t / this.windowMs) * this.windowMs;
    let w = this.windows.get(key);
    if (!w) {
      w = { start: windowStart, curr: 0, prev: 0 };
      this.windows.set(key, w);
    }
    if (w.start !== windowStart) {
      w.prev = windowStart - w.start === this.windowMs ? w.curr : 0; // older than one window → contributes nothing
      w.curr = 0;
      w.start = windowStart;
    }
    const prevWeight = 1 - (t - windowStart) / this.windowMs;
    if (w.prev * prevWeight + w.curr >= this.limit) return false;
    w.curr++;
    return true;
  }
}
```
**Memory hygiene:** at millions of keys, evict idle keys (an LRU with TTL, see [LRU with TTL](01-lru-cache-with-ttl.md)), or this map is a memory leak.

### 4. Distributed: atomic token bucket in Redis (Lua), Express middleware
In-memory limiters on 20 servers allow 20× the limit. Make the shared state atomic in Redis, and use **Redis server time** to avoid clock skew between API servers.
```ts
// rateLimit.ts
import type { RequestHandler } from 'express';
import IORedis from 'ioredis';

const redis = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379');

// KEYS[1] = bucket key; ARGV[1] = capacity; ARGV[2] = refill tokens per ms; ARGV[3] = cost
const TOKEN_BUCKET_LUA = `
local capacity = tonumber(ARGV[1])
local rate     = tonumber(ARGV[2])
local cost     = tonumber(ARGV[3])
local t        = redis.call('TIME')
local now      = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)
local b        = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens   = tonumber(b[1]) or capacity
local ts       = tonumber(b[2]) or now
tokens = math.min(capacity, tokens + math.max(0, now - ts) * rate)
local allowed = 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(capacity / rate) + 1000)
local retry_ms = 0
if allowed == 0 then retry_ms = math.ceil((cost - tokens) / rate) end
return { allowed, retry_ms, math.floor(tokens) }
`;

export function rateLimit(opts: { capacity: number; perSecond: number; keyOf: (req: Parameters<RequestHandler>[0]) => string; failOpen?: boolean }): RequestHandler {
  const ratePerMs = opts.perSecond / 1000;
  return async (req, res, next) => {
    const key = `rl:${opts.keyOf(req)}`;
    try {
      const [allowed, retryMs, remaining] = (await redis.eval(TOKEN_BUCKET_LUA, 1, key, opts.capacity, ratePerMs, 1)) as [number, number, number];
      res.set('RateLimit-Limit', String(opts.capacity));
      res.set('RateLimit-Remaining', String(remaining));
      if (allowed === 1) return next();
      res.set('Retry-After', String(Math.ceil(retryMs / 1000)));
      return res.status(429).json({ error: 'rate_limited' });
    } catch (err) {
      // Redis down: decide explicitly. Public reads → fail open; login/OTP → fail closed.
      if (opts.failOpen ?? true) return next();
      return res.status(503).json({ error: 'rate_limiter_unavailable' });
    }
  };
}

// app.use('/api', rateLimit({ capacity: 20, perSecond: 5, keyOf: (req) => req.get('x-api-key') ?? req.ip ?? 'anon' }));
// app.use('/auth/otp', rateLimit({ capacity: 3, perSecond: 1 / 60, keyOf: (req) => req.body.phone, failOpen: false }));
```
(In production, load the script once with `SCRIPT LOAD` / ioredis `defineCommand`, so each request sends only the SHA.)

### Tests (in-memory classes, fake clock)
```ts
import assert from 'node:assert/strict';

let t = 0;
const clock = () => t;

const tb = new TokenBucket(3, 1, clock);        // burst 3, refill 1/s
assert.equal(tb.tryConsume(), true);
assert.equal(tb.tryConsume(), true);
assert.equal(tb.tryConsume(), true);
assert.equal(tb.tryConsume(), false);           // burst exhausted
assert.equal(tb.msUntilAvailable(), 1000);
t = 1000;
assert.equal(tb.tryConsume(), true);            // one token refilled
t = 100_000;
assert.equal([1, 2, 3, 4].filter(() => tb.tryConsume()).length, 3); // capped at capacity

t = 0;
const log = new SlidingWindowLog(2, 1000, clock);
assert.equal(log.allow('k'), true);
assert.equal(log.allow('k'), true);
assert.equal(log.allow('k'), false);
t = 999;  assert.equal(log.allow('k'), false);
t = 1000; assert.equal(log.allow('k'), true);   // the first hit expired
assert.equal(log.allow('other'), true);         // keys are independent

t = 0;
const sw = new SlidingWindowCounter(10, 1000, clock);
for (let i = 0; i < 10; i++) assert.equal(sw.allow('k'), true);
assert.equal(sw.allow('k'), false);
t = 1500;                                        // half the previous window still weighs in: 10 × 0.5 = 5
assert.equal([...Array(10)].filter(() => sw.allow('k')).length, 5);
t = 3000;                                        // two windows later → fresh
assert.equal([...Array(12)].filter(() => sw.allow('k')).length, 10);
console.log('rate limiter tests passed');
```

## Rubric
| Dimension | No hire | SDE-2 hire | SDE-3 hire |
|---|---|---|---|
| Algorithm choice | Only a fixed window; unaware of the edge burst | Implements token bucket or sliding window correctly | Compares all five; picks by product need (bursts vs smoothness, memory) |
| Implementation | Timers per key; float/boundary bugs | Lazy refill; injectable clock; tests | `Retry-After` computation; input validation; O(1) memory; idle-key eviction |
| Distributed | "Use a global variable" | Redis `INCR`/`EXPIRE` fixed window | Atomic Lua token bucket, Redis `TIME` (clock skew), fail-open/closed policy, hot-key concerns, a local pre-limiter to cut Redis round trips |
| API behaviour | Silent drop | 429 response | Standard headers, per-route/per-tier limits, separate limits for auth endpoints, client guidance (jittered backoff) |
| Testing | None | Happy path | Boundary tests at exact window edges, refill cap, key isolation |

## Follow-ups
- **Hierarchical limits** (per user and per org and global): check all; consume only if all pass (one Lua script over multiple keys in the same hash slot).
- **Cost-based limiting** (expensive endpoints cost 10 tokens): already supported via `cost`.
- **Client side:** a React/RN app hitting 429 should back off with jitter and honour `Retry-After`; batch or debounce user actions (search-as-you-type).
- **Fairness under overload:** rate limiting ≠ load shedding. Also shed by priority when the backend is saturated (adaptive concurrency limits).
