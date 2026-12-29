import { useEffect, useRef, useState } from "react";

// flip and wave loop forever with a fixed stagger. bounce plays ONE ripple, then replays only after
// the last letter has landed (plus a short rest), so two bounce waves never overlap.
const TIMING = {
  flip: { cycle: 1, stagger: 0.2 },
  wave: { cycle: 0.5, stagger: 0.12 },
};
const BOUNCE_REST_MS = 600;

function RevolvingWord({ word, effect = "flip", duration = 4 }) {
  const [round, setRound] = useState(0);
  const restartRef = useRef(null);
  const letters = word.split("");
  const isBounce = effect === "bounce";

  useEffect(() => () => clearTimeout(restartRef.current), []);

  // the last letter finishing means the whole bounce is done (a hover pause delays this naturally)
  const handleEnd = (ind) => {
    if (!isBounce || ind !== letters.length - 1) return;
    restartRef.current = setTimeout(() => setRound((r) => r + 1), BOUNCE_REST_MS);
  };

  const bounceTime = duration * 0.2;
  const { cycle, stagger } = isBounce ? { cycle: 0, stagger: bounceTime * 0.11 } : TIMING[effect];

  return (
    <div className="rl-word" aria-label={word}>
      {letters.map((char, ind) => (
        <span
          key={`${effect}-${round}-${ind}`}
          aria-hidden="true"
          className={`rl-letter rl-${effect}`}
          onAnimationEnd={() => handleEnd(ind)}
          style={{
            animationDuration: `${isBounce ? bounceTime : duration * cycle}s`,
            animationDelay: `${ind * stagger}s`,
            animationIterationCount: isBounce ? 1 : "infinite",
          }}
        >
          {char === " " ? "\u00a0" : char}
        </span>
      ))}
    </div>
  );
}

export default RevolvingWord;
