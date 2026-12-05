import { AutoRail } from '../../components/CategoryRails.jsx';
import './product-extra.css';

/** Bottom of the product page: discounted products in a row that scrolls by itself, with a link to every offer. */
export default function OfferProducts({ items }) {
  if (!items.length) return null;
  return (
    <div className="pfx-related pfx-offers">
      <AutoRail items={items} moreTo="/offers" moreText="All offers →" head={<h2>Offer products</h2>} />
    </div>
  );
}
