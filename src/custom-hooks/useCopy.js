import { useEffect, useState, useRef } from "react";

// Returns [buttonLabel, copy, status] where status is "idle" | "copied" | "failed".
// The label resets after `resetAfter` ms; a new copy restarts that countdown.
export function useCopy(initialValue = "Copy", nextValue = "Copied", resetAfter = 2000) {
  const [status, setStatus] = useState("idle");
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const flash = (next) => {
    clearTimeout(timerRef.current);
    setStatus(next);
    timerRef.current = setTimeout(() => setStatus("idle"), resetAfter);
  };

  async function copy(text) {
    if (!navigator?.clipboard) return flash("failed");
    try {
      await navigator.clipboard.writeText(text);
      flash("copied");
    } catch {
      flash("failed");
    }
  }

  const label = status === "copied" ? nextValue : status === "failed" ? "Failed" : initialValue;
  return [label, copy, status];
}
