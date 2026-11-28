// Addresses of the old website that still appear in search results and links. Looked up only for a request that would otherwise be a 404,
// so a real page or a redirect made in the admin always wins.
import { hasPicture } from './productImages.js';

const FIXED = {
  '/printer-servicing': '/services/printer-servicing',
  '/photocopier-servicing': '/services/photocopier-servicing',
  '/computer-servicing': '/services/computer-servicing',
  '/cctv-camera-servicing': '/services/cctv-camera-servicing',
  '/privacy-policy': '/policy/privacy',
  '/buy-photocopier-toner-with-best-price-in-bangladesh': '/shop/copier-toner',
  '/about-us': '/about',
  '/contact-us': '/contact'
};
/** The old site's pages that have a page of the same name today (it also lived under /wp). */
const WP_SAME = new Set(['/shop', '/blog', '/services', '/about', '/contact', '/faq', '/offers', '/careers']);

/** The last part of an address, decoded, lower case, without a trailing slash. */
const lastPart = u => {
  const s = String(u || '').split(/[?#]/)[0].replace(/\/+$/, '');
  const part = s.slice(s.lastIndexOf('/') + 1);
  try { return decodeURIComponent(part).toLowerCase(); } catch { return part.toLowerCase(); }
};

// ---------- old product addresses ----------
// products.source_url keeps the address each product had on the old website, so the match is exact. It is never made by similar names:
// that would send "HP 37A" to "HP 26A". The index is built from the table at most every 10 minutes (bots ask for many such addresses).
const KEEP_MS = 600000;
let indexes = new WeakMap(); // per database handle
export function resetLegacyIndex() { indexes = new WeakMap(); }

async function buildIndex(db, picture) {
  const [rows] = await db.query('SELECT id, slug, img, active, merged_into, source_url FROM products');
  const byId = new Map(rows.map(p => [p.id, p]));
  const live = p => !!p && !!p.active && !!p.slug && picture(p.img);
  const map = new Map(); // old name -> the live products it may lead to
  for (const p of rows) {
    if (!/\/product\//i.test(p.source_url || '')) continue;
    const target = live(p) ? p : live(byId.get(p.merged_into)) ? byId.get(p.merged_into) : null; // a removed duplicate leads to the listing that was kept
    const key = lastPart(p.source_url);
    if (!map.has(key)) map.set(key, new Set());
    if (target) map.get(key).add(target.slug);
  }
  return map;
}
async function oldProduct(name, db, picture) {
  let kept = indexes.get(db);
  if (!kept || Date.now() - kept.at >= KEEP_MS) {
    kept = { at: Date.now(), map: buildIndex(db, picture) }; // the promise is kept, so callers arriving together share one read
    indexes.set(db, kept);
    kept.map.catch(() => indexes.delete(db));
  }
  const hit = (await kept.map).get(name);
  return hit?.size === 1 ? encodeURI('/product/' + [...hit][0]) : null; // two possible products: no guess
}

// ---------- old category addresses ----------
// the old category names were long ("all-inkjet-printer-price-in-bangladesh"): the words say which of today's categories it was. Order matters.
const CATEGORY_WORDS = [
  ['copier-toner', w => w.has('toner') && (w.has('copier') || w.has('photocopier'))],
  ['toner', w => w.has('toner')],
  ['parts', w => ['parts', 'spare', 'drum', 'roller', 'fuser', 'developer'].some(x => w.has(x))],
  ['ink', w => w.has('ink')],
  ['copier', w => ['copier', 'copiers', 'photocopier', 'photocopiers'].some(x => w.has(x))],
  ['printer', w => w.has('printer') || w.has('printers')],
  ['scanner', w => w.has('scanner') || w.has('scanners')],
  ['camera', w => ['camera', 'cameras', 'cctv'].some(x => w.has(x))],
  ['computer', w => ['computer', 'computers', 'laptop', 'laptops', 'monitor', 'monitors'].some(x => w.has(x))]
];
export const categoryByWords = name => { const w = new Set(String(name || '').split('-')); return CATEGORY_WORDS.find(([, test]) => test(w))?.[0] || ''; };

async function oldCategory(path, db) {
  const [rows] = await db.query('SELECT id FROM categories WHERE hidden = 0');
  const shown = new Set(rows.map(c => String(c.id)));
  const parts = path.split('/').filter(Boolean).reverse(); // the most precise name is the last one
  const id = parts.find(x => shown.has(x)) || parts.map(categoryByWords).find(x => x && shown.has(x));
  return id ? '/shop/' + encodeURIComponent(id) : '/shop';
}

/** The new address of an old one, or null. `p` is the decoded path without a trailing slash. `db` is only asked for the patterns that need it. */
export async function legacyTarget(p, db, { picture = hasPicture } = {}) {
  let s = String(p || '').toLowerCase();
  const wp = /^\/wp(\/|$)/.test(s);
  if (wp) { s = s.slice(3); if (!s) return '/'; }
  // the old site's feed of a page, and its page 2, 3 ... lead where the page itself leads
  const whole = s;
  s = s.replace(/\/feed$/, '').replace(/\/page\/\d+$/, '');
  if (!s) return null;
  if ((wp || s !== whole) && WP_SAME.has(s)) return s; // without /wp or an ending to drop, the address is today's own page: never redirected to itself
  if (Object.hasOwn(FIXED, s)) return FIXED[s];
  if (/^\/faq_cat(\/|$)/.test(s)) return '/faq';
  let r;
  // the old product pages also linked to "<product>/contact-us"
  if ((r = s.match(/^\/product\/([^/]+)(?:\/contact-us)?$/))) return oldProduct(r[1], db, picture);
  if ((r = s.match(/^\/product-tag\/([^/]+)$/))) {
    const words = r[1].split('-').filter(Boolean);
    // a short tag is a model number ("312a") and works as a search; a long marketing phrase finds nothing, so it goes to its category
    return words.length <= 3 ? '/shop?q=' + encodeURIComponent(words.join(' ')) : oldCategory(r[1], db);
  }
  if ((r = s.match(/^\/product-category\/(.+)$/))) return oldCategory(r[1], db);
  // the old site kept blog articles and servicing pages at the root: /<slug>
  if ((r = s.match(/^\/([^/.]+)$/))) {
    const [posts] = await db.query('SELECT slug FROM blog_posts WHERE slug = ? AND status = "Published"', [r[1]]);
    if (posts.length) return encodeURI('/blog/' + posts[0].slug);
    const [pages] = await db.query('SELECT slug FROM site_pages WHERE slug = ? AND status = "Published" AND grp = "servicing"', [r[1]]);
    if (pages.length) return encodeURI('/services/' + pages[0].slug);
  }
  return null;
}
