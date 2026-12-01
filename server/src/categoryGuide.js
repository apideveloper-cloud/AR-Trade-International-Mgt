// The block under a category's products: a price list taken from the products themselves, a short "how to choose" text and links to
// related pages. GET /api/page-extra gives it to the app and the plain-HTML copy of seo.js renders the same data.
import { pool } from './db.js';
import { productPath } from './slug.js';
import { brandProducts, brandSlug, esc, taka } from './seoHelpers.js';
import { link as a, list } from './seoFallback.js';
import { catalog } from './seo/catalogue.js';
import { MIN_BRAND_PRODUCTS } from './seo/constants.js';

export const MAX_ROWS = 20;
const MIN_ROWS = 3; // fewer prices than this is not a list
const MAX_BRANDS = 5;

/** How to choose, only where it can be said without knowing the shop's terms. */
const TIPS = {
  'copier-toner': { title: 'How to find the right toner for your copier', text: "Check the code printed on your old toner cartridge, or the toner code in your copier's manual, and match it with the product name. If you are not sure, send us your copier model before you order." },
  toner: { title: 'How to find the right toner for your printer', text: "Check the code printed on your old toner cartridge, or the toner code in your printer's manual, and match it with the product name. If you are not sure, send us your printer model before you order." }
};

/** category id -> the servicing page and the category that go with it */
const RELATED = {
  toner: { service: 'printer-servicing', cat: 'printer' },
  ink: { service: 'printer-servicing', cat: 'printer' },
  printer: { service: 'printer-servicing', cat: 'toner' },
  'copier-toner': { service: 'photocopier-servicing', cat: 'copier' },
  copier: { service: 'photocopier-servicing', cat: 'copier-toner' },
  computer: { service: 'computer-servicing' },
  camera: { service: 'cctv-camera-servicing' }
};

/** The most popular priced products (the list is already in popular order), then put in name order so a model is easy to find. */
export function priceRows(products) {
  const rows = products.filter(p => Number(p.price) > 0).slice(0, MAX_ROWS).map(p => ({ name: String(p.name).replace(/\s+/g, ' ').trim(), href: productPath(p), price: Number(p.price) }));
  return rows.length < MIN_ROWS ? [] : rows.sort((x, y) => x.name.localeCompare(y.name, 'en', { numeric: true }));
}

/** Brands of this category that have a page of their own (enough products in the whole shop), the most stocked here first. */
export function brandLinks(here, all, brands) {
  const count = new Map();
  for (const p of here) {
    const s = brandSlug(p.brand);
    if (s) count.set(s, (count.get(s) || 0) + 1);
  }
  return brands.filter(b => count.has(b.slug) && brandProducts(all, b.slug).length >= MIN_BRAND_PRODUCTS)
    .sort((x, y) => count.get(y.slug) - count.get(x.slug) || x.name.localeCompare(y.name))
    .slice(0, MAX_BRANDS)
    .map(b => ({ href: '/brand/' + b.slug, text: `${b.name} products` }));
}

/** { title, note, rows, tip, links } for a visible category { id, title }; null when there is nothing to show. */
export async function categoryGuide(cat) {
  const { cats, prods } = await catalog();
  const here = prods.filter(p => p.category_id === cat.id);
  if (!here.length) return null;
  const rows = priceRows(here);
  const links = [];
  const rel = RELATED[cat.id] || {};
  if (rel.service) {
    const [[s]] = await pool.query('SELECT slug, title FROM site_pages WHERE slug = ? AND status = "Published" AND grp = "servicing" AND noindex = 0', [rel.service]);
    if (s?.slug) links.push({ href: '/services/' + s.slug, text: `${s.title} in Dhaka` });
  }
  const other = rel.cat && cats.find(c => c.id === rel.cat);
  if (other && prods.some(p => p.category_id === other.id)) links.push({ href: '/shop/' + other.id, text: other.title });
  let brands = [];
  try { [brands] = await pool.query('SELECT slug, name FROM brands WHERE hidden = 0'); } catch (e) { if (e?.code !== 'ER_NO_SUCH_TABLE') throw e; }
  links.push(...brandLinks(here, prods, brands));
  const tip = TIPS[cat.id] || null;
  if (!rows.length && !tip && !links.length) return null;
  return { title: `${cat.title} prices in Bangladesh`, note: 'Current prices on this website. Prices can change.', rows, tip, links };
}

/** The same block as plain HTML. */
export function categoryGuideHtml(g) {
  if (!g) return '';
  const table = g.rows.length
    ? `<section><h2>${esc(g.title)}</h2><table><thead><tr><th scope="col">Product</th><th scope="col">Price</th></tr></thead><tbody>${g.rows.map(r => `<tr><td>${a(r.href, r.name)}</td><td>${esc(taka(r.price))}</td></tr>`).join('')}</tbody></table><p>${esc(g.note)}</p></section>`
    : '';
  const tip = g.tip ? `<section><h2>${esc(g.tip.title)}</h2><p>${esc(g.tip.text)}</p></section>` : '';
  const links = g.links.length ? `<section><h2>Related pages</h2>${list(g.links.map(l => a(l.href, l.text)))}</section>` : '';
  return table + tip + links;
}
