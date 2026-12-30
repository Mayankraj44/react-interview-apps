# 03 · Photo Burst: Count Clips with Exactly K Redundant Frames (Medium)

> **Pattern:** counting windows with "exactly K" = atMost(K) − atMost(K−1), over a monotone window measure · **Target time:** 25 min · **Related:** [02 Gallery Corridor](02-medium-gallery-corridor-pairs.md), [01 Sticker Siblings](01-medium-sticker-siblings-two-runs.md), [Pallet Packing](../strings/01-medium-pallet-packing-divisible-counts.md)
>
> Original problem written for this repo. The closest well-known problem is "Subarrays with K Different Integers". The twist is that the measure is **redundancy = length − distinct**, which mixes length and diversity. You first have to prove it is monotone under shrinking before the at-most trick is allowed.

## 1. Problem
A camera shoots a burst of `n` frames. A scene classifier tags frame `i` with scene id `a[i]`. An editor exports contiguous clips. A clip's **redundancy** is the number of frames that a "one frame per scene" summary would throw away:

```
redundancy(clip) = clip length − number of distinct scene ids in the clip
```

Given `K`, count the clips (contiguous, non-empty subarrays) whose redundancy is **exactly** `K`.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `a = [7,3,7,7,2], K = 1` | `5` | `[7,3,7]`, `[7,7]`, `[3,7,7]`, `[7,7,2]`, `[3,7,7,2]` |
| `a = [1,2,3], K = 0` | `6` | Every clip is all-distinct |
| `a = [5,5,5], K = 1` | `2` | The two `[5,5]` clips |
| `a = [5,5,5], K = 2` | `1` | `[5,5,5]` |
| `a = [1,2,1,2], K = 2` | `1` | Only the whole burst: 4 − 2 = 2 |

### Constraints
- `1 <= n <= 2 · 10^5`
- `1 <= a[i] <= 10^9`
- `0 <= K <= n`
- The answer can exceed 2^31; it fits a JS number (at most n(n+1)/2 ≈ 2·10^10)

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

"Exactly K" windows are awkward to slide, because the valid left ends for a fixed right end don't obviously form a suffix. "At most K" windows are easy if the measure never grows when the window shrinks. Does redundancy have that property?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Remove one frame with scene `x` from an end. If `x` still appears in the clip, length −1 and distinct unchanged: redundancy −1. If it was the only `x`, length −1 and distinct −1: redundancy unchanged. So redundancy never increases when the clip shrinks. Keep `cnt` per scene and a running `red`: adding a frame whose scene is already present does `red++`.
</details>

<details><summary>Hint 3 — Approach</summary>

`atMost(K)`: for each `r`, shrink `l` while `red > K`, then add `r − l + 1` (every clip ending at `r` that starts in `[l, r]` qualifies). The answer is `atMost(K) − atMost(K − 1)`, with `atMost(−1) = 0`.
</details>

## 3. Intuition & step-by-step
**Monotonicity.** Shown in Hint 2: for any clip `W` and sub-clip `W' ⊆ W`, `red(W') ≤ red(W)`. Apply the one-frame step repeatedly. Consequences:
- For a fixed `r`, the set of `l` with `red(l..r) ≤ K` is a suffix `[L_K(r), r]`.
- `L_K(r)` is nondecreasing in `r`, because extending the right end can only raise redundancy. So one left pointer suffices: O(n) per `atMost` call.

**From at-most to exactly.** For a fixed `r`, clips with redundancy exactly `K` are the ones with `≤ K` minus the ones with `≤ K − 1`. Summing over `r` gives `atMost(K) − atMost(K−1)`.

**Incremental redundancy.** Adding scene `x`: if `cnt[x] > 0` already, `red++`. Removing scene `x`: if `cnt[x] > 1` before the removal, `red−−`. This is the same rule as Hint 2, run in reverse.

1. `atMost(K)`: return 0 if `K < 0`. Otherwise `l = 0`, `red = 0`, `total = 0`.
2. For each `r`: if `cnt[a[r]] > 0`, `red++`; then `cnt[a[r]]++`.
3. While `red > K`: if `cnt[a[l]] > 1`, `red−−`; `cnt[a[l]]−−`; `l++`.
4. `total += r − l + 1`.
5. The answer is `atMost(K) − atMost(K−1)`.

**Dry run** (`a = [7,3,7,7,2]`, `K = 1`):

| r | a[r] | atMost(1): window after shrink | +count | atMost(0): window after shrink | +count |
|---|---|---|---|---|---|
| 0 | 7 | [7] red 0 | 1 | [7] | 1 |
| 1 | 3 | [7,3] red 0 | 2 | [7,3] | 2 |
| 2 | 7 | [7,3,7] red 1 | 3 | drop 7 → [3,7] | 2 |
| 3 | 7 | red 2 → drop 7 → [3,7,7] red 1 | 3 | red 1 → drop 3 (no change), drop 7 → [7] | 1 |
| 4 | 2 | [3,7,7,2] red 1 | 4 | [7,2] | 2 |
| | | **total 13** | | **total 8** | |

Answer: 13 − 8 = **5**.

## 4. Brute force
```ts
function countExactRedundancyBrute(a: number[], K: number): number {
  let total = 0;
  for (let l = 0; l < a.length; l++) {
    const seen = new Set<number>();
    for (let r = l; r < a.length; r++) {
      seen.add(a[r]);
      if (r - l + 1 - seen.size === K) total++;
    }
  }
  return total;
}
```
**Time:** O(n²) · **Space:** O(n). It computes redundancy from its definition, with no monotonicity assumption, so it independently confirms the proof.

## 5. Optimal
```ts
function atMostRedundancy(a: number[], K: number): number {
  if (K < 0) return 0;
  const cnt = new Map<number, number>();
  let red = 0;
  let l = 0;
  let total = 0;
  for (let r = 0; r < a.length; r++) {
    const c = cnt.get(a[r]) ?? 0;
    if (c > 0) red++;
    cnt.set(a[r], c + 1);
    while (red > K) {
      const d = cnt.get(a[l])!;
      if (d > 1) red--;
      cnt.set(a[l], d - 1);
      l++;
    }
    total += r - l + 1;
  }
  return total;
}

function countExactRedundancy(a: number[], K: number): number {
  return atMostRedundancy(a, K) - atMostRedundancy(a, K - 1);
}
```
**Time:** O(n) expected (two passes, each index enters and leaves the window once per pass) · **Space:** O(n).

## 6. Edge cases checklist
- [ ] `K = 0`: `atMost(−1)` must return 0, so the answer is just the number of all-distinct clips (example 2: 6)
- [ ] `K ≥ n`: no clip of length ≤ n can have redundancy ≥ n → `0`
- [ ] All frames the same scene: a clip of length `L` has redundancy `L − 1`, so the answer is `n − K` for `K < n`
- [ ] Removal rule: decrement `red` only if the count was **> 1 before** removing. Off by one here silently breaks the count
- [ ] Single-frame clips always have redundancy 0
- [ ] Large answers: use a number, not a 32-bit int (Java: `long`)

## Follow-ups
- **Redundancy in `[K1, K2]`:** `atMost(K2) − atMost(K1 − 1)`.
- **Direct one-pass alternative:** keep two left pointers (for `≤ K` and `≤ K−1`) in the same loop; same complexity, half the passes.
- **Exactly K distinct scenes** (the classic): distinct count is also monotone under shrinking, so the same subtraction works. Contrast it: here length matters, there it doesn't.
- **Online stream (report after each new frame how many clips ending there have redundancy exactly K):** with two left pointers the answer for frame `r` is `L_{K−1}(r) − L_K(r)`, which is O(1) amortised per frame.
