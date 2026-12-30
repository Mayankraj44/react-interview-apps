// Pure state management: confirmed server state + a queue of pending mutations rendered as an overlay.
// No React imports, so it's unit-testable in plain Node.

import { ConflictError, ValidationError } from './api';
import type { Task, TaskPatch } from './api';

type MutationBase = {
  /** Also the idempotency key: a retry reuses it so the server can replay the original result. */
  id: string;
  entityId: string;
  status: 'queued' | 'inflight';
  /** Once sent, the payload must never change: the server may already have applied it under this key. */
  sent: boolean;
};
export type Mutation =
  | (MutationBase & { kind: 'create'; fields: { title: string; done: boolean } })
  | (MutationBase & { kind: 'update'; patch: TaskPatch; baseVersion: number })
  | (MutationBase & { kind: 'delete'; baseVersion: number });

export type Conflict = { mutation: Extract<Mutation, { kind: 'update' | 'delete' }>; server: Task };
export type Toast = { id: string; message: string; retry?: Mutation };

export type State = {
  status: 'loading' | 'ready' | 'error';
  loadError: string | null;
  server: Record<string, Task>; // last confirmed server copy per task
  order: string[];              // display order (newest local creates first)
  queue: Mutation[];            // FIFO; at most one in flight per entity
  conflicts: Record<string, Conflict>;
  toasts: Toast[];
};

export type NewMutation =
  | { id: string; entityId: string; kind: 'create'; fields: { title: string; done: boolean } }
  | { id: string; entityId: string; kind: 'update'; patch: TaskPatch }
  | { id: string; entityId: string; kind: 'delete' };

export type Action =
  | { type: 'loaded'; tasks: Task[] }
  | { type: 'loadFailed'; message: string }
  | { type: 'enqueue'; mutation: NewMutation }
  | { type: 'started'; mutationId: string }
  | { type: 'succeeded'; mutationId: string; task: Task | null }
  | { type: 'failed'; mutationId: string; message: string; retryable: boolean; toastId: string }
  | { type: 'conflicted'; mutationId: string; server: Task | null; toastId: string }
  | { type: 'resolveConflict'; entityId: string; choice: 'mine' | 'theirs'; newMutationId: string }
  | { type: 'remoteUpsert'; task: Task }
  | { type: 'remoteDelete'; id: string; toastId: string }
  | { type: 'retry'; toastId: string }
  | { type: 'dismissToast'; toastId: string };

export const initialState: State = { status: 'loading', loadError: null, server: {}, order: [], queue: [], conflicts: {}, toasts: [] };

// ---------- helpers ----------

const forEntity = (queue: Mutation[], entityId: string) => queue.filter((m) => m.entityId === entityId);

/** Base version for a new mutation: continue the entity's pending chain, else the confirmed server version. */
function baseVersionFor(state: State, entityId: string): number {
  const chain = forEntity(state.queue, entityId);
  const last = chain[chain.length - 1];
  if (!last) return state.server[entityId]?.version ?? 0;
  return last.kind === 'create' ? 0 : last.baseVersion; // 0 = pending create; rebased when the create succeeds
}

/** After the server confirms version `v`, the rest of this entity's chain builds on top of it. */
function rebase(queue: Mutation[], entityId: string, v: number): Mutation[] {
  return queue.map((m) => (m.entityId === entityId && m.kind !== 'create' ? { ...m, baseVersion: v } : m));
}

function removeEntity(state: State, entityId: string): Pick<State, 'queue' | 'order' | 'conflicts'> {
  const { [entityId]: _dropped, ...conflicts } = state.conflicts;
  return {
    queue: state.queue.filter((m) => m.entityId !== entityId),
    order: state.server[entityId] ? state.order : state.order.filter((id) => id !== entityId),
    conflicts,
  };
}

function enqueue(state: State, nm: NewMutation): State {
  if (state.conflicts[nm.entityId]) return state; // entity is blocked until the user resolves the conflict

  const chain = forEntity(state.queue, nm.entityId);
  const last = chain[chain.length - 1];
  const coalescable = last && !last.sent && last.status === 'queued' ? last : undefined;

  if (nm.kind === 'create') {
    const m: Mutation = { ...nm, status: 'queued', sent: false };
    return { ...state, queue: [...state.queue, m], order: [nm.entityId, ...state.order] };
  }

  if (nm.kind === 'update') {
    if (coalescable?.kind === 'update' || coalescable?.kind === 'create') {
      const merged: Mutation =
        coalescable.kind === 'update'
          ? { ...coalescable, patch: { ...coalescable.patch, ...nm.patch } }
          : { ...coalescable, fields: { ...coalescable.fields, ...nm.patch } };
      return { ...state, queue: state.queue.map((m) => (m === coalescable ? merged : m)) };
    }
    const m: Mutation = { ...nm, baseVersion: baseVersionFor(state, nm.entityId), status: 'queued', sent: false };
    return { ...state, queue: [...state.queue, m] };
  }

  // delete
  const hasUnsentCreate = chain.some((m) => m.kind === 'create' && !m.sent);
  if (hasUnsentCreate) return { ...state, ...removeEntity(state, nm.entityId) }; // never reached the server: just forget it
  const baseVersion = baseVersionFor(state, nm.entityId);
  // Unsent updates are pointless before a delete; keep anything already sent (its outcome is unknown).
  const queue = state.queue.filter((m) => m.entityId !== nm.entityId || m.sent);
  return { ...state, queue: [...queue, { ...nm, baseVersion, status: 'queued', sent: false }] };
}

// ---------- reducer ----------

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'loaded': {
      const server: Record<string, Task> = {};
      for (const t of action.tasks) server[t.id] = t;
      const pendingCreates = state.order.filter((id) => !server[id] && state.queue.some((m) => m.entityId === id));
      return { ...state, status: 'ready', loadError: null, server, order: [...pendingCreates, ...action.tasks.map((t) => t.id)] };
    }
    case 'loadFailed':
      return { ...state, status: 'error', loadError: action.message };

    case 'enqueue':
      return enqueue(state, action.mutation);

    case 'started':
      return { ...state, queue: state.queue.map((m) => (m.id === action.mutationId ? { ...m, status: 'inflight', sent: true } : m)) };

    case 'succeeded': {
      const m = state.queue.find((x) => x.id === action.mutationId);
      if (!m) return state;
      let queue = state.queue.filter((x) => x !== m);
      const server = { ...state.server };
      let order = state.order;
      if (action.task) {
        const known = server[m.entityId];
        if (!known || action.task.version >= known.version) server[m.entityId] = action.task; // ignore stale responses
        queue = rebase(queue, m.entityId, server[m.entityId].version);
      } else {
        delete server[m.entityId];
        if (!queue.some((x) => x.entityId === m.entityId)) order = order.filter((id) => id !== m.entityId);
      }
      return { ...state, server, queue, order };
    }

    case 'failed': {
      const m = state.queue.find((x) => x.id === action.mutationId);
      if (!m) return state;
      // Rollback = drop the mutation; the overlay re-renders from confirmed server state.
      // A failed create takes its dependent mutations with it (they target a task that doesn't exist).
      const base = m.kind === 'create' ? { ...state, ...removeEntity(state, m.entityId) } : { ...state, queue: state.queue.filter((x) => x !== m) };
      const toast: Toast = { id: action.toastId, message: action.message, retry: action.retryable ? { ...m, status: 'queued' } : undefined };
      return { ...base, toasts: [...state.toasts, toast] };
    }

    case 'conflicted': {
      const m = state.queue.find((x) => x.id === action.mutationId);
      if (!m) return state;
      if (!action.server || m.kind === 'create') {
        // Deleted by someone else (or an id clash): nothing sensible to merge.
        const server = { ...state.server };
        delete server[m.entityId];
        const next = { ...state, server };
        return { ...next, ...removeEntity(next, m.entityId), toasts: [...state.toasts, { id: action.toastId, message: 'This task was deleted by someone else.' }] };
      }
      return {
        ...state,
        server: { ...state.server, [m.entityId]: action.server },
        queue: state.queue.filter((x) => x !== m), // later mutations for this entity stay queued but blocked
        conflicts: { ...state.conflicts, [m.entityId]: { mutation: m, server: action.server } },
      };
    }

    case 'resolveConflict': {
      const c = state.conflicts[action.entityId];
      if (!c) return state;
      const { [action.entityId]: _resolved, ...conflicts } = state.conflicts;
      if (action.choice === 'theirs') {
        // Discard every pending change for this task: they were built on a stale view.
        return { ...state, conflicts, queue: state.queue.filter((m) => m.entityId !== action.entityId) };
      }
      // Keep mine: resend on top of their version. New id, because the old key's stored outcome is the conflict.
      const resent: Mutation = { ...c.mutation, id: action.newMutationId, baseVersion: c.server.version, status: 'queued', sent: false };
      const queue = rebase(state.queue, action.entityId, c.server.version);
      const firstIdx = queue.findIndex((m) => m.entityId === action.entityId);
      const nextQueue = firstIdx === -1 ? [...queue, resent] : [...queue.slice(0, firstIdx), resent, ...queue.slice(firstIdx)];
      return { ...state, conflicts, queue: nextQueue };
    }

    case 'remoteUpsert': {
      const known = state.server[action.task.id];
      if (known && known.version >= action.task.version) return state; // stale or echo of our own write
      const conflict = state.conflicts[action.task.id];
      return {
        ...state,
        server: { ...state.server, [action.task.id]: action.task },
        order: known || state.order.includes(action.task.id) ? state.order : [action.task.id, ...state.order],
        // Keep the conflict's "theirs" fresh so "keep mine" rebases onto the latest version.
        conflicts: conflict ? { ...state.conflicts, [action.task.id]: { ...conflict, server: action.task } } : state.conflicts,
        // Pending mutations keep their old base version on purpose: the server will report the conflict.
      };
    }

    case 'remoteDelete': {
      if (!state.server[action.id]) return state;
      const hadPending = state.queue.some((m) => m.entityId === action.id) || Boolean(state.conflicts[action.id]);
      const server = { ...state.server };
      delete server[action.id];
      const next = { ...state, server };
      const toasts = hadPending ? [...state.toasts, { id: action.toastId, message: 'A task you were editing was deleted by someone else.' }] : state.toasts;
      // In-flight mutations are left to finish; their result (conflict / no-op delete) is handled above.
      const kept = next.queue.filter((m) => m.entityId !== action.id || m.status === 'inflight');
      const { [action.id]: _c, ...conflicts } = next.conflicts;
      return { ...next, queue: kept, conflicts, order: kept.some((m) => m.entityId === action.id) ? next.order : next.order.filter((id) => id !== action.id), toasts };
    }

    case 'retry': {
      const toast = state.toasts.find((t) => t.id === action.toastId);
      const toasts = state.toasts.filter((t) => t.id !== action.toastId);
      if (!toast?.retry) return { ...state, toasts };
      const m = toast.retry;
      if (m.kind !== 'create' && state.conflicts[m.entityId]) return { ...state, toasts };
      if (m.kind !== 'create' && !state.server[m.entityId]) return { ...state, toasts }; // gone meanwhile
      // Same id (idempotency key) and payload: if the first attempt was applied, the server replays its result.
      // The base version is refreshed, so a retry after our own later edits doesn't conflict with ourselves.
      const retried: Mutation = m.kind === 'create' ? m : { ...m, baseVersion: baseVersionFor(state, m.entityId) };
      const order = m.kind === 'create' && !state.order.includes(m.entityId) ? [m.entityId, ...state.order] : state.order;
      return { ...state, toasts, order, queue: [...state.queue, retried] };
    }

    case 'dismissToast':
      return { ...state, toasts: state.toasts.filter((t) => t.id !== action.toastId) };
  }
}

// ---------- selectors ----------

export type TaskView = Task & { pending: boolean; conflict?: Conflict };

/** Confirmed server state with pending mutations applied on top, in queue order. */
export function selectTasks(state: State): TaskView[] {
  const byEntity = new Map<string, Mutation[]>();
  for (const m of state.queue) {
    const list = byEntity.get(m.entityId);
    if (list) list.push(m);
    else byEntity.set(m.entityId, [m]);
  }
  const out: TaskView[] = [];
  for (const id of state.order) {
    let t: Task | null = state.server[id] ?? null;
    const pending = byEntity.get(id) ?? [];
    for (const m of pending) {
      if (m.kind === 'create') t = { id, ...m.fields, version: 0, updatedAt: 0 };
      else if (m.kind === 'update') t = t ? { ...t, ...m.patch } : null;
      else t = null;
    }
    if (t) out.push({ ...t, pending: pending.length > 0, conflict: state.conflicts[id] });
  }
  return out;
}

/** Head-of-line mutation per entity, if it's queued and the entity isn't blocked by a conflict. */
export function selectRunnable(state: State): Mutation[] {
  const seen = new Set<string>();
  const out: Mutation[] = [];
  for (const m of state.queue) {
    if (seen.has(m.entityId)) continue;
    seen.add(m.entityId);
    if (m.status === 'queued' && !state.conflicts[m.entityId]) out.push(m);
  }
  return out;
}

// ---------- side effect (API injected, so it's testable) ----------

export type TaskApi = {
  createTask(input: { id: string; title: string; done: boolean }, key: string): Promise<Task>;
  updateTask(id: string, patch: TaskPatch, baseVersion: number, key: string): Promise<Task>;
  deleteTask(id: string, baseVersion: number, key: string): Promise<null>;
};

export async function executeMutation(m: Mutation, api: TaskApi, newId: () => string): Promise<Action> {
  try {
    let task: Task | null;
    if (m.kind === 'create') task = await api.createTask({ id: m.entityId, ...m.fields }, m.id);
    else if (m.kind === 'update') task = await api.updateTask(m.entityId, m.patch, m.baseVersion, m.id);
    else task = await api.deleteTask(m.entityId, m.baseVersion, m.id);
    return { type: 'succeeded', mutationId: m.id, task };
  } catch (err) {
    if (err instanceof ConflictError) return { type: 'conflicted', mutationId: m.id, server: err.current, toastId: newId() };
    const message = err instanceof Error ? err.message : String(err);
    const verb = m.kind === 'create' ? 'create' : m.kind === 'update' ? 'save' : 'delete';
    return { type: 'failed', mutationId: m.id, message: `Couldn't ${verb} task: ${message}`, retryable: !(err instanceof ValidationError), toastId: newId() };
  }
}
