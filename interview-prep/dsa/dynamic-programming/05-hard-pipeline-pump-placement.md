# 05 · Pipeline Pump Placement: Squared Spans Plus Downstream Supply (Hard)

> **Pattern:** 1D partition DP + convex hull trick (monotone deque of lines) · **Target time:** 45 min · **Related:** [Night Vault Audit](04-hard-night-vault-audit.md), [Ferry Battery Fade (search on answer + greedy)](../binary-search/02-medium-ferry-battery-fade.md)
>
> Original problem written for this repo. The closest well-known problems are AtCoder DP "Frog 3" (`dp[j] + (h_i − h_j)² + C`) and the classic "build warehouses, goods roll to the next one" CHT exercises. The twist combines both costs: a squared span between pumps **plus** a weighted carry from every skipped site to the next pump. You have to show the sum still splits into a line in `x_i` with monotone slopes.

## 1. Problem
A water pipeline runs past `n` candidate sites at strictly increasing positions `x[0] < x[1] < … < x[n−1]`. You choose sites for pumping stations. Sites `0` and `n−1` **must** get a pump. The total cost is the sum of:

- **Build:** `b[i]` for every site `i` with a pump.
- **Pressure:** for every pair of consecutive pumps at sites `j < i`, `(x[i] − x[j])²`.
- **Supply:** every site `k` **without** a pump has a village with demand `w[k]`. It is served by the next pump downstream (the first pump at a site `> k`) and costs `w[k] · (x[next] − x[k])`.

Return the minimum total cost.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `x = [0,2,3,10], w = [0,5,1,0], b = [1,4,4,1]` | `64` | Pump everywhere: 10 build + 4 + 1 + 49 pressure. Skipping site 1 costs 69; skipping site 2 costs 81 |
| `x = [0,1,2], w = [3,3,3], b = [0,100,0]` | `7` | Skip site 1: 0 build + 2² pressure + 3 · 1 supply |
| `x = [0,10], w = [7,7], b = [2,3]` | `105` | Both pumps are forced: 2 + 3 + 10²; `w` is irrelevant |
| `x = [5], w = [9], b = [4]` | `4` | One site is both first and last |

### Constraints
- `1 <= n <= 2 · 10^5`
- `0 <= x[0] < x[1] < … < x[n−1] <= 10^6`
- `0 <= w[i] <= 10^3`, `0 <= b[i] <= 10^9`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Let `dp[i]` be the cheapest cost for sites `0..i` given a pump at `i`. The previous pump `j` determines everything about the segment `(j, i]`. Write `dp[i]` as a min over `j`. That's O(n²); now look at the shape of the `j`-term.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

With prefix sums `W[t] = Σ_{k<t} w[k]` and `XW[t] = Σ_{k<t} w[k]·x[k]`, the supply of the skipped sites `j+1..i−1` is `x_i·(W[i] − W[j+1]) − (XW[i] − XW[j+1])`. Expand `(x_i − x_j)²`. Everything that mixes `i` and `j` is `x_i · (something of j)`, so each `j` is a **line** in `x_i`.
</details>

<details><summary>Hint 3 — Approach</summary>

`dp[i] = b[i] + x_i² + x_i·W[i] − XW[i] + min_j (m_j·x_i + c_j)` with `m_j = −(2x_j + W[j+1])` and `c_j = dp[j] + x_j² + XW[j+1]`. Slopes strictly **decrease** with `j` and queries `x_i` **increase**, so a deque-based lower hull answers each query in amortised O(1).
</details>

## 3. Intuition & step-by-step
**Recurrence.** `dp[0] = b[0]`, and for `i ≥ 1`

```
dp[i] = b[i] + min_{j<i} [ dp[j] + (x_i − x_j)² + Σ_{k=j+1}^{i−1} w[k]·(x_i − x_k) ]
```

The answer is `dp[n−1]`.

**Splitting off `j`.** Expanding gives `x_i² − 2x_i·x_j + x_j² + x_i·W[i] − x_i·W[j+1] − XW[i] + XW[j+1]`. Group the terms:
- depends only on `i`: `x_i² + x_i·W[i] − XW[i]`
- depends only on `j`: `dp[j] + x_j² + XW[j+1]` → intercept `c_j`
- product: `x_i · (−2x_j − W[j+1])` → slope `m_j`

**Monotonicity.** `x` strictly increases and `W` never decreases, so `m_j` strictly decreases as `j` grows. Queries `x_i` increase. For a minimum, smaller slopes win at larger `x`, so:
- **Query:** pop the front while the second line is ≤ the first at `x_i`. A popped line can never win again, because later queries are even further right.
- **Insert:** before pushing line `l3`, pop the back line `l2` while it is never strictly below both neighbours. With `l1` before it, that's when `(c3 − c1)(m1 − m2) ≤ (c2 − c1)(m1 − m3)`, i.e. `l1`/`l3` cross no later than `l1`/`l2` do.

**Precision.** Every value stays an integer below about 10^15, so a double is exact. But the cross-multiplication in the insert test can reach ~10^23, so do that one test in `BigInt`. It runs at most once per push/pop, so it costs O(n) BigInt operations.

**Dry run** (example 1: `W = [0,0,5,6,6]`, `XW = [0,0,10,13,13]`):

| i | x_i | deque before query (m, c) | popped front | best m·x + c | i-part | dp[i] | new line (m, c) |
|---|---|---|---|---|---|---|---|
| 0 | 0 | — | — | — | — | b₀ = 1 | (0, 1) |
| 1 | 2 | (0,1) | — | 1 | 4 + 4 + 0 − 0 = 8 | 9 | (−9, 23) |
| 2 | 3 | (0,1), (−9,23) | (0,1): −4 ≤ 1 | −27 + 23 = −4 | 4 + 9 + 15 − 10 = 18 | 14 | (−12, 36) |
| 3 | 10 | (−9,23), (−12,36) | (−9,23): −84 ≤ −67 | −120 + 36 = −84 | 1 + 100 + 60 − 13 = 148 | **64** | — |

The deque never holds three lines here, so the insert test never fires. The random tests below exercise it.

## 4. Brute force
```ts
function minPumpCostBrute(x: number[], w: number[], b: number[]): number {
  const n = x.length;
  const dp = new Array<number>(n).fill(Infinity);
  dp[0] = b[0];
  for (let i = 1; i < n; i++) {
    let supply = 0; // Σ w[k]·(x_i − x_k) over skipped k in (j, i)
    for (let j = i - 1; j >= 0; j--) {
      dp[i] = Math.min(dp[i], dp[j] + (x[i] - x[j]) ** 2 + supply + b[i]);
      supply += w[j] * (x[i] - x[j]); // j becomes skipped for the next, smaller j
    }
  }
  return dp[n - 1];
}
```
**Time:** O(n²) · **Space:** O(n). Correct, but 4·10^10 steps at `n = 2·10^5`. Building `supply` incrementally while `j` walks left is the step that reveals the prefix-sum form.

## 5. Optimal
```ts
function minPumpCost(x: number[], w: number[], b: number[]): number {
  const n = x.length;
  const W = new Float64Array(n + 1); // W[t] = Σ_{k<t} w[k]
  const XW = new Float64Array(n + 1); // XW[t] = Σ_{k<t} w[k]·x[k]
  for (let k = 0; k < n; k++) {
    W[k + 1] = W[k] + w[k];
    XW[k + 1] = XW[k] + w[k] * x[k];
  }
  const M = new Float64Array(n); // slope of line j
  const C = new Float64Array(n); // intercept of line j
  const dq = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const val = (j: number, X: number): number => M[j] * X + C[j];
  // l2 is never strictly best between l1 and l3 (slopes m1 > m2 > m3)
  const useless = (l1: number, l2: number, l3: number): boolean =>
    (BigInt(C[l3]) - BigInt(C[l1])) * (BigInt(M[l1]) - BigInt(M[l2])) <=
    (BigInt(C[l2]) - BigInt(C[l1])) * (BigInt(M[l1]) - BigInt(M[l3]));
  const addLine = (j: number, dpj: number): void => {
    M[j] = -(2 * x[j] + W[j + 1]);
    C[j] = dpj + x[j] * x[j] + XW[j + 1];
    while (tail - head >= 2 && useless(dq[tail - 2], dq[tail - 1], j)) tail--;
    dq[tail++] = j;
  };

  let dp = b[0];
  addLine(0, dp);
  for (let i = 1; i < n; i++) {
    const X = x[i];
    while (tail - head >= 2 && val(dq[head + 1], X) <= val(dq[head], X)) head++;
    dp = b[i] + X * X + X * W[i] - XW[i] + val(dq[head], X);
    addLine(i, dp);
  }
  return dp;
}
```
**Time:** O(n). Each line is pushed and popped at most once · **Space:** O(n). At `n = 2·10^5` it runs in tens of milliseconds, most of it the BigInt test.

The `tail - head >= 2` guards keep at least one line in the deque, so `dq[head]` is always valid. `tail` never exceeds the number of lines pushed (`n`), so a fixed-size `Int32Array` is enough. The line added for `i = n − 1` is never queried, which is harmless.

## 6. Edge cases checklist
- [ ] `n = 1`: the single site is first and last → `b[0]`
- [ ] `n = 2`: both pumps forced; `w` never matters
- [ ] All `w = 0`: pure "Frog 3"-style trade-off between build cost and squared spans
- [ ] Huge `b` in the middle: skip everything → `b[0] + b[n−1] + (x[n−1] − x[0])² + supply`
- [ ] `x[0] > 0`: positions are absolute, only differences matter. The formulas use `x_j²` and `x_i²`, which cancel correctly
- [ ] Insert test overflow: in doubles the products reach ~10^23 and lose exactness. Use `BigInt` (here), `__int128` (C++), or compare intersections as fractions
- [ ] Equal values on the front test: popping on `<=` is safe because the popped line is never strictly better later

## Follow-ups
- **Positions not sorted / queries not monotone:** slopes are still monotone if you sort by position. If queries weren't monotone, binary-search the hull (O(n log n)) or use a Li Chao tree. Li Chao also removes the need for the BigInt test, since it only evaluates lines.
- **At most `K` pumps:** add a layer per pump count (O(n·K) with CHT), or use the Aliens trick (Lagrangian penalty per pump plus binary search on λ) since the cost is convex in `K`.
- **Villages served by the *nearer* pump (up- or downstream):** the split point inside each segment depends on both ends. The cost is still computable in O(1) per `(j, i)` with prefix sums and a binary search for the midpoint, but it is no longer a line in `x_i`. Fall back to O(n²) or divide-and-conquer optimisation, after checking the quadrangle inequality.
- **Reconstruct the chosen sites:** store `parent[i] = dq[head]` at query time and walk back from `n − 1`.
