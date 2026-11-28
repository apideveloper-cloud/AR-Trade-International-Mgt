// The catalogue the plain-HTML pages, the sitemaps and the feed read (shared, kept for a short time) and the two settings rows they need.
import { pool } from '../db.js';
import { parseJson } from '../util.js';
import { published } from '../productImages.js';
import { loadSeoSettings } from '../seoStore.js';
import { ensureBrands } from '../brands.js';

const empty = () => ({ t: 0, cats: [], prods: [], S: {} });
/** Categories and published products for the plain-HTML pages. Kept for 30 seconds: crawlers ask for many pages in a row. */
let memo = empty();
let loading = null, brandsAt = 0;

async function readCatalog() {
  // a brand first seen after start-up gets its row (and so its page) here, at most every 10 minutes; adds only, and never fails the request
  if (Date.now() - brandsAt >= 600000) {
    brandsAt = Date.now();
    await ensureBrands(pool).catch(e => console.error('Brands were not refreshed:', e.message));
  }
  const [cats] = await pool.query('SELECT id, title, description FROM categories WHERE hidden = 0 ORDER BY sort_order');
  const [rows] = await pool.query('SELECT id, category_id, name, slug, img, price, stock, popular, brand FROM products WHERE active = 1 ORDER BY popular DESC, id DESC');
  return { t: Date.now(), cats, prods: published(rows), S: await loadSeoSettings() };
}

/** Callers that arrive while it is being read share that one read; a read that resetCatalogue() overtook is not kept. */
export function catalog() {
  if (Date.now() - memo.t < 30000) return Promise.resolve(memo);
  if (!loading) {
    const p = readCatalog().then(r => { if (loading === p) memo = r; return r; }).finally(() => { if (loading === p) loading = null; });
    loading = p;
  }
  return loading;
}

export function resetCatalogue() {
  memo = empty();
  loading = null;
}

/** The "site" settings row (phone, address, delivery charges ...); {} when it was never saved. */
export const siteSettings = async () => parseJson((await pool.query('SELECT v FROM settings WHERE k = "site"'))[0][0]?.v) || {};
/** The raw storefront content row (FAQs, policies, social links, hero slides); undefined when it was never saved. */
export const contentSettings = async () => parseJson((await pool.query('SELECT v FROM settings WHERE k = "content"'))[0][0]?.v);
