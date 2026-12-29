// 1 … 4 5 [6] 7 8 … 20: always show first, last and a window around the current page
const getPages = (current, total) => {
  const pages = [];
  for (let p = 1; p <= total; p++) {
    if (p === 1 || p === total || Math.abs(p - current) <= 1) pages.push(p);
    else if (pages[pages.length - 1] !== "…") pages.push("…");
  }
  return pages;
};

export default function Pagination({ handlePageChange, currentPage, NO_OF_PAGES }) {
  if (NO_OF_PAGES <= 1) return null;
  return (
    <nav className="pf-pager" aria-label="Pagination">
      <button type="button" className="pf-nav" disabled={currentPage === 1} onClick={() => handlePageChange(currentPage - 1)}>
        ← Prev
      </button>
      {getPages(currentPage, NO_OF_PAGES).map((p, i) =>
        p === "…" ? (
          <span key={`gap${i}`} className="pf-gap">…</span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === currentPage ? "page" : undefined}
            className={`pf-page ${p === currentPage ? "pf-page-on" : ""}`}
            onClick={() => handlePageChange(p)}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className="pf-nav" disabled={currentPage === NO_OF_PAGES} onClick={() => handlePageChange(currentPage + 1)}>
        Next →
      </button>
    </nav>
  );
}
