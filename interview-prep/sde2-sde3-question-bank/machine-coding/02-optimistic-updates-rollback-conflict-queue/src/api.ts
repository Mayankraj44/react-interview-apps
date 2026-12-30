// In-memory mock of a task API with optimistic-concurrency versions, idempotency keys,
// failure injection, and "someone else edited this" simulation.

export type Task = { id: string; title: string; done: boolean; version: number; updatedAt: number };
export type TaskPatch = Partial<Pick<Task, 'title' | 'done'>>;
export type RemoteEvent = { type: 'upsert'; task: Task } | { type: 'delete'; id: string };

/** 409: the server copy changed since `baseVersion`. `current === null` means it was deleted. */
export class ConflictError extends Error {
  readonly current: Task | null;
  constructor(current: Task | null) {
    super('Version conflict');
    this.name = 'ConflictError';
    this.current = current;
  }
}

/** 422: never succeeds on retry. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/** Network failure / 5xx: the request may or may not have been applied. */
export class NetworkError extends Error {
  constructor(message = 'Network request failed') {
    super(message);
    this.name = 'NetworkError';
  }
}

export const mockConfig = {
  minLatencyMs: 300,
  maxLatencyMs: 900,
  /** Request fails before reaching the server (nothing applied). */
  failureRate: 0,
  /** Server applies the change but the response is lost (tests idempotent retries). */
  lostResponseRate: 0,
};

const db = new Map<string, Task>();
const seedTitles = ['Write design doc', 'Review PR #42', 'Fix login bug', 'Update dependencies', 'Plan sprint', 'Reply to customer', 'Profile slow query', 'Prepare demo'];
seedTitles.forEach((title, i) => {
  const id = `t${i + 1}`;
  db.set(id, { id, title, done: i % 3 === 0, version: 1, updatedAt: Date.now() });
});

type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown };
const idempotency = new Map<string, Outcome>(); // a real server keeps these for ~24 h
const listeners = new Set<(e: RemoteEvent) => void>();

const copy = (t: Task): Task => ({ ...t });

function delay(signal?: AbortSignal): Promise<void> {
  const ms = mockConfig.minLatencyMs + Math.random() * (mockConfig.maxLatencyMs - mockConfig.minLatencyMs);
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
  });
}

async function call<T>(idempotencyKey: string | undefined, op: () => T, signal?: AbortSignal): Promise<T> {
  await delay(signal);
  if (Math.random() < mockConfig.failureRate) throw new NetworkError();

  let outcome = idempotencyKey ? idempotency.get(idempotencyKey) : undefined;
  if (!outcome) {
    try {
      outcome = { ok: true, value: op() };
    } catch (error) {
      outcome = { ok: false, error };
    }
    if (idempotencyKey) idempotency.set(idempotencyKey, outcome); // replay the same result for retries
  }

  if (Math.random() < mockConfig.lostResponseRate) throw new NetworkError('Response lost');
  if (!outcome.ok) throw outcome.error;
  return outcome.value as T;
}

function validateTitle(title: string): void {
  if (title.trim().length === 0) throw new ValidationError('Title cannot be empty');
  if (title.length > 120) throw new ValidationError('Title is too long (max 120)');
}

export function listTasks(signal?: AbortSignal): Promise<Task[]> {
  return call(undefined, () => [...db.values()].map(copy), signal);
}

/** Client-generated id → creation is naturally idempotent. */
export function createTask(input: { id: string; title: string; done: boolean }, idempotencyKey: string): Promise<Task> {
  return call(idempotencyKey, () => {
    validateTitle(input.title);
    const existing = db.get(input.id);
    if (existing) return copy(existing);
    const task: Task = { id: input.id, title: input.title.trim(), done: input.done, version: 1, updatedAt: Date.now() };
    db.set(task.id, task);
    return copy(task);
  });
}

export function updateTask(id: string, patch: TaskPatch, baseVersion: number, idempotencyKey: string): Promise<Task> {
  return call(idempotencyKey, () => {
    const current = db.get(id);
    if (!current) throw new ConflictError(null);
    if (current.version !== baseVersion) throw new ConflictError(copy(current));
    if (patch.title !== undefined) validateTitle(patch.title);
    const next: Task = { ...current, ...patch, version: current.version + 1, updatedAt: Date.now() };
    if (patch.title !== undefined) next.title = patch.title.trim();
    db.set(id, next);
    return copy(next);
  });
}

export function deleteTask(id: string, baseVersion: number, idempotencyKey: string): Promise<null> {
  return call(idempotencyKey, () => {
    const current = db.get(id);
    if (!current) return null; // already gone: deleting is idempotent
    if (current.version !== baseVersion) throw new ConflictError(copy(current));
    db.delete(id);
    return null;
  });
}

/** Live updates (a WebSocket/SSE in real life). */
export function subscribe(listener: (e: RemoteEvent) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Dev tool: another user edits a task. Set `notify: false` to simulate a missed live event. */
export function simulateRemoteEdit(id: string, patch: TaskPatch, notify = true): Task | null {
  const current = db.get(id);
  if (!current) return null;
  const next: Task = { ...current, ...patch, version: current.version + 1, updatedAt: Date.now() };
  db.set(id, next);
  if (notify) listeners.forEach((l) => l({ type: 'upsert', task: copy(next) }));
  return copy(next);
}

export function simulateRemoteDelete(id: string, notify = true): void {
  if (!db.delete(id)) return;
  if (notify) listeners.forEach((l) => l({ type: 'delete', id }));
}

/** Test helper: peek at the server state without latency. */
export function _serverSnapshot(): Task[] {
  return [...db.values()].map(copy);
}
