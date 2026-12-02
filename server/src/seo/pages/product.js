// /product/<slug>: finding the product (or where its old address went), its structured data and its head.
import { pool } from '../../db.js';
import { hasPicture } from '../../productImages.js';
import { legacySlug, productIdOf, productPath, productSlug } from '../../slug.js';
import { mergeDelivery } from '../../delivery.js';
import { seoMeta } from '../../seoStore.js';
import { productHead, sameNameCount } from '../../productMeta.js';
import { cleanImported } from '../../importedText.js';
import { NAME, applyProductOverrides, applySeoMeta, availabilityOf, brandSlug, clip, conditionOf, plain, validUntil } from '../../seoHelpers.js';
import { productFallback } from '../../seoFallback.js';
import { aggregateLd, imageLd, offerExtras, productExtras, productVideoLd, reviewsLd } from '../../seoSchema.js';
import { abs } from '../urls.js';

const money = v => (v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)) ? String(Number(v)) : null);
/** Offers stay valid to the end of the year (Google asks for priceValidUntil); in December the next year is used. */
const priceUntil = () => { const d = new Date(); return `${d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear()}-12-31`; };

/** The product shown at this address (x), and for an old or removed address the product it belonged to (old). */
async function findProduct(slug) {
  // the stored words-only address; the old ones (/product/21554, /product/hp-230a-toner-21554) are looked up by their id and sent to it
  let [[x]] = await pool.query('SELECT * FROM products WHERE slug = ? AND active = 1', [slug]);
  if (x && !hasPicture(x.img)) x = undefined; // not published without a picture: the page is a 404 until one is added
  let old = null;
  if (!x && productIdOf(slug)) {
    [[old]] = await pool.query('SELECT * FROM products WHERE id = ?', [productIdOf(slug)]);
    // only an address that really was this product's: the bare id, its old keyword form, or one starting with the same first word (the name was edited since)
    if (old && !(slug === String(old.id) || slug === legacySlug(old) || slug.split('-')[0] === productSlug(old.name).split('-')[0])) old = null;
    if (old?.active && hasPicture(old.img)) x = old; // a product without a picture is a 404 at its own address too: no redirect to it
  }
  if (!x && !old) [[old]] = await pool.query('SELECT * FROM products WHERE slug = ? AND active = 0', [slug]); // a removed duplicate's own words-only address
  return { x, old };
}

/** A product that was removed as a duplicate of another listing sends its old address to the one that stays
 *  (merged_into names the kept listing when the two had different names; otherwise the same name finds it). */
async function keptTwin(old) {
  const [[twin]] = await pool.query('SELECT k.id, k.name, k.slug, k.img FROM products k WHERE k.active = 1 AND (k.id = ? OR LOWER(TRIM(k.name)) = LOWER(TRIM(?))) ORDER BY k.id = ? DESC, k.price > 0 DESC, k.id LIMIT 1', [old.merged_into || 0, old.name, old.merged_into || 0]);
  return twin && hasPicture(twin.img) && twin.id !== old.id ? twin : undefined; // never a redirect to a page that answers 404 (no picture) or to the address itself
}

/** The gallery, approved-review figures, category, visible brand page and admin SEO row of a product. */
async function productParts(x) {
  let gal;
  try { [gal] = await pool.query('SELECT path, alt FROM product_images WHERE product_id = ? ORDER BY position, id LIMIT 6', [x.id]); }
  catch { [gal] = await pool.query('SELECT path FROM product_images WHERE product_id = ? ORDER BY position, id LIMIT 6', [x.id]); } // no alt column yet
  const [[rv]] = await pool.query('SELECT COUNT(*) n, AVG(rating) a FROM reviews WHERE product_id = ? AND status = "Approved"', [x.id]);
  const [[cat]] = (await pool.query('SELECT title FROM categories WHERE id = ?', [x.category_id]));
  let brandPage = ''; // the brand page the plain-HTML copy links to, when there is a visible one
  const bs = brandSlug(x.brand);
  if (bs) {
    try { brandPage = (await pool.query('SELECT slug FROM brands WHERE slug = ? AND hidden = 0', [bs]))[0][0]?.slug || ''; } catch { /* no brands table yet */ }
  }
  const meta = await seoMeta('product', x.id);
  return { gal, rv, cat, brandPage, meta };
}

/** Delivery charges come from the site settings: Dhaka is free within freeKm of the office, then priced by distance (the cheapest tier is listed);
 *  the rest of Bangladesh is outsideFee; nothing is guessed when they are not set. */
function shippingDetails(site) {
  const dlv = mergeDelivery(site.delivery);
  return [['Dhaka', Math.min(...dlv.tiers.map(t => t.fee).concat(dlv.maxFee))], [null, site.outsideFee]]
    .filter(([, f]) => money(f) !== null)
    .map(([region, f]) => ({
      '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: money(f), currency: 'BDT' },
      shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'BD', addressRegion: region || undefined }
    }));
}

function offerLd(x, url, site) {
  const offer = {
    '@type': 'Offer', url, priceCurrency: 'BDT', price: String(x.price), priceValidUntil: validUntil(x.sale_ends, priceUntil()), itemCondition: conditionOf(x.item_condition),
    availability: availabilityOf(x), seller: { '@type': 'Organization', name: NAME }
  };
  Object.assign(offer, offerExtras(x, x.price, { vatShown: true })); // the product page shows "Prices include VAT"
  const ship = shippingDetails(site);
  if (ship.length) offer.shippingDetails = ship;
  return offer;
}

/** The Product block (JSON-LD), with the offer and the approved reviews when there are any. */
async function productBlock({ base, site }, x, { items, url, cat, rv, meta }) {
  const prod = {
    '@context': 'https://schema.org', '@type': 'Product', name: x.name, image: imageLd(base, items), sku: x.sku || String(x.id), mpn: x.part || undefined, ...productExtras(x), category: cat?.title,
    description: clip(plain(cleanImported(x.short_desc)) || plain(cleanImported(x.description)) || cleanImported(x.meta_desc) || x.name, 500), brand: x.brand ? { '@type': 'Brand', name: x.brand } : undefined, url
  };
  if (x.price > 0) prod.offers = offerLd(x, url, site);
  if (rv.n > 0) {
    prod.aggregateRating = aggregateLd(rv.n, rv.a);
    const [rvs] = await pool.query('SELECT name, rating, title, body, created_at FROM reviews WHERE product_id = ? AND status = "Approved" ORDER BY created_at DESC, id DESC LIMIT 10', [x.id]);
    const list = reviewsLd(rvs, 10);
    if (list.length) prod.review = list;
  }
  applyProductOverrides(prod, meta.schema_overrides); // only brand, mpn, gtin13, color, model, validated
  return prod;
}

const crumbsLd = (base, x, cat, url) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: base + '/' },
    { '@type': 'ListItem', position: 2, name: cat?.title || 'Shop', item: `${base}/shop/${x.category_id}` },
    { '@type': 'ListItem', position: 3, name: x.name, item: url }
  ]
});

/** { m, status? } of a product address, or { redirect } to the address the product has now. */
export async function productPage(ctx, slug) {
  const { base, p, qs, site, cats, prods, S, faqOf } = ctx;
  const { x, old } = await findProduct(slug);
  if (x && productPath(x) !== p) return { redirect: encodeURI(productPath(x)) + qs };
  if (!x && old) {
    const twin = await keptTwin(old);
    if (twin) return { redirect: encodeURI(productPath(twin)) + qs };
  }
  if (!x) return { status: 404, m: { path: p, title: 'Product not found | ' + NAME, desc: 'This product is no longer available.', noindex: true } };

  const { gal, rv, cat, brandPage, meta } = await productParts(x);
  const fq = faqOf(meta);
  const items = (gal.length ? gal : [{ path: x.img }]).filter(g => g.path);
  const imgs = items.map(g => abs(base, g.path));
  const imgAlt = String(items[0]?.alt || '').trim();
  const url = base + productPath(x);
  const prod = await productBlock(ctx, x, { items, url, cat, rv, meta });
  const crumbs = crumbsLd(base, x, cat, url);
  // the same resolution GET /api/products/:id gives the app (productMeta.js)
  const { title, desc } = productHead({ x, category: cat?.title, twins: await sameNameCount(x), site, S, meta });
  // with no price, review or rating Google rejects a Product block, so none is written (breadcrumb, questions and video stay)
  const rich = prod.offers || prod.aggregateRating || prod.review;
  const video = productVideoLd(x);
  const related = prods.filter(q => q.category_id === x.category_id && q.id !== x.id).slice(0, 8);
  const m = {
    path: p, type: 'product', title, desc, keywords: x.meta_keywords, image: imgs[0], imageAlt: imgAlt || undefined, preload: items[0]?.path,
    ld: [...(rich ? [prod] : []), crumbs, ...(fq.ld ? [fq.ld] : []), ...(video ? [video] : [])],
    fallback: productFallback({ x, cat: cat ? { id: x.category_id, title: cat.title } : null, price: x.price, related, cats, site, desc: clip(plain(cleanImported(x.short_desc)) || plain(cleanImported(x.description)), 1500), img: { src: items[0]?.path, alt: imgAlt || x.name }, brandPage, extra: fq.html })
  };
  return { m: applySeoMeta(m, meta, { forceNoindex: Number(x.noindex) === 1 }) };
}
