// /services/<slug>: one published site page.
import { pool } from '../../db.js';
import { seoMeta } from '../../seoStore.js';
import { NAME, applySeoMeta, breadcrumbLd, clip, mostlyBangla, plain } from '../../seoHelpers.js';
import { link, linkBlock, pageFallback, textBlock } from '../../seoFallback.js';
import { serviceLd } from '../../seoSchema.js';

/** null when there is no published page at this address. */
export async function servicePage({ base, p, site, cats, tpl, faqOf }, slug) {
  const [[x]] = await pool.query('SELECT grp, title, excerpt, cover, body, meta_title, meta_desc, meta_keywords, noindex FROM site_pages WHERE slug = ? AND status = "Published"', [slug]);
  if (!x) return null;
  const meta = await seoMeta('page', slug), fq = faqOf(meta);
  let m = {
    path: p, title: x.meta_title || tpl('page', 'title', x, 60) || `${x.title} | ${NAME}`,
    desc: x.meta_desc || tpl('page', 'description', x, 155) || plain(x.excerpt) || clip(plain(x.body), 155),
    keywords: x.meta_keywords, noindex: !!x.noindex, image: x.cover
  };
  m.fallback = pageFallback({ title: x.title, intro: clip(plain(x.excerpt), 300), blocks: [textBlock('', clip(plain(x.body), 4000)), linkBlock('Our servicing', [link('/services', 'Printer & photocopier servicing')]), fq.html], cats, site });
  m.ld = [
    serviceLd({ name: x.title, description: plain(x.excerpt) || plain(x.body), url: base + p, storeId: base + '/#store' }),
    breadcrumbLd([['Home', base + '/'], ['Services', base + '/services'], [x.title, base + p]]),
    ...(fq.ld ? [fq.ld] : [])
  ];
  if (mostlyBangla(x.title + ' ' + plain(x.body))) m.lang = 'bn';
  m = applySeoMeta(m, meta);
  // a company or clients page also opens under /services/, but only the servicing pages are services to be found in search
  if (x.grp !== 'servicing') { m.noindex = true; m.follow = !m.nofollow; }
  return { m };
}
