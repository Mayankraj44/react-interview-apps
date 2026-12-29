// 1 … 4 5 [6] 7 8 … 20: always show first, last and a window around the current page
const getPages = (current, total) => {
  const pages = [];
  for (let p = 1; p <= total; p++) {
    if (p === 1 || p === total || Math.abs(p - current) <= 1) pages.push(p);
    else if (pages[pages.length - 1] !== "…") pages.push("…");
  }
  return pages;
};

export default function Pager({ onChange, currentPage, totalPages }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="pb-pager" aria-label="Pagination">
      <button type="button" className="pb-btn" disabled={currentPage === 1} onClick={() => onChange(currentPage - 1)}>← Prev</button>
      {getPages(currentPage, totalPages).map((p, i) =>
        p === "…" ? (
          <span key={`gap${i}`} className="pb-gap">…</span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === currentPage ? "page" : undefined}
            className={`pb-btn pb-num ${p === currentPage ? "pb-on" : ""}`}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className="pb-btn" disabled={currentPage === totalPages} onClick={() => onChange(currentPage + 1)}>Next →</button>
    </nav>
  );
}
