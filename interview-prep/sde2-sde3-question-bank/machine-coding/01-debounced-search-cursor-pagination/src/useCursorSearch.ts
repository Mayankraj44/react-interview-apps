import { useCallback, useEffect, useRef, useState } from 'react';
import { searchProducts, type Product } from './api';
import { useDebouncedValue } from './useDebouncedValue';

export type SearchStatus = 'idle' | 'loading' | 'success' | 'error';

type State = {
  status: SearchStatus;      // status of the first page for the current term
  items: Product[];
  nextCursor: string | null;
  error: Error | null;       // first-page error (status === 'error') or load-more error (status === 'success')
  loadingMore: boolean;
  refreshing: boolean;
};

type Options = { debounceMs?: number; minChars?: number; pageSize?: number };

/** One search "session" per debounced term. Aborting it cancels the first page and any load-more. */
type Session = { term: string; controller: AbortController };

const INITIAL: State = {
  status: 'idle',
  items: [],
  nextCursor: null,
  error: null,
  loadingMore: false,
  refreshing: false,
};

const isAbortError = (err: unknown) => err instanceof Error && err.name === 'AbortError';

function appendUnique(prev: Product[], next: Product[]): Product[] {
  // Cursor pages can overlap if the result set shifts between requests; React list keys must stay unique.
  const seen = new Set(prev.map((p) => p.id));
  return prev.concat(next.filter((p) => !seen.has(p.id)));
}

export function useCursorSearch(query: string, options: Options = {}) {
  const { debounceMs = 300, minChars = 2, pageSize = 20 } = options;
  const term = useDebouncedValue(query.trim(), debounceMs);

  const [state, setState] = useState<State>(INITIAL);
  const [refreshKey, setRefreshKey] = useState(0);
  const sessionRef = useRef<Session | null>(null);
  const loadingMoreRef = useRef(false); // synchronous guard: IntersectionObserver / scroll events can fire again before React re-renders
  const refreshingRef = useRef(false);

  // First page: runs whenever the debounced term changes, or on refresh.
  useEffect(() => {
    const keepItems = refreshingRef.current; // refresh keeps the current list visible
    refreshingRef.current = false;
    loadingMoreRef.current = false;

    if (term.length < minChars) {
      sessionRef.current = null;
      setState(INITIAL);
      return;
    }

    const session: Session = { term, controller: new AbortController() };
    sessionRef.current = session;
    setState((s) =>
      keepItems ? { ...s, status: 'loading', refreshing: true, error: null, loadingMore: false } : { ...INITIAL, status: 'loading' },
    );

    searchProducts({ q: term, cursor: null, limit: pageSize, signal: session.controller.signal })
      .then((page) => {
        if (sessionRef.current !== session) return; // stale response guard (in addition to abort)
        setState({ ...INITIAL, status: 'success', items: page.items, nextCursor: page.nextCursor });
      })
      .catch((err: unknown) => {
        if (isAbortError(err) || sessionRef.current !== session) return;
        setState((s) => ({
          ...INITIAL,
          status: 'error',
          error: err as Error,
          items: keepItems ? s.items : [], // a failed refresh shouldn't wipe the list
        }));
      });

    return () => session.controller.abort(); // new term, refresh, or unmount
  }, [term, minChars, pageSize, refreshKey]);

  const { status, nextCursor } = state;

  const loadMore = useCallback(() => {
    const session = sessionRef.current;
    if (!session || status !== 'success' || !nextCursor || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setState((s) => ({ ...s, loadingMore: true, error: null }));

    searchProducts({ q: session.term, cursor: nextCursor, limit: pageSize, signal: session.controller.signal })
      .then((page) => {
        if (sessionRef.current !== session) return;
        setState((s) => ({
          ...s,
          items: appendUnique(s.items, page.items),
          nextCursor: page.nextCursor,
          loadingMore: false,
        }));
      })
      .catch((err: unknown) => {
        if (isAbortError(err) || sessionRef.current !== session) return;
        setState((s) => ({ ...s, loadingMore: false, error: err as Error })); // keep items; footer offers retry
      })
      .finally(() => {
        if (sessionRef.current === session) loadingMoreRef.current = false;
      });
  }, [status, nextCursor, pageSize]);

  const refresh = useCallback(() => {
    refreshingRef.current = true;
    setRefreshKey((k) => k + 1);
  }, []);

  return {
    term,
    items: state.items,
    status: state.status,
    error: state.error,
    loadingMore: state.loadingMore,
    refreshing: state.refreshing,
    hasMore: state.nextCursor !== null,
    loadMore,
    refresh,
  };
}
