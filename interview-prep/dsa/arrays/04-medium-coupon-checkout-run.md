# 04 · Coupon Checkout: Longest Affordable Run with the Priciest Item Half Off (Medium)

> **Pattern:** variable sliding window + monotonic deque (window maximum) · **Target time:** 25 min · **Related:** [Rowing Crew Selection (max/min deques)](../sliding-window/04-hard-rowing-crew-selection.md), [Gallery Corridor Pairs (variable window)](../sliding-window/02-medium-gallery-corridor-pairs.md)
>
> Original problem written for this repo. The twist over "longest subarray with sum ≤ B" is that the cost depends on the window's **maximum**, so you need a running window max next to the running sum.

## 1. Problem
A shelf holds items in a row with prices `p[0..n−1]` (positive integers). You may buy one **contiguous** run of items. At checkout, a single coupon automatically applies to the **most expensive item in the run**: you pay `floor(price / 2)` for it and full price for everything else. The run therefore costs:

```
cost(run) = sum(run) − ceil(max(run) / 2)
```

Given a budget `B`, return the length of the longest run with `cost ≤ B`. Return `0` if no single item is affordable.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `p = [4,2,6,1,3], B = 7` | `3` | `[2,6,1]` costs 9 − 3 = 6; `[6,1,3]` costs 10 − 3 = 7. Every run of 4 costs ≥ 9 |
| `p = [10,1,1,10], B = 6` | `2` | `[10,1]` costs 11 − 5 = 6. `[10,1,1]` costs 7 |
| `p = [1,1], B = 0` | `1` | A lone `1` costs 1 − 1 = 0. The pair costs 1 |
| `p = [9], B = 3` | `0` | 9 − 5 = 4 > 3 |

### Constraints
- `1 <= n <= 2 · 10^5`
- `1 <= p[i] <= 10^9`
- `0 <= B <= 10^15`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

If a run is affordable, is every shorter run inside it also affordable? Check what happens to `sum − ceil(max/2)` when you drop an item at either end.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Yes. Removing an item `x` lowers the sum by `x`, and the discount drops by at most `ceil(x/2) ≤ x` (only if `x` was the max). So affordability is **hereditary**, and a two-pointer window works. You need the window max under both push-right and pop-left: a **monotonic decreasing deque** of indices.
</details>

<details><summary>Hint 3 — Approach</summary>

For each `r`, add `p[r]` to the sum and to the deque. While `sum − ceil(p[deque.front]/2) > B`, remove `p[l]` from the sum, pop the deque front if it is `l`, then `l++`. Record `r − l + 1`.
</details>

## 3. Intuition & step-by-step
Plain "longest subarray with sum ≤ B" (positive numbers) is the textbook shrinking window. Here the cost also subtracts half the max, so the question is whether the window still shrinks correctly.

**Monotonicity.** For a run `W` with max `M`, remove an end item `x`:
- If `x` isn't the unique max, the discount is unchanged and the cost drops by `x`.
- If `x` was the max, the new max `M' ≤ M`. The cost changes by `−x + ceil(M/2) − ceil(M'/2) ≤ −x + ceil(x/2) ≤ 0`.

So the cost never rises when the window shrinks. The standard "extend right, shrink left while invalid" loop then finds, for every `r`, the smallest valid `l`.

**Window max.** Keep a deque of indices with strictly decreasing prices. On push, pop smaller-or-equal prices from the back, since they can never be the max while `r` is in the window. On pop-left, drop the front if it is the leaving index.

1. `sum = 0`, `l = 0`, empty deque, `best = 0`.
2. For each `r`: `sum += p[r]`; pop the back while `p[back] ≤ p[r]`; push `r`.
3. While `sum − ceil(p[front]/2) > B`: `sum −= p[l]`; if `front == l`, pop the front; `l++`.
4. `best = max(best, r − l + 1)`. The window may be empty: `l = r + 1` gives 0.

**Dry run** (`p = [4,2,6,1,3]`, `B = 7`):

| r | p[r] | deque (prices) | sum | cost | action | window | best |
|---|---|---|---|---|---|---|---|
| 0 | 4 | [4] | 4 | 2 | — | [4] | 1 |
| 1 | 2 | [4,2] | 6 | 4 | — | [4,2] | 2 |
| 2 | 6 | [6] | 12 | 9 | drop 4 → sum 8, cost 5 | [2,6] | 2 |
| 3 | 1 | [6,1] | 9 | 6 | — | [2,6,1] | **3** |
| 4 | 3 | [6,3] | 12 | 9 | drop 2 → sum 10, cost 7 | [6,1,3] | 3 |

## 4. Brute force
```ts
function longestCouponRunBrute(p: number[], B: number): number {
  let best = 0;
  for (let l = 0; l < p.length; l++) {
    let sum = 0;
    let max = 0;
    for (let r = l; r < p.length; r++) {
      sum += p[r];
      max = Math.max(max, p[r]);
      if (sum - Math.ceil(max / 2) <= B) best = Math.max(best, r - l + 1);
    }
  }
  return best;
}
```
**Time:** O(n²) · **Space:** O(1). Because affordability is hereditary, you could `break` at the first failure for a given `l`. Noticing that is the step towards the optimal solution.

## 5. Optimal
```ts
function longestCouponRun(p: number[], B: number): number {
  const dq: number[] = []; // indices, prices strictly decreasing
  let head = 0;
  let sum = 0;
  let l = 0;
  let best = 0;
  for (let r = 0; r < p.length; r++) {
    sum += p[r];
    while (dq.length > head && p[dq[dq.length - 1]] <= p[r]) dq.pop();
    dq.push(r);
    while (l <= r && sum - Math.ceil(p[dq[head]] / 2) > B) {
      sum -= p[l];
      if (dq[head] === l) head++;
      l++;
    }
    best = Math.max(best, r - l + 1);
  }
  return best;
}
```
**Time:** O(n), since each index enters and leaves the deque once · **Space:** O(n).

The `l <= r` guard matters. If a single item is unaffordable (`floor(p[r]/2) > B`), the loop removes `r` itself, the deque becomes empty, and without the guard the next check would read `dq[head]` past the end.

## 6. Edge cases checklist
- [ ] Single item too expensive: `floor(p/2) > B` → that `r` contributes 0
- [ ] `B = 0`: only lone items with price 1 qualify
- [ ] Ties for the max: pop `≤` on push so the deque keeps the **latest** index of equal prices. It survives longest as `l` advances
- [ ] Odd prices: the discount is `ceil(max/2)`, and you pay `floor`. Mixing these up is off by one per window
- [ ] Large sums: up to 2·10^14, which is fine in a JS double (< 2^53); use `long` in Java
- [ ] Whole array affordable → `n`

## Follow-ups
- **Coupon applies to the cheapest item instead:** heredity still holds. Dropping the min `x` gives cost `sum − x − ceil(m'/2) ≤ sum − ceil(x/2)`, because `x ≥ ceil(x/2)`. Swap the max-deque for a min-deque; everything else is unchanged.
- **Two coupons (top two items half off):** keep the top-2 of the window with a multiset / two heaps with lazy deletion; O(n log n).
- **Count affordable runs** instead of the longest: for each `r`, add `r − l + 1` (same loop).
- **Prices may be negative (refunds):** heredity breaks, because a refund at the edge makes a *longer* run cheaper (`[10, −10]`, `B = 0`: the pair costs 0 − 5 = −5, which is affordable, but `[10]` alone costs 5). Two pointers is now wrong. Say so, give the O(n²) baseline, and ask about constraints before going further.
