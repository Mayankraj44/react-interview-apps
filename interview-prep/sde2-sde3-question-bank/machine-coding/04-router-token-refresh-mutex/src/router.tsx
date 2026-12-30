// A minimal client-side router on the History API: path params, links, redirects, protected routes, 404.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react';

export type Params = Record<string, string>;
type Location = { pathname: string; search: string };
type NavigateOptions = { replace?: boolean };
type RouterContextValue = { location: Location; navigate: (to: string, opts?: NavigateOptions) => void };

const RouterContext = createContext<RouterContextValue | null>(null);
const ParamsContext = createContext<Params>({});

/**
 * Matches `/orders/:id` style patterns. A trailing `/*` matches any rest.
 * Returns decoded params, or null when it doesn't match. Trailing slashes are ignored.
 */
export function matchPath(pattern: string, pathname: string): Params | null {
  const split = (p: string) => p.split('/').filter(Boolean);
  const pat = split(pattern);
  const path = split(pathname);
  const params: Params = {};
  for (let i = 0; i < pat.length; i++) {
    const seg = pat[i];
    if (seg === '*') {
      params['*'] = path.slice(i).map(safeDecode).join('/');
      return params;
    }
    if (i >= path.length) return null;
    if (seg.startsWith(':')) params[seg.slice(1)] = safeDecode(path[i]);
    else if (seg !== path[i]) return null;
  }
  return path.length === pat.length ? params : null;
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s; // malformed escape: treat literally rather than crash the app
  }
}

/** Only same-origin relative paths are allowed as post-login redirects (prevents open redirects). */
export function safeNextPath(next: string | null, fallback = '/'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}

const readLocation = (): Location => ({ pathname: window.location.pathname, search: window.location.search });

export function RouterProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<Location>(readLocation);

  useEffect(() => {
    const onPop = () => setLocation(readLocation()); // back/forward buttons
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string, opts: NavigateOptions = {}) => {
    const url = new URL(to, window.location.origin);
    if (url.origin !== window.location.origin) {
      window.location.assign(url); // external: leave the SPA
      return;
    }
    const target = url.pathname + url.search + url.hash;
    if (opts.replace) window.history.replaceState(null, '', target);
    else window.history.pushState(null, '', target);
    setLocation({ pathname: url.pathname, search: url.search });
    window.scrollTo(0, 0);
  }, []);

  const value = useMemo(() => ({ location, navigate }), [location, navigate]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside <RouterProvider>');
  return ctx;
}

export const useParams = (): Params => useContext(ParamsContext);
export const useSearchParams = (): URLSearchParams => new URLSearchParams(useRouter().location.search);

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string; replace?: boolean };

/** A real <a href> (works with middle-click, new tab, crawlers) that navigates client-side on plain clicks. */
export function Link({ to, replace, onClick, children, ...rest }: LinkProps) {
  const { navigate, location } = useRouter();
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || rest.target === '_blank') return;
    e.preventDefault();
    navigate(to, { replace });
  };
  const current = location.pathname === to ? 'page' : undefined;
  return (
    <a href={to} onClick={handleClick} aria-current={current} {...rest}>
      {children}
    </a>
  );
}

export function Navigate({ to, replace = true }: { to: string; replace?: boolean }) {
  const { navigate } = useRouter();
  useEffect(() => {
    navigate(to, { replace });
  }, [navigate, to, replace]);
  return null;
}

export type RouteDef = { path: string; element: ReactNode };

/** First matching route wins, so order specific routes before catch-alls. */
export function Routes({ routes, notFound }: { routes: RouteDef[]; notFound: ReactNode }) {
  const { location } = useRouter();
  for (const route of routes) {
    const params = matchPath(route.path, location.pathname);
    if (params) {
      // key: navigating /orders/1 → /orders/2 remounts the page, resetting its local state and effects
      return <ParamsContext.Provider key={location.pathname} value={params}>{route.element}</ParamsContext.Provider>;
    }
  }
  return <>{notFound}</>;
}

/** Redirects anonymous users to /login?next=<where they were going>. */
export function RequireAuth({ isAuthenticated, children }: { isAuthenticated: boolean; children: ReactNode }) {
  const { location } = useRouter();
  if (!isAuthenticated) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <>{children}</>;
}
