import { Link, Outlet, useLocation } from "react-router-dom";
import "./App.css";
import { APP_NAMES } from "./utils/const";
import { ArrowLeftIcon, ReactLogoIcon } from "./components/AppIcons";

function App() {
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const isSolider = pathname === "/solider";
  const currentApp = APP_NAMES.find((app) => app.url === pathname);

  if (isHome) {
    return (
      <div className="min-h-screen w-full bg-[#090d16] text-slate-100">
        <Outlet />
      </div>
    );
  }

  if (isSolider) {
    return (
      <div className="min-h-screen w-full bg-[#090d16] text-slate-100">
        <Link
          to="/"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-900/80 px-4 py-2 text-sm font-medium text-slate-200 backdrop-blur-md shadow-lg transition hover:border-indigo-400/50 hover:text-white"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          Back to Home
        </Link>
        <Outlet />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#090d16] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090d16]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-sm font-medium text-slate-200 transition hover:border-indigo-400/50 hover:bg-indigo-500/10 hover:text-white"
            >
              <ArrowLeftIcon className="w-4 h-4" />
              <span>All Apps</span>
            </Link>

            {currentApp && (
              <>
                <span className="text-slate-600 select-none">/</span>
                <span className="truncate text-sm font-semibold text-white">
                  {currentApp.name}
                </span>
              </>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-3">
            {currentApp?.category && (
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-300">
                {currentApp.category}
              </span>
            )}
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-cyan-300"
              aria-label="Fun Apps Home"
            >
              <ReactLogoIcon className="w-4 h-4 text-cyan-400" />
              <span>Fun Apps</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <Outlet />
      </main>
    </div>
  );
}

export default App;
