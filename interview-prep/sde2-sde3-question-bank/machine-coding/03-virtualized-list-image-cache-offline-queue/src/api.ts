// In-memory mock of a product catalogue API plus an "actions" endpoint (favourite / cart).

export type Product = {
  id: string;
  name: string;
  price: number;
  imageUrl: string;
  favorite: boolean;
  cartQty: number;
};

/** Absolute "set" operations, not toggles or increments: replaying or coalescing them is always safe. */
export type QueuedAction =
  | { type: 'setFavorite'; productId: string; value: boolean }
  | { type: 'setCartQty'; productId: string; qty: number };

export class NetworkError extends Error {
  constructor(message = 'Network request failed') {
    super(message);
    this.name = 'NetworkError';
  }
}

/** 4xx: the server understood and refused. Retrying won't help. */
export class RejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RejectedError';
  }
}

export const mockConfig = {
  /** Simulated airplane mode (the browser's DevTools "Offline" also works). */
  offline: false,
  minLatencyMs: 150,
  maxLatencyMs: 600,
  failureRate: 0,
  totalProducts: 10_000,
};

const ADJ = ['Smart', 'Classic', 'Ultra', 'Eco', 'Pro', 'Mini', 'Vintage', 'Rugged', 'Silent', 'Turbo'];
const NOUN = ['Lamp', 'Backpack', 'Headphones', 'Kettle', 'Sneakers', 'Watch', 'Speaker', 'Notebook', 'Bottle', 'Chair'];

let db: Product[] | null = null;
function products(): Product[] {
  if (!db) {
    db = Array.from({ length: mockConfig.totalProducts }, (_, i) => {
      const id = `p${i + 1}`;
      return {
        id,
        name: `${ADJ[i % ADJ.length]} ${NOUN[Math.floor(i / ADJ.length) % NOUN.length]} #${i + 1}`,
        price: 199 + ((i * 7919) % 9800),
        imageUrl: `https://picsum.photos/seed/${id}/112/112`,
        favorite: false,
        cartQty: 0,
      };
    });
  }
  return db;
}

export const isOffline = (): boolean => mockConfig.offline || (typeof navigator !== 'undefined' && navigator.onLine === false);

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

const encodeCursor = (index: number) => btoa(`i:${index}`);
const decodeCursor = (cursor: string) => Number(atob(cursor).slice(2));

export async function fetchProducts(params: { cursor: string | null; limit?: number; signal?: AbortSignal }): Promise<{ items: Product[]; nextCursor: string | null }> {
  if (isOffline()) throw new NetworkError('Offline');
  await delay(params.signal);
  if (Math.random() < mockConfig.failureRate) throw new NetworkError();
  const all = products();
  const start = params.cursor ? decodeCursor(params.cursor) : 0;
  const end = Math.min(all.length, start + (params.limit ?? 200));
  return { items: all.slice(start, end).map((p) => ({ ...p })), nextCursor: end < all.length ? encodeCursor(end) : null };
}

const processed = new Set<string>(); // idempotency keys (a real server keeps them ~24 h)

export async function sendAction(action: QueuedAction, idempotencyKey: string): Promise<void> {
  if (isOffline()) throw new NetworkError('Offline');
  await delay();
  if (Math.random() < mockConfig.failureRate) throw new NetworkError();
  if (processed.has(idempotencyKey)) return; // duplicate delivery: already applied
  const product = products().find((p) => p.id === action.productId);
  if (!product) throw new RejectedError('Product no longer exists');
  if (action.type === 'setFavorite') product.favorite = action.value;
  else {
    if (!Number.isInteger(action.qty) || action.qty < 0 || action.qty > 10) throw new RejectedError('Quantity must be between 0 and 10');
    product.cartQty = action.qty;
  }
  processed.add(idempotencyKey);
}
