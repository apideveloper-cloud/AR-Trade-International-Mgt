// The fixed pages (home, contact, FAQ, about ...) and the policy pages.
import { pool } from '../../db.js';
import { seoMeta } from '../../seoStore.js';
import { NAME, applySeoMeta, breadcrumbLd } from '../../seoHelpers.js';
import { faqBlock, link, linkBlock, pageFallback, policyBlocks, productLine } from '../../seoFallback.js';
import { faqLd, heroImage, policyMeta, sameAsOf, storeLd } from '../../seoSchema.js';
import { STATIC } from '../constants.js';

/** The About page is built from three admin pages; the Company profile leads, the keywords of all three are merged. */
async function aboutHead(title, desc) {
  const [ap] = await pool.query("SELECT slug, meta_title, meta_desc, meta_keywords, noindex FROM site_pages WHERE slug IN ('company-profile', 'mission-vision', 'our-clients') AND status = 'Published'");
  const lead = ap.find(a => a.slug === 'company-profile');
  const keywords = [...new Set(ap.flatMap(a => String(a.meta_keywords || '').split(',')).map(k => k.trim()).filter(Boolean))].join(', ');
  return { title: lead?.meta_title || title, desc: lead?.meta_desc || desc, keywords, hidden: !!lead?.noindex };
}

/** The plain-HTML copy: the text and real links (categories, popular products, articles, servicing pages). */
async function linkBlocks({ p, cats, prods, content }) {
  const blocks = [];
  if (p === '/') blocks.push(linkBlock('Shop by category', cats.map(c => link('/shop/' + c.id, c.title))), linkBlock('Popular products', prods.slice(0, 24).map(productLine)));
  if (p === '/blog') blocks.push(linkBlock('Articles', (await pool.query('SELECT slug, title FROM blog_posts WHERE status = "Published" AND noindex = 0 ORDER BY published DESC LIMIT 40'))[0].map(x => link('/blog/' + x.slug, x.title))));
  if (p === '/services') blocks.push(linkBlock('Servicing', (await pool.query('SELECT slug, title FROM site_pages WHERE status = "Published" AND grp = "servicing" AND noindex = 0'))[0].map(x => link('/services/' + x.slug, x.title))));
  if (p === '/faq') blocks.push(faqBlock(content.faqs));
  return blocks;
}

const websiteLd = base => ({
  '@context': 'https://schema.org', '@type': 'WebSite', '@id': base + '/#website', name: NAME, url: base, publisher: { '@id': base + '/#store' },
  potentialAction: { '@type': 'SearchAction', target: `${base}/shop/all?q={search_term_string}`, 'query-input': 'required name=search_term_string' }
});

/** The structured data of a fixed page; undefined for a page that has none. Home and contact both carry the Store block. */
function fixedLd({ base, p, site, content, S }) {
  const store = () => storeLd({ base, site, sameAs: sameAsOf(content.social), business: S?.business });
  const trail = name => breadcrumbLd([['Home', base + '/'], [name, base + p]]);
  if (p === '/') return [store(), websiteLd(base)];
  if (p === '/contact') return [store(), trail('Contact')];
  if (p === '/faq') return [faqLd(content.faqs), trail('FAQ')].filter(Boolean);
  if (p === '/services') return [trail('Services')];
  return undefined;
}

/** One of the paths of STATIC. */
export async function staticPage(ctx) {
  const { p, site, cats, content, faqOf } = ctx;
  let [title, desc] = STATIC[p];
  let keywords = '', hidden = false;
  const meta = await seoMeta(p === '/' ? 'home' : 'static', p === '/' ? 'home' : p.slice(1));
  const fq = p === '/faq' ? faqOf({}) : faqOf(meta); // the FAQ page already lists the storefront questions
  if (p === '/about') ({ title, desc, keywords, hidden } = await aboutHead(title, desc));
  const blocks = await linkBlocks(ctx);
  blocks.push(fq.html);
  const heading = p === '/' ? `${NAME}: toner, printers and copiers in Bangladesh` : title.split(/ [|—] /)[0];
  const m = {
    path: p, title, desc, keywords: keywords || undefined, noindex: hidden, preload: p === '/' ? heroImage(content.slides) : undefined,
    fallback: hidden ? undefined : pageFallback({ title: heading, intro: desc, blocks, cats, site }),
    ld: fixedLd(ctx)
  };
  if (fq.ld) m.ld = [...(m.ld || []), fq.ld];
  return { m: applySeoMeta(m, meta) };
}

/** /policy/<key>; null when the storefront content has no such policy. */
export function policyPage({ base, p, site, cats, content }, key) {
  const pol = (content.policies || []).find(x => x.k === key);
  if (!pol) return null;
  const pm = policyMeta(pol);
  return { m: { path: p, title: pm.title, desc: pm.desc, ld: [breadcrumbLd([['Home', base + '/'], [pol.t, base + p]])], fallback: pageFallback({ title: pol.t, blocks: policyBlocks(pol), cats, site }) } };
}
