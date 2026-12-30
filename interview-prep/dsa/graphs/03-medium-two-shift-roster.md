# 03 · Two-Shift Roster: Accept Pairing Requests Until They Contradict (Medium)

> **Pattern:** union-find with parity (each node stores "same / opposite as my root") · **Target time:** 25 min · **Related:** [02 Release Train](02-medium-release-train-critical-tasks.md), [05 Cable Cut](05-hard-cable-cut-client-server.md)
>
> Original problem written for this repo. The closest well-known problem is "Possible Bipartition" (can a graph be 2-coloured?); the twist is that constraints arrive **online**, come in two kinds ("same shift" and "different shift"), contradictory ones are skipped rather than fatal, and you must also **count** the valid rosters.

## 1. Problem
A clinic has `n` nurses and two shifts, Day and Night. Every nurse works exactly one shift. Requests arrive in order; request `i` is `[a, b, diff]`:

- `diff = 0`: nurses `a` and `b` want the **same** shift (they carpool)
- `diff = 1`: nurses `a` and `b` must be on **different** shifts (they cover each other's on-call)

The scheduler processes requests in order. A request is **accepted** if there is still at least one roster satisfying it together with every previously accepted request; otherwise it is **rejected** and ignored from then on.

Return `{ rejected, ways }`: the indices of rejected requests in increasing order, and the number of rosters (assignments of Day/Night to all `n` nurses) that satisfy all accepted requests, modulo `10^9 + 7`.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `n = 4, requests = [[0,1,1],[1,2,1],[0,2,1],[2,3,0],[0,2,0]]` | `{ rejected: [2], ways: 2 }` | 0≠1 and 1≠2 force 0=2, so request 2 (0≠2) is rejected. Request 4 (0=2) is already implied. One group {0,1,2,3}: 2 rosters |
| `n = 3, requests = [[0,1,0],[1,2,0],[0,2,1]]` | `{ rejected: [2], ways: 2 }` | 0=1=2, so 0≠2 is impossible |
| `n = 2, requests = [[1,1,1],[0,0,0]]` | `{ rejected: [0], ways: 4 }` | A nurse can't be on a different shift from herself. `[0,0,0]` is trivially fine. Two free nurses: 4 rosters |
| `n = 3, requests = []` | `{ rejected: [], ways: 8 }` | 2³ |

### Constraints
- `1 <= n <= 2 · 10^5`, `0 <= requests.length <= 2 · 10^5`
- `0 <= a, b < n` (`a == b` allowed), `diff ∈ {0, 1}`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Once two nurses are linked by a chain of requests, their relationship is fixed: same or different. What determines it? And how many rosters does one linked group allow?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Along a chain, the relationship is the **XOR** of the `diff` bits. Keep a union-find where each node stores `parity[x]` = "is `x` on the opposite shift from its parent?". Then `x`'s relation to its root is the XOR along the path. A group has exactly 2 rosters (pick the root's shift), so `ways = 2^(#groups)`.
</details>

<details><summary>Hint 3 — Approach</summary>

For `[a, b, diff]`: find roots `ra, rb` and parities `pa, pb` to them. Same root: accept iff `pa ⊕ pb == diff`. Different roots: attach `rb` under `ra` with `parity[rb] = pa ⊕ pb ⊕ diff`, and decrement the group count. Path compression must update parities to "relative to the root".
</details>

## 3. Intuition & step-by-step
**Groups.** Think of a graph with an edge per accepted request, labelled by `diff`. Inside a connected component, fixing one nurse's shift fixes everyone's (walk the edges, flipping on `diff = 1`). The component is consistent iff every cycle has an even number of `1` labels, i.e. any two paths between `a` and `b` have the same XOR. So a component has exactly 2 valid rosters, and components are independent: `ways = 2^components`.

**Online check.** When request `[a, b, diff]` arrives:
- `a`, `b` in different components: any `diff` is fine. Merging can't create a cycle, so accept and merge.
- Same component: the relation `a ⊕ b` is already forced; accept iff it equals `diff`.

**Parity union-find.** Store `parity[x]` relative to `parent[x]`. Then `rel(x) = parity` XORed along the path to the root. To merge roots `ra`, `rb` so that `rel(a) ⊕ rel(b) = diff` afterwards: `rel(b)` becomes `pb ⊕ parity[rb]`, so we need `pa ⊕ pb ⊕ parity[rb] = diff`, i.e. `parity[rb] = pa ⊕ pb ⊕ diff`.

1. `parent[i] = i`, `parity[i] = 0`, `components = n`.
2. For each request: `find(a)`, `find(b)` (these compress paths and leave `parity[x]` relative to the root).
3. Same root: if `pa ⊕ pb ≠ diff`, push `i` to `rejected`. Different roots: union by size, set the parity of the attached root, `components--`.
4. `ways = 2^components mod 10^9+7`.

**Dry run** (example 1, `n = 4`):

| i | request | roots / parities before | decision | effect |
|---|---|---|---|---|
| 0 | 0≠1 | r(0)=0 p0, r(1)=1 p0 | merge | parent[1]=0, parity[1]=0⊕0⊕1=1; comps 3 |
| 1 | 1≠2 | r(1)=0 p1, r(2)=2 p0 | merge | parent[2]=0, parity[2]=1⊕0⊕1=0; comps 2 |
| 2 | 0≠2 | r=0 for both, p0=0, p2=0 | 0⊕0=0 ≠ 1 | **rejected** |
| 3 | 2=3 | r(2)=0 p0, r(3)=3 p0 | merge | parent[3]=0, parity[3]=0⊕0⊕0=0; comps 1 |
| 4 | 0=2 | same root, 0⊕0=0 = 0 | accept | nothing |

`ways = 2^1 = 2`.

## 4. Brute force
Keep the accepted requests as a labelled graph. For each new request, tentatively add it and 2-colour the whole graph from scratch.

```ts
type Roster = { rejected: number[]; ways: number };

function twoShiftRosterBrute(n: number, requests: number[][]): Roster {
  const accepted: number[][] = [];
  const rejected: number[] = [];
  const components = (edges: number[][]): number => { // -1 if inconsistent
    const adj: number[][][] = Array.from({ length: n }, () => []);
    for (const [a, b, d] of edges) { adj[a].push([b, d]); adj[b].push([a, d]); }
    const col = new Array(n).fill(-1);
    let comps = 0;
    for (let s = 0; s < n; s++) {
      if (col[s] !== -1) continue;
      comps++;
      col[s] = 0;
      const stack = [s];
      while (stack.length) {
        const u = stack.pop()!;
        for (const [v, d] of adj[u]) {
          if (col[v] === -1) { col[v] = col[u] ^ d; stack.push(v); }
          else if (col[v] !== (col[u] ^ d)) return -1;
        }
      }
    }
    return comps;
  };
  for (let i = 0; i < requests.length; i++) {
    accepted.push(requests[i]);
    if (components(accepted) === -1) { accepted.pop(); rejected.push(i); }
  }
  const comps = components(accepted);
  let ways = 1n;
  for (let i = 0; i < comps; i++) ways = (ways * 2n) % 1_000_000_007n;
  return { rejected, ways: Number(ways) };
}
```
**Time:** O(q · (n + q)) · **Space:** O(n + q). Each check redoes work for components the new request doesn't touch; union-find keeps the answer incrementally.

## 5. Optimal
```ts
type Roster = { rejected: number[]; ways: number };

function twoShiftRoster(n: number, requests: number[][]): Roster {
  const MOD = 1_000_000_007;
  const parent = new Int32Array(n);
  const parity = new Uint8Array(n); // 1 = opposite shift from parent
  const size = new Int32Array(n).fill(1);
  for (let i = 0; i < n; i++) parent[i] = i;

  // Returns the root; afterwards parity[x] is relative to the root (path compressed).
  const find = (x: number): number => {
    let root = x, p = 0;
    while (parent[root] !== root) { p ^= parity[root]; root = parent[root]; }
    // p = parity of x relative to root; rewrite the path top-down from x
    while (parent[x] !== root) {
      const nx = parent[x], px = parity[x];
      parent[x] = root;
      parity[x] = p;
      p ^= px; // parity of nx relative to root
      x = nx;
    }
    return root;
  };

  let components = n;
  const rejected: number[] = [];
  for (let i = 0; i < requests.length; i++) {
    const [a, b, diff] = requests[i];
    let ra = find(a), rb = find(b);
    const pa = a === ra ? 0 : parity[a];
    const pb = b === rb ? 0 : parity[b];
    if (ra === rb) {
      if ((pa ^ pb) !== diff) rejected.push(i);
      continue;
    }
    if (size[ra] < size[rb]) { const t = ra; ra = rb; rb = t; }
    parent[rb] = ra;
    parity[rb] = pa ^ pb ^ diff; // symmetric in a and b, so the swap is safe
    size[ra] += size[rb];
    components--;
  }
  let ways = 1;
  for (let i = 0; i < components; i++) ways = (ways * 2) % MOD;
  return { rejected, ways };
}
```
**Time:** O((n + q) · α(n)) · **Space:** O(n).

## 6. Edge cases checklist
- [ ] Self request `[a, a, 1]` → rejected; `[a, a, 0]` → accepted, no effect
- [ ] A request already implied by earlier ones → accepted, `ways` unchanged
- [ ] A rejected request must **not** be merged; later requests are judged without it
- [ ] No requests → `ways = 2^n mod p` (compute by repeated doubling or fast power; `2^n` overflows a double for `n ≥ 1024`)
- [ ] Path compression must rewrite parities relative to the **root**, not just re-point parents, or later checks read stale parities
- [ ] Union by size swaps `ra`/`rb`: safe because `pa ⊕ pb ⊕ diff` is symmetric
- [ ] Deep chains: the iterative `find` avoids recursion-depth limits at `n = 2·10^5`

## Follow-ups
- **Three shifts, requests "b's shift is a's shift + k (mod 3)":** the same structure with `parity` replaced by an offset mod 3 (weighted union-find).
- **Return the first contradiction and stop:** return the first index pushed to `rejected`.
- **Undo the last accepted request (rollback):** drop path compression, keep union by size, and store a stack of merges; each undo is O(1).
- **Requests can expire (offline, with deletions):** segment tree over time + rollback union-find, O(q log q · log n).
