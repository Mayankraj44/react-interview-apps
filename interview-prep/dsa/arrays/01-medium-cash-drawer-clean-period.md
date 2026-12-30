# 01 · Cash Drawer: Longest Clean Period (Medium)

> **Pattern:** prefix sums + monotonic stack ("first occurrence since the last dip") · **Target time:** 25 min · **Related:** [03 Trim the Sensor Log](03-hard-trim-corrupted-sensor-log.md), [Rowing Crew Selection (max/min deques)](../sliding-window/04-hard-rowing-crew-selection.md)
>
> Original problem written for this repo. The building blocks (prefix sums, monotonic stack) are standard; this exact problem is not a known LeetCode question.

## 1. Problem
A shop records the **net cash change** of its drawer for each day: `d[i]` (positive = more cash in, negative = cash out, zero = no change).

A period of consecutive days `[l, r]` is **clean** when, calling the drawer level at the start of day `l` `X`:
- at the end of **every** day in `l..r`, the level is **≥ X** (it never dips below where it started), and
- at the end of day `r`, the level is **exactly X**.

Return the length (number of days) of the longest clean period, or `0` if there is none.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `d = [2, -1, -1, 3, -3, -1, 1]` | `5` | Days 0–4: levels relative to start are 2, 1, 0, 3, 0. Never below 0, ends at 0. Adding day 5 dips to −1 |
| `d = [0, 0, -5, 5, 0]` | `2` | Days 0–1 (levels 0, 0). Days 2–3 return to the start level, but day 2 dips to −5 first |
| `d = [-1, 1]` | `0` | Day 0 dips immediately; starting on day 1 ends at +1 |
| `d = [1, -1, 1, -1]` | `4` | Levels 1, 0, 1, 0. Touching the start level mid-period is allowed |

### Constraints
- `1 <= d.length <= 10^5`
- `-10^9 <= d[i] <= 10^9` (prefix sums reach 10^14: still exact in a JS `number`, but use `long` in Java/C++)

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Let `P[k]` be the prefix sum before day `k` (`P[0] = 0`). Rewrite both conditions of a clean period `[l, r]` using only `P`.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

A clean period is a pair `i < j` with `P[i] = P[j]` and `min(P[i+1..j]) ≥ P[i]`. For a fixed `j`, the best partner is the **earliest** `i` with the same value **after the last time the prefix dropped below that value**. Once a prefix value drops below `v`, every earlier occurrence of `v` is dead forever. Which structure throws away "values above the current one" cheaply?
</details>

<details><summary>Hint 3 — Approach</summary>

Scan `k = 0..n` and keep a stack of `(value, firstIndex)` with **strictly increasing** values. For each new prefix `p`: pop every entry with value `> p` (they just got dipped below). If the top now equals `p`, update the answer with `k − firstIndex` (keep the old, earlier index). Otherwise push `(p, k)`.
</details>

## 3. Intuition & step-by-step
In prefix-sum terms, the period `[l, r]` covers prefixes `P[l] … P[r+1]`. "Ends where it started" is `P[r+1] = P[l]`; "never below the start" is `P[t] ≥ P[l]` for all `t` in between. So we want two equal prefix values with nothing smaller between them, as far apart as possible.

Why the stack is enough:
- An occurrence of value `v` at index `i` stays a valid left end only until some later prefix is `< v`. After that it can never pair with anything to its right.
- Live left ends therefore form a staircase: their values strictly increase from bottom to top (a smaller value seen later would have killed any larger value below it).
- For equal values we keep only the **first** live occurrence: it gives the longest period, and anything that kills it also kills later occurrences of the same value.

Steps:
1. Push `(0, 0)` for `P[0]`.
2. For `k = 1..n`: `p += d[k−1]`.
3. Pop while `top.value > p`.
4. If `top.value === p`: `best = max(best, k − top.first)`. Else push `(p, k)`.
5. Return `best`.

**Dry run** (`d = [2, -1, -1, 3, -3, -1, 1]`):

| k | P[k] | popped | stack after (value@first) | best |
|---|---|---|---|---|
| 0 | 0 | — | 0@0 | 0 |
| 1 | 2 | — | 0@0, 2@1 | 0 |
| 2 | 1 | 2@1 | 0@0, 1@2 | 0 |
| 3 | 0 | 1@2 | 0@0 (match → 3 − 0) | 3 |
| 4 | 3 | — | 0@0, 3@4 | 3 |
| 5 | 0 | 3@4 | 0@0 (match → 5 − 0) | **5** |
| 6 | −1 | 0@0 | −1@6 | 5 |
| 7 | 0 | — | −1@6, 0@7 | 5 |

## 4. Brute force
```ts
function longestCleanPeriodBrute(d: number[]): number {
  let best = 0;
  for (let l = 0; l < d.length; l++) {
    let level = 0; // relative to the start of day l
    for (let r = l; r < d.length; r++) {
      level += d[r];
      if (level < 0) break; // dipped: no longer period from l can be clean
      if (level === 0) best = Math.max(best, r - l + 1);
    }
  }
  return best;
}
```
**Time:** O(n²) · **Space:** O(1). Each start scans forward until the first dip. The early `break` helps on random data, but an all-zero or all-positive input stays quadratic.

## 5. Optimal
```ts
function longestCleanPeriod(d: number[]): number {
  const vals: number[] = [0];   // strictly increasing prefix values still able to start a period
  const firsts: number[] = [0]; // first live index of each value
  let p = 0;
  let best = 0;
  for (let k = 1; k <= d.length; k++) {
    p += d[k - 1];
    while (vals.length > 0 && vals[vals.length - 1] > p) {
      vals.pop();   // the level just dropped below these values: they're dead
      firsts.pop();
    }
    if (vals.length > 0 && vals[vals.length - 1] === p) {
      best = Math.max(best, k - firsts[firsts.length - 1]); // keep the earlier index
    } else {
      vals.push(p);
      firsts.push(k);
    }
  }
  return best;
}
```
**Time:** O(n). Each prefix is pushed and popped at most once. **Space:** O(n) for the stack (e.g. a strictly increasing prefix).

## 6. Edge cases checklist
- [ ] Single day with `d = 0` → `1`; single non-zero day → `0`
- [ ] All zeros → `n` (every prefix equal, nothing ever popped)
- [ ] Touching the start level mid-period is allowed (`≥`, not `>`): `[1, -1, 1, -1]` → `4`
- [ ] A dip that recovers to the same value: `[0, 0, -5, 5, 0]` must not report 5
- [ ] Equal values: keep the **first** index; don't overwrite it on a match
- [ ] Large magnitudes: prefix sums up to 10^14 (use 64-bit integers outside JS)

## Follow-ups
- **Return the period itself** (start and end day): store the `first` index alongside `best`.
- **"Ends at least where it started"** (`P[r+1] ≥ P[l]`) instead of exactly: after popping values `> p`, **every** entry left on the stack is a valid start, so the best is `k − (first index at the bottom of the stack)`. Push `p` only if it's larger than the top. Why does the bottom entry always win?
- **Allow at most one dip below the start level**: a two-layer state. Discuss before coding.
- **Streaming:** days arrive one at a time and you must report the best period so far after each day. The algorithm is already online.
