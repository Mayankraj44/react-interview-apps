# 01 · Sprinkler Courier: Cross the Lawn Without Getting Wet (Medium)

> **Pattern:** BFS on augmented state `(cell, time mod 3)` · **Target time:** 25 min · **Related:** [04 Canal Drawbridges](04-hard-canal-drawbridges.md), [02 Release Train](02-medium-release-train-critical-tasks.md)
>
> Original problem written for this repo. The closest well-known problem is plain shortest path in a grid with walls (e.g. "Shortest Path in Binary Matrix"); the twist is that some cells are blocked only at certain minutes, and you may **wait**, so position alone is not a valid BFS state.

## 1. Problem
A courier crosses a campus lawn laid out as a grid `grid` of `R` strings of length `C`. Each cell is one of:

- `'.'` grass, always dry
- `'#'` hedge, never enterable
- `'0'`, `'1'`, `'2'` a sprinkler cell, which is **wet at every minute `t` with `t % 3 == digit`** and dry otherwise
- `'S'` the start, `'T'` the target (both always dry, exactly one of each)

The courier is on `S` at minute `0`. Each minute they either move to one of the 4 neighbours or **stay where they are**. At every integer minute `t` the courier must be on a dry cell (the cell they occupy at minute `t` must be dry at minute `t`). Return the earliest minute at which the courier can be on `T`, or `-1` if it's impossible.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `["S1T"]` | `3` | `'1'` is wet at minute 1. Wait on `S` (t=1), step onto `'1'` (t=2), then `T` (t=3) |
| `["S10T"]` | `5` | Enter `'1'` at t=2, **stay** at t=3 (`'0'` is wet then), step onto `'0'` at t=4, `T` at t=5 |
| `["S1222T"]` | `-1` | All three `'2'` cells are wet at the same minutes. Crossing them takes 3 consecutive minutes, and one of those is ≡ 2 (mod 3) |
| `["S#T"]` | `-1` | The hedge blocks the only route |

### Constraints
- `1 <= R, C <= 300`
- `grid[r][c]` is one of `. # 0 1 2 S T`; exactly one `S` and one `T`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Plain BFS marks a cell visited the first time you reach it. Can arriving at the same cell **later** ever be useful here? What extra information decides what you can do next?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Everything about the future depends only on your cell and `t % 3`: the wet pattern repeats every 3 minutes. So the real state is `(cell, t mod 3)`, there are `3·R·C` of them, and each costs exactly 1 minute to leave. BFS over these states visits each one at its earliest possible time.
</details>

<details><summary>Hint 3 — Approach</summary>

Level-by-level BFS from `(S, 0)`. From a state at minute `t`, try the 5 actions (stay + 4 moves); the target cell must be inside the grid, not a hedge, and dry at minute `t+1`; mark `(cell, (t+1) % 3)` seen. Return `t` the first time `T` is popped. If the frontier empties, return `-1`.
</details>

## 3. Intuition & step-by-step
**Why plain BFS fails.** In `["S10T"]`, the cell `'1'` is first reachable at t=2, but from there the only useful move is to stay at t=3 and leave at t=4. If you also need `'1'` again later at a different phase, a "visited cell" bitmap would forbid it. More fundamentally, being on a cell at t=2 and at t=3 are different situations: different neighbours are dry next minute.

**State.** `(cell, t mod 3)`. Two visits to the same cell with the same phase have identical futures (same wet pattern from then on), so only the earlier one matters. That's the usual "augment the state until it's memoryless" step, and it makes BFS correct: all edges have cost 1, so the first time you reach a state is its shortest time.

**Why waiting is just an edge.** "Stay" is a self-loop from `(c, p)` to `(c, p+1 mod 3)`, legal only if `c` is dry at the next minute. No special handling is needed.

**Bound.** At most `3·R·C` states, so if `T` is reachable the answer is `< 3·R·C`.

1. Find `S` and `T`. `seen[S][0] = true`, `frontier = [S]`, `t = 0`.
2. For each cell in the frontier: if it is `T`, return `t`.
3. Otherwise, for each of the 5 actions, if the new cell is in bounds, dry at `t+1`, and `(cell, (t+1)%3)` is unseen, mark it and add it to the next frontier.
4. `t++`; repeat until the frontier is empty, then return `-1`.

**Dry run** (`["S10T"]`, cells indexed 0..3 = `S,1,0,T`; actions tried in the order stay, right, left):

| t | phase of t | frontier | expansions into minute t+1 |
|---|---|---|---|
| 0 | 0 | {S} | stay S ✓ (S,1); `'1'` wet at 1 ✗ |
| 1 | 1 | {S} | stay S ✓ (S,2); `'1'` dry at 2 ✓ (1,2) |
| 2 | 2 | {S, 1} | from S: (S,0) already seen ✗; (1,0) ✓. From 1: stay → (1,0) already added ✗; `'0'` wet at 3 ✗; S → (S,0) seen ✗ |
| 3 | 0 | {1} | stay: `'1'` wet at 4 ✗; `'0'` dry at 4 ✓ (0,1); S → (S,1) seen ✗ |
| 4 | 1 | {0} | stay ✓ (0,2); T ✓ (T,2); `'1'` → (1,2) seen ✗ |
| 5 | 2 | {0, T} | T popped → **return 5** |

## 4. Brute force
Simulate the set of cells the courier could occupy at each minute. Any reachable state has distance `< 3·R·C`, so stop after that many minutes.

```ts
function sprinklerCourierBrute(grid: string[]): number {
  const R = grid.length, C = grid[0].length;
  const dry = (r: number, c: number, t: number): boolean => {
    const ch = grid[r][c];
    if (ch === '#') return false;
    if (ch >= '0' && ch <= '2') return t % 3 !== Number(ch);
    return true;
  };
  let cur: boolean[][] = grid.map((row) => [...row].map((ch) => ch === 'S'));
  for (let t = 0; t <= 3 * R * C; t++) {
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (cur[r][c] && grid[r][c] === 'T') return t;
    const nxt = grid.map((row) => [...row].map(() => false));
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (!cur[r][c]) continue;
      for (const [nr, nc] of [[r, c], [r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) {
        if (nr >= 0 && nr < R && nc >= 0 && nc < C && dry(nr, nc, t + 1)) nxt[nr][nc] = true;
      }
    }
    cur = nxt;
  }
  return -1;
}
```
**Time:** O((R·C)²), since there are up to `3·R·C` minutes and each scans the whole grid · **Space:** O(R·C). It re-expands the same `(cell, phase)` over and over; remembering which ones you've already seen is the optimisation.

## 5. Optimal
```ts
function sprinklerCourier(grid: string[]): number {
  const R = grid.length, C = grid[0].length;
  let start = -1, target = -1;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    if (grid[r][c] === 'S') start = r * C + c;
    if (grid[r][c] === 'T') target = r * C + c;
  }
  const dry = (cell: number, t: number): boolean => {
    const ch = grid[(cell / C) | 0][cell % C];
    if (ch === '#') return false;
    if (ch >= '0' && ch <= '2') return t % 3 !== ch.charCodeAt(0) - 48;
    return true;
  };
  const seen = new Uint8Array(R * C * 3); // index: cell * 3 + phase
  seen[start * 3] = 1;
  let frontier = [start];
  const dr = [0, 0, 0, 1, -1], dc = [0, 1, -1, 0, 0]; // stay, right, left, down, up
  for (let t = 0; frontier.length > 0; t++) {
    const next: number[] = [];
    const nt = t + 1, ph = nt % 3;
    for (const cell of frontier) {
      if (cell === target) return t;
      const r = (cell / C) | 0, c = cell % C;
      for (let d = 0; d < 5; d++) {
        const nr = r + dr[d], nc = c + dc[d];
        if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
        const ncell = nr * C + nc;
        if (seen[ncell * 3 + ph] || !dry(ncell, nt)) continue;
        seen[ncell * 3 + ph] = 1;
        next.push(ncell);
      }
    }
    frontier = next;
  }
  return -1;
}
```
**Time:** O(R·C), since each of the `3·R·C` states is expanded once with 5 actions · **Space:** O(R·C).

## 6. Edge cases checklist
- [ ] Waiting is required: `["S1T"]` → 3, not 2
- [ ] Waiting **on a sprinkler** is required: `["S10T"]` → 5
- [ ] Three consecutive same-digit sprinklers in a corridor are an impassable wall: `["S1222T"]` → -1 (two in a row are fine)
- [ ] Hedges: `["S#T"]` → -1
- [ ] `S` adjacent to `T` → 1; the BFS checks `T` when popping, so this works without a special case
- [ ] Mark `(S, 0)` seen at the start, otherwise the courier "re-enters" the start state at t=3
- [ ] Mark seen when **pushing**, not popping, or the frontier can hold duplicates (still correct, but up to 5× slower)

## Follow-ups
- **Sprinklers with different periods (`k` cells, periods up to 4):** the state becomes `(cell, t mod L)` where `L = lcm` of the periods; same BFS with `L·R·C` states.
- **Waiting costs extra (e.g. 2 per minute):** edges now have weights 1 and 2. Use Dijkstra, or a BFS with buckets (Dial's algorithm) since weights are tiny.
- **No waiting allowed:** delete the "stay" action; the state is still `(cell, phase)` and the bound is unchanged.
- **Return the route:** store a parent pointer per state and walk back from `(T, answer % 3)`.
