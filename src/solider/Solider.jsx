/*
    Create a div of 100 x 100 px then move it along the boundary of the Viewport
    the speed of the box should be linear.
    Bonus handle edge case when we resize the window
*/

// Position is stored as (side, offset along that side) and walked forward each frame. On resize
// only the current side's length changes, so the box is clamped onto the new border and never
// jumps back (a single "distance along the perimeter" value would remap when the perimeter changes).
import { useEffect, useRef, useState } from "react";
import styles from "./solider.module.css";

const SIZE = 100;
const SPEEDS = { Slow: 150, Normal: 300, Fast: 600 }; // px per second

// sides: 0 top (moving right), 1 right (down), 2 bottom (left), 3 left (up)
const sideLength = (side, maxX, maxY) => (side % 2 === 0 ? maxX : maxY);

function advance(state, delta, w, h) {
  const maxX = Math.max(w - SIZE, 0);
  const maxY = Math.max(h - SIZE, 0);
  let { side, offset } = state;
  offset = Math.min(offset, sideLength(side, maxX, maxY)); // clamp after a resize
  offset += delta;
  for (let i = 0; i < 8; i++) {
    const len = sideLength(side, maxX, maxY);
    if (offset > len) {
      offset -= len;
      side = (side + 1) % 4;
    } else if (offset < 0) {
      side = (side + 3) % 4;
      offset += sideLength(side, maxX, maxY);
    } else break;
  }
  const len = sideLength(side, maxX, maxY);
  offset = Math.min(Math.max(offset, 0), len);
  state.side = side;
  state.offset = offset;
  if (side === 0) return { x: offset, y: 0 };
  if (side === 1) return { x: maxX, y: offset };
  if (side === 2) return { x: maxX - offset, y: maxY };
  return { x: 0, y: maxY - offset };
}

function Solider() {
  const ref = useRef(null);
  const stateRef = useRef({ side: 0, offset: 0 });
  const [speed, setSpeed] = useState("Normal");
  const [paused, setPaused] = useState(false);
  const [reversed, setReversed] = useState(false);

  useEffect(() => {
    if (paused) return;
    let frame;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min((now - last) / 1000, 0.1); // cap so a background tab does not cause a big jump
      last = now;
      const delta = SPEEDS[speed] * dt * (reversed ? -1 : 1);
      const { x, y } = advance(stateRef.current, delta, window.innerWidth, window.innerHeight);
      ref.current.style.transform = `translate(${x}px, ${y}px)`;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [paused, speed, reversed]);

  return (
    <>
      <div ref={ref} className={styles.mover}>
        <button
          type="button"
          aria-label={paused ? "Resume" : "Pause"}
          onClick={() => setPaused((p) => !p)}
          className={`${styles.solider} ${paused ? styles.paused : ""}`}
        >
          {paused ? "▶" : "❚❚"}
        </button>
      </div>

      <div className={styles.panel}>
        <h2 className={styles.title}>Border Patrol</h2>
        <p className={styles.hint}>Click the box to pause. Resize the window, it keeps up.</p>
        <div className={styles.controls}>
          {Object.keys(SPEEDS).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setSpeed(name)}
              className={`${styles.btn} ${speed === name ? styles.btnActive : ""}`}
            >
              {name}
            </button>
          ))}
          <button type="button" onClick={() => setReversed((r) => !r)} className={styles.btn}>
            {reversed ? "↺ Reversed" : "↻ Clockwise"}
          </button>
        </div>
      </div>
    </>
  );
}

export default Solider;
