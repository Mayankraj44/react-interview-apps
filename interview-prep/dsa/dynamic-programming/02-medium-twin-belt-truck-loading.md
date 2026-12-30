# 02 · Twin-Belt Truck Loading: Merge Two Queues for the Shortest Round Trip (Medium)

> **Pattern:** 2D DP over two sequences + "who supplied the last item" flag · **Target time:** 30 min · **Related:** [Drone Relay](01-medium-drone-relay-battery.md), [Jam-Proof Coin Slot](03-medium-jam-proof-coin-slot.md)
>
> Original problem written for this repo. The closest well-known problem is "Interleaving String" (merge two sequences preserving order). The twist is that the merge has a **cost that depends on neighbouring items**, so the state also has to remember which belt supplied the last item.

## 1. Problem
Two conveyor belts feed a single delivery truck. Belt A carries parcels for zones `A[0], A[1], …` and belt B carries parcels for zones `B[0], B[1], …`. Zones are points on a straight road, with the depot at zone `0`. The loader can take only the **front** parcel of either belt, so the load order is an interleaving of `A` and `B` that keeps each belt's order.

The truck delivers in load order: it starts at the depot, drives to each parcel's zone in turn, then returns to the depot. Driving from zone `u` to zone `v` costs `|u − v|`. Return the minimum total driving distance.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `A = [3,1], B = [2,4]` | `8` | Order 2, 3, 4, 1: 2 + 1 + 1 + 3, then 1 back to the depot |
| `A = [5,5], B = [1]` | `10` | Any trip that reaches zone 5 costs at least 2 · 5 |
| `A = [2], B = [2]` | `4` | Same zone twice: the second leg costs 0 |
| `A = [1,9,1], B = [9,1,9]` | `34` | Order 1, 9, 9, 1, 1, 9: 1 + 8 + 0 + 8 + 0 + 8 + 9 |

### Constraints
- `1 <= A.length, B.length <= 3000`
- `0 <= A[i], B[j] <= 10^6`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

After loading `i` parcels from A and `j` from B, the remaining choices don't care about the order you used so far. What do they care about?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

They care about where the truck currently is, and that is the last parcel loaded: either `A[i−1]` or `B[j−1]`. So the state is `(i, j, last ∈ {A, B})`, giving `2 · (n+1) · (m+1)` states.
</details>

<details><summary>Hint 3 — Approach</summary>

`dpA[i][j]` = min distance having loaded `A[0..i)` and `B[0..j)` with `A[i−1]` loaded last; `dpB[i][j]` symmetric. Each state comes from `(i−1, j)` or `(i, j−1)` with either flag, paying the jump from the previous last zone. The answer is `min(dpA[n][m] + A[n−1], dpB[n][m] + B[m−1])`. Rows depend only on the previous row, so keep two rows.
</details>

## 3. Intuition & step-by-step
Two partial loads that used the same number of parcels from each belt and ended on the same parcel are interchangeable for the future. Keep the cheaper one. Ending on a parcel means ending at its zone, and that's the only thing the next leg depends on.

**Transitions** (pull form):
- `dpA[i][j]` (last = `A[i−1]`): from `dpA[i−1][j] + |A[i−2] − A[i−1]|` or `dpB[i−1][j] + |B[j−1] − A[i−1]|`. Base: `dpA[1][0] = A[0]` (from the depot).
- `dpB[i][j]` (last = `B[j−1]`): from `dpA[i][j−1] + |A[i−1] − B[j−1]|` or `dpB[i][j−1] + |B[j−2] − B[j−1]|`. Base: `dpB[0][1] = B[0]`.
- Unreachable states (`dpA[0][·]`, `dpB[·][0]`) are `∞`.

1. Iterate `i = 0..n` (rows), `j = 0..m`. Compute `dpA[i][j]` from the previous row and `dpB[i][j]` from the current row.
2. Return `min(dpA[n][m] + A[n−1], dpB[n][m] + B[m−1])`, adding the drive home.

**Dry run** (`A = [3,1]`, `B = [2,4]`):

| (i, j) | dpA (last = A[i−1]) | dpB (last = B[j−1]) |
|---|---|---|
| (0,1) | ∞ | base 2 |
| (0,2) | ∞ | 2 + \|2−4\| = 4 |
| (1,0) | base 3 | ∞ |
| (1,1) | dpB(0,1) + \|2−3\| = 3 | dpA(1,0) + \|3−2\| = 4 |
| (1,2) | dpB(0,2) + \|4−3\| = 5 | min(dpA(1,1) + 1, dpB(1,1) + 2) = 4 |
| (2,0) | 3 + \|3−1\| = 5 | ∞ |
| (2,1) | min(3 + 2, 4 + 1) = 5 | dpA(2,0) + \|1−2\| = 6 |
| (2,2) | min(dpA(1,2) + 2, dpB(1,2) + 3) = 7 | min(dpA(2,1) + 3, dpB(2,1) + 2) = 8 |

Answer `min(7 + 1, 8 + 4) = 8`.

## 4. Brute force
```ts
function minTruckTravelBrute(A: number[], B: number[]): number {
  let best = Infinity;
  const go = (i: number, j: number, zone: number, cost: number): void => {
    if (i === A.length && j === B.length) {
      best = Math.min(best, cost + zone); // drive home
      return;
    }
    if (i < A.length) go(i + 1, j, A[i], cost + Math.abs(zone - A[i]));
    if (j < B.length) go(i, j + 1, B[j], cost + Math.abs(zone - B[j]));
  };
  go(0, 0, 0, 0);
  return best;
}
```
**Time:** O(C(n+m, n)) leaves, exponential · **Space:** O(n + m) recursion.

## 5. Optimal
```ts
function minTruckTravel(A: number[], B: number[]): number {
  const n = A.length;
  const m = B.length;
  let prevA = new Float64Array(m + 1).fill(Infinity);
  let prevB = new Float64Array(m + 1).fill(Infinity);
  let curA = new Float64Array(m + 1);
  let curB = new Float64Array(m + 1);
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      let a = Infinity; // last loaded = A[i-1]
      if (i >= 1) {
        const z = A[i - 1];
        if (i === 1 && j === 0) a = z;
        else {
          if (i >= 2) a = Math.min(a, prevA[j] + Math.abs(A[i - 2] - z));
          if (j >= 1) a = Math.min(a, prevB[j] + Math.abs(B[j - 1] - z));
        }
      }
      let b = Infinity; // last loaded = B[j-1]
      if (j >= 1) {
        const z = B[j - 1];
        if (i === 0 && j === 1) b = z;
        else {
          if (i >= 1) b = Math.min(b, curA[j - 1] + Math.abs(A[i - 1] - z));
          if (j >= 2) b = Math.min(b, curB[j - 1] + Math.abs(B[j - 2] - z));
        }
      }
      curA[j] = a;
      curB[j] = b;
    }
    [prevA, curA] = [curA, prevA];
    [prevB, curB] = [curB, prevB];
  }
  return Math.min(prevA[m] + A[n - 1], prevB[m] + B[m - 1]);
}
```
**Time:** O(n · m) = 9·10^6 cells at the limits · **Space:** O(m) with rolling rows.

The `i >= 2` / `j >= 2` guards are not optional. `A[i − 2]` is `undefined` when `i = 1`, and `Infinity + NaN` is `NaN`, which then poisons every `Math.min`.

## 6. Edge cases checklist
- [ ] One belt has a single parcel: the base cases `dpA[1][0]` / `dpB[0][1]` must still be right
- [ ] All zones equal `z` → `2z`
- [ ] Parcels for zone `0` (the depot) cost nothing extra if loaded while the truck is at `0`
- [ ] Lower bound sanity check: the answer is always `≥ 2 · max zone`
- [ ] Don't forget the return leg: it's the `+ A[n−1]` / `+ B[m−1]` at the end
- [ ] Max distance ≈ 6000 · 10^6 = 6·10^9: fine in a double; use `long` in Java

## Follow-ups
- **No return to the depot:** drop the final `+ zone` term.
- **`k` belts:** the state becomes `(i_1, …, i_k, last belt)`, i.e. `k · ∏(len + 1)` states. Polynomial for fixed `k`, so say so and ask how big `k` is.
- **Zones on a 2D map:** replace `|u − v|` with any distance; the DP never used the line structure.
- **Reconstruct the load order:** store which predecessor won per cell (O(n · m) bits) and walk back from the better final state.
