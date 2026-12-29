import { useEffect, useState } from "react";
import useDebounce from "./useDebounce";
import "./index.css";

const DELAYS = [300, 500, 1000];

const Meter = ({ title, subtitle, count, value, pending }) => (
  <div className="db-card">
    <p className="db-card-title">{title}</p>
    <p className="db-card-sub">{subtitle}</p>
    <p className="db-count" key={count}>{count}</p>
    <p className="db-calls">API calls</p>
    <p className="db-value">{pending ? "waiting…" : value || "—"}</p>
  </div>
);

export function Debounce() {
  const [value, setValue] = useState("");
  const [delay, setDelay] = useState(500);
  const [rawCount, setRawCount] = useState(0);
  const [debouncedCount, setDebouncedCount] = useState(0);
  const debouncedValue = useDebounce(value, delay);

  // each effect run stands in for one "API call"
  useEffect(() => {
    if (value) setRawCount((c) => c + 1);
  }, [value]);

  useEffect(() => {
    if (debouncedValue) setDebouncedCount((c) => c + 1);
  }, [debouncedValue]);

  const reset = () => {
    setValue("");
    setRawCount(0);
    setDebouncedCount(0);
  };

  const saved = rawCount - debouncedCount;

  return (
    <div className="db-page">
      <h2 className="db-title">Debounce</h2>
      <p className="db-hint">Type fast. One request per keystroke vs one after you pause.</p>
      <input
        className="db-input"
        placeholder="Start typing…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
      />
      <div className="db-row">
        <Meter title="Every keystroke" subtitle="no debounce" count={rawCount} value={value} />
        <Meter
          title="Debounced"
          subtitle={`${delay}ms pause`}
          count={debouncedCount}
          value={debouncedValue}
          pending={value !== debouncedValue}
        />
      </div>
      <p className="db-saved">{saved > 0 ? `${saved} calls saved` : "Type to compare"}</p>
      <div className="db-controls">
        {DELAYS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDelay(d)}
            className={`db-btn ${delay === d ? "db-btn-active" : ""}`}
          >
            {d}ms
          </button>
        ))}
        <button type="button" onClick={reset} className="db-btn">Reset</button>
      </div>
    </div>
  );
}
