import { useState } from "react";
import RevolvingWord from "./components/RevolvingWord";
import "./index.css";

const EFFECTS = ["Flip", "Bounce", "Wave"];
const SPEEDS = { Slow: 6, Normal: 4, Fast: 2.5 }; // seconds per cycle

function RevolvingLetters() {
  const [word, setWord] = useState("REVOLVING LETTERS");
  const [effect, setEffect] = useState("Flip");
  const [speed, setSpeed] = useState("Normal");

  return (
    <div className="rl-page">
            <div className="rl-stage">
        <RevolvingWord word={word || " "} effect={effect.toLowerCase()} duration={SPEEDS[speed]} />
      </div>
      <p className="rl-hint">Departures · hover to pause</p>

      <input
        className="rl-input"
        value={word}
        maxLength={24}
        placeholder="Type a word…"
        onChange={(e) => setWord(e.target.value.toUpperCase())}
        aria-label="Word to animate"
      />

      <div className="rl-controls">
        <div className="rl-seg" role="group" aria-label="Effect">
          {EFFECTS.map((name) => (
            <button key={name} type="button" onClick={() => setEffect(name)} className={effect === name ? "rl-on" : ""}>
              {name}
            </button>
          ))}
        </div>
        <div className="rl-seg" role="group" aria-label="Speed">
          {Object.keys(SPEEDS).map((name) => (
            <button key={name} type="button" onClick={() => setSpeed(name)} className={speed === name ? "rl-on" : ""}>
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default RevolvingLetters;
