export default function ProductTile({ title, description, price, thumbnail, rating, category }) {
  return (
    <article className="pb-card">
      <span className="pb-price">${price}</span>
      <div className="pb-thumb">
        <img src={thumbnail} alt={title} />
      </div>
      <div className="pb-info">
        {category && <p className="pb-cat">{category}</p>}
        <h3 className="pb-name">{title}</h3>
        <p className="pb-desc">{description}</p>
        {rating != null && <p className="pb-rating">★ {rating}</p>}
      </div>
    </article>
  );
}
