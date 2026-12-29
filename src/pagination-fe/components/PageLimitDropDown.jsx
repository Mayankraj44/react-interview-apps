import { PAGE_LIMIT_OPTIONS } from "../../utils/const";

export default function PageLimitDropDown({ currentPageLimit, changeCurrentPageLimit }) {
  return (
    <div className="pf-limit" role="group" aria-label="Items per page">
      <span className="pf-label">Per page</span>
      {PAGE_LIMIT_OPTIONS.map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => changeCurrentPageLimit(value)}
          className={`pf-chip ${currentPageLimit === value ? "pf-chip-on" : ""}`}
        >
          {value}
        </button>
      ))}
    </div>
  );
}
