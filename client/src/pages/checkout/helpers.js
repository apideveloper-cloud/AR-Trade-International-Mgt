import { PAY_LABEL } from '../../checkoutData.js';

/** The delivery address as one line: address, then thana and district unless the address already names them, then " - postcode". */
export function fullAddress(d) {
  const place = (d.district === 'Others' ? d.districtOther : d.district || '').trim();
  const has = x => x && d.address.toLowerCase().includes(String(x).toLowerCase());
  return [d.address, has(d.thana) ? '' : d.thana, has(place) ? '' : place].filter(Boolean).join(', ') + (d.postcode ? ' - ' + d.postcode : '');
}

/** Payment name stored on the order, e.g. "Card · SSLCommerz". */
export const paymentName = (pay, gw) => (pay === 'Card' ? 'Card · ' + gw : PAY_LABEL[pay] || pay);

/** Total before delivery: subtotal minus coupon and member discounts. */
export const totalBeforeDelivery = t => Math.max(0, t.subtotal - t.discount - t.member);

const AMOUNTS = ['subtotal', 'discount', 'member', 'memberPct', 'delivery', 'express', 'total', 'vat'];
const shortKey = list => list.map(s => s.id + ':' + s.avail).sort().join();

/** The totals `t` worked out in the browser, with the server's amounts from POST /quote laid over them (`t` itself without a quote). */
export const withQuote = (t, quote) => (quote ? { ...t, ...Object.fromEntries(AMOUNTS.filter(k => Number.isFinite(quote[k])).map(k => [k, quote[k]])) } : t);

/** True when the server would charge other amounts, or has other stock, than the browser worked out. */
export function quoteDiffers(t, quote) {
  return ['subtotal', 'discount', 'member', 'delivery', 'total'].some(k => Number.isFinite(quote[k]) && quote[k] !== t[k])
    || shortKey(quote.short || []) !== shortKey(t.lines.filter(l => l.short > 0));
}

/** Body of POST /orders: the checked form values `d` plus the checkout choices. */
export function orderPayload({ d, lines, area, dest, partner, pay, gw, paid, coupon, exOn, partial }) {
  return {
    items: lines.map(l => ({ id: l.p.id, qty: l.qty })), customer: { name: d.name, phone: d.phone, email: d.email }, address: fullAddress(d), area,
    district: d.district, ...(d.district === 'Dhaka' ? { dest: { lat: dest.lat, lng: dest.lng } } : { partner }),
    payment: paymentName(pay, gw), gateway: pay === 'Card' ? gw : '', paid, note: d.note, coupon, express: exOn,
    partial, slot: exOn ? 'Express · within 3 hours' : '', vatInvoice: false, company: d.company, bin: d.bin
  };
}
