import { Link } from 'react-router-dom';
import ProductCard from '../../components/ProductCard.jsx';
import './product-extra.css';

/** Bottom of the product page: up to four discounted products, with a link to every offer. */
export default function OfferProducts({ items }) {
  if (!items.length) return null;
  return (
    <div className="pfx-related">
      <div className="pd-rail-hd"><h2>Offer products</h2><Link to="/offers" className="ac-link">All offers →</Link></div>
      <div className="rel-grid">{items.map(x => <ProductCard key={x.id} p={x} />)}</div>
    </div>
  );
}
