import { useState } from "react";
import AccordionBox from "./components/AccordionBox";
import "./index.css";

const data = [
  { title: "What is a closure?", content: "A function that remembers the variables from the scope it was created in, even after that scope has finished running." },
  { title: "Why do lists need keys?", content: "Keys let React match items between renders, so it can reorder, add or remove the right DOM nodes instead of rebuilding the list." },
  { title: "useMemo vs useCallback?", content: "useMemo caches a computed value; useCallback caches a function identity. Both only help when something downstream compares by reference." },
  { title: "What does debouncing do?", content: "It delays running a function until the caller has stopped calling it for a set time, e.g. waiting for the user to stop typing before searching." },
  { title: "Controlled vs uncontrolled?", content: "A controlled input gets its value from React state; an uncontrolled one keeps its own value in the DOM and you read it through a ref." },
];

// Multi mode lets at most this many panels stay open; opening another closes the oldest
const MAX_OPEN = 3;

export default function Accordion() {
  const [openIndex, setOpenIndex] = useState([0]);
  const [multi, setMulti] = useState(true);

  const handleAccordionClick = (index) => {
    if (openIndex.includes(index)) {
      return setOpenIndex(openIndex.filter((ind) => ind !== index));
    }
    setOpenIndex(multi ? [...openIndex, index].slice(-MAX_OPEN) : [index]);
  };

  const changeMode = (isMulti) => {
    setMulti(isMulti);
    if (!isMulti) setOpenIndex((prev) => prev.slice(-1));
  };

  return (
    <div className="acc-page">
      <h2 className="acc-title">FAQ</h2>
      <div className="acc-controls">
        <button type="button" onClick={() => changeMode(false)} className={`acc-btn ${!multi ? "acc-btn-active" : ""}`}>
          One at a time
        </button>
        <button type="button" onClick={() => changeMode(true)} className={`acc-btn ${multi ? "acc-btn-active" : ""}`}>
          Up to {MAX_OPEN}
        </button>
        <button type="button" onClick={() => setOpenIndex([])} disabled={!openIndex.length} className="acc-btn">
          Collapse all
        </button>
      </div>
      <div className="acc-list">
        {data.map((accord, ind) => (
          <AccordionBox
            key={ind}
            id={ind}
            data={accord}
            isOpen={openIndex.includes(ind)}
            clickHandler={() => handleAccordionClick(ind)}
          />
        ))}
      </div>
    </div>
  );
}
