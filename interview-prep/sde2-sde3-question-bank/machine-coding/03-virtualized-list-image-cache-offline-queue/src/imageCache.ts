// Image loading manager for long, fast-scrolling lists:
// - an LRU of load *status* per URL, so rows scrolled back into view render instantly without a placeholder flash
// - a concurrency limit, so a fling doesn't start 200 downloads at once
// - LIFO scheduling, so the rows the user is looking at *now* load first
// - cancellation of queued loads for rows that scrolled away before their turn
// Framework-agnostic; `useImage` adapts it to React.

export type ImageStatus = 'idle' | 'loading' | 'loaded' | 'error';

type Entry = { status: ImageStatus; listeners: Set<() => void>; queued: boolean };

export type ImageCacheOptions = {
  capacity: number;
  concurrency: number;
  /** Resolves when the image is downloaded and decoded. Injected for tests. */
  load: (url: string) => Promise<void>;
};

export class ImageCache {
  private readonly entries = new Map<string, Entry>(); // Map keeps insertion order → oldest first = LRU
  private readonly pending: string[] = [];
  private active = 0;
  private readonly capacity: number;
  private readonly concurrency: number;
  private readonly load: (url: string) => Promise<void>;

  constructor(opts: ImageCacheOptions) {
    this.capacity = opts.capacity;
    this.concurrency = opts.concurrency;
    this.load = opts.load;
  }

  getStatus(url: string): ImageStatus {
    return this.entries.get(url)?.status ?? 'idle';
  }

  get stats() {
    return { entries: this.entries.size, active: this.active, queued: this.pending.length };
  }

  /** Registers interest in `url` (starting a load if needed). Returns an unsubscribe function. */
  subscribe(url: string, listener: () => void): () => void {
    const entry = this.touch(url);
    entry.listeners.add(listener);
    if (entry.status === 'idle' && !entry.queued) {
      entry.queued = true;
      this.pending.push(url);
    }
    this.pump();

    return () => {
      entry.listeners.delete(listener);
      if (entry.listeners.size === 0 && entry.queued) {
        // Row unmounted before its load started: cancel it.
        entry.queued = false;
        const i = this.pending.lastIndexOf(url);
        if (i !== -1) this.pending.splice(i, 1);
      }
      this.evict();
    };
  }

  retry(url: string): void {
    const entry = this.entries.get(url);
    if (!entry || entry.status !== 'error') return;
    entry.status = 'idle';
    if (entry.listeners.size > 0) {
      entry.queued = true;
      this.pending.push(url);
    }
    this.notify(entry);
    this.pump();
  }

  private touch(url: string): Entry {
    let entry = this.entries.get(url);
    if (entry) this.entries.delete(url);
    else entry = { status: 'idle', listeners: new Set(), queued: false };
    this.entries.set(url, entry); // move to most-recently-used
    return entry;
  }

  private pump(): void {
    while (this.active < this.concurrency && this.pending.length > 0) {
      const url = this.pending.pop()!; // LIFO: newest request = currently visible row
      const entry = this.entries.get(url);
      if (!entry || !entry.queued) continue;
      entry.queued = false;
      entry.status = 'loading';
      this.active++;
      this.notify(entry);
      this.load(url)
        .then(
          () => { entry.status = 'loaded'; },
          () => { entry.status = 'error'; },
        )
        .finally(() => {
          this.active--;
          this.notify(entry);
          this.evict();
          this.pump();
        });
    }
  }

  private notify(entry: Entry): void {
    for (const listener of [...entry.listeners]) listener();
  }

  /** Drops least-recently-used entries nobody is watching. Visible or loading images are never evicted. */
  private evict(): void {
    if (this.entries.size <= this.capacity) return;
    for (const [url, entry] of this.entries) {
      if (this.entries.size <= this.capacity) break;
      if (entry.listeners.size === 0 && entry.status !== 'loading' && !entry.queued) this.entries.delete(url);
    }
  }
}

/** Browser loader: download + decode off the main thread, so inserting the <img> doesn't jank scrolling. */
export function loadImageInBrowser(url: string): Promise<void> {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  return img.decode();
}
