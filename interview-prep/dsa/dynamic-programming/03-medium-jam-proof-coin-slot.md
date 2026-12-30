# 03 · Jam-Proof Coin Slot: Count Insertion Orders Without Three-in-a-Row (Medium)

> **Pattern:** counting DP (ordered sums) with a "last item + run length" state and complement counting · **Target time:** 30 min · **Related:** [Drone Relay](01-medium-drone-relay-battery.md), [Twin-Belt Truck Loading](02-medium-twin-belt-truck-loading.md)
>
> Original problem written for this repo. The closest well-known problem is "Combination Sum IV" (count ordered sequences that sum to a target). The twist is a **run-length ban**: the same denomination may not be inserted three times in a row. The new count has to be built from "sequences that do *not* end in coin `c`", which is a subtraction trick most candidates haven't seen.

## 1. Problem
An old parking meter takes coins one at a time. Its sensor **jams** if the same denomination is inserted **three times in a row**. Two in a row is fine.

Given the distinct denominations `coins` and a fare `V`, count the **insertion sequences** (order matters) whose coins sum to exactly `V` and never contain three equal consecutive coins. Return the count modulo `10^9 + 7`.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `coins = [1,2], V = 4` | `4` | `1+1+2`, `1+2+1`, `2+1+1`, `2+2`. `1+1+1+1` jams |
| `coins = [2,3], V = 7` | `3` | `2+2+3`, `2+3+2`, `3+2+2` |
| `coins = [1], V = 2` | `1` | `1+1` is allowed |
| `coins = [1], V = 3` | `0` | The only sequence, `1+1+1`, jams |
| `coins = [5], V = 3` | `0` | Fare can't be reached |

### Constraints
- `1 <= coins.length <= 100`, denominations are distinct
- `1 <= coins[i] <= 10^4`
- `1 <= V <= 10^4`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Without the jam rule, `ways[v] = Σ ways[v − c]`. Which of those sequences become illegal once you append `c`?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Appending `c` is illegal only if the sequence already ends in `c, c`. So track, for each sum `v` and coin `c`: `one[v][c]` = legal sequences ending in **exactly one** trailing `c`, and `two[v][c]` = ending in exactly two. And `total[v]` = all legal sequences for `v`.
</details>

<details><summary>Hint 3 — Approach</summary>

- `one[v][c] = total[v−c] − one[v−c][c] − two[v−c][c]` (append `c` to anything that doesn't already end in `c`)
- `two[v][c] = one[v−c][c]` (append a second `c`)
- `total[v] = Σ_c (one[v][c] + two[v][c])`, with `total[0] = 1`.

That's O(1) per `(v, c)`.
</details>

## 3. Intuition & step-by-step
Every legal sequence ending in `c` ends in a run of length 1 or 2 of that coin. Removing the last coin gives a legal sequence for `v − c`:
- If the run was length 1, the shorter sequence ends in something **other than `c`** (or is empty). Count those by complement: everything for `v − c` minus the ones ending in `c`.
- If the run was length 2, the shorter sequence ends in exactly one `c`.

This is a bijection, so there's no double counting. Subtraction under a modulus can go negative, so normalise with `((x % M) + M) % M`.

1. `total[0] = 1`; all `one`, `two` start at 0.
2. For `v = 1..V`, for each coin `c ≤ v`: apply the two formulas, then add both to `total[v]`.
3. Return `total[V]`.

**Dry run** (`coins = [1,2]`, `V = 4`):

| v | one[v][1] | two[v][1] | one[v][2] | two[v][2] | total[v] |
|---|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 | 1 |
| 1 | 1 − 0 − 0 = 1 | 0 | — | — | 1 |
| 2 | 1 − 1 − 0 = 0 | one[1][1] = 1 | 1 − 0 − 0 = 1 | 0 | 2 |
| 3 | 2 − 0 − 1 = 1 | one[2][1] = 0 | 1 − 0 − 0 = 1 | 0 | 2 |
| 4 | 2 − 1 − 0 = 1 | one[3][1] = 1 | 2 − 1 − 0 = 1 | one[2][2] = 1 | **4** |

At `v = 3`, `two[3][1] = 0` because the only sequence for 3 that ends in `1, 1` is `1+1+1`, which jams. At `v = 4` the four counted sequences are `1+2+1`, `2+1+1`, `1+1+2`, `2+2`.

## 4. Brute force
```ts
function countJamFreeBrute(coins: number[], V: number): number {
  const go = (left: number, last: number, run: number): number => {
    if (left === 0) return 1;
    let ways = 0;
    for (const c of coins) {
      if (c > left) continue;
      const nextRun = c === last ? run + 1 : 1;
      if (nextRun >= 3) continue; // jam
      ways += go(left - c, c, nextRun);
    }
    return ways;
  };
  return go(V, -1, 0) % 1_000_000_007;
}
```
**Time:** exponential (it enumerates every sequence) · **Space:** O(V) recursion. Only usable for tiny `V`, where the exact count is small enough not to need a modulus mid-way.

## 5. Optimal
```ts
function countJamFree(coins: number[], V: number): number {
  const MOD = 1_000_000_007;
  const d = coins.length;
  const total = new Array<number>(V + 1).fill(0);
  total[0] = 1;
  const one = new Int32Array((V + 1) * d); // one[v*d + k]: ends in exactly one coins[k]
  const two = new Int32Array((V + 1) * d); // two[v*d + k]: ends in exactly two coins[k]
  for (let v = 1; v <= V; v++) {
    let t = 0;
    for (let k = 0; k < d; k++) {
      const c = coins[k];
      if (c > v) continue;
      const p = (v - c) * d + k;
      const o = (((total[v - c] - one[p] - two[p]) % MOD) + MOD) % MOD;
      const tw = one[p];
      one[v * d + k] = o;
      two[v * d + k] = tw;
      t = (t + o + tw) % MOD;
    }
    total[v] = t;
  }
  return total[V];
}
```
**Time:** O(V · d) = 10^6 steps at the limits · **Space:** O(V · d) ≈ 8 MB as two `Int32Array`s. Every stored value is below `MOD < 2^31`, so `Int32Array` is safe, and no intermediate sum exceeds `3 · MOD`, which keeps it exact in a double.

## 6. Edge cases checklist
- [ ] Single denomination `c`: the answer is 1 if `V = c` or `V = 2c`, otherwise 0
- [ ] Coins larger than `V`: skipped (`c > v`)
- [ ] Unreachable fare (`coins = [5], V = 3`) → 0
- [ ] The modulus subtraction goes negative: normalise, or the answer comes out negative
- [ ] Order matters: `1+2` and `2+1` are different sequences. If the interviewer meant multisets, it's a different problem (see Follow-ups)
- [ ] `total[0] = 1` (the empty sequence) seeds everything; it doesn't end in any coin

## Follow-ups
- **Jam after `L` in a row:** keep `run[v][c][1..L−1]`. `run[·][·][1]` uses the same complement formula and `run[·][·][t] = run[v−c][c][t−1]`, giving O(V · d · L).
- **No two equal coins adjacent (`L = 2`):** only `one` survives: `one[v][c] = total[v−c] − one[v−c][c]`.
- **Unordered (multisets):** the run rule no longer makes sense; it becomes "each coin at most twice", a bounded knapsack count.
- **Fewest coins instead of counting:** same states, swap `+` for `min`. Then the complement trick doesn't work (you can't subtract a min), so keep the best value over "previous coin ≠ c" with the top-2 trick.
