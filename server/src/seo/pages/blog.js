// /blog/<slug>: one published article.
import { pool } from '../../db.js';
import { seoMeta } from '../../seoStore.js';
import { NAME, SHORT, applySeoMeta, breadcrumbLd, clip, mostlyBangla, plain, sentenceClip } from '../../seoHelpers.js';
import { link, linkBlock, pageFallback, textBlock } from '../../seoFallback.js';
import { LOGO } from '../constants.js';
import { abs } from '../urls.js';

const postLd = (base, p, x, desc) => ({
  '@context': 'https://schema.org', '@type': 'BlogPosting', headline: clip(String(x.title || ''), 110), description: clip(plain(desc), 300) || undefined,
  image: abs(base, x.cover || LOGO), datePublished: x.d, dateModified: x.dm || x.d,
  author: { '@type': !x.author || x.author === NAME ? 'Organization' : 'Person', name: x.author || NAME },
  publisher: { '@type': 'Organization', name: NAME, logo: { '@type': 'ImageObject', url: base + LOGO } },
  mainEntityOfPage: base + p
});

/** The article's name with as much of the shop's name as 60 characters allow (BlogPost.jsx follows the same rule). */
const articleTitle = t => [`${t} | ${NAME}`, `${t} | ${SHORT}`].find(s => s.length <= 60) || String(t);

/** null when there is no published article at this address. */
export async function blogPage({ base, p, site, cats, tpl, faqOf }, slug) {
  const [[x]] = await pool.query('SELECT slug, title, excerpt, cover, author, body, meta_title, meta_desc, meta_keywords, noindex, DATE_FORMAT(published, "%Y-%m-%d") d, DATE_FORMAT(COALESCE(updated_at, published), "%Y-%m-%d") dm FROM blog_posts WHERE slug = ? AND status = "Published"', [slug]);
  if (!x) return null;
  const meta = await seoMeta('blog', x.slug), fq = faqOf(meta);
  const desc = x.meta_desc || tpl('blog', 'description', x, 155) || sentenceClip(plain(x.excerpt || x.body), 155);
  const m = {
    path: p, type: 'article', title: x.meta_title || tpl('blog', 'title', x, 60) || articleTitle(x.title), desc, keywords: x.meta_keywords, noindex: !!x.noindex, image: x.cover,
    ld: [postLd(base, p, x, desc), breadcrumbLd([['Home', base + '/'], ['Blog', base + '/blog'], [x.title, base + p]])]
  };
  m.fallback = pageFallback({ title: x.title, intro: clip(plain(x.excerpt), 300), blocks: [textBlock('', clip(plain(x.body), 4000)), linkBlock('More from the blog', [link('/blog', 'All articles')]), fq.html], cats, site });
  if (mostlyBangla(x.title + ' ' + plain(x.body))) m.lang = 'bn';
  if (fq.ld) m.ld.push(fq.ld);
  return { m: applySeoMeta(m, meta) };
}
