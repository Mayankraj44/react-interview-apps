// In-memory mock backend: random latency (so responses can arrive out of order),
// opaque cursors, AbortSignal support, and an optional failure rate.

export type Product = { id: string; name: string; price: number };
export type Page<T> = { items: T[]; nextCursor: string | null };
export type SearchParams = { q: string; cursor: string | null; limit: number; signal?: AbortSignal };

const ADJECTIVES = ['Red', 'Blue', 'Smart', 'Wireless', 'Organic', 'Classic', 'Pro', 'Mini', 'Ultra', 'Eco'];
const NOUNS = ['Phone', 'Headphones', 'Shoes', 'Watch', 'Backpack', 'Camera', 'Lamp', 'Bottle', 'Keyboard', 'Jacket'];

export const CATALOG: Product[] = Array.from({ length: 500 }, (_, i) => ({
  id: `p_${i}`,
  name: `${ADJECTIVES[i % 10]} ${NOUNS[Math.floor(i / 10) % 10]} ${i}`,
  price: 199 + ((i * 37) % 5000),
}));

export const mockConfig = { minLatencyMs: 200, maxLatencyMs: 800, failureRate: 0 };

// Opaque to the client: it must never parse or build cursors itself.
const encodeCursor = (offset: number) => `c1.${offset.toString(36)}`;
const decodeCursor = (cursor: string): number => {
  const [version, raw] = cursor.split('.');
  const offset = parseInt(raw ?? '', 36);
  if (version !== 'c1' || Number.isNaN(offset) || offset < 0) throw new Error('Invalid cursor');
  return offset;
};

const abortError = () => {
  const err = new Error('Aborted');
  err.name = 'AbortError';
  return err;
};

export function searchProducts({ q, cursor, limit, signal }: SearchParams): Promise<Page<Product>> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const { minLatencyMs, maxLatencyMs, failureRate } = mockConfig;
    const latency = minLatencyMs + Math.random() * (maxLatencyMs - minLatencyMs);

    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      if (Math.random() < failureRate) {
        reject(new Error('Network request failed'));
        return;
      }
      try {
        const needle = q.toLowerCase();
        const matches = CATALOG.filter((p) => p.name.toLowerCase().includes(needle));
        const start = cursor ? decodeCursor(cursor) : 0;
        const items = matches.slice(start, start + limit);
        const end = start + items.length;
        resolve({ items, nextCursor: end < matches.length ? encodeCursor(end) : null });
      } catch (err) {
        reject(err);
      }
    }, latency);

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
