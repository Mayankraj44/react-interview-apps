# 01 · Sticker Siblings: Two Disjoint Runs of k Packs (Medium)

> **Pattern:** fixed-size sliding window with distinct-count bookkeeping + "best window to the left" for two non-overlapping windows · **Target time:** 25 min · **Related:** [03 Burst Redundancy](03-medium-burst-redundancy-exact.md), [Coupon Checkout Run](../arrays/04-medium-coupon-checkout-run.md)
>
> Original problem written for this repo. The closest well-known problem is "Maximum Sum of Two Non-Overlapping Subarrays". The twist is that a window's value is not a sum: duplicates inside a window earn nothing **and** cost a fee, so each window's score needs a count map that is updated as the window slides.

## 1. Problem
A vending machine dispenses sticker packs in a fixed order. Pack `i` contains one sticker with id `ids[i]` (`0 ≤ ids[i] < m`). Sticker `x` is worth `w[x]` album points.

Two siblings each buy **exactly `k` consecutive packs**, and the two runs must not overlap. Each sibling fills their own album, so a run is scored on its own:

```
score(run) = Σ w[x] over the DISTINCT ids x in the run  −  f · (k − number of distinct ids in the run)
```

A duplicate sticker earns nothing, and each duplicate pack costs a swap fee `f`. Return the maximum total `score(run1) + score(run2)`. The answer may be negative.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `ids = [0,1,0,2,2,1,3], w = [5,3,4,6], f = 2, k = 3` | `25` | Window scores are `[6,12,7,5,13]`. Runs starting at 1 (`[1,0,2]` → 3+5+4 = 12) and 4 (`[2,1,3]` → 4+3+6 = 13) |
| `ids = [0,0,0,0], w = [7], f = 1, k = 2` | `12` | Each run `[0,0]` scores 7 − 1 = 6 |
| `ids = [0,1,2,3], w = [1,1,1,1], f = 0, k = 2` | `4` | `[0,1]` and `[2,3]` |
| `ids = [0,0,0,0], w = [1], f = 5, k = 2` | `-8` | The only choice: each run scores 1 − 5 = −4 |

### Constraints
- `1 <= k` and `2k <= n <= 2 · 10^5`
- `1 <= m <= 2 · 10^5`, `0 <= ids[i] < m`
- `0 <= w[x] <= 10^4`, `0 <= f <= 10^4`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Split the problem in two: (a) the score of every window of length `k`, and (b) the best pair of windows that don't overlap. Solve each in O(n).
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Keep `cnt[x]` for the current window, plus two running totals: `pts` (sum of `w` over ids with `cnt > 0`) and `distinct`. They only change when a count moves between 0 and 1. For the pair: if the right run starts at `j`, the left run can start anywhere in `0 … j−k`, so track the best score seen so far among those starts.
</details>

<details><summary>Hint 3 — Approach</summary>

Pass 1: slide a window of size `k`, add `ids[r]`, remove `ids[r−k]`, and record `score[r−k+1] = pts − f·(k − distinct)`. Pass 2: for `j = k … n−k`, set `bestLeft = max(bestLeft, score[j−k])` and `best = max(best, bestLeft + score[j])`.
</details>

## 3. Intuition & step-by-step
**Window score.** `score` depends only on which ids are present and how many distinct ones there are. When a pack enters, its id's count goes up; it changes `pts`/`distinct` only on the move 0 → 1. When a pack leaves, the same happens only on the move 1 → 0. So each slide costs O(1).

**Two non-overlapping runs.** Name the runs by start index, left one `i`, right one `j`. They don't overlap iff `j ≥ i + k`. Fix `j`: the best partner is `max(score[0..j−k])`, a prefix maximum that grows by one element each time `j` moves right. This is the same "best to the left" trick as the classic two-subarray problem. Both runs have the same length, so there is no "which one comes first" case.

1. `cnt` = zeros, `pts = 0`, `distinct = 0`.
2. For `r = 0 … n−1`: add `ids[r]` (if its count was 0, `pts += w`, `distinct++`). If `r ≥ k`, remove `ids[r−k]` (if its count becomes 0, `pts −= w`, `distinct−−`). If `r ≥ k−1`, `score[r−k+1] = pts − f·(k − distinct)`.
3. `bestLeft = best = −∞`. For `j = k … n−k`: `bestLeft = max(bestLeft, score[j−k])`, `best = max(best, bestLeft + score[j])`.

**Dry run** (`ids = [0,1,0,2,2,1,3]`, `w = [5,3,4,6]`, `f = 2`, `k = 3`):

Pass 1:

| r | in | out | window | pts | distinct | score[r−2] |
|---|---|---|---|---|---|---|
| 0 | 0 | — | [0] | 5 | 1 | — |
| 1 | 1 | — | [0,1] | 8 | 2 | — |
| 2 | 0 | — | [0,1,0] | 8 | 2 | 8 − 2·1 = **6** |
| 3 | 2 | 0 (count 2→1) | [1,0,2] | 12 | 3 | **12** |
| 4 | 2 | 1 (1→0) | [0,2,2] | 9 | 2 | 9 − 2 = **7** |
| 5 | 1 | 0 (1→0) | [2,2,1] | 7 | 2 | 7 − 2 = **5** |
| 6 | 3 | 2 (2→1) | [2,1,3] | 13 | 3 | **13** |

Pass 2:

| j | score[j−3] | bestLeft | score[j] | best |
|---|---|---|---|---|
| 3 | 6 | 6 | 5 | 11 |
| 4 | 12 | 12 | 13 | **25** |

## 4. Brute force
```ts
function bestTwoStickerRunsBrute(ids: number[], w: number[], f: number, k: number): number {
  const score = (i: number): number => {
    const seen = new Set(ids.slice(i, i + k));
    let pts = 0;
    for (const x of seen) pts += w[x];
    return pts - f * (k - seen.size);
  };
  let best = -Infinity;
  for (let i = 0; i + k <= ids.length; i++) {
    for (let j = i + k; j + k <= ids.length; j++) best = Math.max(best, score(i) + score(j));
  }
  return best;
}
```
**Time:** O(n² · k) · **Space:** O(k). Caching `score(i)` cuts this to O(n·k + n²); the two passes below remove both factors.

## 5. Optimal
```ts
function bestTwoStickerRuns(ids: number[], w: number[], f: number, k: number): number {
  const n = ids.length;
  const cnt = new Array<number>(w.length).fill(0);
  const score = new Array<number>(n - k + 1);
  let pts = 0; // sum of w over distinct ids in the window
  let distinct = 0;
  for (let r = 0; r < n; r++) {
    if (cnt[ids[r]]++ === 0) {
      pts += w[ids[r]];
      distinct++;
    }
    if (r >= k) {
      const out = ids[r - k];
      if (--cnt[out] === 0) {
        pts -= w[out];
        distinct--;
      }
    }
    if (r >= k - 1) score[r - k + 1] = pts - f * (k - distinct);
  }

  let bestLeft = -Infinity;
  let best = -Infinity;
  for (let j = k; j + k <= n; j++) {
    bestLeft = Math.max(bestLeft, score[j - k]);
    best = Math.max(best, bestLeft + score[j]);
  }
  return best;
}
```
**Time:** O(n + m) · **Space:** O(n + m).

Initialise with `−Infinity`, not 0: when every window is penalised, the true answer is negative (example 4).

## 6. Edge cases checklist
- [ ] `n = 2k`: exactly one pair, runs `[0, k)` and `[k, 2k)` → the loop runs once with `j = k`
- [ ] All scores negative → negative answer; don't clamp to 0
- [ ] `k = 1`: every run has one distinct id and no fee → the two largest `w[ids[i]]` at different positions
- [ ] Same id in both runs counts in **both** (separate albums). If the albums were shared, the score would not split per run (see follow-ups)
- [ ] Add before remove at `r ≥ k`: if the entering and leaving packs share an id, the count never touches 0 and `pts` stays correct
- [ ] Each run scores at most 10^9 in absolute value (k ≤ 10^5), so totals are exact in a JS number

## Follow-ups
- **Different lengths `a` and `b`:** try both orders (the `a`-run on the left, then the `b`-run on the left). Each order is one pass with its own prefix maximum.
- **Three siblings:** keep a prefix max of single runs and a prefix max of best pairs; still O(n).
- **Shared album (a sticker counts once across both runs):** the score no longer splits per run. Ask about constraints; small `m` allows bitmask tricks, otherwise this becomes much harder.
- **Return the start indices:** store the argmax alongside `bestLeft` and `best`.
