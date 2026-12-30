# 01 · Ferris Wheel Telemetry: Find the Arc Above the Safety Line (Medium)

> **Pattern:** binary search on an implicit cyclic unimodal (rotated mountain) sequence: locate both turning points, then two boundary searches · **Target time:** 25–30 min · **Related:** [02 Ferry Battery Fade](02-medium-ferry-battery-fade.md), [Rotary Stamp (rotation structure)](../strings/03-medium-rotary-stamp-sorted-run.md), [Ridge Trail (rise-then-fall shape)](../trees-and-tries/02-medium-ridge-trail-single-summit.md)
>
> Original problem written for this repo. The closest well-known problems are "Find in Mountain Array" (interactive peak search) and "Search in Rotated Sorted Array"; the twist is that the mountain is **also rotated** (the wheel is a ring with no fixed start), so neither the peak nor the valley sits at a known end, and you must return a **wrap-around arc** rather than one index.

## 1. Problem
A Ferris wheel has `n` gondolas numbered `0..n−1` clockwise. A telemetry service reports the current height of gondola `i` through `get(i)`; each call is a slow network read. All heights are **distinct**, and because the wheel is a circle, going clockwise from the lowest gondola the heights strictly **increase** up to the highest gondola and then strictly **decrease** back to the lowest. Gondola `0` can be anywhere on that cycle.

Passengers may only board or exit gondolas at height `≥ h`. These gondolas always form one contiguous clockwise arc. Return `[first, last]`: the arc's first and last gondola going clockwise.
- If no gondola qualifies, return `[-1, -1]`.
- If every gondola qualifies, return `[0, n − 1]`.

Use `O(log n)` calls to `get`: at most `6·⌈log₂ n⌉ + 4`.

### Examples
| Input | Output | Explanation |
|---|---|---|
| `heights = [5,8,9,7,3,1,2], h = 6` | `[1, 3]` | Gondolas 1, 2, 3 (heights 8, 9, 7) |
| `heights = [5,8,9,7,3,1,2], h = 2` | `[6, 4]` | Arc wraps: 6, 0, 1, 2, 3, 4. Only gondola 5 (height 1) is below |
| `heights = [7,4,2,6,10,9], h = 7` | `[4, 0]` | 10, 9, 7 at gondolas 4, 5, 0. Gondola 0 is on the falling side |
| `heights = [5,8,9,7,3,1,2], h = 10` | `[-1, -1]` | The top gondola is at 9 |
| `heights = [5,8,9,7,3,1,2], h = 1` | `[0, 6]` | Everyone qualifies |

(`heights` is what `get` would return; your code only sees `n`, `get`, `h`.)

### Constraints
- `1 <= n <= 10^9`
- `−10^9 <= get(i), h <= 10^9`, heights pairwise distinct
- The cyclic sequence has exactly one local maximum and one local minimum (for `n ≤ 2` this is automatic)

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

Once you know the indices of the highest gondola `P` and the lowest gondola `V`, the ring splits into a strictly increasing run `V → P` and a strictly decreasing run `P → V`. The arc above `h` is a suffix of the first and a prefix of the second. So the real problem is finding `P` and `V`.
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Look at the slope `up(i) = get(i+1 mod n) > get(i)`. Around the ring, `up` is true on one contiguous block (`V..P−1`) and false on the other, but read from index `0` the block may be split in two. Compare with `get(0)` to tell the two pieces apart: if `up(0)` holds, every index on the **second** rising piece is below `get(0)`.
</details>

<details><summary>Hint 3 — Approach</summary>

If `up(0)`, binary search for the first index where `up(i) && get(i) ≥ get(0)` fails. That index is `P`. Then, starting from `P`, binary search the offset of the first rising slope: that is `V`. (If `!up(0)`, mirror everything: find `V` first with `!up(i) && get(i) ≤ get(0)`.) Finish with one lower-bound search on `V → P` and one on `P → V`.
</details>

## 3. Intuition & step-by-step
**Shape of `up`.** Going clockwise from `V`, the slope is "up" on `V, …, P−1` and "down" on `P, …, V−1`. A plain binary search needs a predicate that is `true…true false…false` on `0..n−1`, but reading from index 0 gives `T^a F^b T^c` (if 0 is on the rising side) or `F^a T^b F^c`.

**Case `up(0)` (0 is on the rising side, possibly at `V`).** Define `pred(i) = up(i) && get(i) ≥ get(0)`.
- On `0..P−1` the heights rise from `get(0)`, so `pred` is **true**.
- On the falling block starting at `P`, `up` is false, so `pred` is **false**.
- On the trailing rising block (after `V`, up to `n−1`), `up(n−1)` is true, so `get(n−1) < get(0)`. That block rises to `get(n−1)`, so all its heights are `< get(0)` and `pred` is **false**.

So `pred` is monotone (`T…T F…F`), `pred(0)` is true and `pred(n−1)` is false. The first false index is `P`. Starting from `P`, the offsets `o = 0, 1, …` read `up(P+o)` as `F…F T…T`. That is monotone too, and the first true offset gives `V`.

**Case `!up(0)` (0 is on the falling side, possibly at `P`).** This is the mirror image: `pred(i) = !up(i) && get(i) ≤ get(0)` is `T…T F…F`, and its first false index is `V`. From `V`, `!up(V+o)` is `F…F T…T`, and its first true offset gives `P`.

**The arc.** If `get(P) < h`, nobody qualifies. If `get(V) ≥ h`, everyone does. Otherwise:
- Along `V → P` (offsets `0..rise`), heights increase, so `get(V+o) ≥ h` is `F…F T…T`. The first true offset is `first`.
- Along `P → V` (offsets `0..fall`), heights decrease, so `get(P+o) ≥ h` is `T…T F…F`. The last true offset is `last`.

All four searches keep the invariant `pred(lo) = true, pred(hi) = false` (or the reverse) and stop when `hi − lo = 1`.

1. `n = 1`: answer directly.
2. Find the first turning point with the `get(0)`-anchored predicate, and the second with an offset search from the first.
3. Handle "none" / "all".
4. Do one lower-bound search on the rising run and one upper-bound search on the falling run. Return `[(V+o₁) mod n, (P+o₂) mod n]`.

**Dry run** (`heights = [5,8,9,7,3,1,2]`, `h = 6`; `up(0)` is true since 8 > 5):

| phase | lo / hi (or a / b) | mid | test | result |
|---|---|---|---|---|
| find P | 0 / 6 | 3 | `up(3)`: 3 > 7? no | hi = 3 |
| find P | 0 / 3 | 1 | `up(1)` (9 > 8) and 8 ≥ 5 | lo = 1 |
| find P | 1 / 3 | 2 | `up(2)`: 7 > 9? no | hi = 2 → **P = 2** |
| find V from P | 0 / 6 | 3 | `up(5)`: 2 > 1 | b = 3 |
| find V from P | 0 / 3 | 1 | `up(3)`: no | a = 1 |
| find V from P | 1 / 3 | 2 | `up(4)`: 1 > 3? no | a = 2 → **V = (2+3) mod 7 = 5** |
| first ≥ 6 on 5→2 | 0 / 4 | 2 | `get(0) = 5 ≥ 6`? no | a = 2 |
| first ≥ 6 on 5→2 | 2 / 4 | 3 | `get(1) = 8 ≥ 6` | b = 3 → **first = 1** |
| last ≥ 6 on 2→5 | 0 / 3 | 1 | `get(3) = 7 ≥ 6` | a = 1 |
| last ≥ 6 on 2→5 | 1 / 3 | 2 | `get(4) = 3 ≥ 6`? no | b = 2 → **last = 3** |

Answer `[1, 3]`.

## 4. Brute force
```ts
type HeightReader = (i: number) => number;

function gondolaArcBrute(n: number, get: HeightReader, h: number): [number, number] {
  const ok: boolean[] = [];
  for (let i = 0; i < n; i++) ok.push(get(i) >= h);
  const cnt = ok.filter(Boolean).length;
  if (cnt === 0) return [-1, -1];
  if (cnt === n) return [0, n - 1];
  let first = -1;
  let last = -1;
  for (let i = 0; i < n; i++) {
    if (ok[i] && !ok[(i - 1 + n) % n]) first = i;
    if (ok[i] && !ok[(i + 1) % n]) last = i;
  }
  return [first, last];
}
```
**Time:** O(n) reads · **Space:** O(n). The arc is the unique qualifying gondola whose predecessor doesn't qualify, through the unique one whose successor doesn't. Correct, but `n` network reads is far too many for `n = 10^9`.

## 5. Optimal
```ts
function gondolaArc(n: number, get: HeightReader, h: number): [number, number] {
  const memo = new Map<number, number>();
  const at = (i: number): number => {
    const j = i % n;
    let v = memo.get(j);
    if (v === undefined) {
      v = get(j);
      memo.set(j, v);
    }
    return v;
  };
  if (n === 1) return at(0) >= h ? [0, 0] : [-1, -1];
  const up = (i: number): boolean => at(i + 1) > at(i);
  const a0 = at(0);

  let peak: number;
  let valley: number;
  if (up(0)) {
    // pred(i) = up(i) && at(i) >= a0 : true on [0, P-1], false on [P, n-1]
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = lo + Math.floor((hi - lo) / 2);
      if (up(mid) && at(mid) >= a0) lo = mid;
      else hi = mid;
    }
    peak = hi;
    // from the peak, up(peak + o) is F..F T..T; the first T is the valley
    let a = 0;
    let b = n - 1;
    while (b - a > 1) {
      const mid = a + Math.floor((b - a) / 2);
      if (up(peak + mid)) b = mid;
      else a = mid;
    }
    valley = (peak + b) % n;
  } else {
    // mirror: pred(i) = !up(i) && at(i) <= a0 : true on [0, V-1], false on [V, n-1]
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = lo + Math.floor((hi - lo) / 2);
      if (!up(mid) && at(mid) <= a0) lo = mid;
      else hi = mid;
    }
    valley = hi;
    let a = 0;
    let b = n - 1;
    while (b - a > 1) {
      const mid = a + Math.floor((b - a) / 2);
      if (!up(valley + mid)) b = mid;
      else a = mid;
    }
    peak = (valley + b) % n;
  }

  if (at(peak) < h) return [-1, -1];
  if (at(valley) >= h) return [0, n - 1];

  // rising run valley -> peak: first offset with height >= h (at(valley) < h <= at(peak))
  let a = 0;
  let b = (peak - valley + n) % n;
  while (b - a > 1) {
    const mid = a + Math.floor((b - a) / 2);
    if (at(valley + mid) >= h) b = mid;
    else a = mid;
  }
  const first = (valley + b) % n;

  // falling run peak -> valley: last offset with height >= h
  a = 0;
  b = (valley - peak + n) % n;
  while (b - a > 1) {
    const mid = a + Math.floor((b - a) / 2);
    if (at(peak + mid) >= h) a = mid;
    else b = mid;
  }
  return [first, (peak + a) % n];
}
```
**Time:** O(log n): four binary searches, at most 2 reads per step in the first two and 1 in the last two. That's about `6·log₂ n` reads (≈ 180 for `n = 10^9`) · **Space:** O(log n) for the memo.

The memo matters because `up(mid)` and `at(mid)` share reads. Without it you would spend about 3 reads per step in the first two phases.

## 6. Edge cases checklist
- [ ] `n = 1`: no slope exists, so answer directly (`[0,0]` or `[-1,-1]`)
- [ ] `n = 2`: `up(0)` and `up(1)` are opposite; the searches have `hi − lo = 1` from the start, so they return immediately and still pick the right `P`/`V`
- [ ] Gondola 0 is the valley (`up(0)` true, first block starts at `V`) or the peak (`!up(0)`)
- [ ] Arc wraps past index `n−1` (`[6, 4]`, `[4, 0]`): return clockwise endpoints, not a sorted pair
- [ ] Exactly one gondola qualifies (`h = get(P)`): `first = last = P`
- [ ] Only the valley fails (`h = get(V) + 1` with the next-lowest ≥ h): arc is `[V+1, V−1]` mod n
- [ ] `i + 1` and `peak + mid` overflow past `n − 1`: always reduce `mod n`. Indices stay below `2·10^9`, which is safe for JS numbers
- [ ] Heights equal to `h` count as qualifying (`≥`)

## Follow-ups
- **Heights may repeat:** the turning points can't be found in `O(log n)` any more. With a plateau of equal heights, `get(mid) = get(0)` tells you nothing, which is the same worst case as rotated arrays with duplicates. Expect `O(n)` worst case.
- **Many queries `h₁…h_q` on the same snapshot:** find `P` and `V` once (`O(log n)`), then each query costs only the last two searches.
- **Count the qualifying gondolas** instead: `(last − first + n) mod n + 1`, with the special cases for none and all.
- **Wheel keeps turning between reads (rotation by `r` per read):** if `r` is known, map logical gondola `i` at read `t` to `(i + r·t) mod n`; the same algorithm applies to the logical ring.
