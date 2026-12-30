# Networking

> **One-liner:** how bytes get from a client (browser / React Native app) to your service and back: DNS, TCP/QUIC, TLS, HTTP, load balancers, and the application protocols built on top (REST, GraphQL, gRPC, WebSocket, SSE).

```mermaid
sequenceDiagram
  participant App as RN app
  participant DNS as DNS resolver
  participant CDN as CDN / edge
  participant LB as L7 load balancer
  participant API as API service
  App->>DNS: resolve api.shop.com
  DNS-->>App: A record, nearest edge IP via GeoDNS or anycast
  App->>CDN: TCP handshake, 1 RTT
  App->>CDN: TLS 1.3 handshake, 1 RTT, 0-RTT on resume
  App->>CDN: HTTP/2 GET /v1/feed?cursor=abc
  alt cacheable and fresh at edge
    CDN-->>App: 200 from edge cache
  else
    CDN->>LB: forward over a warm keep-alive connection
    LB->>API: route by path, health and least connections
    API-->>LB: 200 JSON
    LB-->>CDN: response
    CDN-->>App: 200, gzip or brotli
  end
```

```mermaid
flowchart LR
  subgraph Client
    RN[React Native app]
  end
  RN -- REST over HTTP/2 --> LB[L7 LB / API gateway<br/>TLS termination, auth, rate limit]
  RN -- WebSocket, heartbeat 25s --> WSLB[L4/L7 LB, upgrade-aware]
  LB --> API1[API pod]
  LB --> API2[API pod]
  WSLB --> GW1[Realtime gateway]
  WSLB --> GW2[Realtime gateway]
  GW1 <--> PUBSUB[(Redis pub/sub)]
  GW2 <--> PUBSUB
  API1 -- gRPC --> SVC[Internal services]
  PUSH[APNs / FCM] -. wakes app when socket is closed .-> RN
```

## 1. What it is & core usage

| Layer | What to know for interviews |
|---|---|
| **DNS** | Name → IP. TTLs are cached by OSes and resolvers (failover isn't instant). GeoDNS/anycast route to the nearest region. |
| **TCP** | Reliable, ordered byte stream. 3-way handshake = 1 RTT. Head-of-line (HOL) blocking: one lost packet stalls everything behind it. |
| **UDP / QUIC** | QUIC (HTTP/3) runs over UDP: TLS built in, streams are independent (no TCP HOL blocking), **connection migration** across Wi-Fi ↔ cellular. Great for mobile. |
| **TLS 1.3** | 1-RTT handshake, 0-RTT on resumption (replay-unsafe; use only for idempotent requests). Certificate pinning on mobile is optional and costly to rotate. |
| **HTTP/1.1** | One request at a time per connection → browsers open about 6 connections. Keep-alive reuses connections. |
| **HTTP/2** | Multiplexes many streams over one TCP connection, with header compression (HPACK). Still subject to TCP HOL blocking under packet loss. |
| **HTTP/3** | HTTP over QUIC. Best on lossy, high-latency mobile networks. |
| **Load balancers** | **L4** (TCP/UDP, fast, protocol-agnostic) vs **L7** (HTTP-aware: path routing, TLS termination, retries, auth). Algorithms: round robin, least connections, consistent hashing (stickiness). |
| **CDN** | Edge PoPs cache static and cacheable responses, terminate TLS near the user, absorb DDoS. |

**Application protocols:**

| Protocol | Model | Best for | Not for |
|---|---|---|---|
| **REST / JSON** | Request–response, resource-oriented, HTTP caching works | Public & mobile APIs, CRUD | Very chatty UIs needing many round trips |
| **GraphQL** | Client picks fields in one round trip | Mobile screens aggregating many resources; reducing over-fetching | Simple CRUD; heavy HTTP/CDN caching (POST by default); unbounded query cost |
| **gRPC** | HTTP/2 + Protobuf, typed contracts, streaming | Service-to-service, low latency | Browsers (needs gRPC-Web); human-readable debugging |
| **WebSocket** | Full duplex, persistent | Chat, collaborative editing, live trading/tracking | Infrequent updates (idle sockets drain mobile battery); simple notifications |
| **SSE** | Server → client stream over HTTP | Live feeds, progress, AI token streaming | Client → server messaging; legacy proxies that buffer |
| **Long polling** | Hold the request until data or timeout | Fallback where WebSockets are blocked | High-frequency updates (header overhead, reconnect churn) |
| **Push (APNs/FCM)** | OS-level delivery | Waking a backgrounded or killed mobile app | Guaranteed, ordered, or high-frequency delivery (best-effort, throttled) |

## 2. Why it is used
- **Latency is dominated by round trips**, not bandwidth. A cold HTTPS request costs DNS + TCP + TLS + request ≈ 3–4 RTTs. On 4G (RTT ≈ 50–100 ms) that's 200–400 ms before the first byte. Connection reuse, HTTP/2/3, CDNs, and fewer requests remove RTTs.
- **The right protocol** sets the cost and UX of a feature: polling a chat every 2 s wastes battery and server capacity compared with one socket; a WebSocket for a settings screen wastes connections.
- **Load balancers and CDNs** provide horizontal scaling, zero-downtime deploys (connection draining), TLS offload, and DDoS absorption.

## 3. When to use — and when NOT to use

| Decision | Use when | Don't use when |
|---|---|---|
| WebSocket | Bidirectional, sub-second updates while the app is in the foreground | The app is backgrounded (the OS kills sockets; use push), or updates are rare |
| SSE | One-way server stream, simple infrastructure, HTTP semantics | You need client → server messages on the same channel |
| Push notifications | Re-engage or wake a background app; "you have a new message" | As a data-sync transport. Payloads are tiny, delivery is best-effort; fetch via API afterwards |
| GraphQL | Many clients with different data needs; mobile over-fetching hurts | Small team or simple API; you need CDN caching of GETs |
| gRPC | Internal, polyglot microservices; streaming; strict contracts | Direct calls from mobile/web without a gateway |
| L7 LB | You need path routing, auth, retries, header-based canaries | Raw TCP or very high packets-per-second (use L4) |
| Sticky sessions | Socket.IO long-polling fallback; in-memory session (legacy) | Stateless REST: stickiness creates hot nodes and hurts failover |

## 4. Disadvantages, failure modes & trade-offs

| Failure mode | Symptom | Mitigation |
|---|---|---|
| **Retry storm** | A brief outage turns into a sustained one when every client retries at once | Exponential backoff + **jitter**, retry budgets, honour `Retry-After`, circuit breakers |
| **Non-idempotent retry** | Duplicate orders or payments after a timeout | Retry only idempotent methods, or send an `Idempotency-Key` |
| **Missing timeouts** | Hung requests exhaust connection pools; the UI spins forever | Connect + read timeouts at every hop; client-side `AbortController`; deadlines propagated via gRPC |
| **Mobile network transitions** | Wi-Fi → cellular switch kills TCP connections; requests stall | Short timeouts + retry; QUIC/HTTP/3 connection migration; reconnect on NetInfo change |
| **NAT / proxy idle timeouts** | Idle WebSockets silently die (half-open); the client thinks it's connected | App-level heartbeat (ping/pong every 20–30 s); detect a missed pong → reconnect |
| **Backgrounded app** | iOS/Android suspend the app → the socket is dead on resume; missed messages | Close the socket on background; on foreground reconnect **and resync from the last seen cursor**; push for wake-ups |
| **Reconnect thundering herd** | A deploy drops 1M sockets → all reconnect within 1 s | Jittered reconnect backoff; connection draining; rolling deploys; per-gateway admission limits |
| **TCP HOL blocking** | HTTP/2 on lossy cellular stalls every stream | HTTP/3 (QUIC) |
| **DNS caching** | Failover takes minutes because clients cache old IPs | Low TTLs on failover records; anycast; LB-level failover instead of DNS |
| **LB without draining** | 502s during deploys | Readiness probes, connection draining (`deregistration_delay`), graceful shutdown |
| **Large payloads on mobile** | Slow screens, high data cost | Pagination, field selection, compression (brotli/gzip), image resizing at the CDN |

## 5. Real-world example — real-time chat in a React Native app

**Requirements:** messages delivered in under 1 s while the app is open, reliable history, notifications when the app is closed, works on flaky networks.

1. **History & sends via REST over HTTP/2:** `GET /v1/conversations/:id/messages?before=<cursor>` (cursor pagination, cacheable per user) and `POST /v1/messages` with a client-generated `clientMessageId` as the idempotency key, so retries after a timeout don't duplicate messages.
2. **Live delivery via WebSocket** to a realtime gateway fleet behind an upgrade-aware LB. Gateways fan out through Redis pub/sub (or Kafka at scale). Heartbeat every 25 s; the server drops sockets that miss 2 heartbeats.
3. **Client lifecycle:**
   - Connect when the app is `active` and the network is reachable (NetInfo).
   - On `background`: close the socket (saves battery; iOS would suspend it anyway).
   - On `active`: reconnect with jittered backoff, then **resync** with `GET /messages?after=<lastMessageId>` to fill the gap.
   - Messages are de-duplicated by `messageId`, because socket and resync can deliver the same message.
4. **Push (FCM/APNs)** for closed apps; tapping the notification deep-links to the conversation, which triggers a resync.
5. **Media** uploads go directly to object storage via pre-signed URLs and are served from the CDN, never through the socket.

**Trade-offs accepted:** socket delivery is at-most-once (fast path) and REST resync is the at-least-once safety net. That costs one extra request per foreground transition, but avoids building guaranteed delivery into the socket layer.

## 6. Minimal reference implementation

### 6.1 Resilient `fetch` wrapper (web + React Native)
Timeouts, caller cancellation, safe retries with jittered backoff, and `Retry-After`.
```ts
// http.ts
export class HttpError extends Error {
  readonly status: number;
  readonly body: string;
  constructor(status: number, body: string) {
    super(`HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

type RequestOptions = RequestInit & { timeoutMs?: number; retries?: number };

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const IDEMPOTENT_METHODS = new Set(['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE']);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const backoff = (attempt: number) => Math.min(8_000, 300 * 2 ** attempt) * (0.5 + Math.random() / 2);

export async function request<T>(url: string, opts: RequestOptions = {}): Promise<T> {
  const { timeoutMs = 10_000, retries = 2, signal, ...init } = opts;
  const method = (init.method ?? 'GET').toUpperCase();
  const canRetry = IDEMPOTENT_METHODS.has(method) || new Headers(init.headers).has('Idempotency-Key');

  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const onCallerAbort = () => controller.abort();
    if (signal?.aborted) controller.abort();
    signal?.addEventListener('abort', onCallerAbort, { once: true });
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let retryDelay: number;
    try {
      const res = await fetch(url, { ...init, method, signal: controller.signal });
      if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;

      const body = await res.text();
      if (!canRetry || !RETRYABLE_STATUS.has(res.status) || attempt >= retries) {
        throw new HttpError(res.status, body);
      }
      const retryAfterSec = Number(res.headers.get('Retry-After'));
      retryDelay = retryAfterSec > 0 ? retryAfterSec * 1000 : backoff(attempt);
    } catch (err) {
      if (signal?.aborted) throw err;                 // caller cancelled → never retry
      if (err instanceof HttpError) throw err;         // already decided above
      if (!canRetry || attempt >= retries) throw err;  // network error or timeout
      retryDelay = backoff(attempt);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onCallerAbort);
    }
    await sleep(retryDelay);
  }
}

// usage
// const feed = await request<FeedPage>(`${API}/v1/feed?cursor=${c}`, { signal: controller.signal });
// await request(`${API}/v1/orders`, { method: 'POST', body: JSON.stringify(o),
//   headers: { 'Content-Type': 'application/json', 'Idempotency-Key': o.clientOrderId } });
```

### 6.2 React Native WebSocket client: heartbeat, jittered reconnect, AppState + NetInfo
```ts
// RealtimeClient.ts
import { AppState, type AppStateStatus, type NativeEventSubscription } from 'react-native';
import NetInfo, { type NetInfoSubscription } from '@react-native-community/netinfo';

type Message = { type: string; [k: string]: unknown };
type Listener = (msg: Message) => void;

const HEARTBEAT_MS = 25_000;
const PONG_TIMEOUT_MS = 60_000;
const MAX_BACKOFF_MS = 30_000;

export class RealtimeClient {
  private ws: WebSocket | null = null;
  private connecting = false;
  private wantConnected = false;
  private attempt = 0;
  private lastPong = 0;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly listeners = new Set<Listener>();
  private readonly appStateSub: NativeEventSubscription;
  private readonly netInfoUnsub: NetInfoSubscription;

  constructor(
    private readonly url: string,
    private readonly getToken: () => Promise<string>,
    private readonly onResync: () => void, // e.g. refetch messages after lastMessageId
  ) {
    this.appStateSub = AppState.addEventListener('change', this.handleAppState);
    this.netInfoUnsub = NetInfo.addEventListener((s) => {
      if (s.isConnected && this.wantConnected && !this.ws) this.connectNow();
    });
  }

  start(): void {
    this.wantConnected = true;
    this.connectNow();
  }

  stop(): void {
    this.wantConnected = false;
    this.clearReconnect();
    this.teardown();
  }

  destroy(): void {
    this.stop();
    this.appStateSub.remove();
    this.netInfoUnsub();
    this.listeners.clear();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  send(msg: Message): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false; // caller falls back to REST / offline queue
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  private handleAppState = (state: AppStateStatus): void => {
    if (state === 'active' && this.wantConnected) this.connectNow();
    else if (state === 'background') this.teardown(); // OS would suspend it anyway; push covers this period
  };

  private async connectNow(): Promise<void> {
    if (this.ws || this.connecting || !this.wantConnected) return;
    this.connecting = true;
    this.clearReconnect();
    try {
      const token = await this.getToken();
      const ws = new WebSocket(this.url);
      this.ws = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'auth', token })); // keep tokens out of URLs (they end up in logs)
        this.attempt = 0;
        this.lastPong = Date.now();
        this.startHeartbeat();
        this.onResync(); // fill any gap since the last connection
      };
      ws.onmessage = (event) => {
        const msg = JSON.parse(String(event.data)) as Message;
        if (msg.type === 'pong') {
          this.lastPong = Date.now();
          return;
        }
        this.listeners.forEach((l) => l(msg));
      };
      ws.onerror = () => ws.close();
      ws.onclose = () => {
        if (this.ws !== ws) return; // a stale socket we already replaced
        this.teardown();
        this.scheduleReconnect();
      };
    } catch {
      this.scheduleReconnect(); // token fetch failed, etc.
    } finally {
      this.connecting = false;
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (Date.now() - this.lastPong > PONG_TIMEOUT_MS) {
        // half-open connection: onclose may never fire, so force it
        this.teardown();
        this.scheduleReconnect();
        return;
      }
      this.send({ type: 'ping' });
    }, HEARTBEAT_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }

  private scheduleReconnect(): void {
    if (!this.wantConnected || this.reconnectTimer || AppState.currentState !== 'active') return;
    const base = Math.min(MAX_BACKOFF_MS, 1_000 * 2 ** this.attempt);
    const delay = base * (0.5 + Math.random() / 2); // jitter avoids a reconnect herd after deploys
    this.attempt++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectNow();
    }, delay);
  }

  private clearReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private teardown(): void {
    this.stopHeartbeat();
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      ws.close();
    }
  }
}
```

### 6.3 Nginx L7 load balancer: REST + WebSocket upgrade (nginx ≥ 1.25.1)
```nginx
upstream api {
  least_conn;
  server api-1:3000 max_fails=3 fail_timeout=10s;
  server api-2:3000 max_fails=3 fail_timeout=10s;
  keepalive 64;                         # reuse upstream connections
}

upstream realtime {
  hash $remote_addr consistent;          # stickiness only needed for long-polling fallbacks
  server ws-1:4000;
  server ws-2:4000;
}

server {
  listen 443 ssl;
  http2 on;
  server_name api.shop.example;
  ssl_certificate     /etc/nginx/tls/fullchain.pem;
  ssl_certificate_key /etc/nginx/tls/privkey.pem;
  ssl_protocols TLSv1.2 TLSv1.3;

  gzip on;
  gzip_types application/json;

  location /v1/ {
    proxy_pass http://api;
    proxy_http_version 1.1;
    proxy_set_header Connection "";      # enables upstream keep-alive
    proxy_set_header X-Request-Id $request_id;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_connect_timeout 2s;
    proxy_read_timeout 15s;
    proxy_next_upstream error timeout http_502 http_503;  # Nginx retries GET/HEAD only by default
  }

  location /ws {
    proxy_pass http://realtime;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 75s;              # must exceed the client heartbeat interval (25 s)
  }
}
```

## 7. Interview checklist
- What happens when you type a URL and press Enter? (DNS → TCP → TLS → HTTP → LB → app → response → render.) Count the RTTs.
- HTTP/1.1 vs HTTP/2 vs HTTP/3: what does each fix, and what problem remains?
- WebSocket vs SSE vs long polling vs push: choose for chat, a live score, and an order-status screen in an RN app.
- How do you detect a dead WebSocket? Why doesn't `onclose` always fire?
- Which requests can be retried safely, and how do you make a POST retryable?
- L4 vs L7 load balancing; when is stickiness required?
- How do you keep a deploy from dropping connections? (Readiness, draining, graceful shutdown, jittered reconnects.)
- Mobile specifics: app backgrounding, network switches, data cost, battery, certificate pinning trade-offs.
