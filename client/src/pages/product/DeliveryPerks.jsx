import { fmt } from '../../api.js';

/** Delivery and buying terms as one plain list. */
export default function DeliveryPerks({ site, genuine, warranty }) {
  const stock = genuine ? (warranty ? 'Genuine, warranty-backed stock' : 'Genuine stock') : warranty ? 'Warranty-backed stock' : 'Call us if anything is wrong';
  const rows = [
    ['🚚', 'Inside Dhaka', 'Order before 2 PM for same-day delivery'],
    ['📦', 'Outside Dhaka', `Courier in 1–3 working days · ${fmt(site.outsideFee)}`],
    ['৳', 'Cash on delivery', 'Pay when it arrives in Dhaka'],
    ['✓', 'Satisfaction guarantee', stock],
    ['%', 'Online order discount', '5% off, applied at checkout']
  ];
  return (
    <ul className="pd-terms">
      {rows.map(([i, t, d]) => <li key={t}><i aria-hidden="true">{i}</i><b>{t}</b><span>{d}</span></li>)}
    </ul>
  );
}
