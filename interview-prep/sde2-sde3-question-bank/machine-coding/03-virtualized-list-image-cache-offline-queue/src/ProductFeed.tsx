import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { fetchProducts, isOffline, mockConfig, RejectedError, sendAction } from './api';
import type { Product } from './api';
import { ImageCache, loadImageInBrowser } from './imageCache';
import { OfflineQueue, pendingByProduct } from './offlineQueue';
import type { QueueEventDetail } from './offlineQueue';
import { useImage } from './useImage';
import { useVirtualList } from './useVirtualList';
import './ProductFeed.css';

const ROW_HEIGHT = 72;

// App-wide singletons: one image cache and one outbox shared by every screen.
const imageCache = new ImageCache({ capacity: 400, concurrency: 6, load: loadImageInBrowser });
const actionQueue = new OfflineQueue({
  send: sendAction,
  isRejection: (err) => err instanceof RejectedError,
  isOnline: () => !isOffline(),
});

export default function ProductFeed() {
  const [products, setProducts] = useState<Product[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const loadingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const queue = useSyncExternalStore(actionQueue.subscribe, actionQueue.getSnapshot);
  const pending = useMemo(() => pendingByProduct(queue.items), [queue.items]);

  // Outbox lifecycle + confirmed-state updates.
  useEffect(() => {
    const stop = actionQueue.start();
    const onSent = (e: Event) => {
      const { action } = (e as CustomEvent<QueueEventDetail>).detail.item;
      setProducts((list) =>
        list.map((p) =>
          p.id !== action.productId ? p : action.type === 'setFavorite' ? { ...p, favorite: action.value } : { ...p, cartQty: action.qty },
        ),
      );
    };
    const onRejected = (e: Event) => {
      const { error } = (e as CustomEvent<QueueEventDetail>).detail;
      setNotice(`A change was rejected: ${error instanceof Error ? error.message : String(error)}`);
    };
    actionQueue.addEventListener('sent', onSent);
    actionQueue.addEventListener('rejected', onRejected);
    return () => {
      stop();
      actionQueue.removeEventListener('sent', onSent);
      actionQueue.removeEventListener('rejected', onRejected);
    };
  }, []);

  const loadMore = useCallback(async (cursor: string | null) => {
    if (loadingRef.current) return; // the range effect can fire several times before the response
    loadingRef.current = true;
    setLoadError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const page = await fetchProducts({ cursor, limit: 200, signal: controller.signal });
      setProducts((list) => [...list, ...page.items]);
      setNextCursor(page.nextCursor);
      setDone(page.nextCursor === null);
    } catch (err) {
      if (!controller.signal.aborted) setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      if (abortRef.current === controller) loadingRef.current = false; // an aborted older request mustn't unlock a newer one
    }
  }, []);

  useEffect(() => {
    void loadMore(null);
    return () => {
      abortRef.current?.abort();
      loadingRef.current = false; // StrictMode remount must be able to start the first page again
    };
  }, [loadMore]);

  const { containerRef, start, end, totalHeight, topOf } = useVirtualList<HTMLDivElement>({ count: products.length, rowHeight: ROW_HEIGHT });

  // Fetch the next page when the rendered window approaches the end of what's loaded.
  useEffect(() => {
    if (!done && !loadError && products.length > 0 && end >= products.length - 40) void loadMore(nextCursor);
  }, [end, products.length, done, loadError, nextCursor, loadMore]);

  const setFavorite = useCallback((productId: string, value: boolean) => actionQueue.enqueue({ type: 'setFavorite', productId, value }), []);
  const setQty = useCallback((productId: string, qty: number) => actionQueue.enqueue({ type: 'setCartQty', productId, qty }), []);

  const rows = [];
  for (let i = start; i < end; i++) {
    const p = products[i];
    const overlay = pending.get(p.id);
    rows.push(
      <ProductRow
        key={p.id}
        product={p}
        top={topOf(i)}
        index={i}
        total={products.length}
        favorite={overlay?.favorite ?? p.favorite}
        cartQty={overlay?.cartQty ?? p.cartQty}
        pending={overlay !== undefined}
        onFavorite={setFavorite}
        onQty={setQty}
      />,
    );
  }

  return (
    <main className="feed">
      <header className="feed__header">
        <h1>Products</h1>
        <SyncStatus online={queue.online} count={queue.items.length} flushing={queue.flushing} error={queue.lastError} />
        <OfflineToggle />
      </header>
      {notice && (
        <p className="feed__notice" role="alert">
          {notice} <button type="button" onClick={() => setNotice(null)}>Dismiss</button>
        </p>
      )}

      <div ref={containerRef} className="feed__viewport" role="list" aria-label="Products" tabIndex={0}>
        <div style={{ height: totalHeight, position: 'relative' }}>{rows}</div>
      </div>

      <footer className="feed__footer" aria-live="polite">
        {loadError ? (
          <>Couldn't load more ({loadError}). <button type="button" onClick={() => void loadMore(nextCursor)}>Retry</button></>
        ) : done ? (
          `All ${products.length.toLocaleString()} products loaded`
        ) : (
          `${products.length.toLocaleString()} loaded · rendering rows ${start + 1}–${end}`
        )}
      </footer>
    </main>
  );
}

type RowProps = {
  product: Product;
  top: number;
  index: number;
  total: number;
  favorite: boolean;
  cartQty: number;
  pending: boolean;
  onFavorite: (id: string, value: boolean) => void;
  onQty: (id: string, qty: number) => void;
};

const ProductRow = memo(function ProductRow({ product, top, index, total, favorite, cartQty, pending, onFavorite, onQty }: RowProps) {
  return (
    <div
      className="row"
      role="listitem"
      aria-posinset={index + 1}
      aria-setsize={total}
      style={{ transform: `translateY(${top}px)`, height: ROW_HEIGHT }}
    >
      <ProductImage url={product.imageUrl} alt="" />
      <div className="row__text">
        <div className="row__name">{product.name}</div>
        <div className="row__price">₹{product.price.toLocaleString('en-IN')}</div>
      </div>
      {pending && <span className="row__pending" title="Waiting to sync">⏳</span>}
      <button type="button" className="row__fav" aria-pressed={favorite} aria-label={`Favourite ${product.name}`} onClick={() => onFavorite(product.id, !favorite)}>
        {favorite ? '♥' : '♡'}
      </button>
      <div className="row__qty" aria-label={`Quantity in cart for ${product.name}`}>
        <button type="button" disabled={cartQty === 0} onClick={() => onQty(product.id, cartQty - 1)} aria-label="Remove one">−</button>
        <span aria-live="polite">{cartQty}</span>
        <button type="button" onClick={() => onQty(product.id, cartQty + 1)} aria-label="Add one">+</button>
      </div>
    </div>
  );
});

function ProductImage({ url, alt }: { url: string; alt: string }) {
  const { status, retry } = useImage(imageCache, url);
  if (status === 'loaded') return <img className="thumb" src={url} alt={alt} width={56} height={56} />; // decoded already: no flash
  if (status === 'error') {
    return (
      <button type="button" className="thumb thumb--error" onClick={retry} aria-label="Retry loading image">↻</button>
    );
  }
  return <div className="thumb thumb--placeholder" aria-hidden="true" />;
}

function SyncStatus({ online, count, flushing, error }: { online: boolean; count: number; flushing: boolean; error: string | null }) {
  let text: string;
  if (!online) text = count > 0 ? `Offline · ${count} change${count > 1 ? 's' : ''} will sync later` : 'Offline';
  else if (flushing) text = `Syncing ${count}…`;
  else if (count > 0) text = `${count} pending${error ? ` · retrying (${error})` : ''}`;
  else text = 'All changes synced';
  return (
    <span className={`sync${online ? '' : ' sync--offline'}`} role="status" aria-live="polite">
      {text}
      {online && count > 0 && !flushing && (
        <button type="button" onClick={() => void actionQueue.flush()}>Sync now</button>
      )}
    </span>
  );
}

function OfflineToggle() {
  const [offline, setOffline] = useState(mockConfig.offline);
  return (
    <label className="toggle">
      <input
        type="checkbox"
        checked={offline}
        onChange={(e) => {
          mockConfig.offline = e.target.checked;
          setOffline(e.target.checked);
          actionQueue.connectivityChanged();
        }}
      />
      Simulate offline
    </label>
  );
}
