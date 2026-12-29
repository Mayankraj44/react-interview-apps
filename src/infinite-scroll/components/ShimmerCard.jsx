export default function ShimmerCard() {
  return (
    <div className="is-card is-card-skeleton" aria-hidden="true">
      <div className="is-img is-shimmer" />
      <div className="is-card-title"><div className="is-line is-shimmer" /></div>
      <span className="is-card-meta"><div className="is-line is-shimmer" style={{ width: "50%" }} /></span>
    </div>
  );
}
