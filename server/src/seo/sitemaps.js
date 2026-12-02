// /sitemap.xml (an index) and its child sitemaps: what goes in each, and the cached documents.
import { pool } from '../db.js';
import { published } from '../productImages.js';
import { productPath } from '../slug.js';
import { brandSlug, sitemapAllowed } from '../seoHelpers.js';
import { CHILD_SITEMAPS, imageEntry, latestDay, sitemapIndex, urlEntry, urlset } from '../seoSchema.js';
import { cache } from './cache.js';
import { catalog, contentSettings } from './catalogue.js';
import { MIN_BRAND_PRODUCTS, STATIC } from './constants.js';
import { abs, defaultBase, siteBase } from './urls.js';

const policiesOf = async () => ((await contentSettings()) || {}).policies || [];

/** (type, id, path) -> false for a page the owner set to noindex, or pointed at another canonical, in admin > SEO: a sitemap must not list it. */
async function listedBy(...types) {
  const rows = new Map();
  try {
    for (const r of (await pool.query('SELECT * FROM seo_meta WHERE entity_type IN (?)', [types]))[0]) rows.set(r.entity_type + '|' + r.entity_id, r);
  } catch (e) { if (e?.code !== 'ER_NO_SUCH_TABLE') throw e; }
  return (type, id, path) => sitemapAllowed(rows.get(type + '|' + id), path);
}

/** The About page also takes noindex from its lead page, Company profile (see pages/static.js). */
const aboutHidden = async () => !!(await pool.query("SELECT noindex FROM site_pages WHERE slug = 'company-profile' AND status = 'Published'"))[0][0]?.noindex;

// ---------- the entries of each child sitemap; lastmod is given only where a real date exists ----------
async function productEntries(base) {
  const [allProds] = await pool.query('SELECT id, name, slug, img, noindex, DATE_FORMAT(updated_at, "%Y-%m-%d") lm FROM products WHERE active = 1 ORDER BY id DESC');
  const listed = await listedBy('product');
  // no picture = not published; noindex = not offered to search engines
  const prods = published(allProds).filter(p => Number(p.noindex) !== 1 && listed('product', p.id, productPath(p)));
  const alts = new Map(); // alt text of each product's first gallery picture
  try {
    for (const r of (await pool.query('SELECT product_id, alt FROM product_images ORDER BY product_id, position, id'))[0]) if (!alts.has(r.product_id)) alts.set(r.product_id, r.alt);
  } catch { /* no alt column yet */ }
  return prods.map(p => urlEntry(base + productPath(p), '0.7', p.img ? imageEntry(abs(base, p.img), alts.get(p.id)) : '', p.lm));
}

async function brandEntries(base) {
  const count = new Map();
  for (const p of (await catalog()).prods) {
    const s = brandSlug(p.brand);
    if (s) count.set(s, (count.get(s) || 0) + 1);
  }
  let rows = [];
  try { [rows] = await pool.query('SELECT slug FROM brands WHERE hidden = 0'); } catch { rows = []; }
  const listed = await listedBy('brand');
  return rows
    .filter(b => b.slug && (count.get(b.slug) || 0) >= MIN_BRAND_PRODUCTS && listed('brand', b.slug, '/brand/' + b.slug)) // a brand with only one or two products is a thin page: not offered to search engines
    .map(b => urlEntry(base + '/brand/' + b.slug, '0.6'));
}

async function categoryEntries(base) {
  const listed = await listedBy('category');
  const stocked = new Set((await catalog()).prods.map(p => p.category_id)); // an empty category is noindex (see pages/listing.js)
  return (await pool.query('SELECT id FROM categories WHERE hidden = 0'))[0]
    .filter(c => stocked.has(c.id) && listed('category', c.id, '/shop/' + c.id))
    .map(c => urlEntry(base + '/shop/' + c.id, '0.8'));
}

async function blogEntries(base) {
  const [posts] = await pool.query('SELECT slug, DATE_FORMAT(COALESCE(updated_at, published), "%Y-%m-%d") d FROM blog_posts WHERE status = "Published" AND noindex = 0');
  const listed = await listedBy('blog');
  return posts.filter(p => listed('blog', p.slug, '/blog/' + p.slug)).map(p => urlEntry(base + '/blog/' + p.slug, '0.6', '', p.d));
}

/** The fixed pages, the servicing pages and the policies. */
async function pageEntries(base) {
  const [pages] = await pool.query('SELECT slug, DATE_FORMAT(updated_at, "%Y-%m-%d") d FROM site_pages WHERE status = "Published" AND grp = "servicing" AND noindex = 0');
  const listed = await listedBy('home', 'static', 'page');
  const hideAbout = await aboutHidden();
  const fixed = Object.keys(STATIC)
    .filter(p => !(p === '/about' && hideAbout) && listed(p === '/' ? 'home' : 'static', p === '/' ? 'home' : p.slice(1), p))
    .map(p => urlEntry(base + p, p === '/' ? '1.0' : '0.8'));
  return [
    ...fixed,
    ...pages.filter(p => listed('page', p.slug, '/services/' + p.slug)).map(p => urlEntry(base + '/services/' + p.slug, '0.7', '', p.d)),
    ...(await policiesOf()).filter(x => x.k && x.t).map(x => urlEntry(base + '/policy/' + x.k, '0.4'))
  ];
}

const KIDS = {
  '/sitemap-products.xml': productEntries,
  '/sitemap-brands.xml': brandEntries,
  '/sitemap-categories.xml': categoryEntries,
  '/sitemap-blog.xml': blogEntries,
  '/sitemap-pages.xml': pageEntries
};

// ---------- the index and the cached documents ----------
async function buildIndex(base) {
  const [[pm]] = await pool.query('SELECT DATE_FORMAT(MAX(updated_at), "%Y-%m-%d") d FROM products WHERE active = 1');
  const [[bm]] = await pool.query('SELECT DATE_FORMAT(MAX(COALESCE(updated_at, published)), "%Y-%m-%d") d FROM blog_posts WHERE status = "Published" AND noindex = 0');
  const [[gm]] = await pool.query('SELECT DATE_FORMAT(MAX(updated_at), "%Y-%m-%d") d FROM site_pages WHERE status = "Published" AND grp = "servicing" AND noindex = 0');
  const lm = { '/sitemap-products.xml': pm?.d, '/sitemap-blog.xml': bm?.d, '/sitemap-pages.xml': latestDay([gm?.d || '']) };
  return { body: sitemapIndex(base, CHILD_SITEMAPS.map(path => ({ path, lm: lm[path] || '' }))), count: CHILD_SITEMAPS.length };
}

/** One cached sitemap document ({ body, count, at }); path '/sitemap.xml' is the index. */
export function sitemapDoc(base, path, force = false) {
  return cache.get(base + path, async () => {
    if (path === '/sitemap.xml') return buildIndex(base);
    const entries = await KIDS[path](base);
    return { body: urlset(entries), count: entries.length };
  }, force);
}

const COUNT_KEY = { products: '/sitemap-products.xml', categories: '/sitemap-categories.xml', blog: '/sitemap-blog.xml', pages: '/sitemap-pages.xml', brands: '/sitemap-brands.xml' };
export const SITEMAP_PATHS = ['/sitemap.xml', ...CHILD_SITEMAPS];

/** Forces a rebuild of the index and every child sitemap; returns the status. */
export async function rebuildSitemaps() {
  const base = await siteBase(defaultBase());
  await Promise.all(SITEMAP_PATHS.map(p => sitemapDoc(base, p, true)));
  return sitemapStatus();
}

/** Every public page address listed in the child sitemaps (absolute, unique, no image entries): what IndexNow "submit all" sends. */
export async function sitemapUrls() {
  const base = await siteBase(defaultBase());
  const docs = await Promise.all(CHILD_SITEMAPS.map(p => sitemapDoc(base, p)));
  const out = new Set();
  for (const d of docs) for (const m of String(d.body || '').matchAll(/<loc>([^<]+)<\/loc>/g)) out.add(m[1].replace(/&amp;/g, '&'));
  return [...out];
}

/** { generatedAt (ISO | null), dirty, ttlMs, counts }. Builds once when nothing was built yet so the counts are real. */
export async function sitemapStatus() {
  const base = await siteBase(defaultBase());
  const missing = SITEMAP_PATHS.filter(p => !cache.peek(base + p)); // never built since the server started: build it once so the counts are real (a dirty one keeps its last known count)
  if (missing.length) await Promise.all(missing.map(p => sitemapDoc(base, p)));
  const es = SITEMAP_PATHS.map(p => cache.peek(base + p));
  const at = Math.max(0, ...es.map(e => e?.at || 0));
  const counts = {};
  for (const [k, p] of Object.entries(COUNT_KEY)) counts[k] = cache.peek(base + p)?.count || 0;
  return { generatedAt: at ? new Date(at).toISOString() : null, dirty: SITEMAP_PATHS.some(p => !cache.isValid(base + p)), ttlMs: cache.ttlMs, counts };
}
