import { useCallback, useEffect, useRef, useState } from "react";
import { MEME_API_URL } from "../utils/const";
import Card from "./components/Card";
import ShimmerCard from "./components/ShimmerCard";
import "./index.css";

export default function InfiniteScroll() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState([]);
  const loadingRef = useRef(false);
  const sentinelRef = useRef(null);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const shownAtRef = useRef(0);

  // Skeletons only appear if loading lasts >200ms and then stay for at least 400ms, so quick or
  // repeated loads (e.g. a batch of duplicates) don't make them blink on and off.
  useEffect(() => {
    if (loading) {
      if (showSkeleton) return;
      const t = setTimeout(() => {
        shownAtRef.current = Date.now();
        setShowSkeleton(true);
      }, 200);
      return () => clearTimeout(t);
    }
    if (showSkeleton) {
      const wait = Math.max(0, 400 - (Date.now() - shownAtRef.current));
      const t = setTimeout(() => setShowSkeleton(false), wait);
      return () => clearTimeout(t);
    }
  }, [loading, showSkeleton]);

  const fetchData = useCallback(async () => {
    if (loadingRef.current) return; // ignore triggers while a page is in flight
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(MEME_API_URL);
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const json = await response.json();
      setData((prev) => {
        const seen = new Set(prev.map((m) => m.url));
        return [...prev, ...json.memes.filter((m) => !seen.has(m.url))];
      });
    } catch (e) {
      setError(e.message || "Something went wrong");
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  // Load the next page whenever the sentinel is in view. Re-observing after every load
  // (loading true -> false) makes the observer fire again if the sentinel is still visible,
  // e.g. when a page added nothing new or the user reached the bottom mid-request.
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || error || loading) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && fetchData(),
      { rootMargin: "300px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchData, error, loading]);

  return (
    <div className="is-page">
      <div className="is-head">
        <h2 className="is-title">Meme Feed</h2>
        <span className="is-count">{data.length} loaded</span>
      </div>

      <div className="is-grid">
        {data.map((meme) => (
          <Card key={meme.url} data={meme} />
        ))}
        {showSkeleton && Array.from({ length: 8 }, (_, i) => <ShimmerCard key={`s${i}`} />)}
      </div>

      {error && (
        <div className="is-error">
          <p>{error}</p>
          <button type="button" className="is-btn" onClick={fetchData}>Retry</button>
        </div>
      )}

      <div ref={sentinelRef} className="is-sentinel" />

      <button
        type="button"
        className="is-top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="Back to top"
      >
        ↑ Top
      </button>
    </div>
  );
}
