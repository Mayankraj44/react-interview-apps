# 05 · Choir Clip: Fixed-Length Clips That Balance After One Cut (Hard)

> **Pattern:** fixed-size sliding window + frequency-of-frequency table (O(1) window max-frequency under deletions) + case analysis · **Target time:** 40–45 min · **Related:** [02 Gallery Corridor](02-medium-gallery-corridor-pairs.md), [Pallet Packing](../strings/01-medium-pallet-packing-divisible-counts.md), [Cipher Fragment Search](../strings/05-hard-cipher-fragment-search.md)
>
> Original problem written for this repo. The closest well-known problem is "Maximum Equal Frequency", which asks about prefixes only. The twist: the test runs on every **sliding window** of length `k`, so notes also leave the window. The maximum frequency must then go *down* correctly, which a plain counter can't do and a frequency-of-frequency table can.

## 1. Problem
A rehearsal recording is a sequence of `n` notes; note `i` was sung by singer `a[i]`. A video editor wants clips of exactly `k` consecutive notes. A clip is **usable** if the editor can cut **exactly one** note from it so that every singer who still appears in the clip sings the same number of notes.

Return all start indices `i` (ascending) such that the clip `a[i .. i+k−1]` is usable.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `a = [1,2,2,3,3,3,1], k = 4` | `[0, 2, 3]` | `[1,2,2,3]`: cut a 2. `[2,2,3,3]`: any cut leaves counts {1,2}. `[2,3,3,3]`: cut the 2. `[3,3,3,1]`: cut the 1 |
| `a = [1,1,2,2,3,3], k = 6` | `[]` | Any cut leaves counts {1,2,2} |
| `a = [4,4,4,4], k = 2` | `[0, 1, 2]` | A single singer stays balanced after any cut |
| `a = [1,2,1,2,3,3], k = 5` | `[0, 1]` | `[1,2,1,2,3]`: cut the 3. `[2,1,2,3,3]`: cut the 1 |

### Constraints
- `2 <= k <= n <= 2 · 10^5`
- `1 <= a[i] <= 10^9`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Work backwards. After the cut, every remaining singer has the same count `f`. What could the clip have looked like before the cut? There are only a few shapes.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

The shapes depend only on the **multiset of counts**. Keep `cnt[singer]` and `ff[c]` = number of singers whose count is exactly `c`, plus `maxF`. On an add, `maxF` can only rise by 1. On a removal, it drops by 1 exactly when the removed singer had count `maxF` and was the only one (`ff[maxF]` becomes 0).
</details>

<details><summary>Hint 3 — Approach</summary>

A window of length `k` is usable iff one of these holds:
(A) `maxF == 1` (all distinct; cut anything),
(B) `ff[1] == 1` and `ff[maxF] · maxF + 1 == k` (one soloist, everyone else at `maxF`; cut the soloist),
(C) `ff[maxF] == 1` and `ff[maxF−1] · (maxF−1) + maxF == k` (one singer one note above everyone else; cut one of theirs).
Slide the window: add `a[r]`, remove `a[r−k]`, test.
</details>

## 3. Intuition & step-by-step
**Characterisation (soundness and completeness).** Suppose a cut leaves every remaining singer at count `f ≥ 1`. The remaining clip is non-empty since `k ≥ 2`. The cut note's singer had count `c` before the cut:
- `c = 1`: that singer disappears. Before the cut there was one singer at 1 and everyone else at `f`. If `f = 1`, the clip was all distinct → (A). If `f > 1`, then `ff[1] = 1` and the rest sum to `ff[maxF]·maxF = k − 1` → (B).
- `c ≥ 2`: that singer drops to `c − 1 = f`. Before the cut, one singer was at `f + 1 = maxF` and everyone else at `maxF − 1` → (C). This includes "only one singer" (`ff[maxF−1] = 0`, `maxF = k`) and "one singer at 2, rest at 1".

Conversely, each condition names a cut that works: any note in (A), the soloist in (B), one note of the top singer in (C). The equalities with `k` matter: since `Σ c · ff[c] = k`, they guarantee no other count exists in the window.

**Frequency-of-frequency maintenance.**
- add `s`: `c = cnt[s]++`; `ff[c]−−` if `c > 0`; `ff[c+1]++`; `maxF = max(maxF, c+1)`.
- remove `s`: `c = cnt[s]−−`; `ff[c]−−`; `ff[c−1]++` if `c > 1`; if `c == maxF` and `ff[c] == 0`, then `maxF−−`. The singer just moved to `c − 1`, so that level is non-empty, unless `c − 1 = 0` and the window is empty, which can't happen here.

1. Compress singer ids to `0 … D−1`.
2. For `r = 0 … n−1`: add `a[r]`; if `r ≥ k`, remove `a[r−k]`; if `r ≥ k−1`, test (A)/(B)/(C) and record `r − k + 1`.

**Dry run** (`a = [1,2,2,3,3,3,1]`, `k = 4`):

| r | add | remove | window | counts | ff (c:#) | maxF | rule | usable start |
|---|---|---|---|---|---|---|---|---|
| 3 | 3 | — | [1,2,2,3] | 1:1, 2:2, 3:1 | 1:2, 2:1 | 2 | (C): ff[2]=1, 2·1 + 2 = 4 ✓ | **0** |
| 4 | 3 | 1 | [2,2,3,3] | 2:2, 3:2 | 2:2 | 2 | A ✗, B ✗ (ff[1]=0), C ✗ (ff[2]=2) | — |
| 5 | 3 | 2 | [2,3,3,3] | 2:1, 3:3 | 1:1, 3:1 | 3 | (B): ff[1]=1, 1·3 + 1 = 4 ✓ | **2** |
| 6 | 1 | 2 | [3,3,3,1] | 3:3, 1:1 | 1:1, 3:1 | 3 | (B) ✓ | **3** |

(Rows `r = 0..2` only fill the window.) At `r = 4` the removal of singer 1 takes `ff[1]` from 1 to 0 while `maxF` stays 2, because `ff[2] = 2`.

## 4. Brute force
```ts
function usableClipsBrute(a: number[], k: number): number[] {
  const out: number[] = [];
  for (let i = 0; i + k <= a.length; i++) {
    let ok = false;
    for (let cut = i; cut < i + k && !ok; cut++) {
      const cnt = new Map<number, number>();
      for (let j = i; j < i + k; j++) if (j !== cut) cnt.set(a[j], (cnt.get(a[j]) ?? 0) + 1);
      ok = new Set(cnt.values()).size === 1;
    }
    if (ok) out.push(i);
  }
  return out;
}
```
**Time:** O(n · k²) · **Space:** O(k). It literally tries every cut, so it checks the case analysis independently.

## 5. Optimal
```ts
function usableClips(a: number[], k: number): number[] {
  const idOf = new Map<number, number>();
  const s = a.map((v) => {
    let t = idOf.get(v);
    if (t === undefined) {
      t = idOf.size;
      idOf.set(v, t);
    }
    return t;
  });
  const cnt = new Int32Array(idOf.size);
  const ff = new Int32Array(k + 2); // ff[c] = singers with count exactly c
  let maxF = 0;

  const add = (x: number): void => {
    const c = cnt[x]++;
    if (c > 0) ff[c]--;
    ff[c + 1]++;
    if (c + 1 > maxF) maxF = c + 1;
  };
  const remove = (x: number): void => {
    const c = cnt[x]--;
    ff[c]--;
    if (c > 1) ff[c - 1]++;
    if (c === maxF && ff[c] === 0) maxF--;
  };
  const usable = (): boolean =>
    maxF === 1 ||
    (ff[1] === 1 && ff[maxF] * maxF + 1 === k) ||
    (ff[maxF] === 1 && ff[maxF - 1] * (maxF - 1) + maxF === k);

  const out: number[] = [];
  for (let r = 0; r < s.length; r++) {
    add(s[r]);
    if (r >= k) remove(s[r - k]);
    if (r >= k - 1 && usable()) out.push(r - k + 1);
  }
  return out;
}
```
**Time:** O(n) expected (one Map pass to compress, then O(1) per slide) · **Space:** O(n + k).

`ff` has size `k + 2` because the window briefly holds `k + 1` notes (add before remove), so a count can reach `k + 1`.

## 6. Edge cases checklist
- [ ] `k = 2`: every clip is usable (cut either note; one note remains) → all `n − 1` starts
- [ ] All notes by one singer → every start (example 3, rule C with `maxF = k`)
- [ ] All distinct → every start (rule A)
- [ ] Two singers tied at the top (`[2,2,3,3]`): rule C must fail because `ff[maxF] = 2`
- [ ] `maxF` must fall on removal only when `ff[maxF]` hits 0. A `max` that never decreases reports wrong results as soon as a frequent singer leaves the window
- [ ] Ids up to 10^9 → compress before using typed arrays

## Follow-ups
- **Variable length (longest usable clip):** usability is not hereditary. `[1,1,2,2,3]` is usable (cut the 3), but its sub-clip `[1,1,2,2]` is not. So two pointers don't apply. An O(n²) scan with the same O(1) test per extension is the honest baseline; discuss limits before going further.
- **Cut up to `t` notes:** for a target level `f`, the cost is `Σ_{c<f} c·ff[c] + Σ_{c>f} (c−f)·ff[c]` (singers below `f` must vanish, singers above are trimmed). Minimising over `f` naively is O(k) per window; the interesting part is speeding that up.
- **Stream version (report as each note arrives):** the same add/remove/test runs online with O(1) per note.
- **Count instead of list:** replace `out.push` with a counter.
