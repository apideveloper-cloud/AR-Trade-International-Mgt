/** Small links under the buy buttons: payment and delivery open the "Delivery & warranty" tab; order procedure goes to the how-to-order steps. */
export default function InfoLinks({ onDelivery, onHowTo }) {
  return (
    <div className="pd-infolinks">
      <button type="button" onClick={onDelivery}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /></svg>Payment method</button>
      <button type="button" onClick={onDelivery}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.5" /><circle cx="17" cy="17.5" r="1.5" /></svg>Shipping &amp; charge</button>
      <button type="button" onClick={onHowTo}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>Order procedure</button>
    </div>
  );
}
