// What the home-page sale popup shows, worked out from the admin's Settings → Popups fields.
// Shared by the storefront popup and the admin preview, so both always agree.
import { offPct } from './api.js';

export const PROMO_DEFAULTS = { kicker: 'ধামাকা অফার!', title: 'Mega Toner Sale', badge: 'LIMITED TIME', cta: 'Shop the offer now →', link: '/offers' };

/** Today as YYYY-MM-DD in the visitor's own time zone (the admin's dates are calendar days, not moments). */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** 'off' (switched off in Which popups show), 'before' the start date, 'after' the end date, or 'on'. */
export function promoState(site, day = localDay()) {
  const mode = site.popupMode || 'one';
  if (mode === 'off' || mode === 'newsletter') return 'off';
  if (site.promoFrom && day < site.promoFrom) return 'before';
  if (site.promoUntil && day > site.promoUntil) return 'after';
  return 'on';
}

/** The texts, button and up to 3 products. Chosen products come first; with none chosen (or none still on sale) the biggest discounts are used. */
export function promoContent(site, products) {
  const byId = new Map(products.map(p => [p.id, p]));
  const chosen = (site.promoIds || []).map(id => byId.get(Number(id))).filter(p => p && p.img && p.price);
  const auto = products.filter(p => p.img && p.old && p.price).map(p => ({ p, off: offPct(p) })).sort((a, b) => b.off - a.off).slice(0, 3);
  const items = chosen.length ? chosen.map(p => ({ p, off: Math.max(0, offPct(p)) })) : auto;
  const best = items.reduce((m, x) => Math.max(m, x.off), 0);
  const pct = Number(site.promoPct) > 0 ? Number(site.promoPct) : best;
  const pick = (k, d) => (String(site[k] ?? '').trim() || d);
  return {
    kicker: pick('promoKicker', PROMO_DEFAULTS.kicker),
    title: pick('promoTitle', PROMO_DEFAULTS.title),
    badge: pick('promoBadge', PROMO_DEFAULTS.badge),
    cta: pick('promoCta', PROMO_DEFAULTS.cta),
    link: pick('promoLink', PROMO_DEFAULTS.link),
    items,
    pct,
    chosen: chosen.length > 0
  };
}
