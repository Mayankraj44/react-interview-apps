# 01 · Debounced Search + Cursor Pagination + Abort Handling (React)

> **Round:** Machine coding · **Time box:** 75 min (SDE-2: core in 60 min; SDE-3: core + polish + discussion) · **Stack:** TypeScript, React 18/19 (Vite), no data-fetching libraries

## Prompt (as the interviewer says it)
> "Build a product search page. As the user types, show matching products. Results are paginated with a cursor, so load more as the user scrolls. Our API is slow and responses can arrive out of order. Make sure the list never shows results for an old query, and we don't waste requests. Don't use React Query or similar; I want to see how you handle it yourself."

## Spec

### API contract (provided as `src/api.ts`, an in-memory mock)
```ts
searchProducts({ q, cursor, limit, signal }): Promise<{ items: Product[]; nextCursor: string | null }>
// Product = { id: string; name: string; price: number }   // price in rupees (integer)
```
- `cursor = null` → first page. `nextCursor = null` → no more results.
- Cursors are **opaque**: the client must not parse or construct them.
- Latency is random (200–800 ms), so responses **can resolve out of order**.
- It honours `AbortSignal` (rejects with `name === 'AbortError'`).
- `mockConfig.failureRate` makes a fraction of requests fail (set it to `0.2` to test error UI).

### Functional requirements
1. A search input; search runs **300 ms after the user stops typing**.
2. No request for fewer than **2 characters** (after trimming); show a hint instead.
3. Show the first page (20 items); **load the next page automatically when the user scrolls near the bottom**.
4. Typing a new query **cancels** in-flight requests for the old query (first page and load-more).
5. **Never** render results for a query other than the current debounced query.
6. States: idle hint, initial loading, results, empty ("No results for X"), first-page error with Retry, load-more error with an inline Retry, "End of results".
7. A **Refresh** button reloads the first page **without blanking the list**.

### Non-functional requirements
- No duplicate concurrent load-more requests (scroll/observer callbacks fire repeatedly).
- No `setState` after unmount; no leaked timers or observers.
- Smooth scrolling for 500+ rows (memoised rows, no re-render of existing rows on append).
- Accessible: labelled input inside `role="search"`, results announced via an `aria-live` status, real `<button>`s.

### Acceptance criteria (the interviewer will check these)
| # | Scenario | Expected |
|---|---|---|
| AC1 | Type `p`, `ph`, `pho`, `phon`, `phone` quickly | Exactly **one** request (for `phone`) after 300 ms |
| AC2 | Type `phone`, then change to `lamp` while `phone` is in flight | The `phone` request is aborted; only `lamp` results appear |
| AC3 | Force slow `phone` and fast `lamp` (out of order) | `phone` results never replace `lamp` results |
| AC4 | Scroll to the bottom quickly several times | One load-more request at a time; no duplicate rows |
| AC5 | Load-more fails | Existing rows stay; inline Retry; clicking it retries the same cursor; no automatic retry loop |
| AC6 | First page fails | Error state with Retry; Retry re-requests the same term |
| AC7 | Clear the input | List clears, idle hint shows, in-flight requests aborted |
| AC8 | Unmount the page mid-request (route change) | No state-update warnings; request aborted; observer disconnected |
| AC9 | Last page reached | "End of results"; no further requests on scroll |
| AC10 | Click Refresh | List stays visible during refresh; replaced on success; kept (with banner) on failure |
| AC11 | Tall window where page 1 doesn't fill the viewport | Next pages keep loading until the viewport is filled or results end |

## How to run
```bash
npm create vite@latest search-demo -- --template react-ts
cd search-demo && npm install
cp <this-folder>/src/* ./src/
# src/App.tsx:
#   import SearchPage from './SearchPage';
#   export default function App() { return <SearchPage />; }
npm run dev
```
To test error paths, set `mockConfig.failureRate = 0.3` in `src/api.ts`. To force out-of-order responses, widen the latency range (`minLatencyMs: 100, maxLatencyMs: 2000`). Use the browser DevTools zoom-out to test AC11.

## Reference solution walkthrough (`src/`)

| File | Responsibility |
|---|---|
| `api.ts` | Mock backend: opaque cursors, random latency, abort support, failure injection |
| `useDebouncedValue.ts` | Generic debounce hook: clears the timer on every change and on unmount |
| `useCursorSearch.ts` | All data logic: search sessions, abort + stale guards, pagination, refresh, error states |
| `useInfiniteScroll.ts` | IntersectionObserver on a sentinel element; latest-callback ref; re-observes after each page |
| `SearchPage.tsx` / `SearchPage.css` | Presentation only: state-to-UI mapping, accessibility, cheap rendering optimisations |

### Key design decisions
1. **A "session" object per debounced term** (`{ term, controller }`) stored in a ref. The first page and every load-more for that term share one `AbortController`, so changing the term cancels *everything* with one `abort()`.
2. **Abort and identity check, together.** Abort saves bandwidth, but a response can resolve in the same tick it's aborted. `sessionRef.current !== session` is the correctness guarantee; abort is the optimisation.
3. **Ref-based guard for load-more** (`loadingMoreRef`). The observer can fire again before React re-renders, so a state-based `loadingMore` check would let duplicates through.
4. **IntersectionObserver instead of a scroll listener.** It runs off the main thread, needs no throttling, and doesn't force layout reads. The observer is re-created when `items.length` changes, because a new observer reports the current intersection immediately. That's what makes AC11 work.
5. **No auto-retry after a load-more error.** The observer is disabled while `error` is set; otherwise a failing endpoint would be hammered in a loop.
6. **De-duplicate on append** by `id`. With live data, cursor pages can overlap; duplicate React keys corrupt reconciliation.
7. **Effect cleanup aborts.** Unmount, new term, and refresh all abort through cleanup functions, so no `isMounted` flag is needed.
8. **Refresh via `refreshKey`** in the effect's dependencies reuses the exact same first-page code path. A ref tells the effect to keep the current items visible.
9. **Trim before debouncing**, so `"phone "` and `"phone"` don't trigger two searches.

### Performance notes
- `React.memo` rows with stable `product` object identities mean appending a page renders only the new rows.
- `content-visibility: auto` + `contain-intrinsic-size` lets the browser skip layout and paint for off-screen rows. It's a one-line CSS win that is often enough for a few thousand rows.
- Past ~5–10k rows, switch to **windowing** (`@tanstack/react-virtual` or `react-window`): only visible rows are in the DOM. The trade-offs are that browser find-in-page breaks, and variable row heights need measuring.
- `appendUnique` is O(n + k) per page; for very long lists, keep a persistent `Set` of IDs in a ref.

## Rubric
| Dimension | No hire | SDE-2 hire | SDE-3 hire |
|---|---|---|---|
| Debounce | Fires on every keystroke, or debounces with a leaked timer | Correct debounce hook with cleanup; min-chars rule | Explains debounce vs throttle; trims input; delay configurable |
| Race conditions | Out-of-order results can win | Abort **or** request-ID guard | Both, and explains why both; one session cancels first page and load-more |
| Pagination | Offset math in the client, or duplicate pages | Cursor passed through; stops at `null`; guards concurrent load-more | Ref-based guard with reasoning, dedup on append, retry of the failed cursor, handles the short-first-page case |
| Infinite scroll | `onScroll` with layout reads on every event | IntersectionObserver or a throttled scroll handler | Observer with a latest-callback ref, disconnect on cleanup, re-observe per page, no retry loop on error |
| States & UX | Spinner only | Loading / empty / error / end states | Separate first-page vs load-more errors; refresh without blanking; `aria-live` announcements |
| Code structure | Everything in one component | Custom hook + presentational component | Composable hooks (`useDebouncedValue`, `useCursorSearch`, `useInfiniteScroll`) with clear APIs; pure helpers; easy to unit test |
| Performance | No keys, or index keys | Stable keys, memoised row | Knows when to virtualise and its costs; `content-visibility`; avoids re-rendering existing rows |
| Communication | Silent coding | Narrates the plan, tests manually | States trade-offs up front, lists ACs and verifies each, proposes tests |

## Follow-ups
1. **Caching:** keep an LRU of first pages per term (see [LRU with TTL](../../dsa/01-lru-cache-with-ttl.md)) so backspacing to a previous term is instant. What's the right TTL?
2. **React Query version:** rewrite with `useInfiniteQuery` (`queryKey: ['search', term]`, `getNextPageParam: (last) => last.nextCursor`, `signal` from the query function context). What do you gain and lose?
3. **URL state:** sync the query to `?q=` (`useSearchParams`) so results are shareable and survive reload; use `replace` rather than `push` per keystroke.
4. **Backend:** implement the endpoint with keyset pagination: `WHERE (name, id) > ($lastName, $lastId) ORDER BY name, id LIMIT 21`. Encode the cursor as base64url + HMAC so clients can't tamper with it. Why not `OFFSET`?
5. **Concurrent rendering:** wrap the results update in `useTransition` / `useDeferredValue` so typing stays responsive on slow devices. How does that interact with the debounce?
6. **Tests:** with Vitest + `@testing-library/react` and fake timers, assert AC1 (one call after advancing 300 ms), AC3 (resolve promises in reverse order), and AC4 (call `loadMore` twice synchronously → one API call). Mock `IntersectionObserver` to trigger the sentinel.
