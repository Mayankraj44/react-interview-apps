# Observability

> **One-liner:** emit **metrics, logs, and traces**, correlated by trace ID, from servers *and* clients, so you can answer "is it broken, for whom, where, and why?" fast. Alert on user-facing symptoms (SLO burn), not on every CPU spike.

```mermaid
flowchart LR
  subgraph Clients
    WEB[React web<br/>web-vitals, JS errors, RUM] 
    RN[React Native<br/>crashes, app start, ANRs, network errors]
  end
  subgraph Services
    API[Node API<br/>OTel SDK, pino, prom-client]
    WK[Workers / consumers]
  end
  WEB -->|beacon /rum| COL
  RN -->|Sentry / OTLP| COL
  API -->|OTLP traces| COL[OpenTelemetry Collector<br/>sampling, enrichment, PII scrubbing]
  WK -->|OTLP| COL
  API -->|/metrics scrape| PROM[(Prometheus / Mimir)]
  COL --> TEMPO[(Traces: Tempo / Jaeger)]
  COL --> LOKI[(Logs: Loki / ELK)]
  PROM --> GRAF[Grafana dashboards]
  TEMPO --> GRAF
  LOKI --> GRAF
  PROM --> AM[Alertmanager: SLO burn-rate alerts] --> PAGER[On-call / Slack]
```

## 1. What it is & core usage

| Signal | Answers | Shape | Cost driver |
|---|---|---|---|
| **Metrics** | "Is something wrong? How bad? Trending?" | Numeric time series with labels (counters, gauges, histograms) | **Label cardinality** |
| **Logs** | "What exactly happened in this request?" | Structured JSON events | Volume |
| **Traces** | "Where did the time go across services?" | Tree of spans per request, with context propagated via `traceparent` | Sampling rate |
| **Profiles** | "Which code burns CPU or memory?" | Continuous flame graphs | Usually low |
| **RUM / client telemetry** | "What do real users experience?" | Web Vitals (LCP, INP, CLS), crashes, app start time, API errors as seen by clients | Event volume |

**Frameworks:**
- **RED** for services: Rate, Errors, Duration.
- **USE** for resources: Utilisation, Saturation, Errors.
- **Four golden signals:** latency, traffic, errors, saturation.
- **SLI → SLO → error budget:** SLI = "% of `GET /orders` requests that are non-5xx and under 300 ms". SLO = 99.9% over 30 days. The error budget is 0.1% (≈ 43 minutes/month). When the budget is burning, freeze risky deploys.

**OpenTelemetry (OTel)** is the vendor-neutral standard: SDKs plus auto-instrumentation (HTTP, Express, pg, Redis, Kafka), the OTLP protocol, and a Collector to batch, sample, scrub, and route data to any backend.

## 2. Why it is used
- **MTTD/MTTR:** the difference between "users tweeted about it 40 minutes ago" and "paged in 2 minutes, root cause in 10".
- **Distributed systems hide causality:** a slow checkout might be the DB, a retry storm in the payment client, or a cold cache. Traces show which.
- **Client reality ≠ server reality:** the server sees p99 120 ms, but users on 3G see 4 s because of bundle size, DNS, and retries. Only client telemetry reveals that.
- **Data-driven trade-offs:** SLOs turn "is it reliable enough?" into a number that guides feature vs reliability work.

## 3. When to use — and when NOT to use

| Practice | Use when | Avoid / be careful when |
|---|---|---|
| High-cardinality metric labels | Bounded sets: route template, status class, region | `userId`, `orderId`, raw URLs, error messages: put those in logs or traces |
| Full trace sampling (100%) | Low-traffic services, debugging sessions | High-RPS services: use head sampling (1–10%) + **tail sampling** (keep all errors and slow traces) |
| Debug-level logs in prod | Short, targeted, behind a dynamic flag | Always on: cost explosion, PII risk |
| Paging alerts | User-facing SLO burn, data loss risk | CPU > 80%, a single pod restart, anything not actionable at 3 a.m. (route those to tickets/dashboards) |
| Client telemetry | Always, at sampled rates | Never send PII or tokens; respect consent and data-protection laws |

## 4. Disadvantages, failure modes & trade-offs

| Failure mode | Symptom | Mitigation |
|---|---|---|
| **Cardinality explosion** | Prometheus OOMs; a huge bill | Strip IDs from labels; use route templates (`/orders/:id`); enforce label limits in the collector |
| Alert fatigue | On-call ignores pages | Alert on symptoms/SLOs with multi-window burn rates; every page needs a runbook |
| Missing correlation | Logs and traces can't be joined | Inject `trace_id`/`span_id` into every log line; propagate `traceparent` through HTTP, Kafka headers, and job payloads |
| Broken context across async hops | Traces end at the queue | Instrument producers/consumers; carry context in message headers |
| Sampling drops the interesting trace | The one failing request isn't sampled | Tail sampling in the collector: keep errors, slow traces, and specific tenants |
| PII in telemetry | Phone numbers in logs → compliance incident | Structured logging with redaction (`pino` `redact`), collector scrubbing, never log request bodies by default |
| Telemetry takes down the app | Synchronous log shipping blocks the event loop | Async/batched exporters; drop telemetry under pressure, never block requests |
| Averages hide pain | Mean 80 ms, p99 3 s | Histograms; alert on percentiles and error ratios |
| Client blind spots | Web/RN crashes or slow screens invisible to the backend | RUM + crash reporting (Sentry / Crashlytics), release health per app version |

## 5. Real-world example — "checkout is slow on Android" during a sale

1. **Alert:** a fast burn-rate page fires: the error budget for `POST /checkout` (SLO 99.9%, < 800 ms) is burning at 14×.
2. **Dashboard (RED):** p99 latency jumped from 400 ms → 2.5 s; errors are flat. Saturation shows the `pg` pool wait time climbing.
3. **Traces (tail-sampled slow ones):** 1.8 s spent in `SELECT … FROM inventory … FOR UPDATE`, i.e. hot-row lock contention on a flash-sale SKU.
4. **Logs** joined by `trace_id` show the SKU and lock-wait warnings.
5. **Client view:** RN release-health shows Android checkout abandonment at 3×, and a spike in `NetworkError` on retries. The client's retry policy (3 retries, no jitter) is amplifying the load.
6. **Fix:** a Redis token gate for the hot SKU (see the flash-sale design); the client hotfix adds jittered backoff and an idempotency key. **Follow-up:** add a "hot SKU lock wait" SLI and a game day.

## 6. Minimal reference implementation

### 6.1 OpenTelemetry tracing for Node (load before anything else)
```ts
// tracing.ts — run with: node --import ./tracing.js server.js
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';

const sdk = new NodeSDK({
  serviceName: 'orders-api',
  traceExporter: new OTLPTraceExporter({ url: process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ?? 'http://localhost:4318/v1/traces' }),
  instrumentations: [
    getNodeAutoInstrumentations({
      '@opentelemetry/instrumentation-fs': { enabled: false }, // noisy, rarely useful
    }),
  ],
});
sdk.start();

process.on('SIGTERM', () => {
  sdk.shutdown().finally(() => process.exit(0)); // flush buffered spans on shutdown
});
```

### 6.2 Structured logs correlated with traces (pino)
```ts
// logger.ts
import pino from 'pino';
import { trace } from '@opentelemetry/api';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  base: { service: 'orders-api', env: process.env.NODE_ENV },
  redact: { paths: ['req.headers.authorization', '*.password', '*.phone', '*.token'], censor: '[REDACTED]' },
  mixin() {
    const ctx = trace.getActiveSpan()?.spanContext();
    return ctx ? { trace_id: ctx.traceId, span_id: ctx.spanId } : {}; // join logs ↔ traces in Grafana
  },
});

// usage: logger.info({ orderId, durationMs }, 'order placed');   — IDs go in the log body, not metric labels
```

### 6.3 RED metrics with bounded labels (prom-client + Express)
```ts
// metrics.ts
import type { Express, RequestHandler } from 'express';
import client from 'prom-client';

client.collectDefaultMetrics(); // event loop lag, heap, GC, CPU

const httpDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration',
  labelNames: ['method', 'route', 'status'] as const,
  buckets: [0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 2, 5], // put bucket edges at your SLO thresholds
});

export const metricsMiddleware: RequestHandler = (req, res, next) => {
  const end = httpDuration.startTimer();
  res.on('finish', () => {
    end({
      method: req.method,
      route: req.route?.path ? `${req.baseUrl}${req.route.path}` : 'unmatched', // template, never the raw URL
      status: String(res.statusCode),
    });
  });
  next();
};

export function mountMetrics(app: Express): void {
  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', client.register.contentType);
    res.send(await client.register.metrics());
  });
}
```

### 6.4 SLO burn-rate alerts (Prometheus rules)
```yaml
# 99.9% availability SLO → error budget = 0.001. Multi-window, multi-burn-rate (Google SRE workbook).
groups:
  - name: orders-api-slo
    rules:
      - record: slo:http_error_ratio:rate5m
        expr: |
          sum(rate(http_request_duration_seconds_count{job="orders-api",status=~"5.."}[5m]))
          / sum(rate(http_request_duration_seconds_count{job="orders-api"}[5m]))
      - record: slo:http_error_ratio:rate1h
        expr: |
          sum(rate(http_request_duration_seconds_count{job="orders-api",status=~"5.."}[1h]))
          / sum(rate(http_request_duration_seconds_count{job="orders-api"}[1h]))
      - record: slo:http_error_ratio:rate6h
        expr: |
          sum(rate(http_request_duration_seconds_count{job="orders-api",status=~"5.."}[6h]))
          / sum(rate(http_request_duration_seconds_count{job="orders-api"}[6h]))
      - alert: OrdersApiErrorBudgetFastBurn   # 2% of the monthly budget in 1h → page
        expr: slo:http_error_ratio:rate1h > (14.4 * 0.001) and slo:http_error_ratio:rate5m > (14.4 * 0.001)
        for: 2m
        labels: { severity: page }
        annotations:
          summary: "orders-api burning error budget 14x"
          runbook: "https://runbooks.internal/orders-api/error-budget"
      - alert: OrdersApiErrorBudgetSlowBurn   # 5% in 6h → ticket
        expr: slo:http_error_ratio:rate6h > (6 * 0.001)
        for: 15m
        labels: { severity: ticket }
```

### 6.5 Real-user monitoring in React (Web Vitals + errors)
```ts
// rum.ts — call initRum() once at app start
import { onCLS, onINP, onLCP, onTTFB, type Metric } from 'web-vitals';

const RELEASE = import.meta.env.VITE_RELEASE ?? 'dev'; // Vite env; tag every event with the release
const SAMPLE_RATE = 0.1;
const sampled = Math.random() < SAMPLE_RATE; // decide once per page load

function send(payload: Record<string, unknown>): void {
  if (!sampled) return;
  const body = JSON.stringify({ ...payload, page: location.pathname, release: RELEASE, ts: Date.now() });
  // sendBeacon survives page unload; fall back to keepalive fetch
  if (!navigator.sendBeacon('/rum', body)) {
    void fetch('/rum', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } });
  }
}

const report = (m: Metric) => send({ type: 'web-vital', name: m.name, value: m.value, rating: m.rating, id: m.id });

export function initRum(): void {
  onLCP(report);
  onINP(report);
  onCLS(report);
  onTTFB(report);
  window.addEventListener('error', (e) => send({ type: 'js-error', message: e.message, source: e.filename, line: e.lineno }));
  window.addEventListener('unhandledrejection', (e) => send({ type: 'unhandled-rejection', message: String(e.reason) }));
}
```
React Native equivalent: Sentry or Crashlytics for crashes and ANRs; measure cold start (native init → first render), screen TTI, and API error rate per app version. Gate rollouts (staged releases / CodePush) on crash-free sessions.

## 7. Interview checklist
- Metrics vs logs vs traces: which do you look at first during an incident, and why?
- Define SLI, SLO, and error budget for a checkout API. How do burn-rate alerts work?
- Why are `userId` labels dangerous in Prometheus? Where should that data go?
- How does trace context propagate through HTTP, Kafka, and background jobs?
- Head vs tail sampling: what does each cost and keep?
- What client-side signals matter for web vs React Native, and how do you tie them to backend traces? (Send a `traceparent` header from the client.)
- How do you keep PII out of telemetry?
