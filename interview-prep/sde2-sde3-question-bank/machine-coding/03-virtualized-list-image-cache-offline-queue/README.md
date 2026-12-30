# 03 · Virtualized List + Image Cache + Offline Action Queue (React)

> **Round:** Machine coding · **Time box:** 90 min (SDE-2: virtualization + offline queue in 60 min; SDE-3: all three + scheduling, persistence edge cases, discussion) · **Stack:** TypeScript, React 18/19 (Vite), no list/virtualization/query libraries

## Prompt (as the interviewer says it)
> "Our catalogue screen shows 10,000 products with thumbnails. It's janky and burns data. Build it so scrolling stays at 60 fps, images load sensibly during fast scrolls, and users can favourite items and change cart quantities **while offline**: those changes must survive a page reload and sync when the connection is back."

## Spec

### API contract (provided as `src/api.ts`)
```ts
fetchProducts({ cursor, limit, signal }): Promise<{ items: Product[]; nextCursor: string | null }>
sendAction(action, idempotencyKey): Promise<void>
// Product = { id, name, price, imageUrl, favorite, cartQty }
// action  = { type: 'setFavorite', productId, value } | { type: 'setCartQty', productId, qty }   // qty 0..10
```
- Both throw `NetworkError` when offline (`mockConfig.offline` or DevTools → Network → Offline) or on injected failures.
- `sendAction` throws `RejectedError` for invalid requests (e.g. `qty > 10`). Those must not be retried.
- `sendAction` deduplicates by idempotency key.
- Images are real URLs (picsum.photos), so DevTools network throttling shows real behaviour.

### Functional requirements
1. Render 10k rows (fixed 72 px height) with **only visible rows (+ overscan) in the DOM**. Load product pages of 200 as the user nears the end.
2. Thumbnails: placeholder → image. At most **6 concurrent image loads**; visible rows load first; rows scrolled past before loading **don't download**; images seen recently show instantly when scrolled back (no placeholder flash); failed images can be retried.
3. Favourite (♥) and cart quantity (− / +) update **instantly**, online or offline.
4. Offline changes are **persisted** (reload the page → still pending) and **synced automatically** on reconnect, in order, exactly once.
5. Repeated changes to the same item while offline sync as **one** request (latest value).
6. A rejected change rolls back and tells the user; a transient failure retries with backoff.
7. A header shows connectivity and sync state ("Offline · 3 changes will sync later", "Syncing…", "All changes synced").

### Acceptance criteria
| # | Scenario | Expected |
|---|---|---|
| AC1 | Inspect the DOM while scrolling | ~20–30 row elements regardless of position; scrolling is smooth |
| AC2 | Fling from top to row 5,000 on "Slow 4G" | ≤ 6 image requests in flight; rows you flew past never start downloading; images where you stop load first |
| AC3 | Scroll down 30 rows and back up | Already-loaded thumbnails appear without a placeholder |
| AC4 | Go offline, favourite 3 items, change one quantity 4 times | UI updates instantly; header says 4 changes pending (quantity coalesced) |
| AC5 | Reload the page while still offline | The 4 pending changes are still shown (⏳) |
| AC6 | Go online | Exactly 4 requests, in order; header → "All changes synced"; values persist after reload |
| AC7 | Set quantity to 11 | Shows 11 briefly, then rolls back to the last confirmed value with a message |
| AC8 | `mockConfig.failureRate = 1`, change something | Retries with growing delays (check timestamps); succeeds once the failure rate is back to 0 |
| AC9 | Change an item while its previous change is in flight | Both are applied in order; the final server value is the latest |
| AC10 | Corrupt `localStorage['offline-queue:v1']` manually and reload | App starts with an empty queue; no crash |

## How to run
```bash
npm create vite@latest feed-demo -- --template react-ts
cd feed-demo && npm install
cp <this-folder>/src/* ./src/
# src/App.tsx:
#   import ProductFeed from './ProductFeed';
#   export default function App() { return <ProductFeed />; }
npm run dev
```
Use the "Simulate offline" toggle or DevTools' Offline mode. `imageCache.ts`, `offlineQueue.ts` and `computeRange` are framework-free and unit-testable with injected loaders, storage and connectivity (the reference solution was verified that way for AC2–AC10's logic).

## Reference solution walkthrough (`src/`)
| File | Responsibility |
|---|---|
| `api.ts` | Mock catalogue + idempotent action endpoint; offline and failure injection |
| `useVirtualList.ts` | `computeRange` (pure) + hook: scroll position via rAF-throttled listener, viewport via ResizeObserver |
| `imageCache.ts` | Status LRU, concurrency limit, LIFO scheduling, cancellation, retry; browser loader using `img.decode()` |
| `useImage.ts` | `useSyncExternalStore` adapter: subscribe on mount, cancel on unmount |
| `offlineQueue.ts` | Durable FIFO outbox: persistence, coalescing, single-flight flush, backoff, events, snapshot store |
| `ProductFeed.tsx` / `.css` | Wiring and UI: overlay of pending values, sync header, rows |

### Key design decisions
1. **Windowing math is a pure function.** `start = floor(scrollTop / h) − overscan`, `end = start + ceil(viewport / h) + 1 + overscan`, clamped. Rows are absolutely positioned with `transform: translateY` inside a spacer of `count × h`. That's easy to test and to reason about.
2. **rAF-throttled scroll state.** At most one React update per frame, with a passive listener. `contain: strict` on the viewport limits layout and paint to the list.
3. **Images: manage requests, not just tags.** `<img loading="lazy">` alone can't cap concurrency, prioritise what's visible now, or cancel fly-by rows. The cache tracks **status** (not bitmaps). Rows call `subscribe`; unmounting unsubscribes; a queued-but-not-started load with no subscribers is dropped. LIFO order means the rows where the user stopped scrolling load first.
4. **`img.decode()` before showing.** Decoding off the main thread avoids a jank spike when 6 images land in the same frame, and the `<img>` renders straight from the memory cache.
5. **Offline actions are "set" operations, not toggles.** `setFavorite(true)` replayed twice is harmless; `toggleFavorite` replayed twice is a bug. This is what makes coalescing and retries safe, and it's the most important design point to say out loud.
6. **Outbox = persistence + idempotency + ordering.** Each item has an idempotency key; one request at a time keeps per-item order. Items are written to storage *before* the UI shows them as pending, and storage is treated as untrusted on load (validated, corrupt data ignored).
7. **Coalescing never touches the in-flight item**: a change during a send is queued behind it (AC9).
8. **Overlay for optimistic UI.** Displayed value = pending value ?? confirmed value. On `sent`, the confirmed product list is updated *before* the item leaves the queue (no flicker). On `rejected`, the item just disappears, which is the rollback.
9. **Backoff with jitter; don't retry while offline.** Offline stops the drain and waits for `online`. Transient errors back off exponentially (capped, jittered). Rejections are dropped with a user-visible message.
10. **Single-flight flush.** Triggers (enqueue, online, visibility, timer, "Sync now") can overlap; one drain runs and a follow-up pass is folded in.

### Performance notes
- DOM stays at ~25 rows; React work per scroll frame is proportional to the visible window, not the list size.
- `ProductRow` is memoised with primitive props (resolved `favorite`/`cartQty`), so a queue change re-renders only affected rows.
- 10k × 72 px = 720k px spacer height. Browsers cap element height (~16–33M px), so beyond ~200k rows use scaled scrolling or pagination.
- Variable-height rows need measurement (`ResizeObserver` per row + a prefix-sum of heights with binary search for `start`). Mention it; don't build it unless asked.

## Rubric
| Dimension | No hire | SDE-2 hire | SDE-3 hire |
|---|---|---|---|
| Virtualization | Renders all rows, or paginates with buttons | Correct windowing with overscan; stable keys | Pure range function; rAF throttling; ResizeObserver; knows variable-height, a11y (`aria-setsize`/`posinset`) and find-in-page trade-offs |
| Images | Plain `<img>` | `loading="lazy"`, placeholders, fixed dimensions (no layout shift) | Concurrency cap, visible-first scheduling, cancellation, status LRU, `decode()`, retry |
| Offline queue | Fires requests and hopes | Queue persisted to localStorage, flushed on `online` | Idempotency keys, set-semantics, coalescing that skips in-flight items, single-flight, backoff + jitter, rejection vs transient, validated storage |
| Optimistic UI | Refetches after every action | Local state update | Overlay of pending over confirmed; rollback by removal; no flicker on confirmation |
| Code structure | One big component | Hooks for list and queue | Framework-agnostic cores (`ImageCache`, `OfflineQueue`) + thin React adapters via `useSyncExternalStore`; injectable dependencies; tests |
| Communication | — | Explains virtualization | Discusses the browser's limits (HTTP cache vs memory cache, element height cap), mobile/RN equivalents, multi-tab issues |

## Follow-ups
1. **Multiple tabs:** two tabs share `localStorage` and would both flush the same queue. Use the Web Locks API (`navigator.locks.request('outbox', …)`) so one tab drains, and the `storage` event to refresh the others' snapshots.
2. **Larger or binary payloads:** move the outbox to IndexedDB (async, bigger quota, transactions). Photos go to an upload queue with resumable uploads.
3. **Background Sync:** register a Service Worker `sync` event so the queue flushes even after the tab is closed (Chromium only). What's the iOS story?
4. **React Native version:** FlatList/FlashList (`getItemLayout`, `windowSize`), expo-image/FastImage for disk caching and priority, MMKV/SQLite for the outbox, NetInfo for connectivity, AppState for the foreground flush.
5. **Server-side:** an idempotency table keyed by `(userId, key)`; `setCartQty` as an upsert; order of delivery per user. What if the user changes the same item on a second device? (Last write by server receipt time; see [offline-first sync](../../system-design/03-offline-first-mobile-sync.md).)
6. **Tests:** Vitest with `computeRange` table tests; `ImageCache` with a deferred-promise loader (assert concurrency, LIFO, cancellation); `OfflineQueue` with fake storage/connectivity and fake timers (assert backoff and persistence).
