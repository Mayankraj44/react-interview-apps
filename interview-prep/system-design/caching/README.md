# Caching

> **One-liner:** keep a copy of expensive-to-get data closer to the reader, so most reads skip the slow path. You trade freshness and complexity for latency, throughput, and cost.

```mermaid
flowchart LR
  RN[React Native app<br/>React Query cache + image disk cache] -->|HTTPS| CDN[CDN edge cache]
  WEB[Web client<br/>browser HTTP cache] -->|HTTPS| CDN
  CDN -->|cache miss| GW[API gateway]
  GW --> SVC[Product service<br/>in-process LRU = L1]
  SVC -->|1 GET key| REDIS[(Redis = L2)]
  SVC -->|2 on miss SELECT| DB[(Postgres)]
  SVC -->|3 SET key EX ttl| REDIS
  DB -. CDC event: row changed .-> INV[Invalidator worker]
  INV -. DEL key / purge URL .-> REDIS
  INV -. purge .-> CDN
```

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Service
  participant R as Redis
  participant D as DB
  C->>S: GET /products/42
  S->>R: GET product:v1:42
  alt cache hit
    R-->>S: JSON
  else cache miss
    R-->>S: nil
    S->>D: SELECT * FROM products WHERE id = 42
    D-->>S: row
    S->>R: SET product:v1:42 JSON EX 300 with jitter
  end
  S-->>C: 200 OK, ETag and Cache-Control
  Note over S,D: Write path - UPDATE row in DB first, then DEL product:v1:42
```

## 1. What it is & core usage

A cache is a fast, usually smaller store holding a copy of data whose source of truth lives elsewhere. Caches appear at every layer:

| Layer | Example | Typical TTL | Owner |
|---|---|---|---|
| Client memory | React Query / Apollo cache, Redux selectors (memoised) | seconds–minutes (`staleTime`) | Mobile/web dev |
| Client disk | `expo-image` / FastImage disk cache, MMKV/AsyncStorage persisted queries | hours–days | Mobile dev |
| HTTP / browser | `Cache-Control`, `ETag` → `304 Not Modified` | per response | Backend |
| CDN edge | CloudFront/Akamai/Fastly for images, JS bundles, cacheable GET APIs | minutes–days | Platform |
| App in-process (L1) | `lru-cache` in Node: config, feature flags, hot keys | seconds | Backend |
| Distributed (L2) | Redis / Memcached: sessions, product details, computed feeds | minutes–hours | Backend |
| Database | Postgres buffer pool, materialised views, query result caches | automatic | DBA |

**Read/write strategies:**

| Strategy | How | Use for | Risk |
|---|---|---|---|
| **Cache-aside** (lazy) | App reads cache → on miss reads DB, then populates the cache. On write: update DB, then **delete** the key | Default for read-heavy APIs | Brief staleness; stampede on hot misses |
| Read-through | Cache library loads from DB on a miss | Same as above, less app code | Library lock-in |
| Write-through | Write the cache and DB synchronously | Read-after-write consistency on hot data | Higher write latency; caches unread data |
| Write-behind (write-back) | Write the cache, flush to DB asynchronously | Counters, analytics, high write rates | Data loss if the cache dies before flushing |
| Refresh-ahead | Refresh before TTL expiry if the key is hot | Predictable hot keys (homepage, config) | Wasted refreshes |

**Eviction:** LRU (recency, the default), LFU (frequency; resists one-off scans), TTL (time-based), size/byte-bounded. Redis policies: `allkeys-lru`, `allkeys-lfu`, `volatile-ttl`, …

## 2. Why it is used
- **Latency:** Redis GET ≈ 0.2–0.5 ms in the same data centre vs 5–50 ms for a DB query. CDN edge ≈ 10–30 ms vs 150–300 ms to the origin for a user in another region.
- **Throughput / cost:** a 95% hit rate means the DB sees 1/20th of the read load, so you can defer sharding and buy smaller instances.
- **Resilience:** serving stale data (`stale-while-revalidate`, `stale-if-error`) keeps the app usable when the origin is degraded.
- **Mobile UX:** an instant screen render from cached data while refetching in the background; offline reads; fewer bytes over cellular.

## 3. When to use — and when NOT to use

| Use when | Avoid (or be very careful) when |
|---|---|
| Read:write ratio is high (≥ 10:1) | Data changes on almost every read (hit rate would be tiny) |
| Data tolerates seconds–minutes of staleness (catalogue, profiles, feeds) | Strong consistency is required: **inventory decrement, balances, payments**. Read the source of truth or use conditional writes |
| Results are expensive to compute (aggregations, ranked feeds, ML scores) | The DB query is already fast and the load is low (premature optimisation adds failure modes) |
| Access is skewed: a small hot set (Zipf / 80-20) | Access is uniformly random over a huge keyspace (cache thrashing) |
| Responses are public and identical across users (CDN) | Responses are personalised or authorised (CDN caching can leak data; use `Cache-Control: private`) |

## 4. Disadvantages, failure modes & trade-offs

| Failure mode | Symptom | Mitigation |
|---|---|---|
| **Stale data** | User updates their profile and still sees the old one | Delete on write; short TTL; versioned keys (`product:v{version}:42`); read-your-writes by bypassing the cache for the writer for N seconds |
| **Cache-aside race** | Reader A misses, reads the old row; writer updates DB + deletes the key; A then SETs the *old* value → stale until TTL | Short TTLs; delayed double-delete; CDC-driven invalidation; write a version and use `SET` only if newer (Lua) |
| **Stampede / thundering herd** | A hot key expires → 10k concurrent misses hit the DB | Single-flight (coalesce in-process), distributed lock (`SET lock NX PX`), refresh-ahead, serve stale while one worker refreshes |
| **Penetration** | Requests for non-existent IDs always miss → DB hammered (often an attack) | Cache negatives (`__null__`, short TTL); Bloom filter of valid IDs; input validation |
| **Avalanche** | Many keys share the same TTL (bulk-loaded) → mass expiry | TTL jitter (±10–20%); staggered warm-up |
| **Hot key** | One Redis shard pegged at 100% CPU (celebrity post, flash-sale SKU) | L1 in-process cache; key replication (`key#0..N`, random read); request coalescing |
| **Cache down** | Every request falls through to the DB → cascading failure | Circuit breaker; rate-limit misses; DB capacity plan for N% of traffic; Redis replicas + Sentinel/Cluster |
| **Cold start** | Deploy or failover empties the cache → latency spike | Warm-up jobs; persistent cache (Redis RDB/AOF); gradual traffic shift |
| **Memory blowup** | Evictions spike, hit rate drops | Size-bounded caches, sensible TTLs, compact serialisation, `maxmemory-policy` |
| **Data leak via shared cache** | User A sees user B's data from the CDN | `Cache-Control: private`/`no-store` on personalised responses; never cache on a URL that lacks the user dimension |

**Core trade-off:** every cache is a **second copy**, so you have a consistency problem. Choose explicitly per data type: *how stale is acceptable, and who invalidates?*

## 5. Real-world example — e-commerce product page (web + React Native)

**Scenario:** a product detail page gets 50k RPS during a sale; the catalogue changes a few times per day per item, but price and stock change often.

1. **Split the data by volatility.** Static details (title, images, specs) are cacheable for minutes to hours. **Price and stock** come from a separate endpoint with a 5–10 s TTL, or are pushed. The checkout always re-validates price and stock against the DB.
2. **CDN** caches `GET /products/42` with `s-maxage=300, stale-while-revalidate=60`. Images are served from the CDN with long `max-age` + fingerprinted URLs (`/img/42.abc123.webp`), so they never need invalidation.
3. **Service** uses cache-aside on Redis with TTL jitter and single-flight. A CDC worker (Debezium → Kafka) deletes the Redis key and purges the CDN path when a product row changes.
4. **React Native client:**
   - React Query with `staleTime: 60s` renders cached data instantly, then refetches in the background.
   - Persisted to MMKV/AsyncStorage, so a cold start shows the last-seen catalogue (even offline).
   - `expo-image` with `cachePolicy="memory-disk"` avoids re-downloading images while scrolling the FlatList.
   - Price is shown with a "refreshing" state; the cart screen always refetches price/stock (`staleTime: 0`).
   - ETags make refetches cheap: `304` responses carry no body, saving cellular data.

**Impact:** origin DB reads drop by about 95%, p99 page latency falls from ~400 ms to ~40 ms, and the mobile app opens to content even on flaky networks. The risk accepted is that the catalogue may be ~1 minute stale; price correctness is guaranteed at checkout.

## 6. Minimal reference implementation

### 6.1 Cache-aside with single-flight, negative caching, and TTL jitter (Node + ioredis)
```ts
// cache.ts
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
const inflight = new Map<string, Promise<unknown>>(); // per-process request coalescing
const NULL_SENTINEL = '__null__';

const withJitter = (ttlSeconds: number) => Math.round(ttlSeconds * (0.9 + Math.random() * 0.2));

export async function cached<T>(
  key: string,
  ttlSeconds: number,
  load: () => Promise<T | null>,
): Promise<T | null> {
  const hit = await redis.get(key);
  if (hit !== null) return hit === NULL_SENTINEL ? null : (JSON.parse(hit) as T);

  const pending = inflight.get(key);
  if (pending) return pending as Promise<T | null>;

  const p = (async () => {
    try {
      const value = await load();
      if (value === null) await redis.set(key, NULL_SENTINEL, 'EX', 30); // negative cache: short TTL
      else await redis.set(key, JSON.stringify(value), 'EX', withJitter(ttlSeconds));
      return value;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

export const invalidate = (key: string) => redis.del(key);
```

### 6.2 Express route with HTTP caching + write-path invalidation
```ts
// products.routes.ts
import express from 'express';
import { cached, invalidate } from './cache';
import { productRepo } from './productRepo'; // findById(id) / update(id, patch) → { id, version, ... } | null

const router = express.Router();
const key = (id: string) => `product:v1:${id}`; // bump v1 → v2 when the cached shape changes

router.get('/products/:id', async (req, res, next) => {
  try {
    const product = await cached(key(req.params.id), 300, () => productRepo.findById(req.params.id));
    if (!product) return res.sendStatus(404);

    const etag = `"${product.version}"`;
    res.set({
      ETag: etag,
      'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=60',
    });
    if (req.get('If-None-Match') === etag) return res.sendStatus(304);
    res.json(product);
  } catch (err) {
    next(err);
  }
});

router.patch('/products/:id', async (req, res, next) => {
  try {
    const updated = await productRepo.update(req.params.id, req.body); // 1. write the source of truth
    await invalidate(key(req.params.id));                               // 2. then delete (never "update") the cache
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

export default router;
```

### 6.3 Redis server config (cache-only node)
```conf
maxmemory 4gb
maxmemory-policy allkeys-lfu   # resists one-off scans better than LRU for catalogue traffic
save ""                        # pure cache: no RDB snapshots (enable if warm restarts matter)
```

### 6.4 React Native client cache (React Query + persistence + images)
```tsx
// queryClient.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Image } from 'expo-image';
import type { ReactNode } from 'react';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,            // serve from memory for 60 s without refetching
      gcTime: 24 * 60 * 60_000,     // keep unused data 24 h, so it can be persisted
      retry: 2,
      refetchOnReconnect: true,
    },
  },
});

const persister = createAsyncStoragePersister({ storage: AsyncStorage });

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 24 * 60 * 60_000 }}>
      {children}
    </PersistQueryClientProvider>
  );
}

// Volatile data opts out per query:
// useQuery({ queryKey: ['stock', id], queryFn: () => api.stock(id), staleTime: 0 });

export const ProductImage = ({ uri }: { uri: string }) => (
  <Image source={{ uri }} cachePolicy="memory-disk" style={{ width: 120, height: 120 }} />
);
```

## 7. Interview checklist
- Why **delete** rather than update the cache on write? (Two concurrent writers can set the cache in the opposite order from their DB commits.)
- Walk through the cache-aside race and give two mitigations.
- Stampede vs penetration vs avalanche: define each and fix it.
- How do you cache personalised responses? (Key includes the userId, `Cache-Control: private`, never at the CDN.)
- How do you pick a TTL? (By staleness tolerance, change rate, and the cost of a miss. Add jitter.)
- LRU vs LFU: which fits a catalogue being crawled by bots? (LFU.)
- On mobile, `staleTime` vs `gcTime` in React Query, and when to persist the cache to disk.
