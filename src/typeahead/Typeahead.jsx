import { useEffect, useRef, useState } from "react";
import useDebounce from "../custom-hooks/debounce/useDebounce";
import useFetch from "../custom-hooks/useFetch";
import { TYPEAHEAD_API_BASE_URL } from "../utils/const";
import Suggestion from "./components/Suggestion";
import "./index.css";

const Typeahead = () => {
  const [query, setQuery] = useState("");
  const [isSuggestionBoxOpen, setIsSuggestioBoxOpen] = useState(false);
  const [isSelectedFlag, setIsSelectedFlag] = useState(false);
  const debouncedQuery = useDebounce(query, 300);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  const { data, loading, error, refetch } = useFetch(
    TYPEAHEAD_API_BASE_URL + debouncedQuery,
    false,
    false
  );
  const containerRef = useRef();

  useEffect(() => {
    if (debouncedQuery) {
      refetch();
      !isSelectedFlag && setIsSuggestioBoxOpen(true);
    } else {
      setIsSuggestioBoxOpen(false);
    }
  }, [debouncedQuery]);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [data]);

  const changeSelectedIndex = (changeValue) => {
    setSelectedIndex((prev) => {
      const newValue = prev + changeValue;
      if (newValue >= 0 && newValue < (data?.length || 0)) {
        return newValue;
      }
      return prev;
    });
  };

  const clickHandler = (ind) => {
    const text = data?.[ind]?.word || "";
    setQuery(text);
    setIsSuggestioBoxOpen(false);
    setIsSelectedFlag(true);
  };

  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsSuggestioBoxOpen(false);
      }
    };
    const keyHandler = (e) => {
      if (e.code === "ArrowDown") {
        e.preventDefault();
        changeSelectedIndex(+1);
      } else if (e.code === "ArrowUp") {
        e.preventDefault();
        changeSelectedIndex(-1);
      } else if (e.code === "Enter") {
        e.preventDefault();
        if (selectedIndex >= 0) {
          clickHandler(selectedIndex);
        }
      }
    };
    window.addEventListener("mousedown", handler);
    window.addEventListener("keydown", keyHandler);
    return () => {
      window.removeEventListener("mousedown", handler);
      window.removeEventListener("keydown", keyHandler);
    };
  }, [changeSelectedIndex, selectedIndex, data]);

  useEffect(() => {

  }, [selectedIndex])

  const handleQueryChange = (e) => {
    const inputValue = e.target.value.replace(/[^a-zA-Z0-9]/g, '');
    setQuery(inputValue);
    setIsSelectedFlag(false);
  };

  const reset = () => {
    setQuery("");
    setIsSuggestioBoxOpen(false);
    setSelectedIndex(-1);
  };

  return (
    <div className="flex flex-col items-center justify-start min-h-[70vh] p-6 text-slate-100">
      <div className="w-full max-w-lg space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
            Typeahead / Autocomplete
          </h2>
          <p className="text-sm text-slate-400">
            Search suggestions with real-time API debouncing and keyboard navigation
          </p>
        </div>

        {/* Search Container */}
        <div ref={containerRef} className="relative w-full">
          {/* Input Box Wrapper */}
          <div className="relative flex items-center">
            {/* Search Icon */}
            <div className="absolute left-3.5 text-slate-400 pointer-events-none">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>

            {/* Input Field */}
            <input
              type="text"
              className="w-full pl-11 pr-10 py-3 bg-slate-800/90 border border-slate-700 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200 shadow-lg text-base"
              placeholder="Search words..."
              value={query}
              onChange={handleQueryChange}
              onFocus={() => {
                if (query.trim()) setIsSuggestioBoxOpen(true);
                setIsSelectedFlag(false);
              }}
            />

            {/* Clear Button */}
            {query.length > 0 && (
              <button
                type="button"
                onClick={reset}
                className="absolute right-3 p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors"
                title="Clear input"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}
          </div>

          {/* Suggestions Dropdown */}
          {isSuggestionBoxOpen && debouncedQuery && (
            <div className="absolute left-0 right-0 mt-2 bg-slate-800/95 backdrop-blur-md border border-slate-700 rounded-xl shadow-2xl overflow-hidden z-50 max-h-72 overflow-y-auto divide-y divide-slate-700/40">
              {loading && (
                <div className="flex items-center justify-center space-x-2 py-4 text-slate-400 text-sm">
                  <svg
                    className="animate-spin h-4 w-4 text-blue-400"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>Fetching suggestions...</span>
                </div>
              )}

              {error && (
                <div className="px-4 py-3 text-sm text-rose-400 bg-rose-500/10 border-l-4 border-rose-500">
                  Failed to load suggestions. Please try again.
                </div>
              )}

              {!loading && !error && data?.length === 0 && (
                <div className="px-4 py-4 text-center text-sm text-slate-400 italic">
                  No suggestions found for &quot;{debouncedQuery}&quot;
                </div>
              )}

              {!loading &&
                data?.map((suggestion, ind) => (
                  <Suggestion
                    key={ind}
                    text={suggestion.word}
                    query={debouncedQuery}
                    clickHandler={() => clickHandler(ind)}
                    highLight={selectedIndex === ind}
                  />
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Typeahead;
