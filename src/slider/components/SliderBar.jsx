import { useRef, useState } from "react";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export default function SliderBar({ defaulValue = 34, min = 0, max = 100, step = 0, label = "Slider", onChange }) {
  const [value, setValue] = useState(defaulValue);
  const [dragging, setDragging] = useState(false);
  const trackRef = useRef(null);

  const update = (next) => {
    const snapped = step ? Math.round(next / step) * step : next;
    const clamped = clamp(snapped, min, max);
    setValue(clamped);
    onChange?.(clamped);
  };

  const fromPointer = (e) => {
    const { left, width } = trackRef.current.getBoundingClientRect();
    update(min + ((e.clientX - left) / width) * (max - min));
  };

  // Pointer capture keeps the drag alive when the cursor leaves the track, and works for touch too
  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    fromPointer(e);
  };
  const handlePointerMove = (e) => dragging && fromPointer(e);
  const handlePointerUp = () => setDragging(false);

  const handleKey = (e) => {
    const unit = step || (max - min) / 100;
    const moves = { ArrowRight: unit, ArrowUp: unit, ArrowLeft: -unit, ArrowDown: -unit, PageUp: unit * 10, PageDown: -unit * 10 };
    if (e.key === "Home") update(min);
    else if (e.key === "End") update(max);
    else if (moves[e.key]) update(value + moves[e.key]);
    else return;
    e.preventDefault();
  };

  const percent = ((value - min) / (max - min)) * 100;

  return (
    <div
      ref={trackRef}
      className={`sl-track ${dragging ? "sl-dragging" : ""}`}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKey}
    >
      <div className="slider-inner" style={{ width: `${percent}%` }} />
      <div className="sl-thumb" style={{ left: `${percent}%` }}>
        <span className="sl-bubble">{Math.round(value)}</span>
      </div>
    </div>
  );
}
