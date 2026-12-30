# 02 · Circular Conveyor: Best Run with Length Between L and R (Medium)

> **Pattern:** doubled array + prefix sums + monotonic deque over a sliding range of start indices · **Target time:** 30 min · **Related:** [Rowing Crew Selection (max/min deques)](../sliding-window/04-hard-rowing-crew-selection.md), [01 Cash Drawer](01-medium-cash-drawer-clean-period.md)
>
> Original problem written for this repo. It combines two ideas that usually appear separately: circular subarrays and a min/max length bound. Neither standard trick ("total − min subarray", Kadane) works once both constraints apply.

## 1. Problem
A circular conveyor has `n` slots. Slot `i` holds an item worth `a[i]` (which may be negative: damaged goods cost money to dispose of). A robot grabs one **contiguous run** of slots, possibly wrapping around from the last slot to the first. Its arm can take **at least `L` and at most `R`** slots in one grab.

Return the maximum total value of a single grab.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `a = [5, -3, 5], L = 1, R = 3` | `10` | Wrap around: slots 2, 0 → 5 + 5 |
| `a = [5, -3, 5], L = 3, R = 3` | `7` | Must take all three |
| `a = [3, -2, 4, -1], L = 2, R = 3` | `6` | Slots 2, 3, 0 → 4 − 1 + 3 |
| `a = [-2, -3, -1], L = 2, R = 2` | `-3` | Least bad pair wraps: −1 + (−2) |

### Constraints
- `1 <= n <= 10^5`
- `1 <= L <= R <= n`
- `-10^4 <= a[i] <= 10^4`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Make the circle a line: every circular run of length ≤ n is an ordinary subarray of `a` concatenated with itself.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

With prefix sums `S` over the doubled array, a run ending at `j` (exclusive) has value `S[j] − S[i]` with `j − R ≤ i ≤ j − L`. For each `j`, you need the **minimum `S[i]` in a sliding window of start indices**. That's a monotonic deque.
</details>

<details><summary>Hint 3 — Approach</summary>

For `j = L..2n`: push start index `j − L` into a deque that keeps `S` increasing (pop from the back while `S[back] ≥ S[new]`). Drop indices `< j − R` from the front. The front is the best start: `best = max(best, S[j] − S[front])`.
</details>

## 3. Intuition & step-by-step
Why doubling is safe: since `R ≤ n`, a run in the doubled array never covers a slot twice. Runs that start in the second copy duplicate runs from the first copy, which doesn't hurt a maximum.

Why the deque: as `j` moves right, the window of allowed starts `[j − R, j − L]` slides right by one. A start `i` with a larger `S[i]` than a **later** start `i'` can never be the best again: `i'` stays in the window longer and gives a bigger `S[j] − S[i']`. So the deque holds starts with strictly increasing `S`, and the minimum is at the front.

1. `b = a + a`, `S[0] = 0`, `S[t+1] = S[t] + b[t]`.
2. For `j = L..2n`:
   1. `add = j − L`; pop back while `S[back] ≥ S[add]`; push `add`.
   2. Pop front while `front < j − R`.
   3. `best = max(best, S[j] − S[front])`.
3. Return `best`.

**Dry run** (`a = [5, -3, 5]`, `L = 1`, `R = 3`; doubled `[5, -3, 5, 5, -3, 5]`; `S = [0, 5, 2, 7, 12, 9, 14]`):

| j | add (S) | deque after push | expired (< j−3) | front | S[j] − S[front] | best |
|---|---|---|---|---|---|---|
| 1 | 0 (0) | [0] | — | 0 | 5 | 5 |
| 2 | 1 (5) | [0, 1] | — | 0 | 2 | 5 |
| 3 | 2 (2) | [0, 2] (popped 1) | — | 0 | 7 | 7 |
| 4 | 3 (7) | [0, 2, 3] | 0 | 2 | 12 − 2 = 10 | **10** |
| 5 | 4 (12) | [2, 3, 4] | — | 2 | 9 − 2 = 7 | 10 |
| 6 | 5 (9) | [2, 3, 5] (popped 4) | 2 | 3 | 14 − 7 = 7 | 10 |

## 4. Brute force
```ts
function bestRunBrute(a: number[], L: number, R: number): number {
  const n = a.length;
  let best = -Infinity;
  for (let start = 0; start < n; start++) {
    let sum = 0;
    for (let len = 1; len <= R; len++) {
      sum += a[(start + len - 1) % n];
      if (len >= L) best = Math.max(best, sum);
    }
  }
  return best;
}
```
**Time:** O(n · R), which is O(n²) when `R ≈ n` · **Space:** O(1).

## 5. Optimal
```ts
function bestRun(a: number[], L: number, R: number): number {
  const n = a.length;
  const m = 2 * n;
  const S = new Array<number>(m + 1);
  S[0] = 0;
  for (let i = 0; i < m; i++) S[i + 1] = S[i] + a[i % n]; // prefix sums of a + a

  const dq = new Array<number>(m + 1); // start indices with strictly increasing S
  let head = 0;
  let tail = 0;
  let best = -Infinity;
  for (let j = L; j <= m; j++) {
    const add = j - L; // newest start that's allowed for this end
    while (tail > head && S[dq[tail - 1]] >= S[add]) tail--;
    dq[tail++] = add;
    while (dq[head] < j - R) head++; // too far back: run would be longer than R
    best = Math.max(best, S[j] - S[dq[head]]);
  }
  return best;
}
```
**Time:** O(n). Every start index enters and leaves the deque once. **Space:** O(n) for the prefix sums and the deque (an array with head/tail pointers, so `shift()` never costs O(n)).

## 6. Edge cases checklist
- [ ] All negative values: the answer is negative (the grab is mandatory). Initialise with `-Infinity`, not 0
- [ ] `L = R = n` → the total sum (every start gives the same run)
- [ ] `n = 1` → `a[0]`
- [ ] `L = R`: fixed-size circular window. The deque still works (window of exactly one start)
- [ ] Ties in `S`: pop on `≥` so the deque keeps the later index, which lives longer
- [ ] The answer never wraps more than once because `R ≤ n`. Say this out loud

## Follow-ups
- **Without the length bounds** (`L = 1`, `R = n`): the classic circular max subarray is `max(kadane, total − minSubarray)`. Why does that trick break with an `L` bound?
- **Return the slots** (start index mod n, length): store the deque front with `best`.
- **Several robots, non-overlapping grabs:** DP over the doubled array, cut at a fixed point. Discuss the complexity.
- **Updates to `a`** between queries: a segment tree storing (sum, best prefix, best suffix, best) handles `L = 1, R = n`. Length bounds make it much harder; ask what the update and query rates are.
