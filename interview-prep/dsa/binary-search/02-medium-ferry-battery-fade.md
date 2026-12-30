# 02 · Ferry Battery Fade: Smallest Battery When Every Fast-Charge Wears It Down (Medium)

> **Pattern:** binary search on the answer + greedy "farthest reachable stop" feasibility check (with a dominance proof) · **Target time:** 25 min · **Related:** [05 Night-Market Lanterns (BS on answer + sweep)](05-hard-night-market-lantern-warmup.md), [01 Ferris Wheel Telemetry](01-medium-ferris-wheel-safety-arc.md), [Drone Relay (DP over battery level)](../dynamic-programming/01-medium-drone-relay-battery.md)
>
> Original problem written for this repo. The closest well-known problems are "Minimum Number of Refueling Stops" and the "minimise the maximum gap with `k` stops" family; the twist is **capacity fade**: every charge permanently shrinks the battery, so legs get shorter as you go. Stopping more often now has a cost, and you have to re-prove that the greedy is optimal.

## 1. Problem
An electric ferry travels along a straight route from km `0` to km `D`. Charging docks sit at strictly increasing positions `docks[0..n−1]`, all strictly between `0` and `D`. The ferry leaves km 0 fully charged with a battery of range `W` km (an integer you choose).

At a dock it may **fast-charge**, which refills it to its current full range. Each fast-charge degrades the cells, though: after the `j`-th charge, the full range is `W − j·d`. So the first leg can cover at most `W` km, the second at most `W − d`, the third at most `W − 2d`, and so on. A leg with range `≤ 0` covers nothing. At most `k` fast-charges are allowed.

Return the **minimum integer `W`** that lets the ferry reach km `D`. (`W = D` always works with zero charges.)

### Examples
| Input | Output | Explanation |
|---|---|---|
| `docks = [3,6,9,12], D = 15, k = 4, d = 1` | `6` | Legs of 6, 5, 4: 0→6→9→12, then the 4th leg (range 3) reaches 15. `W = 5` stalls at 9 with range 2. Without fade the answer would be 3 |
| `docks = [5,10], D = 20, k = 2, d = 3` | `13` | 0→10 (range 13), then 10→20 (range 10). `W = 12` leaves only 9 km for the second leg |
| `docks = [3,6,9,12], D = 15, k = 1, d = 5` | `11` | 0→9, then range 6 reaches 15 |
| `docks = [], D = 10, k = 3, d = 1` | `10` | No docks, so one leg |

### Constraints
- `0 <= n <= 2 · 10^5`, `0 < docks[0] < … < docks[n−1] < D <= 10^9`
- `0 <= k <= 2 · 10^5`
- `0 <= d <= 10^9`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Checking a given `W` is much easier than finding the best one. If `W` works, does `W + 1` work? Every leg gets exactly 1 km longer.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

For a fixed `W`, the legs' ranges `W, W−d, W−2d, …` are fixed in advance, whatever stops you pick. Compare any plan with "always sail to the **farthest** dock in range". After `j` legs, greedy is at least as far along as the other plan.
</details>

<details><summary>Hint 3 — Approach</summary>

Binary search `W` in `[1, D]`. Feasibility: simulate legs. If `D` is in range, succeed. Otherwise move a pointer to the farthest dock within `pos + range`. Fail if the pointer didn't move, the range is `≤ 0`, or the charges are used up.
</details>

## 3. Intuition & step-by-step
**Monotonicity of the predicate `reaches(W)`.** Take any successful plan for `W` (a sequence of stops). With `W + 1`, leg `j` has range `W + 1 − j·d > W − j·d`, so every leg of the same plan is still within range and it still succeeds. So `reaches` is `false…false true…true` over `W`. It is true at `W = D`, so the smallest true `W` exists in `[1, D]`.

**Why greedy decides `reaches(W)`.** Let `g_j` be greedy's position after `j` legs and `o_j` that of any valid plan. Claim: `g_j ≥ o_j`. For `j = 0`, both are 0. Suppose `g_j ≥ o_j`. Leg `j` has the same range `c_j = W − j·d` for both, because it depends only on how many charges came before, not where they happened. The other plan's next stop satisfies `o_{j+1} ≤ o_j + c_j ≤ g_j + c_j`. Greedy picks the farthest dock `≤ g_j + c_j`, so `g_{j+1} ≥ o_{j+1}`. Hence if any plan reaches `D` on leg `j`, greedy can too, using no more charges.

The fade is what makes this argument necessary. Since the range depends on the leg number, "stop early to top up" never helps: it uses up a leg of the same range and gets less far.

1. `lo = 1`, `hi = D`.
2. `reaches(W)`: `pos = 0`, `ptr = −1` (last dock used). For `j = 0, 1, …`:
   - `range = W − j·d`. If `range ≤ 0`, fail. If `pos + range ≥ D`, succeed. If `j = k`, fail.
   - Advance `ptr` while the next dock is `≤ pos + range`. If it didn't move, fail. Otherwise `pos = docks[ptr]`.
3. Standard lower-bound binary search for the first `W` with `reaches(W)`.

**Dry run** (`docks = [3,6,9,12]`, `D = 15`, `k = 4`, `d = 1`):

| lo | hi | mid | legs (range: from → to) | reaches? |
|---|---|---|---|---|
| 1 | 15 | 8 | 8: 0→6 · 7: 6→12 · 6: 12→15 ✓ | yes → hi = 8 |
| 1 | 8 | 4 | 4: 0→3 · 3: 3→6 · 2: 6→? (next dock 9 > 8) | no → lo = 5 |
| 5 | 8 | 6 | 6: 0→6 · 5: 6→9 · 4: 9→12 · 3: 12→15 ✓ | yes → hi = 6 |
| 5 | 6 | 5 | 5: 0→3 · 4: 3→6 · 3: 6→9 · 2: 9→? (12 > 11) | no → lo = 6 |

`lo = hi = 6`.

## 4. Brute force
```ts
function minFerryCapacityBrute(docks: number[], D: number, k: number, d: number): number {
  const n = docks.length;
  for (let W = 1; W <= D; W++) {
    // can[j][i]: the ferry can be at dock i having just made its j-th charge there
    let cur = new Array<boolean>(n).fill(false);
    let atStart = true; // j = 0: at km 0, no charges yet
    for (let j = 0; j <= k; j++) {
      const range = W - j * d;
      if (range <= 0) break;
      const from: number[] = atStart ? [0] : [];
      if (!atStart) for (let i = 0; i < n; i++) if (cur[i]) from.push(docks[i]);
      if (from.length === 0) break;
      if (from.some((p) => D - p <= range)) return W;
      const next = new Array<boolean>(n).fill(false);
      for (const p of from) for (let i = 0; i < n; i++) if (docks[i] > p && docks[i] - p <= range) next[i] = true;
      cur = next;
      atStart = false;
    }
  }
  return D;
}
```
**Time:** O(D · k · n²) · **Space:** O(n). It tries every `W` and, for each, every set of reachable stops leg by leg. No greedy and no monotonicity assumption, which makes it a good oracle for the optimal version.

## 5. Optimal
```ts
function minFerryCapacity(docks: number[], D: number, k: number, d: number): number {
  const reaches = (W: number): boolean => {
    let pos = 0;
    let ptr = -1; // index of the dock we are sitting at (-1 = start)
    for (let charges = 0; ; charges++) {
      const range = W - charges * d;
      if (range <= 0) return false;
      if (pos + range >= D) return true;
      if (charges === k) return false;
      let next = ptr;
      while (next + 1 < docks.length && docks[next + 1] <= pos + range) next++;
      if (next === ptr) return false; // no dock ahead within range
      ptr = next;
      pos = docks[next];
    }
  };
  let lo = 1;
  let hi = D; // reaches(D) is always true
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (reaches(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
```
**Time:** O(n log D). Each check is O(n): the pointer only moves forward, and every loop iteration either moves it or returns · **Space:** O(1) extra.

## 6. Edge cases checklist
- [ ] No docks → `D`
- [ ] `k = 0` → `D` (one leg)
- [ ] `d = 0` reduces to "minimise the longest leg with at most `k` stops": `[3,6,9,12], D = 15, k = 4` → `3`
- [ ] Large `d`: later legs have range `≤ 0`. Check `range ≤ 0` before using it, because a negative range must not count as "reached"
- [ ] `charges · d` can reach `2·10^5 · 10^9 = 2·10^14`, which is still exact in a double (< 2^53). It never even gets there, because the loop exits once the range is `≤ 0`
- [ ] Greedy may use **fewer** than `k` charges (example 1 uses 3 of 4). Never force extra stops
- [ ] Dock exactly at `pos + range`: reachable (`≤`)

## Follow-ups
- **Minimise the number of charges for a given `W`:** this is the same greedy. The dominance proof shows it finishes on the earliest possible leg.
- **Charging restores only `f%` of the current range** (multiplicative fade `W·f^j`): monotonicity and dominance are unchanged, because the range still depends only on `j`. Swap the formula.
- **Fade depends on the dock** (dock `i` costs `d_i` capacity): the range now depends on *which* docks you used. Greedy dominance breaks, since the farthest dock might be the most damaging. Fall back to a DP over `(dock, capacity)` or Dijkstra-like labels, as in [Drone Relay](../dynamic-programming/01-medium-drone-relay-battery.md).
- **Real-valued positions:** binary search on reals with a tolerance, or note that the answer is always `docks[b] − docks[a] + j·d` for some legs, a finite candidate set.
