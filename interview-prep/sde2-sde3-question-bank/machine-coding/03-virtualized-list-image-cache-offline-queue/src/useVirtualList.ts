import { useLayoutEffect, useRef, useState } from 'react';

/** Pure: which rows to render. `end` is exclusive. */
export function computeRange(scrollTop: number, viewportHeight: number, rowHeight: number, count: number, overscan: number): { start: number; end: number } {
  if (count === 0) return { start: 0, end: 0 };
  const first = Math.min(count - 1, Math.max(0, Math.floor(scrollTop / rowHeight)));
  const visible = Math.ceil(Math.max(0, viewportHeight) / rowHeight) + 1; // +1: a partially visible row at the bottom
  return {
    start: Math.max(0, first - overscan),
    end: Math.min(count, first + visible + overscan),
  };
}

/**
 * Fixed-row-height windowing: only rows near the viewport are in the DOM.
 * The container must have a bounded height and `overflow: auto`.
 */
export function useVirtualList<T extends HTMLElement>(opts: { count: number; rowHeight: number; overscan?: number }) {
  const { count, rowHeight, overscan = 6 } = opts;
  const containerRef = useRef<T>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setViewportHeight(el.clientHeight); // measure before first paint: no blank frame

    const resizeObserver = new ResizeObserver(([entry]) => setViewportHeight(entry.contentRect.height));
    resizeObserver.observe(el);

    // At most one state update per animation frame, however many scroll events fire.
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setScrollTop(el.scrollTop);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      resizeObserver.disconnect();
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const { start, end } = computeRange(scrollTop, viewportHeight, rowHeight, count, overscan);
  return { containerRef, start, end, totalHeight: count * rowHeight, topOf: (index: number) => index * rowHeight };
}
