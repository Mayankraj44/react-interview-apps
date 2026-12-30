# SDE-2 / SDE-3 Interview Prep — Full-Stack + React Native

A structured prep repo covering **DSA**, **system design concepts**, and an **SDE-2/SDE-3 question bank** (DSA prompts with rubrics, end-to-end architecture prompts, and runnable machine-coding rounds in TypeScript / React).

## How to use this repo

1. **DSA:** for each question, read the problem and set a timer (Medium 20–25 min, Hard 30–40 min). Open hints one at a time, and only when stuck. Write the brute force first, then the optimal solution. Before calling it done, go through the edge-case checklist.
2. **System design concepts:** read a concept README, redraw its Mermaid diagram from memory, then explain *when NOT to use it* out loud. Interviewers probe that most.
3. **Question bank:** simulate a real round. Answer the prompt cold, then grade yourself against the rubric's SDE-2 and SDE-3 columns.
4. **Machine coding:** build each spec from scratch within the time box *before* reading the reference solution in `src/`.

All code is TypeScript. DSA solutions run directly on Node ≥ 22.18 (native type stripping): paste a snippet into `x.ts` and run `node x.ts`.

## Folder tree

```
interview-prep/
├── README.md                                  ← you are here
├── _templates/                                ← schemas every file follows
│   ├── dsa-question.md
│   ├── system-design-concept.md
│   └── question-bank-prompt.md
├── cheatsheets/                               ← one-page quick revision (pre-interview skim)
│   ├── dsa.md
│   ├── system-design.md
│   └── nodejs-backend.md
├── dsa/
│   ├── arrays/
│   │   ├── 01-medium-cash-drawer-clean-period.md
│   │   ├── 02-medium-circular-conveyor-best-run.md
│   │   ├── 03-hard-trim-corrupted-sensor-log.md
│   │   ├── 04-medium-coupon-checkout-run.md
│   │   └── 05-hard-stable-cargo-rafts.md
│   ├── strings/
│   │   ├── 01-medium-pallet-packing-divisible-counts.md
│   │   ├── 02-hard-mirror-codes-near-palindrome.md
│   │   ├── 03-medium-rotary-stamp-sorted-run.md
│   │   ├── 04-medium-tape-echo-k-mismatches.md
│   │   └── 05-hard-cipher-fragment-search.md
│   ├── binary-search/
│   │   ├── 01-medium-ferris-wheel-safety-arc.md
│   │   ├── 02-medium-ferry-battery-fade.md
│   │   ├── 03-medium-kth-cheapest-bulk-quote.md
│   │   ├── 04-hard-highlight-reel-best-ratio.md
│   │   └── 05-hard-night-market-lantern-warmup.md
│   ├── sliding-window/
│   │   ├── 01-medium-sticker-siblings-two-runs.md
│   │   ├── 02-medium-gallery-corridor-pairs.md
│   │   ├── 03-medium-burst-redundancy-exact.md
│   │   ├── 04-hard-rowing-crew-selection.md
│   │   └── 05-hard-choir-clip-one-cut.md
│   ├── graphs/
│   │   ├── 01-medium-sprinkler-courier.md
│   │   ├── 02-medium-release-train-critical-tasks.md
│   │   ├── 03-medium-two-shift-roster.md
│   │   ├── 04-hard-canal-drawbridges.md
│   │   └── 05-hard-cable-cut-client-server.md
│   ├── dynamic-programming/
│   │   ├── 01-medium-drone-relay-battery.md
│   │   ├── 02-medium-twin-belt-truck-loading.md
│   │   ├── 03-medium-jam-proof-coin-slot.md
│   │   ├── 04-hard-night-vault-audit.md
│   │   └── 05-hard-pipeline-pump-placement.md
│   └── trees-and-tries/
│       ├── 01-medium-scanner-autofill-keystrokes.md
│       ├── 02-medium-ridge-trail-single-summit.md
│       ├── 03-medium-channel-isolation-live.md
│       ├── 04-hard-pump-station-bottleneck-pressure.md
│       └── 05-hard-relay-window-ancestor-xor.md
├── system-design/
│   ├── networking/README.md
│   ├── caching/README.md
│   ├── databases-and-indexing/README.md
│   ├── queues-and-streams/README.md
│   ├── auth-and-security/README.md
│   ├── mobile-sync-and-offline/README.md
│   └── observability/README.md
└── sde2-sde3-question-bank/
    ├── dsa/
    │   ├── 01-lru-cache-with-ttl.md
    │   ├── 02-interval-scheduling-meeting-rooms.md
    │   ├── 03-shortest-paths-cheapest-route-k-stops.md
    │   ├── 04-rate-limiter-primitives.md
    │   └── 05-async-mutex-semaphore-single-flight.md
    ├── system-design/
    │   ├── 01-idempotent-checkout-payments.md
    │   ├── 02-real-time-chat-and-feed.md
    │   └── 03-offline-first-mobile-sync.md
    └── machine-coding/                                    (each: README.md = spec + ACs + rubric; src/ = reference, React + Vite)
        ├── 01-debounced-search-cursor-pagination/
        │   └── src/ api.ts · useDebouncedValue.ts · useCursorSearch.ts · useInfiniteScroll.ts · SearchPage.tsx · SearchPage.css
        ├── 02-optimistic-updates-rollback-conflict-queue/
        │   └── src/ api.ts · taskStore.ts · useTasks.ts · TaskList.tsx · TaskList.css
        ├── 03-virtualized-list-image-cache-offline-queue/
        │   └── src/ api.ts · useVirtualList.ts · imageCache.ts · useImage.ts · offlineQueue.ts · ProductFeed.tsx · ProductFeed.css
        └── 04-router-token-refresh-mutex/
            └── src/ mockServer.ts · authClient.ts · router.tsx · App.tsx · App.css
```

## File conventions

| Area | File naming | Required sections (see `_templates/`) |
|---|---|---|
| `dsa/<topic>/` | `NN-<medium\|hard>-<slug>.md`, 3 Medium + 2 Hard per topic | Problem · 3-level hints · Intuition · Brute force · Optimal · Edge cases |
| `system-design/<concept>/` | `README.md` | What & usage · Why · When / when NOT · Trade-offs & failure modes · Real-world (incl. RN) · Reference implementation · Mermaid diagram |
| `sde2-sde3-question-bank/dsa/` | `NN-<slug>.md` | Prompt · Clarifying Qs · Solution · Rubric (SDE-2 vs SDE-3) · Follow-ups |
| `sde2-sde3-question-bank/system-design/` | `NN-<slug>.md` | Requirements · Estimates · API contracts · DB schema · Architecture · Deep dives · SDE-2 vs SDE-3 bar |
| `sde2-sde3-question-bank/machine-coding/` | `NN-<slug>/README.md` + `src/` (React + TypeScript, web) | Spec · Acceptance criteria · Rubric · Reference solution |

## What the SDE-2 vs SDE-3 bar means here

| Dimension | SDE-2 | SDE-3 |
|---|---|---|
| Problem solving | Gets to the optimal solution with a few hints, codes it cleanly | Drives the discussion, compares approaches unprompted, proves correctness |
| Code | Correct, readable, handles main edge cases | Production-grade: cancellation, errors, testability, naming, API design |
| Design | Sound components and data model; knows standard building blocks | Quantifies trade-offs, failure modes, migrations, cost; sets direction for others |
| Mobile / full-stack | Builds the feature end to end | Reasons about the client–server contract: offline, retries, versioning, performance budgets |

## Suggested study order

1. Week 1: `dsa/` (one topic per day) + `cheatsheets/dsa.md`.
2. Week 2: `system-design/` concepts, then question bank system design 01 → 03 (timed, 60 min each).
3. Week 3: question bank DSA 01 → 05 (these double as LLD/JS-fundamentals rounds), then machine coding 01 → 04 (build first, then compare with `src/`).
4. Day before: the three `cheatsheets/`.
