# System Design — SDE-2 / SDE-3

SDE-2 is judged on a working, reasonable design with clear components. SDE-3 is judged on trade-offs, failure modes, scale numbers, and driving the conversation.

## Framework (45–60 min)

1. **Requirements (5 min)**: functional (3–5 core features) and non-functional (latency, availability, consistency, scale). State what is out of scope.
2. **Estimates (5 min)**: QPS, storage, bandwidth. Peak ≈ 2–10× average.
3. **API (5 min)**: main endpoints, with idempotency and pagination.
4. **Data model (5 min)**: entities, access patterns → SQL or NoSQL, partition key.
5. **High-level design (10 min)**: client → LB → services → cache → DB → queue → workers.
6. **Deep dives (15 min)**: the bottleneck, hot keys, consistency, failure handling.
7. **Wrap-up**: monitoring, alerting, what you'd do next.

### Numbers to know
| | |
|---|---|
| 1 day | ~86,400 s ≈ 10⁵ s |
| 1M req/day | ~12 QPS |
| Memory read / SSD read / same-DC round trip / cross-region | ~100 ns / ~100 µs / ~0.5 ms / ~100 ms |
| Single Redis node | ~100k ops/s |
| Single Postgres (well-indexed) | ~5–20k simple QPS |
| Kafka partition | ~10 MB/s write |

## Core concepts

**Caching**
- Cache-aside (most common): read cache → on miss read DB, then fill the cache. Write: update DB, then **delete** the cache key.
- Write-through: write cache and DB together, so the cache is always warm. Write-behind: fast writes, but you can lose data.
- Pitfalls:
  - Stampede on a hot-key miss → request coalescing, lock, early refresh.
  - Penetration (keys that don't exist) → cache nulls, bloom filter.
  - Avalanche (many keys expire at once) → TTL jitter.

**Scaling data**
- Replication: leader-follower gives read scale, but replica lag means a user can miss their own write → route reads after a write to the leader. Multi-leader/leaderless means conflicts (LWW, CRDTs, vector clocks).
- Sharding: by hash (even spread, range queries are hard) or by range (good for range queries, but hot spots). Consistent hashing limits data movement when nodes change.
- Hot keys: add a random suffix to split the key, cache locally, or give it a dedicated shard.

**Consistency**
- CAP: during a partition, choose C or A. PACELC: otherwise, choose latency or consistency.
- Strong (inventory, payments) vs eventual (feeds, counts, search index).
- Quorum: R + W > N gives read-your-writes.

**Async and messaging**
- Queues decouple, absorb spikes, and allow retries. Kafka: partitioned log, ordered per partition, replayable. SQS/RabbitMQ: work queues.
- Delivery is at-least-once, so **consumers must be idempotent** (dedup by event ID).
- Outbox pattern: write the business row and the event row in one DB transaction; a relay publishes the event. This avoids the dual-write problem.
- Saga: a distributed transaction built from local transactions plus compensating actions (orchestrated or choreographed).

**Rate limiting algorithms**
- Fixed window: simple, but allows bursts at window edges.
- Sliding log: exact, but memory-heavy.
- Sliding window counter: a good approximation.
- Token bucket: allows bursts and is the most common.
- Leaky bucket: smooths output.

**Reliability**
- Timeouts, retries with exponential backoff and jitter, circuit breakers, bulkheads, load shedding, graceful degradation.
- Idempotency keys on all mutating APIs.
- Health checks, multi-AZ, defined RPO/RTO.

**Observability**
- RED metrics (rate, errors, duration) per service.
- Distributed tracing.
- SLOs and error budgets.

---

## SDE-2 questions

### 1. URL shortener
**Probe:** ID generation, read-heavy caching. **Hint:** reads outnumber writes about 100:1.
<details><summary>Answer outline</summary>

- API: `POST /urls {longUrl}` → `shortCode`; `GET /{code}` → 301/302.
- Scale: 100M new URLs/month ≈ 40 writes/s, ≈ 4k reads/s. Storage over 5 yrs ≈ 6B rows × 500 B ≈ 3 TB.
- IDs: base62 of a counter. 7 chars gives 62⁷ ≈ 3.5T codes. Pre-allocate counter ranges per app server (e.g. blocks of 10k from ZooKeeper or a DB sequence), so there are no collisions and no coordination per request. Alternative: hash plus collision check.
- Store: KV store (DynamoDB/Cassandra) with `code → longUrl, userId, expiry`.
- Cache: Redis in front for hot codes; the CDN can cache the redirect.
- 301 vs 302: 301 is cached by browsers, so you lose analytics. Use 302 if you need click tracking.
- Analytics: emit click events to Kafka and aggregate asynchronously.
</details>

### 2. Rate limiter (API gateway)
**Probe:** algorithm choice, distributed counters. **Hint:** token bucket in Redis.
<details><summary>Answer outline</summary>

- Where: gateway or middleware. Key by userId, API key, or IP.
- Algorithm: token bucket in Redis, made atomic with a Lua script that stores `tokens` and `last_refill` per key.
- Response: 429 with `Retry-After` and `X-RateLimit-Remaining` headers.
- If Redis goes down: fail open (availability) or fail closed (protection). Say which and why.
- At large scale: a local in-memory limiter plus periodic sync to Redis. This trades accuracy for latency.
- Rules config: stored in a DB, cached in the gateway, hot-reloaded.
</details>

### 3. Notification service (email/SMS/push)
**Probe:** async fan-out, retries, user preferences. **Hint:** a queue per channel.
<details><summary>Answer outline</summary>

- Flow: producer services → Notification API (validate, check preferences, render template) → Kafka topic per channel → channel workers → providers (SES, Twilio, FCM/APNs).
- Idempotency: `notificationId` dedup in Redis or the DB.
- Retries with backoff, then a DLQ. Fail over to a second provider if one goes down.
- Priority: separate topics for transactional (OTP) and marketing messages.
- Rate limit per user (no spam) and per provider (respect their quotas).
- Tracking: delivery and open status from provider webhooks.
</details>

### 4. Real-time leaderboard
**Probe:** knowing which data structure fits. **Hint:** Redis sorted sets.
<details><summary>Answer outline</summary>

- `ZINCRBY lb:{gameId} delta userId`; top N via `ZREVRANGE 0 N-1 WITHSCORES`; a user's rank via `ZREVRANK`. All are O(log n).
- Persist score events to a DB so the board can be rebuilt.
- Very large boards: shard by score range, or keep an exact top-K plus approximate rank (percentile buckets) for everyone else.
- Time-windowed boards: one key per day/week, with TTL.
</details>

### 5. 1:1 chat
**Probe:** persistent connections, delivery semantics. **Hint:** WebSockets plus a user→gateway mapping.
<details><summary>Answer outline</summary>

- Clients keep a WebSocket to a gateway fleet. Redis stores `userId → gatewayId` (presence).
- Send: persist the message to Cassandra (partition key `conversationId`, clustering by `messageId`), look up the recipient's gateway, forward via pub/sub.
- If the recipient is offline, send a push notification. The client syncs by `lastMessageId` on reconnect.
- Ordering: per-conversation, sortable IDs (Snowflake).
- Delivery receipts: sent, delivered and read are separate acks.
</details>

### 6. Distributed cache
**Probe:** partitioning and eviction. **Hint:** consistent hashing with virtual nodes.
<details><summary>Answer outline</summary>

- Client-side or proxy routing using a consistent-hash ring with virtual nodes.
- Each node: hashmap plus LRU, with TTL.
- Replication: a replica per shard for availability. Asynchronous, so failover can lose recent writes.
- Hot keys: replicate the hot key to several nodes, or use a client-side L1 cache.
- Adding a node moves only about 1/N of the keys.
</details>

### 7. Web crawler
**Probe:** politeness, dedup, scale. **Hint:** URL frontier with per-host queues.
<details><summary>Answer outline</summary>

- Seed URLs → frontier (prioritised, with per-host queues for politeness and robots.txt) → fetchers → parser → new URLs, deduplicated with a bloom filter or URL-hash set → frontier.
- Content dedup with SimHash. Store raw pages in blob storage and metadata in a DB.
- Spider traps: depth limit, URL normalisation.
- Workers are stateless; the frontier is in Kafka or Redis.
</details>

### 8. Typeahead / autocomplete
**Probe:** latency under 100 ms, precomputation. **Hint:** a trie holding the top-K at each node, served from memory.
<details><summary>Answer outline</summary>

- Offline: aggregate the query logs (hourly/daily) → build a trie where each prefix node stores its top-10 completions → serialise and ship to serving nodes.
- Online: in-memory lookup, sharded by prefix. CDN or browser caching for short prefixes.
- Freshness: rebuild periodically. A separate real-time layer handles trending queries.
- Personalisation: merge the global top-K with the user's recent history.
</details>

### 9. Image/file upload service
**Probe:** keeping large payloads off the app servers. **Hint:** pre-signed URLs.
<details><summary>Answer outline</summary>

- The client asks the API for a pre-signed S3 URL and uploads straight to S3, using multipart upload for large files.
- An S3 event goes to a queue; workers make thumbnails, scan for viruses, and update metadata.
- Serve through a CDN. Keep metadata in a DB.
- Resumable uploads: multipart parts plus tracking which parts have finished.
</details>

### 10. Delayed job scheduler
**Probe:** time-based triggering, exactly-once concerns. **Hint:** a sorted set by run time, or DB polling with row locks.
<details><summary>Answer outline</summary>

- Store jobs `(id, runAt, payload, status)`. Pollers claim due jobs with `SELECT ... WHERE runAt <= now() AND status='PENDING' FOR UPDATE SKIP LOCKED LIMIT 100`, or a Redis ZSET with `ZRANGEBYSCORE` plus an atomic claim.
- Push claimed jobs to a work queue. Workers must be idempotent, since jobs are delivered at least once.
- Recurring jobs: compute the next `runAt` after each run.
- A visibility timeout re-queues jobs whose worker crashed.
</details>

---

## SDE-3 questions

### 1. Flash sale (e.g. 1M users, 10k units, sale opens at 12:00)
**Probe:** preventing overselling under extreme contention while protecting the DB. **Hint:** never let 1M requests reach the DB row.
<details><summary>Answer outline</summary>

- **Traffic shaping:** CDN for static pages, a virtual waiting room or token queue, per-user rate limits, bot detection, a captcha before the buy button.
- **Inventory reservation in Redis:** preload the stock count, then use an atomic Lua `DECR if > 0` (or `DECRBY`). On success, create a reservation with a TTL (e.g. 10 min to pay).
- **Async order creation:** the winning request publishes to Kafka; the order service writes to the DB at a rate it can handle. Return "order processing" to the user.
- **DB is the source of truth:** `UPDATE inventory SET stock = stock - 1 WHERE sku=? AND stock > 0` (conditional update) as the final guard.
- **Reservation expiry/payment failure:** release the stock back to Redis and the DB. A reconciliation job fixes any drift between Redis and the DB.
- **Hot key:** split the stock into N Redis keys (`stock:sku:0..N`) and route requests across them.
- **Failure modes:** Redis failover loses a decrement → reconcile. Duplicate clicks → idempotency key per user and SKU. One order per user → Redis `SETNX`.
</details>

### 2. E-commerce order and inventory across microservices
**Probe:** distributed transactions without 2PC. **Hint:** saga plus outbox.
<details><summary>Answer outline</summary>

- Services: Order, Inventory, Payment, Shipping, each owning its own DB.
- Orchestrated saga: Order created (PENDING) → reserve inventory → charge payment → confirm order → shipping.
  - Compensation: payment fails → release the inventory → cancel the order.
- Each step: local transaction plus an outbox event; consumers are idempotent.
- The orchestrator's state machine is persisted, and the steps may time out.
- Trade-off: eventual consistency. The user briefly sees "processing".
- Why not 2PC: it blocks, the coordinator is a single point of failure, and it is poorly supported across heterogeneous stores.
</details>

### 3. News feed at scale
**Probe:** fan-out strategy trade-offs. **Hint:** hybrid push/pull, depending on how many followers the author has.
<details><summary>Answer outline</summary>

- Fan-out on write (push): on post, append the postId to each follower's feed list in Redis. Reads are fast; celebrities make writes explode.
- Fan-out on read (pull): merge posts from followees at read time. Writes are cheap; reads are slow.
- **Hybrid:** push for normal users; for celebrities (above ~10k followers), pull at read time and merge.
- Feed cache: keep the last ~500 postIds per user. Hydrate post details from the post cache.
- Ranking: candidate generation → ranking model → filtering. Precompute features offline.
- Pagination: cursor-based (`postId` or timestamp), never offset.
</details>

### 4. Payment system
**Probe:** correctness, idempotency, reconciliation. **Hint:** double-entry ledger plus idempotency keys.
<details><summary>Answer outline</summary>

- Flow: client → Payment API (idempotency key) → payment record (state machine: CREATED → AUTHORIZED → CAPTURED / FAILED / REFUNDED) → PSP call → webhook or poll for the result.
- **Exactly-once effect:** the idempotency key is stored with a unique constraint; retries return the stored result. The key is also passed to the PSP.
- Ledger: append-only, double-entry (debits = credits), never updated in place.
- Unknown outcomes (timeouts): never assume failure. Query the PSP status, or have a reconciliation job match records against the PSP's settlement files daily.
- Strong consistency: SQL with transactions. Audit logs, PCI scope minimised by tokenising cards.
</details>

### 5. Product search for a large catalogue
**Probe:** indexing pipeline, relevance, freshness. **Hint:** Elasticsearch fed by change data capture (CDC).
<details><summary>Answer outline</summary>

- Source of truth: the catalogue DB. CDC (Debezium) → Kafka → indexer → Elasticsearch.
- Index design: analysers (tokenisation, synonyms, transliteration for Indian languages), facets (brand, price buckets), per-category boosts.
- Query: spell correction → query understanding (category intent) → BM25 retrieval → ML re-ranking (CTR, conversion) → business rules.
- Price and stock change often: store them in a separate fast store and join at query time, or use partial updates.
- Scale: shards and replicas. Zero-downtime reindexing by swapping aliases.
</details>

### 6. Real-time delivery/rider tracking
**Probe:** geospatial indexing, high write throughput. **Hint:** geohash or H3 cells in Redis.
<details><summary>Answer outline</summary>

- Riders send their location every ~4 s; at 100k riders that is 25k writes/s. Keep the latest location in Redis (`GEOADD`, or a cell → riders mapping); send history to Kafka → cold storage.
- Matching: query the nearby cells, rank by ETA (road distance, not straight-line), then offer the order to riders with a lock and timeout.
- Customer view: WebSocket/SSE push, throttled.
- Partitioning: by city or region.
</details>

### 7. Distributed message queue (Kafka-like)
**Probe:** log-structured storage, replication, consumer groups. **Hint:** partitioned append-only log with ISR replication.
<details><summary>Answer outline</summary>

- Topic → partitions → segments on disk (sequential writes, page cache, zero-copy reads).
- Replication: leader plus followers; acks=all waits for the in-sync replica set (ISR); `min.insync.replicas` trades availability against durability.
- Consumer groups: each partition is assigned to one consumer in the group; offsets are committed per group.
- Ordering only within a partition → choose the key carefully (e.g. orderId).
- Exactly-once: idempotent producer plus transactions, or at-least-once with idempotent consumers (the usual choice).
</details>

### 8. Multi-region active-active
**Probe:** conflict handling, latency vs consistency. **Hint:** not all data needs the same guarantees.
<details><summary>Answer outline</summary>

- Classify data: user-homed (route each user to a home region), globally consistent (inventory, payments → a single writer region or a consensus DB like Spanner/CockroachDB), eventually consistent (carts, likes → CRDTs or last-writer-wins).
- Routing: GeoDNS or anycast; sticky to the home region.
- Replication: asynchronous across regions → define RPO; conflict resolution policy per entity.
- Failover: health-based, with runbooks, regular game days, and capacity headroom of about 50% per region.
</details>

### 9. Metrics/monitoring system
**Probe:** time-series storage, high-cardinality problems. **Hint:** compress, downsample, and limit labels.
<details><summary>Answer outline</summary>

- Ingestion: agents push (or the server pulls, as Prometheus does) → Kafka → TSDB writers.
- Storage: series ID → time-ordered chunks with delta-of-delta and XOR (Gorilla) compression. Keep raw data for 15 days; downsample to 1-minute/1-hour rollups for long retention.
- Query: partitioned by time and series; inverted index from label → series.
- Cardinality: reject or limit labels like userId. This is the usual reason such systems fall over.
- Alerting: a rule evaluator, with dedup, grouping and routing (Alertmanager).
</details>

### 10. Ticket booking (seat selection)
**Probe:** temporary holds, contention for specific rows. **Hint:** a seat lock with a TTL, then a confirming transaction.
<details><summary>Answer outline</summary>

- Hold: `SET seat:{showId}:{seatId} userId NX EX 600` in Redis for each selected seat (all or nothing via Lua).
- Confirm on payment: in a DB transaction, `INSERT booking` with a unique constraint on (showId, seatId) as the final guard. Release the Redis holds afterwards.
- Expired holds free up automatically. Show seat-map availability from a cache that may be slightly stale; validate at hold time.
- Popular shows: waiting room, same as the flash sale.
</details>

---

## Common follow-ups
- "What's the bottleneck at 10× traffic?"
- "What happens when X goes down?" Walk through detection, failover, data loss, and recovery.
- "How do you avoid double processing?" Idempotency keys, dedup tables, conditional writes.
- "SQL or NoSQL here?" Decide from access patterns, consistency needs, and the shape of the data at scale.
- "How would you monitor this?" Key business metrics plus RED metrics and SLO alerts.
- "How would you roll this out?" Feature flags, canary, dark launch, backfill, dual writes during migration.
