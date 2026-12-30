# 02 · Optimistic Updates with Rollback & a Conflict Queue (React)

> **Round:** Machine coding · **Time box:** 90 min (SDE-2: optimistic + rollback + serialized queue in 60 min; SDE-3: conflicts, idempotent retries, live updates, discussion) · **Stack:** TypeScript, React 18/19 (Vite), no state or data-fetching libraries

## Prompt (as the interviewer says it)
> "Build a task list where toggling, renaming, adding and deleting feel instant, even on a slow network. If a save fails, roll back and let the user retry. Other people edit the same tasks, so the server uses version numbers. Handle conflicts without silently losing anyone's change. Rapid edits to the same task must not conflict with each other."

## Spec

### API contract (provided as `src/api.ts`, an in-memory mock)
```ts
type Task = { id: string; title: string; done: boolean; version: number; updatedAt: number };

listTasks(signal?): Promise<Task[]>
createTask({ id, title, done }, idempotencyKey): Promise<Task>          // client-generated id
updateTask(id, patch, baseVersion, idempotencyKey): Promise<Task>       // version + 1
deleteTask(id, baseVersion, idempotencyKey): Promise<null>
subscribe(listener): unsubscribe                                         // live 'upsert' | 'delete' events
```
| Error | Meaning | Retry? |
|---|---|---|
| `ConflictError` (409) | `baseVersion` ≠ server version; `err.current` is the server copy (`null` = deleted) | Only after the user resolves it |
| `ValidationError` (422) | e.g. empty title | No |
| `NetworkError` | Failed before the server, **or the server applied it and the response was lost** | Yes, with the **same idempotency key** |

Dev knobs: `mockConfig.failureRate`, `mockConfig.lostResponseRate`, latency; `simulateRemoteEdit(id, patch, notify?)` and `simulateRemoteDelete(id, notify?)`. Pass `notify = false` to simulate a missed live event.

### Functional requirements
1. Load and show tasks. Add, toggle done, rename inline, delete.
2. Every change appears **immediately** with a "saving" indicator; a header shows the pending count.
3. On failure: **roll back** to the last confirmed state and show a toast with **Retry** (no Retry for validation errors).
4. Changes to the **same task are sent one at a time, in order**; changes to different tasks go in parallel.
5. Rapid successive edits to one task must **not** conflict with each other.
6. On a 409: show the conflict inline with **Keep mine** / **Take theirs**. The task can't be edited until resolved.
7. Apply live updates from other users without clobbering your pending edits.

### Acceptance criteria
| # | Scenario | Expected |
|---|---|---|
| AC1 | Toggle a task on a 4 s network | Checkbox flips instantly; "Saving…" shows; settles to "All changes saved" |
| AC2 | Rename a task, then toggle it while the rename is in flight | Both saved; **no conflict**; the server version increases by 2 |
| AC3 | On a slow network, toggle the same task 5 times quickly | 2 requests: the first toggle, then the other 4 coalesced into one while it was in flight |
| AC4 | Failure rate 100%, then rename | Rename shows, then rolls back; toast with Retry; set failure to 0, click Retry → saved |
| AC5 | Lost-response rate 100%, rename, then set it to 0 and Retry | Saved exactly once (server version +1, not +2); no conflict |
| AC6 | 👻 (silent remote edit) on a task, then toggle it | Conflict banner; Take theirs → shows the server version; nothing sent |
| AC7 | Same as AC6, but Keep mine | Your change is re-sent on top of their version and wins |
| AC8 | ⚡ (live remote edit) on a task with no pending changes | The row updates in place |
| AC9 | Add a task, then delete it before the create is sent (slow network) | It disappears; **no request** is sent for either |
| AC10 | Rename to an empty title | Rolls back; toast without Retry |
| AC11 | 🗑 (remote delete) while you have a pending edit on that task | The row disappears; toast explains why |
| AC12 | React StrictMode (dev) | No duplicated requests |

## How to run
```bash
npm create vite@latest tasks-demo -- --template react-ts
cd tasks-demo && npm install
cp <this-folder>/src/* ./src/
# src/App.tsx:
#   import TaskList from './TaskList';
#   export default function App() { return <TaskList />; }
npm run dev
```
Open "Network simulator" at the bottom of the page to change failure rates and latency. The reducer is pure: unit-test `taskStore.ts` with Vitest by dispatching actions and calling `executeMutation` against the mock (the reference solution was verified this way for every AC above except the UI-only ones).

## Reference solution walkthrough (`src/`)
| File | Responsibility |
|---|---|
| `api.ts` | Mock server: versions, idempotency-key replay, failure / lost-response injection, live events |
| `taskStore.ts` | **Pure** reducer + selectors + `executeMutation` (API injected). All of the interesting logic lives here |
| `useTasks.ts` | Wires the reducer to React: initial load, live subscription, the queue runner effect |
| `TaskList.tsx` / `.css` | Presentation: rows, inline edit, conflict banner, toasts, network simulator |

### The model: confirmed state + pending overlay
```
server: { [id]: Task }   ← only ever written from server responses / live events
queue:  Mutation[]       ← what the user did that the server hasn't confirmed yet
view = server with queue applied in order (selectTasks)
```
**Rollback is just deleting the mutation from the queue.** No "previous value" snapshots, so there are no bugs where rolling back edit #1 undoes edit #2. Compare with the naïve approach (mutate the list, keep `prev`, restore on error), which breaks as soon as two edits overlap.

### Key design decisions
1. **Per-entity serial queue.** Only the head-of-line mutation for each task runs (`selectRunnable`). Different tasks run in parallel.
2. **Rebase instead of self-conflict.** A mutation's `baseVersion` is the version its chain started from. When the server confirms version *v*, every remaining queued mutation for that task is rebased to *v*. Edits from other people are not rebased, so they still surface as 409s. That's what makes AC2 pass while AC6 still conflicts.
3. **Mutation id = idempotency key.** A retry after a lost response sends the same key, and the server replays the original result (AC5). The base version is refreshed on retry so it doesn't conflict with your own later edits.
4. **Never change a mutation after it was sent** (`sent` flag). Coalescing only merges into unsent mutations. Otherwise the server could replay an old result for a key whose payload changed, and the new edit would vanish silently.
5. **Conflicts block the entity.** Its later mutations stay queued. *Keep mine* re-sends with a **new id** (the old key's stored outcome is the 409) on top of their version. *Take theirs* discards every pending change for that task.
6. **Live updates only write to `server`**, guarded by `version` (stale events and echoes are ignored). Pending mutations keep their old base on purpose, so the server reports the conflict instead of the client guessing.
7. **Unsent create + delete = nothing** (AC9). A failed create also drops its dependent mutations.
8. **Effects are idempotent under StrictMode.** A `startedRef` set prevents double-starting a mutation when the effect re-runs before React commits `started`.

### Performance notes
- `selectTasks` is O(tasks + queue) using a per-entity map. Memoised on `state`.
- Rows use `React.memo` with a value comparator, because the overlay creates new objects on every change.
- For thousands of tasks, keep `queue` indexed by entity (`Record<id, Mutation[]>`) and virtualise the list (see [machine coding 03](../03-virtualized-list-image-cache-offline-queue/README.md)).

## Rubric
| Dimension | No hire | SDE-2 hire | SDE-3 hire |
|---|---|---|---|
| Optimistic UI | Waits for the server, or mutates state without a rollback path | Instant UI; rollback on error via snapshot | Overlay model: confirmed state + pending queue; rollback by removing the mutation |
| Ordering | Fires requests in parallel for the same item | Disables the control while saving, or serialises per item | Per-entity queue + parallel across entities + rebase on success (no self-conflicts) + coalescing |
| Errors & retry | Generic alert | Toast with Retry; distinguishes validation errors | Idempotency keys; understands the lost-response case; never mutates sent payloads |
| Conflicts | Last write wins silently | Detects 409 and refetches | Keep mine / take theirs with a new key, entity blocking, delete-vs-edit cases, live events don't hide conflicts |
| React correctness | Stale closures, duplicated requests in StrictMode | Reducer + effect; cleanup on unmount | Pure, testable reducer; injected API; StrictMode-safe runner; memoised rows |
| Communication | — | Explains the happy path | Draws the state model first; walks through AC2/AC5/AC6 timelines; proposes tests |

## Follow-ups
1. **Persist the queue** (IndexedDB) so pending edits survive a reload. What must change? (Rehydrate `queue`; mutations already marked `sent` are retried with the same key.) See [machine coding 03](../03-virtualized-list-image-cache-offline-queue/README.md) for the offline queue.
2. **Field-level merge** instead of keep-mine/take-theirs: if they changed `title` and you changed `done`, auto-merge. How does the server support it? (Patch semantics + per-field versions; see [offline-first sync](../../system-design/03-offline-first-mobile-sync.md).)
3. **React Query version:** `useMutation` with `onMutate` (snapshot + `setQueryData`), `onError` (restore), `onSettled` (invalidate). Where does it fall short? (Overlapping mutations on one entity, `scope` for serialisation in v5, conflict handling is yours.)
4. **`useOptimistic` (React 19):** fits form actions with a single in-flight change. How would you combine it with this queue?
5. **Undo for delete:** delay sending the delete by 5 s and cancel it if the user clicks Undo. That's just a mutation with a `notBefore` time.
6. **Server side:** implement `PATCH /tasks/:id` with `If-Match: "<version>"` → `412`/`409`; `UPDATE tasks SET ..., version = version + 1 WHERE id = $1 AND version = $2`; an idempotency table keyed by `(userId, key)`.
