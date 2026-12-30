# Databases & Indexing

> **One-liner:** pick the storage model that fits your access patterns, then make the hot queries cheap with the right indexes. Scale reads with replicas and writes with partitioning/sharding, and keep correctness with transactions and isolation levels.

```mermaid
flowchart LR
  WEB[React web] --> API
  RN[React Native app] --> API
  API[API pods] --> POOL[PgBouncer<br/>connection pooler]
  POOL -->|writes + read-your-writes| PRI[(Postgres primary)]
  POOL -->|stale-tolerant reads| R1[(Read replica 1)]
  POOL --> R2[(Read replica 2)]
  PRI -. WAL streaming, async .-> R1
  PRI -. WAL streaming, async .-> R2
  PRI -. CDC via Debezium .-> K[(Kafka)] --> ES[(Elasticsearch<br/>search index)]
  API --> CACHE[(Redis cache)]
```

```mermaid
flowchart TB
  ROOT["B+tree root: user_id ranges"] --> I1["internal: user 1..5000"]
  ROOT --> I2["internal: user 5001..10000"]
  I1 --> L1["leaf: (42, 2026-12-30, ord_9) → heap TID"]
  I1 --> L2["leaf: (42, 2026-12-29, ord_7) → heap TID"]
  L1 <--> L2
  I2 --> L3["leaf: (7311, ...)"]
```
*A composite index `(user_id, created_at DESC, id DESC)`: the leaves are sorted and linked, so "user 42's latest 20 orders" is one descent plus a short sequential leaf scan.*

## 1. What it is & core usage

### Storage models
| Model | Examples | Strengths | Typical use |
|---|---|---|---|
| Relational (OLTP) | Postgres, MySQL | ACID transactions, joins, constraints, flexible queries | Orders, payments, users, inventory |
| Key-value | Redis, DynamoDB | O(1) lookups by key, massive scale | Sessions, carts, feature flags, rate limits |
| Wide-column | Cassandra, ScyllaDB | Write-heavy, partition + clustering keys, linear scale | Chat messages, activity logs, time series |
| Document | MongoDB, Firestore | Flexible schema, nested objects | CMS content, catalogue attributes |
| Search | Elasticsearch, OpenSearch | Full text, relevance, facets | Product search, log search |
| Columnar (OLAP) | ClickHouse, BigQuery | Aggregations over billions of rows | Analytics, dashboards |

### Index types (Postgres)
| Index | Good for | Notes |
|---|---|---|
| **B-tree** (default) | `=`, `<`, `>`, `BETWEEN`, `ORDER BY`, prefix `LIKE 'abc%'` | Composite indexes follow the **leftmost-prefix rule** |
| Hash | `=` only | Rarely better than a B-tree |
| GIN | JSONB containment, arrays, full text, trigram (`pg_trgm`) | Slower writes |
| BRIN | Huge, naturally ordered tables (append-only time series) | Tiny; block-range min/max |
| Partial | `WHERE status = 'PENDING'` | Small and hot; the query must match the predicate |
| Covering (`INCLUDE`) | Index-only scans | Avoids heap lookups |
| Unique | Enforce invariants (`email`, idempotency keys) | Your last line of defence against duplicates |

**Composite index column order:** equality columns first, then the range/sort column. For `WHERE user_id = ? AND status = ? ORDER BY created_at DESC`, use `(user_id, status, created_at DESC)`.

### Transactions & isolation (Postgres)
| Level | Prevents | Still possible | When |
|---|---|---|---|
| Read Committed (default) | Dirty reads | Non-repeatable reads, lost updates (read-modify-write) | Most CRUD, using atomic `UPDATE … SET x = x - 1` |
| Repeatable Read (snapshot) | Non-repeatable reads, phantoms (in PG) | Write skew | Consistent reports, multi-statement reads |
| Serializable (SSI) | All anomalies | Transactions can abort with `40001`, so **retry** | Invariants spanning rows (e.g. "at least one doctor on call") |

### Scaling
- **Vertical** first (bigger box, better indexes): the cheapest wins.
- **Read replicas:** asynchronous, so expect **replica lag**. Route read-your-writes to the primary.
- **Partitioning** (one DB, many child tables, e.g. by month): faster pruning, cheap retention (`DROP PARTITION`).
- **Sharding** (many DBs, by `hash(user_id)` or tenant): scales writes, at the cost of cross-shard queries, transactions, and rebalancing.
- **Connection pooling:** Postgres uses a process per connection (≈ 5–10 MB each). Hundreds of pods × 20 connections each would exhaust the DB, so put PgBouncer in front.

## 2. Why it is used
- An index turns an O(n) sequential scan into an O(log n) seek. On 50M rows that's ~3 s → ~2 ms.
- Correct constraints and transactions make bugs **impossible** rather than unlikely: a unique index stops duplicate orders even when the application has a race.
- Replicas and partitioning postpone painful sharding by years.

## 3. When to use — and when NOT to use

| Decision | Use when | Avoid when |
|---|---|---|
| Relational DB | You need transactions, joins, constraints, ad-hoc queries | Single-key access at extreme write rates (use KV or wide-column) |
| Add an index | The query is hot, the predicate is selective, it appears in `WHERE`/`JOIN`/`ORDER BY` | Write-heavy table with a rarely run query; low-selectivity column (`is_active` with 99% true) unless partial |
| Read replica | Read-heavy workload, stale-tolerant reads (catalogue, history) | Reads that must reflect the user's last write (order confirmation) |
| Sharding | One primary can't handle the write volume or the data size even after tuning | You haven't exhausted indexing, caching, partitioning, archiving |
| NoSQL | Access patterns are known and key-based; massive scale; flexible schema | You'll need ad-hoc joins and reports later (you'll rebuild SQL badly) |
| Serializable | Invariants span multiple rows and are hard to express as one atomic statement | High-contention hot rows (abort storms); a single conditional `UPDATE` solves it |

## 4. Disadvantages, failure modes & trade-offs

| Failure mode | Symptom | Mitigation |
|---|---|---|
| Missing / wrong index | Seq scans, CPU at 100%, p99 spikes as data grows | `EXPLAIN (ANALYZE, BUFFERS)`, `pg_stat_statements`; composite indexes in the right order |
| Over-indexing | Slow writes, bloated storage, index maintenance cost | Drop unused indexes (`pg_stat_user_indexes.idx_scan = 0`) |
| **N+1 queries** | 1 list query + N detail queries per page | Joins, `WHERE id = ANY($1)`, DataLoader batching |
| `OFFSET` pagination | Page 500 is slow; rows skip or duplicate as data changes | **Keyset pagination** (`WHERE (created_at, id) < ($1, $2)`) |
| Lost update | Two requests read stock = 1, both write 0 → oversell | Atomic conditional `UPDATE … WHERE stock >= $q`; `SELECT … FOR UPDATE`; optimistic `version` column |
| Deadlocks | `40P01` errors under load | Lock rows in a consistent order; keep transactions short; retry |
| Long transactions | Bloat (VACUUM can't clean), locks held, replicas lag | `idle_in_transaction_session_timeout`; never do network calls inside a transaction |
| Replica lag | User places an order, then the history page doesn't show it | Read-your-writes: primary for N seconds after a write, or wait for a WAL LSN |
| Connection exhaustion | `too many clients`; timeouts during autoscaling | PgBouncer (transaction mode), right-sized pool per pod |
| Blocking migrations | `ALTER TABLE` takes an `ACCESS EXCLUSIVE` lock → outage | `CREATE INDEX CONCURRENTLY`, `lock_timeout`, expand → backfill → contract |
| Hot partition / shard | One shard at 100% (celebrity, big tenant) | Better shard key, split hot tenants, add a random suffix for write-heavy counters |

## 5. Real-world example — "My Orders" for web + React Native

**Need:** users scroll their order history (some have 5k+ orders). It must load in < 100 ms, show a brand-new order immediately after checkout, and support filtering by status.

1. **Schema:** `orders(id uuid, user_id, status, total_amount, created_at)`, partitioned by month.
2. **Index:** `(user_id, created_at DESC, id DESC)` serves the default list. Add a partial index `(user_id, created_at DESC) WHERE status IN ('PLACED','SHIPPED')` for the "active orders" tab.
3. **Keyset pagination:** the API returns `nextCursor` (base64url of `{createdAt, id}`). Both the React web infinite scroll and the RN `FlatList` `onEndReached` just pass the cursor back, so there are no duplicate or skipped rows when new orders arrive.
4. **Read-your-writes:** after `POST /checkout`, the client sets a `X-Read-After-Write: <timestamp>` hint (or the server sets a short-lived cookie); the API routes that user's reads to the **primary** for 10 s. Older pages can come from replicas.
5. **Client impact:** React Query on both platforms optimistically inserts the new order at the top of the cached first page, so the user sees it instantly even before the refetch.

**Result:** the list query is an index range scan of ~20 rows, typically 1–3 ms in the database regardless of history size.

## 6. Minimal reference implementation

### 6.1 Schema, indexes, and a safe migration
```sql
CREATE TABLE orders (
  id            UUID NOT NULL,
  user_id       BIGINT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('PLACED','SHIPPED','DELIVERED','CANCELLED')),
  total_amount  BIGINT NOT NULL,               -- minor units
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, created_at)                 -- the partition key must be part of the PK
) PARTITION BY RANGE (created_at);

CREATE TABLE orders_2026_12 PARTITION OF orders
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

-- Default list: user's orders, newest first (keyset pagination tie-break on id)
CREATE INDEX orders_user_created_idx ON orders (user_id, created_at DESC, id DESC);

-- Hot subset only: small, always in memory
CREATE INDEX orders_active_idx ON orders (user_id, created_at DESC)
  WHERE status IN ('PLACED', 'SHIPPED');

-- Migration on a live table: avoid long write-blocking locks
SET lock_timeout = '3s';                                        -- fail fast instead of queueing behind traffic
CREATE INDEX CONCURRENTLY IF NOT EXISTS orders_status_idx_2026_12 ON orders_2026_12 (status);
ALTER TABLE orders ADD COLUMN channel TEXT NOT NULL DEFAULT 'web'; -- PG11+: constant default = metadata-only
```

Reading a plan:
```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, status, total_amount, created_at
FROM orders
WHERE user_id = 42
ORDER BY created_at DESC, id DESC
LIMIT 21;
-- Look for: "Index Scan using orders_user_created_idx", rows ≈ 21, no "Sort" node, low shared buffers read.
-- Red flags: "Seq Scan", "Sort Method: external merge", estimated vs actual rows off by 100×.
```

### 6.2 Keyset pagination endpoint (Node + `pg`)
```ts
// orders.repo.ts
import { Pool } from 'pg';

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,                     // per pod; total = pods × max must stay below the PgBouncer/DB limit
  idleTimeoutMillis: 30_000,
  statement_timeout: 5_000,    // never let one query hold a connection forever
});

type Cursor = { createdAt: string; id: string };
const encodeCursor = (c: Cursor) => Buffer.from(JSON.stringify(c)).toString('base64url');
const decodeCursor = (s: string): Cursor => {
  const c = JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as Cursor;
  if (typeof c.createdAt !== 'string' || typeof c.id !== 'string') throw new Error('Invalid cursor');
  return c;
};

const FIRST_PAGE = `
  SELECT id, status, total_amount, created_at FROM orders
  WHERE user_id = $1
  ORDER BY created_at DESC, id DESC
  LIMIT $2`;

const NEXT_PAGE = `
  SELECT id, status, total_amount, created_at FROM orders
  WHERE user_id = $1 AND (created_at, id) < ($3::timestamptz, $4::uuid)
  ORDER BY created_at DESC, id DESC
  LIMIT $2`;

export async function listOrders(userId: number, cursor: string | null, limit = 20) {
  const c = cursor ? decodeCursor(cursor) : null;
  // Two static queries instead of "$3 IS NULL OR …", which can defeat index range scans
  const { rows } = c
    ? await pool.query(NEXT_PAGE, [userId, limit + 1, c.createdAt, c.id])
    : await pool.query(FIRST_PAGE, [userId, limit + 1]);

  const hasMore = rows.length > limit; // fetch one extra row to know if another page exists
  const items = rows.slice(0, limit);
  const last = items[items.length - 1];
  return {
    items,
    nextCursor: hasMore && last ? encodeCursor({ createdAt: last.created_at.toISOString(), id: last.id }) : null,
  };
}
```

### 6.3 Transactions with retry on serialization failure / deadlock
```ts
// db.ts
import type { PoolClient } from 'pg';
import { pool } from './orders.repo';

type Isolation = 'READ COMMITTED' | 'REPEATABLE READ' | 'SERIALIZABLE';
const RETRYABLE = new Set(['40001', '40P01']); // serialization_failure, deadlock_detected

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
  { isolation = 'READ COMMITTED' as Isolation, retries = 3 } = {},
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const client = await pool.connect();
    try {
      await client.query(`BEGIN ISOLATION LEVEL ${isolation}`); // union type → no injection
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      const code = (err as { code?: string }).code;
      if (code && RETRYABLE.has(code) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 20 * 2 ** attempt * Math.random())); // jittered backoff
        continue;
      }
      throw err;
    } finally {
      client.release();
    }
  }
}

// Usage: reserve stock atomically (no read-modify-write race)
export async function reserveStock(sku: string, qty: number): Promise<boolean> {
  return withTransaction(async (tx) => {
    const { rowCount } = await tx.query(
      'UPDATE inventory SET available = available - $2 WHERE sku = $1 AND available >= $2',
      [sku, qty],
    );
    return rowCount === 1;
  });
}
```

## 7. Interview checklist
- Why does `(a, b)` help `WHERE a = ?` but not `WHERE b = ?`? (Leftmost prefix.)
- How do you find and fix a slow query in production? (`pg_stat_statements` → `EXPLAIN ANALYZE` → index or rewrite → verify.)
- Offset vs keyset pagination: what breaks with offset when new rows are inserted?
- Explain a lost update and give three fixes.
- Read Committed vs Repeatable Read vs Serializable, with an anomaly example for each.
- When do you shard, and how do you choose a shard key? What becomes hard after sharding?
- How do you add an index or column to a 500M-row table with zero downtime?
- Replica lag: how do you guarantee a user sees their own write?
