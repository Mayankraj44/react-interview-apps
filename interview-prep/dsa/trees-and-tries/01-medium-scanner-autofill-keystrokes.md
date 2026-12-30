# 01 · Picker Scanner Keystrokes: Autocomplete That Auto-Fills Forced Letters (Medium)

> **Pattern:** trie with subtree counts + walking forced (single-child) chains · **Target time:** 25 min · **Related:** [03 Channel Isolation](03-medium-channel-isolation-live.md), [Cipher Fragment Search](../strings/05-hard-cipher-fragment-search.md)
>
> Original problem written for this repo. The closest well-known problem is "shortest unique prefix for every word". The twists: the dropdown may show up to `L` codes instead of 1, and the device types forced letters for free, so keystrokes are not the same as prefix length.

## 1. Problem
Warehouse pickers type product codes on a handheld scanner. The catalogue holds `n` **distinct** codes. The scanner keeps a current prefix `P` (initially empty) and shows a dropdown of every code that starts with `P`.

The scanner **auto-fills**: before every keystroke (and right at the start), while no code equals `P` exactly **and** every code starting with `P` has the same next letter, it appends that letter to `P` for free.

To select code `w`, the picker types the letters of `w` in order, one keystroke per letter not already auto-filled. They stop as soon as the dropdown (after auto-fill) holds **at most `L` codes**, because `w` is then visible and can be tapped. If the dropdown still has more than `L` codes when `P = w`, the picker can't use the dropdown for `w`: report `-1`.

Return, for every code in input order, the number of keystrokes needed (or `-1`).

### Examples
| Input | Output | Explanation |
|---|---|---|
| `codes = ["cart","care","cat","dog"], L = 1` | `[3,3,2,1]` | `cart`: type `c`, auto-fill gives `ca` (3 codes); type `r` → `car` (2); type `t` → `cart` (1). `dog`: type `d`, auto-fill gives `dog` |
| `codes = ["cart","care","cat","dog"], L = 2` | `[2,2,2,1]` | After `c`+`r` the dropdown `car` holds 2 codes, which is enough |
| `codes = ["app","apple","apply"], L = 1` | `[-1,2,2]` | Auto-fill gives `app` at once (it stops there because `app` is a code). `app` has 3 matches and nothing more to type → `-1`. `apple`: `l` → `appl` (2), `e` → `apple` (1) |
| `codes = ["app","apple","apply"], L = 3` | `[0,0,0]` | The initial dropdown already fits |

### Constraints
- `1 <= n <= 10^5`, codes are distinct and non-empty
- Sum of code lengths `<= 2 · 10^5`, lowercase English letters
- `1 <= L <= n`

## 2. Hints
<details><summary>Hint 1 — Nudge</summary>

The dropdown size depends only on the prefix `P`. If the codes are in a trie, what is "number of codes starting with `P`" for the trie node of `P`?
</details>

<details><summary>Hint 2 — Invariant / data structure</summary>

Store `count[node]` = number of codes in the node's subtree. Auto-fill is "while the node is not the end of a code and has exactly one child, step into that child". Every prefix the scanner ever shows for `w` is a prefix of `w`, so the walk never leaves `w`'s path.
</details>

<details><summary>Hint 3 — Approach</summary>

Build the trie with `count`, `deg` (number of children), the single child, and a `terminal` flag. For each code: start at the root, auto-fill, and while `count > L`, either return `-1` (you are at the end of `w`) or step to the child for `w[depth]`, add one keystroke, and auto-fill again.
</details>

## 3. Intuition & step-by-step
Filtering the catalogue for every prefix is O(n) per step. A trie answers "how many codes start with `P`" in O(1) once each node knows its subtree count.

The auto-fill rule maps onto trie shape exactly: "no code equals `P`" means the node is not terminal, and "all matches share the next letter" means the node has one child. So auto-fill is a walk down a chain of single-child, non-terminal nodes. Those are the chains a compressed (radix) trie would merge into one edge.

Since `w` is always among the matches, every forced letter is `w`'s next letter. The walk stays on `w`'s path and costs O(|w|) in total.

1. Insert every code: increment `count` on each node of its path, record `deg` and the first child (it is the only child while `deg = 1`), and mark the last node `terminal`.
2. For code `w`: `node = root`, `depth = 0`, auto-fill.
3. While `count[node] > L`: if `depth = |w|`, return `-1`. Otherwise step to the child for `w[depth]`, `depth++`, `keys++`, auto-fill.
4. Return `keys`.

**Dry run** (`codes = ["cart","care","cat","dog"], L = 1`, code `cart`):

| step | keystroke | auto-fill | prefix | count | count > L? |
|---|---|---|---|---|---|
| start | — | root has 2 children (`c`,`d`) → none | `""` | 4 | yes |
| 1 | `c` | `c` has one child and is not a code → `ca`; `ca` has 2 children | `ca` | 3 | yes |
| 2 | `r` | `car` has 2 children (`t`,`e`) → none | `car` | 2 | yes |
| 3 | `t` | `cart` is a code → stop | `cart` | 1 | no → **3** |

## 4. Brute force
```ts
function scannerKeystrokesBrute(codes: string[], L: number): number[] {
  const autoFill = (p: string): string => {
    for (;;) {
      const m = codes.filter((c) => c.startsWith(p));
      if (m.some((c) => c.length === p.length)) return p;
      const ch = m[0][p.length];
      if (!m.every((c) => c[p.length] === ch)) return p;
      p += ch;
    }
  };
  return codes.map((w) => {
    let p = autoFill("");
    let keys = 0;
    while (codes.filter((c) => c.startsWith(p)).length > L) {
      if (p.length === w.length) return -1;
      p = autoFill(p + w[p.length]);
      keys++;
    }
    return keys;
  });
}
```
**Time:** O(n · |w| · S) in the worst case, where S is the total length · **Space:** O(n). `m` is never empty because `w` itself always matches.

## 5. Optimal
```ts
function scannerKeystrokes(codes: string[], L: number): number[] {
  let total = 1;
  for (const w of codes) total += w.length;
  const next = new Int32Array(total * 26).fill(-1);
  const count = new Int32Array(total);
  const deg = new Int32Array(total);
  const only = new Int32Array(total); // first child added; it is the only one while deg === 1
  const terminal = new Uint8Array(total);
  let size = 1;
  for (const w of codes) {
    let node = 0;
    count[0]++;
    for (let i = 0; i < w.length; i++) {
      const c = w.charCodeAt(i) - 97;
      let child = next[node * 26 + c];
      if (child === -1) {
        child = size++;
        next[node * 26 + c] = child;
        if (deg[node]++ === 0) only[node] = child;
      }
      node = child;
      count[node]++;
    }
    terminal[node] = 1;
  }

  return codes.map((w) => {
    let node = 0;
    let depth = 0;
    const autoFill = () => {
      while (!terminal[node] && deg[node] === 1) {
        node = only[node];
        depth++;
      }
    };
    autoFill();
    let keys = 0;
    while (count[node] > L) {
      if (depth === w.length) return -1; // at w's own node, still too many matches
      node = next[node * 26 + w.charCodeAt(depth) - 97];
      depth++;
      keys++;
      autoFill();
    }
    return keys;
  });
}
```
**Time:** O(26·S) to allocate the child table plus O(S) for building and walking, where S is the total length · **Space:** O(26·S). With S ≤ 2·10^5 that is about 21 MB of `Int32Array`. A `Map` per node trades speed for memory if the alphabet is large.

## 6. Edge cases checklist
- [ ] Single code: the root's count is 1 ≤ `L` → `[0]`
- [ ] A code that is a prefix of others (`app` vs `apple`): auto-fill must stop at a terminal node, otherwise it would skip past `app`
- [ ] `count` at `w`'s own node is greater than `L` → `-1` (it can't get smaller by typing more)
- [ ] All codes share a long common prefix: auto-fill runs from the root before the first keystroke, so that prefix costs 0
- [ ] `L >= n` → every answer is 0
- [ ] Auto-filled letters are not keystrokes: answers can be much smaller than prefix length

## Follow-ups
- **Codes are added and removed live:** keep `count` per node. A child "exists" while its count is positive, so track `deg` as the number of children with positive count, and find the single live child by scanning 26 slots, or keep a small set.
- **Dropdown shows only the top `L` codes by popularity:** the question becomes "first prefix where `w` ranks in the top `L` of its subtree". Store a sorted top-`L` list per node (O(S·L) memory), or answer offline.
- **Which `L` minimises total keystrokes subject to dropdown size?** Each code's answer is non-increasing in `L`. Record, for every code, the counts seen along its walk, and sweep `L` offline.
- **Memory-tight version:** build a compressed (radix) trie. Auto-fill then disappears, since every forced chain is a single edge.
