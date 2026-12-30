# 05 · Night-Market Lanterns: Earliest Minute Every Stall Is Lit c Times, With One Portable Lamp (Hard)

> **Pattern:** binary search on the answer (time) + difference-array sweep (prefix sums) as the feasibility check, with an "almost covered" window test for the extra lamp · **Target time:** 40 min · **Related:** [02 Ferry Battery Fade (BS on answer + greedy)](02-medium-ferry-battery-fade.md), [04 Highlight Reel](04-hard-highlight-reel-best-ratio.md), [Release Train (time-based scheduling)](../graphs/02-medium-release-train-critical-tasks.md)
>
> Original problem written for this repo. The closest well-known problems are "Minimum Number of Taps to Open to Water a Garden" (interval coverage) and "Maximize the Minimum Powered City" (binary search + difference array). The twists: lights **grow over time** from staggered switch-on minutes up to a cap, every stall needs **`c`-fold** coverage, and one **portable lamp** placed freely can patch one window of stalls. The check therefore has to say which shortfalls a single lamp can fix.

## 1. Problem
A night market has `m` stalls in a row, numbered `0..m−1`. There are `n` fixed lanterns. Lantern `i` hangs over stall `p[i]` and is switched on at minute `t[i]`; its glow then grows by `s[i]` stalls per minute, up to a maximum radius `r[i]`. At an integer minute `T ≥ t[i]` it lights every stall `x` with

```
|x − p[i]| ≤ min(r[i], s[i] · (T − t[i]))
```

(so at minute `t[i]` it lights only its own stall). Before `t[i]` it lights nothing.

Staff also have **one portable lamp**. Before opening they may hang it over any stall `q` of their choice. It switches on at minute 0, grows by `S0` per minute, and is capped at radius `R0`. At minute `T` it lights `|x − q| ≤ min(R0, S0·T)`.

The health inspector requires **every** stall to be lit by **at least `c`** lamps (fixed lanterns plus the portable one). Return the earliest integer minute `T ≥ 0` at which this is achievable for some choice of `q`, or `−1` if it never is.

### Examples
Lanterns are written as `(p, t, s, r)`. The input arrays are `p`, `t`, `s`, `r`.

| Input | Output | Explanation |
|---|---|---|
| `m = 10`, lanterns `(2,0,1,2), (8,0,1,1)`, `c = 1`, `S0 = 1, R0 = 1` | `2` | At minute 2 the fixed lanterns light `[0,4]` and `[7,9]`. The portable lamp at `q = 5` or `q = 6` (radius 1) covers the gap `{5,6}` |
| same, `R0 = 0` | `-1` | The gap `{5,6}` never closes, and a radius-0 lamp covers only one stall |
| `m = 6`, lanterns `(1,0,1,5), (4,2,1,5)`, `c = 2`, `S0 = 1, R0 = 1` | `4` | Counts at minute 4: `[1,1,2,2,2,2]`. Stalls `{0,1}` are one short and fit in one radius-1 window. At minute 3, stalls `0,1,2,5` are short, which spans too far |
| same, `R0 = 0` | `5` | At minute 5 only stall 0 is short, and a radius-0 lamp fixes it |
| same, `c = 3`, `R0 = 9` | `6` | At minute 5 stall 0 has count 1 = c − 2, which no single lamp can fix. At minute 6 every stall has 2 and the portable radius 6 covers the street |

### Constraints
- `1 <= m <= 2 · 10^5`, `0 <= n <= 2 · 10^5`
- `0 <= p[i] < m`, `0 <= t[i] <= 10^9`, `1 <= s[i] <= m`, `0 <= r[i] <= m`
- `1 <= c <= n + 1`, `1 <= S0 <= m`, `0 <= R0 <= m`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Lit areas only ever grow. If the inspector would be happy at minute `T`, would they be unhappy at `T + 1`? And how cheaply can you check one fixed minute?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

For a fixed `T`, every fixed lantern lights one interval of stalls, so per-stall counts come from a **difference array** in O(n + m). The portable lamp adds `+1` on one window of `2ρ + 1` stalls (`ρ = min(R0, S0·T)`). It can rescue only stalls whose count is exactly `c − 1`, and they must all fit in one window.
</details>

<details><summary>Hint 3 — Approach</summary>

`ok(T)`: build the counts. If any stall has `< c − 1`, fail. Otherwise let `first`/`last` be the leftmost/rightmost stalls with count `c − 1`; succeed if there are none or `last − first ≤ 2ρ`. Binary search `T` in `[0, Tmax]`, where after `Tmax = max(t[i] + ⌈r[i]/s[i]⌉, ⌈R0/S0⌉)` nothing grows any more. If `ok(Tmax)` fails, return `−1`.
</details>

## 3. Intuition & step-by-step
**Checking one minute.** Fix `T`. Lantern `i` (if `T ≥ t[i]`) lights `[p[i] − ρᵢ, p[i] + ρᵢ]` clipped to the street, with `ρᵢ = min(r[i], s[i]·(T − t[i]))`. Add `+1` at the left end and `−1` just past the right end of a difference array, then take a prefix sum to get `cnt_T(x)` for every stall in O(n + m).

The portable lamp lights a window of `2ρ + 1` consecutive stalls, `ρ = min(R0, S0·T)`, and contributes at most `+1` anywhere. So:
- a stall with `cnt < c − 1` can never be fixed → infeasible;
- the stalls with `cnt = c − 1` (the "short" set) must all lie inside one window, i.e. `last − first ≤ 2ρ`. Then `q = min(first + ρ, m − 1)` works: if `first + ρ > m − 1`, then `first > m − 1 − ρ`, so `[m − 1 − ρ, m − 1]` still contains `[first, last]`.

This condition is necessary and sufficient, so `ok(T)` is exactly "achievable at minute `T`".

**Monotonicity of `ok(T)`.** Each fixed lantern's lit interval at `T + 1` contains its interval at `T`: once on it stays on, and `min(r, s·(T − t))` is non-decreasing. So `cnt_{T+1}(x) ≥ cnt_T(x)` for every stall. Suppose `ok(T)` holds:
- No stall has `cnt_{T+1} < c − 1`, since counts only rose.
- Short set at `T + 1` ⊆ short set at `T` (a stall that's below `c` at `T + 1` was below `c` at `T`). A subset spans no wider, and `ρ(T + 1) ≥ ρ(T)`.

So `ok(T + 1)` holds, and `ok` is `false…false true…true`.

**Upper bound.** For `T ≥ Tmax`, every radius has reached its cap, so `ok(T) = ok(Tmax)`. If `ok(Tmax)` is false, it is false forever → `−1`.

1. `Tmax = max(⌈R0/S0⌉, max_i (t[i] + ⌈r[i]/s[i]⌉))`. If `!ok(Tmax)`, return `−1`.
2. Lower-bound binary search for the first `T ∈ [0, Tmax]` with `ok(T)`.

**Dry run** (example 3: `m = 6`, lanterns `(1,0,1,5)`, `(4,2,1,5)`, `c = 2`, `S0 = 1`, `R0 = 1`; `Tmax = max(1, 5, 7) = 7`):

| lo | hi | mid | lantern A interval | lantern B interval | counts | short set / span vs 2ρ | ok? |
|---|---|---|---|---|---|---|---|
| — | — | 7 | [0,5] | [0,5] | 2 2 2 2 2 2 | none | yes (so the answer exists) |
| 0 | 7 | 3 | [0,4] | [3,5] | 1 1 1 2 2 1 | {0,1,2,5}: span 5 > 2 | no → lo = 4 |
| 4 | 7 | 5 | [0,5] | [1,5] | 1 2 2 2 2 2 | {0}: span 0 ≤ 2 | yes → hi = 5 |
| 4 | 5 | 4 | [0,5] | [2,5] | 1 1 2 2 2 2 | {0,1}: span 1 ≤ 2 | yes → hi = 4 |

Answer `4`.

## 4. Brute force
```ts
function earliestFullyLitBrute(
  m: number, p: number[], t: number[], s: number[], r: number[],
  c: number, S0: number, R0: number,
): number {
  let horizon = Math.ceil(R0 / S0);
  for (let i = 0; i < p.length; i++) horizon = Math.max(horizon, t[i] + Math.ceil(r[i] / s[i]));
  for (let T = 0; T <= horizon; T++) {
    const cnt = new Array<number>(m).fill(0);
    for (let i = 0; i < p.length; i++) {
      if (T < t[i]) continue;
      const rad = Math.min(r[i], s[i] * (T - t[i]));
      for (let x = 0; x < m; x++) if (Math.abs(x - p[i]) <= rad) cnt[x]++;
    }
    const rad0 = Math.min(R0, S0 * T);
    for (let q = 0; q < m; q++) {
      if (cnt.every((v, x) => v + (Math.abs(x - q) <= rad0 ? 1 : 0) >= c)) return T;
    }
  }
  return -1;
}
```
**Time:** O(Tmax · m · (n + m)) · **Space:** O(m). It simulates minute by minute and tries every placement of the portable lamp. That's only usable when `Tmax` is small, but it relies on neither monotonicity nor the window argument.

## 5. Optimal
```ts
function earliestFullyLit(
  m: number, p: number[], t: number[], s: number[], r: number[],
  c: number, S0: number, R0: number,
): number {
  const n = p.length;
  const diff = new Int32Array(m + 1);
  const ok = (T: number): boolean => {
    diff.fill(0);
    for (let i = 0; i < n; i++) {
      if (T < t[i]) continue;
      const rad = Math.min(r[i], s[i] * (T - t[i]));
      diff[Math.max(0, p[i] - rad)]++;
      diff[Math.min(m - 1, p[i] + rad) + 1]--;
    }
    let cnt = 0;
    let first = -1;
    let last = -1;
    for (let x = 0; x < m; x++) {
      cnt += diff[x];
      if (cnt < c) {
        if (cnt < c - 1) return false; // even the portable lamp can't fix it
        if (first < 0) first = x;
        last = x;
      }
    }
    return first < 0 || last - first <= 2 * Math.min(R0, S0 * T);
  };

  let hi = Math.ceil(R0 / S0);
  for (let i = 0; i < n; i++) hi = Math.max(hi, t[i] + Math.ceil(r[i] / s[i]));
  if (!ok(hi)) return -1;
  let lo = 0;
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (ok(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
```
**Time:** O((n + m) · log Tmax), with `Tmax ≤ 10^9 + m`, so about 31 sweeps of O(n + m) · **Space:** O(m) for the difference array.

## 6. Edge cases checklist
- [ ] No fixed lanterns (`n = 0`, so `c = 1`): the answer is the first `T` with `2·min(R0, S0·T) ≥ m − 1`, or `−1` if `2·R0 < m − 1`
- [ ] Radius 0 still lights the lamp's own stall (switch-on minute, or `R0 = 0`): example 4
- [ ] A stall two or more short (`cnt ≤ c − 2`) is fatal however big the portable lamp is (example 5 at minute 5)
- [ ] Gap that fixed lanterns never close: only the portable lamp can help, otherwise `−1` (examples 1–2)
- [ ] Late switch-on times up to `10^9`: binary search over time, never simulate minute by minute
- [ ] `s[i] · (T − t[i])` can reach `2·10^5 · 2·10^9 = 4·10^14`. It's exact in a double and immediately clamped by `min(r[i], …)`
- [ ] Clip interval ends to `[0, m − 1]` before writing to the difference array, including the `+1` slot at index `m`

## Follow-ups
- **Two portable lamps:** the short stalls must fit in two windows. Greedily cover from the leftmost short stall with the first window and check that the rest fits in the second; still O(m) per check.
- **Minimum number of portable lamps for a fixed minute:** greedy window covering of the short set, which gives an O(m) count. Combine with binary search on `T` for "earliest minute using at most `k` lamps" (monotone for the same reason).
- **Portable lamp must stay where it was hung, but the inspector checks at several minutes:** a fixed `q` must work at every checked minute. Intersect the feasible `q` ranges, `[last − ρ, first + ρ]`, across minutes.
- **Lanterns can be switched off at `e[i]`:** monotonicity in `T` breaks, because counts can drop. Binary search no longer applies; sweep over time with event points instead.
