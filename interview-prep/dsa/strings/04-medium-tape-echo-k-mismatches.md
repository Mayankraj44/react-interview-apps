# 04 · Tape Echo: Longest Non-Overlapping Repeat with at Most k Glitches (Medium)

> **Pattern:** diagonal decomposition (fix the shift `d`) + sliding window with two constraints · **Target time:** 30 min · **Related:** [Gallery Corridor Pairs (variable window)](../sliding-window/02-medium-gallery-corridor-pairs.md), [Twin-Belt Truck Loading (2D DP)](../dynamic-programming/02-medium-twin-belt-truck-loading.md)
>
> Original problem written for this repo. It combines "longest repeating substring" with a mismatch budget and a non-overlap cap. Neither suffix structures nor plain hashing handle that directly, but the diagonal view does.

## 1. Problem
An old tape loop recorded a signal, written as a string `s`. An **echo** is a pair of equal-length segments of `s` where the second starts later than the first and **does not overlap** it. The tape is noisy, so the two segments may differ in at most `k` positions (a Hamming distance of `≤ k`).

Formally, find the largest `L` such that there exist `i` and `d ≥ L` with `i + d + L ≤ n` and

```
#{ t ∈ [0, L) : s[i + t] ≠ s[i + d + t] } ≤ k
```

Return `L`, or `0` if no echo exists (e.g. `k = 0` and all letters distinct).

### Examples
| Input | Output | Explanation |
|---|---|---|
| `s = "abcxabdy", k = 1` | `3` | `"abc"` and `"abd"` (shift 4) differ in one position. Length 4 needs 2 glitches |
| `s = "aaaa", k = 0` | `2` | `"aa"` + `"aa"`. Length 3 would overlap |
| `s = "abcabc", k = 0` | `3` | Exact repeat, with the segments touching but not overlapping |
| `s = "abcd", k = 1` | `1` | Any two single letters (1 glitch). `"ab"` vs `"cd"` has 2 |

### Constraints
- `2 <= s.length <= 5000`
- `0 <= k <= s.length`
- `s` consists of lowercase English letters

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Fix the gap `d` between the two segment starts. Then the comparison is always `s[j]` vs `s[j + d]`. What does the problem become for that one `d`?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

For a fixed `d`, build the 0/1 sequence `bad[j] = (s[j] ≠ s[j+d])` for `j = 0 … n−d−1`. An echo with gap `d` is a window of this sequence with **at most `k` ones** and **length at most `d`** (non-overlap). Both constraints are hereditary, so a sliding window works.
</details>

<details><summary>Hint 3 — Approach</summary>

For each `d` in `1 … n−1`, run a sliding window over `j`: grow `r`, and while `bad > k` or `r − l + 1 > d`, shrink from `l`. Track the best length across all `d`. There are n diagonals of O(n) each, so O(n²) total with O(1) memory.
</details>

## 3. Intuition & step-by-step
Draw the `n × n` grid comparing `s` with itself. Cell `(i, j)` is a mismatch if `s[i] ≠ s[j]`. Two aligned segments with gap `d` are a run along the **diagonal** `j = i + d`. So the problem is: on every diagonal, find the longest run with ≤ k mismatch cells and length ≤ d.

This is exactly "longest window with at most k zeros" (Max Consecutive Ones III), run once per diagonal, plus a length cap. You never need to store the grid.

1. `best = 0`.
2. For `d = 1 … n−1`: `l = 0`, `bad = 0`.
3. For `r = 0 … n−d−1`: if `s[r] ≠ s[r+d]`, `bad++`. While `bad > k` or `r − l + 1 > d`: if `s[l] ≠ s[l+d]`, `bad−−`; then `l++`. Update `best`.
4. Return `best`.

Pruning: `best ≤ min(d, n − d)` for diagonal `d`, so skip a diagonal if `min(d, n−d) ≤ best`. That halves the work in practice without changing the worst case.

**Dry run** (`"abcxabdy"`, `k = 1`, the diagonal `d = 4` that holds the answer):

| r | compare | bad | shrink? | window [l..r] | length |
|---|---|---|---|---|---|
| 0 | a / a | 0 | — | [0..0] | 1 |
| 1 | b / b | 0 | — | [0..1] | 2 |
| 2 | c / d | 1 | — | [0..2] | **3** |
| 3 | x / y | 2 | drop 0, 1, then 2 (c/d) → bad 1 | [3..3] | 1 |

Other diagonals give at most 1 here, so the answer is **3**.

## 4. Brute force
```ts
function longestEchoBrute(s: string, k: number): number {
  const n = s.length;
  let best = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let L = 1; j + L <= n && i + L <= j; L++) {
        let mismatches = 0;
        for (let t = 0; t < L; t++) if (s[i + t] !== s[j + t]) mismatches++;
        if (mismatches <= k) best = Math.max(best, L);
      }
    }
  }
  return best;
}
```
**Time:** O(n⁴) · **Space:** O(1). Recomputing the mismatch count incrementally in `L` brings it to O(n³). That's the natural stepping stone to the diagonal view.

## 5. Optimal
```ts
function longestEcho(s: string, k: number): number {
  const n = s.length;
  let best = 0;
  for (let d = 1; d < n; d++) {
    if (Math.min(d, n - d) <= best) continue; // can't beat best on this diagonal
    let l = 0;
    let bad = 0;
    for (let r = 0; r + d < n; r++) {
      if (s[r] !== s[r + d]) bad++;
      while (bad > k || r - l + 1 > d) {
        if (s[l] !== s[l + d]) bad--;
        l++;
      }
      best = Math.max(best, r - l + 1);
    }
  }
  return best;
}
```
**Time:** O(n²), about 12.5M comparisons for n = 5000, which runs in ~100 ms in Node · **Space:** O(1).

## 6. Edge cases checklist
- [ ] `k ≥ floor(n/2)`: the two halves always work → `floor(n/2)`, the non-overlap ceiling
- [ ] Non-overlap: `"aaaa", k = 0` → `2`, not `3`. Forgetting the `r − l + 1 > d` cap is the classic bug
- [ ] Touching segments are allowed (`d == L`): `"abcabc"` → `3`
- [ ] `k = 0` reduces to "longest non-overlapping repeated substring"
- [ ] `n = 2`: `1` if `k ≥ 1` or `s[0] == s[1]`, else `0`
- [ ] The shrink loop must decrement `bad` only when the leaving pair was a mismatch

## Follow-ups
- **Overlap allowed:** drop the `> d` cap. For `k = 0` this is "Longest Repeating Substring", solvable in O(n log n) with suffix arrays or binary search + rolling hash.
- **Faster for `k = 0`, non-overlapping:** binary search on `L` with rolling hashes, storing the *earliest* start per hash and checking `start + L ≤ current`. O(n log n).
- **Faster for small `k`:** binary search on `L` doesn't directly work with mismatches. The known approaches use LCP queries ("kangaroo jumps": k + 1 LCP jumps per candidate pair), which is research-level. Mention it; don't code it.
- **Echo between two different tapes `a` and `b`:** the same diagonal sweep over `a × b` with no overlap cap. That's "longest common substring with k mismatches".
- **Return the positions:** keep `(l, d)` when `best` improves; the segments are `[l, l+best)` and `[l+d, l+d+best)`.
