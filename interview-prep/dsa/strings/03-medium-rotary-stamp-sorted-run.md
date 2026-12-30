# 03 · Rotary Stamp: Longest Run That Becomes Sorted After One Dial Turn (Medium)

> **Pattern:** characterise the valid shape, then a sliding window over a hereditary property · **Target time:** 25 min · **Related:** [Ferris Wheel Safety Arc (rotated search)](../binary-search/01-medium-ferris-wheel-safety-arc.md), [Gallery Corridor Pairs (variable window)](../sliding-window/02-medium-gallery-corridor-pairs.md)
>
> Original problem written for this repo. Most of the work is turning "some Caesar shift makes it sorted" into a simple structural test. The window is easy once you have that.

## 1. Problem
A label printer uses a rotary letter dial. Turning the dial by `c` notches (0 ≤ c < 26) applies a Caesar shift to **every** character of a label: `x → (x + c) mod 26`, so with `c = 2`, `y → a` and `z → b`.

Given a string `s` of lowercase letters, find the longest contiguous substring that becomes **non-decreasing** (each letter ≤ the next) after some single dial turn `c`. Return its length.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `s = "xyzabc"` | `6` | `c = 3` gives `"abcdef"` |
| `s = "dcba"` | `2` | Any pair works (e.g. `"dc"` with `c = 23` → `"az"`), but no triple does |
| `s = "mnoamnb"` | `4` | `"mnoa"` with `c = 14` → `"abco"`; `"noam"` and `"oamn"` also work |
| `s = "bab"` | `2` | `"bab"` would need `b` both before and after `a` in the rotated order |

### Constraints
- `1 <= s.length <= 2 · 10^5`
- `s` consists of lowercase English letters

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

A shift doesn't change the *cyclic* order of the alphabet. It only chooses where the cycle is **cut** (which letter becomes `a`). When is a sequence sorted after cutting the cycle somewhere?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Call index `i` a **descent** if `s[i] < s[i−1]`. A substring `t` is fixable iff either
- it has **no** descents (already sorted, `c = 0`), or
- it has **exactly one** descent splitting it into `A | B`, and `last(t) < first(t)`.

`last(t)` is `max(B)` and `first(t)` is `min(A)`, so the cut fits strictly between them.
</details>

<details><summary>Hint 3 — Approach</summary>

The property is **hereditary**: any substring of a fixable substring is fixable. So use a two-pointer window that tracks the descent positions inside it. Shrink from the left while there are ≥ 2 descents, or 1 descent with `s[r] ≥ s[l]`.
</details>

## 3. Intuition & step-by-step
**Why the test is right.** After a shift with cut point `c`, the letters `≥ c` (in original values) come first in the new order, then the letters `< c` wrap around to the end. For `t` to be sorted:
- the part before the wrap (`A`) must be non-decreasing and use letters `≥ c`;
- the part after (`B`) must be non-decreasing and use letters `< c`.

So `t` has at most one descent (at the wrap), and every letter of `B` is less than every letter of `A`. Since both parts are sorted, that is just `last(B) < first(A)`, which means `s[r] < s[l]` for the window. Equal letters can't straddle the cut, so the inequality is strict.

**Why the window is valid.** Drop the first letter of a fixable `A | B`. If `A` still has letters, its new first letter is ≥ the old one, so the inequality holds. If `A` becomes empty, what remains is `B`, which is sorted. Dropping the last letter shrinks `B` or `A` in the same way. So shrinking never breaks validity, and two pointers find the longest valid window ending at every `r`.

1. `l = 0`, `best = 0`, and a queue `desc` of descent indices.
2. For each `r`: if `r > 0` and `s[r] < s[r−1]`, push `r`.
3. Loop: drop descents `≤ l` from the queue front (a descent at `l` points outside the window). Let `cnt` be the queue size. Stop if `cnt == 0` or (`cnt == 1` and `s[r] < s[l]`). Otherwise `l++`.
4. `best = max(best, r − l + 1)`.

**Dry run** (`"mnoamnb"`):

| r | char | descents in window | check | l after | window | best |
|---|---|---|---|---|---|---|
| 0 | m | — | ok | 0 | m | 1 |
| 1 | n | — | ok | 0 | mn | 2 |
| 2 | o | — | ok | 0 | mno | 3 |
| 3 | a | {3} | a < m ✓ | 0 | mnoa | **4** |
| 4 | m | {3} | m < m ✗ → l=1: m < n ✓ | 1 | noam | 4 |
| 5 | n | {3} | n < n ✗ → l=2: n < o ✓ | 2 | oamn | 4 |
| 6 | b | {3,6} | 2 descents → l=3; {6}: b < a ✗ → l=4: b < m ✓ | 4 | mnb | 4 |

## 4. Brute force
```ts
function longestRotarySortedBrute(s: string): number {
  let best = 0;
  for (let l = 0; l < s.length; l++) {
    for (let r = l; r < s.length; r++) {
      for (let c = 0; c < 26; c++) {
        let ok = true;
        for (let i = l + 1; i <= r && ok; i++) {
          const x = (s.charCodeAt(i - 1) - 97 + c) % 26;
          const y = (s.charCodeAt(i) - 97 + c) % 26;
          if (y < x) ok = false;
        }
        if (ok) {
          best = Math.max(best, r - l + 1);
          break;
        }
      }
    }
  }
  return best;
}
```
**Time:** O(26 · n³) · **Space:** O(1). It tries every substring and every dial turn literally. That is useful as a test oracle, since it doesn't rely on the descent characterisation.

## 5. Optimal
```ts
function longestRotarySorted(s: string): number {
  const desc: number[] = []; // descent indices, increasing
  let head = 0;
  let l = 0;
  let best = 0;
  for (let r = 0; r < s.length; r++) {
    if (r > 0 && s[r] < s[r - 1]) desc.push(r);
    for (;;) {
      while (desc.length > head && desc[head] <= l) head++;
      const cnt = desc.length - head;
      if (cnt === 0 || (cnt === 1 && s[r] < s[l])) break;
      l++;
    }
    best = Math.max(best, r - l + 1);
  }
  return best;
}
```
**Time:** O(n), since `l` and `head` only move forward · **Space:** O(n) for the queue. Only the last two descents matter, so O(1) is possible.

A descent at index `l` doesn't count: it compares `s[l]` with `s[l−1]`, which is outside the window. That's why the queue drops `desc[head] <= l`, not `< l`.

## 6. Edge cases checklist
- [ ] Single character → `1`
- [ ] Already sorted (`"abcz"`) → `n`, with no descents
- [ ] Strictly decreasing (`"dcba"`) → `2`, since every pair has one descent and `last < first`
- [ ] Equal letters across the cut (`"bab"`, `"aba"`) are invalid: the test must be strict `<`
- [ ] All the same letter (`"aaaa"`) → `n`, because equal neighbours are not descents
- [ ] Full wrap (`"zab"`): one descent, `b < z` → valid

## Follow-ups
- **Return the dial turn `c` too:** any `c` with `last(B) < cut ≤ first(A)`, for example `c = (26 − first(A)) mod 26`, which maps `first(A)` to `a`.
- **Strictly increasing after the turn:** an equal adjacent pair can never be inside a valid window, so jump `l` to `r` whenever `s[r] == s[r−1]`. The rest is unchanged.
- **Allow the dial turn per segment (split into ≤ k fixable pieces):** a greedy left-to-right cut is optimal because the property is hereditary. Discuss why greedy works.
- **Alphabet of size σ instead of 26:** nothing changes. The test only uses comparisons, never the alphabet size.
- **Count fixable substrings:** add `r − l + 1` per `r` (same loop).
