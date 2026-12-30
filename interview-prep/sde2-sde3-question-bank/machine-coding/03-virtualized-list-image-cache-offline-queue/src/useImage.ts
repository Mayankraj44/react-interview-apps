import { useCallback, useSyncExternalStore } from 'react';
import type { ImageCache } from './imageCache';

/** Subscribes the calling row to one image URL. Unmounting the row cancels a queued load. */
export function useImage(cache: ImageCache, url: string) {
  const subscribe = useCallback((onChange: () => void) => cache.subscribe(url, onChange), [cache, url]);
  const status = useSyncExternalStore(subscribe, () => cache.getStatus(url));
  const retry = useCallback(() => cache.retry(url), [cache, url]);
  return { status, retry };
}
