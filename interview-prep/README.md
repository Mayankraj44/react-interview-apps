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
│   ├── arrays/                                ✅ Batch 9–10 (original problems)
│   │   ├── 01-medium-cash-drawer-clean-period.md
│   │   ├── 02-medium-circular-conveyor-best-run.md
│   │   ├── 03-hard-trim-corrupted-sensor-log.md
│   │   ├── 04-medium-coupon-checkout-run.md
│   │   └── 05-hard-stable-cargo-rafts.md
│   ├── strings/                               ✅ Batch 9–10 (original problems)
│   │   ├── 01-medium-pallet-packing-divisible-counts.md
│   │   ├── 02-hard-mirror-codes-near-palindrome.md
│   │   ├── 03-medium-rotary-stamp-sorted-run.md
│   │   ├── 04-medium-tape-echo-k-mismatches.md
│   │   └── 05-hard-cipher-fragment-search.md
│   ├── binary-search/                         ✅ Batch 12 (original problems)
│   │   ├── 01-medium-ferris-wheel-safety-arc.md
│   │   ├── 02-medium-ferry-battery-fade.md
│   │   ├── 03-medium-kth-cheapest-bulk-quote.md
│   │   ├── 04-hard-highlight-reel-best-ratio.md
│   │   └── 05-hard-night-market-lantern-warmup.md
│   ├── sliding-window/                        ✅ Batch 11 (original problems)
│   │   ├── 01-medium-sticker-siblings-two-runs.md
│   │   ├── 02-medium-gallery-corridor-pairs.md
│   │   ├── 03-medium-burst-redundancy-exact.md
│   │   ├── 04-hard-rowing-crew-selection.md
│   │   └── 05-hard-choir-clip-one-cut.md
│   ├── graphs/                                ✅ Batch 11 (original problems)
│   │   ├── 01-medium-sprinkler-courier.md
│   │   ├── 02-medium-release-train-critical-tasks.md
│   │   ├── 03-medium-two-shift-roster.md
│   │   ├── 04-hard-canal-drawbridges.md
│   │   └── 05-hard-cable-cut-client-server.md
│   ├── dynamic-programming/                   ✅ Batch 11 (original problems)
│   │   ├── 01-medium-drone-relay-battery.md
│   │   ├── 02-medium-twin-belt-truck-loading.md
│   │   ├── 03-medium-jam-proof-coin-slot.md
│   │   ├── 04-hard-night-vault-audit.md
│   │   └── 05-hard-pipeline-pump-placement.md
│   └── trees-and-tries/                       ✅ Batch 11 (original problems)
│       ├── 01-medium-scanner-autofill-keystrokes.md
│       ├── 02-medium-ridge-trail-single-summit.md
│       ├── 03-medium-channel-isolation-live.md
│       ├── 04-hard-pump-station-bottleneck-pressure.md
│       └── 05-hard-relay-window-ancestor-xor.md
├── system-design/
│   ├── networking/README.md                   ✅ Batch 1
│   ├── caching/README.md                      ✅ Batch 1
│   ├── databases-and-indexing/README.md       ✅ Batch 4
│   ├── queues-and-streams/README.md           ✅ Batch 4
│   ├── auth-and-security/README.md            ✅ Batch 4
│   ├── mobile-sync-and-offline/README.md      ✅ Batch 5
│   └── observability/README.md                ✅ Batch 5
└── sde2-sde3-question-bank/
    ├── dsa/
    │   ├── 01-lru-cache-with-ttl.md                       ✅ Batch 1
    │   ├── 02-interval-scheduling-meeting-rooms.md        ✅ Batch 6
    │   ├── 03-shortest-paths-cheapest-route-k-stops.md    ✅ Batch 6
    │   ├── 04-rate-limiter-primitives.md                  ✅ Batch 6
    │   └── 05-async-mutex-semaphore-single-flight.md      ✅ Batch 6
    ├── system-design/
    │   ├── 01-idempotent-checkout-payments.md             ✅ Batch 1
    │   ├── 02-real-time-chat-and-feed.md                  ✅ Batch 7
    │   └── 03-offline-first-mobile-sync.md                ✅ Batch 7
    └── machine-coding/                                    (each: README.md = spec + ACs + rubric; src/ = reference, React + Vite)
        ├── 01-debounced-search-cursor-pagination/         ✅ Batch 1
        │   └── src/ api.ts · useDebouncedValue.ts · useCursorSearch.ts · useInfiniteScroll.ts · SearchPage.tsx · SearchPage.css
        ├── 02-optimistic-updates-rollback-conflict-queue/ ✅ Batch 8
        │   └── src/ api.ts · taskStore.ts · useTasks.ts · TaskList.tsx · TaskList.css
        ├── 03-virtualized-list-image-cache-offline-queue/ ✅ Batch 8
        │   └── src/ api.ts · useVirtualList.ts · imageCache.ts · useImage.ts · offlineQueue.ts · ProductFeed.tsx · ProductFeed.css
        └── 04-router-token-refresh-mutex/                 ✅ Batch 8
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

## Batch roadmap

| Batch | Content | Status |
|---|---|---|
| 1 | Root README, templates, `dsa/binary-search`, `system-design/{caching,networking}`, one item per question-bank subfolder | ✅ |
| 2 | `dsa/sliding-window`, `dsa/graphs` (5 questions each); machine coding moved to React (web) | ✅ |
| 3 | `dsa/dynamic-programming`, `dsa/trees-and-tries` (5 questions each) | ✅ |
| 4 | `system-design/{databases-and-indexing,queues-and-streams,auth-and-security}` | ✅ |
| 5 | `system-design/{mobile-sync-and-offline,observability}` | ✅ |
| 6 | Question bank DSA: interval scheduling, shortest paths, rate limiter, async mutex/semaphore | ✅ |
| 7 | Question bank system design: real-time chat/feed, offline-first mobile sync | ✅ |
| 8 | Machine coding (React): optimistic updates + rollback + conflict queue; virtualized list + image cache + offline action queue; client-side router with protected routes + token-refresh mutex | ✅ |
| 9 | `dsa/arrays` (3) + `dsa/strings` (2): 5 original problems (not from LeetCode) | ✅ |
| 10 | `dsa/arrays` +2, `dsa/strings` +3: 5 more original problems (each topic now 5) | ✅ |
| 11 | Replaced `dsa/{sliding-window,graphs,dynamic-programming,trees-and-tries}` with 20 original problems | ✅ |
| 12 | Replaced `dsa/binary-search` with 5 original problems (every DSA topic is now original) | ✅ |

## Suggested study order (all batches done)

1. Week 1: `dsa/` (one topic per day) + `cheatsheets/dsa.md`.
2. Week 2: `system-design/` concepts, then question bank system design 01 → 03 (timed, 60 min each).
3. Week 3: question bank DSA 01 → 05 (these double as LLD/JS-fundamentals rounds), then machine coding 01 → 04 (build first, then compare with `src/`).
4. Day before: the three `cheatsheets/`.
