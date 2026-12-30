# 02 · Gallery Corridor: Longest Hanging with Few Featured Pairs (Medium)

> **Pattern:** variable sliding window over a hereditary condition (two coupled counters) · **Target time:** 25 min · **Related:** [03 Burst Redundancy](03-medium-burst-redundancy-exact.md), [Rotary Stamp](../strings/03-medium-rotary-stamp-sorted-run.md)
>
> Original problem written for this repo. The closest well-known problem is "Longest Substring Without Repeating Characters". The twist is that repeats are allowed but rationed: each artist may appear at most twice, and at most `k` artists may appear twice. One shrinking window must enforce both rules, which are linked through a single count.

## 1. Problem
A museum's warehouse sends paintings in a fixed order; painting `i` is by artist `a[i]`. The curator will hang one **contiguous** stretch of them along a corridor. House rules:

1. No artist may have more than **two** paintings in the corridor.
2. An artist with exactly two paintings is a "featured pair". At most **`k`** artists may be featured pairs.

Return the length of the longest stretch that satisfies both rules.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `a = [1,2,1,3,2,3,1], k = 1` | `4` | `[2,1,3,2]` has one pair (artist 2). Every stretch of 5 has two pairs |
| `a = [1,2,1,3,2,3,1], k = 2` | `5` | `[1,2,1,3,2]` has pairs 1 and 2. Every stretch of 6 has three pairs |
| `a = [4,4,4], k = 5` | `2` | Rule 1: three paintings by artist 4 are never allowed |
| `a = [5,6,7], k = 0` | `3` | No repeats at all |
| `a = [1,1,2,2,3,3,1], k = 0` | `2` | With `k = 0` this is "no repeats", e.g. `[1,2]` |

### Constraints
- `1 <= n <= 2 · 10^5`
- `1 <= a[i] <= 10^9`
- `0 <= k <= n`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

If a stretch follows the rules, does every shorter stretch inside it also follow them? What does removing one painting do to the counts?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Removing a painting lowers one artist's count by 1, so no count grows, and the set of artists with count exactly 2 can only lose members or gain an artist that dropped from 3 to 2. Track `pairs` (artists with count 2) and `over` (artists with count ≥ 3). The window is valid iff `over == 0 && pairs <= k`.
</details>

<details><summary>Hint 3 — Approach</summary>

Expand right; update `pairs`/`over` when a count crosses 2 or 3. While invalid, remove `a[l]` and update the same counters in reverse. Record `r − l + 1`.
</details>

## 3. Intuition & step-by-step
**Heredity (the property that makes two pointers correct).** Let `W` be valid and `W'` be `W` with one end painting removed. Every count in `W'` is ≤ its count in `W` ≤ 2, so rule 1 holds. A featured pair in `W'` has count 2 in `W'`. Its count in `W` is 2 or 3, and 3 is impossible because `W` is valid, so it was already a featured pair in `W`. Hence `pairs(W') ≤ pairs(W) ≤ k`. Validity is preserved by shrinking, so for each `r` the valid left ends form a suffix `[L(r), r]`, and `L(r)` never moves left as `r` grows.

**Counter updates.** Because the window is repaired as soon as it breaks, no count ever exceeds 3:
- add: count 1 → 2 gives `pairs++`; count 2 → 3 gives `pairs−−, over++`.
- remove: count 3 → 2 gives `over−−, pairs++`; count 2 → 1 gives `pairs−−`.

1. `l = 0`, `pairs = over = 0`, `best = 0`.
2. For each `r`: add `a[r]`.
3. While `over > 0 || pairs > k`: remove `a[l]`, `l++`.
4. `best = max(best, r − l + 1)`.

**Dry run** (`a = [1,2,1,3,2,3,1]`, `k = 1`):

| r | a[r] | pairs after add | shrink | window | best |
|---|---|---|---|---|---|
| 0 | 1 | 0 | — | [1] | 1 |
| 1 | 2 | 0 | — | [1,2] | 2 |
| 2 | 1 | 1 | — | [1,2,1] | 3 |
| 3 | 3 | 1 | — | [1,2,1,3] | **4** |
| 4 | 2 | 2 | drop 1 (2→1) → pairs 1 | [2,1,3,2] | 4 |
| 5 | 3 | 2 | drop 2 (2→1) → pairs 1 | [1,3,2,3] | 4 |
| 6 | 1 | 2 | drop 1 (2→1) → pairs 1 | [3,2,3,1] | 4 |

## 4. Brute force
```ts
function longestCorridorBrute(a: number[], k: number): number {
  let best = 0;
  for (let l = 0; l < a.length; l++) {
    const cnt = new Map<number, number>();
    let pairs = 0;
    let over = 0;
    for (let r = l; r < a.length; r++) {
      const c = (cnt.get(a[r]) ?? 0) + 1;
      cnt.set(a[r], c);
      if (c === 2) pairs++;
      if (c === 3) {
        pairs--;
        over++;
      }
      if (over === 0 && pairs <= k) best = Math.max(best, r - l + 1);
    }
  }
  return best;
}
```
**Time:** O(n²) · **Space:** O(n). It checks every window and doesn't rely on heredity, so it is a fair check for the optimal solution.

## 5. Optimal
```ts
function longestCorridor(a: number[], k: number): number {
  const cnt = new Map<number, number>();
  let pairs = 0; // artists with exactly 2 paintings in the window
  let over = 0; // artists with 3 or more
  let l = 0;
  let best = 0;
  for (let r = 0; r < a.length; r++) {
    const c = (cnt.get(a[r]) ?? 0) + 1;
    cnt.set(a[r], c);
    if (c === 2) pairs++;
    else if (c === 3) {
      pairs--;
      over++;
    }
    while (over > 0 || pairs > k) {
      const d = cnt.get(a[l])!;
      cnt.set(a[l], d - 1);
      if (d === 3) {
        over--;
        pairs++;
      } else if (d === 2) pairs--;
      l++;
    }
    best = Math.max(best, r - l + 1);
  }
  return best;
}
```
**Time:** O(n) expected (each index enters and leaves once; Map operations are O(1) on average) · **Space:** O(n).

The shrink loop always stops with `l ≤ r`: a single painting has count 1, so it is valid for every `k ≥ 0`.

## 6. Edge cases checklist
- [ ] `k = 0` reduces to "no repeated artist" (example 5)
- [ ] `k ≥` number of artists: only rule 1 matters → longest stretch with every count ≤ 2 (example 3: answer 2)
- [ ] The 3 → 2 transition on removal *creates* a pair. Forgetting `pairs++` there undercounts and accepts invalid windows
- [ ] All distinct → `n`
- [ ] `n = 1` → `1`
- [ ] Artist ids up to 10^9 → use a Map (or compress), not an array indexed by id

## Follow-ups
- **Cap of `c` per artist instead of 2, at most `k` artists at the cap:** the same proof works. Track `atCap` and `over`.
- **Count valid stretches** instead of the longest: add `r − l + 1` per `r`.
- **Rule 2 becomes "at least `k` featured pairs":** no longer hereditary, because shrinking can lose pairs. The valid left ends for each `r` now form a range between two pointers, so use one window for "at most 2 each" and another for "≥ k pairs".
- **Circular corridor:** double the array and cap the window length at `n`.
