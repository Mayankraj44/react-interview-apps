import { useState } from "react";
import SliderBar from "./components/SliderBar";
import "./index.css";

const volumeIcon = (v) => (v === 0 ? "🔇" : v < 33 ? "🔈" : v < 66 ? "🔉" : "🔊");

export default function Slider() {
  const [volume, setVolume] = useState(34);
  const [rating, setRating] = useState(7);

  return (
    <div className="sl-page">
      <h2 className="sl-title">Sliders</h2>

      <section className="sl-card">
        <div className="sl-head">
          <span className="sl-name">Volume</span>
          <span className="sl-readout">{volumeIcon(Math.round(volume))} {Math.round(volume)}%</span>
        </div>
        <SliderBar label="Volume" defaulValue={34} onChange={setVolume} />
        <p className="sl-hint">Drag, click the track, or use ← → Home End</p>
      </section>

      <section className="sl-card">
        <div className="sl-head">
          <span className="sl-name">Rate this app</span>
          <span className="sl-readout">{rating} / 10</span>
        </div>
        <SliderBar label="Rating" defaulValue={7} min={0} max={10} step={1} onChange={setRating} />
        <div className="sl-ticks" aria-hidden="true">
          {Array.from({ length: 11 }, (_, i) => <span key={i}>{i}</span>)}
        </div>
      </section>
    </div>
  );
}
