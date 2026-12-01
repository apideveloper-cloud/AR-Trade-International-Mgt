// The intro text and the questions and answers of a category, brand or static page. GET /api/page-extra gives them to the app;
// the plain-HTML copy of seo.js shows the same ones.
import { pool } from './db.js';
import { parseFaq, plain } from './seoHelpers.js';
import { seoMeta } from './seoStore.js';
import { categoryGuide } from './categoryGuide.js';

/** A category / brand description as the plain text both the app and the plain-HTML copy show. */
export const introOf = row => plain(row?.description);

/** Static pages whose seo_meta questions are shown. Not 'faq': that page shows the questions of the storefront settings instead. */
const STATIC_IDS = ['home', 'shop', 'services', 'about', 'contact', 'offers', 'blog', 'careers'];
const none = () => ({ intro: '', faq: [] });

/** The price list and links under a category (categoryGuide.js). A failure there must not take the intro and questions with it. */
export const guideOf = cat => categoryGuide(cat).catch(e => { console.error('category guide failed:', e.message); return null; });

/** { intro, faq: [{q,a}], guide? }; anything unknown or hidden is empty. */
export async function pageExtra(type, id) {
  if (typeof id !== 'string' || !id || id.length > 80) return none();
  if (type === 'static') {
    if (!STATIC_IDS.includes(id)) return none();
    return { intro: '', faq: parseFaq((await seoMeta(id === 'home' ? 'home' : 'static', id)).faq) };
  }
  if (type !== 'category' && type !== 'brand') return none();
  let row;
  try { [[row]] = await pool.query(type === 'brand' ? 'SELECT slug AS id, description, hidden FROM brands WHERE slug = ?' : 'SELECT id, title, description, hidden FROM categories WHERE id = ?', [id]); }
  catch (e) { if (e?.code !== 'ER_NO_SUCH_TABLE') throw e; }
  if (!row || row.hidden) return none();
  const extra = { intro: introOf(row), faq: parseFaq((await seoMeta(type, row.id)).faq) };
  const guide = type === 'category' ? await guideOf(row) : null;
  return guide ? { ...extra, guide } : extra;
}
