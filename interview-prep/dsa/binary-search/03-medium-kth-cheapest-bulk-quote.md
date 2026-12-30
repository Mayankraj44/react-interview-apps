# 03 · Bulk Quote Sheet: The k-th Cheapest Quote Without Building the Sheet (Medium)

> **Pattern:** k-th smallest in an implicit sorted matrix: binary search on the value + per-row counting in O(1) · **Target time:** 25 min · **Related:** [04 Highlight Reel (BS on a real answer)](04-hard-highlight-reel-best-ratio.md), [02 Ferry Battery Fade](02-medium-ferry-battery-fade.md), [Pallet Packing (pack-size arithmetic)](../strings/01-medium-pallet-packing-divisible-counts.md)
>
> Original problem written for this repo. The closest well-known problems are "Kth Smallest Element in a Sorted Matrix" and "Kth Smallest Number in Multiplication Table"; the twist is that each row is a **step function** (whole packs plus a flat delivery fee), not an arithmetic progression. Counting a row means inverting a ceiling, and rows can start above the threshold.

## 1. Problem
A procurement tool builds a quote sheet. Vendor `i` sells a part only in packs of `q[i]` units at `c[i]` per pack and charges a flat delivery fee `f[i]`. Ordering `s` units (`1 ≤ s ≤ S`) from vendor `i` therefore costs:

```
quote(i, s) = f[i] + ceil(s / q[i]) · c[i]
```

The sheet lists every `(vendor, size)` pair, `n · S` quotes in total, duplicates included. Return the value of the **k-th smallest quote** (1-indexed). `S` can be up to `10^9`, so the sheet can't be built.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `q = [3,2], c = [10,7], f = [5,0], S = 6, k = 5` | `15` | Sorted sheet: 7 7 14 14 **15** 15 15 21 21 25 25 25 |
| `same, k = 8` | `21` | 8th value |
| `same, k = 12` | `25` | Largest quote: vendor 0, `s = 4..6` → 5 + 2·10 |
| `q = [4,1,2], c = [6,2,5], f = [0,3,1], S = 5, k = 8` | `7` | Sheet: 5 6 6 6 6 6 6 **7** 9 11 11 11 12 13 16 |

### Constraints
- `1 <= n <= 10^5`, `1 <= S <= 10^9`, `1 <= k <= n · S`
- `1 <= q[i] <= 10^9`, `1 <= c[i] <= 10^6`, `0 <= f[i] <= 10^9`
- Every quote is `≤ 10^9 + 10^15 < 2^53`, so plain JS numbers are exact

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Each vendor's row `quote(i, 1), quote(i, 2), …` is non-decreasing in `s`. "k-th smallest across many sorted rows" usually becomes "how many entries are `≤ X`?"
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

`count(X)` (quotes `≤ X`) is non-decreasing in `X`, and the answer is the smallest `X` with `count(X) ≥ k`. For one vendor, `quote ≤ X` ⟺ `ceil(s/q) ≤ floor((X − f)/c)` ⟺ `s ≤ floor((X − f)/c) · q`.
</details>

<details><summary>Hint 3 — Approach</summary>

Binary search `X` between the cheapest possible quote `min(f + c)` and the most expensive `max(f + ceil(S/q)·c)`. Each probe sums `min(S, packs·q)` over vendors, with `packs = floor((X − f)/c)`, clamped at 0 when `X < f + c`.
</details>

## 3. Intuition & step-by-step
**Counting one row.** Let `p = floor((X − f)/c)` be the number of whole packs that fit in the budget after the fee. The quote for `s` units is `≤ X` exactly when `ceil(s/q) ≤ p`, i.e. `s ≤ p·q`. So the vendor contributes `min(S, p·q)` sizes, and `0` if `X < f + c` (not even one pack fits). Watch for overflow: `p·q` can reach `10^15 · 10^9`. Compare `p` with `ceil(S/q)` first, and return `S` if it's at least that.

**Monotonicity of `count(X) ≥ k`.** Each vendor's term `min(S, max(0, floor((X − f)/c))·q)` is non-decreasing in `X`, because floor and min preserve order. A sum of non-decreasing terms is non-decreasing. So `count(X) ≥ k` is `false…false true…true`.

**Why the first true `X` is an actual quote.** Let `X*` be the smallest `X` with `count(X) ≥ k`. Then `count(X* − 1) < k ≤ count(X*)`, so at least one quote equals `X*` exactly, and it is the k-th in sorted order. No separate "snap to an existing value" step is needed.

1. `lo = min_i (f[i] + c[i])`, `hi = max_i (f[i] + ceil(S/q[i])·c[i])`. Then `count(hi) = n·S ≥ k`.
2. While `lo < hi`: `mid = ⌊(lo+hi)/2⌋`. If `count(mid) ≥ k`, set `hi = mid`, else `lo = mid + 1`.
3. Return `lo`.

**Dry run** (example 1, `k = 5`; `lo = min(15, 7) = 7`, `hi = max(25, 21) = 25`):

| lo | hi | mid | vendor 0: `p`, count | vendor 1: `p`, count | total | ≥ 5? |
|---|---|---|---|---|---|---|
| 7 | 25 | 16 | ⌊11/10⌋ = 1 → 3 | ⌊16/7⌋ = 2 → 4 | 7 | yes → hi = 16 |
| 7 | 16 | 11 | 11 < 15 → 0 | ⌊11/7⌋ = 1 → 2 | 2 | no → lo = 12 |
| 12 | 16 | 14 | 0 | ⌊14/7⌋ = 2 → 4 | 4 | no → lo = 15 |
| 15 | 16 | 15 | ⌊10/10⌋ = 1 → 3 | ⌊15/7⌋ = 2 → 4 | 7 | yes → hi = 15 |

Answer `15`.

## 4. Brute force
```ts
function kthCheapestQuoteBrute(q: number[], c: number[], f: number[], S: number, k: number): number {
  const sheet: number[] = [];
  for (let i = 0; i < q.length; i++) {
    for (let s = 1; s <= S; s++) sheet.push(f[i] + Math.ceil(s / q[i]) * c[i]);
  }
  sheet.sort((a, b) => a - b);
  return sheet[k - 1];
}
```
**Time:** O(nS log(nS)) · **Space:** O(nS). Fine for a toy sheet, hopeless for `S = 10^9`.

## 5. Optimal
```ts
function kthCheapestQuote(q: number[], c: number[], f: number[], S: number, k: number): number {
  const n = q.length;
  const countAtMost = (X: number): number => {
    let total = 0;
    for (let i = 0; i < n; i++) {
      if (X < f[i] + c[i]) continue; // not even one pack fits
      const packs = Math.floor((X - f[i]) / c[i]);
      const packsForAll = Math.ceil(S / q[i]);
      total += packs >= packsForAll ? S : packs * q[i]; // packs * q[i] < S here
    }
    return total;
  };
  let lo = Infinity;
  let hi = 0;
  for (let i = 0; i < n; i++) {
    lo = Math.min(lo, f[i] + c[i]);
    hi = Math.max(hi, f[i] + Math.ceil(S / q[i]) * c[i]);
  }
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (countAtMost(mid) >= k) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
```
**Time:** O(n log V) with `V ≤ 10^15 + 10^9`, so about 50 probes of O(n) each · **Space:** O(1).

`countAtMost` returns at most `n·S ≤ 10^14`, and `packs * q[i]` is only computed when it is `< S`, so every intermediate value stays below `2^53`.

## 6. Edge cases checklist
- [ ] `k = 1` → `min(f + c)`; `k = n·S` → `max(f + ceil(S/q)·c)` (example 3)
- [ ] `q[i] ≥ S`: the whole row is one constant `f + c`, so the row is a single step
- [ ] `q[i] = 1`: the row is an arithmetic progression `f + s·c`, the "multiplication table" special case
- [ ] Large `f[i]`: the vendor contributes 0 until `X ≥ f + c`. Skipping that check makes `packs` negative and the count negative
- [ ] Overflow: never form `packs * q[i]` when `packs ≥ ceil(S/q)`
- [ ] Many equal quotes (example 4 has six 6s): the "smallest `X` with count ≥ k" rule handles ties without extra work

## Follow-ups
- **Distinct quote values only:** counting distinct values `≤ X` across vendors means counting the union of step sets, which overlap unpredictably. Expect a different approach, for example a heap of the next step per vendor when `k` is small (`O(k log n)`).
- **Return which vendor and size gave the k-th quote:** after finding `X*`, scan vendors for one whose row contains `X*` (`(X* − f) mod c = 0` and the size range is non-empty).
- **Volume discount (`c` drops after `t` packs):** rows are still non-decreasing. Counting becomes piecewise but stays O(1) per vendor, so the same search applies.
- **Online updates (vendors join or leave) with many `k`-queries:** binary search still works, but each probe is O(n). Grouping vendors by `(q, c)` or capping the number of distinct pack sizes are the usual levers.
