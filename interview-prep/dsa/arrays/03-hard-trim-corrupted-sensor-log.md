# 03 · Trim the Corrupted Sensor Log: Max-Sum Strictly Increasing Remainder (Hard)

> **Pattern:** maximal increasing prefix/suffix + two pointers + prefix maximum · **Target time:** 35–40 min · **Related:** [01 Cash Drawer](01-medium-cash-drawer-clean-period.md), [Ferry Battery Fade (search on answer + greedy)](../binary-search/02-medium-ferry-battery-fade.md)
>
> Original problem written for this repo. The "remove one subarray to make the rest sorted" family exists, usually asking for the *shortest* removal or a *count*. Maximising the **sum** with negative values changes which prefix to keep and breaks the usual two-pointer argument. That's the core of this question.

## 1. Problem
A sensor should emit a **strictly increasing** sequence of calibrated readings. A burst of interference corrupted one contiguous section of the log `a`, so you must **delete exactly one non-empty contiguous block** of readings. The remaining readings (what's before the block, followed by what's after it) must be strictly increasing.

Readings can be negative. Return the **maximum possible sum** of the remaining readings. Deleting the whole log is allowed, and an empty remainder has sum `0`.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `a = [1, 5, 3, 4, 2, 6]` | `12` | Delete `[3, 4, 2]` → `[1, 5, 6]`. (`[1, 3, 4, 6]` would need two deletions) |
| `a = [-5, -1, 10, 3, 4]` | `7` | Delete `[-5, -1, 10]` → `[3, 4]`. Keeping the negative prefix only lowers the sum |
| `a = [1, 2, 3]` | `5` | Already increasing, but a deletion is mandatory: delete `[1]` |
| `a = [10, 20, 1, 2, 30]` | `60` | Delete `[1, 2]` → `[10, 20, 30]` |
| `a = [-3]` | `0` | Delete everything |

### Constraints
- `1 <= a.length <= 10^5`
- `-10^9 <= a[i] <= 10^9` (sums reach 10^14: use 64-bit integers outside JS)

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

What's left is a **prefix** `a[0..i−1]` plus a **suffix** `a[j..n−1]` with `i < j`. Which prefixes and which suffixes could ever be strictly increasing on their own?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Only prefixes inside the maximal increasing prefix `a[0..p]`, and only suffixes inside the maximal increasing suffix `a[q..n−1]`. The joint condition is `a[i−1] < a[j]` (when both sides are non-empty). Because the prefix is increasing, "`a[i−1] < a[j]`" means "`i ≤ t(j)`", where `t(j)` = how many prefix elements are `< a[j]`. So each `j` allows an **interval** of `i` values starting at 0. Maximise `prefixSum[i]` over that interval with a **running prefix max**.
</details>

<details><summary>Hint 3 — Approach</summary>

For `j` from `max(q, 1)` to `n`: `iMax = min(p + 1, j − 1, t(j))` (drop `t(j)` when `j = n`, an empty suffix). The candidate is `suffixSum[j] + prefMax[iMax]`. As `j` increases within the increasing suffix, `a[j]` increases, so `t(j)` only moves forward: a two-pointer instead of a binary search.
</details>

## 3. Intuition & step-by-step
**Shape of the answer.** Deleting block `a[i..j−1]` keeps `a[0..i−1]` and `a[j..n−1]`. Both must be strictly increasing on their own, so `i ≤ p + 1` and `j ≥ q`. The block is non-empty, so `j ≥ i + 1`. If both parts are non-empty, the join must increase: `a[i−1] < a[j]`.

**Why the usual two-pointer fails.** For "shortest deletion" you'd keep as much prefix as possible. With negative values, a **shorter** prefix can have a **larger** sum (`[-5, -1, …]`), so the best `i` for a given `j` isn't the largest allowed one. Instead: allowed `i` values form the interval `[0, iMax(j)]`, and we take the best prefix sum inside it via `prefMax`.

**Monotone pointer.** For `j` in the increasing suffix, `a[j]` strictly increases, so `t(j)` (the number of prefix values `< a[j]`) never decreases. One pointer `t` walks the prefix at most once.

1. `p` = last index of the maximal strictly increasing prefix; `q` = first index of the maximal strictly increasing suffix.
2. `prefMax[x] = max(prefixSum[0..x])` for `x = 0..p+1` (`prefixSum[0] = 0` means keeping nothing).
3. `suf[j] = a[j] + … + a[n−1]`, with `suf[n] = 0`.
4. `t = 0`. For `j = max(q, 1) .. n`:
   - `iMax = min(p + 1, j − 1)`
   - if `j < n`: advance `t` while `t ≤ p && a[t] < a[j]`; `iMax = min(iMax, t)`
   - `best = max(best, suf[j] + prefMax[iMax])`
5. Return `best`.

**Dry run** (`a = [1, 5, 3, 4, 2, 6]`): `p = 1` (prefix `[1, 5]`), `q = 4` (suffix `[2, 6]`). `prefixSum = [0, 1, 6]`, `prefMax = [0, 1, 6]`, `suf[4] = 8`, `suf[5] = 6`, `suf[6] = 0`.

| j | a[j] | t (prefix values < a[j]) | iMax = min(p+1, j−1, t) | kept | value | best |
|---|---|---|---|---|---|---|
| 4 | 2 | 1 (`1`) | min(2, 3, 1) = 1 | `[1] + [2, 6]` | 1 + 8 = 9 | 9 |
| 5 | 6 | 2 (`1, 5`) | min(2, 4, 2) = 2 | `[1, 5] + [6]` | 6 + 6 = 12 | **12** |
| 6 | — | — | min(2, 5) = 2 | `[1, 5]` | 6 + 0 = 6 | 12 |

## 4. Brute force
```ts
function trimBrute(a: number[]): number {
  const n = a.length;
  let best = -Infinity;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j <= n; j++) {
      // delete a[i..j-1]
      const rest = [...a.slice(0, i), ...a.slice(j)];
      const increasing = rest.every((x, t) => t === 0 || rest[t - 1] < x);
      if (increasing) best = Math.max(best, rest.reduce((s, x) => s + x, 0));
    }
  }
  return best;
}
```
**Time:** O(n³), with O(n²) blocks and an O(n) check each · **Space:** O(n). An O(n²) version precomputes `p`, `q` and prefix sums and checks each `(i, j)` in O(1). Mention it as the intermediate step.

## 5. Optimal
```ts
function trim(a: number[]): number {
  const n = a.length;
  let p = 0;
  while (p + 1 < n && a[p] < a[p + 1]) p++;     // a[0..p] strictly increasing
  let q = n - 1;
  while (q > 0 && a[q - 1] < a[q]) q--;         // a[q..n-1] strictly increasing

  // prefMax[x] = best sum of keeping the first i elements, over all i ≤ x
  const prefMax = new Array<number>(p + 2);
  prefMax[0] = 0;
  let run = 0;
  for (let i = 1; i <= p + 1; i++) {
    run += a[i - 1];
    prefMax[i] = Math.max(prefMax[i - 1], run);
  }

  const suf = new Array<number>(n + 1);
  suf[n] = 0;
  for (let j = n - 1; j >= 0; j--) suf[j] = suf[j + 1] + a[j];

  let best = -Infinity;
  let t = 0; // number of prefix elements < a[j]; only moves forward
  for (let j = Math.max(q, 1); j <= n; j++) {
    let iMax = Math.min(p + 1, j - 1);          // prefix must be increasing, block non-empty
    if (j < n) {
      while (t <= p && a[t] < a[j]) t++;
      iMax = Math.min(iMax, t);                 // join must be strictly increasing
    }
    best = Math.max(best, suf[j] + prefMax[iMax]);
  }
  return best;
}
```
**Time:** O(n). `t` advances at most `p + 1` times in total. **Space:** O(n) for `suf` and `prefMax`. `suf` could be a running sum, but an array keeps it clear.

## 6. Edge cases checklist
- [ ] Already strictly increasing: a deletion is still mandatory (`[1, 2, 3]` → 5). Make sure `j ≥ i + 1` is enforced
- [ ] All negative: the best is often deleting everything → `0`
- [ ] Equal neighbours (`[2, 2]`): **strictly** increasing, so the join `a[i−1] < a[j]` uses `<`. Answer 2
- [ ] Strictly decreasing array: `p = 0`, `q = n − 1`, so you keep at most one element at each end
- [ ] `n = 1` → `max(0, …)`: the only deletion is everything → `0`
- [ ] Large values: sums up to 10^14

## Follow-ups
- **Non-decreasing** instead of strictly increasing: change `<` to `≤` in the three comparisons (prefix scan, suffix scan, join).
- **Count** the valid deletions (no sums): the same pointer, adding `iMax + 1` per `j`. That's the known "incremovable subarrays" counting problem, which makes it a good warm-up to mention.
- **Delete at most two blocks:** a DP over the positions with states "before first block / inside / between / inside second / after". Discuss O(n log n) with a Fenwick tree keyed by value.
- **Readings arrive as a stream** and the log must be trimmed at the end: what can you keep incrementally? (The prefix `p` stabilises early; the suffix candidates need the whole stream.)
