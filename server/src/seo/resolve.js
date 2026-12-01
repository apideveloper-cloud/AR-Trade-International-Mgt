// Which page a URL is, and everything its head needs: one resolver per page type (./pages), plus what is common to all of them.
import { pool } from '../db.js';
import { NAME, fillContent, parseFaq } from '../seoHelpers.js';
import { faqDl, notFoundFallback } from '../seoFallback.js';
import { faqLd } from '../seoSchema.js';
import { templateText } from '../seoTemplate.js';
import { catalog, contentSettings, siteSettings } from './catalogue.js';
import { PRIVATE, SHARE_IMAGE, STATIC } from './constants.js';
import { headFields } from './head.js';
import { blogPage } from './pages/blog.js';
import { brandPage, categoryPage, shopPage } from './pages/listing.js';
import { productPage } from './pages/product.js';
import { servicePage } from './pages/service.js';
import { policyPage, staticPage } from './pages/static.js';
import { dec, siteBase } from './urls.js';

/** The questions an admin saved for a page: the list, its FAQ block and its plain-HTML copy. */
const faqOf = meta => {
  const f = parseFaq(meta?.faq);
  return { f, ld: f.length ? faqLd(f) : null, html: faqDl(f) };
};

/** The result of the resolver that matches the path ({ m, status? } or { redirect }), or null when no page of the site matches. */
function pageFor(ctx) {
  const { p } = ctx;
  let r;
  if ((r = p.match(/^\/product\/([^/]+)$/))) return productPage(ctx, r[1]);
  if ((r = p.match(/^\/blog\/([^/]+)$/))) return blogPage(ctx, dec(r[1]));
  if ((r = p.match(/^\/services\/([^/]+)$/))) return servicePage(ctx, dec(r[1]));
  if ((r = p.match(/^\/shop\/([^/]+)$/)) && r[1] !== 'all') return categoryPage(ctx, r[1]);
  if ((r = p.match(/^\/brand\/([^/]+)$/))) return brandPage(ctx, dec(r[1]));
  if (p === '/shop' || p === '/shop/all') return shopPage(ctx);
  if (STATIC[p]) return staticPage(ctx);
  if ((r = p.match(/^\/policy\/([^/]+)$/))) return policyPage(ctx, dec(r[1]));
  return null;
}

/** A path no resolver took: the app's own pages (cart, account, one job) answer 200 noindex, anything else is a 404. */
async function otherPage(p) {
  // a page that does not exist must answer 404, not 200 (Google treats a 200 "not found" page as a soft 404)
  let exists = p === '/' || PRIVATE.test(p), r;
  if (!exists && (r = p.match(/^\/careers\/([^/]+)$/))) exists = !!(await pool.query('SELECT 1 FROM jobs WHERE id = ?', [dec(r[1])]))[0].length;
  const status = exists ? 200 : 404;
  return { status, m: { path: p, title: status === 404 ? 'Page not found | ' + NAME : NAME, desc: STATIC['/'][1], noindex: status === 404 || PRIVATE.test(p) || p !== '/' } };
}

/** Everything the page head needs for one URL (shared by the request handler and previewMeta). Writes nothing.
 *  Returns { m, status } or { redirect } (a 301 target the handler follows). */
export async function resolveMeta({ base, p, query, qs }) {
  const site = await siteSettings();
  const { cats, prods, S } = await catalog();
  // storefront content (FAQs, policies, social links, hero slides); its FAQ and policy texts carry {phone}-style tokens
  const content = fillContent(await contentSettings(), site);
  // tpl: a text made from a template the owner changed in the SEO settings (an untouched default gives '' so the built-in text is used)
  const ctx = { base, p, query, qs, site, cats, prods, S, content, tpl: templateText(S), faqOf };

  let found = await pageFor(ctx);
  if (found?.redirect) return { redirect: found.redirect };
  if (!found) found = await otherPage(p);
  else if (PRIVATE.test(p)) found.m.noindex = true;

  const { m } = found, status = found.status || 200;
  if (status === 404 && !m.fallback) { m.fallback = notFoundFallback({ cats, site }); m.noindex = true; m.follow = false; } // keep 404 + noindex,nofollow, but give crawlers and people real links

  // a page with no picture of its own is shared with the picture set in the SEO settings, else a listing's first product, else the logo
  if (status === 200 && !m.image && !m.ogImage) m.image = S?.general?.defaultOgImage || m.listImage || SHARE_IMAGE;
  m.verification = S.verification;
  return { m, status };
}

/** What the live handler would put in the head for a URL (admin "preview"). Same resolution as a real request; writes nothing,
 *  counts no hit and follows no redirect (a URL that would be redirected by the page rules answers status 301 plus `redirect`). */
export async function previewMeta(pathname, query = {}) {
  const base = await siteBase(process.env.SITE_URL || '');
  const p = String(pathname || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const qs = new URLSearchParams(Object.entries(query || {}).flatMap(([k, v]) => [].concat(v).map(x => [k, String(x)]))).toString();
  const R = await resolveMeta({ base, p, query: query || {}, qs: qs ? '?' + qs : '' });
  if (R.redirect) return { status: 301, redirect: R.redirect, title: '', description: '', canonical: '', robots: '', og: { title: '', description: '', image: '' }, twitter: { title: '', description: '' }, ld: [] };
  return { status: R.status, ...headFields(base, R.m), ld: R.m.ld || [] };
}
