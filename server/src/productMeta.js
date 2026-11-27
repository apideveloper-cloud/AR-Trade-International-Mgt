// The <title> and meta description of a product page, resolved in ONE place: the HTML head (seo.js) and GET /api/products/:id
// (which the app writes into the head after a client-side navigation) must say the same thing.
import { pool } from './db.js';
import { parseJson } from './util.js';
import { applySeoMeta, clip, isAutoDesc, isAutoTitle, productDescription, productTitle } from './seoHelpers.js';
import { templateText } from './seoTemplate.js';
import { loadSeoSettings, seoMeta } from './seoStore.js';

/**
 * Order: hand-written value, then a changed template, then the built-in text; a seo_meta row wins over all of them.
 * x = products row, category = its title, twins = other active products with the same name, site / S = site and SEO settings, meta = seo_meta row.
 */
export function productHead({ x, category, twins = 0, site = {}, S = {}, meta = {} }) {
  const priced = x.price > 0;
  const label = Number(twins) > 0 ? `${x.name} (${x.sku || x.id})` : x.name; // the same item listed twice must not share a title
  const pv = { ...x, name: label, label, priced, category };
  const tpl = templateText(S);
  const title = (isAutoTitle(x.meta_title) ? '' : x.meta_title) || tpl('product', 'title', pv, 60) || productTitle(label, priced);
  const desc = (isAutoDesc(x.meta_desc) ? '' : x.meta_desc) || tpl('product', 'description', pv, 155) || productDescription({ name: label, price: x.price, cod: site?.payments?.COD !== false });
  const m = applySeoMeta({ title, desc }, meta);
  return { title: m.title, desc: clip(m.desc, 160) };
}

/** How many other active products carry the same name. */
export async function sameNameCount(x) {
  const [[r]] = await pool.query('SELECT COUNT(*) n FROM products WHERE active = 1 AND name = ? AND id <> ?', [x.name, x.id]);
  return Number(r?.n) || 0;
}

/** productHead() for a products row, reading everything it needs (the API route; seo.js already holds most of it). */
export async function loadProductHead(x) {
  const [[[cat]], twins, [[siteRow]], S, meta] = await Promise.all([
    pool.query('SELECT title FROM categories WHERE id = ?', [x.category_id]), sameNameCount(x),
    pool.query('SELECT v FROM settings WHERE k = "site"'), loadSeoSettings(), seoMeta('product', x.id)
  ]);
  return productHead({ x, category: cat?.title, twins, site: parseJson(siteRow?.v) || {}, S, meta });
}
