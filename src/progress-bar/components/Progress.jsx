import { useEffect, useState } from "react";

const clamp = (v) => Math.min(100, Math.max(0, v));

export default function Progress({ value, label }) {
  // start at 0 and move to `value` on the next tick so the first render animates in
  const [progressValue, setProgressValue] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setProgressValue(clamp(value)), 0);
    return () => clearTimeout(timer);
  }, [value]);

  const done = progressValue >= 100;
  return (
    <div
      className="pr-track"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(progressValue)}
      aria-valuemax={100}
      aria-valuemin={0}
    >
      <div className={`pr-fill ${done ? "pr-done" : ""}`} style={{ width: `${progressValue}%` }} />
      <span className="pr-label">{done ? "✓ 100%" : `${Math.round(progressValue)}%`}</span>
    </div>
  );
}
