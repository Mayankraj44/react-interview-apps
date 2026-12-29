import { useState } from "react";

export default function Card({ data }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <a className="is-card" href={data.postLink} target="_blank" rel="noreferrer">
      <img
        src={data.url}
        alt={data.title}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`is-img is-img-fade ${loaded ? "is-img-in" : "is-shimmer"}`}
      />
      <p className="is-card-title">{data.title}</p>
      <span className="is-card-meta">r/{data.subreddit} · ▲ {data.ups}</span>
    </a>
  );
}
