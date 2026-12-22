import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { APP_CATEGORIES, APP_NAMES } from "./utils/const";
import {
  AppIcon,
  ArrowRightIcon,
  ClearIcon,
  ReactLogoIcon,
} from "./components/AppIcons";

const CATEGORY_STYLES = {
  "UI Components": {
    iconWrap:
      "bg-indigo-500/15 text-indigo-300 ring-1 ring-inset ring-indigo-400/20 group-hover:bg-indigo-500/25 group-hover:text-indigo-200 group-hover:ring-indigo-400/40",
    pill: "bg-indigo-500/10 text-indigo-300 border-indigo-400/20",
    hoverBorder: "hover:border-indigo-400/40",
    glow: "from-indigo-500/10 via-transparent to-transparent",
    arrow: "group-hover:text-indigo-300",
  },
  "Games & Boards": {
    iconWrap:
      "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/20 group-hover:bg-emerald-500/25 group-hover:text-emerald-200 group-hover:ring-emerald-400/40",
    pill: "bg-emerald-500/10 text-emerald-300 border-emerald-400/20",
    hoverBorder: "hover:border-emerald-400/40",
    glow: "from-emerald-500/10 via-transparent to-transparent",
    arrow: "group-hover:text-emerald-300",
  },
  "Data & APIs": {
    iconWrap:
      "bg-cyan-500/15 text-cyan-300 ring-1 ring-inset ring-cyan-400/20 group-hover:bg-cyan-500/25 group-hover:text-cyan-200 group-hover:ring-cyan-400/40",
    pill: "bg-cyan-500/10 text-cyan-300 border-cyan-400/20",
    hoverBorder: "hover:border-cyan-400/40",
    glow: "from-cyan-500/10 via-transparent to-transparent",
    arrow: "group-hover:text-cyan-300",
  },
  "Hooks & Logic": {
    iconWrap:
      "bg-violet-500/15 text-violet-300 ring-1 ring-inset ring-violet-400/20 group-hover:bg-violet-500/25 group-hover:text-violet-200 group-hover:ring-violet-400/40",
    pill: "bg-violet-500/10 text-violet-300 border-violet-400/20",
    hoverBorder: "hover:border-violet-400/40",
    glow: "from-violet-500/10 via-transparent to-transparent",
    arrow: "group-hover:text-violet-300",
  },
};

const DEFAULT_STYLE = CATEGORY_STYLES["UI Components"];

export default function Info() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (
        event.key === "/" &&
        document.activeElement !== searchInputRef.current &&
        !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        event.key === "Escape" &&
        document.activeElement === searchInputRef.current
      ) {
        setQuery("");
        searchInputRef.current?.blur();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const categoryCounts = useMemo(() => {
    const counts = { All: APP_NAMES.length };
    for (const app of APP_NAMES) {
      counts[app.category] = (counts[app.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredApps = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return APP_NAMES.filter((app) => {
      const matchesCategory =
        activeCategory === "All" || app.category === activeCategory;
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;
      return (
        app.name.toLowerCase().includes(normalizedQuery) ||
        app.description.toLowerCase().includes(normalizedQuery) ||
        app.category.toLowerCase().includes(normalizedQuery) ||
        app.url.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [query, activeCategory]);

  const resetFilters = () => {
    setQuery("");
    setActiveCategory("All");
    searchInputRef.current?.focus();
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden">
      {/* Subtle decorative backdrop */}
      <div
        className="pointer-events-none fixed inset-0 ambient-hero-glow"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-dot-grid opacity-50 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_80%)]"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        {/* Hero */}
        <header className="mb-10 text-center sm:mb-12">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-300 backdrop-blur-md">
            <ReactLogoIcon className="h-3.5 w-3.5 text-cyan-400" />
            <span>React Interview Playground</span>
            <span className="h-1 w-1 rounded-full bg-slate-500" />
            <span className="text-emerald-300">{APP_NAMES.length} live apps</span>
          </div>

          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Interactive{" "}
            <span className="bg-gradient-to-r from-indigo-400 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
              React Machine Coding
            </span>{" "}
            Apps
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            A curated collection of classic frontend interview challenges, games,
            data-fetching patterns, and custom hooks built with React, Vite, and
            Tailwind CSS.
          </p>

          {/* Compact stats bar */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 text-xs text-slate-300">
            <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5">
              <strong className="font-semibold text-white">
                {APP_NAMES.length}
              </strong>{" "}
              Projects
            </span>
            <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5">
              <strong className="font-semibold text-white">
                {APP_CATEGORIES.length - 1}
              </strong>{" "}
              Categories
            </span>
            <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5">
              <strong className="font-semibold text-white">React 18</strong> ·
              Vite · Tailwind
            </span>
          </div>
        </header>

        {/* Search & Category Controls */}
        <section
          aria-label="Filter apps"
          className="mb-8 rounded-2xl border border-white/[0.08] bg-slate-900/50 p-3 backdrop-blur-xl sm:p-4"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Search input */}
            <div className="relative w-full lg:max-w-sm">
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400">
                <AppIcon name="search" className="h-4 w-4" />
              </span>
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search apps, topics, or routes..."
                aria-label="Search apps"
                className="w-full rounded-xl border border-white/10 bg-[#0b1020]/90 py-2.5 pl-10 pr-16 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute inset-y-1.5 right-2 inline-flex items-center justify-center rounded-lg border-0 bg-transparent px-2 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <ClearIcon className="h-4 w-4" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute inset-y-2 right-2.5 hidden items-center rounded-md border border-white/10 bg-white/[0.05] px-1.5 font-mono text-[11px] font-medium text-slate-400 sm:inline-flex">
                  /
                </kbd>
              )}
            </div>

            {/* Category filter pills */}
            <div
              role="tablist"
              aria-label="App categories"
              className="flex flex-wrap items-center gap-1.5"
            >
              {APP_CATEGORIES.map((category) => {
                const isActive = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(category)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition sm:text-sm ${isActive
                        ? "border-indigo-400/50 bg-indigo-500/20 text-white shadow-sm shadow-indigo-500/10"
                        : "border-white/[0.07] bg-white/[0.02] text-slate-400 hover:border-white/15 hover:bg-white/[0.06] hover:text-slate-200"
                      }`}
                  >
                    <span>{category}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${isActive
                          ? "bg-indigo-400/25 text-indigo-100"
                          : "bg-white/[0.06] text-slate-400"
                        }`}
                    >
                      {categoryCounts[category] || 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {(query || activeCategory !== "All") && (
            <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-xs text-slate-400">
              <span>
                Showing{" "}
                <strong className="font-semibold text-slate-200">
                  {filteredApps.length}
                </strong>{" "}
                of {APP_NAMES.length} apps
                {activeCategory !== "All" ? ` in ${activeCategory}` : ""}
                {query ? ` matching “${query.trim()}”` : ""}
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="border-0 bg-transparent px-2 py-0.5 text-xs font-medium text-indigo-300 hover:text-indigo-200"
              >
                Reset filters
              </button>
            </div>
          )}
        </section>

        {/* Card grid */}
        <main className="flex-1">
          {filteredApps.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredApps.map((app) => {
                const style = CATEGORY_STYLES[app.category] || DEFAULT_STYLE;
                return (
                  <Link
                    key={app.url}
                    to={app.url}
                    className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-slate-900/55 p-5 backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:bg-slate-900/85 hover:shadow-xl hover:shadow-black/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 ${style.hoverBorder}`}
                  >
                    {/* Subtle hover wash */}
                    <div
                      className={`pointer-events-none absolute inset-0 bg-gradient-to-br opacity-0 transition-opacity duration-300 group-hover:opacity-100 ${style.glow}`}
                      aria-hidden="true"
                    />

                    <div className="relative flex items-start justify-between gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-all duration-200 ${style.iconWrap}`}
                      >
                        <AppIcon name={app.icon} className="h-5 w-5" />
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${style.pill}`}
                      >
                        {app.category}
                      </span>
                    </div>

                    <div className="relative mt-4 flex-1">
                      <h2 className="text-base font-semibold tracking-tight text-slate-100 transition-colors group-hover:text-white">
                        {app.name}
                      </h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-400 line-clamp-2">
                        {app.description}
                      </p>
                    </div>

                    <div className="relative mt-5 flex items-center justify-between border-t border-white/[0.06] pt-3.5 text-xs">
                      <span className="font-mono text-slate-500 transition-colors group-hover:text-slate-300">
                        {app.url}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium text-slate-400 transition-all duration-200 ${style.arrow}`}
                      >
                        <span>Open</span>
                        <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-slate-900/35 px-6 py-16 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-400">
                <AppIcon name="search" className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-semibold text-white">
                No matching apps found
              </h2>
              <p className="mt-1.5 max-w-sm text-sm text-slate-400">
                We couldn&apos;t find anything matching &ldquo;{query.trim()}
                &rdquo;. Try a different keyword or browse all categories.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-4 py-2 text-sm font-medium text-indigo-100 transition hover:bg-indigo-500/30"
              >
                Reset filters
              </button>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="mt-14 border-t border-white/[0.06] pt-6 text-center text-xs text-slate-500 sm:flex sm:items-center sm:justify-between sm:text-left">
          <p>Fun Apps — React Machine Coding &amp; Interview Practice</p>
          <p className="mt-1.5 sm:mt-0">
            Press{" "}
            <kbd className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              /
            </kbd>{" "}
            to search ·{" "}
            <kbd className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              Esc
            </kbd>{" "}
            to clear
          </p>
        </footer>
      </div>
    </div>
  );
}
