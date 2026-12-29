import { useEffect, useState } from "react";
import Progress from "./components/Progress";
import "./index.css";

const STEP = 10;

function ManualBar({ name, start }) {
  const [value, setValue] = useState(start);
  const change = (delta) => setValue((v) => Math.min(100, Math.max(0, v + delta)));
  return (
    <div className="pr-row">
      <div className="pr-row-head">
        <span className="pr-name">{name}</span>
        <div className="pr-btns">
          <button type="button" className="pr-btn" disabled={value <= 0} onClick={() => change(-STEP)} aria-label={`Decrease ${name}`}>−{STEP}</button>
          <button type="button" className="pr-btn" disabled={value >= 100} onClick={() => change(STEP)} aria-label={`Increase ${name}`}>+{STEP}</button>
        </div>
      </div>
      <Progress value={value} label={name} />
    </div>
  );
}

export default function ProgressBar() {
  const [value, setValue] = useState(0);
  const [running, setRunning] = useState(false);

  // simulated download: random-sized steps at uneven intervals, like a real network
  useEffect(() => {
    if (!running) return;
    if (value >= 100) return setRunning(false);
    const timer = setTimeout(
      () => setValue((v) => Math.min(100, v + 2 + Math.random() * 10)),
      150 + Math.random() * 350,
    );
    return () => clearTimeout(timer);
  }, [running, value]);

  const done = value >= 100;

  return (
    <div className="pr-page">
      <h2 className="pr-title">Progress Bars</h2>

      <section className="pr-card">
        <div className="pr-row-head">
          <span className="pr-name">{done ? "Download complete" : running ? "Downloading…" : "Download"}</span>
          <div className="pr-btns">
            <button type="button" className="pr-btn pr-primary" disabled={done} onClick={() => setRunning((r) => !r)}>
              {running ? "Pause" : value > 0 ? "Resume" : "Start"}
            </button>
            <button type="button" className="pr-btn" disabled={value === 0} onClick={() => { setRunning(false); setValue(0); }}>Reset</button>
          </div>
        </div>
        <Progress value={value} label="Download" />
      </section>

      <section className="pr-card">
        <ManualBar name="Upload" start={30} />
        <ManualBar name="Compile" start={50} />
        <ManualBar name="Install" start={98} />
      </section>
    </div>
  );
}
