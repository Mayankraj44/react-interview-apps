export default function AccordionBox({ id, data, isOpen, clickHandler }) {
  return (
    <div className={`acc-item ${isOpen ? "acc-item-open" : ""}`}>
      <button
        type="button"
        id={`acc-head-${id}`}
        aria-expanded={isOpen}
        aria-controls={`acc-panel-${id}`}
        onClick={clickHandler}
        className="acc-head"
      >
        <span className="acc-num">{String(id + 1).padStart(2, "0")}</span>
        <span className="acc-head-title">{data.title}</span>
        <span className="acc-icon" aria-hidden="true">+</span>
      </button>
      <div id={`acc-panel-${id}`} role="region" aria-labelledby={`acc-head-${id}`} className="acc-panel">
        <div className="acc-panel-inner">
          <p className="acc-content">{data.content}</p>
        </div>
      </div>
    </div>
  );
}
