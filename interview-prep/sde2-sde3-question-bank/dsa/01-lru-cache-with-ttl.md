# 01 · LRU Cache with TTL (Cache Eviction)

> **Round:** DSA / low-level design · **Time box:** 45 min · **Level:** SDE-2 (core) / SDE-3 (extensions + discussion)

## Prompt (as the interviewer says it)
> "Implement an in-memory cache for our API layer with a fixed capacity. `get` and `set` must be O(1). When full, evict the least recently used entry. Each entry can also have a time-to-live; expired entries must never be returned. Don't rely on `Map` insertion order. Show me the underlying data structure."

## Clarifying questions a strong candidate asks
1. Is capacity counted in **entries** or **bytes**? → Entries here (bytes is a follow-up).
2. Does `get` refresh recency? Does `set` on an existing key? → Yes to both.
3. Does `get` extend the TTL (sliding expiry) or not (absolute expiry)? → Absolute.
4. Must expired entries be purged proactively, or is lazy expiry OK? → Lazy is fine, but they must never be returned.
5. Single-threaded (Node) or concurrent access? → Single-threaded; discuss concurrency at the end.
6. Default TTL if none is given? → Never expires.

## Requirements
- `get(key)` → value or `undefined`; marks the entry most-recently-used; returns `undefined` for expired entries (and removes them).
- `set(key, value, ttlMs?)` → insert or update; marks MRU; evicts the LRU entry if over capacity.
- `delete(key)` → boolean.
- All operations O(1) time; O(capacity) space.
- An injectable clock for deterministic tests.

## Solution

### Approach
- **HashMap** `key → node` gives O(1) lookup.
- **Doubly linked list** ordered by recency gives O(1) move-to-front and O(1) removal of the tail. Sentinel `head` and `tail` nodes remove null checks.
- Each node stores `expiresAt`. Expiry is checked lazily on `get`. On eviction, the LRU entry is removed regardless of TTL. (Optional improvement: prefer evicting an already-expired entry; see follow-ups.)

```
head ⇄ [MRU] ⇄ … ⇄ [LRU] ⇄ tail
```

### Reference implementation (TypeScript)
```ts
type Node<K, V> = {
  key: K;
  value: V;
  expiresAt: number;
  prev: Node<K, V> | null;
  next: Node<K, V> | null;
};

export class LRUCache<K, V> {
  private readonly map = new Map<K, Node<K, V>>(); // used only as a hash table
  private readonly head: Node<K, V>;
  private readonly tail: Node<K, V>;
  private readonly capacity: number;
  private readonly defaultTtlMs: number;
  private readonly now: () => number;

  constructor(capacity: number, defaultTtlMs = Infinity, now: () => number = Date.now) {
    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new RangeError('capacity must be a positive integer');
    }
    this.capacity = capacity;
    this.defaultTtlMs = defaultTtlMs;
    this.now = now;
    this.head = LRUCache.sentinel<K, V>();
    this.tail = LRUCache.sentinel<K, V>();
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }

  get size(): number {
    return this.map.size; // may include expired entries not yet purged (lazy expiry)
  }

  get(key: K): V | undefined {
    const node = this.map.get(key);
    if (!node) return undefined;
    if (node.expiresAt <= this.now()) {
      this.removeEntry(node);
      return undefined;
    }
    this.moveToFront(node);
    return node.value;
  }

  set(key: K, value: V, ttlMs: number = this.defaultTtlMs): void {
    if (ttlMs <= 0) {
      this.delete(key); // a non-positive TTL means "expire immediately"
      return;
    }
    const expiresAt = this.now() + ttlMs;
    const existing = this.map.get(key);
    if (existing) {
      existing.value = value;
      existing.expiresAt = expiresAt;
      this.moveToFront(existing);
      return;
    }
    const node: Node<K, V> = { key, value, expiresAt, prev: null, next: null };
    this.map.set(key, node);
    this.insertAfterHead(node);
    if (this.map.size > this.capacity) this.removeEntry(this.tail.prev!); // evict LRU
  }

  delete(key: K): boolean {
    const node = this.map.get(key);
    if (!node) return false;
    this.removeEntry(node);
    return true;
  }

  private removeEntry(node: Node<K, V>): void {
    this.unlink(node);
    this.map.delete(node.key);
  }

  private moveToFront(node: Node<K, V>): void {
    this.unlink(node);
    this.insertAfterHead(node);
  }

  private insertAfterHead(node: Node<K, V>): void {
    node.prev = this.head;
    node.next = this.head.next;
    this.head.next!.prev = node;
    this.head.next = node;
  }

  private unlink(node: Node<K, V>): void {
    node.prev!.next = node.next;
    node.next!.prev = node.prev;
    node.prev = node.next = null;
  }

  private static sentinel<K, V>(): Node<K, V> {
    return { key: undefined as K, value: undefined as V, expiresAt: Infinity, prev: null, next: null };
  }
}
```

### Tests (run with `node lru.test.ts` after pasting the class above into the file)
```ts
import assert from 'node:assert/strict';

let t = 0;
const clock = () => t;

// LRU order
const c = new LRUCache<string, number>(2, Infinity, clock);
c.set('a', 1);
c.set('b', 2);
assert.equal(c.get('a'), 1);         // a becomes MRU
c.set('c', 3);                       // evicts b (LRU)
assert.equal(c.get('b'), undefined);
assert.equal(c.get('a'), 1);
assert.equal(c.get('c'), 3);

// update existing key refreshes value + recency, no eviction
c.set('a', 10);
c.set('d', 4);                       // evicts c
assert.equal(c.get('c'), undefined);
assert.equal(c.get('a'), 10);

// TTL
const ttl = new LRUCache<string, string>(3, Infinity, clock);
ttl.set('x', 'X', 100);
t = 99;
assert.equal(ttl.get('x'), 'X');
t = 100;
assert.equal(ttl.get('x'), undefined); // expired exactly at expiresAt
assert.equal(ttl.size, 0);             // purged lazily on read

// delete + capacity 1
const one = new LRUCache<number, number>(1, Infinity, clock);
one.set(1, 1);
one.set(2, 2);
assert.equal(one.get(1), undefined);
assert.equal(one.delete(2), true);
assert.equal(one.delete(2), false);

assert.throws(() => new LRUCache(0));
console.log('all LRU tests passed');
```

### Complexity
| Operation | Time | Notes |
|---|---|---|
| `get` | O(1) | hash lookup + relink |
| `set` | O(1) | + at most one eviction |
| `delete` | O(1) | |
| Space | O(capacity) | expired entries linger until read or evicted |

## Rubric
| Dimension | No hire | SDE-2 hire | SDE-3 hire |
|---|---|---|---|
| Data structure | Array/list scan (O(n)), or relies on `Map` order after being told not to | HashMap + doubly linked list with sentinels; explains why both are needed | Same, plus discusses alternatives (`Map` ordering, `LinkedHashMap`, CLOCK approximation) and their trade-offs |
| Correctness | Breaks on update-existing-key, capacity 1, or expiry boundary | All core cases correct; expiry checked on read | Defines semantics precisely (`<=` at the boundary, non-positive TTL, size with lazy expiry); writes tests with an injected clock |
| Code quality | Pointer bugs, no helpers, duplicated relinking | Small helpers (`unlink`, `insertAfterHead`), typed generics | Validates constructor input; clean public API; no leaked internals |
| Complexity | Can't state it | States O(1) per op and O(capacity) space | Identifies the hidden cost: expired entries occupy capacity; proposes proactive sweeping |
| Discussion | — | Answers 1–2 follow-ups | Drives the extensions: LFU, byte-bounded, concurrency, distributed cache, stampede protection |

## Follow-ups
1. **Prefer evicting expired entries:** keep a min-heap by `expiresAt` (O(log n) set), or a periodic sweep that samples K random keys, as Redis does.
2. **LFU:** HashMap + frequency → doubly-linked-list buckets + `minFreq` pointer, O(1) (LC 460). When does LFU beat LRU? (Scan resistance, stable hot sets.)
3. **Byte-bounded capacity:** track `totalBytes`; evict from the tail in a loop until under budget; reject a single item larger than the budget.
4. **Concurrency (Java/Go):** one lock around everything is simplest. Sharded locks (N segments by hash) give throughput. Reads also mutate recency, so a read-write lock doesn't help; use approximate LRU (Caffeine's buffered reads, CLOCK).
5. **Stampede:** add `getOrLoad(key, loader)` with in-flight promise coalescing (see [system-design/caching](../../system-design/caching/README.md#61-cache-aside-with-single-flight-negative-caching-and-ttl-jitter-node--ioredis)).
6. **React Native angle:** an in-memory LRU for decoded images or API responses in front of a disk cache. What should capacity be, given device memory classes? Purge on `AppState` memory warnings.
