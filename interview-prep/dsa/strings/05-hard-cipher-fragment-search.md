# 05 · Cipher Fragment Search: Find Every Window That Could Encrypt the Pattern (Hard)

> **Pattern:** KMP over a "previous-occurrence distance" encoding (parameterized matching) · **Target time:** 40–45 min · **Related:** [Choir Clip One Cut (fixed window + counts)](../sliding-window/05-hard-choir-clip-one-cut.md), [Scanner Autofill (trie)](../trees-and-tries/01-medium-scanner-autofill-keystrokes.md)
>
> Original problem written for this repo. The O(n·m) check ("find and replace pattern") is well known. Getting it to **O(n + m)** needs an encoding that survives the window sliding, which comes from parameterized string matching (Baker, 1993). That idea is rarely taught for interviews, and it's what this question tests.

## 1. Problem
An intercepted message `s` was encrypted with an unknown **substitution cipher**: a one-to-one mapping of letters, where different plaintext letters map to different ciphertext letters. You know a plaintext fragment `p` appears somewhere in the original.

Return all start indices `i` (ascending) where the window `s[i .. i+m−1]` **could** be an encryption of `p`. That means there is a bijection `f` between the letters used with `f(p[j]) = s[i+j]` for every `j`.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `s = "xyyxzaaz", p = "abba"` | `[0, 4]` | `"xyyx"` (a→x, b→y) and `"zaaz"` (a→z, b→a) |
| `s = "abcabc", p = "xyz"` | `[0, 1, 2, 3]` | Every window has 3 distinct letters |
| `s = "aaaa", p = "bb"` | `[0, 1, 2]` | b→a |
| `s = "abab", p = "aa"` | `[]` | Every window has two different letters, but `p` needs one |

### Constraints
- `1 <= p.length <= s.length <= 2 · 10^5`
- `s` and `p` consist of lowercase English letters

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Two strings match under some bijection iff they have the same **shape**: the same positions repeat the same letter. Find a letter-free description of a string's shape, position by position.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Replace each character with the **distance back to its previous occurrence** (0 if none). `"abba"` → `[0,0,1,3]`, `"xyyx"` → `[0,0,1,3]`. Two equal-length strings match iff their encodings are equal. The catch: when a window starts at `i`, a previous occurrence **before** `i` must be treated as 0. So the encoding of text position `j` depends on the window, specifically on its offset `q = j − i` inside the window: `val = (d ≤ q) ? d : 0`.
</details>

<details><summary>Hint 3 — Approach</summary>

Run KMP, but compare `v(ps[j], q)` against `pp[q]`, where `v(d, q) = d ≤ q ? d : 0`. Build the failure function the same way on `p` itself, using `v(pp[i], q)`. When KMP falls back to a shorter `q`, the comparison is simply re-evaluated with the new offset, which is exactly the "re-encode relative to the new window start" you need.
</details>

## 3. Intuition & step-by-step
**Shape encoding.** `prev(t)[j] = j − (last index < j with t[last] = t[j])`, or 0. If two strings have equal `prev` arrays, then position `j` repeats position `j − d` in both, or is new in both. Build `f` greedily: new letters map to new letters, and repeats are forced. Conversely, a bijection preserves "same letter as position `j − d`", and "first occurrence" too. So equal encodings ⇔ a bijection exists.

**Why naive KMP on the encoding fails.** For `s = "aab"`, `p = "ab"`, the encodings are `prev(s) = [0,1,0]` and `prev(p) = [0,0]`. The window at `i = 1` (`"ab"`) matches, but `prev(s)[1] = 1` points to index 0, which is outside that window. Relative to the window, that value should be `0`. The fix: an entry `d` at window offset `q` is meaningful only if `d ≤ q`.

**Why KMP still works.** KMP's correctness needs one thing: if `s[i..j]` matches `p[0..q]`, then any suffix of it matches the corresponding prefix of `p` under the **same** comparison rule. Truncating `d > q` to 0 is exactly the shape encoding of the suffix seen as a fresh string. So "matches" is a consistent property of (window, pattern prefix) pairs, and the failure function, built with the same rule on `p`, gives the longest proper suffix of `p[0..q]` that matches a prefix of `p`.

1. `pp = prev(p)`, `ps = prev(s)` (one pass each, with a last-seen map).
2. `v(d, q) = d > q ? 0 : d`.
3. Failure: for `i = 1..m−1`, `q = fail[i−1]`; while `q > 0` and `v(pp[i], q) ≠ pp[q]`, set `q = fail[q−1]`; if equal, `q++`; `fail[i] = q`.
4. Search: the same loop over `s` using `v(ps[j], q)`. When `q == m`, record `j − m + 1` and set `q = fail[m−1]`.

**Dry run** (`s = "xyyxzaaz"`, `p = "abba"`, `pp = [0,0,1,3]`, `fail = [0,1,1,2]`, `ps = [0,0,1,3,0,0,1,3]`):

| j | s[j] | ps[j] | q before | comparison(s) | q after | match? |
|---|---|---|---|---|---|---|
| 0 | x | 0 | 0 | v(0,0)=0 = pp[0]=0 | 1 | |
| 1 | y | 0 | 1 | v(0,1)=0 = pp[1]=0 | 2 | |
| 2 | y | 1 | 2 | v(1,2)=1 = pp[2]=1 | 3 | |
| 3 | x | 3 | 3 | v(3,3)=3 = pp[3]=3 | 4 → fail → 2 | **i = 0** |
| 4 | z | 0 | 2 | v(0,2)=0 ≠ 1 → q=fail[1]=1; v(0,1)=0 = 0 | 2 | |
| 5 | a | 0 | 2 | v(0,2)=0 ≠ 1 → q=1; v(0,1)=0 = 0 | 2 | |
| 6 | a | 1 | 2 | v(1,2)=1 = 1 | 3 | |
| 7 | z | 3 | 3 | v(3,3)=3 = 3 | 4 | **i = 4** |

At `j = 3`, after the match KMP keeps `q = 2` (`"yx"` has the shape of `"ab"`), which shows windows overlapping correctly.

## 4. Brute force
```ts
function findCipherFragmentsBrute(s: string, p: string): number[] {
  const out: number[] = [];
  for (let i = 0; i + p.length <= s.length; i++) {
    const fwd = new Map<string, string>();
    const back = new Map<string, string>();
    let ok = true;
    for (let j = 0; j < p.length && ok; j++) {
      const a = p[j];
      const b = s[i + j];
      if ((fwd.has(a) && fwd.get(a) !== b) || (back.has(b) && back.get(b) !== a)) ok = false;
      fwd.set(a, b);
      back.set(b, a);
    }
    if (ok) out.push(i);
  }
  return out;
}
```
**Time:** O(n · m) · **Space:** O(σ). Both directions of the map are required: `fwd` alone accepts `p = "ab"` against `"aa"`.

## 5. Optimal
```ts
function prevDistance(t: string): number[] {
  const last = new Map<string, number>();
  const out = new Array<number>(t.length);
  for (let i = 0; i < t.length; i++) {
    const j = last.get(t[i]);
    out[i] = j === undefined ? 0 : i - j;
    last.set(t[i], i);
  }
  return out;
}

function findCipherFragments(s: string, p: string): number[] {
  const n = s.length;
  const m = p.length;
  const out: number[] = [];
  if (m === 0 || m > n) return out;
  const pp = prevDistance(p);
  const ps = prevDistance(s);
  // an entry d at window offset q points inside the window only if d <= q
  const v = (d: number, q: number): number => (d > q ? 0 : d);

  const fail = new Array<number>(m).fill(0);
  for (let i = 1, q = 0; i < m; i++) {
    while (q > 0 && v(pp[i], q) !== pp[q]) q = fail[q - 1];
    if (v(pp[i], q) === pp[q]) q++;
    fail[i] = q;
  }

  for (let j = 0, q = 0; j < n; j++) {
    while (q > 0 && v(ps[j], q) !== pp[q]) q = fail[q - 1];
    if (v(ps[j], q) === pp[q]) q++;
    if (q === m) {
      out.push(j - m + 1);
      q = fail[q - 1];
    }
  }
  return out;
}
```
**Time:** O(n + m), with the same amortised argument as KMP · **Space:** O(n + m). For n = 2·10^5 it runs in a few milliseconds.

`pp[q]` is never truncated: it is the encoding of `p` itself, and its entries automatically satisfy `pp[q] ≤ q`.

## 6. Edge cases checklist
- [ ] `m > n` → `[]`
- [ ] `m = 1` → every index `0 … n−1`
- [ ] All-same pattern (`"aaa"`) matches only constant windows; an all-distinct pattern matches windows with no repeats
- [ ] Bijection, not just a function: `p = "ab"` must **not** match `"aa"`. The encoding handles this, because `[0,1] ≠ [0,0]`
- [ ] Stale references: `prev(s)` pointing before the window must read as 0 (the `v` function). Without it, `s = "aab"`, `p = "ab"` misses index 1
- [ ] Overlapping matches (`"aaaa"` / `"bb"`) are all reported, because `q = fail[m−1]` after each hit

## Follow-ups
- **One-directional mapping (a function, not a bijection):** now only `p`'s repeats must be preserved, so the test at offset `q` becomes `pp[q] == 0 || s[j] == s[j − pp[q]]`. That relation is not symmetric, so the failure function can no longer be built by matching `p` against itself. Fall back to O(n·m), and explain exactly which KMP invariant broke.
- **Some characters are fixed (digits/punctuation are not encrypted):** encode fixed characters as themselves (e.g. a negative code) and parameter characters by distance. KMP is unchanged.
- **Many patterns at once:** build an Aho–Corasick automaton over the encoded patterns. The same `v(d, depth)` trick applies with the node depth as `q`.
- **Rolling-hash alternative:** a window hash of the encoding can't be updated in O(1), because sliding changes one entry *inside* the window (the first repeat of the departing letter becomes 0). Fix that by subtracting its term at its known position. It works, but it's error-prone. Explain why KMP is cleaner.
- **Count instead of list, or the first match only:** trivial changes to the search loop.
