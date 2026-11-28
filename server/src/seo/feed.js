// The Google Merchant Center feed built from the live catalogue: the cached document and the admin's reports.
import { pool } from '../db.js';
import { hasPicture } from '../productImages.js';
import { buildFeed } from '../merchantFeed.js';
import { readGrowth } from '../growth/siteFiles.js';
import { cache } from './cache.js';
import { catalog, siteSettings } from './catalogue.js';
import { canonicalBase, defaultBase } from './urls.js';

let feedVer = 0, reportMemo = null;
/** The admin calls this after saving the Merchant settings (growth.merchant): the feed and the report are rebuilt on the next request. */
export function bumpFeedSettings() { feedVer++; resetFeedReport(); cache.markDirty(); }
/** Forgets the kept report: the next one is built from the catalogue as it is now. */
export function resetFeedReport() { reportMemo = null; }

/** The Merchant settings; {} when they cannot be read. */
export async function merchantSettings() {
  try { return (await readGrowth())?.merchant || {}; } catch { return {}; }
}

/** The feed built from the live catalogue: { xml, items, skipped, rows, warnings }. A picture file that is missing counts as no image (the product is skipped). */
async function loadFeed(base) {
  const [rows] = await pool.query('SELECT * FROM products WHERE active = 1 ORDER BY id');
  const gal = new Map(), dim = new Map();
  try {
    for (const r of (await pool.query('SELECT product_id, path, width, height FROM product_images ORDER BY product_id, position, id'))[0]) {
      if (!dim.has(r.product_id)) dim.set(r.product_id, { w: Number(r.width) || 0, h: Number(r.height) || 0 }); // the first row of a product is its main picture
      const a = gal.get(r.product_id) || [];
      if (a.length < 10 && r.path && hasPicture(r.path)) { a.push(r.path); gal.set(r.product_id, a); }
    }
  } catch { /* no gallery table (or no width/height columns yet) */ }
  const products = rows.map(r => ({ ...r, img: hasPicture(r.img) ? r.img : '', images: gal.get(r.id) || [], img_w: dim.get(r.id)?.w || 0, img_h: dim.get(r.id)?.h || 0 }));
  const [categories] = await pool.query('SELECT id, title FROM categories WHERE hidden = 0');
  const site = await siteSettings();
  const { S } = await catalog();
  const merchant = await merchantSettings();
  return buildFeed({ base, site, settings: S, products, categories, now: new Date(), merchant });
}

/** The cached feed document ({ body, count, at, meta }). */
export function feedDoc(base, force = false) {
  return catalog().then(({ S }) => {
    const b = canonicalBase(S, base);
    return cache.get(b + '|feed|' + feedVer, async () => {
      const r = await loadFeed(b);
      return { body: r.xml, count: r.items.length, meta: { items: r.items, skipped: r.skipped, rows: r.rows, warnings: r.warnings } };
    }, force);
  });
}

/** { enabled, items, skipped:[{reason,count}], warnings:[{reason,count}], generatedAt } of the (cached) feed. */
export async function feedStatus() {
  const { S } = await catalog();
  const e = await feedDoc(defaultBase());
  return { enabled: S.flags?.merchantFeed === true, items: e.count, skipped: e.meta.skipped, warnings: e.meta.warnings || [], generatedAt: new Date(e.at).toISOString() };
}

/** The first `limit` feed items as plain objects. */
export async function feedPreview(limit = 20) {
  const e = await feedDoc(defaultBase());
  return e.meta.items.slice(0, Math.max(0, Math.floor(Number(limit)) || 0));
}

/** Fresh (not the cached feed) build, kept 60 s: { items, rows, skipped:[{reason,count,sample:[{id,name}]}], warnings:[{reason,count,sample}] }. */
export async function loadFeedReport(base = defaultBase()) {
  const { S } = await catalog();
  const b = canonicalBase(S, base);
  if (reportMemo && reportMemo.b === b && Date.now() - reportMemo.t < 60000) return reportMemo.r;
  const r = await loadFeed(b);
  const label = new Map();
  try {
    for (const [id, name] of (await pool.query('SELECT id, name FROM products WHERE active = 1'))[0].map(p => [p.id, p.name])) label.set(id, name);
  } catch { /* names are optional */ }
  const sample = pids => pids.slice(0, 5).map(id => ({ id, name: String(label.get(id) ?? '') }));
  const skipped = r.skipped.map(s => ({ ...s, sample: sample(r.rows.filter(w => !w.included && w.reason === s.reason).map(w => w.pid)) }));
  const warnings = r.warnings.map(s => ({ ...s, sample: sample(r.rows.filter(w => w.included && w.warnings.includes(s.reason)).map(w => w.pid)) }));
  const out = { items: r.items, rows: r.rows, skipped, warnings };
  reportMemo = { b, t: Date.now(), r: out };
  return out;
}

/** The items of loadFeedReport(). */
export async function loadFeedItems(base) { return (await loadFeedReport(base)).items; }
