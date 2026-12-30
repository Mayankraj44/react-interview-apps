# 01 · Drone Relay: Deliver or Recharge at Every Stop (Medium)

> **Pattern:** DP over (position, resource level) · **Target time:** 25 min · **Related:** [Twin-Belt Truck Loading](02-medium-twin-belt-truck-loading.md), [Coupon Checkout Run](../arrays/04-medium-coupon-checkout-run.md)
>
> Original problem written for this repo. The closest well-known problem is "Best Time to Buy and Sell Stock with Cooldown" (a state machine per index). The twist is that the state is a **capped battery level** that recharges by a stop-specific amount, so the number of states is `K + 1`, not 2 or 3.

## 1. Problem
A delivery drone flies along a fixed route of `n` stops, in order. Its battery holds at most `K` charge units and starts with `start` units. At each stop `i` the drone does **exactly one** of:

- **Deliver:** needs at least 1 unit. Spends 1 unit and earns reward `r[i]`.
- **Recharge:** the stop's pad adds `g[i]` units, capped at `K`: `battery = min(K, battery + g[i])`. Earns nothing.

Return the maximum total reward over the whole route.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `r = [5,8,3,9], g = [1,1,2,1], K = 2, start = 1` | `17` | Recharge, deliver 8, recharge, deliver 9. Delivering 5 first (greedy) reaches at most 14 |
| `r = [4,4,4], g = [0,0,0], K = 3, start = 1` | `4` | The pads are dead; one unit means one delivery |
| `r = [10,1,1,10], g = [2,2,2,2], K = 2, start = 0` | `11` | Stop 0 must recharge. Then one cheap delivery and a recharge, or the other way round, and then deliver 10 |
| `r = [7], g = [5], K = 5, start = 0` | `0` | No charge at the only stop |

### Constraints
- `1 <= n <= 5000`
- `1 <= K <= 1000`, `0 <= start <= K`
- `1 <= r[i] <= 10^9`, `0 <= g[i] <= K`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Greedy fails both ways: delivering early can waste the one unit you needed for a big reward later, and recharging early can be wasted by the cap. What do you need to know about the past to decide at stop `i`?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Only the **current battery level** matters, not how you got there. Let `dp[b]` = best reward so far ending with exactly `b` units (−∞ if unreachable). There are only `K + 1` levels.
</details>

<details><summary>Hint 3 — Approach</summary>

For each stop, build `next` from `dp`: recharge sends `b → min(K, b + g[i])` with the same reward; deliver sends `b → b − 1` (if `b ≥ 1`) with `+ r[i]`. Take the max on collisions. The answer is `max(dp)` after the last stop.
</details>

## 3. Intuition & step-by-step
The decisions interact only through the battery. Two histories that reach stop `i` with the same charge have identical futures, so you only keep the better one. That's the whole DP: the state is `(stop, battery)`, there are two transitions, and the cap is just `min(K, ·)` in one of them.

1. `dp = [−∞] * (K + 1)`, `dp[start] = 0`.
2. For each stop `i`: `next = [−∞] * (K + 1)`. For every reachable `b`:
   - `next[min(K, b + g[i])] = max(…, dp[b])`
   - if `b ≥ 1`: `next[b − 1] = max(…, dp[b] + r[i])`
3. `dp = next`. After all stops, return `max(dp)`. Some level is always reachable, since recharging is always allowed.

**Dry run** (`r = [5,8,3,9]`, `g = [1,1,2,1]`, `K = 2`, `start = 1`; `dp` listed as `[b=0, b=1, b=2]`, `−` = unreachable):

| stop | r, g | transitions used | dp after |
|---|---|---|---|
| start | | | `[−, 0, −]` |
| 0 | 5, 1 | b1: charge→2 (0), deliver→0 (5) | `[5, −, 0]` |
| 1 | 8, 1 | b0: charge→1 (5); b2: charge→2 (0), deliver→1 (8) | `[−, 8, 0]` |
| 2 | 3, 2 | b1: charge→2 (8), deliver→0 (11); b2: charge→2 (0), deliver→1 (3) | `[11, 3, 8]` |
| 3 | 9, 1 | b0: charge→1 (11); b1: charge→2 (3), deliver→0 (12); b2: charge→2 (8), deliver→1 (17) | `[12, 17, 8]` |

Answer `max = 17`.

## 4. Brute force
```ts
function maxDroneRewardBrute(r: number[], g: number[], K: number, start: number): number {
  const go = (i: number, b: number): number => {
    if (i === r.length) return 0;
    let best = go(i + 1, Math.min(K, b + g[i])); // recharge
    if (b >= 1) best = Math.max(best, r[i] + go(i + 1, b - 1)); // deliver
    return best;
  };
  return go(0, start);
}
```
**Time:** O(2^n) · **Space:** O(n) recursion. Memoising `go` on `(i, b)` already gives the optimal complexity; the bottom-up version below just avoids deep recursion at `n = 5000`.

## 5. Optimal
```ts
function maxDroneReward(r: number[], g: number[], K: number, start: number): number {
  const NEG = -Infinity;
  let dp = new Float64Array(K + 1).fill(NEG);
  let next = new Float64Array(K + 1);
  dp[start] = 0;
  for (let i = 0; i < r.length; i++) {
    next.fill(NEG);
    for (let b = 0; b <= K; b++) {
      const cur = dp[b];
      if (cur === NEG) continue;
      const up = Math.min(K, b + g[i]);
      if (cur > next[up]) next[up] = cur; // recharge
      if (b >= 1 && cur + r[i] > next[b - 1]) next[b - 1] = cur + r[i]; // deliver
    }
    [dp, next] = [next, dp];
  }
  let best = 0;
  for (let b = 0; b <= K; b++) if (dp[b] > best) best = dp[b];
  return best;
}
```
**Time:** O(n · K) = 5·10^6 steps at the limits · **Space:** O(K) with two rolling rows.

The largest answer is `5000 · 10^9 = 5·10^12`, well inside exact double range (2^53 ≈ 9·10^15). In Java/C++ use `long`.

## 6. Edge cases checklist
- [ ] `start = 0`: stop 0 is forced to recharge
- [ ] All `g[i] = 0`: the answer is the sum of the `start` largest rewards (the DP finds it without special-casing)
- [ ] `g[i] = K`: a full refill; the cap `min(K, ·)` must still apply
- [ ] Recharging at full battery is legal but useless; it must not crash or index past `K`
- [ ] `n = 1`: deliver if `start ≥ 1`, otherwise `0`
- [ ] Sums up to 5·10^12: no overflow in a JS double; use `long` elsewhere

## Follow-ups
- **Delivery costs `c[i]` units instead of 1:** the deliver edge becomes `b → b − c[i]`. Same O(n · K).
- **A third option "skip" that costs nothing:** it is dominated by recharge (never worse), so the answer doesn't change. Say why before coding it.
- **`K` up to 10^9:** charge above `n` can never be spent (at most one delivery per stop), so clamp every level to `min(K, n)`. With `b ≥ n` every remaining plan is feasible both before and after clamping. That gives O(n · min(K, n)).
- **Reconstruct the plan:** keep a parent pointer per `(i, b)`, O(n · K) memory, or recompute backwards from the final best level.
