const Star = ({ active, index, onClickHandler, onHoverHandler, onHoverOutHandler }) => {
  return (
    <button
      type="button"
      aria-label={`${index} star${index > 1 ? "s" : ""}`}
      className={`star-btn ${active ? "star-btn-on" : ""}`}
      onClick={onClickHandler}
      onMouseEnter={onHoverHandler}
      onMouseLeave={onHoverOutHandler}
      onFocus={onHoverHandler}
      onBlur={onHoverOutHandler}
    >
      <span className="star" />
    </button>
  );
};

export default Star;
