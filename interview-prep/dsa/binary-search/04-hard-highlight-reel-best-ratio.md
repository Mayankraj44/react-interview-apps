# 04 · Highlight Reel: Best Likes-per-Second With an Unskippable Intro (Hard)

> **Pattern:** binary search on a real-valued answer (parametric / fractional programming) + "max-sum segment of length ≥ L" check, written to be numerically stable · **Target time:** 40 min · **Related:** [03 Bulk Quote Sheet](03-medium-kth-cheapest-bulk-quote.md), [05 Night-Market Lanterns](05-hard-night-market-lantern-warmup.md), [Circular Conveyor (length-bounded best run)](../arrays/02-medium-circular-conveyor-best-run.md)
>
> Original problem written for this repo. The closest well-known problem is "Maximum Average Subarray II" (best average over subarrays of length ≥ k). The twist: each clip has its own **duration** (a weighted denominator), and every reel pays a fixed **intro overhead `C`** in the denominator. The overhead rewards longer reels, so "the best single clip" stops being a safe answer, and the parametric check has to carry `λ·C`.

## 1. Problem
A streaming app auto-builds a highlight reel from a match's clips `0..n−1`, kept in broadcast order. Clip `i` earned `g[i]` likes and lasts `d[i]` seconds. A reel is a **contiguous** block of at least `L` clips, preceded by a fixed, unskippable intro of `C` seconds. Its score is likes per second watched:

```
score(l..r) = (g[l] + … + g[r]) / (C + d[l] + … + d[r])
```

Return the maximum score. Answers within `10^-6` (absolute or relative) are accepted.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `g = [6,1,9,4,2], d = [2,1,3,2,1], C = 0, L = 2` | `2.666667` (= 8/3) | Clips 0..2: 16 / 6. Clips 2..3 give only 13 / 5 = 2.6 |
| `g = [6,1,9,4,2], d = [2,1,3,2,1], C = 0, L = 1` | `3` | Clip 0 (6/2) or clip 2 (9/3) |
| `g = [6,1,9,4,2], d = [2,1,3,2,1], C = 4, L = 1` | `1.692308` (= 22/13) | With a 4 s intro the whole match wins. Clip 0 alone is 6/6 = 1, and clips 0..3 give 20/12 ≈ 1.667 |
| `g = [5,1,5], d = [1,1,1], C = 0, L = 2` | `3.666667` (= 11/3) | Including the weak middle clip still beats `[5,1]` = 3 |

### Constraints
- `1 <= L <= n <= 10^5`
- `0 <= g[i] <= 10^4`, `1 <= d[i] <= 10^4`, `0 <= C <= 10^9`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Maximising a ratio directly is awkward. Ask a yes/no question instead: "Is there a reel with score **at least λ**?" Rewrite `Σg / (C + Σd) ≥ λ` without the division.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

`Σg ≥ λ(C + Σd)` ⟺ `Σ(g[i] − λ·d[i]) − λ·C ≥ 0`. Let `F(λ)` be the best value of the left side over valid reels. Each reel contributes a line in `λ` with slope `−(C + Σd) < 0`, so `F` is strictly decreasing. That makes the question binary-searchable.
</details>

<details><summary>Hint 3 — Approach</summary>

For fixed λ, `F(λ) + λC` is "max-sum segment of length ≥ L" over `t[i] = g[i] − λ·d[i]`. Compute it as (last L terms) + max(0, best segment ending just before them) with a Kadane run. Bisect λ. When a probe succeeds, jump `lo` to the **exact ratio** of the segment it found.
</details>

## 3. Intuition & step-by-step
**The predicate and its monotonicity.** For λ ∈ ℝ let

```
F(λ) = max over reels R of  [ Σ_{i∈R} g[i]  −  λ·(C + Σ_{i∈R} d[i]) ]
```

Each bracket is a linear function of λ with slope `−(C + Σd) ≤ −1`, so it is strictly decreasing. A max of finitely many strictly decreasing continuous functions is strictly decreasing and continuous. Also `F(λ) ≥ 0` ⟺ some reel has `Σg ≥ λ(C + Σd)` ⟺ some reel has score `≥ λ`. So `pred(λ) = [F(λ) ≥ 0]` is **true exactly on `(−∞, λ*]`**, where `λ*` is the answer: monotone, with a single switch point.

**Deciding `pred(λ)` exactly from one argmax.** Take the reel `R` that maximises the bracket at λ. If `F(λ) ≥ 0`, then `R`'s bracket is `≥ 0`, so `score(R) ≥ λ`. If `F(λ) < 0`, every reel scores `< λ`, `R` included. So `pred(λ) ⟺ score(R) ≥ λ`, and `score(R)` is one division of two exact integer sums. Floating-point noise can only matter when two reels are nearly tied at λ.

**Computing the argmax for fixed λ.** With `t[i] = g[i] − λ·d[i]`, a segment ending at clip `r−1` with length ≥ L consists of its last `L` clips plus an optional segment ending at clip `r−L−1`. The best such optional part is `max(0, E)`, where `E` is the Kadane value "best segment ending here". So `val(r) = window(r) + max(0, E)`.

**Numerical stability.** The textbook version, `P[r] − min P[l]` with `P[i] = Σ_{j<i} t[j]`, subtracts prefix values that can be about `λ·Σd ≈ 10^13` apart. Absolute rounding error near `10^-3` would then swamp the `10^-6` tolerance on reels with a short duration. Here the window is computed from exact integer prefix sums of `g` and `d` (only the reel's own magnitude enters), and `E` only accumulates over the current Kadane run. Every error is relative to the reel being scored.

**Bisection bounds.** `lo` starts at the exact score of the reel found by `probe(0)`. `hi = max_i g[i]/d[i]` is a valid upper bound: `Σg / (C + Σd) ≤ Σg / Σd ≤ max g[i]/d[i]` (mediant inequality, `C ≥ 0`). When a probe at `mid` succeeds, its reel scores `rr ≥ mid`, so set `lo = rr`. This is a Dinkelbach-style jump, and `lo` is always an achieved score. Stop when `hi − lo ≤ 10^-9 · max(1, hi)`. Then `λ* − lo ≤ hi − lo`, well within tolerance.

1. Build integer prefix sums `G`, `Dur`.
2. `probe(λ)`: run `r = L..n`, extending `E` by clip `r−L−1` (restart if `E ≤ 0`). Keep the best `window + max(0, E)` and its `[l, r)`.
3. `lo = score(probe(0))`, `hi = max g/d`.
4. Repeat: `mid = (lo+hi)/2`; `rr = score(probe(mid))`; if `rr ≥ mid`, set `lo = rr`, else `hi = mid`.
5. Return `lo`.

**Dry run** (`g = [6,1,9,4,2]`, `d = [2,1,3,2,1]`, `C = 0`, `L = 2`). `probe(0)` maximises plain likes and returns the whole match, so `lo = 22/9 ≈ 2.4444`. `hi = max(3, 1, 3, 2, 2) = 3`.

| iter | lo | hi | mid | argmax reel at mid | its exact score | decision |
|---|---|---|---|---|---|---|
| 0 | 2.4444 | 3.0000 | 2.7222 | clips 0..2 | 2.6667 | < mid → hi = 2.7222 |
| 1 | 2.4444 | 2.7222 | 2.5833 | clips 0..2 | 2.6667 | ≥ mid → lo = 2.6667 |
| 2 | 2.6667 | 2.7222 | 2.6944 | clips 0..2 | 2.6667 | < mid → hi = 2.6944 |
| 3 | 2.6667 | 2.6944 | 2.6806 | clips 0..2 | 2.6667 | < mid → hi = 2.6806 |
| … | 2.6667 | → 2.6667 | | | | `hi` halves towards `lo` until the gap is ≤ 1e-9 |

At iteration 1 (`λ = 2.5833`), `t = [0.833, −1.583, 1.25, −1.167, −0.583]`. The best length-≥2 sum is `0.5` on clips 0..2, and that reel's exact score is `16/6 = 8/3`. The answer is `8/3`.

## 4. Brute force
```ts
function bestReelRatioBrute(g: number[], d: number[], C: number, L: number): number {
  let best = 0;
  for (let l = 0; l < g.length; l++) {
    let likes = 0;
    let secs = 0;
    for (let r = l; r < g.length; r++) {
      likes += g[r];
      secs += d[r];
      if (r - l + 1 >= L) best = Math.max(best, likes / (C + secs));
    }
  }
  return best;
}
```
**Time:** O(n²) · **Space:** O(1). Every reel's score is an exact ratio of integers, so this is the reference answer.

## 5. Optimal
```ts
function bestReelRatio(g: number[], d: number[], C: number, L: number): number {
  const n = g.length;
  const G = new Float64Array(n + 1); // exact integer prefix sums (< 2^53)
  const Dur = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    G[i + 1] = G[i] + g[i];
    Dur[i + 1] = Dur[i] + d[i];
  }
  const score = (l: number, r: number): number => (G[r] - G[l]) / (C + Dur[r] - Dur[l]);

  // Argmax reel [l, r) of sum(g - lam*d) over reels with >= L clips.
  const probe = (lam: number): [number, number] => {
    let E = 0; // best sum of a segment ending at clip r-L-1 (Kadane)
    let eStart = 0;
    let best = -Infinity;
    let bl = 0;
    let br = L;
    for (let r = L; r <= n; r++) {
      const j = r - L - 1;
      if (j >= 0) {
        const t = g[j] - lam * d[j];
        if (E > 0) E += t;
        else {
          E = t;
          eStart = j;
        }
      }
      const win = G[r] - G[r - L] - lam * (Dur[r] - Dur[r - L]);
      const val = E > 0 ? win + E : win;
      if (val > best) {
        best = val;
        bl = E > 0 ? eStart : r - L;
        br = r;
      }
    }
    return [bl, br];
  };

  const [l0, r0] = probe(0);
  let lo = score(l0, r0); // always an achieved score
  let hi = lo;
  for (let i = 0; i < n; i++) hi = Math.max(hi, g[i] / d[i]);
  for (let it = 0; it < 100 && hi - lo > 1e-9 * Math.max(1, hi); it++) {
    const mid = (lo + hi) / 2;
    const [l, r] = probe(mid);
    const rr = score(l, r);
    if (rr >= mid) lo = rr; // pred(mid) true; jump to the achieved score
    else hi = mid; // pred(mid) false: no reel reaches mid
  }
  return lo;
}
```
**Time:** O(n · log(range/ε)), at most 100 probes of O(n) and usually far fewer because of the `lo = rr` jumps · **Space:** O(n) for the prefix sums.

## 6. Edge cases checklist
- [ ] `L = n`: only the whole match is valid; `probe(0)` already returns it, and the loop just confirms
- [ ] All `g = 0` → `0` (`hi = lo = 0`, so no iterations)
- [ ] `C = 0, L = 1` → `max g[i]/d[i]` (example 2), because a single clip can never be beaten by the mediant
- [ ] Huge `C`: longer reels dominate, and the answer tends to the whole match (example 3 already flips at `C = 4`)
- [ ] Ties at `mid` (two reels with equal value): either argmax gives the same decision, since both brackets have the same sign
- [ ] Precision: integer prefix sums stay `≤ 10^9 < 2^53`, so `score` is one correctly rounded division. Tests accept an error of `10^-6`, absolute or relative
- [ ] `E` exactly `0`: treat it as "no extension" (`E > 0`). Either choice gives the same value

## Follow-ups
- **Exact rational answer:** replace bisection with **Dinkelbach iteration**: `λ ← score(probe(λ))` until it stops increasing. It converges superlinearly, every iterate is an achieved score, and you can return the reel itself as a fraction.
- **Upper bound `U` on reel length too:** the optional extension must start at `≥ r − U`. Replace Kadane with a sliding-window minimum over prefix values (monotonic deque), but keep the stability caveat in mind.
- **Reel must contain a sponsored clip `s`:** reels become `l ≤ s ≤ r`. The best left part is a max-suffix-sum ending at `s` and the best right part a max-prefix-sum from `s`, with a little care for `L`. The check stays O(n).
- **Maximise the minimum likes-per-second over `k` disjoint reels:** bisect λ again. The check is a greedy that closes a reel at the earliest clip where some segment since the last cut reaches `Σ(g − λd) ≥ λC` (Kadane with a reset after each cut), and counts reels.
