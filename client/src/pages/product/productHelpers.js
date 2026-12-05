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

const plain = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Does the value just repeat the product name ("Model: HP 80A Black Original LaserJet Toner Cartridge")? Case and punctuation are ignored. */
const echoesName = (v, name) => { const n = plain(name), x = plain(v); return !!n && !!x && x.includes(n); };
/** Keys that only restate what the product is: model, product, item, product name. */
const NAME_KEY = /^(model|modelname|product|productname|item|itemname|name)$/;
const keyOf = k => String(k).toLowerCase().replace(/[^a-z]/g, '');
/** A row that only repeats the name: its value holds the whole name, or it is a model / product / item row the name already holds. */
// a model / product / item row is dropped when every word of it is in the name, spaces ignored ("Laser Jet" = "LaserJet")
const inName = (v, name) => { const n = plain(name).replace(/ /g, ''), w = plain(v).split(' ').filter(Boolean); return !!w.length && w.every(x => n.includes(x)); };
const repeatsName = (k, v, name) => echoesName(v, name) || (NAME_KEY.test(keyOf(k)) && inName(v, name));
const PART_KEY = /^(part\s*(no|number|#)|mpn|sku)\b/i;
export const COMPAT_KEY = /compat|support(ed)?\s*printer|printer\s*models?|\bfits\b/i;
/** The seller's boilerplate tacked onto compatibility lists ("Please make sure your existing & mentioned toner model are same before buy new one"). */
const BOILER = /[.,;\s]*\b(please|n\.?\s?b\b)[\s\S]*$/i;
// also drops a leading "Models:" and anything glued on after "Product Specifications:" (imported text without line breaks)
const cleanCompat = v => String(v).replace(/\s*\b(product\s+specifications?|package\s+weight|product\s+type|dimensions?)\s*:[\s\S]*$/i, '').replace(/^\s*models?\s*:\s*/i, '').replace(BOILER, '').replace(/[\s,;.]+$/, '').trim();
/** "Canon Pixma G1000 Canon Pixma G2000" (no commas) is split where a printer brand starts again. */
const BRAND_START = /\s+(?=(?:HP|Canon|Epson|Brother|Samsung|Ricoh|Toshiba|Kyocera|Xerox|Sharp|Konica|Panasonic|Lexmark|Pantum|Dell)\s)/i;
/** Imported sales sentences that are not specifications: "Scan: Quickly and easily scan...", "N.B: All kinds of solutions...". */
export function isSalesNote(k, v) {
  if (COMPAT_KEY.test(k) || /warrant/i.test(k)) return false;
  const t = String(v || '').trim();
  return /^(n\.?\s?b\.?|note)$/i.test(String(k).trim()) || /^(please|quickly|all kinds)\b/i.test(t) || t.split(/\s+/).length > 12;
}

function baseSpecs(p) {
  return [['Brand', p.brand], ['Part no.', p.part], ['Technology', p.tech], ['Printing colour', p.color], ['Page yield / capacity', p.yield], ['Compatible printers', p.compat], ...(p.extra || [])]
    .filter(r => r[1] && r[1] !== '—').concat([['Warranty', !hasWarranty(p) ? 'No' : genuineClaim(p.name) ? 'Yes — 100% original product' : 'Yes']]);
}

/** All specification rows: the product's own, then the extra ones from the full record that are not already listed.
 *  Rows that repeat the product name, restate a fact under a second name, or are sales sentences are left out; the sales
 *  sentences are kept on the returned array as `rows.notes` ([key, text] pairs) so the Description tab can show them. */
export function specRows(p, full) {
  // the imported specs often repeat a row under another name ("Printing Color", "Printing Technology", "Product Warranty",
  // "Compatible Printer Model", "Duty Cycle (Yield)"): one key per fact
  const norm = k => PART_KEY.test(String(k).trim()) ? 'part' : COMPAT_KEY.test(k) ? 'compat' : /yield|capacity/i.test(k) ? 'yield'
    : String(k).toLowerCase().replace(/colou?r/g, 'colour').replace(/^(printing|product|item)\s+/, '').replace(/[^a-z]/g, '');
  const rows = [], notes = [], seen = new Set();
  const add = (k, v) => {
    if (!k || !v || v === '—') return;
    let val = String(v).trim();
    if (COMPAT_KEY.test(k)) { const m = compatModels(val); val = m.length > 1 ? m.join(', ') : cleanCompat(val); }
    if (!val) return;
    if (isSalesNote(k, val)) { if (!notes.some(n => n[1] === val)) notes.push([String(k).trim(), val]); return; }
    const n = norm(k);
    if (k !== 'Warranty' && repeatsName(k, val, p.name)) return;
    if (seen.has(n)) return;
    seen.add(n); rows.push([k, val]);
  };
  for (const [k, v] of baseSpecs(p)) add(k, v);
  for (const x of (full && full.specs) || []) add(x.name, x.value);
  rows.notes = notes;
  return rows;
}

/** The maker's part number (Part no., MPN, SKU or model number), or '' when the product has none. */
export function partNumber(p, rows = []) {
  const own = p && p.part && p.part !== '—' ? String(p.part).trim() : '';
  if (own) return own;
  const r = rows.find(([k]) => /^(part\s*(no|number|#)|mpn|sku|model\s*(no|number|#))\b/i.test(String(k).trim().replace(/\./g, ' ')));
  return r ? String(r[1]).trim() : '';
}

/** Printer models in a compatibility value: "M401a, M401dn and M425dn" becomes ['M401a', 'M401dn', 'M425dn']. */
export const compatModels = v => cleanCompat(v || '').split(/\s*(?:[,;\n]|\band\b|&)\s*/i)
  .flatMap(s => s.split(BRAND_START)).map(s => s.trim()).filter(Boolean);

/** "Quick overview" rows: [label, text, moreCount]. Part no., compatible printers (first 4 models, then "+N more"),
 *  page yield, colour, technology, then the rest; never the warranty, never a row that repeats the product name. */
export function overviewRows(p, rows, n = 6) {
  const rank = k => PART_KEY.test(String(k).trim()) ? 0 : COMPAT_KEY.test(k) ? 1 : /yield|capacity/i.test(k) ? 2 : /colou?r/i.test(k) ? 3 : /technolog/i.test(k) ? 4 : 5;
  return rows
    .filter(([k, v]) => !/warrant/i.test(k) && !PART_KEY.test(String(k).trim()) && !repeatsName(k, v, p.name)) // the part number already heads the summary
    .map((r, i) => [r, rank(r[0]), i])
    .sort((a, b) => a[1] - b[1] || a[2] - b[2])
    .slice(0, n)
    .map(([[k, v]]) => {
      if (!COMPAT_KEY.test(k)) return [k, v, 0];
      const m = compatModels(v);
      return m.length > 4 ? [k, m.slice(0, 3).join(', '), m.length - 3] : [k, m.join(', ') || v, 0];
    });
}

/** Is this a consumable (toner, ink, cartridge, drum, bottle, ribbon) rather than a machine? The category decides when it can. */
export function isConsumable(cat, name) {
  const C = /\b(toners?|inks?|cartridges?|drums?|bottles?|ribbons?)\b/i;
  const c = cat ? `${cat.id || ''} ${cat.t || ''}`.replace(/[-_]/g, ' ') : '';
  if (C.test(c)) return true;
  if (/printer|scanner|copier|projector|laptop|computer/i.test(c)) return false;
  const nm = String(name || '').replace(/\([^)]*\)/g, ' ').trim();
  return C.test(nm) && !/\b(printers?|scanners?|copiers?|photocopiers?|machines?)$/i.test(nm);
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

/** The stock line in the shop's language ('en' gives stockInfo's own text). */
export function stockText(p, stock, lang) {
  if (lang !== 'bn') return stock.text;
  return p.stock <= 0 ? 'স্টকে নেই' : stock.low ? `মাত্র ${p.stock}টি বাকি — দ্রুত অর্ডার করুন` : 'স্টকে আছে · পাঠাতে প্রস্তুত';
}

// Bangla for the fixed spec labels and group headings this file writes; keys typed in the admin stay as they are
const SPEC_BN = {
  Brand: 'ব্র্যান্ড', 'Part no.': 'পার্ট নং', Technology: 'প্রযুক্তি', 'Printing colour': 'প্রিন্টের রং', 'Page yield / capacity': 'পেজ ইল্ড / ক্ষমতা',
  'Compatible printers': 'যে প্রিন্টারে চলে', Warranty: 'ওয়ারেন্টি',
  General: 'সাধারণ', Compatibility: 'সামঞ্জস্য', 'Physical description': 'বাহ্যিক বিবরণ', 'Service & warranty': 'সার্ভিস ও ওয়ারেন্টি', 'Additional info': 'অতিরিক্ত তথ্য',
  Front: 'সামনে', 'Close-up': 'কাছ থেকে', 'Top detail': 'উপরের অংশ', 'Base detail': 'নিচের অংশ'
};
/** A fixed label (spec key, spec group, picture view) in the shop's language; anything else comes back unchanged. */
export function specLabel(k, lang) {
  if (lang !== 'bn') return k;
  const m = /^Photo (\d+)$/.exec(k);
  return m ? 'ছবি ' + m[1] : SPEC_BN[k] || k;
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

/** Specification rows in labelled groups for the table: General, Compatibility, Physical description, Service & warranty, then anything else. */
const SPEC_GROUPS = [['Compatibility', /compatib|printer models?|\bfits\b|supported (printers?|models?)/i], ['Service & warranty', /warrant|service|technical support|\bsupport\b/i], ['Physical description', /colou?r|yield|capacity|duty|pages?\b|weight|dimension|size|chip|volume/i], ['General', /brand|model|part|mpn|sku|item|category|type|product|manufacturer|technology|series/i]];
export function specGroups(rows) {
  const out = new Map([...SPEC_GROUPS.map(([g]) => [g, []]), ['Additional info', []]]);
  for (const r of rows) out.get((SPEC_GROUPS.find(([, re]) => re.test(r[0])) || ['Additional info'])[0]).push(r);
  const order = ['General', 'Compatibility', 'Physical description', 'Service & warranty', 'Additional info'];
  return order.map(g => [g, out.get(g)]).filter(([, r]) => r.length);
}
