import { useState } from "react";
import Grid2 from "./components/Grid2";
import "./index.css";

/**
 * Make n*n grids which are clickable and turn on when clicked. When all the lights are active
 * they turn off in reverse order (first clicked goes off last).
 * Conditions:
 *   After clicking a light once it cannot be turned off by clicking
 */

const SIZES = [3, 4, 5];

const GridSequence = () => {
  const [size, setSize] = useState(3);
  const [hole, setHole] = useState(true);
  const [round, setRound] = useState(0);

  const centre = Math.floor((size * size) / 2);
  const disabledList = hole && size % 2 === 1 ? [centre] : [];

  return (
    <div className="grid-page">
      <h2 className="grid-title">Light Sequence</h2>
      <p className="grid-hint">Light every tile. They switch off in the order you lit them, reversed.</p>
      <Grid2 key={`${size}-${hole}-${round}`} size={size} disabledList={disabledList} />
      <div className="grid-controls">
        {SIZES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSize(s)}
            className={`grid-btn ${size === s ? "grid-btn-active" : ""}`}
          >
            {s}×{s}
          </button>
        ))}
        <button
          type="button"
          disabled={size % 2 === 0}
          onClick={() => setHole((h) => !h)}
          className={`grid-btn ${hole && size % 2 === 1 ? "grid-btn-active" : ""}`}
        >
          Centre hole
        </button>
        <button type="button" onClick={() => setRound((r) => r + 1)} className="grid-btn">
          Reset
        </button>
      </div>
    </div>
  );
};

export default GridSequence;
