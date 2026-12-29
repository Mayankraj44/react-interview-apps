import { useMemo, useState } from "react";
import useFetch from "../custom-hooks/useFetch";
import { PAGINATION_FE_BASE_URL } from "../utils/const";
import ProductTile from "./components/ProductTile";
import PageLimitDropDown from "./components/PageLimitDropDown";
import Pagination from "./components/Pagination";
import "./index.css";

function PaginationFrontend() {
  const [currentPage, setCurrentPage] = useState(1);
  const [currentPageLimit, setCurrentPageLimit] = useState(10);
  const [query, setQuery] = useState("");
  const { data, loading, error, refetch } = useFetch(PAGINATION_FE_BASE_URL);

  // all products come from one call; search and paging happen entirely in the browser
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const products = data?.products || [];
    return q ? products.filter((p) => p.title.toLowerCase().includes(q)) : products;
  }, [data, query]);

  const NO_OF_PAGES = Math.ceil(filtered.length / currentPageLimit) || 0;
  const page = Math.min(currentPage, Math.max(NO_OF_PAGES, 1));
  const start = (page - 1) * currentPageLimit;
  const visible = filtered.slice(start, start + currentPageLimit);

  const handlePageChange = (pN) => {
    if (pN > 0 && pN <= NO_OF_PAGES) {
      setCurrentPage(pN);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
  const changeLimit = (limit) => {
    setCurrentPageLimit(limit);
    setCurrentPage(1);
  };
  const changeQuery = (value) => {
    setQuery(value);
    setCurrentPage(1);
  };

  return (
    <div className="pf-page-wrap">
      <div className="pf-head">
        <h2 className="pf-title">Products</h2>
        <span className="pf-count">
          {filtered.length ? `${start + 1}–${start + visible.length} of ${filtered.length}` : "0 results"}
        </span>
      </div>

      <div className="pf-toolbar">
        <input
          className="pf-search"
          placeholder="Search products…"
          value={query}
          onChange={(e) => changeQuery(e.target.value)}
          aria-label="Search products"
        />
        <PageLimitDropDown currentPageLimit={currentPageLimit} changeCurrentPageLimit={changeLimit} />
      </div>

      {error ? (
        <div className="pf-state">
          <p>Couldn&apos;t load products.</p>
          <button type="button" className="pf-nav" onClick={() => refetch()}>Retry</button>
        </div>
      ) : loading && !data ? (
        <div className="pf-grid">
          {Array.from({ length: currentPageLimit }, (_, i) => <div key={i} className="pf-card pf-skeleton" />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="pf-state"><p>No products match &ldquo;{query}&rdquo;.</p></div>
      ) : (
        <div className="pf-grid">
          {visible.map((product) => <ProductTile key={product.id} {...product} />)}
        </div>
      )}

      <Pagination handlePageChange={handlePageChange} currentPage={page} NO_OF_PAGES={NO_OF_PAGES} />
    </div>
  );
}

export default PaginationFrontend;
