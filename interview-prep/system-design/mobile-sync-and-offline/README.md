# Mobile Sync & Offline-First

> **One-liner:** the app reads and writes a **local database first**, so the UI is instant and works without a network. A **sync engine** pushes queued local mutations (with idempotency keys) and pulls server changes since a cursor, resolving conflicts with explicit rules.

```mermaid
flowchart LR
  subgraph Device[React Native app or React PWA]
    UI[UI: lists, forms] -->|read: base + pending overlay| LDB[(Local DB<br/>SQLite / IndexedDB)]
    UI -->|write| ENG[Sync engine]
    ENG -->|enqueue mutation| OUT[(Outbox table)]
    ENG <-->|server rows + cursor| LDB
    TRIG[Triggers: app foreground,<br/>online event, interval, after write] --> ENG
  end
  ENG -->|POST /sync/push: mutations + idempotency ids| API[Sync API]
  ENG -->|GET /sync/pull?cursor=v| API
  API --> PG[(Postgres<br/>rows with per-user version,<br/>tombstones, processed_mutations)]
  API -. silent push: changes available .-> ENG
```

```mermaid
sequenceDiagram
  participant UI
  participant E as Sync engine
  participant L as Local DB
  participant S as Server
  UI->>E: edit note 7, title = Q4 plan
  E->>L: enqueue m1, baseVersion 41
  E-->>UI: overlay shows the edit instantly
  Note over E: device offline, m1 waits in the outbox
  E->>S: push m1, base 41, when back online
  alt server version is still 41
    S-->>E: applied, row version 57
    E->>L: save row v57, remove m1
  else another device wrote v52
    S-->>E: conflict, current row v52
    E->>E: resolver decides, rebase to base 52 or drop
  end
  E->>S: pull with cursor 50
  S-->>E: rows changed since 50, new cursor 57
  E->>L: apply rows newer than the local copy
```

## 1. What it is & core usage

| Building block | Purpose | Typical tech |
|---|---|---|
| **Local database** | Source of truth for the UI; survives restarts | RN: `op-sqlite` / `expo-sqlite`, WatermelonDB, Realm. Web: IndexedDB (Dexie) |
| **Base layer + overlay** | Base = last known server state. Overlay = pending local mutations applied on top. The UI shows base ⊕ overlay | Your sync engine |
| **Outbox** | Durable FIFO of mutations with client-generated IDs (idempotency keys) | A table in the local DB |
| **Pull with cursor** | "Give me everything that changed since version V" (including deletes) | Monotonic per-user version, tombstones |
| **Push** | Send mutations with `baseVersion`; the server applies or reports a conflict | `processed_mutations` dedup table |
| **Conflict policy** | What happens when two devices edit the same thing | Server-wins, client-wins (LWW), field-level merge, CRDTs, append-only |
| **Triggers** | When to sync | App foreground, `online` event / NetInfo, after a local write (debounced), periodic, silent push |

**Conflict strategies:**

| Strategy | How | Good for | Risk |
|---|---|---|---|
| Server-wins | Discard the local change, keep the server's | Prices, inventory, permissions | Users lose work (tell them) |
| Client-wins / last-writer-wins | Rebase on the server version and re-send | Personal settings, single-owner data | Silently overwrites another device's edit |
| Field-level merge | Merge only the fields each side changed (needs a base snapshot) | Profiles, CRM records | Semantic conflicts (e.g. address + pincode edited separately) |
| Append-only / event log | Never update; add events (orders, comments, check-ins) | Orders, chat, audit trails | Requires modelling everything as events |
| CRDTs | Data types that merge automatically (Yjs, Automerge) | Collaborative text, whiteboards | Library complexity, metadata growth |
| Manual | Show both versions to the user | Documents where any loss is unacceptable | UX cost |

## 2. Why it is used
- **Instant UI:** no spinner on every tap; reads come from local storage in milliseconds.
- **Unreliable networks:** delivery agents in basements, sales reps in rural areas, metro tunnels. The app keeps working and syncs later.
- **Battery & data:** batching mutations and delta pulls beat chatty request/response.
- **Resilience:** backend incidents degrade to "sync delayed" instead of "app broken".

## 3. When to use — and when NOT to use

| Use when | Avoid when |
|---|---|
| Users must work without connectivity (field ops, notes, checklists, carts, drafts) | The data is **authoritative and contended in real time** (seat booking, stock decrement, payments): it needs the server. Allow offline *drafts* only |
| The data is mostly owned by one user or device | Heavy multi-user editing of the same records without a clear merge strategy |
| Reads vastly outnumber writes and the data set per user is bounded | The data set is huge or unbounded (whole catalogue): cache what's needed instead of syncing everything |
| Low latency on every interaction is a product requirement | A simple online app where caching (React Query) plus an offline banner suffices |

## 4. Disadvantages, failure modes & trade-offs

| Failure mode | Symptom | Mitigation |
|---|---|---|
| **Duplicate writes** | A retry after a timeout creates two orders | Client-generated mutation IDs + server `processed_mutations`; client-generated entity UUIDs |
| **Lost update** | Device B silently overwrites device A | `baseVersion` check on push → explicit conflict policy per entity |
| **Missed changes on pull** | Rows committed out of version order are skipped forever | Versions must be monotonic **in commit order**: per-user counter under a row lock, or CDC ordering |
| Deletes never sync | Item reappears on other devices | **Tombstones** (`deleted = true`) instead of hard deletes; purge after all clients pass the cursor |
| Self-conflicts | Two quick edits to the same record: the second conflicts with the first | Coalesce pending mutations per entity; at most one in flight per entity; rebase pending mutations on your own applied writes |
| Clock skew | LWW by device timestamps picks the wrong winner | Use server-assigned versions, never device clocks, for ordering |
| Dependent mutations | An order references a customer that hasn't synced yet | Client UUIDs (no temp-ID remapping); FIFO outbox; server accepts creates in order |
| Schema drift | An old app version pushes an old payload shape | Version the sync protocol; server-side upcasting; minimum supported app version (force update) |
| Huge first sync | New login downloads 200 MB; the app is unusable | Initial snapshot (paginated or a bulk file) + deltas; sync only the user's scope (territory, last 90 days) |
| Background limits | iOS suspends the app; sync never runs | Sync on foreground; `BGTaskScheduler` / WorkManager for opportunistic runs; silent push hints |
| Local data exposure | A lost phone leaks customer PII | Encrypted local DB (SQLCipher), keys in Keychain/Keystore, remote wipe on logout |
| Poison mutation | One invalid mutation blocks the queue forever | Server returns `rejected` with a reason → drop it and notify the user; cap attempts |

## 5. Real-world example — field sales app (React Native) + back-office (React web)

**Scenario:** reps visit kirana stores, update store details, take orders, and capture shelf photos. Connectivity is intermittent. Managers review on the web.

1. **Scope:** each rep syncs only their territory (≈ 2k stores, 90 days of orders), a few MB.
2. **Entities and policies:**
   - Orders are **append-only**: created offline with UUIDs, never conflict. The server validates prices and stock at sync and may reject; the rep sees "Order needs review".
   - Store profile uses **field-level merge**: the rep edits the phone number, the manager edits the GST number → both win.
   - The price list is **server-wins**, read-only on the device.
3. **Photos:** saved locally, then uploaded via a resumable pre-signed URL after the order syncs. The order holds `photoIds`, and the server marks photos pending until the bytes arrive.
4. **UX:**
   - A sync badge ("3 changes pending"); conflicts are listed in an inbox.
   - The app works fully in airplane mode.
   - Web managers see rep data within seconds of connectivity returning (pushed via WebSocket to the dashboard).

## 6. Minimal reference implementation

### 6.1 Client sync engine (platform-agnostic TypeScript)
Works with any `LocalStore` (SQLite on React Native, IndexedDB on the web) and any `Transport` (fetch).
```ts
// syncEngine.ts
export type EntityRow = { id: string; version: number; deleted: boolean; data: Record<string, unknown> };

export type Mutation = {
  id: string;                      // client-generated UUID = idempotency key
  entityId: string;                // client-generated UUID for creates
  op: 'upsert' | 'delete';
  patch: Record<string, unknown>;
  baseVersion: number | null;      // server version the edit was based on; null = create
  createdAt: number;
};

export type PushResult =
  | { mutationId: string; status: 'applied'; row: EntityRow }
  | { mutationId: string; status: 'conflict'; row: EntityRow | null }
  | { mutationId: string; status: 'rejected'; reason: string };

export interface Transport {
  push(mutations: Mutation[]): Promise<PushResult[]>; // throws on network failure
  pull(cursor: number, limit: number): Promise<{ rows: EntityRow[]; cursor: number; hasMore: boolean }>;
}

export interface LocalStore {
  getCursor(): Promise<number>;
  setCursor(cursor: number): Promise<void>;
  /** Must keep the row with the higher version (pull and push results can race). */
  upsertServerRows(rows: EntityRow[]): Promise<void>;
  getServerRow(id: string): Promise<EntityRow | undefined>;
  outbox(): Promise<Mutation[]>;   // FIFO order
  enqueue(m: Mutation): Promise<void>;
  replace(m: Mutation): Promise<void>;
  remove(ids: string[]): Promise<void>;
}

/** Return a mutation to retry (rebased), or null to accept the server's version. */
export type ConflictResolver = (local: Mutation, server: EntityRow | null) => Mutation | null;

export const clientWins: ConflictResolver = (local, server) =>
  server && !server.deleted ? { ...local, baseVersion: server.version } : null; // never resurrect remote deletes
export const serverWins: ConflictResolver = () => null;

type Options = {
  resolveConflict?: ConflictResolver;
  batchSize?: number;
  newId?: () => string;
  onChange?: () => void;
  onRejected?: (m: Mutation, reason: string) => void;
};

export class SyncEngine {
  private readonly store: LocalStore;
  private readonly transport: Transport;
  private readonly opts: Required<Omit<Options, 'onChange' | 'onRejected'>> & Pick<Options, 'onChange' | 'onRejected'>;
  private readonly inFlight = new Set<string>();
  private running: Promise<void> | null = null;
  private rerun = false;

  constructor(store: LocalStore, transport: Transport, options: Options = {}) {
    this.store = store;
    this.transport = transport;
    this.opts = {
      resolveConflict: options.resolveConflict ?? clientWins,
      batchSize: options.batchSize ?? 50,
      newId: options.newId ?? (() => crypto.randomUUID()),
      onChange: options.onChange,
      onRejected: options.onRejected,
    };
  }

  /** Local write: instant, durable, synced later. */
  async mutate(entityId: string, op: Mutation['op'], patch: Record<string, unknown> = {}): Promise<void> {
    const queued = (await this.store.outbox()).filter((m) => m.entityId === entityId && !this.inFlight.has(m.id));
    const last = queued[queued.length - 1];
    if (last) {
      // Coalesce: one pending write per entity → fewer requests, no self-conflicts
      const basePatch = last.op === 'delete' ? {} : last.patch;
      await this.store.replace({ ...last, op, patch: op === 'delete' ? {} : { ...basePatch, ...patch } });
    } else {
      const base = await this.store.getServerRow(entityId);
      await this.store.enqueue({
        id: this.opts.newId(), entityId, op, patch, baseVersion: base?.version ?? null, createdAt: Date.now(),
      });
    }
    this.opts.onChange?.();
  }

  /** What the UI shows: the server base plus pending local mutations. */
  async read(entityId: string): Promise<Record<string, unknown> | null> {
    const base = await this.store.getServerRow(entityId);
    let view: Record<string, unknown> | null = base && !base.deleted ? { ...base.data } : null;
    for (const m of await this.store.outbox()) {
      if (m.entityId !== entityId) continue;
      view = m.op === 'delete' ? null : { ...(view ?? {}), ...m.patch };
    }
    return view;
  }

  /** Single-flight: concurrent callers share one run; calls during a run schedule exactly one more pass. */
  sync(): Promise<void> {
    if (this.running) {
      this.rerun = true;
      return this.running;
    }
    this.running = (async () => {
      try {
        do {
          this.rerun = false;
          await this.pushAll();
          await this.pullAll();
        } while (this.rerun);
      } finally {
        this.running = null;
      }
    })();
    return this.running;
  }

  private async pushAll(): Promise<void> {
    for (;;) {
      // At most one mutation per entity per batch, so later edits can be rebased on our own applied write
      const seen = new Set<string>();
      const batch: Mutation[] = [];
      for (const m of await this.store.outbox()) {
        if (seen.has(m.entityId)) continue;
        seen.add(m.entityId);
        batch.push(m);
        if (batch.length === this.opts.batchSize) break;
      }
      if (batch.length === 0) return;

      batch.forEach((m) => this.inFlight.add(m.id));
      let results: PushResult[];
      try {
        results = await this.transport.push(batch); // network error → outbox untouched, retried on next sync
      } finally {
        batch.forEach((m) => this.inFlight.delete(m.id));
      }

      const done: string[] = [];
      for (const r of results) {
        const m = batch.find((b) => b.id === r.mutationId);
        if (!m) continue;
        done.push(m.id);
        if (r.status === 'applied') {
          await this.store.upsertServerRows([r.row]);
          await this.rebaseQueued(m, r.row.version); // our own write is not a conflict
        } else if (r.status === 'conflict') {
          if (r.row) await this.store.upsertServerRows([r.row]);
          const retry = this.opts.resolveConflict(m, r.row);
          if (retry) await this.store.enqueue({ ...retry, id: this.opts.newId() });
        } else {
          this.opts.onRejected?.(m, r.reason);
        }
      }
      await this.store.remove(done);
      this.opts.onChange?.();
    }
  }

  private async rebaseQueued(applied: Mutation, newVersion: number): Promise<void> {
    for (const m of await this.store.outbox()) {
      if (m.entityId === applied.entityId && m.id !== applied.id && m.baseVersion === applied.baseVersion) {
        await this.store.replace({ ...m, baseVersion: newVersion });
      }
    }
  }

  private async pullAll(): Promise<void> {
    let cursor = await this.store.getCursor();
    for (;;) {
      const page = await this.transport.pull(cursor, this.opts.batchSize);
      if (page.rows.length > 0) await this.store.upsertServerRows(page.rows);
      cursor = page.cursor;
      await this.store.setCursor(cursor); // persisted per page → resumable after a crash
      if (!page.hasMore) break;
    }
    this.opts.onChange?.();
  }
}
```

### 6.2 In-memory `LocalStore` (for tests and as an interface reference)
```ts
// memoryStore.ts
import type { EntityRow, LocalStore, Mutation } from './syncEngine';

export class MemoryStore implements LocalStore {
  cursor = 0;
  rows = new Map<string, EntityRow>();
  queue: Mutation[] = [];

  async getCursor() { return this.cursor; }
  async setCursor(c: number) { this.cursor = c; }
  async upsertServerRows(rows: EntityRow[]) {
    for (const r of rows) {
      const cur = this.rows.get(r.id);
      if (!cur || r.version > cur.version) this.rows.set(r.id, r);
    }
  }
  async getServerRow(id: string) { return this.rows.get(id); }
  async outbox() { return [...this.queue]; }
  async enqueue(m: Mutation) { this.queue.push(m); }
  async replace(m: Mutation) { this.queue = this.queue.map((q) => (q.id === m.id ? m : q)); }
  async remove(ids: string[]) { const s = new Set(ids); this.queue = this.queue.filter((q) => !s.has(q.id)); }
}
```

**Wiring triggers.** React Native: `AppState` `'active'` + NetInfo `isConnected` → `engine.sync().catch(report)`. Web: `window.addEventListener('online', …)` + `visibilitychange`. Also call `sync()` (debounced ~1 s) after `mutate()`, plus a 60 s interval while in the foreground. On failure, retry with exponential backoff and jitter.

### 6.3 Server: per-user monotonic versions, idempotent push, delta pull (Postgres + Express)
```sql
CREATE TABLE sync_state (user_id BIGINT PRIMARY KEY, version BIGINT NOT NULL DEFAULT 0); -- one row per user

CREATE TABLE notes (
  id         UUID PRIMARY KEY,               -- client-generated
  user_id    BIGINT NOT NULL,
  title      TEXT NOT NULL DEFAULT '',
  body       TEXT NOT NULL DEFAULT '',
  deleted    BOOLEAN NOT NULL DEFAULT false, -- tombstone: deletes must sync too
  version    BIGINT NOT NULL,                -- from sync_state, assigned under a row lock
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notes_user_version_idx ON notes (user_id, version);

CREATE TABLE processed_mutations (
  user_id     BIGINT NOT NULL,
  mutation_id UUID NOT NULL,
  result      JSONB NOT NULL,
  PRIMARY KEY (user_id, mutation_id)
);
```
```ts
// sync.routes.ts
import express from 'express';
import { withTransaction } from '../databases-and-indexing/db';
import { pool } from '../databases-and-indexing/orders.repo';
import { requireAuth } from '../auth-and-security/auth.middleware';
import type { Mutation, PushResult, EntityRow } from './syncEngine';

const router = express.Router();
const FIELDS = ['title', 'body'] as const;

type NoteRow = { id: string; title: string; body: string; deleted: boolean; version: string };
const toRow = (n: NoteRow): EntityRow => ({
  id: n.id, version: Number(n.version), deleted: n.deleted, data: { title: n.title, body: n.body },
});

async function applyMutation(userId: string, m: Mutation): Promise<PushResult> {
  return withTransaction(async (tx) => {
    const seen = await tx.query('SELECT result FROM processed_mutations WHERE user_id = $1 AND mutation_id = $2', [userId, m.id]);
    if (seen.rows[0]) return seen.rows[0].result as PushResult; // idempotent replay

    // Row lock serialises this user's writes → versions are monotonic in commit order (pull never skips)
    const { rows: [state] } = await tx.query(
      'UPDATE sync_state SET version = version + 1 WHERE user_id = $1 RETURNING version', [userId]);
    const { rows: [current] } = await tx.query<NoteRow>(
      'SELECT id, title, body, deleted, version FROM notes WHERE id = $1 AND user_id = $2', [m.entityId, userId]);

    let result: PushResult;
    const currentVersion = current ? Number(current.version) : null;
    if (currentVersion !== m.baseVersion) {
      result = { mutationId: m.id, status: 'conflict', row: current ? toRow(current) : null };
    } else {
      const next = { title: current?.title ?? '', body: current?.body ?? '' };
      for (const f of FIELDS) if (typeof m.patch[f] === 'string') next[f] = m.patch[f] as string; // whitelist fields
      const { rows: [saved] } = await tx.query<NoteRow>(
        `INSERT INTO notes (id, user_id, title, body, deleted, version)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE
           SET title = EXCLUDED.title, body = EXCLUDED.body, deleted = EXCLUDED.deleted,
               version = EXCLUDED.version, updated_at = now()
         WHERE notes.user_id = EXCLUDED.user_id
         RETURNING id, title, body, deleted, version`,
        [m.entityId, userId, next.title, next.body, m.op === 'delete', state.version],
      );
      result = saved
        ? { mutationId: m.id, status: 'applied', row: toRow(saved) }
        : { mutationId: m.id, status: 'rejected', reason: 'not owner' }; // the id belongs to another user
    }
    await tx.query('INSERT INTO processed_mutations (user_id, mutation_id, result) VALUES ($1, $2, $3)',
      [userId, m.id, JSON.stringify(result)]);
    return result;
  });
}

router.post('/sync/push', requireAuth, express.json({ limit: '1mb' }), async (req, res) => {
  const mutations = req.body?.mutations as Mutation[]; // validate with zod at this trust boundary in production
  if (!Array.isArray(mutations) || mutations.length > 100) return res.status(400).json({ error: 'bad batch' });
  const results: PushResult[] = [];
  for (const m of mutations) results.push(await applyMutation(req.user!.sub, m)); // in order: preserves intent
  res.json({ results });
});

router.get('/sync/pull', requireAuth, async (req, res) => {
  const cursor = Number(req.query.cursor ?? 0);
  const limit = Math.min(Number(req.query.limit ?? 200), 500);
  const { rows } = await pool.query<NoteRow>(
    `SELECT id, title, body, deleted, version FROM notes
      WHERE user_id = $1 AND version > $2 ORDER BY version LIMIT $3`,
    [req.user!.sub, cursor, limit + 1],
  );
  const page = rows.slice(0, limit).map(toRow);
  res.json({ rows: page, cursor: page.length ? page[page.length - 1].version : cursor, hasMore: rows.length > limit });
});

export default router;
```

## 7. Interview checklist
- Why use client-generated UUIDs and mutation IDs? What breaks with server-generated IDs offline?
- How does the pull cursor stay correct when transactions commit out of order?
- How do deletes propagate? When can tombstones be purged?
- Pick a conflict policy for: cart items, profile fields, orders, collaborative notes. Justify each.
- What runs when the app is backgrounded on iOS vs Android?
- How do you migrate the local schema and evolve the sync protocol with old app versions in the wild?
- How do you show sync state to users without making them anxious? (Pending badge, conflict inbox, last-synced time.)
