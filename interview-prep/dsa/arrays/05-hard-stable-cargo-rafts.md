# 05 · Stable Cargo Rafts: Count Runs Where No Crate Outweighs the Rest (Hard)

> **Pattern:** "fix the maximum" with monotonic stacks + iterate the smaller side + binary search on prefix sums · **Target time:** 40 min · **Related:** [01 Cash Drawer](01-medium-cash-drawer-clean-period.md), [K-th Cheapest Bulk Quote (k-th by value)](../binary-search/03-medium-kth-cheapest-bulk-quote.md)
>
> Original problem written for this repo. The closest well-known idea is the polygon inequality ("the longest side is shorter than the sum of the others"), applied here to *counting* contiguous runs. The "smaller side" trick that makes it O(n log² n) is the real interview content.

## 1. Problem
Crates with positive integer weights `w[0..n−1]` stand in a row on a dock. Workers lash a **contiguous** group of crates into a raft. A raft is **stable** if its heaviest crate weighs **no more than all the other crates in the raft combined**:

```
stable(run)  ⇔  max(run) ≤ sum(run) − max(run)  ⇔  2 · max(run) ≤ sum(run)
```

Return the number of stable rafts (contiguous runs). A single crate is never stable, because the weights are positive.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `w = [3,1,2]` | `1` | Only `[3,1,2]`: 2·3 ≤ 6. `[1,2]` fails (4 > 3) |
| `w = [5,5]` | `1` | `[5,5]`: 10 ≤ 10 |
| `w = [1,10,1]` | `0` | Any run containing 10 has a sum < 20, and `[1]` alone fails |
| `w = [2,2,2]` | `3` | `[2,2]` twice, plus `[2,2,2]` |

### Constraints
- `1 <= n <= 2 · 10^5`
- `1 <= w[i] <= 10^9`
- The answer can reach ~2·10^10, so return it as a `number` (it is exact below 2^53)

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

The condition depends on the run's **maximum**. Turn it around: for each crate `m`, count the runs in which `m` *is* the maximum. Which runs are those?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

With monotonic stacks, find the range `[L, R]` where `w[m]` is the maximum. Break ties by making the **leftmost** maximum the owner, so no run is counted twice. Each owned run is a pair `l ∈ [L, m]`, `r ∈ [m, R]`. Because weights are positive, prefix sums are strictly increasing. So for a fixed `l`, the valid `r`s form a **suffix** of `[m, R]`, and you can find it by binary search.
</details>

<details><summary>Hint 3 — Approach</summary>

Iterating over all `l` for every `m` is O(n²) on sorted input. Instead, iterate over whichever side (`[L, m]` or `[m, R]`) is **shorter**, and binary search on the other side. Each index then lands on the "short side" only O(log n) times (the small-to-large argument on the Cartesian tree). Total: O(n log² n).
</details>

## 3. Intuition & step-by-step
**Ownership.** Define `L[m]` = (index of the previous crate with weight `≥ w[m]`) + 1, and `R[m]` = (index of the next crate with weight `> w[m]`) − 1. Then `m` is the **leftmost** maximum of exactly the runs `[l, r]` with `L[m] ≤ l ≤ m ≤ r ≤ R[m]`. Every run has exactly one leftmost maximum, so these sets partition all runs.

**Counting for one owner.** With `P[i] = w[0] + … + w[i−1]`, a run `[l, r]` is stable iff `P[r+1] − P[l] ≥ 2·w[m]`.
- **Fix `l`:** we need `P[r+1] ≥ P[l] + 2w[m]`. `P` is increasing, so binary search for the smallest such `e = r+1` in `[m+1, R+1]`. That gives `R + 2 − e` runs.
- **Fix `r`:** we need `P[l] ≤ P[r+1] − 2w[m]`. Binary search for how many `l` in `[L, m]` qualify.

**Why the smaller side is fast.** The ranges form a Cartesian tree: `m` is the root of `[L, R]`, and its left and right parts are subtrees. Charging each iteration to the smaller subtree is the classic "small to large" bound: an index is on the smaller side at most `log₂ n` times, because each time the containing range at least doubles. So there are O(n log n) iterations, each with an O(log n) search.

1. Build `P`.
2. Left stack (pop while `w[top] < w[i]`) gives `L`. Right stack (pop while `w[top] ≤ w[i]`) gives `R`. The asymmetry is the tie-break.
3. For each `m`: if `m − L ≤ R − m`, loop over `l` and binary search `e`. Otherwise loop over `e` and binary search `l`.
4. Sum all counts.

**Dry run** (`w = [3,1,2]`, `P = [0,3,4,6]`):

| m | w[m] | [L, R] | smaller side | iteration | search | count |
|---|---|---|---|---|---|---|
| 0 | 3 | [0, 2] | left (size 1) | l = 0: need P[e] ≥ 0 + 6 | e = 3 | 4 − 3 = 1 |
| 1 | 1 | [1, 1] | left | l = 1: need P[e] ≥ 3 + 2 = 5, e ∈ [2,2] | none (P[2]=4) | 0 |
| 2 | 2 | [2, 2] | left | l = 2: need P[e] ≥ 4 + 4 = 8, e ∈ [3,3] | none | 0 |

Total **1**.

## 4. Brute force
```ts
function countStableBrute(w: number[]): number {
  let count = 0;
  for (let l = 0; l < w.length; l++) {
    let sum = 0;
    let max = 0;
    for (let r = l; r < w.length; r++) {
      sum += w[r];
      max = Math.max(max, w[r]);
      if (2 * max <= sum) count++;
    }
  }
  return count;
}
```
**Time:** O(n²) · **Space:** O(1). Note that stability is **not** monotone in `r` (adding a new heavy crate can break it), so no two-pointer shortcut applies to the whole array.

## 5. Optimal
```ts
function countStable(w: number[]): number {
  const n = w.length;
  const P = new Array<number>(n + 1).fill(0);
  for (let i = 0; i < n; i++) P[i + 1] = P[i] + w[i];

  const L = new Array<number>(n);
  const R = new Array<number>(n);
  const st: number[] = [];
  for (let i = 0; i < n; i++) {
    while (st.length > 0 && w[st[st.length - 1]] < w[i]) st.pop();
    L[i] = st.length > 0 ? st[st.length - 1] + 1 : 0; // blocked by previous >=
    st.push(i);
  }
  st.length = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (st.length > 0 && w[st[st.length - 1]] <= w[i]) st.pop();
    R[i] = st.length > 0 ? st[st.length - 1] - 1 : n - 1; // blocked by next >
    st.push(i);
  }

  let total = 0;
  for (let m = 0; m < n; m++) {
    const need = 2 * w[m];
    if (m - L[m] <= R[m] - m) {
      // iterate l; find smallest e in [m+1, R+1] with P[e] >= P[l] + need
      for (let l = L[m]; l <= m; l++) {
        const target = P[l] + need;
        let lo = m + 1;
        let hi = R[m] + 2; // R+2 means "none"
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (P[mid] >= target) hi = mid;
          else lo = mid + 1;
        }
        total += R[m] + 2 - lo;
      }
    } else {
      // iterate e = r+1; count l in [L, m] with P[l] <= P[e] - need
      for (let e = m + 1; e <= R[m] + 1; e++) {
        const target = P[e] - need;
        let lo = L[m];
        let hi = m + 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (P[mid] <= target) lo = mid + 1;
          else hi = mid;
        }
        total += lo - L[m];
      }
    }
  }
  return total;
}
```
**Time:** O(n log² n) (O(n log n) small-side iterations × O(log n) search) · **Space:** O(n). On n = 2·10^5 this runs in tens of milliseconds, including on sorted input, which is the worst case for the naive "always iterate left" version.

## 6. Edge cases checklist
- [ ] `n = 1` → `0`
- [ ] All equal (`[c, c, …]`): every run of length ≥ 2 is stable → `n(n−1)/2`. The tie-break must avoid double counting
- [ ] Strictly increasing input: every owner has an empty right side. Iterating the left would be O(n²); the smaller-side rule makes it O(n log n)
- [ ] Equality `2·max == sum` counts as stable (`[5,5]`)
- [ ] Sums up to 2·10^14 and the answer up to ~2·10^10: both are exact in JS doubles; use `long` in Java/C++
- [ ] Binary search bounds: `e` ranges over `[m+1, R+1]` (prefix indices), and "none found" must give 0, not −1

## Follow-ups
- **Strict version (`max < sum of the rest`):** this is the polygon condition. Change `>=` to `>` in the first search and `<=` to `<` in the second.
- **Longest stable raft instead of the count:** this is much easier, and spotting why is the point. Among the runs owned by `m`, the full range `[L[m], R[m]]` has the largest sum and the same max. So if it isn't stable, none of them is. The answer is `max(R[m] − L[m] + 1)` over owners whose full range is stable: O(n) after the stacks.
- **Can you drop a log from the count?** Swap binary search for galloping (exponential) search from the boundary nearest `m`. The cost becomes O(log distance), which helps in practice. Expect to *discuss* this; O(n log² n) is the target answer.
- **Weights may be 0:** prefix sums become non-decreasing rather than strictly increasing. The binary searches still work (they search on `≥` / `≤` thresholds), and a lone `0` crate is now stable (0 ≤ 0). Test it.
- **Why not divide and conquer on the midpoint?** It works too (count runs crossing `mid` with two pointers over the max), but merging needs the max on both halves. The Cartesian-tree split makes the max a known constant, which is cleaner.
