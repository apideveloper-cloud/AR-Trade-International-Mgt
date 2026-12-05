import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { productPath } from '../../slug.js';
import { fmt } from '../../api.js';
import './product-extra.css';

/** A heading, scroll arrows and one row of small product tiles (picture, name, price or "Ask for price"). Scrolls only when the shopper asks. */
export default function ProductRail({ title, items, more }) {
  const railRef = useRef(null);
  if (!items.length) return null;
  const scroll = left => () => railRef.current?.scrollBy({ left, behavior: 'smooth' });
  return (
    <section className="pd-rail" aria-label={title}>
      <div className="pd-rail-hd">
        <h2>{title}</h2>
        <div className="rail-nav">
          <button type="button" aria-label="Scroll left" onClick={scroll(-340)}>‹</button>
          <button type="button" aria-label="Scroll right" onClick={scroll(340)}>›</button>
          {more && <Link to={more.to} className="ac-link">{more.label}</Link>}
        </div>
      </div>
      <div className="pd-rail-row" ref={railRef}>
        {items.map(x => (
          <Link key={x.id} to={productPath(x)}>
            <span className="th" style={{ backgroundImage: `url('${x.img}')` }} />
            <span className="nm clamp2">{x.name}</span>
            {x.price ? <span className="pr"><b>{fmt(x.price)}</b>{x.old > x.price && <s>{fmt(x.old)}</s>}</span> : <span className="pr ask">Ask for price</span>}
          </Link>
        ))}
      </div>
    </section>
  );
}
