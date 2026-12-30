# 03 · Shortest Paths — Cheapest Route with at Most K Stops

> **Round:** DSA (graphs) · **Time box:** 45 min · **Level:** SDE-2 (one correct approach) / SDE-3 (both approaches, trade-offs, why plain Dijkstra fails)

## Prompt (as the interviewer says it)
> "Our logistics network has `n` hubs and directed routes `[from, to, cost]`. A shipment from `src` to `dst` may pass through **at most `k` intermediate hubs** (handoffs are risky). Return the cheapest cost, or −1. Then tell me how this changes if there's no stop limit, or if costs can be negative."

## Clarifying questions a strong candidate asks
1. Directed edges? Multiple edges between the same pair? → Directed; no duplicates.
2. Costs non-negative? → Yes (negatives are a follow-up).
3. "At most k stops" means at most `k + 1` edges? → Yes.
4. Sizes? → `n ≤ 100`, `E ≤ n·(n−1)/2`, `k < n`.
5. `src === dst`? → Not in this input. (Mention that the answer would be 0.)

## Solution

### Why plain Dijkstra fails
Dijkstra settles each node at its **cheapest** cost and never revisits it. But the cheapest path to a hub might use too many stops, while a slightly pricier path with fewer stops is the only one that can still reach `dst` within `k`. The **state must include the number of edges used**.

### Approach A — Bellman-Ford limited to k+1 rounds (simplest correct answer)
Round `i` computes the cheapest cost using at most `i` edges. Relax from a **copy** of the previous round, so one round can't chain several edges.
```ts
function findCheapestPrice(n: number, flights: number[][], src: number, dst: number, k: number): number {
  let dist = new Array<number>(n).fill(Infinity);
  dist[src] = 0;
  for (let round = 0; round <= k; round++) {
    const next = dist.slice(); // relax only from last round's values → at most round + 1 edges
    for (const [u, v, w] of flights) {
      if (dist[u] !== Infinity && dist[u] + w < next[v]) next[v] = dist[u] + w;
    }
    dist = next;
  }
  return dist[dst] === Infinity ? -1 : dist[dst];
}
```
**O(k · E)** time, **O(n)** space. It also handles negative edges (no negative cycles needed within k+1 edges, because the hop limit bounds the path).

### Approach B — Dijkstra over (node, edgesUsed) states with dominance pruning
Pop states in cost order. If `node` was already expanded with **fewer or equal edges**, this state is dominated (it costs more and has no more stops left), so skip it.
```ts
class MinHeap<T> {
  private readonly a: T[] = [];
  private readonly cmp: (x: T, y: T) => number;
  constructor(cmp: (x: T, y: T) => number) { this.cmp = cmp; }
  size(): number { return this.a.length; }
  push(x: T): void {
    const a = this.a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cmp(a[i], a[p]) >= 0) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }
  pop(): T | undefined {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0 && last !== undefined) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.cmp(a[l], a[m]) < 0) m = l;
        if (r < a.length && this.cmp(a[r], a[m]) < 0) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

function findCheapestPriceDijkstra(n: number, flights: number[][], src: number, dst: number, k: number): number {
  const adj: [number, number][][] = Array.from({ length: n }, () => []);
  for (const [u, v, w] of flights) adj[u].push([v, w]);

  const fewestEdges = new Array<number>(n).fill(Infinity); // fewest edges with which each node was expanded
  const heap = new MinHeap<[number, number, number]>((a, b) => a[0] - b[0]); // [cost, node, edgesUsed]
  heap.push([0, src, 0]);

  while (heap.size() > 0) {
    const [cost, u, edges] = heap.pop()!;
    if (u === dst) return cost;                 // first pop of dst is the cheapest within the limit
    if (edges >= fewestEdges[u] || edges > k) continue; // dominated, or no stops left to expand
    fewestEdges[u] = edges;
    for (const [v, w] of adj[u]) heap.push([cost + w, v, edges + 1]);
  }
  return -1;
}
```
**O(E · k · log(E · k))** worst case; often much faster in practice because it stops at the first pop of `dst`. Requires **non-negative** costs.

### Brute force (for the discussion and for testing)
```ts
function findCheapestPriceBrute(n: number, flights: number[][], src: number, dst: number, k: number): number {
  const adj: [number, number][][] = Array.from({ length: n }, () => []);
  for (const [u, v, w] of flights) adj[u].push([v, w]);
  let best = Infinity;
  const dfs = (u: number, cost: number, edges: number): void => {
    if (u === dst) { best = Math.min(best, cost); return; }
    if (edges === k + 1) return;
    for (const [v, w] of adj[u]) dfs(v, cost + w, edges + 1);
  };
  dfs(src, 0, 0);
  return best === Infinity ? -1 : best;
}
```
Exponential (paths of up to k+1 edges): **O(d^(k+1))**.

### Tests
```ts
import assert from 'node:assert/strict';

const flights = [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]];
for (const f of [findCheapestPrice, findCheapestPriceDijkstra, findCheapestPriceBrute]) {
  assert.equal(f(4, flights, 0, 3, 1), 700);   // 0→1→3 (0→1→2→3 = 400 needs 2 stops)
  assert.equal(f(4, flights, 0, 3, 2), 400);
  assert.equal(f(3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 0), 500);
  assert.equal(f(3, [[0, 1, 100]], 0, 2, 5), -1);
}
console.log('k-stops tests passed');
```

## Rubric
| Dimension | No hire | SDE-2 hire | SDE-3 hire |
|---|---|---|---|
| Insight | Runs plain Dijkstra and returns a wrong answer | Recognises the stop constraint changes the state | Explains exactly why greedy settling breaks, with a counterexample |
| Algorithm | DFS without pruning | Bellman-Ford k+1 rounds (with the copy) **or** state-Dijkstra | Both; compares complexity; knows which handles negative weights |
| Correctness details | Relaxes in place (allows too many edges per round) | Copy per round; Infinity guards | Dominance pruning argument; early exit on first `dst` pop |
| Code | Bugs in the heap or adjacency | Clean and typed | Reusable heap; testable with a brute-force oracle |
| Extensions | — | Unlimited stops → Dijkstra | Negative edges → Bellman-Ford / SPFA, negative-cycle detection; A* for geo routing; precomputation (contraction hierarchies) at map scale |

## Follow-ups
- **No stop limit, non-negative costs:** standard Dijkstra, O(E log V).
- **Negative costs (rebates):** Bellman-Ford with V−1 rounds; one extra round detects a negative cycle.
- **Return the route:** store a parent per (node, edges) state.
- **Real-time routing at city scale** (delivery ETA): A* with a haversine heuristic, contraction hierarchies, traffic-weighted edges, recomputed incrementally.
- **Many queries, same graph:** precompute all-pairs with Floyd–Warshall (n ≤ 400) or cache per-source Dijkstra trees.
