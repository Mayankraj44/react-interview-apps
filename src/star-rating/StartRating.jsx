import { useState } from "react";
import "./index.css";
import Star from "./components/Star";

const LABELS = ["Pick a rating", "Awful", "Meh", "Okay", "Good", "Brilliant"];

const StartRating = () => {
  const [starRating, setStarRating] = useState(0);
  const [hoverStar, setHoverStar] = useState(null);
  const shown = hoverStar || starRating;

  return (
    <div className="star-page">
      <h2 className="star-title">Rate it</h2>
      <div className="star-container">
        {[1, 2, 3, 4, 5].map((val) => (
          <Star
            key={val}
            index={val}
            active={val <= shown}
            onClickHandler={() => setStarRating(val === starRating ? 0 : val)}
            onHoverHandler={() => setHoverStar(val)}
            onHoverOutHandler={() => setHoverStar(null)}
          />
        ))}
      </div>
      <p className="star-label" key={shown}>{LABELS[shown]}</p>
      <p className="star-hint">{starRating ? `You rated ${starRating} / 5` : "Hover to preview, click to rate"}</p>
      <button type="button" className="star-clear" disabled={!starRating} onClick={() => setStarRating(0)}>
        Clear
      </button>
    </div>
  );
};

export default StartRating;
