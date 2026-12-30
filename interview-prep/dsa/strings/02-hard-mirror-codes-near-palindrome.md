# 02 · Mirror Codes: Longest Near-Palindromic Substring (Hard)

> **Pattern:** prefix parity bitmask + Hamming-ball relaxation over all masks (BFS on the hypercube) · **Target time:** 40 min · **Related:** [01 Pallet Packing](01-medium-pallet-packing-divisible-counts.md), [Night Vault Audit (bitmask DP)](../dynamic-programming/04-hard-night-vault-audit.md)
>
> Original problem written for this repo. "Can a substring be rearranged into a palindrome?" with parity masks is well known. Allowing **k character changes** turns the lookup into a Hamming-distance query over masks, and the offline relaxation below is the non-obvious part.

## 1. Problem
A label printer uses only the 16 letters `a`–`p`. A label is a **mirror code** if its letters can be **rearranged** into a palindrome. Before printing, an operator may **change at most `k` characters** of a label to any letters `a`–`p`.

Given a long roll `s` and the budget `k`, return the length of the longest substring of `s` that can become a mirror code with at most `k` changes.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `s = "abcab", k = 0` | `5` | a×2, b×2, c×1: one odd count, already a mirror code (`"abcba"`) |
| `s = "abcd", k = 0` | `1` | Any two distinct letters have two odd counts |
| `s = "abcd", k = 1` | `3` | `"abc"`: change `c` → `a` gives `"aba"`. All of `"abcd"` needs 2 changes |
| `s = "abacabadp", k = 0` | `7` | `"abacaba"` |

### Constraints
- `1 <= s.length <= 10^5`
- `s` consists of letters `'a'`–`'p'`
- `0 <= k <= s.length`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Forget the order of letters. For a multiset with `o` letters of odd count, how many changes does it take to make it rearrangeable into a palindrome?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

One change can fix **two** odd counts (turn an odd letter into another odd letter), so the cost is `floor(o / 2)`. The condition becomes `o ≤ 2k + 1`. With prefix parity masks `M[i]`, the odd count of `s[i..j−1]` is `popcount(M[i] XOR M[j])`. So you need, for each `j`, the **earliest** `i` whose mask is within **Hamming distance `d = 2k + 1`** of `M[j]`.
</details>

<details><summary>Hint 3 — Approach</summary>

There are only `2^16 = 65,536` masks. Record `earliest[mask]` for every prefix. Then compute `near[mask]` = min of `earliest` over all masks within distance `d`, by relaxing **`d` rounds**: each round, every mask takes the min of itself and its 16 one-bit neighbours from the **previous** round. The answer is `max_j (j − near[M[j]])`. If `d ≥ 16`, every substring qualifies.
</details>

## 3. Intuition & step-by-step
**Cost formula.** A multiset can be arranged as a palindrome iff at most one letter has an odd count. Changing a character from letter `x` to letter `y` flips the parity of both. Choosing two odd letters fixes two at once, and you can't do better. So `o` odd letters need exactly `floor(o / 2)` changes, and `floor(o / 2) ≤ k ⇔ o ≤ 2k + 1`.

**From substrings to masks.** `M[j]` has bit `c` set iff letter `c` appears an odd number of times in `s[0..j−1]`. Parities subtract by XOR, so the odd letters of `s[i..j−1]` are the set bits of `M[i] XOR M[j]`.

**Why not try all neighbours per `j`?** The ball of radius `d` around a mask has `Σ C(16, t)` masks for `t ≤ d`, up to 65,536 for large `d`. Per position, that's up to 6.5·10^9 operations at n = 10^5.

**Offline relaxation.** `earliest[]` doesn't depend on `j`. So precompute, for **every** mask, the earliest index anywhere in its radius-`d` ball:
- `near_0 = earliest`
- `near_t[m] = min(near_{t−1}[m], min over bits b of near_{t−1}[m XOR (1 << b)])`

After `t` rounds, `near_t[m]` covers exactly the masks within distance `t` (each round extends paths by one bit flip). Is the earliest index valid, i.e. less than `j`? If the minimum over the ball is `≥ j`, nothing earlier exists and the candidate is `≤ 0`, which is harmless. If it's `< j`, it's the best partner. So `j − near[M[j]]` is right in both cases.

**Pitfall:** relaxing **in place** lets a value travel several bits within one round, so the radius silently exceeds `d` and the answer becomes too large. Use a fresh copy per round.

1. If `2k + 1 ≥ 16` → return `n`.
2. `earliest[mask] = ∞`; walk the prefixes, setting `earliest[M[i]]` on first sight (`M[0] = 0` at index 0).
3. Repeat `d` times: `next = copy(near)`; for each mask, take the min over its 16 neighbours in `near`; `near = next`.
4. `best = max over j of (j − near[M[j]])`.

**Dry run** (`s = "abcd"`, `k = 1`, so `d = 3`; masks written as `dcba` bits):

| j | prefix | M[j] | masks within distance 3 that occur (index) | near[M[j]] | j − near |
|---|---|---|---|---|---|
| 0 | `""` | 0000 | 0000 (0) | 0 | 0 |
| 1 | `a` | 0001 | 0000 (0), 0001 (1), 0011 (2), 0111 (3) | 0 | 1 |
| 2 | `ab` | 0011 | 0000 (0), 0001 (1), … | 0 | 2 |
| 3 | `abc` | 0111 | 0000 (0, distance 3) | 0 | **3** |
| 4 | `abcd` | 1111 | 0001 (1, distance 3); 0000 is distance 4 | 1 | **3** |

## 4. Brute force
```ts
function longestMirrorBrute(s: string, k: number): number {
  let best = 0;
  for (let l = 0; l < s.length; l++) {
    let mask = 0;
    for (let r = l; r < s.length; r++) {
      mask ^= 1 << (s.charCodeAt(r) - 97);
      let odd = 0;
      for (let m = mask; m !== 0; m &= m - 1) odd++; // popcount
      if (Math.floor(odd / 2) <= k) best = Math.max(best, r - l + 1);
    }
  }
  return best;
}
```
**Time:** O(n² · 16) · **Space:** O(1). That's 10^10 at the upper bound, too slow, but it makes a perfect test oracle.

## 5. Optimal
```ts
const ALPHA = 16;
const FULL = 1 << ALPHA;

function longestMirror(s: string, k: number): number {
  const d = 2 * k + 1; // allowed number of odd letters
  if (d >= ALPHA) return s.length;

  const INF = Number.MAX_SAFE_INTEGER;
  let near = new Float64Array(FULL).fill(INF);
  const masks = new Int32Array(s.length + 1);
  near[0] = 0; // empty prefix
  for (let i = 1; i <= s.length; i++) {
    masks[i] = masks[i - 1] ^ (1 << (s.charCodeAt(i - 1) - 97));
    if (near[masks[i]] === INF) near[masks[i]] = i; // earliest occurrence
  }

  // After round t, near[m] = earliest index among masks within Hamming distance t of m.
  for (let t = 0; t < d; t++) {
    const next = near.slice(); // NOT in place: in-place would grow the radius by more than 1 per round
    for (let m = 0; m < FULL; m++) {
      let v = next[m];
      for (let b = 0; b < ALPHA; b++) {
        const w = near[m ^ (1 << b)];
        if (w < v) v = w;
      }
      next[m] = v;
    }
    near = next;
  }

  let best = 0;
  for (let j = 1; j <= s.length; j++) best = Math.max(best, j - near[masks[j]]);
  return best;
}
```
**Time:** O(n + d · 16 · 2^16), with `d ≤ 15`: about 1.6·10^7 simple operations, independent of `n` beyond the linear scans. **Space:** O(n + 2^16).

## 6. Edge cases checklist
- [ ] `k` large (`2k + 1 ≥ 16`) → the whole string, with no relaxation needed
- [ ] `k = 0` → the classic "rearrange into a palindrome" (distance ≤ 1)
- [ ] Odd vs even length: `floor(o / 2)` handles both. A single odd letter is free
- [ ] The empty prefix (`M[0] = 0` at index 0) must be in `earliest`, or substrings starting at 0 are missed
- [ ] In-place relaxation bug: test `"abcd", k = 0` → must be `1`, not more
- [ ] Single character → `1` for any `k`

## Follow-ups
- **Full lowercase alphabet (26 letters):** 2^26 masks × 26 × d is too much. Options: limit `d` (a small `k` gives a small ball, so enumerate neighbours per `j`: `Σ_{t≤d} C(26, t)`), meet in the middle on the mask halves, or use the fact that only ≤ n + 1 masks actually occur.
- **Count** such substrings instead of the longest: you need multiplicities within the ball. Per-`j` neighbour enumeration with a frequency map works for small `d`.
- **Return the actual changes:** pair the odd letters of the chosen substring and change one of each pair.
- **Changes cost differently per letter:** the cost is no longer a function of `o` alone. Discuss a min-cost pairing.
- Connection: the relaxation is a BFS on the 16-dimensional hypercube, a cousin of sum-over-subsets DP.
