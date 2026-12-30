import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { AuthClient, AuthRequiredError } from './authClient';
import type { Session } from './authClient';
import { clearLog, expireAllAccessTokens, getRequestLog, mockFetch, serverConfig, simulateStolenRefreshTokenReplay, subscribeLog } from './mockServer';
import { Link, Navigate, RequireAuth, RouterProvider, Routes, safeNextPath, useParams, useRouter, useSearchParams } from './router';
import './App.css';

const auth = new AuthClient({ fetch: mockFetch });

const AuthContext = createContext<Session | null>(null);
const useSession = () => useContext(AuthContext);

function AuthProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(auth.subscribe, auth.getSession);
  return <AuthContext.Provider value={session}>{children}</AuthContext.Provider>;
}

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider>
        <Shell />
      </RouterProvider>
    </AuthProvider>
  );
}

function Shell() {
  const session = useSession();
  return (
    <div className="app">
      <nav className="nav" aria-label="Main">
        <Link to="/">Home</Link>
        <Link to="/dashboard">Dashboard</Link>
        <Link to="/orders/o2">Order o2</Link>
        <Link to="/does-not-exist">Broken link</Link>
        <span className="nav__spacer" />
        {session ? (
          <>
            <span>Hi, {session.user.name}</span>
            <button type="button" onClick={() => void auth.logout()}>Log out</button>
          </>
        ) : (
          <Link to="/login">Log in</Link>
        )}
      </nav>
      <main className="main">
        <Routes
          routes={[
            { path: '/', element: <Home /> },
            { path: '/login', element: session ? <AlreadyLoggedIn /> : <Login /> },
            { path: '/dashboard', element: <RequireAuth isAuthenticated={!!session}><Dashboard /></RequireAuth> },
            { path: '/orders/:id', element: <RequireAuth isAuthenticated={!!session}><OrderDetail /></RequireAuth> },
          ]}
          notFound={<NotFound />}
        />
      </main>
      <DevPanel />
    </div>
  );
}

function Home() {
  return (
    <section>
      <h1>Router + token refresh demo</h1>
      <ol>
        <li>Open <Link to="/dashboard">Dashboard</Link> while logged out → redirected to login with <code>?next=</code>.</li>
        <li>Log in with <b>demo / demo</b> → back to the dashboard.</li>
        <li>Click <b>Expire access tokens</b>, then <b>Reload data</b>: 3 requests get 401 → exactly <b>1</b> refresh → 3 retries succeed.</li>
        <li>Click <b>Replay stolen refresh token</b>, expire tokens, reload data → reuse detected → you're logged out.</li>
      </ol>
    </section>
  );
}

function AlreadyLoggedIn() {
  const next = safeNextPath(useSearchParams().get('next'), '/dashboard');
  return <Navigate to={next} />;
}

function Login() {
  const { navigate } = useRouter();
  const next = safeNextPath(useSearchParams().get('next'), '/dashboard');
  const [username, setUsername] = useState('demo');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await auth.login(username, password);
      navigate(next, { replace: true }); // replace: Back shouldn't return to the login form
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h1>Log in</h1>
      {next !== '/dashboard' && <p>Log in to continue to <code>{next}</code>.</p>}
      <form onSubmit={onSubmit} className="form">
        <label>Username <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" /></label>
        <label>Password <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="demo" /></label>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
    </section>
  );
}

type Order = { id: string; total: number; status: string };
type DashboardData = { me: { name: string }; orders: Order[]; notifications: { id: string; text: string }[] };

function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    // Three independent requests in parallel: the interesting case for the refresh mutex.
    Promise.all([
      auth.getJson<DashboardData['me']>('/api/me', controller.signal),
      auth.getJson<Order[]>('/api/orders', controller.signal),
      auth.getJson<DashboardData['notifications']>('/api/notifications', controller.signal),
    ]).then(
      ([me, orders, notifications]) => setData({ me, orders, notifications }),
      (err: unknown) => {
        if (controller.signal.aborted) return;
        // AuthRequiredError clears the session → RequireAuth redirects to /login automatically.
        if (!(err instanceof AuthRequiredError)) setError(err instanceof Error ? err.message : String(err));
      },
    );
    return () => controller.abort();
  }, [reloadKey]);

  return (
    <section>
      <h1>Dashboard</h1>
      <button type="button" onClick={() => setReloadKey((k) => k + 1)}>Reload data</button>
      {error && <p role="alert" className="error">{error}</p>}
      {!data ? (
        <p>Loading…</p>
      ) : (
        <>
          <p>Welcome back, {data.me.name}.</p>
          <h2>Orders</h2>
          <ul>
            {data.orders.map((o) => (
              <li key={o.id}><Link to={`/orders/${o.id}`}>{o.id}</Link> · ₹{o.total} · {o.status}</li>
            ))}
          </ul>
          <h2>Notifications</h2>
          <ul>{data.notifications.map((n) => <li key={n.id}>{n.text}</li>)}</ul>
        </>
      )}
    </section>
  );
}

function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState<(Order & { items: { sku: string; qty: number }[] }) | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    auth.getJson<Order & { items: { sku: string; qty: number }[] }>(`/api/orders/${encodeURIComponent(id)}`, controller.signal).then(setOrder, () => undefined);
    return () => controller.abort();
  }, [id]);
  return (
    <section>
      <h1>Order {id}</h1>
      {order ? <p>₹{order.total} · {order.status} · {order.items.length} item(s)</p> : <p>Loading…</p>}
      <Link to="/dashboard">← Back to dashboard</Link>
    </section>
  );
}

function NotFound() {
  const { location } = useRouter();
  return (
    <section>
      <h1>404</h1>
      <p>No page at <code>{location.pathname}</code>. <Link to="/">Go home</Link></p>
    </section>
  );
}

function DevPanel() {
  const log = useSyncExternalStore(subscribeLog, getRequestLog);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <aside className="dev" aria-label="Developer tools">
      <div className="dev__controls">
        <button type="button" onClick={() => { expireAllAccessTokens(); setMsg('All access tokens expired.'); }}>Expire access tokens</button>
        <button type="button" onClick={async () => setMsg((await simulateStolenRefreshTokenReplay()) ? 'Attacker replayed an old refresh token: family revoked.' : 'No rotated token yet: trigger a refresh first.')}>Replay stolen refresh token</button>
        <button type="button" onClick={clearLog}>Clear log</button>
        <span>Access TTL: {serverConfig.accessTtlMs / 1000}s</span>
      </div>
      {msg && <p className="dev__msg">{msg}</p>}
      <table className="dev__log">
        <thead><tr><th>Time</th><th>Request</th><th>Status</th><th>Note</th></tr></thead>
        <tbody>
          {[...log].reverse().slice(0, 25).map((e) => (
            <tr key={e.id} className={e.status >= 400 ? 'bad' : ''}>
              <td>{new Date(e.at).toLocaleTimeString()}</td>
              <td>{e.method} {e.path}</td>
              <td>{e.status}</td>
              <td>{e.note ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </aside>
  );
}
