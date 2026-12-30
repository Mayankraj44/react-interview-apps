# 02 · Ridge Trail: Longest Single-Summit Path in a Binary Tree (Medium)

> **Pattern:** bottom-up tree DP with two chain types per node (falling chain, rise-then-fall chain) · **Target time:** 25–30 min · **Related:** [04 Pump Station Placement](04-hard-pump-station-bottleneck-pressure.md), [05 Relay Window](05-hard-relay-window-ancestor-xor.md)
>
> Original problem written for this repo. The closest well-known problems are "binary tree maximum path sum" and "longest consecutive sequence II" (a path that is +1/−1 consecutive). The twist: elevations may change by any amount, the path must rise and then fall, and the summit may sit anywhere on the path, not only at its top-most node.

## 1. Problem
A park's trail network is a binary tree. Each node is a waypoint with an integer elevation `val`, and each tree edge is a trail segment. A **ridge trail** is a simple path `x1, x2, …, xk` (`k ≥ 1`) whose elevations go **strictly up, then strictly down**: there is some summit index `p` with

```
val(x1) < … < val(xp)   and   val(xp) > … > val(xk)
```

Either side may be empty, so purely rising or purely falling paths count, and so does a single waypoint. Equal neighbouring elevations are never allowed. Return the number of waypoints on the longest ridge trail.

**Input format:** the root of a binary tree of `TreeNode { val, left, right }`. The examples use LeetCode-style level order (`null` = missing child), built with `fromLevelOrder` below.

### Examples
| Input (level order) | Output | Explanation |
|---|---|---|
| `[5,3,8,1,4,7,2]` | `5` | `1 → 3 → 5 → 8 → 7` (or `… 8 → 2`); no simple path here has 6 nodes |
| `[4,2,6,1,null,7,null,null,null,5]` | `6` | `1 → 2 → 4 → 6 → 7 → 5`: the summit `7` is **below** the path's top node `4` |
| `[1,5,6]` | `2` | `5 → 1 → 6` dips and then climbs, which is not allowed |
| `[3,3,3]` | `1` | Equal elevations break every trail |
| `[1,null,2,null,3]` | `3` | A purely rising trail counts |

### Constraints
- `1 <= n <= 10^5` (the tree can be a single path of depth `10^5`)
- `-10^9 <= val <= 10^9`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Every path has a unique top-most node (the one nearest the root). Fix that node `v`. The path is two downward chains glued at `v`. What must each chain look like for the whole thing to rise and then fall?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Reading the path from one end, through `v`, to the other end: the half read **up into** `v` must be strictly rising, so seen from `v` going down it is strictly **falling**. The half going **down out of** `v` must rise and then fall. (Or the same with the two sides swapped.) So each node needs two numbers:
- `dec[v]`: longest downward chain from `v` with strictly falling values
- `mtn[v]`: longest downward chain from `v` that rises then falls
</details>

<details><summary>Hint 3 — Approach</summary>

For a child `c` of `v`: if `c.val < v.val`, it extends both `dec` and `mtn` by `dec[c]` (once you have gone down, you must keep going down). If `c.val > v.val`, it extends only `mtn`, by `mtn[c]`. Equal values extend nothing. The best path topped at `v` is `1 + dec-via-one-child + mtn-via-the-other`. Process nodes children-first: BFS order reversed, no recursion.
</details>

## 3. Intuition & step-by-step
In the "max path sum" family you split each path at its top-most node into two downward arms. Here the arms are not symmetric. Write the path as `reverse(armA), v, armB`:

- **Summit at `v` or inside `armB`:** `reverse(armA), v` must rise, so `armA` read downward from `v` strictly falls. `v, armB` must rise then fall.
- **Summit inside `armA`:** mirror image. `armB` falls and `armA` rises then falls.

So per child `c` you need the best falling arm and the best rise-then-fall arm that start with the edge `v → c`:

| relation | falling arm `d` | rise-then-fall arm `m` |
|---|---|---|
| `c.val < v.val` | `dec[c]` | `dec[c]` (the walk is already falling) |
| `c.val > v.val` | `0` (not allowed) | `mtn[c]` |
| `c.val = v.val` | `0` | `0` |

Then `dec[v] = 1 + max(dL, dR)`, `mtn[v] = 1 + max(mL, mR)`, and the candidate answer at `v` is `1 + max(dL + mR, dR + mL)`. With one arm empty this covers one-sided paths too.

1. BFS from the root into an array, recording each node's left and right child index.
2. Walk the array **backwards**, so children come before parents. Compute `dL, mL, dR, mR` from the table, then `dec`, `mtn`, and update `best`.
3. Return `best`.

**Dry run** (`[4,2,6,1,null,7,null,null,null,5]`, BFS indices `0:4, 1:2, 2:6, 3:1, 4:7, 5:5`):

| i | val | children | dL, mL | dR, mR | dec | mtn | candidate | best |
|---|---|---|---|---|---|---|---|---|
| 5 | 5 | — | 0, 0 | 0, 0 | 1 | 1 | 1 | 1 |
| 4 | 7 | L=5 (5 < 7) | 1, 1 | 0, 0 | 2 | 2 | 2 | 2 |
| 3 | 1 | — | 0, 0 | 0, 0 | 1 | 1 | 1 | 2 |
| 2 | 6 | L=7 (7 > 6) | 0, 2 | 0, 0 | 1 | 3 | 3 | 3 |
| 1 | 2 | L=1 (1 < 2) | 1, 1 | 0, 0 | 2 | 2 | 2 | 3 |
| 0 | 4 | L=2 (<), R=6 (>) | 2, 2 | 0, 3 | 3 | 4 | 1 + 2 + 3 = **6** | 6 |

## 4. Brute force
```ts
class TreeNode {
  val: number;
  left: TreeNode | null;
  right: TreeNode | null;
  constructor(val: number, left: TreeNode | null = null, right: TreeNode | null = null) {
    this.val = val;
    this.left = left;
    this.right = right;
  }
}

// LeetCode-style level order: null marks a missing child; children of missing nodes are not listed.
function fromLevelOrder(a: (number | null)[]): TreeNode | null {
  if (a.length === 0 || a[0] === null) return null;
  const root = new TreeNode(a[0]);
  const q: TreeNode[] = [root];
  let head = 0;
  let i = 1;
  while (i < a.length) {
    const node = q[head++];
    const l = a[i++];
    if (l !== null) q.push((node.left = new TreeNode(l)));
    if (i < a.length) {
      const r = a[i++];
      if (r !== null) q.push((node.right = new TreeNode(r)));
    }
  }
  return root;
}

function longestRidgeTrailBrute(root: TreeNode | null): number {
  if (!root) return 0;
  const nodes: TreeNode[] = [root];
  const parent = new Map<TreeNode, TreeNode>();
  const depth = new Map<TreeNode, number>([[root, 0]]);
  for (let i = 0; i < nodes.length; i++) {
    for (const c of [nodes[i].left, nodes[i].right]) {
      if (!c) continue;
      parent.set(c, nodes[i]);
      depth.set(c, depth.get(nodes[i])! + 1);
      nodes.push(c);
    }
  }
  const isRidge = (v: number[]): boolean => {
    let i = 1;
    while (i < v.length && v[i] > v[i - 1]) i++;
    while (i < v.length && v[i] < v[i - 1]) i++;
    return i === v.length;
  };
  let best = 0;
  for (const u of nodes) {
    for (const w of nodes) {
      let a = u;
      let b = w;
      const up: number[] = [];
      const down: number[] = [];
      while (depth.get(a)! > depth.get(b)!) { up.push(a.val); a = parent.get(a)!; }
      while (depth.get(b)! > depth.get(a)!) { down.push(b.val); b = parent.get(b)!; }
      while (a !== b) {
        up.push(a.val); down.push(b.val);
        a = parent.get(a)!; b = parent.get(b)!;
      }
      const path = [...up, a.val, ...down.reverse()];
      if (isRidge(path)) best = Math.max(best, path.length);
    }
  }
  return best;
}
```
**Time:** O(n³), since there are n² pairs and each path is O(n) · **Space:** O(n).

## 5. Optimal
```ts
function longestRidgeTrail(root: TreeNode | null): number {
  if (!root) return 0;
  const nodes: TreeNode[] = [root];
  const li: number[] = [];
  const ri: number[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.left) { li.push(nodes.length); nodes.push(n.left); } else li.push(-1);
    if (n.right) { ri.push(nodes.length); nodes.push(n.right); } else ri.push(-1);
  }
  const dec = new Int32Array(nodes.length); // longest strictly falling downward chain from i
  const mtn = new Int32Array(nodes.length); // longest rise-then-fall downward chain from i
  let best = 0;
  for (let i = nodes.length - 1; i >= 0; i--) { // reversed BFS: children before parents
    const v = nodes[i].val;
    let dL = 0, mL = 0, dR = 0, mR = 0;
    const l = li[i];
    const r = ri[i];
    if (l >= 0) {
      const c = nodes[l].val;
      if (c < v) { dL = dec[l]; mL = dec[l]; } else if (c > v) mL = mtn[l];
    }
    if (r >= 0) {
      const c = nodes[r].val;
      if (c < v) { dR = dec[r]; mR = dec[r]; } else if (c > v) mR = mtn[r];
    }
    dec[i] = 1 + Math.max(dL, dR);
    mtn[i] = 1 + Math.max(mL, mR);
    best = Math.max(best, 1 + dL + mR, 1 + dR + mL);
  }
  return best;
}
```
**Time:** O(n) · **Space:** O(n). There is no recursion, so a path-shaped tree of depth 10^5 is safe. A recursive post-order would overflow the default JS stack at roughly 10^4 frames.

## 6. Edge cases checklist
- [ ] Single node → 1
- [ ] All equal values → 1
- [ ] Valley shape (`[1,5,6]`): falling then rising is rejected → 2
- [ ] Summit strictly below the path's top node (example 2): needs `mtn` through the rising child, not just `dec`
- [ ] A rising child must not feed `dec`: after the walk goes up, "falling from `v`" can't use it
- [ ] Monotone chain of depth 10^5 → `n`, with no stack overflow
- [ ] Negative elevations: only comparisons are used, so they need no special handling

## Follow-ups
- **Return the trail itself:** store which child gave each `dec`/`mtn` value and the best `v`, then walk down both arms.
- **General tree (`parent[]`, any degree):** keep the top two `d` values and top two `m` values over the children, taking care that `d` and `m` come from **different** children (track the top-2 with their child ids).
- **Allow at most `t` plateau steps (equal neighbours):** add a dimension for plateaus used: `dec[v][j]`, `mtn[v][j]`, then combine the arms with a small convolution over `j`. O(n·t²).
- **Valley trails (down, then up) instead:** negate every value and reuse the same code.
