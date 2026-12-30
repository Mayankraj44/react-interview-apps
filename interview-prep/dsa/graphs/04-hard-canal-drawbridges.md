# 04 · Canal Drawbridges: Earliest Arrival When Bridges Open on a Timetable (Hard)

> **Pattern:** time-dependent Dijkstra (earliest-arrival labels, waiting allowed) · **Target time:** 35–40 min · **Related:** [01 Sprinkler Courier](01-medium-sprinkler-courier.md), [05 Cable Cut](05-hard-cable-cut-client-server.md), [Ferry Battery Fade (search on answer + greedy)](../binary-search/02-medium-ferry-battery-fade.md)
>
> Original problem written for this repo. The closest well-known problem is "Network Delay Time" (plain Dijkstra); the twist is that each edge can only be **entered** during a periodic window, so an edge's cost depends on when you reach it, and you must argue why Dijkstra still works.

## 1. Problem
A canal city has `n` islands, numbered `0..n−1`, joined by `m` drawbridges. Bridge `[a, b, travel, period, open]` connects islands `a` and `b` (usable in both directions). Crossing takes `travel` minutes, and you may only **step onto** the bridge at an integer minute `t` with `t % period < open`; once on it, you finish the crossing even if it lifts behind you. You may wait on any island for as long as you like.

You start on island `0` at minute `0`. Return the earliest minute at which you can stand on island `n − 1`, or `-1` if it's unreachable.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `n = 4, bridges = [[0,1,4,1,1],[1,3,1,10,3],[0,2,3,1,1],[2,3,5,1,1]]` | `8` | Via 1 you reach island 1 at minute 4, but bridge 1–3 is open only at minutes 0–2 mod 10: wait until 10, arrive 11. Via 2: 3 + 5 = 8 |
| `n = 4, bridges = [[0,1,4,1,1],[1,3,1,10,6],[0,2,3,1,1],[2,3,5,1,1]]` | `5` | Same city, but bridge 1–3 is open at minutes 0–5 mod 10, so 4 + 1 = 5 |
| `n = 3, bridges = [[0,1,1,5,1],[1,2,1,5,1]]` | `6` | Cross at 0, reach island 1 at 1, wait until 5, arrive at 6 |
| `n = 3, bridges = [[0,1,3,4,2]]` | `-1` | Island 2 has no bridges |

### Constraints
- `2 <= n <= 10^5`, `0 <= m <= 2 · 10^5`
- `0 <= a, b < n`; parallel bridges and `a == b` may appear
- `1 <= travel <= 10^6`, `1 <= open <= period <= 10^6`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

If you are on an island at minute `t`, when can you be on the other side of a given bridge? Write it as a function `arrive(t)`. Is reaching an island **earlier** ever worse than reaching it later?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

`arrive(t) = next_open(t) + travel`, where `next_open(t) = t` if `t % period < open`, else `t + period − t % period`. It's **non-decreasing** in `t` (the FIFO property): leaving earlier never makes you arrive later, because you could always wait. So each island only needs its **earliest** arrival time, and the greedy "settle the smallest label first" argument of Dijkstra still holds.
</details>

<details><summary>Hint 3 — Approach</summary>

Dijkstra with a min-heap keyed by arrival time. When you pop island `u` at time `t`, relax every bridge with `arrive(t)` instead of `t + w`. Stop when `n − 1` is popped.
</details>

## 3. Intuition & step-by-step
**Why not plain BFS or fixed weights.** The cost of bridge 1–3 in example 1 is 1 if you reach island 1 at minute 0–2, but up to 10 if you're late. Edge weights depend on the time you arrive.

**FIFO makes Dijkstra correct.** Define `arrive_e(t)` as above. If `t ≤ t'`, then `next_open(t) ≤ next_open(t')` (the earliest open minute at or after `t` is also at or before any open minute at or after `t'`), so `arrive_e(t) ≤ arrive_e(t')`. Also `arrive_e(t) > t`. Dijkstra's proof only needs these two facts: when the smallest label `t` is popped, any other route to that island goes through some unsettled island with label `≥ t`, and following non-decreasing, increasing functions from there can only produce times `≥ t`. So the popped label is final.

**Why earliest is enough.** Because of FIFO, a path that reaches island `u` later can be replaced by one that reaches `u` earliest and then waits. So one label per island suffices; no `(island, time)` state explosion.

**Next open minute.** With `r = t % period`: if `r < open` you can go now, otherwise wait `period − r` minutes to the next window start.

1. `best[0] = 0`, everything else `∞`; push `(0, island 0)`.
2. Pop `(t, u)`. Skip if `t > best[u]` (stale). If `u = n − 1`, return `t`.
3. For each bridge `(u, v)`: `arr = next_open(t) + travel`. If `arr < best[v]`, update and push.
4. Heap empty → `-1`.

**Dry run** (example 1; island 0's bridges in input order: 0–1, 0–2):

| pop (t, u) | bridge | r = t % period | depart | arrive | best after |
|---|---|---|---|---|---|
| (0, 0) | 0–1 (travel 4, P 1, open 1) | 0 < 1 | 0 | 4 | best[1] = 4 |
| | 0–2 (travel 3, P 1, open 1) | 0 < 1 | 0 | 3 | best[2] = 3 |
| (3, 2) | 2–0 | 0 < 1 | 3 | 6 | no change (best[0] = 0) |
| | 2–3 (travel 5, P 1, open 1) | 0 < 1 | 3 | 8 | best[3] = 8 |
| (4, 1) | 1–0 | 0 < 1 | 4 | 8 | no change |
| | 1–3 (travel 1, P 10, open 3) | 4 ≥ 3 | 10 | 11 | 11 ≥ 8, no change |
| (8, 3) | — | | | | island 3 popped → **8** |

## 4. Brute force
Label-correcting (Bellman–Ford) relaxation, and waiting simulated minute by minute. FIFO guarantees that labels only decrease towards the true earliest times, and a shortest route uses at most `n − 1` bridges, so `n − 1` rounds suffice.

```ts
function earliestArrivalBrute(n: number, bridges: number[][]): number {
  const best = new Array<number>(n).fill(Infinity);
  best[0] = 0;
  const cross = (t: number, travel: number, period: number, open: number): number => {
    let s = t;
    while (s % period >= open) s++; // wait minute by minute
    return s + travel;
  };
  for (let round = 0; round < n; round++) {
    let changed = false;
    for (const [a, b, travel, period, open] of bridges) {
      if (best[a] < Infinity && cross(best[a], travel, period, open) < best[b]) {
        best[b] = cross(best[a], travel, period, open);
        changed = true;
      }
      if (best[b] < Infinity && cross(best[b], travel, period, open) < best[a]) {
        best[a] = cross(best[b], travel, period, open);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return best[n - 1] === Infinity ? -1 : best[n - 1];
}
```
**Time:** O(n · m · period) · **Space:** O(n). Fine as a correctness oracle on tiny inputs; at the real limits it's hopeless.

## 5. Optimal
```ts
function earliestArrival(n: number, bridges: number[][]): number {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (let e = 0; e < bridges.length; e++) {
    adj[bridges[e][0]].push(e);
    adj[bridges[e][1]].push(e);
  }
  const best = new Array<number>(n).fill(Infinity);
  best[0] = 0;
  const heap = new MinHeap();
  heap.push(0, 0);
  while (heap.size() > 0) {
    const [t, u] = heap.pop();
    if (t > best[u]) continue; // stale entry
    if (u === n - 1) return t;
    for (const e of adj[u]) {
      const [a, b, travel, period, open] = bridges[e];
      const v = a === u ? b : a;
      const r = t % period;
      const arrive = (r < open ? t : t + period - r) + travel;
      if (arrive < best[v]) {
        best[v] = arrive;
        heap.push(arrive, v);
      }
    }
  }
  return -1;
}

class MinHeap { // parallel arrays: keys = times, vals = islands
  private keys: number[] = [];
  private vals: number[] = [];
  size(): number { return this.keys.length; }
  push(k: number, v: number): void {
    const keys = this.keys, vals = this.vals;
    let i = keys.length;
    keys.push(k);
    vals.push(v);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= k) break;
      keys[i] = keys[p]; vals[i] = vals[p];
      i = p;
    }
    keys[i] = k; vals[i] = v;
  }
  pop(): [number, number] {
    const keys = this.keys, vals = this.vals;
    const top: [number, number] = [keys[0], vals[0]];
    const k = keys.pop()!, v = vals.pop()!;
    const n = keys.length;
    if (n > 0) {
      let i = 0;
      while (true) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= k) break;
        keys[i] = keys[c]; vals[i] = vals[c];
        i = c;
      }
      keys[i] = k; vals[i] = v;
    }
    return top;
  }
}
```
**Time:** O((n + m) log m) · **Space:** O(n + m).

## 6. Edge cases checklist
- [ ] `open == period`: the bridge is always open, and the formula degenerates to `t + travel`
- [ ] Arriving exactly at a window start (`r = 0`) or at its last open minute (`r = open − 1`) → no wait
- [ ] Arriving at `r = open` → wait `period − open` minutes, not `period`
- [ ] Unreachable target → `-1`
- [ ] Parallel bridges: each is relaxed separately; the one with the better timetable wins (a faster-but-closed bridge can lose to a slower open one)
- [ ] Self-loop bridges (`a == b`): `v = u`, and `arrive > t = best[u]`, so it's ignored
- [ ] Magnitudes: each bridge on the route costs < `2·10^6`, so any answer is < `2·10^11`, exact in a double
- [ ] Don't stop early when `n − 1` is first **pushed**; only a pop is final (example 2 first pushes island 3 at minute 8, then improves it to 5 via bridge 1–3)

## Follow-ups
- **No waiting allowed on islands (except the start):** FIFO breaks, since arriving earlier can mean you miss a window you'd otherwise hit. The state becomes `(island, t mod L)` with `L = lcm` of periods, which only works for small periods; otherwise it's a much harder problem.
- **Bridges are one-way at certain times (direction flips each window):** still FIFO per direction, so the same Dijkstra with a direction-aware `next_open`.
- **Latest departure from island 0 that still arrives by deadline `D`:** binary search on the start time (arrival is monotone in start time by FIFO) and run this Dijkstra per probe, or run a reverse "latest departure" Dijkstra once.
- **Many queries from the same source at different start times:** precompute per island the piecewise arrival function (profile search); mention, don't implement.
