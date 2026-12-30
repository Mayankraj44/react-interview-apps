# 05 · Cable Cut: Which Single Link Strands the Most Client–Server Pairs? (Hard)

> **Pattern:** bridges (Tarjan low-link, iterative DFS) + subtree aggregation · **Target time:** 40–45 min · **Related:** [03 Two-Shift Roster](03-medium-two-shift-roster.md), [04 Canal Drawbridges](04-hard-canal-drawbridges.md)
>
> Original problem written for this repo. The closest well-known problem is "Critical Connections in a Network" (list all bridges); the twist is that nodes have **roles**, you must score each bridge by how many client–server pairs it separates, parallel cables exist, and ties break by cable index.

## 1. Problem
A campus network has `n` machines joined by `m` cables; the network is connected. `kinds[i]` is `'C'` (client), `'S'` (server) or `'R'` (router, neither). Cable `j` is `cables[j] = [a, b]`; there may be several cables between the same two machines.

An attacker cuts **exactly one** cable. A (client, server) pair is **stranded** if, after the cut, there's no path between them. Return `{ pairs, cable }`: the maximum number of stranded pairs over all single-cable cuts, and the **smallest index** of a cable achieving it. If no cut strands any pair, return `{ pairs: 0, cable: -1 }`.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `n = 6, kinds = "CCRSSC", cables = [[0,1],[1,2],[0,2],[2,3],[3,4],[4,5],[3,5]]` | `{ pairs: 4, cable: 3 }` | Two triangles joined by cable 3. Cut it: side {0,1,2} has 2 clients and 0 servers; side {3,4,5} has 2 servers and 1 client → 2·2 + 0·1 = 4 |
| `n = 4, kinds = "CSCS", cables = [[0,1],[1,2],[2,3],[3,0]]` | `{ pairs: 0, cable: -1 }` | A ring has no bridge |
| `n = 3, kinds = "CRS", cables = [[0,1],[0,1],[1,2]]` | `{ pairs: 1, cable: 2 }` | The doubled 0–1 link survives a single cut; cable 2 isolates the server |
| `n = 5, kinds = "SCCCS", cables = [[0,1],[1,2],[2,3],[3,4]]` | `{ pairs: 3, cable: 0 }` | Cables 0, 1, 2 and 3 all strand 3 pairs; the smallest index wins |

### Constraints
- `2 <= n <= 10^5`, `n − 1 <= m <= 2 · 10^5`
- The network is connected; `a != b`; parallel cables allowed
- `kinds.length == n`, each character in `{C, S, R}`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Which cuts strand anyone at all? After cutting a cable whose removal **does** disconnect the network, there are exactly two sides. Count the stranded pairs from per-side totals.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Only **bridges** matter. In a DFS tree, the bridge `(parent(v), v)` separates `v`'s subtree from the rest. If the subtree has `c` clients and `s` servers out of totals `C` and `S`, the cut strands `c·(S − s) + s·(C − c)` pairs. A tree edge is a bridge iff `low[v] > tin[parent]`.
</details>

<details><summary>Hint 3 — Approach</summary>

One DFS computing `tin`, `low`, and subtree client/server counts. Skip only the **edge id** you came in on, not every edge to the parent, so parallel cables count as back edges. Make the DFS iterative: a path of `10^5` machines blows the recursion stack.
</details>

## 3. Intuition & step-by-step
**Only bridges count.** If cutting cable `e` leaves the network connected, nobody is stranded. Otherwise `e` is a bridge, and removing it splits the network into exactly two components. A client and a server are stranded iff they're on opposite sides: `c₁·s₂ + s₁·c₂`.

**Sides from a DFS tree.** Every bridge is a tree edge of any DFS tree (a non-tree edge lies on a cycle with tree edges). For tree edge `(p, v)`, one side is `v`'s subtree. With `c = subC[v]`, `s = subS[v]`, the other side has `C − c` clients and `S − s` servers.

**Bridge test.** `low[v]` = the smallest `tin` reachable from `v`'s subtree using tree edges down and **one** non-tree edge. `(p, v)` is a bridge iff `low[v] > tin[p]`: nothing in `v`'s subtree reaches `p` or above without using that edge.

**Parallel cables.** If you skip "the edge to the parent" by vertex, a doubled cable looks like a bridge. Skip by **edge id** instead: the second cable becomes a back edge and sets `low[v] = tin[p]`.

**Iterative DFS.** Keep a stack of vertices and a per-vertex pointer into its adjacency list. On finishing `v`, fold `low[v]` and the counts into the parent, then test the bridge.

1. Build an adjacency list with edge ids (`2e` and `2e+1` for the two directions; the id is `h >> 1`).
2. DFS from 0: on discovering `v`, set `tin = low = timer++`, record `parentEdge[v]`, and initialise the counts from `kinds[v]`.
3. Back edge (to an already visited vertex, not via the parent edge): `low[u] = min(low[u], tin[v])`.
4. On finishing `v` with parent `p`: `low[p] = min(low[p], low[v])`, add `v`'s counts to `p`. If `low[v] > tin[p]`, score the bridge and keep the best (larger score, or equal positive score with a smaller index).

**Dry run** (example 1, `C = 3`, `S = 2`). Adjacency is scanned newest-cable-first, so the DFS goes 0 → 2 → 3 → 5 → 4, backtracks to 2, and reaches 1 from 2 last:

| finish | tin | low | subtree (C, S) | parent (tin) | bridge? | score |
|---|---|---|---|---|---|---|
| 4 | 4 | 2 (back edge to 3) | (0, 1) | 5 (3) | 2 > 3? no | |
| 5 | 3 | 2 | (1, 1) | 3 (2) | 2 > 2? no | |
| 3 | 2 | 2 | (1, 2) | 2 (1) | 2 > 1? **yes**, cable 3 | 1·(2−2) + 2·(3−1) = **4** |
| 1 | 5 | 0 (back edge to 0) | (1, 0) | 2 (1) | 0 > 1? no | |
| 2 | 1 | 0 (via child 1) | (2, 2) | 0 (0) | 0 > 0? no | |

Result: `{ pairs: 4, cable: 3 }`.

## 4. Brute force
Cut each cable in turn, label the components, and count stranded pairs directly.

```ts
type Cut = { pairs: number; cable: number };

function worstCableCutBrute(n: number, kinds: string, cables: number[][]): Cut {
  let best = 0, bestCable = -1;
  for (let cut = 0; cut < cables.length; cut++) {
    const adj: number[][] = Array.from({ length: n }, () => []);
    cables.forEach(([a, b], e) => {
      if (e !== cut) { adj[a].push(b); adj[b].push(a); }
    });
    const comp = new Array(n).fill(-1);
    let id = 0;
    for (let s = 0; s < n; s++) {
      if (comp[s] !== -1) continue;
      const st = [s];
      comp[s] = id;
      while (st.length) {
        const u = st.pop()!;
        for (const v of adj[u]) if (comp[v] === -1) { comp[v] = id; st.push(v); }
      }
      id++;
    }
    let pairs = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (kinds[i] === 'C' && kinds[j] === 'S' && comp[i] !== comp[j]) pairs++;
    }
    if (pairs > best) { best = pairs; bestCable = cut; }
  }
  return { pairs: best, cable: bestCable };
}
```
**Time:** O(m · (n² + m)) · **Space:** O(n + m). Scanning cables in index order with a strict `>` gives the smallest index on ties for free.

## 5. Optimal
```ts
type Cut = { pairs: number; cable: number };

function worstCableCut(n: number, kinds: string, cables: number[][]): Cut {
  const m = cables.length;
  // Adjacency as linked lists; half-edge h belongs to cable h >> 1.
  const head = new Int32Array(n).fill(-1), nxt = new Int32Array(2 * m), to = new Int32Array(2 * m);
  for (let e = 0; e < m; e++) {
    const [a, b] = cables[e];
    to[2 * e] = b; nxt[2 * e] = head[a]; head[a] = 2 * e;
    to[2 * e + 1] = a; nxt[2 * e + 1] = head[b]; head[b] = 2 * e + 1;
  }
  let totalC = 0, totalS = 0;
  for (const k of kinds) {
    if (k === 'C') totalC++;
    else if (k === 'S') totalS++;
  }
  const tin = new Int32Array(n).fill(-1), low = new Int32Array(n);
  const subC = new Int32Array(n), subS = new Int32Array(n);
  const parentEdge = new Int32Array(n).fill(-1);
  const it = new Int32Array(n); // next half-edge to scan per vertex
  const stack = new Int32Array(n);
  let best = 0, bestCable = -1, timer = 0, sp = 0;

  const discover = (v: number): void => {
    tin[v] = low[v] = timer++;
    it[v] = head[v];
    subC[v] = kinds[v] === 'C' ? 1 : 0;
    subS[v] = kinds[v] === 'S' ? 1 : 0;
    stack[sp++] = v;
  };
  discover(0);
  while (sp > 0) {
    const u = stack[sp - 1];
    const h = it[u];
    if (h !== -1) {
      it[u] = nxt[h];
      if ((h >> 1) === parentEdge[u]) continue; // skip only the cable we came in by
      const v = to[h];
      if (tin[v] === -1) {
        parentEdge[v] = h >> 1;
        discover(v);
      } else {
        low[u] = Math.min(low[u], tin[v]); // back edge (or parallel cable)
      }
      continue;
    }
    sp--; // u is finished
    if (sp === 0) break;
    const p = stack[sp - 1];
    low[p] = Math.min(low[p], low[u]);
    subC[p] += subC[u];
    subS[p] += subS[u];
    if (low[u] > tin[p]) { // cable parentEdge[u] is a bridge
      const c = subC[u], s = subS[u];
      const pairs = c * (totalS - s) + s * (totalC - c);
      const e = parentEdge[u];
      if (pairs > best || (pairs === best && pairs > 0 && e < bestCable)) {
        best = pairs;
        bestCable = e;
      }
    }
  }
  return { pairs: best, cable: bestCable };
}
```
**Time:** O(n + m) · **Space:** O(n + m).

## 6. Edge cases checklist
- [ ] No bridges (every cable on a cycle) → `{ 0, -1 }`
- [ ] Parallel cables: a doubled link is **not** a bridge; skip by edge id, not by parent vertex
- [ ] A bridge that strands nobody (e.g. it isolates a router, or all servers stay on one side with all clients) scores 0 and must not set `cable`
- [ ] Ties: equal scores → smallest cable index, regardless of DFS order (example 4)
- [ ] No clients or no servers at all → `{ 0, -1 }`
- [ ] A path of `10^5` machines: recursion depth `10^5` crashes a recursive DFS in JS; the explicit stack handles it
- [ ] Magnitudes: at most `(n/2)² = 2.5·10^9` pairs, exact in a double; in Java use `long`

## Follow-ups
- **Cut a machine instead of a cable:** articulation points. Removing `u` splits the rest into pieces: each child `v` with `low[v] ≥ tin[u]` is its own piece, and everything else is one more piece. With `C'`, `S'` the totals excluding `u`, the stranded pairs are `C'·S' − Σ cᵢ·sᵢ` over the pieces. Same DFS, same `low` values.
- **Count all pairs (any two machines) instead of client–server:** score is `size·(n − size)`.
- **Cables arrive online and you report the worst cut after each:** maintain 2-edge-connected components with union-find over a bridge forest; mention the incremental bridge-tree technique.
- **The attacker cuts two cables:** give each non-tree edge a random 64-bit label and each tree edge the XOR of the labels of non-tree edges covering it. A tree edge with label 0 is a bridge, and two tree edges with equal labels form a 2-edge cut. A good discussion, not a 45-minute implementation.
