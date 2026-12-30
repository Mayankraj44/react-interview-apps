# 04 · Night Vault Audit: Most Vaults Before Closing, with Keycard Prerequisites (Hard)

> **Pattern:** bitmask DP over (visited set, last vault) storing the earliest time · **Target time:** 40 min · **Related:** [Drone Relay](01-medium-drone-relay-battery.md), [Pipeline Pump Placement](05-hard-pipeline-pump-placement.md)
>
> Original problem written for this repo. The closest well-known problem is the Travelling Salesman Problem (Held–Karp bitmask DP). The twist is three extra rules: per-vault **closing deadlines**, **prerequisite vaults** (keycards), and an objective of *most vaults, then earliest finish*. You also have to argue why storing only the earliest time per state is enough.

## 1. Problem
A night auditor starts at the security post at time `0` and wants to audit as many of `n` vaults as possible.

- Walking from the post to vault `i` takes `post[i]` minutes; from vault `i` to vault `j` takes `walk[i][j]` minutes. These are already the fastest walking times, so passing through other vaults is never useful.
- Auditing vault `i` takes `dur[i]` minutes and starts as soon as the auditor arrives. It must **finish** by `close[i]` (finishing exactly at `close[i]` is fine).
- Vault `i` can only be opened with keycards found in the vaults listed in `need[i]`, so every vault in `need[i]` must be audited **before** `i`.
- Each vault is audited at most once. The auditor does not return to the post.

Return `[count, time]`: the maximum number of vaults that can be audited, and the earliest time the last audit can finish among plans achieving that count. If no vault can be audited, return `[0, 0]`.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `post = [2,5,4], walk = [[0,1,3],[1,0,2],[3,2,0]], dur = [1,1,1], close = [10,10,10], need = [[],[0],[]]` | `[3, 8]` | Order 0 → 1 → 2: finishes at 3, 5, 8 |
| same, but `close = [3,6,6]` | `[2, 5]` | Vault 0 must go first (done at 3). Then 1 is done at 5, and vault 2 can no longer make 6. Starting with 2 makes 0 miss its deadline |
| `post = [1,1], walk = [[0,1],[1,0]], dur = [1,1], close = [9,9], need = [[1],[0]]` | `[0, 0]` | Each vault needs the other's keycard |

### Constraints
- `1 <= n <= 16`
- `0 <= post[i], walk[i][j] <= 10^6`, `walk[i][i] = 0`
- `1 <= dur[i] <= 10^6`, `0 <= close[i] <= 10^9`
- `need[i]` lists distinct vault indices other than `i`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

`n ≤ 16` is a strong signal for a subset state. Which subset, and what else does a partial plan need to remember?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

State = `(set of audited vaults, last vault audited)`. Among plans reaching the same state, the one that **finishes earlier dominates**: anything a later plan can do next, an earlier one can do too, since there are no opening times and deadlines only punish lateness. So store a single number per state: the earliest finish time.
</details>

<details><summary>Hint 3 — Approach</summary>

Precompute `needMask[i]`. Seed `dp[{i}][i] = post[i] + dur[i]` for vaults with no prerequisites, if that meets `close[i]`. Process masks in increasing order. From `(mask, last, t)`, try each `j ∉ mask` with `needMask[j] ⊆ mask`: `t' = t + walk[last][j] + dur[j]`, keep it if `t' ≤ close[j]`. Every reachable state is a feasible plan, so the answer is the best `(popcount(mask), −t)` over reachable states.
</details>

## 3. Intuition & step-by-step
**Why the earliest time is enough.** Take two plans that audited the same set and ended at the same vault, finishing at `t1 < t2`. Any continuation of the second plan can be replayed by the first: each later audit finishes `t2 − t1` earlier, so every deadline is still met and the prerequisites are identical (same set). So the first plan is never worse, and one number per state suffices. This argument would **break** with opening times if waiting were forbidden. With waiting allowed it still holds (see Follow-ups).

**Why increasing mask order works.** Every transition adds a bit, so a superset is always numerically larger than its subset. When we read `dp[mask]`, every way into it has been relaxed already.

1. `needMask[i] = OR of (1 << p)` for `p ∈ need[i]`.
2. `dp[mask][last] = ∞` everywhere; seed the singletons.
3. For `mask = 1 .. 2^n − 1`, for each `last` with finite `dp`: update the answer with `(popcount, t)`, then relax every allowed `j`.
4. Return the best `[count, time]` (initially `[0, 0]`).

**Dry run** (example 1; bit `i` = vault `i`; masks in processing order):

| mask | last | t | transitions |
|---|---|---|---|
| `{0}` = 001 | 0 | 3 (seed: 2 + 1) | → 1: 3 + 1 + 1 = 5; → 2: 3 + 3 + 1 = 7 |
| `{0,1}` = 011 | 1 | 5 | → 2: 5 + 2 + 1 = 8 |
| `{2}` = 100 | 2 | 5 (seed: 4 + 1) | → 0: 5 + 3 + 1 = 9; → 1 blocked (needs 0) |
| `{0,2}` = 101 | 0 | 9 | → 1: 9 + 1 + 1 = 11 > 10 ✗ |
| `{0,2}` = 101 | 2 | 7 | → 1: 7 + 2 + 1 = 10 ✓ |
| `{0,1,2}` = 111 | 1 | 10 | — |
| `{0,1,2}` = 111 | 2 | 8 | — |

Vault 1 is never seeded because it needs vault 0. The best full-set state is `last = 2, t = 8`, so the answer is `[3, 8]`.

## 4. Brute force
```ts
function auditVaultsBrute(
  post: number[],
  walk: number[][],
  dur: number[],
  close: number[],
  need: number[][],
): [number, number] {
  const n = post.length;
  let best: [number, number] = [0, 0];
  const done = new Array<boolean>(n).fill(false);
  const go = (last: number, t: number, cnt: number): void => {
    if (cnt > best[0] || (cnt === best[0] && t < best[1])) best = [cnt, t];
    for (let j = 0; j < n; j++) {
      if (done[j] || need[j].some((p) => !done[p])) continue;
      const finish = (last < 0 ? post[j] : t + walk[last][j]) + dur[j];
      if (finish > close[j]) continue;
      done[j] = true;
      go(j, finish, cnt + 1);
      done[j] = false;
    }
  };
  go(-1, 0, 0);
  return best;
}
```
**Time:** O(n! · n) in the worst case (every order of every subset) · **Space:** O(n). Fine for `n ≤ 8`, hopeless at 16 (16! ≈ 2·10^13).

## 5. Optimal
```ts
function auditVaults(
  post: number[],
  walk: number[][],
  dur: number[],
  close: number[],
  need: number[][],
): [number, number] {
  const n = post.length;
  const full = 1 << n;
  const needMask = need.map((list) => list.reduce((m, p) => m | (1 << p), 0));
  const dp = new Float64Array(full * n).fill(Infinity); // dp[mask*n + last] = earliest finish
  for (let i = 0; i < n; i++) {
    const t = post[i] + dur[i];
    if (needMask[i] === 0 && t <= close[i]) dp[(1 << i) * n + i] = t;
  }
  const pop = new Uint8Array(full);
  let bestCnt = 0;
  let bestTime = 0;
  for (let mask = 1; mask < full; mask++) {
    pop[mask] = pop[mask >> 1] + (mask & 1);
    for (let last = 0; last < n; last++) {
      const t = dp[mask * n + last];
      if (t === Infinity) continue;
      if (pop[mask] > bestCnt || (pop[mask] === bestCnt && t < bestTime)) {
        bestCnt = pop[mask];
        bestTime = t;
      }
      const row = walk[last];
      for (let j = 0; j < n; j++) {
        if ((mask >> j) & 1 || (needMask[j] & ~mask) !== 0) continue;
        const f = t + row[j] + dur[j];
        const idx = (mask | (1 << j)) * n + j;
        if (f <= close[j] && f < dp[idx]) dp[idx] = f;
      }
    }
  }
  return [bestCnt, bestTime];
}
```
**Time:** O(2^n · n²) ≈ 1.7·10^7 steps at `n = 16`; it runs in well under a second in Node · **Space:** O(2^n · n) = 10^6 doubles ≈ 8 MB.

The `(needMask[j] & ~mask) !== 0` test is the whole prerequisite rule: some required vault is still missing.

## 6. Edge cases checklist
- [ ] Nothing feasible (every vault closes too early, or prerequisites form a cycle) → `[0, 0]`
- [ ] Finishing exactly at `close[i]` is allowed (`<=`, not `<`)
- [ ] A prerequisite cycle (`0` needs `1`, `1` needs `0`) silently makes both unreachable; no special detection needed
- [ ] Tie on count: report the **earliest** finish, which may come from a different subset of the same size
- [ ] `n = 1`: either `[1, post[0] + dur[0]]` or `[0, 0]`
- [ ] Asymmetric `walk` (one-way corridors) is fine: the code only reads `walk[last][j]`

## Follow-ups
- **Opening times `open[i]` (waiting allowed):** the audit starts at `max(arrival, open[i])`. Earlier is still never worse, because a plan that arrives early can wait, so the same DP works.
- **Each vault has a value; maximise total value:** store the earliest time per state as before and score each reachable mask by its value sum. Same complexity.
- **Return to the post by a curfew `T`:** a reachable `(mask, last, t)` counts only if `t + back[last] ≤ T`.
- **`n` up to 25:** 2^25 · 25 states is too much memory. Talk about pruning (only masks closed under prerequisites), meet-in-the-middle, or branch-and-bound, and admit it's exponential: with deadlines this is NP-hard.
