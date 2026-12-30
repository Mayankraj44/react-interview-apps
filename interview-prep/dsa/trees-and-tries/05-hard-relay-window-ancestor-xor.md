# 05 · Relay Window: Max XOR with an Ancestor Between `lo` and `hi` Hops Up (Hard)

> **Pattern:** iterative DFS keeping a sliding window over the root path + a binary trie with counts (insert/remove with undo on exit) · **Target time:** 40–45 min · **Related:** [03 Channel Isolation](03-medium-channel-isolation-live.md), [Coupon Checkout](../arrays/04-medium-coupon-checkout-run.md)
>
> Original problem written for this repo. The closest well-known problem is "maximum genetic difference query", where any ancestor qualifies. The twist: only ancestors whose distance falls inside a window `[lo, hi]` count. The trie therefore has to hold a **sliding window of the root path**: one insert and one removal per step down, both undone on the way back up.

## 1. Problem
A rural radio network is a tree of relay towers rooted at the hub. Tower `v` has a 30-bit frequency code `code[v]`. A tower can only lock onto an **upstream** tower (an ancestor) between `lo` and `hi` hops away. Closer towers saturate its receiver, and farther ones are too weak. The link quality between `v` and an eligible ancestor `u` is `code[u] XOR code[v]`.

For every tower `v`, return the best link quality over all ancestors `u` with `lo ≤ dist(u, v) ≤ hi`, or `-1` if there is none.

**Input format:** `parent[v]` is the parent of tower `v`, and exactly one tower (the hub) has `parent = −1`. `parent[v] < v` is not guaranteed.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `parent = [-1,0,0,1,1,2], code = [5,1,6,3,7,2], lo = 1, hi = 2` | `[-1,4,3,6,6,7]` | Tower 3 (ancestors 1 and 0): `max(3^1, 3^5) = 6`. Tower 5 (ancestors 2 and 0): `max(2^6, 2^5) = 7` |
| same tree, `lo = 2, hi = 2` | `[-1,-1,-1,6,2,7]` | Only grandparents count. Tower 4: `7^5 = 2` |
| `parent = [-1,0,1,2,3], code = [6,1,2,4,9], lo = 2, hi = 3` | `[-1,-1,4,5,11]` | Tower 4 sees depths 1–2 (codes 1, 2): `max(9^1, 9^2) = 11`. The hub's `9^6 = 15` is 4 hops away, which is too far |
| `parent = [-1], code = [3], lo = 1, hi = 1` | `[-1]` | The hub has no ancestors |

### Constraints
- `1 <= n <= 10^5` (the tree may be a single path of depth `10^5`)
- `0 <= code[v] < 2^30`
- `1 <= lo <= hi <= n`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

During a DFS, the ancestors of the current node are exactly the root path, a stack indexed by depth. For a node at depth `h`, which depths are eligible? How does that set change when you step from a parent to a child?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

At depth `h` the eligible depths are `[h − hi, h − lo]` (clipped at 0), a window that slides by one per level. Stepping down to depth `h` adds `path[h − lo]` and drops `path[h − hi − 1]`. Keep the window's codes in a **binary trie with counts**: "max XOR with `x`" is the usual greedy descent, and removing is just a count decrement.
</details>

<details><summary>Hint 3 — Approach</summary>

Iterative DFS with enter/exit events. **Enter** `v` at depth `h`: set `path[h] = v`, insert `code[path[h−lo]]` if `h ≥ lo`, remove `code[path[h−hi−1]]` if `h ≥ hi+1`, then query if the window is non-empty. **Exit** `v`: do the exact opposite, so the parent's window is restored before the next sibling starts.
</details>

## 3. Intuition & step-by-step
The plain version (any ancestor) is a classic. DFS down, insert each node into a trie on entry, remove it on exit, and the trie always holds exactly the root path. The window version keeps that discipline but shifts which root-path entries are in the trie:

```
window(h) = { path[d] : max(0, h − hi) ≤ d ≤ h − lo }
window(h) = window(h − 1) + path[h − lo] − path[h − hi − 1]
```

Each step changes at most two trie entries, and the exit undoes the same two. While `v`'s subtree is being explored, `path[0..h]` doesn't change (descendants only write deeper slots), so the exit sees the same `path[h − lo]` and `path[h − hi − 1]` as the entry did.

Codes repeat, so the trie stores **counts**. A child with count 0 is treated as absent during the greedy query.

1. Build child lists (head/next arrays) and find the root.
2. Push the root. On popping `v ≥ 0` (enter): apply the window changes for depth `h`, query, push the exit marker `~v`, then push the children with `depth = h + 1`.
3. On popping `~v` (exit): re-insert `path[h−hi−1]` and remove `path[h−lo]`.
4. Query: from bit 29 down, prefer the child with the opposite bit if its count is positive.

**Dry run** (example 3: the chain `0–1–2–3–4`, `code = [6,1,2,4,9]`, `lo = 2, hi = 3`):

| v | h | insert `path[h−2]` | remove `path[h−4]` | window codes | query `code[v]` | answer |
|---|---|---|---|---|---|---|
| 0 | 0 | — | — | {} | — | −1 |
| 1 | 1 | — | — | {} | — | −1 |
| 2 | 2 | 6 (tower 0) | — | {6} | 2 ^ 6 | **4** |
| 3 | 3 | 1 (tower 1) | — | {6,1} | max(4^6, 4^1) = max(2, 5) | **5** |
| 4 | 4 | 2 (tower 2) | 6 (tower 0) | {1,2} | max(9^1, 9^2) = max(8, 11) | **11** |

The exits run in the order 4, 3, 2, 1, 0, and each one reverses its row. On a branching tree, that reversal is what hands a sibling the correct window.

## 4. Brute force
```ts
function relayWindowBrute(parent: number[], code: number[], lo: number, hi: number): number[] {
  return code.map((cv, v) => {
    let best = -1;
    let u = parent[v];
    for (let d = 1; u !== -1 && d <= hi; d++, u = parent[u]) {
      if (d >= lo) best = Math.max(best, cv ^ code[u]);
    }
    return best;
  });
}
```
**Time:** O(n · min(hi, depth)), which is O(n²) on a path · **Space:** O(1) extra.

## 5. Optimal
```ts
const BITS = 30;

function relayWindow(parent: number[], code: number[], lo: number, hi: number): number[] {
  const n = parent.length;
  const head = new Int32Array(n).fill(-1);
  const nxt = new Int32Array(n);
  let root = -1;
  for (let v = 0; v < n; v++) {
    if (parent[v] === -1) root = v;
    else { nxt[v] = head[parent[v]]; head[parent[v]] = v; }
  }

  // Binary trie with counts over at most n distinct codes.
  const maxNodes = 1 + n * BITS;
  const ch = new Int32Array(2 * maxNodes); // 0 = no child (node 0 is the root)
  const cnt = new Int32Array(maxNodes);
  let size = 1;
  let live = 0;
  const update = (x: number, delta: number): void => {
    live += delta;
    let node = 0;
    for (let b = BITS - 1; b >= 0; b--) {
      const slot = 2 * node + ((x >>> b) & 1);
      if (ch[slot] === 0) ch[slot] = size++;
      node = ch[slot];
      cnt[node] += delta;
    }
  };
  const query = (x: number): number => { // requires live > 0
    let node = 0;
    let res = 0;
    for (let b = BITS - 1; b >= 0; b--) {
      const want = ((x >>> b) & 1) ^ 1;
      const c = ch[2 * node + want];
      if (c !== 0 && cnt[c] > 0) { res |= 1 << b; node = c; }
      else node = ch[2 * node + (want ^ 1)];
    }
    return res;
  };

  const ans = new Array<number>(n).fill(-1);
  const path = new Int32Array(n); // path[d] = ancestor at depth d of the current node
  const depth = new Int32Array(n);
  const stack: number[] = [root];
  while (stack.length > 0) {
    const s = stack.pop()!;
    if (s >= 0) { // enter
      const v = s;
      const h = depth[v];
      path[h] = v;
      if (h - lo >= 0) update(code[path[h - lo]], 1);
      if (h - hi - 1 >= 0) update(code[path[h - hi - 1]], -1);
      if (live > 0) ans[v] = query(code[v]);
      stack.push(~v);
      for (let c = head[v]; c !== -1; c = nxt[c]) { depth[c] = h + 1; stack.push(c); }
    } else { // exit: undo exactly what enter did
      const v = ~s;
      const h = depth[v];
      if (h - hi - 1 >= 0) update(code[path[h - hi - 1]], 1);
      if (h - lo >= 0) update(code[path[h - lo]], -1);
    }
  }
  return ans;
}
```
**Time:** O(n · 30): each node does at most 4 trie updates and 1 query · **Space:** O(n · 30) trie nodes, about 3·10^6 for `n = 10^5`, which is roughly 36 MB of `Int32Array`. The DFS is iterative, so a path of depth 10^5 is safe.

## 6. Edge cases checklist
- [ ] Root, or any node with `depth < lo` → `-1` (the window is empty and `live = 0`, so the query is never called)
- [ ] `hi ≥ depth`: the removal never fires and the window is "every ancestor at least `lo` up"
- [ ] `lo = hi`: a single ancestor; the window holds at most one code
- [ ] Duplicate codes on the root path: counts, not flags. Removing one copy keeps the other
- [ ] Siblings: forgetting the undo on exit leaks one subtree's window into the next sibling (example 1 catches this: towers 3/4 vs 5)
- [ ] `parent[v] > v` and the root not being tower 0: handled by building child lists and finding the `−1` entry
- [ ] Depth-10^5 path: recursion would overflow the stack; the explicit stack doesn't

## Follow-ups
- **Window by distance in metres (weighted edges):** the eligible ancestors are still a contiguous slice of the root path, found by binary search on prefix distances, but one step can now move the window by many entries. Swap the add/undo trie for a **persistent trie** over the root path: version `v` = version `parent(v)` + `code[v]`, with every trie node storing the **deepest** depth inserted into it. Then query version `path[b]` while only following nodes whose stored depth is at least `a`.
- **Per-node query value `x` instead of `code[v]`:** attach the queries to their nodes and answer them on entry; nothing else changes.
- **Minimum XOR instead:** the same trie; prefer the **matching** bit.
- **Descendants instead of ancestors (`lo ≤ depth difference ≤ hi` below `v`):** this is no longer a stack window. Use an Euler tour plus offline sweeps, or small-to-large merging of depth-bucketed tries, and discuss the trade-offs before coding.
