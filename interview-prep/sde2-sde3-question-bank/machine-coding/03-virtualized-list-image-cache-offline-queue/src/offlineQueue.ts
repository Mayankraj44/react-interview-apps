// Durable outbox for user actions taken while offline (or on a flaky network).
// - persisted to storage (localStorage by default) so actions survive reloads
// - FIFO, one request in flight, idempotency key per item
// - coalesces actions on the same target (only the latest "set" matters)
// - flushes on enqueue, on the 'online' event, when the tab becomes visible, and on a backoff timer
// Framework-agnostic; React reads it through useSyncExternalStore.

import type { QueuedAction } from './api';

export type QueueItem = { key: string; action: QueuedAction; attempts: number; createdAt: number };

export type QueueSnapshot = {
  items: readonly QueueItem[];
  flushing: boolean;
  online: boolean;
  nextRetryAt: number | null;
  lastError: string | null;
};

export type OfflineQueueOptions = {
  send: (action: QueuedAction, idempotencyKey: string) => Promise<void>;
  /** Permanent failures (4xx): drop the item and emit 'rejected' instead of retrying forever. */
  isRejection: (err: unknown) => boolean;
  isOnline: () => boolean;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  storageKey?: string;
  newKey?: () => string;
  baseDelayMs?: number;
  maxDelayMs?: number;
};

export type QueueEventDetail = { item: QueueItem; error?: unknown };

const targetOf = (a: QueuedAction) => `${a.type}:${a.productId}`;

function isQueueItem(x: unknown): x is QueueItem {
  const i = x as QueueItem;
  return typeof i?.key === 'string' && typeof i.action?.type === 'string' && typeof i.action.productId === 'string';
}

/** Emits 'sent' and 'rejected' CustomEvents with `detail: QueueEventDetail`. */
export class OfflineQueue extends EventTarget {
  private items: QueueItem[];
  private inflightKey: string | null = null;
  private flushPromise: Promise<void> | null = null;
  private rerun = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private nextRetryAt: number | null = null;
  private consecutiveFailures = 0;
  private lastError: string | null = null;
  private readonly listeners = new Set<() => void>();
  private snapshot: QueueSnapshot;
  private readonly opts: Required<OfflineQueueOptions>;

  constructor(opts: OfflineQueueOptions) {
    super();
    this.opts = {
      ...opts,
      storage: opts.storage ?? globalThis.localStorage,
      storageKey: opts.storageKey ?? 'offline-queue:v1',
      newKey: opts.newKey ?? (() => crypto.randomUUID()),
      baseDelayMs: opts.baseDelayMs ?? 1000,
      maxDelayMs: opts.maxDelayMs ?? 60_000,
    };
    this.items = this.load();
    this.snapshot = this.buildSnapshot();
  }

  // ----- external store API -----

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): QueueSnapshot => this.snapshot; // same object until something changes

  // ----- commands -----

  enqueue(action: QueuedAction): void {
    const item: QueueItem = { key: this.opts.newKey(), action, attempts: 0, createdAt: Date.now() };
    // Replace a queued (not in-flight) action on the same target. A fresh key is fine because "set"
    // actions are idempotent by value: even if the old one was delivered earlier, the newest still wins.
    const idx = this.items.findIndex((i) => targetOf(i.action) === targetOf(action) && i.key !== this.inflightKey);
    this.items = idx === -1 ? [...this.items, item] : this.items.map((x, i) => (i === idx ? item : x));
    this.persist();
    this.emit();
    if (this.retryTimer === null) void this.flush(); // while backing off, wait for the timer (or 'online')
  }

  /** Single-flight. Calls during a flush are folded into one follow-up pass. */
  flush(): Promise<void> {
    if (this.flushPromise) {
      this.rerun = true;
      return this.flushPromise;
    }
    this.clearRetry();
    this.flushPromise = this.drain().finally(() => {
      this.flushPromise = null;
      this.emit();
      if (this.rerun && this.retryTimer === null) {
        this.rerun = false;
        void this.flush();
      }
      this.rerun = false;
    });
    this.emit();
    return this.flushPromise;
  }

  /** Wires browser triggers. Returns a cleanup function. */
  start(): () => void {
    const onOnline = () => {
      this.consecutiveFailures = 0; // connectivity changed: don't wait out an old backoff
      this.emit();
      void this.flush();
    };
    const onOffline = () => this.emit();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void this.flush();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);
    void this.flush();
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
      this.clearRetry();
    };
  }

  /** Call when a non-browser connectivity signal changes (e.g. a simulated offline toggle). */
  connectivityChanged(): void {
    this.consecutiveFailures = 0;
    this.emit();
    if (this.opts.isOnline()) void this.flush();
  }

  // ----- internals -----

  private async drain(): Promise<void> {
    while (this.items.length > 0) {
      if (!this.opts.isOnline()) {
        this.lastError = 'Offline: changes will sync when you reconnect';
        return; // the 'online' event restarts the flush; no point burning retries
      }
      const item = this.items[0];
      this.inflightKey = item.key;
      this.emit();
      try {
        await this.opts.send(item.action, item.key);
        this.dispatchEvent(new CustomEvent<QueueEventDetail>('sent', { detail: { item } })); // before removal: no UI flicker
        this.removeItem(item.key);
        this.consecutiveFailures = 0;
        this.lastError = null;
      } catch (error) {
        if (this.opts.isRejection(error)) {
          this.removeItem(item.key);
          this.dispatchEvent(new CustomEvent<QueueEventDetail>('rejected', { detail: { item, error } }));
          continue;
        }
        this.items = this.items.map((i) => (i.key === item.key ? { ...i, attempts: i.attempts + 1 } : i));
        this.consecutiveFailures++;
        this.lastError = error instanceof Error ? error.message : String(error);
        this.scheduleRetry();
        return;
      } finally {
        this.inflightKey = null;
        this.persist();
        this.emit();
      }
    }
  }

  private removeItem(key: string): void {
    this.items = this.items.filter((i) => i.key !== key);
  }

  private scheduleRetry(): void {
    const exp = Math.min(this.opts.maxDelayMs, this.opts.baseDelayMs * 2 ** (this.consecutiveFailures - 1));
    const delay = Math.round(exp * (0.5 + Math.random() * 0.5)); // jitter: avoid synchronized retries
    this.nextRetryAt = Date.now() + delay;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.nextRetryAt = null;
      void this.flush();
    }, delay);
  }

  private clearRetry(): void {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.nextRetryAt = null;
  }

  private load(): QueueItem[] {
    try {
      const raw = this.opts.storage?.getItem(this.opts.storageKey);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(isQueueItem) : []; // storage is untrusted input
    } catch {
      return [];
    }
  }

  private persist(): void {
    try {
      this.opts.storage?.setItem(this.opts.storageKey, JSON.stringify(this.items));
    } catch {
      this.lastError = 'Could not save pending changes on this device (storage full?)';
    }
  }

  private buildSnapshot(): QueueSnapshot {
    return {
      items: this.items,
      flushing: this.flushPromise !== null,
      online: this.opts.isOnline(),
      nextRetryAt: this.nextRetryAt,
      lastError: this.lastError,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const l of [...this.listeners]) l();
  }
}

/** Pending values per product, latest action wins: overlay these on the server data. */
export function pendingByProduct(items: readonly QueueItem[]): Map<string, { favorite?: boolean; cartQty?: number }> {
  const out = new Map<string, { favorite?: boolean; cartQty?: number }>();
  for (const { action } of items) {
    const entry = out.get(action.productId) ?? {};
    if (action.type === 'setFavorite') entry.favorite = action.value;
    else entry.cartQty = action.qty;
    out.set(action.productId, entry);
  }
  return out;
}
