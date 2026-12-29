import { useState } from "react";
import { useCopy } from "../useCopy";
import "./index.css";

const SAMPLE = "npm install react-router-dom";

export function UseCopy() {
  const [text, setText] = useState("");
  const [lastCopied, setLastCopied] = useState("");
  const [buttonValue, copyFunc, status] = useCopy();

  const handleCopy = async () => {
    await copyFunc(text);
    setLastCopied(text);
  };

  return (
    <div className="uc-page">
      <div className={`uc-note ${status === "copied" ? "uc-note-copied" : ""}`}>
        <div className="uc-note-head">
          <h2 className="uc-title">Copy that.</h2>
          <button type="button" className="uc-link" onClick={() => setText(SAMPLE)}>Try an example</button>
        </div>

        <textarea
          className="uc-text"
          value={text}
          placeholder="Write something worth copying…"
          onChange={(e) => setText(e.target.value)}
          rows={5}
        />

        <div className="uc-foot">
          <span className="uc-count">{text.length} characters</span>
          <div className="uc-actions">
            <button type="button" className="uc-link" disabled={!text} onClick={() => setText("")}>Clear</button>
            <button
              type="button"
              className={`uc-pill uc-${status}`}
              disabled={!text}
              onClick={handleCopy}
              aria-live="polite"
            >
              <span className="uc-icon" aria-hidden="true">{status === "copied" ? "✓" : status === "failed" ? "!" : "⧉"}</span>
              {buttonValue}
            </button>
          </div>
        </div>
      </div>

      <div className={`uc-clip ${lastCopied && status === "copied" ? "uc-clip-on" : ""}`}>
        <span className="uc-clip-label">On your clipboard</span>
        <span className="uc-clip-text">{lastCopied || "nothing yet"}</span>
      </div>
    </div>
  );
}
