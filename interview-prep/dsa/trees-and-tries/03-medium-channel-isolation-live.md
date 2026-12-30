# 03 · Channel Isolation: Best Free Channel Under Live Joins and Leaves (Medium)

> **Pattern:** binary (bitwise) trie with counts + a DP value stored at every node, repaired along one root path per update · **Target time:** 25–30 min · **Related:** [05 Relay Window](05-hard-relay-window-ancestor-xor.md), [01 Picker Scanner Keystrokes](01-medium-scanner-autofill-keystrokes.md)
>
> Original problem written for this repo. The closest well-known problems are "maximum XOR of two numbers in an array" and "choose `x` to minimise the maximum XOR". The twist: you **maximise the minimum** XOR, and the set changes after every event, so the trie must keep its answer up to date instead of recomputing it.

## 1. Problem
A building's mesh network gives every access point a channel id in `[0, 2^B)`. The interference distance between ids `a` and `x` is `a XOR x` (bigger means quieter). For the current multiset `S` of active ids, the **isolation score** is the best that a newly added access point could get:

```
score(S) = max over x in [0, 2^B) of ( min over a in S of (a XOR x) )
```

You receive `events` in order. `["+", v]` means an access point with id `v` joins. `["-", v]` means one access point with id `v` leaves (it is guaranteed to be active). Ids may repeat: `S` is a multiset. After every event, output `score(S)`, or `-1` if `S` is empty.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `B = 3`, `[["+",1],["+",6],["+",7],["-",1],["-",6],["-",7]]` | `[7,3,3,6,7,-1]` | `{1}`: `x = 6` gives `7`. `{1,6}`: `x = 2` gives `min(3,4) = 3`. `{6,7}`: `x = 0` gives `min(6,7) = 6` |
| `B = 2`, `[["+",0],["+",3]]` | `[3,1]` | `{0,3}`: every `x` is within XOR 1 of `0` or `3` |
| `B = 2`, `[["+",2],["+",2],["-",2]]` | `[3,3,3]` | A copy of `2` is still active after one leaves |
| `B = 1`, `[["+",0],["+",1]]` | `[1,0]` | Once every id is taken, the best `x` collides with one of them |

### Constraints
- `1 <= B <= 30`
- `1 <= events.length <= 10^5`, `0 <= v < 2^B`
- Every `"-"` refers to an id that is currently active

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Fix `x`. Insert `S` into a binary trie from the top bit down. At a node where both children are non-empty, which child holds the `a` that minimises `a XOR x`? At a node with only one non-empty child, what should `x` do with that bit?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Let `f(u)` be the best score using only the bits below node `u`, over the ids in `u`'s subtree. Suppose `u` splits on bit `k`.
- **Both children non-empty:** whatever `x` picks for bit `k`, the closest `a` lies in the child that matches `x`'s bit (that bit costs `0`). So `f(u) = max(f(c0), f(c1))`.
- **One child non-empty:** `x` takes the opposite bit, so every `a` pays `2^k`. `f(u) = 2^k + f(child)`.
- **Leaf:** `f = 0`.
</details>

<details><summary>Hint 3 — Approach</summary>

Keep counts in the trie, so a child with count 0 counts as empty. An event changes counts only on its `B + 1` path nodes, and `f(u)` depends only on `u`'s children. So recompute `f` bottom-up along that path. The answer is `f(root)`.
</details>

## 3. Intuition & step-by-step
For one fixed `x`, the closest id is found by greedy descent: follow `x`'s bit whenever that child exists. To **choose** `x` as well, note that `x`'s choices at different levels only interact through the node you land in.

- At a two-child node, `x` can't avoid a `0` at this bit, but it decides which subtree it competes against, so take the better one.
- At a one-child node, `x` can force a `1` at this bit against **every** remaining id, and it always should, since `2^k` beats any sum of lower bits.

That gives `f` above. It is a DP on the trie that depends only on children, so updates are cheap: an insert or delete touches one root-to-leaf path and only those `f` values change.

1. Allocate at most `1 + events·B` nodes: `child[2u + bit]`, `cnt[u]`, `f[u]`.
2. For each event, walk the bits of `v` from the top, creating nodes if needed, adding `±1` to `cnt` along the path, and remembering the path.
3. From depth `B − 1` back up to the root: recompute `f[u]` from which children have `cnt > 0`.
4. Output `cnt[root] > 0 ? f[root] : −1`.

**Dry run** (`B = 3`, example 1). `f0` and `f1` are the subtrees under top bit 0 and top bit 1:

| event | live `S` | `f0` (ids `0xx`) | `f1` (ids `1xx`) | root rule | output |
|---|---|---|---|---|---|
| `+1` | {1} | `{01}`: 2 + 1 = 3 | empty | one child: 4 + 3 | **7** |
| `+6` | {1,6} | 3 | `{10}`: 2 + 1 = 3 | both: max(3, 3) | **3** |
| `+7` | {1,6,7} | 3 | `{10,11}`: 2 + max(0,0) = 2 | both: max(3, 2) | **3** |
| `−1` | {6,7} | empty | 2 | one child: 4 + 2 | **6** |
| `−6` | {7} | empty | `{11}`: 2 + 1 = 3 | one child: 4 + 3 | **7** |
| `−7` | {} | empty | empty | — | **−1** |

## 4. Brute force
```ts
function channelIsolationBrute(B: number, events: [string, number][]): number[] {
  const live = new Map<number, number>();
  const out: number[] = [];
  for (const [op, v] of events) {
    live.set(v, (live.get(v) ?? 0) + (op === "+" ? 1 : -1));
    if (live.get(v) === 0) live.delete(v);
    if (live.size === 0) {
      out.push(-1);
      continue;
    }
    let best = 0;
    for (let x = 0; x < 2 ** B; x++) {
      let m = Infinity;
      for (const a of live.keys()) m = Math.min(m, x ^ a);
      best = Math.max(best, m);
    }
    out.push(best);
  }
  return out;
}
```
**Time:** O(q · 2^B · |S|), only usable for tiny `B` · **Space:** O(|S|).

## 5. Optimal
```ts
function channelIsolation(B: number, events: [string, number][]): number[] {
  const maxNodes = 1 + events.length * B;
  const child = new Int32Array(2 * maxNodes); // 0 = no child (node 0 is the root, never a child)
  const cnt = new Int32Array(maxNodes);
  const f = new Int32Array(maxNodes); // best score using the bits below this node
  const path = new Int32Array(B + 1);
  let size = 1;
  const out: number[] = [];
  for (const [op, v] of events) {
    const delta = op === "+" ? 1 : -1;
    let node = 0;
    cnt[0] += delta;
    for (let d = 0; d < B; d++) {
      const bit = (v >>> (B - 1 - d)) & 1;
      let next = child[2 * node + bit];
      if (next === 0) {
        next = size++;
        child[2 * node + bit] = next;
      }
      node = next;
      cnt[node] += delta;
      path[d + 1] = node;
    }
    for (let d = B - 1; d >= 0; d--) { // leaves (depth B) keep f = 0
      const u = path[d];
      const c0 = child[2 * u];
      const c1 = child[2 * u + 1];
      const has0 = c0 !== 0 && cnt[c0] > 0;
      const has1 = c1 !== 0 && cnt[c1] > 0;
      const bitVal = 1 << (B - 1 - d); // B <= 30, so this fits in int32
      if (has0 && has1) f[u] = Math.max(f[c0], f[c1]);
      else if (has0) f[u] = bitVal + f[c0];
      else if (has1) f[u] = bitVal + f[c1];
      else f[u] = 0;
    }
    out.push(cnt[0] > 0 ? f[0] : -1);
  }
  return out;
}
```
**Time:** O(q · B) · **Space:** O(q · B) nodes: at most 3·10^6 for `q = 10^5`, `B = 30`, which is about 48 MB of typed arrays. (`path[0]` stays `0`, the root.)

## 6. Edge cases checklist
- [ ] Empty set after a removal → `-1`, and a later `+` must work again (nodes are reused, with counts back above 0)
- [ ] Duplicate ids: counts, not booleans. Removing one copy keeps the id active
- [ ] Node with a child whose count dropped to 0: treat it as missing, otherwise you would take the `max` branch wrongly
- [ ] Every id in `[0, 2^B)` active → `0`
- [ ] Single active id → `2^B − 1` (take `x = ~v`)
- [ ] `B = 30`: `1 << 29` is the largest bit value; the `f` values stay below `2^30`

## Follow-ups
- **Also return the smallest optimal `x`:** at a two-child node, pick the child with the larger `f`, taking bit 0 on ties. At a one-child node, set the opposite bit. That is O(B) per query.
- **Minimise the maximum XOR instead** (the classic dual): both children gives `2^k + min(f(c0), f(c1))`, and one child gives `f(child)`.
- **`x` restricted to `[0, M]`:** add a tight/free flag to the descent. With the flag "free", reuse `f`. With "tight", you can only follow `M`'s bits, so the walk is O(B) per query.
- **Ids must also avoid a banned set of `x` values:** the banned values live in a second trie. The descent now needs "is there a non-banned `x` in this `x`-subtree", which turns the DP into a joint walk of both tries. Talk through the state space before you code it.
