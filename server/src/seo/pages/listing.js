// A category, brand or all-products page: the products of the requested page, canonical, prev/next, structured data and the plain-HTML copy.
import { pool } from '../../db.js';
import { productPath } from '../../slug.js';
import { seoMeta } from '../../seoStore.js';
import { guideOf, introOf } from '../../pageExtra.js';
import { categoryGuideHtml } from '../../categoryGuide.js';
import { NAME, PER_PAGE, SHORT, applySeoMeta, brandProducts, brandSlug, breadcrumbLd, collectionLd, endStop, listTitle, pageUrl, pagedTitle, pagesOf, parsePage, sentenceClip } from '../../seoHelpers.js';
import { link, linkBlock, listFallback } from '../../seoFallback.js';
import { isVariantQuery } from '../../seoSchema.js';
import { MIN_BRAND_PRODUCTS, STATIC } from '../constants.js';

/** ?page=1 (or a bad number) has one address, the plain one: where to send the visitor, keeping the other parameters. */
function plainAddress(p, query) {
  const rest = new URLSearchParams(Object.entries(query).filter(([k]) => k !== 'page').flatMap(([k, v]) => [].concat(v).map(x => [k, String(x)]))).toString();
  return p + (rest ? '?' + rest : '');
}

/** The owner's template title for this category / brand when there is one, else the built-in title. */
function titleOf({ tpl }, { cat, brand, type, heading, page }) {
  const ent = brand || cat;
  const custom = ent ? tpl(type, 'title', ent, 60, !!brand) : '';
  if (custom) return pagedTitle(custom, page);
  let choices = [STATIC['/shop'][0], `Shop All Products | ${SHORT}`];
  if (ent) {
    const name = brand ? brand.name : cat.title;
    choices = [`${name} Price in Bangladesh | ${SHORT}`, `${name} | ${SHORT}`];
  }
  return listTitle(page, choices, heading === 'All products' ? 'All Products' : heading);
}

/** The built-in text plus the longest invitation to act that still fits a search result (160 characters). */
const ACTIONS = ['Order online or call AR Trade International today.', 'Order online or call us today.'];
const withAction = text => { const more = ACTIONS.find(a => text.length + 1 + a.length <= 160); return more ? `${text} ${more}` : text; };

export function descriptionOf({ tpl }, { cat, brand, type, about, page, pages }) {
  const ent = brand || cat;
  let intro = STATIC['/shop'][1];
  const sentence = name => `Buy ${name} online in Bangladesh. ${endStop(about)} Best prices and fast delivery in Dhaka.`.replace(/\s+/g, ' ');
  if (brand) intro = sentence(`${brand.name} products`);
  else if (cat) intro = sentence(cat.title.toLowerCase());
  const custom = ent ? tpl(type, 'description', ent, 155, !!brand) : '';
  // the invitation is chosen after "Page 2 of 9." is in front, so a later page never ends in the middle of it
  let text = (page > 1 ? `Page ${page} of ${pages}. ` : '') + (custom || intro).replace(/\s+/g, ' ').trim();
  if (!custom && ent) text = withAction(text);
  return text.length <= 160 ? text : sentenceClip(text, 160);
}

/** { m, status? } for the requested page of the list, or { redirect }. */
function listing(ctx, cat, brand, meta = {}, brandLinks = [], guide = null) {
  const { base, p, query, site, cats, prods, S, faqOf } = ctx;
  const path = cat || brand ? p : '/shop';
  const { page, bad } = parsePage(query.page);
  if ('page' in query && (bad || page === 1)) return { redirect: plainAddress(p, query) };

  const rows = brand ? brandProducts(prods, brand.slug) : cat ? prods.filter(x => x.category_id === cat.id) : prods;
  const pages = pagesOf(rows.length), offset = (page - 1) * PER_PAGE;
  if (page > pages) return { status: 404, m: { path: p, title: 'Page not found | ' + NAME, desc: STATIC['/'][1], noindex: true } };
  const slice = rows.slice(offset, offset + PER_PAGE);

  // search results and ?sort= ?view= ?order= variants are not pages to rank: noindex, but their links may be followed; canonical stays the clean URL
  const variant = (!!(query.q || query.new) && S.robots?.noindexSearch !== false) || (isVariantQuery(query) && S.robots?.noindexFilters !== false);
  const noindex = variant || (!!brand && rows.length < MIN_BRAND_PRODUCTS) || (!!cat && (!rows.length || !!cat.hidden)); // a hidden category is not in the sitemap either
  const type = brand ? 'brand' : 'category';
  const heading = brand ? brand.name : cat ? cat.title : 'All products';
  const title = titleOf(ctx, { cat, brand, type, heading, page });
  const about = cat?.hidden ? '' : introOf(brand || cat); // the same text GET /api/page-extra gives
  const desc = descriptionOf(ctx, { cat, brand, type, about, page, pages });
  const url = base + pageUrl(path, page);
  const trail = brand ? [['Home', '/'], [brand.name]] : cat ? [['Home', '/'], ['Shop', '/shop'], [cat.title]] : [['Home', '/'], ['Shop']];
  const fq = page === 1 && !variant && !cat?.hidden ? faqOf(meta) : faqOf({});
  const guideHtml = page === 1 && !variant ? categoryGuideHtml(guide) : ''; // under the first, unfiltered page only, as in the app
  const use = page > 1 ? { ...meta, meta_title: null, meta_description: null } : meta; // a hand-written title / description is for the first page only

  const ld = variant ? undefined : [
    collectionLd({ name: heading, url, description: desc, total: rows.length, offset, items: slice.map(x => ({ name: x.name, url: base + productPath(x) })) }),
    breadcrumbLd(trail.map(([n, h]) => [n, base + (h || path)])),
    ...(fq.ld ? [fq.ld] : [])
  ];
  return {
    m: applySeoMeta({
      listImage: slice[0]?.img || undefined, path: pageUrl(path, page), title, desc, noindex, follow: noindex, canonical: variant ? url : undefined,
      preload: slice[0]?.img || undefined, image: brand?.logo || undefined,
      prev: page > 1 ? base + pageUrl(path, page - 1) : undefined, next: page < pages ? base + pageUrl(path, page + 1) : undefined,
      ld,
      fallback: listFallback({ title: heading, intro: about, trail, rows: slice, page, pages, path, cats, site, extra: guideHtml + fq.html + linkBlock('Shop by brand', brandLinks) })
    }, use)
  };
}

/** /shop/<id>; null when there is no such category. */
export async function categoryPage(ctx, id) {
  const [[x]] = await pool.query('SELECT id, title, description, hidden FROM categories WHERE id = ?', [id]);
  if (!x) return null;
  return listing(ctx, x, null, await seoMeta('category', x.id), [], x.hidden ? null : await guideOf(x));
}

/** /brand/<slug>; null when there is no visible brand of that name. */
export async function brandPage(ctx, slug) {
  let b;
  try { [[b]] = await pool.query('SELECT slug, name, description, logo, hidden FROM brands WHERE slug = ?', [slug]); } catch { b = undefined; } // no brands table yet: no brand pages
  return b && !b.hidden && b.slug ? listing(ctx, null, b, await seoMeta('brand', b.slug)) : null;
}

/** /shop and /shop/all, with links to the brands that have enough products. */
export async function shopPage(ctx) {
  let brands = [];
  try { [brands] = await pool.query('SELECT slug, name FROM brands WHERE hidden = 0 ORDER BY name'); } catch { /* no brands table yet */ }
  const stocked = new Map();
  for (const x of ctx.prods) {
    const s = brandSlug(x.brand);
    if (s) stocked.set(s, (stocked.get(s) || 0) + 1);
  }
  const brandLinks = brands.filter(b => (stocked.get(b.slug) || 0) >= MIN_BRAND_PRODUCTS).map(b => link('/brand/' + b.slug, b.name));
  return listing(ctx, null, null, await seoMeta('static', 'shop'), brandLinks);
}
