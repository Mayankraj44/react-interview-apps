# Node.js Backend — SDE-2 / SDE-3

## Core concepts

### Event loop (libuv phases)
```
timers → pending callbacks → idle/prepare → poll (I/O) → check (setImmediate) → close callbacks
```
- After **each** callback (Node ≥ 11): first the `process.nextTick` queue drains, then the Promise microtask queue drains.
- `setTimeout(fn, 0)` runs in the timers phase; `setImmediate` runs in the check phase. Inside an I/O callback, `setImmediate` always fires first.
- Network I/O uses the OS (epoll/kqueue), not threads. The **libuv thread pool** (default 4, `UV_THREADPOOL_SIZE`) handles `fs`, `dns.lookup`, `crypto.pbkdf2/scrypt`, and `zlib`.
- The golden rule: **don't block the loop**. CPU work or sync APIs (`fs.readFileSync`, `JSON.parse` on huge payloads, catastrophic regex) stall every request.

### Async model
- Promises and async/await. `await` in a loop runs requests one after another; `Promise.all` runs them in parallel.
- `Promise.all` fails as soon as one promise rejects. `allSettled` never rejects. `race` settles with the first result, success or failure. `any` resolves with the first success.
- Unhandled rejections crash the process in Node ≥ 15. Always handle them.

### Streams
- Readable, Writable, Duplex, Transform. **Backpressure:** `write()` returns `false` when the buffer is full → wait for `'drain'`. `pipeline()` handles this plus errors and cleanup.

### Scaling
- `cluster` / PM2: one process per core, so multi-core for I/O-bound apps.
- `worker_threads`: CPU-bound tasks inside one process, with shared memory possible (`SharedArrayBuffer`).
- `child_process`: run external binaries, or isolate work completely.

### Memory
- V8 heap: young generation (scavenge, fast) and old generation (mark-sweep-compact).
- Common leaks: unbounded caches/maps, forgotten event listeners or `setInterval`s, closures holding large objects, global arrays.
- `--max-old-space-size` sets the heap cap. Tools: `--inspect` plus Chrome DevTools heap snapshots, `clinic.js`, `heapdump`.

### Express / NestJS
- Middleware is a chain of `(req, res, next)` in registration order. Error middleware has 4 args: `(err, req, res, next)`.
- Express 4 doesn't catch rejected async handlers; wrap them or use Express 5. NestJS adds DI, modules, guards, interceptors and pipes on top of Express or Fastify.

### Database
- Connection pooling (`pg.Pool`): size it from the DB's `max_connections` divided by the number of app instances.
- N+1 queries → batch with `IN (...)` or DataLoader.
- Indexes: B-tree; composite indexes follow the leftmost-prefix rule; use `EXPLAIN ANALYZE`.
- Isolation levels:
  - Read Committed (the Postgres default): non-repeatable reads are possible.
  - Repeatable Read: a stable snapshot for the whole transaction.
  - Serializable: transactions can fail on conflict, so retry them.

---

## SDE-2 questions

### 1. What does this print?
```js
console.log('A');
setTimeout(() => console.log('B'), 0);
setImmediate(() => console.log('C'));
Promise.resolve().then(() => console.log('D'));
process.nextTick(() => console.log('E'));
console.log('F');
```
**Probe:** queue priorities. **Hint:** synchronous code first, then nextTick, then microtasks, then the loop phases.
<details><summary>Answer</summary>

`A F E D`, then `B C` or `C B`. From the main module, the order of timeout vs immediate isn't guaranteed (it depends on the loop start time). Inside an I/O callback, `C` always comes before `B`.
</details>

### 2. `Promise.all` vs `allSettled` vs `race` vs `any`: when do you use each?
<details><summary>Answer</summary>

- `all`: every result is needed, and any failure means the whole thing fails (e.g. fetch user and orders for one page).
- `allSettled`: best-effort batch, report each outcome (e.g. send 100 notifications).
- `race`: timeout wrapper: `Promise.race([p, timeout(2000)])`. The loser keeps running unless you cancel it with `AbortController`.
- `any`: first success wins (e.g. query several replicas or mirrors).
</details>

### 3. How do you handle errors in async Express routes?
**Probe:** knowing that Express 4 misses async errors.
<details><summary>Answer</summary>

```js
const ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.get('/users/:id', ah(async (req, res) => {
  const user = await svc.get(req.params.id);
  if (!user) throw Object.assign(new Error('Not found'), { status: 404 });
  res.json(user);
}));

app.use((err, req, res, next) => {
  req.log?.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Internal error' });
});
```
Express 5 forwards rejected promises to `next` natively. Also register `process.on('unhandledRejection')` and `process.on('uncaughtException')` to log, then exit and let the orchestrator restart the process. Don't keep running in an unknown state.
</details>

### 4. Process a 10 GB file without running out of memory
**Probe:** streams and backpressure.
<details><summary>Answer</summary>

```js
const { pipeline } = require('node:stream/promises');
const fs = require('node:fs');
const zlib = require('node:zlib');

await pipeline(
  fs.createReadStream('big.log'),
  zlib.createGzip(),
  fs.createWriteStream('big.log.gz'),
);
```
Memory stays bounded by `highWaterMark`. For line-by-line processing, use `readline.createInterface({ input: stream })` with `for await`. Prefer `pipeline` over `.pipe()`: it propagates errors and destroys all the streams.
</details>

### 5. Why might `crypto.pbkdf2` calls slow down other file reads?
**Probe:** the libuv thread pool.
<details><summary>Answer</summary>

Both use the libuv thread pool (default 4 threads). Four slow hashes take every thread, so `fs` calls wait in line. Fixes: raise `UV_THREADPOOL_SIZE` (before the pool is first used), move hashing to `worker_threads` or a separate service, or use an async-friendly algorithm with sensible cost parameters.
</details>

### 6. Write JWT auth middleware
<details><summary>Answer</summary>

```js
const jwt = require('jsonwebtoken');

function auth(req, res, next) {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Missing token' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}
```
Talking points: pin `algorithms` (blocks the `alg: none` attack), short-lived access token plus refresh token, revoking tokens (denylist or token version), and never putting secrets in the payload.
</details>

### 7. CommonJS vs ES modules
<details><summary>Answer</summary>

- CJS: `require` is synchronous, resolved at runtime, and exports are a copied object; `__dirname` is available.
- ESM: `import` is statically analysed (so tree-shaking works), loads asynchronously, supports top-level `await`, and its bindings are live. Use `import.meta.url` / `import.meta.dirname`.
- Interop: ESM can import CJS. CJS loads ESM via dynamic `import()`; newer Node also supports `require(esm)`.
- Use `"type": "module"` in package.json, or the `.mjs`/`.cjs` extensions.
</details>

### 8. Run 1,000 HTTP calls with at most 10 in flight
**Probe:** concurrency control without libraries.
<details><summary>Answer</summary>

```js
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;           // safe: no await between the read and the increment
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
```
Fails fast on the first error. For best-effort, catch inside `fn`. Libraries: `p-limit`, `p-map`.
</details>

### 9. Retry with exponential backoff and jitter
<details><summary>Answer</summary>

```js
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function retry(fn, { retries = 3, base = 100, isRetryable = () => true } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries || !isRetryable(err)) throw err;
      await sleep(base * 2 ** attempt * (0.5 + Math.random() / 2)); // jitter prevents retry storms
    }
  }
}
```
Only retry idempotent operations and transient errors (5xx, timeouts, `ECONNRESET`), never 4xx. Pair with a circuit breaker (e.g. `opossum`).
</details>

### 10. A list endpoint got slow as data grew. How do you debug it?
<details><summary>Answer</summary>

1. Measure first: APM or tracing to find where the time goes (DB, external calls, serialisation).
2. DB: `EXPLAIN ANALYZE` → missing index or sequential scan; N+1 queries from an ORM (`include`/join, or batch with DataLoader).
3. Pagination: replace `OFFSET` (scans and skips rows) with keyset pagination: `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20`.
4. Payload: select only the needed columns; compression.
5. Cache hot results in Redis with a TTL, plus invalidation.
6. Connection pool exhausted? Check pool wait time.
</details>

---

## SDE-3 questions

### 1. A CPU-heavy endpoint (PDF generation, image resize) hurts p99 for everyone. What do you do?
<details><summary>Answer</summary>

- Short term: move it to `worker_threads` behind a pool (e.g. `piscina`), so the main loop stays free.
- Better: make it asynchronous. The API enqueues a job (BullMQ/Kafka) and returns 202 with a job ID; separate worker services scale on their own; the client polls or receives a webhook.
- Isolation: separate deployments for CPU-bound and I/O-bound work, so they don't fight over resources.
- Measure: monitor event loop delay before and after.

```js
const { Worker } = require('node:worker_threads');
const runTask = data => new Promise((resolve, reject) => {
  const w = new Worker('./resize-worker.js', { workerData: data });
  w.once('message', resolve);
  w.once('error', reject);
  w.once('exit', code => code !== 0 && reject(new Error(`worker exit ${code}`)));
});
```
In production, use a worker pool. Spawning a worker per request is expensive.
</details>

### 2. Memory grows steadily until the pod gets OOMKilled. How do you find the leak?
<details><summary>Answer</summary>

1. Confirm it's the heap: watch `process.memoryUsage()` (`heapUsed` vs `rss` vs `external`). If RSS grows but the heap doesn't, look at Buffers or native addons.
2. Take heap snapshots a few minutes apart (`--inspect`, `v8.writeHeapSnapshot()`, or `--heapsnapshot-near-heap-limit`). Compare them and look at retainers for objects whose count keeps growing.
3. Usual suspects: in-memory caches without a size limit or TTL (use `lru-cache`), listeners added on every request (`MaxListenersExceededWarning`), timers never cleared, closures capturing `req`/`res`, unconsumed streams or promises.
4. Fix, then verify with a load test (autocannon/k6) while watching heap usage.
5. Set `--max-old-space-size` to about 75% of the container memory limit, so V8 collects garbage before the kernel kills the pod.
</details>

### 3. How do you monitor event loop health?
<details><summary>Answer</summary>

```js
const { monitorEventLoopDelay } = require('node:perf_hooks');
const h = monitorEventLoopDelay({ resolution: 20 });
h.enable();
setInterval(() => {
  metrics.gauge('eventloop.delay.p99_ms', h.percentile(99) / 1e6);
  h.reset();
}, 10_000).unref();
```
Alert when p99 stays above ~100 ms. Also watch event loop utilisation (`performance.eventLoopUtilization()`), GC pause times, and active handles. Use it for load shedding: return 503 when lag passes a threshold (`under-pressure` for Fastify).
</details>

### 4. Implement graceful shutdown for Kubernetes
<details><summary>Answer</summary>

```js
const server = app.listen(3000);
let shuttingDown = false;

app.get('/healthz/ready', (req, res) => res.sendStatus(shuttingDown ? 503 : 200));

process.on('SIGTERM', () => {
  shuttingDown = true;                          // readiness fails → removed from Service endpoints
  server.close(async () => {                    // stop accepting; wait for in-flight requests
    await Promise.allSettled([db.end(), redis.quit(), consumer.disconnect()]);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 25_000).unref(); // must be < terminationGracePeriodSeconds (30s default)
});
```
Notes: keep-alive connections can hold `server.close` open → call `server.closeIdleConnections()` (Node 18.2+). Kafka consumers should commit offsets before disconnecting. A `preStop` sleep covers the endpoint-propagation delay.
</details>

### 5. Make `POST /payments` idempotent
**Probe:** race-safe dedup, storing the response.
<details><summary>Answer</summary>

```js
// ioredis client assumed
async function idempotency(req, res, next) {
  const key = req.get('Idempotency-Key');
  if (!key) return res.status(400).json({ error: 'Idempotency-Key required' });
  const rkey = `idem:${req.user.id}:${key}`;

  const claimed = await redis.set(rkey, JSON.stringify({ state: 'PENDING' }), 'EX', 86400, 'NX');
  if (!claimed) {
    const rec = JSON.parse(await redis.get(rkey));
    if (rec.state === 'PENDING') return res.status(409).json({ error: 'Request in progress' });
    return res.status(rec.status).json(rec.body);   // replay the stored response
  }

  const json = res.json.bind(res);
  res.json = body => {
    const write = res.statusCode >= 500
      ? redis.del(rkey)                              // let the client retry server errors
      : redis.set(rkey, JSON.stringify({ state: 'DONE', status: res.statusCode, body }), 'EX', 86400);
    write.catch(err => req.log?.error(err));
    return json(body);
  };
  next();
}
```
SDE-3 points:
- Scope keys per user.
- Store a hash of the request body and reject a reused key that comes with a different payload (422).
- For money, also enforce a unique constraint in the DB (`payments.idempotency_key`), because Redis is not durable.
- Pass the key through to the PSP.
</details>

### 6. Prevent overselling when two requests buy the last item
<details><summary>Answer</summary>

```js
// Atomic conditional update: no read-then-write race
const { rowCount } = await pool.query(
  'UPDATE inventory SET stock = stock - $2 WHERE sku = $1 AND stock >= $2',
  [sku, qty],
);
if (rowCount === 0) throw Object.assign(new Error('Out of stock'), { status: 409 });
```
Alternatives:
- Pessimistic lock: `SELECT ... FOR UPDATE` inside a transaction. Simple, but serialises requests on a hot row.
- Optimistic lock: a `version` column; `UPDATE ... WHERE version = $v`; retry on conflict.
- Very high contention (flash sale): atomic Redis Lua decrement in front, the DB as the final guard, and async order creation.

The anti-pattern is `SELECT stock` → check in JS → `UPDATE`. That's a race.
</details>

### 7. Propagate a request ID and trace context through all async calls without passing it around
<details><summary>Answer</summary>

```js
const { AsyncLocalStorage } = require('node:async_hooks');
const { randomUUID } = require('node:crypto');
const als = new AsyncLocalStorage();

app.use((req, res, next) => {
  const reqId = req.get('x-request-id') || randomUUID();
  res.set('x-request-id', reqId);
  als.run({ reqId, userId: req.user?.id }, next);
});

const log = (msg, extra = {}) =>
  console.log(JSON.stringify({ ts: Date.now(), ...als.getStore(), msg, ...extra }));
```
Forward `x-request-id` (or W3C `traceparent`) on outgoing HTTP calls and Kafka headers. In production, OpenTelemetry auto-instrumentation does this and uses ALS internally.
</details>

### 8. Scale a WebSocket (Socket.IO) service across instances
<details><summary>Answer</summary>

- Connections are stateful, so the LB needs sticky sessions if long-polling is enabled, or WebSocket-only transport.
- Cross-instance broadcast: `@socket.io/redis-adapter` (pub/sub) or Redis Streams. At very large scale, Kafka with a gateway → user mapping.
- Presence: Redis with TTL heartbeats.
- Capacity: about 10k–100k connections per instance depending on message rate; tune ulimit and keep-alive.
- Reconnect storms after a deploy: jittered client reconnects, rolling deploys, connection draining.
</details>

### 9. Publish an event reliably after a DB write (avoid dual writes)
<details><summary>Answer</summary>

The problem: `await db.insert(order); await kafka.send(event)`. A crash between the two calls leaves the system inconsistent.

**Transactional outbox:**
```js
const client = await pool.connect();
try {
  await client.query('BEGIN');
  const { rows: [order] } = await client.query(
    'INSERT INTO orders (user_id, total) VALUES ($1, $2) RETURNING id', [userId, total]);
  await client.query(
    'INSERT INTO outbox (aggregate_id, type, payload) VALUES ($1, $2, $3)',
    [order.id, 'OrderCreated', JSON.stringify({ orderId: order.id, total })]);
  await client.query('COMMIT');
} catch (e) {
  await client.query('ROLLBACK'); throw e;
} finally {
  client.release();
}
```
A relay (poller using `FOR UPDATE SKIP LOCKED`, or Debezium CDC) publishes outbox rows to Kafka and marks them sent. Delivery is at least once, so consumers dedup by event ID.
</details>

### 10. Express vs Fastify vs NestJS: what would you choose for a new service?
<details><summary>Answer</summary>

- **Express**: the largest ecosystem, minimal, slower, no built-in structure. Fine for small services.
- **Fastify**: roughly 2× the throughput, schema-based validation and serialisation (JSON Schema), plugin encapsulation, first-class TypeScript. A good default for performance-sensitive APIs.
- **NestJS**: an opinionated architecture (DI, modules, decorators) on top of Express or Fastify. Good for large teams and consistent conventions, at the cost of boilerplate and a learning curve.

An SDE-3 answer ties the choice to team size, performance needs, existing standards, and hiring, not just benchmarks.
</details>

---

## Common follow-ups
- "Is Node single-threaded?" JS runs on one thread; libuv and the OS do I/O in parallel; worker threads exist.
- "How do you handle secrets?" Environment variables from a secret manager (Vault/KMS), never committed; rotate them.
- "How do you secure an API?" Validation (zod/joi), helmet, rate limits, parameterised queries, CORS allowlist, `npm audit` / Snyk, least privilege.
- "How do you test?" Unit tests (Jest/Vitest), integration tests with Testcontainers, contract tests (Pact), load tests (k6).
- "TypeScript benefits?" Catches errors at compile time, refactoring, self-documenting contracts. Runtime validation is still needed at the edges.
