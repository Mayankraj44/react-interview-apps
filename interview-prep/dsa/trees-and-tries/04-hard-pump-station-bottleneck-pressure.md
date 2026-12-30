# 04 · Pump Station Placement: Demand-Weighted Bottleneck Supply from Every Node (Hard)

> **Pattern:** process tree edges widest-first with DSU, record the merges as a merge tree (Kruskal reconstruction tree), then push lazy contributions down it · **Target time:** 40 min · **Related:** [02 Ridge Trail](02-medium-ridge-trail-single-summit.md), [Stable Cargo Rafts](../arrays/05-hard-stable-cargo-rafts.md)
>
> Original problem written for this repo. The closest well-known problems are "sum of path minimums over all pairs" and Kruskal-based bottleneck queries. The twist: you need a **demand-weighted total for every possible source** at once. A single global sum won't do, and rerooting fails because `min` along a path doesn't decompose into subtree sums.

## 1. Problem
An irrigation network is a tree of `n` farms joined by pipes. Pipe `i – parent[i]` has capacity `cap[i]`. If the pump sits at farm `r`, the flow that can reach farm `v` is the **narrowest pipe** on the path `r → v`, `bottleneck(r, v)`. Farm `v` values water at `demand[v]` per unit. The supply score of placing the pump at `r` is

```
score(r) = Σ over v ≠ r of demand[v] · bottleneck(r, v)
```

Return `score(r)` for every farm `r`, so the planner can compare all placements.

**Input format:** `parent[0] = −1` (farm 0 is the root). For `i ≥ 1`, `parent[i]` is a farm index and `cap[i]` is the capacity of pipe `i – parent[i]`. `cap[0]` is ignored. The parents form a tree, but `parent[i] < i` is not guaranteed.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `parent = [-1,0,1,1], cap = [0,5,3,4], demand = [1,1,1,1]` | `[12,12,9,11]` | From farm 2: every path leaves through pipe 1–2 (cap 3), so the score is 3+3+3. From farm 3: `4` to farms 1 and 0, `min(4,3) = 3` to farm 2 |
| same tree, `demand = [2,1,3,1]` | `[18,23,12,21]` | `score(1) = 2·5 + 3·3 + 1·4 = 23` |
| `parent = [-1], cap = [0], demand = [7]` | `[0]` | Nobody else to supply |
| `parent = [-1,0,1], cap = [0,2,2], demand = [1,1,1]` | `[4,4,4]` | Equal capacities, so every bottleneck is 2 |

### Constraints
- `1 <= n <= 2 · 10^5`
- `1 <= cap[i] <= 10^6`, `0 <= demand[i] <= 10^4`
- Scores are at most about `2 · 10^15`, which is exact in a JS double

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Take the **narrowest** pipe in the whole tree. Removing it splits the farms into `A` and `B`. What is `bottleneck(r, v)` for `r ∈ A`, `v ∈ B`? Now run that idea in reverse: start with no pipes and add them widest first.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Add pipes in **decreasing** capacity with a DSU. When pipe `w` joins components `A` and `B`, every cross pair `(r ∈ A, v ∈ B)` has bottleneck exactly `w`. Their path is complete only now, and every earlier pipe was at least as wide. So every `r ∈ A` gains `w · demand(B)` and every `r ∈ B` gains `w · demand(A)`. That's a range add over a whole component, so make it lazy.
</details>

<details><summary>Hint 3 — Approach</summary>

Record each merge as a new node `k` with the two components' current nodes as children (a Kruskal reconstruction tree). Put the lazy amounts on those children: `add[topA] += w·demand(B)`, `add[topB] += w·demand(A)`. A farm's score is the sum of `add` over its ancestors in this merge tree, including itself. New nodes get larger ids than their children, so one pass from the highest id down pushes the sums to the leaves.
</details>

## 3. Intuition & step-by-step
**Why not rerooting?** Rerooting needs `down[v]` built from `down[child]`. But `bottleneck(v, x) = min(cap(v, c), bottleneck(c, x))`, and a sum of mins can't be rebuilt from the child's sum. You would need the child's whole distribution of bottleneck values.

**Kruskal view.** In a tree, the path `r → v` is unique. If you add pipes widest first, `r` and `v` become connected exactly when the narrowest pipe on their path is added. So each merge "settles" all cross pairs at once, with value `w`.

**Lazy component adds.** Each merge creates a node in the merge tree. Leaves `0..n−1` are farms and internal ids `n..2n−2` are merges. A farm's settled amounts are exactly the `add` values on its path up the merge tree.

1. Sort pipes (child endpoints `i ≥ 1`) by `cap` descending.
2. DSU over farms. `top[root]` is the component's current merge-tree node and `dem[root]` its total demand.
3. For pipe `e` with capacity `w`: `a = find(e)`, `b = find(parent[e])`. Do `add[top[a]] += w·dem[b]` and `add[top[b]] += w·dem[a]`. Create node `k` as the parent of both, then union the components, with `top = k` and `dem` summed.
4. For `k` from `2n−2` down to `0`: `score[k] = add[k] + score[krtParent[k]]`. Output `score[0..n−1]`.

**Dry run** (`parent = [-1,0,1,1], cap = [0,5,3,4], demand = [2,1,3,1]`; pipes widest first: 1–0 (5), 3–1 (4), 2–1 (3)):

| pipe | w | A (top, demand) | B (top, demand) | lazy adds | new node |
|---|---|---|---|---|---|
| 1–0 | 5 | {1} (1, 1) | {0} (0, 2) | add[1] += 10, add[0] += 5 | 4 = {0,1}, demand 3 |
| 3–1 | 4 | {3} (3, 1) | {0,1} (4, 3) | add[3] += 12, add[4] += 4 | 5 = {0,1,3}, demand 4 |
| 2–1 | 3 | {2} (2, 3) | {0,1,3} (5, 4) | add[2] += 12, add[5] += 9 | 6 = all, root |

Push down: `score[6] = 0`, `score[5] = 9`, `score[4] = 13`, `score[3] = 9 + 12 = 21`, `score[2] = 0 + 12 = 12`, `score[1] = 13 + 10 = 23`, `score[0] = 13 + 5 = 18` → `[18,23,12,21]`.

## 4. Brute force
```ts
function pumpScoresBrute(parent: number[], cap: number[], demand: number[]): number[] {
  const n = parent.length;
  const adj: [number, number][][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    if (parent[i] === -1) continue;
    adj[i].push([parent[i], cap[i]]);
    adj[parent[i]].push([i, cap[i]]);
  }
  const out: number[] = [];
  for (let r = 0; r < n; r++) {
    const bott = new Array<number>(n).fill(-1); // -1 = unvisited (capacities are >= 1)
    bott[r] = Infinity;
    const stack = [r];
    let total = 0;
    while (stack.length > 0) {
      const u = stack.pop()!;
      for (const [v, w] of adj[u]) {
        if (bott[v] !== -1) continue;
        bott[v] = Math.min(bott[u], w);
        total += demand[v] * bott[v];
        stack.push(v);
      }
    }
    out.push(total);
  }
  return out;
}
```
**Time:** O(n²) · **Space:** O(n). It is iterative, so a path-shaped tree is fine.

## 5. Optimal
```ts
function pumpScores(parent: number[], cap: number[], demand: number[]): number[] {
  const n = parent.length;
  const pipes: number[] = [];
  for (let i = 0; i < n; i++) if (parent[i] !== -1) pipes.push(i);
  pipes.sort((x, y) => cap[y] - cap[x]); // widest first

  const dsu = new Int32Array(n);
  const top = new Int32Array(n); // merge-tree node currently standing for this DSU component
  for (let i = 0; i < n; i++) { dsu[i] = i; top[i] = i; }
  const find = (x: number): number => {
    while (dsu[x] !== x) { dsu[x] = dsu[dsu[x]]; x = dsu[x]; }
    return x;
  };
  const dem = Float64Array.from(demand); // total demand per DSU root
  const total = 2 * n - 1;
  const krtParent = new Int32Array(total).fill(-1);
  const add = new Float64Array(total);
  let next = n;

  for (const e of pipes) {
    let a = find(e);
    let b = find(parent[e]);
    const w = cap[e];
    add[top[a]] += w * dem[b]; // every farm in A now reaches all of B with bottleneck w
    add[top[b]] += w * dem[a];
    const k = next++;
    krtParent[top[a]] = k;
    krtParent[top[b]] = k;
    if (a < b) { const t = a; a = b; b = t; } // any union rule works; path halving keeps finds fast
    dsu[a] = b;
    top[b] = k;
    dem[b] += dem[a];
  }

  const score = new Float64Array(total);
  for (let k = total - 1; k >= 0; k--) { // parents have larger ids than children
    const p = krtParent[k];
    score[k] = add[k] + (p === -1 ? 0 : score[p]);
  }
  return Array.from(score.subarray(0, n));
}
```
**Time:** O(n log n) for the sort; the DSU work is near-linear · **Space:** O(n). There is no recursion: the merge tree is processed by id order.

## 6. Edge cases checklist
- [ ] `n = 1` → `[0]` (no pipes; the merge tree is the single leaf)
- [ ] Equal capacities: the merge order among ties doesn't matter, since each cross pair is settled once, at the value `w` they share
- [ ] `demand[v] = 0` farms still carry flow onward; they just add nothing themselves
- [ ] `parent[i] > i` is allowed: the code never assumes a topological order of `parent`
- [ ] Path-shaped tree with `n = 2 · 10^5`: no recursion anywhere
- [ ] Magnitude: `w · dem` is at most `10^6 · 2·10^9 = 2·10^15`; use `long` in Java/C++

## Follow-ups
- **Only the best placement:** take the arg-max of the same array. You can't prune, because every merge affects whole components.
- **Bottleneck = widest pipe (max) instead:** add pipes **narrowest first**; the rest is identical.
- **Pipes get upgraded online (`cap` increases):** the merge tree changes shape. Discuss link-cut trees, or offline rebuilding with sqrt decomposition, instead of coding it.
- **Score with a threshold (count farms reachable with flow ≥ T from each `r`):** that is just the size of `r`'s DSU component after adding every pipe with `cap ≥ T`. For many `T` values, process queries offline sorted by `T`.
