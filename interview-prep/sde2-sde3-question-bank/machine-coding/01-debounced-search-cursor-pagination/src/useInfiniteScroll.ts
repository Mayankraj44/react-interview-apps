import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Calls `onReachEnd` when the returned sentinel element scrolls into view (plus `rootMargin`).
 *
 * `resetKey` (e.g. items.length) re-creates the observer after each page. A newly observed element
 * reports its current intersection immediately, so a short page that doesn't fill the viewport still
 * triggers the next load. A long-lived observer would never fire again, because nothing "changes".
 */
export function useInfiniteScroll(onReachEnd: () => void, enabled: boolean, resetKey: unknown, rootMargin = '200px') {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const callbackRef = useRef(onReachEnd);

  useLayoutEffect(() => {
    callbackRef.current = onReachEnd; // always call the latest closure without re-subscribing
  });

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !enabled) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) callbackRef.current();
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, resetKey, rootMargin]);

  return sentinelRef;
}
