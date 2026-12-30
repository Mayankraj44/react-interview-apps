# DSA — SDE-2 / SDE-3 (JavaScript)

Try each question before expanding the answer.

## Core concepts

| Pattern | Signal in the problem | Typical complexity |
|---|---|---|
| Two pointers | Sorted array, pairs, in-place partition, "from both ends" | O(n) |
| Sliding window | Contiguous subarray/substring with a constraint | O(n) |
| Hashing | "Seen before?", counts, complement lookup | O(n) time, O(n) space |
| Binary search | Sorted input, **or** a monotonic yes/no over the answer space ("min capacity such that…") | O(log n) · cost of check |
| BFS | Shortest path in unweighted graph, level order, "minimum steps" | O(V + E) |
| DFS / backtracking | Connectivity, all combinations/permutations, tree recursion | O(V + E) / exponential |
| Topological sort | Dependencies, ordering, cycle detection in DAG | O(V + E) |
| Union-Find | Dynamic connectivity, grouping, cycle in undirected graph | ~O(α(n)) per op |
| Heap | Top-K, k-way merge, running median, Dijkstra | O(n log k) |
| Monotonic stack/deque | Next greater element, sliding window max, histogram | O(n) |
| Dynamic programming | Overlapping subproblems + optimal substructure; "count ways", "min/max cost" | states × transitions |
| Dijkstra | Shortest path, non-negative weights | O(E log V) |

**DP recipe:** define state → recurrence → base case → iteration order → compress space if only the previous row is used.

**Interview flow (what SDE-2/3 are scored on):** clarify constraints & edge cases → state brute force + complexity → optimise → code cleanly → dry-run on an example → state final complexity → discuss trade-offs.

### Shared helper: binary heap (JS has none built in)

```js
class Heap {
  constructor(cmp = (a, b) => a - b) { this.a = []; this.cmp = cmp; } // default: min-heap
  size() { return this.a.length; }
  peek() { return this.a[0]; }
  push(x) {
    const a = this.a; a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cmp(a[i], a[p]) >= 0) break;
      [a[i], a[p]] = [a[p], a[i]]; i = p;
    }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && this.cmp(a[l], a[m]) < 0) m = l;
        if (r < a.length && this.cmp(a[r], a[m]) < 0) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]]; i = m;
      }
    }
    return top;
  }
}
```

---

## SDE-2 questions

### 1. Longest substring without repeating characters
**Probe:** sliding window with a shrink condition. **Hint:** remember the last index of each char; jump `left` forward.
<details><summary>Answer</summary>

```js
function lengthOfLongestSubstring(s) {
  const last = new Map(); let best = 0, left = 0;
  for (let r = 0; r < s.length; r++) {
    if (last.has(s[r]) && last.get(s[r]) >= left) left = last.get(s[r]) + 1;
    last.set(s[r], r);
    best = Math.max(best, r - left + 1);
  }
  return best;
}
```
O(n) time, O(min(n, alphabet)) space.
</details>

### 2. Merge overlapping intervals
**Probe:** sorting as preprocessing. **Hint:** sort by start; compare with the last merged interval.
<details><summary>Answer</summary>

```js
function merge(intervals) {
  intervals.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [s, e] of intervals) {
    const last = out[out.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}
```
O(n log n). Follow-up: insert an interval into an already-sorted list in O(n).
</details>

### 3. Top K frequent elements
**Probe:** beating O(n log n). **Hint:** frequency is bounded by n → bucket sort.
<details><summary>Answer</summary>

```js
function topKFrequent(nums, k) {
  const freq = new Map();
  for (const n of nums) freq.set(n, (freq.get(n) || 0) + 1);
  const buckets = Array.from({ length: nums.length + 1 }, () => []);
  for (const [n, f] of freq) buckets[f].push(n);
  const out = [];
  for (let f = buckets.length - 1; f > 0 && out.length < k; f--) out.push(...buckets[f]);
  return out.slice(0, k);
}
```
O(n). Alternative: min-heap of size k, O(n log k) — better when data is streamed.
</details>

### 4. Number of islands
**Probe:** grid traversal, avoiding recursion depth issues. **Hint:** sink each island with iterative DFS/BFS.
<details><summary>Answer</summary>

```js
function numIslands(grid) {
  const R = grid.length, C = grid[0].length; let count = 0;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    if (grid[r][c] !== '1') continue;
    count++; grid[r][c] = '0';
    const stack = [[r, c]];
    while (stack.length) {
      const [i, j] = stack.pop();
      for (const [di, dj] of dirs) {
        const x = i + di, y = j + dj;
        if (x >= 0 && y >= 0 && x < R && y < C && grid[x][y] === '1') { grid[x][y] = '0'; stack.push([x, y]); }
      }
    }
  }
  return count;
}
```
O(R·C). Mention: mutates input — ask if allowed, else use a `visited` set.
</details>

### 5. Course schedule (can all courses be finished?)
**Probe:** cycle detection in a directed graph. **Hint:** Kahn's algorithm (in-degree BFS).
<details><summary>Answer</summary>

```js
function canFinish(n, prereqs) {
  const adj = Array.from({ length: n }, () => []), indeg = new Array(n).fill(0);
  for (const [a, b] of prereqs) { adj[b].push(a); indeg[a]++; }
  const q = [];
  for (let i = 0; i < n; i++) if (!indeg[i]) q.push(i);
  for (let h = 0; h < q.length; h++) for (const v of adj[q[h]]) if (--indeg[v] === 0) q.push(v);
  return q.length === n; // q is also a valid topological order
}
```
O(V + E).
</details>

### 6. LRU cache with O(1) get/put
**Probe:** data-structure design. **Hint:** JS `Map` preserves insertion order.
<details><summary>Answer</summary>

```js
class LRUCache {
  constructor(cap) { this.cap = cap; this.m = new Map(); }
  get(k) {
    if (!this.m.has(k)) return -1;
    const v = this.m.get(k); this.m.delete(k); this.m.set(k, v); // move to most-recent
    return v;
  }
  put(k, v) {
    this.m.delete(k); this.m.set(k, v);
    if (this.m.size > this.cap) this.m.delete(this.m.keys().next().value); // evict oldest
  }
}
```
Interviewers may ask for the language-agnostic version: hashmap + doubly linked list.
</details>

### 7. Kth largest element
**Probe:** heap vs quickselect trade-off. **Hint:** min-heap of size k.
<details><summary>Answer</summary>

```js
function findKthLargest(nums, k) {
  const h = new Heap();
  for (const n of nums) { h.push(n); if (h.size() > k) h.pop(); }
  return h.peek();
}
```
O(n log k). Quickselect: O(n) average, O(n²) worst (randomise pivot).
</details>

### 8. Coin change (min coins)
**Probe:** recognising unbounded knapsack DP. **Hint:** `dp[a] = min(dp[a - c] + 1)`.
<details><summary>Answer</summary>

```js
function coinChange(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity); dp[0] = 0;
  for (let a = 1; a <= amount; a++)
    for (const c of coins) if (c <= a) dp[a] = Math.min(dp[a], dp[a - c] + 1);
  return dp[amount] === Infinity ? -1 : dp[amount];
}
```
O(amount · coins). Why greedy fails: coins [1,3,4], amount 6 → greedy 3 coins, optimal 2.
</details>

### 9. Search in rotated sorted array
**Probe:** binary search invariants. **Hint:** one half is always sorted.
<details><summary>Answer</summary>

```js
function search(nums, t) {
  let lo = 0, hi = nums.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (nums[mid] === t) return mid;
    if (nums[lo] <= nums[mid]) { // left half sorted
      if (nums[lo] <= t && t < nums[mid]) hi = mid - 1; else lo = mid + 1;
    } else {                      // right half sorted
      if (nums[mid] < t && t <= nums[hi]) lo = mid + 1; else hi = mid - 1;
    }
  }
  return -1;
}
```
O(log n). Follow-up: with duplicates, worst case degrades to O(n).
</details>

### 10. Validate a binary search tree
**Probe:** passing constraints down recursion (common bug: only comparing with direct children). **Hint:** carry (lo, hi) bounds.
<details><summary>Answer</summary>

```js
function isValidBST(node, lo = -Infinity, hi = Infinity) {
  if (!node) return true;
  if (node.val <= lo || node.val >= hi) return false;
  return isValidBST(node.left, lo, node.val) && isValidBST(node.right, node.val, hi);
}
```
O(n). Alternative: in-order traversal must be strictly increasing.
</details>

---

## SDE-3 questions

### 1. Median from a data stream
**Probe:** two-heap invariant. **Hint:** max-heap for the lower half, min-heap for the upper half; sizes differ by ≤ 1.
<details><summary>Answer</summary>

```js
class MedianFinder {
  constructor() { this.lo = new Heap((a, b) => b - a); this.hi = new Heap(); }
  addNum(x) {
    this.lo.push(x); this.hi.push(this.lo.pop());
    if (this.hi.size() > this.lo.size()) this.lo.push(this.hi.pop());
  }
  findMedian() {
    return this.lo.size() > this.hi.size() ? this.lo.peek() : (this.lo.peek() + this.hi.peek()) / 2;
  }
}
```
add O(log n), median O(1). Follow-ups: values in [0,100] → counting array; sliding-window median → two heaps + lazy deletion.
</details>

### 2. Sliding window maximum
**Probe:** monotonic deque. **Hint:** keep indices with decreasing values; drop indices that fall out of the window.
<details><summary>Answer</summary>

```js
function maxSlidingWindow(nums, k) {
  const dq = [], out = []; let head = 0; // array + head pointer = O(1) deque front
  for (let i = 0; i < nums.length; i++) {
    while (dq.length > head && nums[dq[dq.length - 1]] <= nums[i]) dq.pop();
    dq.push(i);
    if (dq[head] <= i - k) head++;
    if (i >= k - 1) out.push(nums[dq[head]]);
  }
  return out;
}
```
O(n) — each index is pushed and popped at most once.
</details>

### 3. Word ladder (shortest transformation)
**Probe:** modelling as an implicit graph; BFS. **Hint:** generate neighbours by changing one letter; delete from the set when visited.
<details><summary>Answer</summary>

```js
function ladderLength(begin, end, words) {
  const dict = new Set(words); if (!dict.has(end)) return 0;
  let q = [begin], steps = 1; dict.delete(begin);
  while (q.length) {
    const next = [];
    for (const w of q) {
      if (w === end) return steps;
      for (let i = 0; i < w.length; i++) for (let c = 97; c <= 122; c++) {
        const cand = w.slice(0, i) + String.fromCharCode(c) + w.slice(i + 1);
        if (dict.has(cand)) { dict.delete(cand); next.push(cand); }
      }
    }
    q = next; steps++;
  }
  return 0;
}
```
O(N · L · 26). SDE-3 follow-up: bidirectional BFS cuts the search space dramatically.
</details>

### 4. Redundant connection (union-find)
**Probe:** implementing DSU with path compression + union by rank. **Hint:** the first edge joining two already-connected nodes is the answer.
<details><summary>Answer</summary>

```js
function findRedundantConnection(edges) {
  const n = edges.length;
  const parent = Array.from({ length: n + 1 }, (_, i) => i), rank = new Array(n + 1).fill(0);
  const find = x => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (const [a, b] of edges) {
    let ra = find(a), rb = find(b);
    if (ra === rb) return [a, b];
    if (rank[ra] < rank[rb]) [ra, rb] = [rb, ra];
    parent[rb] = ra; if (rank[ra] === rank[rb]) rank[ra]++;
  }
  return [];
}
```
Near O(n). Same template solves: accounts merge, number of provinces, Kruskal's MST.
</details>

### 5. Minimum window substring
**Probe:** variable sliding window with a "missing" counter. **Hint:** expand right until valid, then shrink left while valid.
<details><summary>Answer</summary>

```js
function minWindow(s, t) {
  const need = new Map(); for (const c of t) need.set(c, (need.get(c) || 0) + 1);
  let missing = t.length, left = 0, bestL = 0, bestLen = Infinity;
  for (let r = 0; r < s.length; r++) {
    const c = s[r];
    if (need.has(c)) { if (need.get(c) > 0) missing--; need.set(c, need.get(c) - 1); }
    while (missing === 0) {
      if (r - left + 1 < bestLen) { bestLen = r - left + 1; bestL = left; }
      const lc = s[left++];
      if (need.has(lc)) { need.set(lc, need.get(lc) + 1); if (need.get(lc) > 0) missing++; }
    }
  }
  return bestLen === Infinity ? '' : s.slice(bestL, bestL + bestLen);
}
```
O(|s| + |t|).
</details>

### 6. Split array largest sum (binary search on answer)
**Probe:** spotting a monotonic predicate. **Hint:** "can we split into ≤ k parts with max sum ≤ X?" is monotonic in X.
<details><summary>Answer</summary>

```js
function splitArray(nums, k) {
  let lo = 0, hi = 0;
  for (const x of nums) { lo = Math.max(lo, x); hi += x; }
  const pieces = cap => {
    let n = 1, sum = 0;
    for (const x of nums) { if (sum + x > cap) { n++; sum = 0; } sum += x; }
    return n;
  };
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (pieces(mid) <= k) hi = mid; else lo = mid + 1;
  }
  return lo;
}
```
O(n log(sum)). Same pattern: Koko eating bananas, ship packages within D days.
</details>

### 7. Edit distance
**Probe:** 2D DP + space optimisation. **Hint:** insert / delete / replace map to left / up / diagonal.
<details><summary>Answer</summary>

```js
function minDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] : 1 + Math.min(prev[j - 1], prev[j], cur[j - 1]);
    prev = cur;
  }
  return prev[b.length];
}
```
O(m·n) time, O(n) space. Real-world link: spell-check, search "did you mean".
</details>

### 8. Network delay time (Dijkstra)
**Probe:** correct Dijkstra with lazy deletion. **Hint:** skip stale heap entries (`d > dist[u]`).
<details><summary>Answer</summary>

```js
function networkDelayTime(times, n, k) {
  const adj = Array.from({ length: n + 1 }, () => []);
  for (const [u, v, w] of times) adj[u].push([v, w]);
  const dist = new Array(n + 1).fill(Infinity); dist[k] = 0;
  const pq = new Heap((a, b) => a[0] - b[0]); pq.push([0, k]);
  while (pq.size()) {
    const [d, u] = pq.pop();
    if (d > dist[u]) continue;
    for (const [v, w] of adj[u]) if (d + w < dist[v]) { dist[v] = d + w; pq.push([dist[v], v]); }
  }
  let ans = 0;
  for (let i = 1; i <= n; i++) ans = Math.max(ans, dist[i]);
  return ans === Infinity ? -1 : ans;
}
```
O(E log V). Negative weights → Bellman-Ford. Delivery-routing link: A* with a distance heuristic.
</details>

### 9. Serialize / deserialize a binary tree
**Probe:** encoding nulls so structure is unambiguous. **Hint:** pre-order with `#` for null.
<details><summary>Answer</summary>

```js
const serialize = root => {
  const out = [];
  const dfs = n => { if (!n) { out.push('#'); return; } out.push(n.val); dfs(n.left); dfs(n.right); };
  dfs(root);
  return out.join(',');
};
const deserialize = data => {
  const vals = data.split(','); let i = 0;
  const build = () => {
    const v = vals[i++];
    if (v === '#') return null;
    const n = { val: +v, left: null, right: null };
    n.left = build(); n.right = build();
    return n;
  };
  return build();
};
```
O(n). Deep/skewed trees → use iterative BFS to avoid stack overflow.
</details>

### 10. Trapping rain water
**Probe:** going from O(n) space (prefix max arrays) to O(1) with two pointers. **Hint:** the side with the smaller wall is bounded by its own running max.
<details><summary>Answer</summary>

```js
function trap(h) {
  let l = 0, r = h.length - 1, lMax = 0, rMax = 0, water = 0;
  while (l < r) {
    if (h[l] < h[r]) { lMax = Math.max(lMax, h[l]); water += lMax - h[l]; l++; }
    else { rMax = Math.max(rMax, h[r]); water += rMax - h[r]; r--; }
  }
  return water;
}
```
O(n) time, O(1) space.
</details>

---

## Common follow-ups
- "What if input doesn't fit in memory?" → external sort, streaming, chunk + merge with a heap.
- "What if it's called millions of times?" → precompute / cache, amortised structures.
- "Make it concurrent / distributed?" → partition by key, map-reduce, consistent hashing.
- "Can you do it in O(1) space?" → two pointers, in-place marking, bit tricks.
- "Edge cases?" → empty input, single element, duplicates, negative numbers, integer overflow (use `BigInt` past 2⁵³).
