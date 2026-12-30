# 01 · Pallet Packing: Longest Segment with Every Count Divisible by k (Medium)

> **Pattern:** prefix state (count vector mod k) + first-occurrence hash map · **Target time:** 25 min · **Related:** [02 Mirror Codes](02-hard-mirror-codes-near-palindrome.md), [Choir Clip One Cut (fixed window + counts)](../sliding-window/05-hard-choir-clip-one-cut.md)
>
> Original problem written for this repo. It generalises the well-known "every vowel appears an even number of times" trick from parity (k = 2, bitmask) to any k, where a bitmask no longer works.

## 1. Problem
A conveyor belt carries items labelled with lowercase letters (one letter per product type), given as a string `s`. Pallets hold exactly `k` items of one type. A contiguous stretch of the belt can be **packed perfectly** if, for every letter, the number of times it appears in the stretch is a multiple of `k` (letters that don't appear count as 0, which is fine).

Return the length of the longest stretch that can be packed perfectly, or `0` if none exists. The empty stretch does not count.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `s = "abbaccab", k = 2` | `6` | `"bbacca"`: a×2, b×2, c×2 (so is `"abbacc"`). The whole string has a×3 |
| `s = "aabbbccca", k = 3` | `9` | a×3, b×3, c×3 |
| `s = "xyz", k = 2` | `0` | Every letter appears once |
| `s = "anything", k = 1` | `8` | Every count is a multiple of 1 |

### Constraints
- `1 <= s.length <= 10^5`
- `s` consists of lowercase English letters
- `1 <= k <= 10^5`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

The count of letter `c` in `s[i..j−1]` is `prefixCount[j][c] − prefixCount[i][c]`. When is that difference a multiple of `k`?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

The difference is a multiple of `k` exactly when both prefix counts have the **same remainder mod k**. So a stretch is perfect iff the 26-entry **remainder vector** is identical at both ends. Store each vector's first appearance in a hash map.
</details>

<details><summary>Hint 3 — Approach</summary>

Walk through `s` maintaining `res[26]` (counts mod k). After each character, update one entry, build a key from the vector, and look it up: if it was seen at index `f`, the candidate length is `i − f`. Otherwise record `i`. Seed the map with the all-zero vector at index 0.
</details>

## 3. Intuition & step-by-step
This is "subarray sum equals 0" in disguise, with a vector instead of a number. Two prefixes with the same remainder vector bracket a stretch where every letter's count went up by a multiple of `k`. Keeping only the **first** index of each vector maximises the length.

For `k = 2` the vector is 26 bits, which fits in an integer mask (the classic trick). For general `k`, each entry needs `log2(k)` bits, so we use a string key (or a rolling hash, see follow-ups).

1. `res = [0 × 26]`, `first = { key(res): 0 }`, `best = 0`.
2. For `i = 1..n`: `c = s[i−1]`, `res[c] = (res[c] + 1) % k`.
3. `key = res.join(',')`. If `first` has `key` at `f`: `best = max(best, i − f)`. Else `first[key] = i`.
4. Return `best`.

**Dry run** (`"abbaccab"`, `k = 2`, showing only `(a, b, c)`):

| i | char | res (a,b,c) | first seen | candidate | best |
|---|---|---|---|---|---|
| 0 | — | 0,0,0 | 0 | — | 0 |
| 1 | a | 1,0,0 | 1 (new) | — | 0 |
| 2 | b | 1,1,0 | 2 (new) | — | 0 |
| 3 | b | 1,0,0 | 1 | 2 (`bb`) | 2 |
| 4 | a | 0,0,0 | 0 | 4 (`abba`) | 4 |
| 5 | c | 0,0,1 | 5 (new) | — | 4 |
| 6 | c | 0,0,0 | 0 | 6 (`abbacc`) | **6** |
| 7 | a | 1,0,0 | 1 | 6 (`bbacca`) | 6 |
| 8 | b | 1,1,0 | 2 | 6 (`baccab`) | 6 |

## 4. Brute force
```ts
function longestDivisibleBrute(s: string, k: number): number {
  let best = 0;
  for (let l = 0; l < s.length; l++) {
    const count = new Array<number>(26).fill(0);
    for (let r = l; r < s.length; r++) {
      count[s.charCodeAt(r) - 97]++;
      if (count.every((x) => x % k === 0)) best = Math.max(best, r - l + 1);
    }
  }
  return best;
}
```
**Time:** O(26 · n²) · **Space:** O(26). Every stretch is checked in O(26) using incremental counts.

## 5. Optimal
```ts
function longestDivisible(s: string, k: number): number {
  const res = new Array<number>(26).fill(0);
  const first = new Map<string, number>([[res.join(','), 0]]);
  let best = 0;
  for (let i = 1; i <= s.length; i++) {
    const c = s.charCodeAt(i - 1) - 97;
    res[c] = (res[c] + 1) % k;
    const key = res.join(',');
    const f = first.get(key);
    if (f === undefined) first.set(key, i);
    else best = Math.max(best, i - f);
  }
  return best;
}
```
**Time:** O(26 · n) to build the keys · **Space:** O(26 · n) for up to n + 1 distinct keys.

## 6. Edge cases checklist
- [ ] `k = 1` → `n` (every vector is all zeros)
- [ ] `k > n` → `0` (no letter can reach a positive multiple of `k`)
- [ ] Single letter repeated: `"aaaaaaa", k = 3` → `6`
- [ ] Don't count the empty stretch: the seed entry at index 0 only pairs with later indices
- [ ] Keep the **first** index per key; don't overwrite it on a repeat
- [ ] Key collisions: string keys are exact; a numeric hash needs a collision argument (see below)

## Follow-ups
- **O(n) with a rolling hash:** keep `h = Σ res[c] · B^c mod M`. Changing one entry from `x` to `y` updates `h` by `(y − x) · B^c`. Use two moduli (or a 64-bit hash) to make collisions negligible. Then confirm candidates, or argue the probability.
- **Only some letters matter** (e.g. only vowels must be divisible): drop the other letters from the key.
- **Shortest perfect stretch instead of longest:** keep the **latest** index per key.
- **Count perfect stretches:** keep a frequency per key and add `freq[key]` at each step. That's "subarray sum equals k" counting.
- **Different k per letter** (`k[c]`): the same algorithm with `res[c] %= k[c]`.
