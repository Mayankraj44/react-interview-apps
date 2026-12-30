import { memo, useState } from 'react';
import type { Product } from './api';
import { useCursorSearch } from './useCursorSearch';
import { useInfiniteScroll } from './useInfiniteScroll';
import './SearchPage.css';

const MIN_CHARS = 2;
const priceFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

const ProductRow = memo(function ProductRow({ product }: { product: Product }) {
  return (
    <li className="row">
      <span className="name">{product.name}</span>
      <span className="price">{priceFormatter.format(product.price)}</span>
    </li>
  );
});

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const { term, items, status, error, loadingMore, refreshing, hasMore, loadMore, refresh } = useCursorSearch(query, {
    minChars: MIN_CHARS,
  });

  // Auto-load only when the last load succeeded; after a load-more error the user retries explicitly
  // (otherwise a failing request would loop as fast as the observer fires).
  const sentinelRef = useInfiniteScroll(loadMore, status === 'success' && hasMore && !error, items.length);

  const statusMessage =
    status === 'loading'
      ? 'Searching…'
      : status === 'error'
        ? 'Search failed'
        : status === 'success'
          ? `${items.length} results${hasMore ? ', scroll for more' : ''}`
          : '';

  return (
    <main className="search">
      <form role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="product-search" className="visually-hidden">
          Search products
        </label>
        <input
          id="product-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search products"
          autoComplete="off"
          spellCheck={false}
        />
        <button type="button" onClick={refresh} disabled={term.length < MIN_CHARS || status === 'loading'}>
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </form>

      {/* Announces result changes to screen readers without moving focus */}
      <p className="visually-hidden" role="status" aria-live="polite">
        {statusMessage}
      </p>

      {status === 'error' && items.length > 0 && (
        <div className="banner">
          Refresh failed.{' '}
          <button type="button" className="link" onClick={refresh}>
            Retry
          </button>
        </div>
      )}

      {items.length > 0 ? (
        <ul className="results" aria-busy={refreshing}>
          {items.map((p) => (
            <ProductRow key={p.id} product={p} />
          ))}
        </ul>
      ) : (
        <EmptyState status={status} term={term} onRetry={refresh} />
      )}

      <div ref={sentinelRef} aria-hidden="true" />

      {loadingMore && <p className="footer">Loading more…</p>}
      {status === 'success' && error && (
        <p className="footer">
          Couldn't load more.{' '}
          <button type="button" className="link" onClick={loadMore}>
            Retry
          </button>
        </p>
      )}
      {status === 'success' && !hasMore && items.length > 0 && <p className="footer">End of results</p>}
    </main>
  );
}

function EmptyState({ status, term, onRetry }: { status: string; term: string; onRetry: () => void }) {
  if (status === 'idle') return <p className="muted">Type at least {MIN_CHARS} characters to search</p>;
  if (status === 'loading') return <p className="muted">Searching…</p>;
  if (status === 'error') {
    return (
      <p className="muted">
        Something went wrong.{' '}
        <button type="button" className="link" onClick={onRetry}>
          Retry
        </button>
      </p>
    );
  }
  return <p className="muted">No results for “{term}”</p>;
}
