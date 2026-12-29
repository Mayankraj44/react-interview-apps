import { useEffect, useState } from "react";
import Lights from "./Lights";

const TICK = 100;
const ORDER = ["RED", "YELLOW", "GREEN"];
const LAMP = { RED: "#ff4d3d", YELLOW: "#ffb000", GREEN: "#6bdc5a" };

const TrafficLightContainer = ({ config, initialColor }) => {
  const [activeColor, setActiveColor] = useState(initialColor);
  const [remaining, setRemaining] = useState(config[initialColor].duration);
  const [paused, setPaused] = useState(false);

  const goTo = (color) => {
    setActiveColor(color);
    setRemaining(config[color].duration);
  };

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setRemaining((prev) => prev - TICK);
    }, TICK);
    return () => clearInterval(timer);
  }, [paused]);

  useEffect(() => {
    if (remaining <= 0) {
      const next = config[activeColor].next;
      setActiveColor(next);
      setRemaining(config[next].duration);
    }
  }, [remaining, activeColor, config]);

  const duration = config[activeColor].duration;
  const seconds = Math.max(0, Math.ceil(remaining / 1000));

  return (
    <div className="tl-page">
      <h2 className="tl-title">Traffic Light</h2>
      <div className="tl-body">
        <div className="traffic-light-container">
          {ORDER.filter((c) => config[c]).map((color) => (
            <Lights
              key={color}
              label={color.toLowerCase()}
              color={LAMP[color]}
              on={color === activeColor}
              onClick={() => goTo(color)}
            />
          ))}
        </div>
        <div className="tl-panel">
          <p className="tl-state" style={{ color: LAMP[activeColor] }}>
            {activeColor === "RED" ? "Stop" : activeColor === "GREEN" ? "Go" : "Slow"}
          </p>
          <p className="tl-count">{seconds}s</p>
          <div className="tl-progress">
            <div className="tl-progress-bar" style={{ width: `${(remaining / duration) * 100}%`, background: LAMP[activeColor] }} />
          </div>
          <button type="button" className="tl-btn" onClick={() => setPaused((p) => !p)}>
            {paused ? "Resume" : "Pause"}
          </button>
          <p className="tl-hint">Click a lamp to jump to it</p>
        </div>
      </div>
    </div>
  );
};

export default TrafficLightContainer;
