# 05 · Concurrency Primitives in JS — Async Semaphore, Mutex, Single-Flight

> **Round:** DSA / JS fundamentals (common in full-stack and frontend platform loops) · **Time box:** 45 min · **Level:** SDE-2 (semaphore + mutex) / SDE-3 (cancellation, fairness, single-flight, real use cases)

## Prompt (as the interviewer says it)
> "JavaScript is single-threaded, yet we still have race conditions. Implement an async `Semaphore(n)` that limits concurrent async tasks, a `Mutex` on top of it, and a `singleFlight(fn)` wrapper that deduplicates concurrent calls with the same key. Support cancellation of a waiting acquire. Then tell me where you'd use each in a React app and a Node service."

## Clarifying questions a strong candidate asks
1. Must waiters be served **FIFO** (fair)? → Yes, no barging.
2. What if `release` is called twice? → It must be harmless (idempotent).
3. Cancellation: an `AbortSignal` passed to `acquire`? What happens to an already-acquired permit? → Abort only removes a *waiting* acquire; a held permit must be released by its holder.
4. Does `singleFlight` cache results after completion? → No. It only shares in-flight promises; failures aren't cached either.

## Why races exist in single-threaded JS
Every `await` is a point where other code runs. Two event handlers can both read `token === expired`, both start a refresh, and both write. **Interleaving, not parallelism**, causes the bug.

## Solution

```ts
// concurrency.ts
type Waiter = {
  resolve: (release: () => void) => void;
  reject: (reason: unknown) => void;
  signal?: AbortSignal;
  onAbort?: () => void;
};

const abortReason = (signal: AbortSignal): unknown =>
  signal.reason ?? Object.assign(new Error('Aborted'), { name: 'AbortError' });

export class Semaphore {
  private available: number;
  private readonly waiters: Waiter[] = []; // FIFO queue

  constructor(permits: number) {
    if (!Number.isInteger(permits) || permits < 1) throw new RangeError('permits must be a positive integer');
    this.available = permits;
  }

  get pending(): number {
    return this.waiters.length;
  }

  /** Resolves with a release function. Release exactly once (extra calls are ignored). */
  acquire(signal?: AbortSignal): Promise<() => void> {
    if (signal?.aborted) return Promise.reject(abortReason(signal));
    if (this.available > 0 && this.waiters.length === 0) {
      this.available--;
      return Promise.resolve(this.createRelease());
    }
    return new Promise((resolve, reject) => {
      const waiter: Waiter = { resolve, reject };
      if (signal) {
        waiter.signal = signal;
        waiter.onAbort = () => {
          const i = this.waiters.indexOf(waiter);
          if (i !== -1) {
            this.waiters.splice(i, 1); // never got a permit, so nothing to release
            reject(abortReason(signal));
          }
        };
        signal.addEventListener('abort', waiter.onAbort, { once: true });
      }
      this.waiters.push(waiter);
    });
  }

  async run<T>(fn: () => Promise<T> | T, signal?: AbortSignal): Promise<T> {
    const release = await this.acquire(signal);
    try {
      return await fn();
    } finally {
      release(); // always release, even if fn throws
    }
  }

  private createRelease(): () => void {
    let released = false;
    return () => {
      if (released) return; // idempotent: a double release would inflate the permit count
      released = true;
      const next = this.waiters.shift();
      if (next) {
        if (next.signal && next.onAbort) next.signal.removeEventListener('abort', next.onAbort);
        next.resolve(this.createRelease()); // hand the permit directly to the next waiter: FIFO, no barging
      } else {
        this.available++;
      }
    };
  }
}

export class Mutex {
  private readonly sem = new Semaphore(1);
  get locked(): boolean {
    return this.sem.pending > 0 || this.isHeld;
  }
  private isHeld = false;

  async runExclusive<T>(fn: () => Promise<T> | T, signal?: AbortSignal): Promise<T> {
    return this.sem.run(async () => {
      this.isHeld = true;
      try {
        return await fn();
      } finally {
        this.isHeld = false;
      }
    }, signal);
  }
}

/** Concurrent calls with the same key share one in-flight promise. Nothing is cached after settling. */
export function singleFlight<K, T>(fn: (key: K) => Promise<T>): (key: K) => Promise<T> {
  const inflight = new Map<K, Promise<T>>();
  return (key: K) => {
    const existing = inflight.get(key);
    if (existing) return existing;
    const p = fn(key).finally(() => inflight.delete(key)); // failures aren't cached: the next call retries
    inflight.set(key, p);
    return p;
  };
}

/** Bounded-concurrency map, e.g. upload 100 files with at most 4 in flight. */
export async function mapWithLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const sem = new Semaphore(limit);
  return Promise.all(items.map((item, i) => sem.run(() => fn(item, i))));
}
```

### Complexity
- `acquire`/`release`: O(1) amortised. `Array.shift` is O(n) in theory; use a linked list or head-index queue if thousands wait.
- Aborting a waiter: O(n) `indexOf`; fine for typical queue sizes.

### Tests
```ts
import assert from 'node:assert/strict';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 1. Never exceeds the limit
{
  const sem = new Semaphore(2);
  let active = 0;
  let peak = 0;
  await Promise.all(
    Array.from({ length: 8 }, () =>
      sem.run(async () => {
        active++;
        peak = Math.max(peak, active);
        await sleep(5);
        active--;
      }),
    ),
  );
  assert.equal(peak, 2);
}

// 2. FIFO order
{
  const mutex = new Mutex();
  const order: number[] = [];
  await Promise.all([1, 2, 3, 4].map((n) => mutex.runExclusive(async () => { await sleep(2); order.push(n); })));
  assert.deepEqual(order, [1, 2, 3, 4]);
}

// 3. Double release doesn't inflate permits
{
  const sem = new Semaphore(1);
  const release = await sem.acquire();
  release();
  release();
  await sem.acquire();                       // takes the only permit
  let acquired = false;
  void sem.acquire().then(() => { acquired = true; });
  await sleep(5);
  assert.equal(acquired, false);             // still exactly one permit in the system
}

// 4. Aborting a waiter removes it; the permit goes to the next waiter
{
  const sem = new Semaphore(1);
  const release = await sem.acquire();
  const ac = new AbortController();
  const aborted = sem.acquire(ac.signal);
  const next = sem.acquire();
  ac.abort();
  await assert.rejects(aborted, { name: 'AbortError' });
  release();
  const releaseNext = await next;            // resolves: the aborted waiter was skipped
  releaseNext();
  assert.equal(sem.pending, 0);
}

// 5. Errors release the permit
{
  const sem = new Semaphore(1);
  await assert.rejects(sem.run(async () => { throw new Error('boom'); }));
  await sem.run(async () => undefined);      // would hang if the permit leaked
}

// 6. singleFlight shares in-flight calls and doesn't cache failures
{
  let calls = 0;
  const refresh = singleFlight(async (_: 'token') => { calls++; await sleep(5); if (calls === 1) throw new Error('fail'); return `t${calls}`; });
  const results = await Promise.allSettled([refresh('token'), refresh('token'), refresh('token')]);
  assert.equal(calls, 1);
  assert.ok(results.every((r) => r.status === 'rejected'));
  assert.equal(await refresh('token'), 't2'); // the failure wasn't cached
}

// 7. mapWithLimit keeps result order
{
  const out = await mapWithLimit([30, 10, 20], 2, async (ms, i) => { await sleep(ms); return i; });
  assert.deepEqual(out, [0, 1, 2]);
}
console.log('concurrency tests passed');
```

## Where to use each
| Primitive | React / React Native | Node service |
|---|---|---|
| **Semaphore** | Limit parallel image/file uploads (e.g. 3 on cellular); cap concurrent image decodes in a virtualized list | Bound outbound calls to a rate-limited partner API; limit concurrent heavy jobs per pod |
| **Mutex** | Serialise writes to local storage / IndexedDB for one key; serialise mutations to the same entity in an offline queue | Serialise access to an in-process resource (a file, an in-memory index rebuild). **Not** across pods: use DB row locks or Redis locks with fencing tokens |
| **singleFlight** | **Token refresh:** five parallel 401s → one `/auth/refresh` call, all five retry with the new token. Deduplicate identical GETs | Cache stampede protection (one DB load per hot key per pod); dedupe concurrent config fetches |

## Rubric
| Dimension | No hire | SDE-2 hire | SDE-3 hire |
|---|---|---|---|
| Concept | "JS is single-threaded, so no races" | Explains interleaving at `await` points | Gives concrete production races (refresh storms, double submits, stale-closure writes) |
| Semaphore | Busy-waits / polls with `setTimeout` | Promise-based queue; correct permit accounting; release in `finally` | FIFO hand-off (no barging), idempotent release, AbortSignal for waiters, error safety |
| Mutex & single-flight | Uses a boolean flag that races | Mutex via Semaphore(1); explains single-flight | Chooses single-flight over a mutex for refresh (shared result vs serialised repeats); no caching of failures |
| Testing | None | Concurrency-limit test | Tests FIFO, double release, abort, error paths, ordering |
| Distributed awareness | — | — | Knows in-process locks don't span pods/tabs; mentions Redis locks with fencing, DB advisory locks, the Web Locks API / BroadcastChannel for cross-tab token refresh |

## Follow-ups
- **Timeouts:** `acquire(AbortSignal.timeout(2000))` works out of the box.
- **Read-write lock:** many readers or one writer; with writer preference to avoid starvation.
- **Cross-tab token refresh on the web:** `navigator.locks.request('refresh', async () => …)` so only one tab refreshes; broadcast the new token via `BroadcastChannel`.
- **Distributed mutex:** Redis `SET key token NX PX ttl` + Lua compare-and-delete to release; **fencing tokens** so a paused holder can't write after its lease expired.
