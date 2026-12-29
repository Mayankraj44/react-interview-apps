import { useEffect, useState } from "react";

// Active tiles are derived from `sequence` (indices in click order) instead of separate tile state.
// Once every enabled tile is active they switch off in reverse order (first clicked goes off last).

const Tile = ({ order, onClickHandler, active, disabled, locked }) => {
  if (disabled) {
    return <div />;
  }
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={active || locked}
      onClick={onClickHandler}
      className={`tile ${active ? "active" : "inactive"} ${locked && !active ? "locked" : ""}`}
    >
      {active && <span className="tile-order">{order}</span>}
    </button>
  );
};

const Grid2 = ({ size = 3, disabledList = [] }) => {
  const [sequence, setSequence] = useState([]);
  const [reversing, setReversing] = useState(false);
  const total = size * size - disabledList.length;

  useEffect(() => {
    if (!reversing) return;
    const timer = setInterval(() => setSequence((prev) => prev.slice(0, -1)), 300);
    return () => clearInterval(timer);
  }, [reversing]);

  useEffect(() => {
    if (reversing && sequence.length === 0) setReversing(false);
  }, [sequence, reversing]);

  const handleTileClick = (index) => {
    const next = [...sequence, index];
    setSequence(next);
    if (next.length === total) setReversing(true);
  };

  return (
    <div className="grid-wrap">
      <div className="grid-status">
        <span className="grid-pill">
          {reversing ? "Switching off…" : `${sequence.length} / ${total} lit`}
        </span>
        <div className="grid-progress">
          <div className="grid-progress-bar" style={{ width: `${(sequence.length / total) * 100}%` }} />
        </div>
      </div>
      <div className="grid-container" style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
        {Array.from({ length: size * size }, (_, index) => (
          <Tile
            key={index}
            disabled={disabledList.includes(index)}
            active={sequence.includes(index)}
            order={sequence.indexOf(index) + 1}
            locked={reversing}
            onClickHandler={() => handleTileClick(index)}
          />
        ))}
      </div>
    </div>
  );
};

export default Grid2;
