import { useEffect, useState } from "react";
import { PAGINTION_API_BASE_URL, PAGE_LIMIT_OPTIONS } from "../utils/const";
import useDebounce from "../custom-hooks/debounce/useDebounce";
import ProductTile from "./components/ProductTile";
import Pager from "./components/Pager";
import "./index.css";

const SELECT = "id,title,description,price,thumbnail,category,rating";
const SORTS = {
  "": { label: "Default" },
  "price:asc": { label: "Price ↑" },
  "price:desc": { label: "Price ↓" },
  "title:asc": { label: "A–Z" },
};

// Every page, search and sort change asks the server for just that slice.
function PaginationBackend() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [request, setRequest] = useState({ path: "", ms: null });
  const [retry, setRetry] = useState(0);
  const debouncedQuery = useDebounce(query.trim(), 400);

  useEffect(() => {
    const controller = new AbortController(); // a newer request cancels this one, so slow replies can't overwrite fresh data
    const params = new URLSearchParams({ limit, skip: (page - 1) * limit, select: SELECT });
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (sort) {
      const [sortBy, order] = sort.split(":");
      params.set("sortBy", sortBy);
      params.set("order", order);
    }
    const path = `${debouncedQuery ? "/products/search" : "/products"}?${params}`;
    const started = performance.now();
    setLoading(true);
    setError(false);

    fetch(PAGINTION_API_BASE_URL.replace("/products", "") + path, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(res.status);
        return res.json();
      })
      .then((json) => {
        setData(json);
        setRequest({ path: `GET ${path.replace(`&select=${encodeURIComponent(SELECT)}`, "").replace(`select=${encodeURIComponent(SELECT)}&`, "")}`, ms: Math.round(performance.now() - started) });
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setError(true);
        setLoading(false);
      });

    return () => controller.abort();
  }, [page, limit, debouncedQuery, sort, retry]);

  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / limit);
  const products = data?.products ?? [];
  const from = total ? (page - 1) * limit + 1 : 0;

  const handlePageChange = (p) => {
    if (p > 0 && p <= totalPages) {
      setPage(p);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="pb-wrap">
      <div className="pb-head">
        <h2 className="pb-title">Products <span className="pb-tag">server-side</span></h2>
        <span className="pb-count">{total ? `${from}–${from + products.length - 1} of ${total}` : loading ? "…" : "0 results"}</span>
      </div>

      <div className="pb-toolbar">
        <input
          className="pb-search"
          placeholder="Search (sent to the server)…"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          aria-label="Search products"
        />
        <div className="pb-group" role="group" aria-label="Sort">
          {Object.entries(SORTS).map(([value, { label }]) => (
            <button key={label} type="button" className={`pb-btn ${sort === value ? "pb-on" : ""}`} onClick={() => { setSort(value); setPage(1); }}>
              {label}
            </button>
          ))}
        </div>
        <div className="pb-group" role="group" aria-label="Items per page">
          <span className="pb-label">Per page</span>
          {PAGE_LIMIT_OPTIONS.map((value) => (
            <button key={value} type="button" className={`pb-btn ${limit === value ? "pb-on" : ""}`} onClick={() => { setLimit(value); setPage(1); }}>
              {value}
            </button>
          ))}
        </div>
      </div>

      <p className="pb-request" aria-live="polite">
        <span className={`pb-dot ${loading ? "pb-dot-busy" : ""}`} />
        {loading ? "Fetching…" : request.path}
        {!loading && request.ms != null && <span className="pb-ms"> · {request.ms}ms</span>}
      </p>

      {error ? (
        <div className="pb-state">
          <p>Couldn&apos;t load products.</p>
          <button type="button" className="pb-btn" onClick={() => setRetry((r) => r + 1)}>Retry</button>
        </div>
      ) : !data ? (
        <div className="pb-grid">
          {Array.from({ length: limit }, (_, i) => <div key={i} className="pb-card pb-skeleton" />)}
        </div>
      ) : products.length === 0 ? (
        <div className="pb-state"><p>No products match &ldquo;{debouncedQuery}&rdquo;.</p></div>
      ) : (
        <div className={`pb-grid ${loading ? "pb-grid-loading" : ""}`}>
          {products.map((product) => <ProductTile key={product.id} {...product} />)}
        </div>
      )}

      <Pager onChange={handlePageChange} currentPage={page} totalPages={totalPages} />
    </div>
  );
}

export default PaginationBackend;
