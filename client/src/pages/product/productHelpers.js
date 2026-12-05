/** Pure helpers for the product page: name splitting, spec rows, gallery views, share links. */

export const SPEC_ICON = { Brand: '★', 'Part no.': '#', Technology: '⚡', 'Printing colour': '◐', 'Page yield / capacity': '≡', 'Compatible printers': '⎙', Warranty: '✓' };
const SHARE_NAMES = { f: 'Facebook', X: 'X', in: 'LinkedIn', W: 'WhatsApp', '@': 'email' };

/** The product name in two levels: brand + model first, then what it is. "Toshiba T-FC415P CMYK Original Toner Cartridge" becomes
 *  "Toshiba T-FC415P CMYK" and "Original Toner Cartridge". The heading still holds the whole name; a name that does not split stays in one piece. */
const DESC_START = /\s(?=(?:Original|Compatible|Genuine|Premium|Toner|Ink|Cartridge|Cartridges|Laser|LaserJet|Printer|Photocopier|Copier|Drum|Developer|Refill|Bottle)\b)/i;
export function nameParts(name) {
  const n = String(name || '').trim(), m = DESC_START.exec(n);
  if (!m || n.slice(0, m.index).trim().split(/\s+/).length < 2) return [['pn-main', n]];
  return [['pn-main', n.slice(0, m.index).trim()], ['pn-sub', n.slice(m.index).trim()]];
}

/** May the page call it genuine? Only when the name says original / genuine and not compatible, China made or refilled.
 *  Keep equal to genuineClaim in server/src/seoHelpers.js. */
export const genuineClaim = name => !/compatible|china|refill|remanufactur/i.test(String(name || '')) && /\b(?:original|genuine)\b/i.test(String(name || ''));

/** A product without the flag counts as Yes. */
export const hasWarranty = x => !(x && x.warranty === false);

function baseSpecs(p) {
  return [['Brand', p.brand], ['Part no.', p.part], ['Technology', p.tech], ['Printing colour', p.color], ['Page yield / capacity', p.yield], ['Compatible printers', p.compat], ...(p.extra || [])]
    .filter(r => r[1] && r[1] !== '—').concat([['Warranty', !hasWarranty(p) ? 'No' : genuineClaim(p.name) ? 'Yes — 100% original product' : 'Yes']]);
}

/** All specification rows: the product's own, then the extra ones from the full record that are not already listed. */
export function specRows(p, full) {
  const own = baseSpecs(p);
  // the imported specs often repeat a row under another name ("Printing Color", "Printing Technology", "Product Warranty"): skip those
  const norm = k => String(k).toLowerCase().replace(/colou?r/g, 'colour').replace(/^(printing|product|item)\s+/, '').replace(/[^a-z]/g, '');
  const seen = new Set(own.map(r => norm(r[0])));
  const extra = [];
  for (const x of (full && full.specs) || []) {
    const n = norm(x.name);
    if (!x.value || seen.has(n)) continue;
    seen.add(n); extra.push([x.name, x.value]);
  }
  return own.concat(extra);
}

/** Gallery views: real photos when the record has more than one, otherwise four zoomed crops of the single image. */
export function galleryViews(full) {
  const photos = full && full.gallery && full.gallery.length > 1 ? full.gallery : null;
  return photos
    ? photos.map((u, i) => ({ k: 'Photo ' + (i + 1), s: 1, o: '50% 50%', img: u }))
    : [{ k: 'Front', s: 1, o: '50% 50%' }, { k: 'Close-up', s: 1.5, o: '50% 50%' }, { k: 'Top detail', s: 1.8, o: '28% 28%' }, { k: 'Base detail', s: 1.8, o: '72% 75%' }];
}

/** Stock line: colour, text and whether the stock is low. */
export function stockInfo(p) {
  const low = p.stock > 0 && p.stock <= 5;
  return {
    low,
    tone: p.stock <= 0 ? 'oklch(0.55 0.02 260)' : low ? 'oklch(0.55 0.2 350)' : 'oklch(0.5 0.15 150)',
    text: p.stock <= 0 ? 'Out of stock' : low ? `Only ${p.stock} left — order soon` : 'In stock · ready to ship'
  };
}

/** [label, background, href] for each social share button. */
export function shareLinks(name) {
  const url = encodeURIComponent(window.location.href), tt = encodeURIComponent(name);
  return [['f', '#0f5fd1', 'https://www.facebook.com/sharer/sharer.php?u=' + url], ['X', '#0f1419', `https://twitter.com/intent/tweet?url=${url}&text=${tt}`], ['in', '#0a66c2', 'https://www.linkedin.com/sharing/share-offsite/?url=' + url], ['W', '#15803d', `https://wa.me/?text=${tt}%20${url}`], ['@', '#5d6270', `mailto:?subject=${tt}&body=${url}`]]
    .map(([i, bg, href]) => ({ i, bg, href, label: 'Share via ' + SHARE_NAMES[i] }));
}

/** Products of the same type: the same category, ranked by the same brand, then the same technology and colour; ones with a picture and a price first. */
export function sameTypeProducts(p, products, n = 8) {
  const low = v => String(v || '').trim().toLowerCase();
  const score = x => (low(x.brand) && low(x.brand) === low(p.brand) ? 4 : 0) + (low(x.tech) && low(x.tech) === low(p.tech) ? 2 : 0) + (low(x.color) && low(x.color) === low(p.color) ? 1 : 0) + (x.price ? 0.5 : 0);
  return products
    .filter(x => x.id !== p.id && x.cat === p.cat && x.img)
    .map(x => [x, score(x)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([x]) => x);
}

/** Specification rows in labelled groups for the table: General, Compatibility, Physical description, Warranty, then anything else. */
const SPEC_GROUPS = [['Warranty', /warrant/i], ['Compatibility', /compat|support|related|printer model/i], ['Physical description', /colou?r|yield|capacity|duty|pages?\b|weight|dimension|size|chip|volume/i], ['General', /brand|model|part|item|category|type|product|manufacturer|technology|series/i]];
export function specGroups(rows) {
  const out = new Map([...SPEC_GROUPS.map(([g]) => [g, []]), ['Additional info', []]]);
  for (const r of rows) out.get((SPEC_GROUPS.find(([, re]) => re.test(r[0])) || ['Additional info'])[0]).push(r);
  const order = ['General', 'Compatibility', 'Physical description', 'Warranty', 'Additional info'];
  return order.map(g => [g, out.get(g)]).filter(([, r]) => r.length);
}
