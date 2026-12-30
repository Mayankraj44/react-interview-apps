# 04 · Rowing Crews: Count Balanced Crews Strong Enough to Race (Hard)

> **Pattern:** two monotonic deques (window max and min) + a second left pointer for an upward-closed sum condition; count = gap between two monotone boundaries · **Target time:** 40 min · **Related:** [03 Photo Burst](03-medium-burst-redundancy-exact.md), [Coupon Checkout Run](../arrays/04-medium-coupon-checkout-run.md), [Circular Conveyor](../arrays/02-medium-circular-conveyor-best-run.md)
>
> Original problem written for this repo. The closest well-known problem is "Longest Continuous Subarray With Absolute Diff Less Than or Equal to Limit" (max/min deques). The twist: the balance rule is a **ratio** (`max ≤ q·min`), and it is paired with a **minimum** total power. One rule is closed under shrinking and the other under growing, so each right end has valid left ends in a band between two pointers that move independently.

## 1. Problem
Rowers sit on the dock in a fixed order; rower `i` has power `p[i]`. A crew is any **contiguous** group of rowers. A crew may race only if:

1. **Balanced:** its strongest rower is at most `q` times its weakest: `max(crew) ≤ q · min(crew)`.
2. **Strong enough:** its total power is at least `S`: `sum(crew) ≥ S`.

Count the crews that may race.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `p = [3,5,4,10,6], q = 2, S = 9` | `4` | `[3,5,4]`, `[5,4]`, `[10]`, `[10,6]`. `[4,10]` is unbalanced (10 > 8); `[3,5]` is too weak (8) |
| `p = [4,4,4], q = 1, S = 8` | `3` | `[4,4]` twice and `[4,4,4]` |
| `p = [1,100,1], q = 3, S = 1` | `3` | Only the single rowers are balanced |
| `p = [2,3], q = 5, S = 100` | `0` | Nobody is strong enough |
| `p = [5], q = 1, S = 5` | `1` | A single rower is always balanced |

### Constraints
- `1 <= n <= 2 · 10^5`
- `1 <= p[i] <= 10^9`
- `1 <= q <= 1000`
- `1 <= S <= 2 · 10^14`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Fix the right end `r`. As the left end `l` moves left, the crew grows. Which rule can only break as it grows, and which rule can only become true?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Balance is closed under shrinking: a sub-crew has a smaller-or-equal max and a larger-or-equal min. So valid `l` for balance form `[lo(r), r]`. Strength is closed under growing (all powers are positive), so valid `l` for strength form `[0, hi(r) − 1]`. Both `lo` and `hi` only move right as `r` grows. Maintain the window max/min for `[lo, r]` with two monotonic deques.
</details>

<details><summary>Hint 3 — Approach</summary>

For each `r`: push `r` into both deques; while `max > q·min`, advance `lo` (popping deque fronts equal to `lo`). Add `p[r]` to `sumHi = sum(hi..r)`, and while `sumHi ≥ S`, subtract `p[hi]` and advance `hi`. Add `max(0, hi − lo)`.
</details>

## 3. Intuition & step-by-step
**Two closure properties.**
- *Balance is hereditary.* If `W' ⊆ W`, then `max(W') ≤ max(W) ≤ q·min(W) ≤ q·min(W')`. So for fixed `r`, the balanced left ends form a suffix `[lo(r), r]`, never empty since a single rower satisfies `p ≤ q·p`. Extending `r` can only break balance, so `lo(r)` is nondecreasing.
- *Strength is upward-closed.* Powers are positive, so `sum(l..r)` grows as `l` decreases. Strong left ends form a prefix `[0, hi(r) − 1]`, where `hi(r)` is the first `l` with `sum(l..r) < S` (possibly `r + 1`). Since `sum(l..r)` grows with `r`, `hi(r)` is nondecreasing.

So for each `r`, the crews ending at `r` that may race are exactly `l ∈ [lo, hi − 1]`, a count of `max(0, hi − lo)`. Both pointers move only forward, giving O(n) total.

**Window max/min.** `mx` holds indices with strictly decreasing powers, `mn` holds indices with strictly increasing powers, both restricted to `[lo, r]`. Before pushing `r`, pop dominated indices from the back. When `lo` passes an index at a deque front, pop it from the front.

1. `lo = hi = 0`, `sumHi = 0`, `total = 0`.
2. For each `r`: push `r` into `mx` and `mn`.
3. While `p[mx.front] > q · p[mn.front]`: pop fronts equal to `lo`, then `lo++`.
4. `sumHi += p[r]`; while `hi ≤ r` and `sumHi ≥ S`: `sumHi −= p[hi]`, `hi++`.
5. `total += max(0, hi − lo)`.

**Dry run** (`p = [3,5,4,10,6]`, `q = 2`, `S = 9`):

| r | p[r] | max / min of `[lo..r]` | lo | sum(hi..r) after loop | hi | + | total |
|---|---|---|---|---|---|---|---|
| 0 | 3 | 3 / 3 | 0 | 3 | 0 | 0 | 0 |
| 1 | 5 | 5 / 3 | 0 | 8 | 0 | 0 | 0 |
| 2 | 4 | 5 / 3 | 0 | 12 → 9 → 4 | 2 | 2 | 2 |
| 3 | 10 | 10 / 3 → lo 1: 10 / 4 → lo 2: 10 / 4 → lo 3: 10 / 10 | 3 | 14 → 10 → 0 | 4 | 1 | 3 |
| 4 | 6 | 10 / 6 | 3 | 6 | 4 | 1 | **4** |

At `r = 2` the band is `l ∈ {0, 1}` (`[3,5,4]`, `[5,4]`). At `r = 3`, `l ∈ {3}` (`[10]`). At `r = 4`, `l ∈ {3}` (`[10,6]`).

## 4. Brute force
```ts
function countRacingCrewsBrute(p: number[], q: number, S: number): number {
  let total = 0;
  for (let l = 0; l < p.length; l++) {
    let mx = 0;
    let mn = Infinity;
    let sum = 0;
    for (let r = l; r < p.length; r++) {
      mx = Math.max(mx, p[r]);
      mn = Math.min(mn, p[r]);
      sum += p[r];
      if (mx <= q * mn && sum >= S) total++;
    }
  }
  return total;
}
```
**Time:** O(n²) · **Space:** O(1). It checks both rules from scratch for every crew, with no closure assumptions.

## 5. Optimal
```ts
function countRacingCrews(p: number[], q: number, S: number): number {
  const mx: number[] = []; // indices, powers strictly decreasing
  const mn: number[] = []; // indices, powers strictly increasing
  let mh = 0; // head of mx
  let nh = 0; // head of mn
  let lo = 0; // smallest balanced left end for the current r
  let hi = 0; // first left end whose sum(l..r) < S
  let sumHi = 0; // sum(hi..r)
  let total = 0;
  for (let r = 0; r < p.length; r++) {
    while (mx.length > mh && p[mx[mx.length - 1]] <= p[r]) mx.pop();
    mx.push(r);
    while (mn.length > nh && p[mn[mn.length - 1]] >= p[r]) mn.pop();
    mn.push(r);
    while (p[mx[mh]] > q * p[mn[nh]]) {
      if (mx[mh] === lo) mh++;
      if (mn[nh] === lo) nh++;
      lo++;
    }
    sumHi += p[r];
    while (hi <= r && sumHi >= S) {
      sumHi -= p[hi];
      hi++;
    }
    if (hi > lo) total += hi - lo;
  }
  return total;
}
```
**Time:** O(n). Each index is pushed and popped at most once per deque, and `lo`, `hi` each advance at most `n` times · **Space:** O(n).

Numeric safety: `q · p ≤ 10^12` and sums are ≤ 2·10^14, both far below 2^53. In Java/C++ use 64-bit integers.

## 6. Edge cases checklist
- [ ] `q = 1`: balanced means all powers equal, so crews must lie inside runs of equal powers (example 2)
- [ ] `S ≤ min(p)`: strength is automatic → count of balanced crews
- [ ] `hi < lo` (the strong crews are all unbalanced) → add 0, never a negative number. `p = [1,100,1], q = 3, S = 102` → `0`: at `r = 2`, `hi = 1 < lo = 2`
- [ ] The balance loop never empties the window: when `lo = r`, max = min and `p ≤ q·p`
- [ ] Equal powers: pop with `≤` / `≥` so ties don't pile up. Correctness holds either way, but this bounds the deque size
- [ ] Answer up to n(n+1)/2 ≈ 2·10^10 → number in JS, `long` in Java

## Follow-ups
- **Longest racing crew** instead of the count: for each `r`, the longest is `r − lo + 1` if `lo ≤ hi − 1`.
- **Rule 1 becomes `max − min ≤ d`:** still hereditary, so the code is unchanged except for the comparison.
- **Powers may be zero or negative:** strength is no longer upward-closed (and the ratio rule loses its meaning). The band structure breaks; for each `r`, use prefix sums with a sorted structure over the balanced suffix, giving O(n log n).
- **Also cap crew size at `c` seats:** the left end must also be `≥ r − c + 1`, a third monotone boundary. Replace `lo` with `max(lo, r − c + 1)` when counting.
