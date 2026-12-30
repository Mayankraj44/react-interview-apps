# 02 · Release Train: Which Tasks Can't Slip a Single Minute? (Medium)

> **Pattern:** topological sort + DP on a DAG, forward and backward (critical path) · **Target time:** 25–30 min · **Related:** [01 Sprinkler Courier](01-medium-sprinkler-courier.md), [03 Two-Shift Roster](03-medium-two-shift-roster.md)
>
> Original problem written for this repo. The closest well-known problem is "Parallel Courses III" (earliest finish of a task DAG); the twist is that dependencies carry **waiting lags** and you must report every task whose 1-minute delay would postpone the release, which needs a second, backward pass.

## 1. Problem
A release train has `n` tasks. Task `i` takes `dur[i]` minutes. Each dependency `[u, v, lag]` means task `v` may start only once task `u` has finished **and** a further `lag` minutes have passed (a bake, a canary soak, a cache warm-up). Any number of tasks can run in parallel, and a task with no prerequisites can start at minute 0. Every task starts as early as possible. The **release time** is when the last task finishes.

A task is **critical** if making it take one minute longer (`dur[i] + 1`) would make the release time later.

Return `{ release, critical }`, where `critical` lists the critical tasks in increasing order. If the dependencies contain a cycle, return `{ release: -1, critical: [] }`.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `n = 5, dur = [3,2,4,1,2], deps = [[0,1,0],[0,2,1],[1,3,0],[2,3,0],[3,4,2]]` | `{ release: 13, critical: [0,2,3,4] }` | 0 runs 0–3, 1 runs 3–5, 2 runs 4–8 (lag 1), 3 runs 8–9, 4 runs 11–13 (lag 2). Task 1 could slip 3 minutes |
| `n = 4, dur = [1,5,2,2], deps = [[0,3,0],[1,3,0],[2,3,3]]` | `{ release: 7, critical: [1,2,3] }` | 3 may start at max(1, 5, 2+3) = 5. Tasks 1 and 2 tie at 5, so both are critical |
| `n = 3, dur = [4,1,1], deps = []` | `{ release: 4, critical: [0] }` | Independent tasks: only the longest one matters |
| `n = 3, dur = [2,2,2], deps = [[0,1,0],[1,2,0],[2,0,0]]` | `{ release: -1, critical: [] }` | Cycle 0 → 1 → 2 → 0 |

### Constraints
- `1 <= n <= 10^5`, `0 <= deps.length <= 2 · 10^5`
- `1 <= dur[i] <= 10^4`, `0 <= lag <= 10^4`
- `0 <= u, v < n`; duplicate dependencies may appear; `u == v` counts as a cycle

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

The release time is the length of the **longest** path through the DAG, where a path's length is the sum of the task durations plus the lags along it. When does lengthening one task lengthen the longest path?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Task `i` is critical iff some longest path passes through it, i.e. `ES[i] + dur[i] + tail[i] = release`, where `ES[i]` is the earliest start (longest path **into** `i`) and `tail[i]` is the longest stretch **after** `i` finishes. Both are DAG DPs: one in topological order, one in reverse.
</details>

<details><summary>Hint 3 — Approach</summary>

Kahn's algorithm gives a topological order (and detects cycles: fewer than `n` tasks popped). Forward: `ES[v] = max(ES[u] + dur[u] + lag)`. Backward with the latest finish `LF[u] = min(LF[v] − dur[v] − lag)`, starting from `LF = release`. Critical ⇔ `ES[i] + dur[i] == LF[i]` (zero slack).
</details>

## 3. Intuition & step-by-step
**Release time.** With unlimited parallelism, every task starts the moment its last constraint is met: `ES[v] = max over [u,v,lag] of ES[u] + dur[u] + lag` (or 0). That's a longest-path DP, valid in topological order. `release = max(ES[i] + dur[i])`.

**Latest finish.** Go backwards: the latest `u` may finish without delaying the release is `LF[u] = min(release, min over [u,v,lag] of LF[v] − dur[v] − lag)`, since `v` must start by `LF[v] − dur[v]` and needs `lag` minutes after `u`. The slack of `i` is `LF[i] − (ES[i] + dur[i]) ≥ 0`.

**Why zero slack ⇔ critical.** `ES[i] + dur[i] + (release − LF[i])` is the longest path through `i`. Adding one minute to `dur[i]` adds one minute to every path through `i` and nothing else. So the new release is `max(release, longest-through-i + 1)`, which is larger iff the longest path through `i` already equals `release`, i.e. slack = 0. Because everything is an integer, "slack < 1" is the same as "slack = 0".

**Cycles.** Durations are ≥ 1, so a cycle has no valid schedule. Kahn pops fewer than `n` tasks.

1. Build out-edge lists and in-degrees. Kahn: queue all in-degree-0 tasks; popping `u` relaxes `ES[v]` and decrements in-degrees.
2. If fewer than `n` tasks were popped, return `{ -1, [] }`.
3. `release = max(ES[i] + dur[i])`.
4. `LF[i] = release`; walk the topological order backwards, `LF[u] = min(LF[u], LF[v] − dur[v] − lag)` per out-edge.
5. Collect `i` with `ES[i] + dur[i] == LF[i]`.

**Dry run** (example 1; topological order from Kahn = `[0, 1, 2, 3, 4]`):

| task | dur | ES (forward) | EF = ES + dur | LF (backward) | slack | critical? |
|---|---|---|---|---|---|---|
| 0 | 3 | 0 | 3 | min(LF1−2−0, LF2−4−1) = min(6, 3) = 3 | 0 | ✓ |
| 1 | 2 | 0+3+0 = 3 | 5 | LF3−1−0 = 8 | 3 | |
| 2 | 4 | 0+3+1 = 4 | 8 | LF3−1−0 = 8 | 0 | ✓ |
| 3 | 1 | max(3+2, 4+4) = 8 | 9 | LF4−2−2 = 9 | 0 | ✓ |
| 4 | 2 | 8+1+2 = 11 | 13 | release = 13 | 0 | ✓ |

## 4. Brute force
Apply the definition: compute the release time, then for each task add one minute and recompute. The release time here comes from Bellman–Ford-style relaxation for longest paths; if values still change after `n + 1` rounds there is a (positive) cycle.

```ts
type Release = { release: number; critical: number[] };

function criticalTasksBrute(n: number, dur: number[], deps: number[][]): Release {
  const releaseOf = (d: number[]): number => {
    const es = new Array(n).fill(0);
    for (let round = 0; round <= n; round++) {
      let changed = false;
      for (const [u, v, lag] of deps) {
        if (es[u] + d[u] + lag > es[v]) { es[v] = es[u] + d[u] + lag; changed = true; }
      }
      if (!changed) return Math.max(...es.map((s, i) => s + d[i]));
    }
    return -1; // still changing after n + 1 rounds: a cycle
  };
  const base = releaseOf(dur);
  if (base === -1) return { release: -1, critical: [] };
  const critical: number[] = [];
  for (let i = 0; i < n; i++) {
    const d = dur.slice();
    d[i]++;
    if (releaseOf(d) > base) critical.push(i);
  }
  return { release: base, critical };
}
```
**Time:** O(n² · m) worst case (n re-runs of an O(n·m) relaxation) · **Space:** O(n). Even with a topological sort per re-run it's O(n·(n + m)). The fix is to stop recomputing from scratch and ask each task for its slack.

## 5. Optimal
```ts
type Release = { release: number; critical: number[] };

function criticalTasks(n: number, dur: number[], deps: number[][]): Release {
  const out: number[][] = Array.from({ length: n }, () => []);
  const indeg = new Int32Array(n);
  for (let e = 0; e < deps.length; e++) {
    out[deps[e][0]].push(e);
    indeg[deps[e][1]]++;
  }
  const order: number[] = []; // doubles as Kahn's queue
  for (let i = 0; i < n; i++) if (indeg[i] === 0) order.push(i);
  const es = new Float64Array(n);
  for (let h = 0; h < order.length; h++) {
    const u = order[h];
    for (const e of out[u]) {
      const [, v, lag] = deps[e];
      es[v] = Math.max(es[v], es[u] + dur[u] + lag);
      if (--indeg[v] === 0) order.push(v);
    }
  }
  if (order.length < n) return { release: -1, critical: [] };

  let release = 0;
  for (let i = 0; i < n; i++) release = Math.max(release, es[i] + dur[i]);
  const lf = new Float64Array(n).fill(release); // latest finish
  for (let h = n - 1; h >= 0; h--) {
    const u = order[h];
    for (const e of out[u]) {
      const [, v, lag] = deps[e];
      lf[u] = Math.min(lf[u], lf[v] - dur[v] - lag);
    }
  }
  const critical: number[] = [];
  for (let i = 0; i < n; i++) if (es[i] + dur[i] === lf[i]) critical.push(i);
  return { release, critical };
}
```
**Time:** O(n + m) · **Space:** O(n + m).

## 6. Edge cases checklist
- [ ] Cycle (including a self-loop `[i, i, 0]`) → `{ -1, [] }`
- [ ] No dependencies → only the task(s) with maximum `dur` are critical
- [ ] Ties: two different longest paths → tasks on **both** are critical (example 2)
- [ ] Lag on the critical edge: a short task followed by a long lag can be critical (task 2 in example 2)
- [ ] Duplicate dependencies with different lags: the larger lag wins automatically via `max` / `min`
- [ ] Several sink tasks: `LF` starts at `release` for **every** task, not just sinks with the max finish
- [ ] Magnitudes: the release is at most about `10^5 · 2·10^4 = 2·10^9`, safe in a JS number (use `long` in Java)

## Follow-ups
- **How many minutes can each task slip?** Return `LF[i] − ES[i] − dur[i]` for every task; you already have it.
- **Print one critical path:** start at a critical task with `ES = 0` and repeatedly follow an out-edge with `LF[u] == LF[v] − dur[v] − lag`. Zero slack at `u` forces such an edge to exist (until `LF[u] = release`), and its head is critical too.
- **At most `w` tasks in parallel:** the problem becomes resource-constrained scheduling, which is NP-hard in general; mention list scheduling heuristics.
- **Lags can be negative ("start up to 5 minutes before u finishes"):** still a longest-path DP on a DAG, unchanged, as long as starts are clamped at 0.
