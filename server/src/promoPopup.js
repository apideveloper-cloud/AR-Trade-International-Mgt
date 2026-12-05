// The home-page sale popup: the texts, dates, products and button the admin sets in Settings → Popups.
// Every field is optional; an empty one falls back to the built-in wording, and no products means "pick the biggest discounts".
import { fail } from './util.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LIMITS = { promoKicker: 60, promoTitle: 60, promoBadge: 30, promoCta: 40 };

const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** An address inside the shop ("/offers") or a full https:// one; anything else is refused. */
const link = v => {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (/^\/(?!\/)[^\s]*$/.test(s) || /^https:\/\/[^\s]+$/i.test(s)) return s.slice(0, 300);
  throw fail(400, 'The popup button address must start with / (a page of this shop) or https://');
};

const date = v => {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (!DATE.test(s) || Number.isNaN(Date.parse(s))) throw fail(400, 'Popup dates must look like 2026-12-31');
  return s;
};

/** Up to 3 different product numbers, in the order given. */
const ids = v => {
  const list = Array.isArray(v) ? v : [];
  return [...new Set(list.map(x => parseInt(x, 10)).filter(n => n > 0))].slice(0, 3);
};

/** The sale-popup fields of a settings save: the sent ones checked, the rest kept as they were. */
export function promoPopupFields(b, cur) {
  const out = {};
  for (const [k, max] of Object.entries(LIMITS)) out[k] = k in b ? text(b[k], max) : (cur[k] ?? '');
  out.promoLink = 'promoLink' in b ? link(b.promoLink) : (cur.promoLink ?? '');
  out.promoFrom = 'promoFrom' in b ? date(b.promoFrom) : (cur.promoFrom ?? '');
  out.promoUntil = 'promoUntil' in b ? date(b.promoUntil) : (cur.promoUntil ?? '');
  if (out.promoFrom && out.promoUntil && out.promoFrom > out.promoUntil) throw fail(400, 'The popup end date is before its start date');
  out.promoPct = 'promoPct' in b ? (String(b.promoPct ?? '').trim() === '' ? '' : Math.min(90, Math.max(1, parseInt(b.promoPct, 10) || 1))) : (cur.promoPct ?? '');
  out.promoIds = 'promoIds' in b ? ids(b.promoIds) : (cur.promoIds ?? []);
  return out;
}
