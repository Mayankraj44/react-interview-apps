# 03 · Offline-First Mobile App with Sync (Field Sales)

> **Round:** System design (mobile/full-stack heavy) · **Time box:** 60 min · **Level:** SDE-2 (working sync protocol, idempotency) / SDE-3 (conflict policy per entity, schema evolution, partial sync, security, ops)
>
> Reference implementation of the client sync engine and the server push/pull endpoints: [system-design/mobile-sync-and-offline](../../system-design/mobile-sync-and-offline/README.md).

## Prompt (as the interviewer says it)
> "Our field sales reps visit retail stores with patchy connectivity (basements, rural areas). They need to view their assigned stores and product catalogue, take orders, log visit notes with photos, and update store details, all offline. Data must sync when back online, across their phone and tablet. Managers can reassign stores and edit prices from a web dashboard. Design it. ~20k reps, catalogue of 50k SKUs."

---

## 1. Requirements

### Functional
- Offline read: assigned stores (~200/rep), full catalogue + prices (50k SKUs), the rep's past 90 days of orders and visits.
- Offline write: create orders (line items), visit check-ins with notes and photos, edit store contact details.
- Sync both ways automatically when connectivity returns; manual "sync now"; visible sync status.
- Multi-device per rep; manager edits on the web.

### Non-functional
| Property | Target |
|---|---|
| Offline duration | Days; no data loss |
| Correctness | An order is created **exactly once** even with retries / app kills |
| Convergence | All devices converge to the same state after sync |
| Freshness | Price changes reach online devices within minutes |
| Battery/data | Delta sync only; photos uploaded on Wi-Fi or with explicit consent |
| Security | Data at rest encrypted; revoked reps lose access, and their device data is wiped |

### Clarify with the interviewer
1. Can a rep's order be rejected after the fact (e.g. a stale price, out of stock)? → Yes, it must surface clearly.
2. Who wins if a rep and a manager edit the same store's phone number? → Ask, then propose per-field rules (below).
3. Can two reps share a store? → Rarely (handover); assume yes for conflicts.

## 2. Estimates
- Catalogue: 50k SKUs × ~500 B = **25 MB** initial (compressed ~5 MB); daily price deltas of a few hundred KB.
- Writes: 20k reps × 30 visits × (1 order + 1 visit + 2 photos) per day = **600k orders, 1.2M photos/day**. Peak sync is at the end of the day: ~10k reps syncing within 30 min → **~5–10 push requests/s plus photo uploads (≈ 3 MB each → ~4 TB/day of object storage)**.
- Small backend QPS; the hard part is **correctness and the client**, not scale.

## 3. Architecture
```mermaid
flowchart LR
  subgraph Device
    UI[UI: React Native screens] --> Repo[Repository layer]
    Repo --> DB[(SQLite: entities + outbox + sync_meta)]
    Repo --> SE[Sync engine]
    SE --> Q[(Outbox: mutations FIFO)]
    SE --> UP[Upload queue: photos]
    BG[Background task / connectivity listener] --> SE
  end
  SE -- POST /sync/push, GET /sync/pull --> API[Sync API]
  UP -- PUT presigned URL --> S3[(Object storage)]
  UP -- POST /uploads/presign --> API
  API --> PG[(Postgres: entities, change_log, processed_mutations)]
  API --> CAT[(Catalogue snapshots in CDN)]
  WEB[Manager web dashboard] --> API
  API -- silent push: 'sync hint' --> PUSH[APNs / FCM]
  PUSH -.-> BG
```

**Principles**
1. The **UI reads only the local DB**. Network → sync engine → local DB → UI (reactive queries). The app works identically online and offline.
2. Every write is a **mutation** in a durable local outbox, applied optimistically to the local DB.
3. Sync = **push outbox** (idempotent), then **pull changes since a cursor**. Server change order is the single source of truth.

## 4. API contracts

### Pull
```http
GET /v1/sync/pull?cursor=<opaque>&limit=500
Authorization: Bearer <access token>
→ 200
{
  "changes": [
    { "entity": "store", "id": "st_1", "op": "upsert", "version": 912, "data": { "name": "...", "phone": "...", "assignedRepId": "r_7" } },
    { "entity": "order", "id": "or_5", "op": "upsert", "version": 913, "data": { "status": "rejected", "rejectReason": "PRICE_CHANGED", ... } },
    { "entity": "store", "id": "st_9", "op": "remove", "version": 914 }      // tombstone, or unassigned from this rep
  ],
  "cursor": "eyJ2Ijo5MTR9",
  "hasMore": false,
  "serverTime": "2026-12-30T10:00:00Z"
}
→ 410 { "error": "cursor_expired" }     // change_log compacted past the cursor → client does a full resync
```
- The cursor encodes the **per-rep change sequence** (scope-aware: includes the assignment set).
- `remove` covers both deletes and "no longer in your scope" (a store reassigned away). The client purges locally.

### Push
```http
POST /v1/sync/push
Idempotency is per mutation (mutationId), not per request.
{
  "deviceId": "d_42",
  "mutations": [
    { "mutationId": "01JG..A", "entity": "order", "op": "create", "id": "or_01JG..", 
      "data": { "storeId": "st_1", "lines": [{ "sku": "SKU-1", "qty": 3, "unitPriceSeen": 120.0, "priceVersion": 77 }], "createdOfflineAt": "..." } },
    { "mutationId": "01JG..B", "entity": "store", "op": "patch", "id": "st_1", "baseVersion": 880, 
      "data": { "phone": "+91..." } }
  ]
}
→ 200
{
  "results": [
    { "mutationId": "01JG..A", "status": "applied", "version": 915 },
    { "mutationId": "01JG..B", "status": "conflict", "server": { "version": 901, "data": { "phone": "+91-other", "notes": "..." } } }
  ]
}
```
Per-mutation statuses: `applied` | `duplicate` (already processed; returns the original result) | `conflict` (with the server copy) | `rejected` (validation/permission; terminal, shown to the user).

### Photos
```http
POST /v1/uploads/presign  { "uploadId": "up_01JG..", "contentType": "image/jpeg", "bytes": 2834112, "sha256": "..." }
→ 200 { "url": "https://s3...&X-Amz-Signature=..", "headers": { "Content-Type": "image/jpeg" }, "expiresAt": "..." }
# client PUTs the bytes; then the visit mutation references uploadId; the server verifies the object exists (HEAD) before linking
```

### Catalogue bootstrap
`GET /v1/catalogue/snapshot` → 302 to a CDN-hosted, versioned, compressed snapshot (`catalogue-v77.sqlite.gz`). Then price deltas arrive through regular pull (`entity: "price"`). Avoids paging 50k rows through the API on first login.

## 5. Data model

### Server (Postgres)
```sql
-- Per-rep change feed: one monotonically increasing sequence per rep scope
CREATE TABLE sync_scope_seq (rep_id text PRIMARY KEY, last_seq bigint NOT NULL DEFAULT 0);

CREATE TABLE change_log (
  rep_id     text   NOT NULL,
  seq        bigint NOT NULL,
  entity     text   NOT NULL,
  entity_id  text   NOT NULL,
  op         text   NOT NULL CHECK (op IN ('upsert','remove')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (rep_id, seq)
);
-- Pull reads changes after the cursor and hydrates current rows; repeated changes to one entity collapse (latest wins)

CREATE TABLE stores (
  id               text PRIMARY KEY,
  name             text NOT NULL,
  phone            text,
  address          jsonb,
  assigned_rep_id  text,
  version          bigint NOT NULL,             -- bumped on every change
  field_versions   jsonb NOT NULL DEFAULT '{}', -- {"phone": 880, "address": 640}: enables per-field merge
  updated_by       text,
  deleted_at       timestamptz
);

CREATE TABLE orders (
  id            text PRIMARY KEY,              -- client-generated ULID: offline creation without a round trip
  rep_id        text NOT NULL,
  store_id      text NOT NULL REFERENCES stores(id),
  status        text NOT NULL CHECK (status IN ('submitted','accepted','rejected','fulfilled')),
  reject_reason text,
  total         numeric(12,2) NOT NULL,
  created_offline_at timestamptz NOT NULL,
  received_at   timestamptz NOT NULL DEFAULT now(),
  version       bigint NOT NULL
);
CREATE TABLE order_lines (
  order_id   text REFERENCES orders(id),
  sku        text NOT NULL,
  qty        int  NOT NULL CHECK (qty > 0),
  unit_price numeric(12,2) NOT NULL,           -- price the server honoured
  price_version_seen int NOT NULL,
  PRIMARY KEY (order_id, sku)
);

CREATE TABLE processed_mutations (
  mutation_id text PRIMARY KEY,
  rep_id      text NOT NULL,
  result      jsonb NOT NULL,                  -- replayed verbatim for duplicates
  created_at  timestamptz NOT NULL DEFAULT now()
);  -- retention ≥ max offline window (e.g. 30 days); purge older rows in batches

CREATE TABLE visits (
  id text PRIMARY KEY, rep_id text NOT NULL, store_id text NOT NULL,
  checked_in_at timestamptz NOT NULL, geo point, notes text,
  photo_keys text[] NOT NULL DEFAULT '{}', version bigint NOT NULL
);
```
**Change fan-out to scopes:** when a manager edits store `st_1`, a trigger or the application layer appends to `change_log` for every rep whose scope includes it (usually one). Price changes are global, so they go to a separate `global` scope with its own cursor, which avoids writing 20k rows per price edit.

### Client (SQLite)
```sql
CREATE TABLE stores   (id TEXT PRIMARY KEY, data TEXT NOT NULL, version INTEGER NOT NULL);
CREATE TABLE orders   (id TEXT PRIMARY KEY, data TEXT NOT NULL, version INTEGER, sync_status TEXT NOT NULL); -- pending|synced|rejected
CREATE TABLE products (sku TEXT PRIMARY KEY, name TEXT, price REAL, price_version INTEGER);
CREATE TABLE outbox (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,     -- local FIFO order
  mutation_id TEXT UNIQUE NOT NULL,
  entity TEXT NOT NULL, entity_id TEXT NOT NULL, op TEXT NOT NULL,
  payload TEXT NOT NULL, base_version INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT, state TEXT NOT NULL DEFAULT 'queued' -- queued|inflight|conflict|dead
);
CREATE TABLE uploads (upload_id TEXT PRIMARY KEY, local_uri TEXT, sha256 TEXT, state TEXT, attempts INTEGER);
CREATE TABLE sync_meta (key TEXT PRIMARY KEY, value TEXT);   -- cursors, schema version, last successful sync
```
The **local write and the outbox insert happen in one SQLite transaction**, so a crash can't apply one without the other.

## 6. Sync algorithm
```mermaid
sequenceDiagram
  participant T as Trigger (online / foreground / silent push / timer / user)
  participant E as Sync engine (single-flight)
  participant U as Upload queue
  participant S as Server
  T->>E: requestSync()
  E->>U: upload pending photos (Wi-Fi policy, resumable)
  U->>S: presign → PUT to S3
  E->>S: POST /sync/push (outbox batch, FIFO, ≤ 1 inflight mutation per entity)
  S-->>E: per-mutation results
  E->>E: applied → drop from outbox, record server version<br/>conflict → resolver → re-enqueue or mark for user<br/>rejected → mark entity, notify user
  loop until hasMore = false
    E->>S: GET /sync/pull?cursor
    S-->>E: changes + cursor
    E->>E: in one transaction: apply changes (skip rows with pending local mutations: rebase their overlay), save cursor
  end
```
Key rules:
- **Push before pull** reduces conflicts, and the client sees its own applied changes confirmed by version.
- **Single-flight:** one sync at a time; triggers during a sync set a "rerun" flag.
- **Ordering:** mutations for the same entity are sent in order and never concurrently. Different entities may batch.
- **Dependencies:** a visit referencing `uploadId` waits until the upload is done (the outbox entry is held). An order referencing a new store created offline is fine because IDs are client-generated ULIDs and both mutations are in the same FIFO.
- **Backoff:** exponential with jitter, capped (e.g. 5 min); poison mutations (`rejected` or N failures) move to `dead` with UI surfacing, so they **don't block the queue**.
- **Cursor saved in the same transaction** as the applied page → a crash mid-pull just repeats that page (idempotent upserts by version).

## 7. Conflict policy (per entity — the SDE-3 differentiator)
| Entity / field | Policy | Why |
|---|---|---|
| **Order (create)** | No conflict possible: client ULID + `processed_mutations` → exactly-once. Business validation server-side: if `priceVersion` is stale, honour the **seen price within a tolerance window** or set `status=rejected, reason=PRICE_CHANGED` | Orders are append-only facts; never silently change the money |
| Order after submit | Immutable from the device; changes go through new "amendment" mutations | Avoids edit races on financial records |
| **Store contact fields** | **Per-field last-writer-wins by server receipt order**, using `field_versions`. Only fields the rep actually changed are sent (patch) | A rep fixing the phone shouldn't clobber a manager's address edit |
| Store assignment | **Server/manager wins**; the device receives `remove`, and its pending mutations for that store are **rejected with reason** | Authority lies with the manager |
| Visit notes | Append-only (each visit is its own record) | No conflicts by construction |
| Rep's free-text notes on a store | If a conflict happens: keep both ("conflict copy") or a text merge; surface to the user | Losing typed text is the worst UX |
| Catalogue / prices | Read-only on the device; server wins | — |

**Do not use device timestamps for LWW**: device clocks are wrong (or manipulated). Use server receipt order (versions) and keep `createdOfflineAt` only for display and audit.

CRDTs: worth mentioning for collaborative text, but overkill here because most entities are single-writer or append-only. Explaining *why not* earns more than proposing them.

## 8. Schema evolution & app versions
- The **API is versioned**; old app versions keep working for N months. The server tolerates unknown or missing fields (additive changes only); a breaking change needs a new mutation type.
- **Minimum supported app version** returned on pull (`426 Upgrade Required` if below), forcing an update only for breaking changes, *after* the outbox has flushed (never wipe unsynced data during an upgrade).
- **Local DB migrations** run at app start in a transaction (versioned like server migrations). If a migration fails, keep the outbox table intact and export it for support.
- **New entity types or scope changes** → the server sends `410 cursor_expired` (or a `resync` flag) → the client does a full re-download while **preserving its outbox**.

## 9. Background sync & battery
- Triggers: app foreground, connectivity regained (NetInfo), after each local write (debounced 2 s), **silent push** "sync hint" when a manager changes something, and OS background tasks (iOS BGTaskScheduler, Android WorkManager with network constraints). Background execution is **not guaranteed** on iOS, so design for "sync on next open".
- Photo uploads: Android WorkManager or an iOS background `URLSession` upload; resumable/multipart for large files; Wi-Fi-only by default, with an override.
- Compress images on device (e.g. 1600 px, quality 0.7) → ~400 KB instead of 3 MB, roughly 7× less data.

## 10. Security
- Tokens: short-lived access token + refresh token in Keychain/Keystore; refresh happens in a single-flight mutex (see [async mutex](../dsa/05-async-mutex-semaphore-single-flight.md)).
- Local DB encrypted at rest (SQLCipher / platform-encrypted storage); a key in the secure enclave. Data is minimised to the rep's scope only.
- **Authorization on every mutation server-side**: the rep must own the order and be assigned to the store. The client's scope is not a trust boundary.
- **Revocation:** a pull returns `401 revoked` → wipe the local DB (after optionally exporting unsynced orders to the server via a special flush endpoint if the policy allows). An MDM remote wipe is an option for company devices.
- Validate photo uploads (content type, size, checksum) and scan asynchronously; presigned URLs are short-lived and scoped to one key.

## 11. Observability & operations
- Client telemetry: outbox depth, oldest pending mutation age, sync duration, failure reasons, conflict rate per entity. These become dashboards and alerts ("reps with > 24 h unsynced orders").
- Server: push/pull latency, `duplicate` rate (high = clients retrying too eagerly), `conflict` and `rejected` rates by reason, change_log lag.
- Support tooling: view a rep's outbox remotely (uploaded diagnostics) and replay dead mutations after a fix.

## 12. What SDE-2 vs SDE-3 must cover
| Area | SDE-2 bar | SDE-3 bar |
|---|---|---|
| Local-first model | Local DB + queue of pending requests | UI reads only from the local DB; atomic local write + outbox; reactive queries |
| Idempotency | Retries with some dedupe | Client ULIDs + per-mutation `processed_mutations` with a replayed result; retention ≥ offline window |
| Sync protocol | Push then pull, timestamp-based | Server sequence cursors per scope, tombstones/removes, cursor expiry → full resync, cursor saved atomically per page |
| Conflicts | Last-write-wins | Per-entity/per-field policy tied to business semantics; no device clocks; server authority for assignment and price |
| Media | Upload photos | Presigned, resumable, deferred dependency in the outbox, compression, Wi-Fi policy |
| Evolution | — | Additive API changes, min-version gating that preserves the outbox, local migrations |
| Mobile platform | "Sync in the background" | iOS/Android background limits, silent push hints, WorkManager/BGTask, battery/data budgets |
| Security & ops | Auth tokens | Encrypted local DB, revocation wipe, server-side authz per mutation, client telemetry and support tooling |

## 13. Follow-up questions to expect
1. Two devices of the same rep edit offline, then both sync: what happens? (Same per-field LWW by server order; the second device gets `conflict` only if it changed the same field from a stale base → resolver.)
2. A manager deletes a store that a rep has pending orders for? (Orders get `rejected: STORE_INACTIVE` or are accepted for an archived store, depending on the business rule. Discuss with the PM; surface it to the rep.)
3. How do you test this? (Deterministic fake server + network fault injection: drop request, drop response, duplicate, reorder, kill the app mid-transaction. Property tests asserting convergence. See the test in the reference implementation.)
4. How would you build the web dashboard's live view? (WebSocket/SSE fed from the same change_log, using the global and manager scopes.)
5. Could you use an off-the-shelf product? (Firestore, Realm/Atlas Device Sync, PowerSync, WatermelonDB sync. Trade-offs: speed vs lock-in, conflict semantics control, SQL backend fit.)
