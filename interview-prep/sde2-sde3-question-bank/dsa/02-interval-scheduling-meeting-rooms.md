# 02 · Interval Scheduling — Meeting Rooms & Free Slots

> **Round:** DSA (calendar/booking flavour) · **Time box:** 45 min · **Level:** SDE-2 (parts 1–2) / SDE-3 (all parts + discussion)

## Prompt (as the interviewer says it)
> "We're building room booking for our office app. Given a day's meetings as `[start, end)` minute ranges:
> 1. What's the minimum number of rooms needed?
> 2. Assign each meeting a room number, reusing the lowest-numbered free room.
> 3. Given several people's busy intervals, find all common free slots of at least `d` minutes within working hours."

## Clarifying questions a strong candidate asks
1. Are intervals half-open `[start, end)`? Can a meeting starting at 10:00 use a room freed at 10:00? → Yes (half-open).
2. Input sorted? → No. Size? → Up to 10⁵ meetings.
3. Zero-length meetings? → Not allowed (`start < end`).
4. Room assignment tie-break: lowest free room number? → Yes.
5. Free slots: are busy lists already sorted or merged? → Neither. Working hours are given as `[dayStart, dayEnd)`.

## Solution

### Part 1 — minimum rooms (sweep line)
Every start is `+1`, every end is `−1`. Sort the events by time; **at equal times, process ends before starts** (half-open). The answer is the maximum running sum.
```ts
function minMeetingRooms(intervals: [number, number][]): number {
  const events: [number, number][] = [];
  for (const [s, e] of intervals) events.push([s, 1], [e, -1]);
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]); // −1 (end) before +1 (start) at the same minute
  let current = 0;
  let best = 0;
  for (const [, delta] of events) {
    current += delta;
    best = Math.max(best, current);
  }
  return best;
}
```
**O(n log n)** time, **O(n)** space. Brute force: for each meeting start, count the intervals covering it, O(n²).

### Part 2 — assign rooms (two heaps)
Sort the meetings by start. One min-heap holds `[end, room]` for busy rooms; another min-heap holds free room numbers.
```ts
class MinHeap<T> {
  private readonly a: T[] = [];
  private readonly cmp: (x: T, y: T) => number;
  constructor(cmp: (x: T, y: T) => number) { this.cmp = cmp; }
  size(): number { return this.a.length; }
  peek(): T | undefined { return this.a[0]; }
  push(x: T): void {
    const a = this.a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cmp(a[i], a[p]) >= 0) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }
  pop(): T | undefined {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0 && last !== undefined) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.cmp(a[l], a[m]) < 0) m = l;
        if (r < a.length && this.cmp(a[r], a[m]) < 0) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

function assignRooms(intervals: [number, number][]): number[] {
  const order = intervals.map((_, i) => i).sort((x, y) => intervals[x][0] - intervals[y][0] || intervals[x][1] - intervals[y][1]);
  const busy = new MinHeap<[number, number]>((a, b) => a[0] - b[0] || a[1] - b[1]); // [end, room]
  const free = new MinHeap<number>((a, b) => a - b);
  const room = new Array<number>(intervals.length);
  let nextRoom = 0;

  for (const i of order) {
    const [start, end] = intervals[i];
    while (busy.size() > 0 && busy.peek()![0] <= start) free.push(busy.pop()![1]); // release finished rooms
    const r = free.size() > 0 ? free.pop()! : nextRoom++;
    room[i] = r; // keep the input order in the output
    busy.push([end, r]);
  }
  return room;
}
```
**O(n log n)**. The number of distinct rooms used equals Part 1's answer.

### Part 3 — common free slots
Merge everyone's busy intervals into one sorted union, then walk the gaps inside working hours.
```ts
function findFreeSlots(
  busyByPerson: [number, number][][],
  dayStart: number,
  dayEnd: number,
  minDuration: number,
): [number, number][] {
  const all = busyByPerson.flat().sort((a, b) => a[0] - b[0]);
  const free: [number, number][] = [];
  let cursor = dayStart; // everything before cursor is busy or already emitted
  for (const [s, e] of all) {
    if (e <= cursor) continue;
    if (s >= dayEnd) break;
    if (s - cursor >= minDuration) free.push([cursor, s]);
    cursor = Math.max(cursor, e);
  }
  if (dayEnd - cursor >= minDuration) free.push([cursor, dayEnd]);
  return free;
}
```
**O(N log N)**, N = total busy intervals. With each person's list already sorted, use a k-way merge with a heap: O(N log k).

### Tests
```ts
import assert from 'node:assert/strict';

assert.equal(minMeetingRooms([[0, 30], [5, 10], [15, 20]]), 2);
assert.equal(minMeetingRooms([[7, 10], [2, 4]]), 1);
assert.equal(minMeetingRooms([[1, 5], [5, 10]]), 1);             // back-to-back share a room
assert.equal(minMeetingRooms([]), 0);

assert.deepEqual(assignRooms([[0, 30], [5, 10], [15, 20]]), [0, 1, 1]);
assert.deepEqual(assignRooms([[1, 5], [5, 10], [2, 6]]), [0, 0, 1]);

// 09:00–18:00 in minutes, 30-minute minimum
assert.deepEqual(
  findFreeSlots([[[540, 600], [720, 780]], [[570, 630], [900, 960]]], 540, 1080, 30),
  [[630, 720], [780, 900], [960, 1080]],
);
console.log('interval tests passed');
```

## Rubric
| Dimension | No hire | SDE-2 hire | SDE-3 hire |
|---|---|---|---|
| Part 1 | O(n²) only, or misses the back-to-back case | Sweep line or heap; handles the end-before-start tie | Proves why max overlap = rooms needed; states both approaches and when each fits |
| Part 2 | Can't map assignments back to the input order | Heap of end times; correct reuse | Two heaps for the lowest free room ID; argues correctness of the release loop |
| Part 3 | Pairwise intersection of everyone's schedules | Merge + gap walk | k-way merge for pre-sorted inputs; timezone and working-hours caveats; streaming for large calendars |
| Code | Off-by-one at boundaries | Clean, tested on edge cases | Reusable heap, typed tuples, input order preserved |
| Discussion | — | Complexity, edge cases | Extensions: room capacities, recurring meetings, concurrency in the booking service |

## Follow-ups
- **Rooms with capacities**: assign the smallest room that fits. Use a balanced BST / sorted structure keyed by capacity among free rooms.
- **Meeting Rooms III** (LC 2402): when no room is free, delay the meeting until the earliest room frees, then count bookings per room.
- **Online booking service:** two users book the same room at the same time. Use a DB exclusion constraint:
  `EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)` (needs the `btree_gist` extension). Plus an idempotency key on the booking request.
- **Recurring meetings and timezones:** expand RRULEs into a bounded window; store UTC, render in local time; DST edges.
- **Frontend angle:** rendering a day view by placing overlapping events side by side is the same coloring problem: assign "columns" with Part 2, then size widths by each overlap cluster's max column.
