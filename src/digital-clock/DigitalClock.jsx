import { useState } from "react";
import Digit from "./components/Digit";
import Seperator from "./components/Seperator";
import useTimer from "./components/useTImer";
import "./index.css";

const Toggle = ({ label, active, onClick }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`clock-btn ${active ? "clock-btn-active" : ""}`}
  >
    {label}
  </button>
);

const DigitalClock = () => {
  const time = useTimer();
  const [is24h, setIs24h] = useState(true);
  const [showSeconds, setShowSeconds] = useState(true);

  const seconds = time.getSeconds();
  const minute = time.getMinutes();
  const rawHour = time.getHours();
  const hour = is24h ? rawHour : rawHour % 12 || 12;
  const dateLabel = time.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="clock-page">
      <div className="clock-card">
        <p className="clock-date">{dateLabel}</p>
        <div className="clock-stage">
          <div className="clock-container">
            <Digit value={Math.floor(hour / 10)} />
            <Digit value={hour % 10} />
            <Seperator />
            <Digit value={Math.floor(minute / 10)} />
            <Digit value={minute % 10} />
            {showSeconds && (
              <>
                <Seperator />
                <Digit value={Math.floor(seconds / 10)} />
                <Digit value={seconds % 10} />
              </>
            )}
            {!is24h && <span className="clock-meridiem">{rawHour >= 12 ? "PM" : "AM"}</span>}
          </div>
        </div>
      </div>

      <div className="clock-controls">
        <Toggle label={is24h ? "24h" : "12h"} active={is24h} onClick={() => setIs24h((v) => !v)} />
        <Toggle label="Seconds" active={showSeconds} onClick={() => setShowSeconds((v) => !v)} />
      </div>
    </div>
  );
};

export default DigitalClock;
