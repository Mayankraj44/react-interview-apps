# Queues & Streams

> **One-liner:** put a durable buffer between producers and consumers, so work happens asynchronously, spikes get absorbed, and one event can fan out to many services. The price is eventual consistency and at-least-once delivery, so **consumers must be idempotent**.

```mermaid
flowchart LR
  subgraph WRITE[Write path]
    API[Checkout API] -->|one DB transaction| DB[(Postgres:<br/>orders + outbox)]
  end
  DB --> RELAY[Outbox relay<br/>SKIP LOCKED / CDC]
  RELAY -->|key = orderId| T[(Kafka topic: orders<br/>P0, P1, P2 ... partitions)]
  T --> CG1[Consumer group: notifications]
  T --> CG2[Consumer group: inventory]
  T --> CG3[Consumer group: analytics]
  CG1 --> Q[(BullMQ / SQS work queue:<br/>push + email jobs)]
  Q --> W[Workers<br/>retry + backoff]
  W -->|max attempts exceeded| DLQ[(Dead-letter queue)]
  W --> PUSH[FCM / APNs / email]
  PUSH -. order confirmed .-> APP[React web / RN app]
```

```mermaid
sequenceDiagram
  participant P as Producer
  participant Q as Queue
  participant C as Consumer
  participant D as DB
  P->>Q: publish event, id = evt_123
  Q->>C: deliver evt_123
  C->>D: BEGIN, insert processed_events evt_123, apply side effect, COMMIT
  C--xQ: crash before ack
  Q->>C: redeliver evt_123 after visibility timeout
  C->>D: insert processed_events evt_123 conflicts, skip
  C->>Q: ack
```

## 1. What it is & core usage

| Kind | Examples | Model | Ordering | Replay | Best for |
|---|---|---|---|---|---|
| **Work queue** | SQS, RabbitMQ, BullMQ (Redis), Cloud Tasks | Each message is processed by **one** worker, then deleted | Best-effort (FIFO variants exist) | No | Background jobs: emails, image resize, PDF generation |
| **Log / stream** | Kafka, Kinesis, Redpanda, Redis Streams | Append-only, partitioned log; consumers track **offsets** | **Per partition** | Yes (retention) | Event-driven microservices, CDC, analytics, event sourcing |
| **Pub/sub (ephemeral)** | Redis Pub/Sub, NATS core | Broadcast to whoever is connected now | — | No | Real-time fan-out to WebSocket gateways, cache invalidation |
| **Managed fan-out** | SNS → SQS, EventBridge, Google Pub/Sub | Topic → many subscriptions | Varies | Limited | Decoupled integrations across teams |

**Core concepts**
- **Delivery semantics:** at-most-once (ack before processing, so messages can be lost), **at-least-once** (ack after processing, so duplicates are possible; the default choice), effectively-once = at-least-once + **idempotent consumers** (or Kafka transactions inside Kafka).
- **Ordering:** Kafka guarantees order only **within a partition**. Choose the message key (e.g. `orderId`) so events for one entity land in one partition.
- **Consumer groups:** each partition is consumed by exactly one member of a group, so parallelism is capped by the partition count.
- **Ack / visibility timeout:** an unacked message reappears after the timeout. A job that runs longer than the timeout gets processed twice.
- **Retries + DLQ:** exponential backoff for transient errors; poison messages go to a dead-letter queue after N attempts.
- **Backpressure:** consumers pull at their own pace; monitor **consumer lag**.
- **Transactional outbox:** write the business row and the event row in one DB transaction; a relay publishes. This avoids the dual-write problem.

## 2. Why it is used
- **Decoupling:** checkout doesn't wait for email, analytics, or the loyalty service; each can be down without failing checkout.
- **Spike absorption:** a 20× sale spike becomes a queue backlog drained at a steady rate, instead of a DB meltdown.
- **Latency:** user-facing requests return in ~100 ms while slow work (PDF invoices, video transcoding) runs in the background.
- **Fan-out & replay:** one `OrderPlaced` event feeds 5 services; a new service can replay history from Kafka to backfill.

## 3. When to use — and when NOT to use

| Use when | Avoid when |
|---|---|
| Work can happen after the response (emails, push, thumbnails, search indexing) | The user needs the result in the same request (price check, auth): use a synchronous call |
| Load is bursty and downstream capacity is fixed | Tiny system with one service: a cron job or DB-backed job table is simpler |
| Many consumers need the same event, or you need replay/audit (Kafka) | You need strict global ordering across all events (a single partition kills throughput) |
| Cross-service workflows (sagas) need reliable hand-offs | You can't make consumers idempotent and duplicates are harmful |

**Kafka vs SQS/BullMQ:** Kafka for high-throughput event streams, multiple independent consumers, ordering per key, and replay. SQS/BullMQ for task queues with per-message retries and delays, simpler operations, and autoscaling workers.

## 4. Disadvantages, failure modes & trade-offs

| Failure mode | Symptom | Mitigation |
|---|---|---|
| **Duplicate delivery** | Two emails, double inventory decrement | Idempotent consumers: a `processed_events` table with a unique event ID, written in the same transaction as the side effect |
| **Dual write** | Order saved but event never published (or vice versa) | Transactional outbox or CDC (Debezium) |
| Ack before processing | Messages lost on crash | Ack/commit **after** the side effect succeeds |
| **Poison message** | One bad payload blocks a partition forever | Max attempts → DLQ; schema validation; alert on DLQ depth |
| Out-of-order events | `OrderShipped` processed before `OrderPlaced` | Key by entity; version numbers; consumers ignore stale versions |
| Consumer lag | Notifications arrive minutes late | Scale consumers (≤ partitions), batch processing, alert on lag |
| Hot partition | One partition lags (a mega-seller's key) | Better key; split hot keys; more partitions (plan ahead: repartitioning reshuffles keys) |
| Rebalance storms | Throughput drops when consumers churn | Static membership, cooperative rebalancing, keep processing time below `max.poll.interval.ms` |
| Visibility timeout too short | The same job runs twice concurrently | Timeout > p99 job time; heartbeat/extend; idempotency anyway |
| Unbounded backlog | Memory or disk fills; old jobs are useless | TTL on messages; shed low-priority work; separate queues per priority |
| Large payloads | Broker slowdowns | Put a reference (S3 key) in the message, not the blob |

## 5. Real-world example — order placed → notifications to web & React Native

1. Checkout commits `orders` + `outbox(OrderPlaced)` in one transaction and returns `201` with status `PLACED` immediately.
2. The relay publishes to Kafka `orders`, keyed by `orderId` (per-order ordering).
3. The **notifications** group consumes it, looks up the user's devices and preferences, and enqueues BullMQ jobs: `push` (FCM/APNs) and `email`. Each job ID is `notif:{eventId}:{channel}`, so re-delivery can't create duplicate jobs.
4. Workers retry with exponential backoff; after 5 attempts → DLQ + alert. A push failing with an invalid-token error is **unrecoverable**, so the device token is deleted instead of retried.
5. **Client impact:**
   - The RN app gets a push → tapping it deep-links to `/orders/:id`. React web gets a WebSocket event and invalidates the order query.
   - Both show "Processing…" until the `OrderConfirmed` event lands; the UI never assumes synchronous completion.
   - The order screen tolerates events arriving late or twice, because it re-fetches the canonical state.

## 6. Minimal reference implementation

### 6.1 BullMQ producer + worker with retries, idempotent job IDs, and DLQ handling
```ts
// notifications.queue.ts
import { Queue, Worker, UnrecoverableError, type Job } from 'bullmq';
import IORedis from 'ioredis';

const connection = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: null, // required by BullMQ workers
});

type PushJob = { userId: string; orderId: string; title: string; body: string };

export const pushQueue = new Queue<PushJob>('push', {
  connection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 2_000 }, // 2s, 4s, 8s, 16s
    removeOnComplete: 1_000,                        // keep recent history only
    removeOnFail: false,                            // failed jobs stay inspectable (our DLQ view)
  },
});

export async function enqueuePush(eventId: string, job: PushJob): Promise<void> {
  // jobId makes enqueueing idempotent: a re-delivered Kafka event can't create a second push
  await pushQueue.add('order-update', job, { jobId: `push:${eventId}` });
}

export const pushWorker = new Worker<PushJob>(
  'push',
  async (job: Job<PushJob>) => {
    const tokens = await deviceTokens(job.data.userId);
    for (const token of tokens) {
      const result = await sendToFcm(token, job.data);
      if (result === 'invalid-token') await deleteDeviceToken(token); // don't retry forever
    }
    if (tokens.length === 0) throw new UnrecoverableError('No devices'); // skip remaining retries
  },
  { connection, concurrency: 20 },
);

pushWorker.on('failed', (job, err) => {
  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    // final failure: alert, and keep it in the failed set for replay after a fix
    console.error(JSON.stringify({ msg: 'push job exhausted retries', jobId: job.id, err: err.message }));
  }
});

// Stubs for the example
declare function deviceTokens(userId: string): Promise<string[]>;
declare function sendToFcm(token: string, job: PushJob): Promise<'ok' | 'invalid-token'>;
declare function deleteDeviceToken(token: string): Promise<void>;
```

### 6.2 Kafka consumer: manual commits + idempotent processing (KafkaJS)
```ts
// inventory.consumer.ts
import { Kafka } from 'kafkajs';
import { withTransaction } from '../databases-and-indexing/db'; // see databases-and-indexing §6.3

const kafka = new Kafka({ clientId: 'inventory-svc', brokers: (process.env.KAFKA_BROKERS ?? 'localhost:9092').split(',') });
const consumer = kafka.consumer({ groupId: 'inventory' });

type OrderEvent = { id: string; type: 'OrderPlaced' | 'OrderCancelled'; payload: { orderId: string; items: { sku: string; qty: number }[] } };

export async function start(): Promise<void> {
  await consumer.connect();
  await consumer.subscribe({ topics: ['orders'], fromBeginning: false });
  await consumer.run({
    autoCommit: false, // commit only after the side effect is durable
    eachMessage: async ({ topic, partition, message }) => {
      const event = JSON.parse(message.value!.toString()) as OrderEvent;

      await withTransaction(async (tx) => {
        const { rowCount } = await tx.query(
          'INSERT INTO processed_events (consumer, event_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          ['inventory', event.id],
        );
        if (rowCount === 0) return; // duplicate delivery: already applied
        if (event.type === 'OrderCancelled') {
          for (const { sku, qty } of event.payload.items) {
            await tx.query('UPDATE inventory SET available = available + $2 WHERE sku = $1', [sku, qty]);
          }
        }
      });

      await consumer.commitOffsets([{ topic, partition, offset: (BigInt(message.offset) + 1n).toString() }]);
    },
  });
}
```
```sql
CREATE TABLE processed_events (
  consumer   TEXT NOT NULL,
  event_id   TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (consumer, event_id)   -- the idempotency guarantee
);
```

### 6.3 Transactional outbox relay (polling with `SKIP LOCKED`, safe with many relay instances)
```ts
// outbox.relay.ts
import { Kafka } from 'kafkajs';
import { withTransaction } from '../databases-and-indexing/db';

const producer = new Kafka({ clientId: 'outbox-relay', brokers: ['localhost:9092'] }).producer({ idempotent: true });

export async function relayOnce(): Promise<number> {
  return withTransaction(async (tx) => {
    const { rows } = await tx.query<{ id: string; aggregate_id: string; event_type: string; payload: unknown }>(
      `SELECT id, aggregate_id, event_type, payload FROM outbox
        WHERE published_at IS NULL
        ORDER BY id
        LIMIT 100
        FOR UPDATE SKIP LOCKED`, // concurrent relays grab disjoint batches
    );
    if (rows.length === 0) return 0;
    await producer.send({
      topic: 'orders',
      messages: rows.map((r) => ({
        key: r.aggregate_id, // per-order ordering
        value: JSON.stringify({ id: `outbox-${r.id}`, type: r.event_type, payload: r.payload }),
      })),
    });
    // If the commit below fails after send, rows are re-sent later → at-least-once; consumers dedupe
    await tx.query('UPDATE outbox SET published_at = now() WHERE id = ANY($1::bigint[])', [rows.map((r) => r.id)]);
    return rows.length;
  });
}

export async function runRelay(signal: AbortSignal): Promise<void> {
  await producer.connect();
  while (!signal.aborted) {
    const sent = await relayOnce();
    if (sent === 0) await new Promise((r) => setTimeout(r, 200)); // idle backoff
  }
  await producer.disconnect();
}
```

## 7. Interview checklist
- At-most-once vs at-least-once vs exactly-once: which do you pick, and how do you make it *effectively* once?
- How does Kafka guarantee ordering, and what's the trade-off with the number of partitions?
- What is the dual-write problem? Explain the outbox pattern and CDC.
- How do you handle a poison message? What goes into a DLQ alert?
- Consumer lag is growing: list five things to check.
- When would you choose SQS/BullMQ over Kafka, and vice versa?
- How does the client (web or mobile) learn that async work finished? (Polling, WebSocket/SSE, push notifications; idempotent UI updates.)
