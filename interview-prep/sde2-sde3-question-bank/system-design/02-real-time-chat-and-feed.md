# 02 · Real-Time Chat (1:1 + Groups) with an Activity Feed

> **Round:** System design · **Time box:** 60 min · **Level:** SDE-2 (working design, clear protocol) / SDE-3 (ordering, delivery guarantees, fan-out trade-offs, failure modes, scale numbers)

## Prompt (as the interviewer says it)
> "Design the messaging feature for our app (web + mobile): 1:1 and group chats up to 500 members, read receipts, typing indicators, online presence, push notifications when the app is backgrounded. Then, an activity feed showing posts from people you follow. Assume 50M DAU."

---

## 1. Requirements

### Functional
- Send/receive text messages (attachments via presigned upload, out of scope for depth) in 1:1 and group conversations (≤ 500 members).
- Message history with infinite scroll back; works across devices.
- Delivery states: sent ✓, delivered ✓✓, read (per member for small groups, a count for big ones).
- Typing indicators, presence (online / last seen).
- Push notifications when no device of the recipient is connected.
- Feed: home timeline of posts from followed accounts, newest first, paginated.

### Non-functional
| Property | Target |
|---|---|
| Message end-to-end latency | p99 < 500 ms when both online |
| Durability | A message acked to the sender is never lost |
| Ordering | Per-conversation total order, the same on all devices |
| Delivery | At-least-once on the wire, **exactly-once in the UI** (dedupe) |
| Availability | 99.95% for send; presence/typing are best-effort |
| Feed read latency | p99 < 200 ms |

### Out of scope (say it explicitly)
E2E encryption (mention the Signal protocol as an extension), voice/video, message search (mention an async index into OpenSearch).

## 2. Back-of-envelope
- 50M DAU × 40 messages/day = **2B messages/day ≈ 23k msg/s avg, ~70k/s peak**.
- Average 1 KB stored (with metadata) → **2 TB/day**, ~700 TB/year before replication → a wide-column store partitioned by conversation.
- Concurrent connections: ~30% of DAU at peak = **15M WebSockets**. At ~50k connections per gateway node (tuned), that's **~300 gateway nodes**.
- Group fan-out: average group of 20 → deliveries ≈ 10–20× messages: **~1M deliveries/s peak** through the routing layer. That's why the routing design matters.

## 3. API contracts

### REST (stateless, behind the API gateway)
```http
POST /v1/conversations
{ "type": "group", "title": "Trip", "memberIds": ["u2","u3"] }
→ 201 { "id": "c_9f2", "type": "group", "members": [...], "createdAt": "..." }

GET  /v1/conversations?cursor=<opaque>&limit=30
→ 200 { "items": [{ "id": "c_9f2", "lastMessage": {...}, "unreadCount": 4, "lastSeq": 1043 }], "nextCursor": "..." }

GET  /v1/conversations/{id}/messages?beforeSeq=1000&limit=50     # scroll back
GET  /v1/conversations/{id}/messages?afterSeq=1043&limit=200     # resync after reconnect
→ 200 { "items": [ { "seq": 1044, "id": "m_..", "clientMsgId": "...", "senderId": "u2", "body": "...", "createdAt": "..." } ], "hasMore": false }

POST /v1/conversations/{id}/messages        # fallback when the socket is down; same semantics as the WS send
Idempotency-Key: <clientMsgId>
{ "clientMsgId": "01J9...", "body": "hello" }
→ 201 { "id": "m_..", "seq": 1045, "createdAt": "..." }

POST /v1/conversations/{id}/read  { "upToSeq": 1045 }   → 204
POST /v1/devices                  { "platform": "ios|android|web", "pushToken": "..." } → 204
GET  /v1/feed?cursor=<opaque>&limit=20
POST /v1/posts                    { "body": "...", "mediaIds": [] }
```

### WebSocket protocol (`wss://rt.example.com/v1?token=…` → short-lived ticket, not the long-lived access token in the URL)
All frames are JSON `{ "t": <type>, ... }`.

| Direction | Frame | Purpose |
|---|---|---|
| C→S | `{ t: "send", clientMsgId, convId, body }` | Send. `clientMsgId` = ULID generated on the device: the **idempotency key** |
| S→C | `{ t: "ack", clientMsgId, msgId, seq, createdAt }` | Durably stored; the sender swaps the optimistic bubble for the real one |
| S→C | `{ t: "msg", convId, seq, msgId, clientMsgId, senderId, body, createdAt }` | New message |
| C→S | `{ t: "delivered", convId, upToSeq }` | Device received up to seq |
| C→S | `{ t: "read", convId, upToSeq }` | User saw it |
| S→C | `{ t: "receipt", convId, userId, kind: "delivered"\|"read", upToSeq }` | Receipt fan-out |
| C→S / S→C | `{ t: "typing", convId }` (throttled to 1 per 3 s) | Ephemeral, never stored |
| S→C | `{ t: "presence", userId, status, lastSeenAt }` | Only for subscribed users (open chats / visible contacts) |
| C→S | `{ t: "sync", cursors: { [convId]: lastSeq } }` | After (re)connect: the server replies with missed messages or a "gap too big → use REST" hint |
| both | `{ t: "ping" }` / `{ t: "pong" }` | App-level heartbeat every 25 s (survives proxies that drop idle connections) |

## 4. High-level architecture
```mermaid
flowchart LR
  subgraph Clients
    W[Web / React]
    M[Mobile]
  end
  W & M -- WSS --> LB[L4 load balancer]
  W & M -- HTTPS --> APIGW[API gateway]
  LB --> GW1[WS gateway 1]
  LB --> GW2[WS gateway N]
  GW1 & GW2 -- send --> CHAT[Chat service]
  APIGW --> CHAT
  APIGW --> FEED[Feed service]
  CHAT --> SEQ[(Redis: per-conversation seq INCR)]
  CHAT --> MSGDB[(Cassandra / ScyllaDB: messages)]
  CHAT --> PG[(Postgres: conversations, members)]
  CHAT -- message.created --> BUS[[Kafka, partitioned by convId]]
  BUS --> ROUTER[Delivery router]
  ROUTER --> REG[(Redis: session registry userId → gateway, device)]
  ROUTER -- deliver --> GW1 & GW2
  ROUTER -- offline users --> PUSH[Push service → APNs / FCM]
  BUS --> FANOUT[Feed fan-out workers]
  FANOUT --> TL[(Redis: timelines)]
  FEED --> TL
  FEED --> POSTS[(Posts store)]
```

### Send path (the critical one)
```mermaid
sequenceDiagram
  participant A as Sender device
  participant G as WS gateway
  participant C as Chat service
  participant R as Redis
  participant DB as Cassandra
  participant K as Kafka
  participant RT as Delivery router
  participant B as Recipient gateway
  A->>G: send {clientMsgId, convId, body}
  G->>C: gRPC Send (userId from the authenticated socket)
  C->>C: authorise: is the user a member? (cached)
  C->>R: SETNX dedupe:{convId}:{clientMsgId} (24 h)
  alt duplicate
    C-->>G: original {msgId, seq}
  else new
    C->>R: INCR seq:{convId} → 1045
    C->>DB: INSERT message (conv_id, seq, ...)
    C->>K: publish message.created (key = convId)
    C-->>G: {msgId, seq}
  end
  G-->>A: ack {clientMsgId, msgId, seq}
  K->>RT: message.created
  RT->>R: lookup sessions of each member
  RT->>B: deliver msg (per online device)
  RT->>RT: members with no session → push service
```

## 5. Data model

### Postgres (relational, small, strongly consistent)
```sql
CREATE TABLE conversations (
  id            text PRIMARY KEY,               -- c_<ulid>
  type          text NOT NULL CHECK (type IN ('direct','group')),
  title         text,
  direct_key    text UNIQUE,                    -- 'u1:u2' sorted; one 1:1 chat per pair
  created_by    text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seq      bigint NOT NULL DEFAULT 0,      -- updated asynchronously, for inbox sorting
  last_msg_at   timestamptz
);

CREATE TABLE conversation_members (
  conversation_id text NOT NULL REFERENCES conversations(id),
  user_id         text NOT NULL,
  role            text NOT NULL DEFAULT 'member',
  joined_seq      bigint NOT NULL DEFAULT 0,    -- new members can't read history before joining
  last_read_seq   bigint NOT NULL DEFAULT 0,
  last_delivered_seq bigint NOT NULL DEFAULT 0,
  muted_until     timestamptz,
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX members_by_user ON conversation_members (user_id, conversation_id);

CREATE TABLE devices (
  id          text PRIMARY KEY,
  user_id     text NOT NULL,
  platform    text NOT NULL,
  push_token  text,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
```
Inbox query (`unreadCount = last_seq − last_read_seq`) reads `members_by_user`, joins conversations, and sorts by `last_msg_at`. At scale, materialise a per-user inbox (`user_inbox(user_id, last_msg_at, conversation_id)`) updated by the router.

### Cassandra / ScyllaDB (messages: write-heavy, append-only, range reads)
```sql
CREATE TABLE messages (
  conv_id     text,
  bucket      int,          -- seq / 10000: bounds the partition size for very active groups
  seq         bigint,
  msg_id      text,
  client_msg_id text,
  sender_id   text,
  body        text,
  attachments list<frozen<map<text,text>>>,
  created_at  timestamp,
  edited_at   timestamp,
  deleted     boolean,
  PRIMARY KEY ((conv_id, bucket), seq)
) WITH CLUSTERING ORDER BY (seq DESC);
```
Why: the partition key colocates a conversation; clustering by `seq` gives cheap "latest 50" and "after seq X" reads. Bucketing prevents unbounded partitions. **Postgres alternative** at a smaller scale: `messages(conv_id, seq) PRIMARY KEY` with time-based partitioning. That's fine to propose for SDE-2 if justified by the numbers.

### Redis
| Key | Type | Use |
|---|---|---|
| `seq:{convId}` | string counter | `INCR` → per-conversation sequence |
| `dedupe:{convId}:{clientMsgId}` | string, 24 h TTL | → `msgId:seq` idempotency |
| `sess:{userId}` | hash deviceId → gatewayId (TTL refreshed by heartbeat) | Session registry |
| `presence:{userId}` | string with 60 s TTL | Online if present; `lastSeen` persisted on disconnect |
| `tl:{userId}` | sorted set (score = postId time) capped at 800 | Feed timeline |

## 6. Deep dives

### 6.1 Ordering
- **Per-conversation sequence** from Redis `INCR`. It is monotonic and gap-tolerant: a failed insert after INCR leaves a gap, which is fine because clients treat a gap as "fetch range", and the server can confirm a hole.
- Why not timestamps: clock skew across servers and devices; equal timestamps.
- Why not one global sequence: a hot single point. Per-conversation is enough because ordering only matters within a conversation.
- **Redis failover caveat** (SDE-3): async replication can roll back a counter, so seqs get reused. Mitigations: write messages with an LWT `IF NOT EXISTS` on `(conv_id, seq)`, retrying with a new INCR on conflict; or allocate sequences from the DB (a Postgres `UPDATE conversations SET last_seq = last_seq + 1 RETURNING`), which is slower but authoritative; or use a Raft-backed counter.
- Kafka partitioned by `convId` keeps the router's processing order equal to seq order.

### 6.2 Delivery guarantees
- The sender retries `send` with the same `clientMsgId` until acked (exponential backoff, also across app restarts from a local outbox). Server dedupe makes this **exactly-once storage**.
- The recipient may get duplicates (a retry after a gateway crash), so the client dedupes by `msgId` / `seq`.
- **Resync on reconnect:** the client sends `{ t: "sync", cursors }` with the last contiguous seq per open or recent conversation; the server streams the missed messages. If more than N are missed, it replies `too_many`, and the client uses REST paging for that conversation and refreshes the inbox. This makes delivery **convergent even if the router drops messages**: the live push is an optimisation, while sync is the source of truth.
- Gaps detected client-side (got 1047 while holding 1045) → fetch `afterSeq=1045`.

### 6.3 Connection management
- WS gateways are stateful but **dumb**: auth at connect (short-lived ticket), heartbeats, and frame forwarding. Session registry entries are written on connect and expire if heartbeats stop.
- **Graceful deploys:** drain by sending `{ t: "reconnect", after: random(0..30s) }`. Clients reconnect with **jittered exponential backoff** to avoid a thundering herd onto the remaining nodes.
- Mobile: the OS kills sockets in the background, so iOS/Android rely on **push** while backgrounded. On foreground: reconnect + sync. Treat the socket as foreground-only on mobile.
- Back-pressure: the per-connection send buffer is bounded; slow consumers get disconnected and resync later.

### 6.4 Group fan-out & receipts
- The router looks up members (cached member list per conversation, invalidated on membership change) and then sessions. It **groups deliveries by gateway** (one RPC per gateway per message, not per user).
- 500-member groups: delivery is fine (500 lookups). **Receipts** are the expensive part: 500 read receipts × 500 members = 250k frames. Mitigation: per-member receipts only for groups ≤ 50; above that, aggregate counts ("Seen by 112"), fetched on demand; debounce `read` frames (send the max seq every 2 s).
- **Typing/presence** are not persisted or guaranteed. Presence subscriptions are only for users currently visible on screen; throttle and coalesce updates. Presence fan-out to all contacts is a classic scaling trap.

### 6.5 Push notifications
- The router decides "no live session → push". The push service batches per device, respects mute/do-not-disturb, collapses (`apns-collapse-id = convId`) so 10 messages show as one notification, and puts the unread count in the badge.
- The payload carries `convId` + `seq` (+ a preview if allowed). On tap, the app deep-links into the conversation and syncs from its seq.
- Handle token invalidation (APNs 410 / FCM `UNREGISTERED`) → delete the device token.

### 6.6 Activity feed extension
```mermaid
flowchart LR
  P[POST /posts] --> PS[(Posts store)]
  P --> K[[post.created]]
  K --> F{Author followers?}
  F -- "< 10k (normal)" --> PUSH[Fan-out on write: ZADD tl:follower postId]
  F -- "≥ 10k (celebrity)" --> SKIP[No fan-out; stored in author's outbox]
  R[GET /feed] --> M[Merge: tl:user ∪ recent posts of followed celebrities] --> H[Hydrate post + author, filter deleted/blocked] --> C[Return cursor page]
```
- **Hybrid fan-out:** write fan-out for normal users (fast reads); read-time merge for celebrities (avoids writing 10M timeline entries per post).
- Timelines are capped (e.g. 800 ids); deep pagination falls back to querying posts by followed authors.
- **Cursor = (score, postId)**, opaque, stable under inserts. A new post appears via a "New posts" pill rather than shifting the list the user is reading.
- Inactive users (no login in 30 days) are skipped at fan-out; their timeline is rebuilt on return.

### 6.7 Client architecture (full-stack angle)
- **Normalised local store** (IndexedDB on the web, SQLite on mobile) keyed by `convId:seq`. The UI renders from the store, and the network only writes into it. Offline history and instant open.
- **Optimistic send:** insert a bubble keyed by `clientMsgId` with status `sending`; on `ack`, attach `seq`/`msgId` and reorder by seq; after retries are exhausted → `failed` with a tap-to-retry.
- Virtualised, inverted message list; anchor scroll position when older pages prepend.
- **One socket per app** (a shared worker / BroadcastChannel across tabs on the web); multiplex all conversations on it.

## 7. Failure modes
| Failure | Effect | Mitigation |
|---|---|---|
| Gateway node dies | Its 50k clients drop | Clients reconnect with jitter; sync from cursors; session entries expire by TTL |
| Router lag (Kafka backlog) | Delayed live delivery | Autoscale on consumer lag; clients still converge via sync; alert on lag SLO |
| Redis seq failover | Duplicate seqs | LWT on insert + retry; or a DB-allocated seq for correctness-critical cases |
| Cassandra write timeout | Unknown outcome | Idempotent insert keyed by (conv, seq); the client retries with the same clientMsgId → dedupe |
| Push provider outage | Offline users not notified | Retry queue with TTL; messages still appear on next open |
| Hot group (10k msg/min) | Hot partition | Bucketed partitions; rate-limit per conversation; aggregate receipts |

## 8. What SDE-2 vs SDE-3 must cover
| Area | SDE-2 bar | SDE-3 bar |
|---|---|---|
| Requirements & estimates | Lists features; rough QPS | Numbers drive the decisions (connections → gateway count, fan-out → routing design, storage → Cassandra) |
| Protocol | WebSocket + REST, ack frames | Full frame catalogue, idempotency via clientMsgId, sync cursors, heartbeats, tickets instead of tokens in URLs |
| Ordering | Server timestamps or a sequence | Per-conversation seq, gap handling, the Redis failover risk and its mitigation |
| Delivery | "Retry until ack" | At-least-once + dedupe = effectively-once; live push is an optimisation, sync is the truth |
| Storage | A reasonable choice with a schema | Partitioning/bucketing, access-pattern-driven schema, the Postgres vs Cassandra decision by scale |
| Scale | Horizontal gateways | Session registry, per-gateway batching, drain/reconnect storms, slow-consumer back-pressure |
| Groups & presence | Works for small groups | Receipt explosion, presence subscription scoping, hybrid feed fan-out |
| Mobile/client | Push when offline | Background lifecycle, collapse keys, local store, optimistic UI, cross-tab single socket |
| Operations | — | SLOs (send p99, delivery lag), consumer-lag autoscaling, per-conversation rate limits, abuse/spam controls |

## 9. Follow-up questions to expect
1. How do you support message edits/deletes? (Store an edit/tombstone as an event with a new seq that refers to the original; clients apply it.)
2. Multi-device read sync? (`read` updates `last_read_seq`; broadcast to the user's other devices to clear badges.)
3. E2E encryption implications? (The server can't index or moderate content; per-device keys; group key rotation on membership change.)
4. Exactly-once in Kafka? (Not needed: idempotent consumers + client dedupe are cheaper and sufficient.)
5. Multi-region? (Home region per conversation; gateways global; cross-region routing via the bus; prefer async replication and accept failover RPO, or make conversations region-sticky.)
