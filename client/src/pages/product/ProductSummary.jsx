import { Link } from 'react-router-dom';
import { productPath } from '../../slug.js';
import { fmt } from '../../api.js';
import { Stars } from '../../components/Reviews.jsx';
import { genuineClaim } from './productHelpers.js';
import './product-extra.css';

/** Name, rating, product number, special and regular price, stock and a short "Quick overview" of the main specifications. */
export default function ProductSummary({ p, cat, prev, next, rv, off, stock, rows, dlv, warranty }) {
  const claim = genuineClaim(p.name) ? ['Genuine product', warranty && 'official warranty'].filter(Boolean).join(', ') : warranty ? 'Warranty available' : '';
  const overview = rows.filter(([k]) => k !== 'Warranty').slice(0, 6);
  return (
    <>
      <div className="pd-top">
        <h1 className="pn pd-name">{p.name}</h1>
        <div className="pd-nav"><Link to={productPath(prev)} title="Previous product" aria-label="Previous product">‹</Link><Link to={productPath(next)} title="Next product" aria-label="Next product">›</Link></div>
      </div>
      <div className="pd-meta">
        <a href="#reviews" className="rate-link"><Stars value={rv ? rv.avg : 0} size={14} /><span>{rv && rv.count ? `${rv.avg.toFixed(1)} (${rv.count} review${rv.count > 1 ? 's' : ''})` : 'No reviews yet'}</span></a>
        <span>Product ID: <b>{p.id}</b></span>
        {cat && <span>Category: <Link to={'/shop/' + cat.id}>{cat.t}</Link></span>}
      </div>

      <div className="pd-prices">
        <div className="pd-pr special"><small>{off > 0 ? 'Special price' : 'Price'}</small><b>{p.price ? fmt(p.price) : 'On request'}</b></div>
        {off > 0 && <div className="pd-pr regular"><small>Regular price</small><s>{fmt(p.old)}</s></div>}
        {off > 0 && <span className="pd-save">You save {fmt(p.old - p.price)} ({off}%)</span>}
      </div>
      <p className="pd-pnote">Prices include VAT · Free delivery within {dlv.freeKm} km of our Santinagar office{claim ? ' · ' + claim : ''}</p>
      <p className="pd-stock" style={{ color: stock.tone }}>● {stock.text}</p>

      {overview.length > 0 && (
        <div className="pd-overview">
          <h2>Quick overview</h2>
          <ul>{overview.map(([k, v]) => <li key={k}><span>{k}:</span> {v}</li>)}</ul>
        </div>
      )}
    </>
  );
}
