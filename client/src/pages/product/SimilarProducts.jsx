import { Link } from 'react-router-dom';
import { productPath } from '../../slug.js';
import { fmt } from '../../api.js';
import { useStore } from '../../store.jsx';
import './product-extra.css';

/** The side list of same-type products: picture, name, price, Add to cart (or a link when it cannot be bought online) and compare. */
export default function SimilarProducts({ items, more }) {
  const { addToCart, compare, toggleCompare } = useStore();
  if (!items.length) return null;
  return (
    <section className="pd-similar" aria-label="Similar products">
      <div className="pd-side-hd"><h2>Similar products</h2>{more && <Link to={more.to}>{more.label}</Link>}</div>
      <ul>
        {items.map(x => (
          <li key={x.id}>
            <Link to={productPath(x)} className="th" style={{ backgroundImage: `url('${x.img}')` }} aria-label={x.name} />
            <div className="tx">
              <Link to={productPath(x)} className="nm clamp2">{x.name}</Link>
              <span className="pr">{x.price ? <><b>{fmt(x.price)}</b>{x.old > x.price && <s>{fmt(x.old)}</s>}</> : <span className="ask-t">Ask for price</span>}</span>
              <span className="acts">
                {x.price && x.stock > 0 ? <button type="button" className="add" onClick={() => addToCart(x, 1)}>Add to cart</button> : <Link to={productPath(x)} className="add">View</Link>}
                <button type="button" className={'cmp' + (compare.includes(x.id) ? ' on' : '')} onClick={() => toggleCompare(x.id)} aria-label={'Compare ' + x.name} title="Compare">⇄</button>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
