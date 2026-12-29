export default function ProductTile({ title, description, price, thumbnail, rating, category }) {
  return (
    <article className="pf-card">
      <span className="pf-price">${price}</span>
      <div className="pf-thumb">
        <img src={thumbnail} alt={title} loading="lazy" />
      </div>
      <div className="pf-info">
        {category && <p className="pf-cat">{category}</p>}
        <h3 className="pf-name">{title}</h3>
        <p className="pf-desc">{description}</p>
        {rating != null && <p className="pf-rating">★ {rating}</p>}
      </div>
    </article>
  );
}
