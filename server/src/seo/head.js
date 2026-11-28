// The <head> of a page: its values (headFields) and writing them, with the plain-HTML copy, into the app's HTML shell (inject).
import { NAME, clip, esc } from '../seoHelpers.js';
import { NO_ANALYTICS, analyticsSnippet, verifyTags } from '../seoSchema.js';
import { abs } from './urls.js';

const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

// the plain-HTML copy is invisible to people (React replaces it at start-up) but readable by crawlers that do not run JavaScript
const FB_CSS = '<style>#root>.seo-fb{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}</style>';

const robotsValue = m => {
  if (m.noindex) return m.follow ? 'noindex, follow' : 'noindex, nofollow';
  return m.nofollow ? 'index, nofollow, max-image-preview:large' : 'index, follow, max-image-preview:large';
};

/** The head values of a page (what inject writes), resolved the same way for a real request and for previewMeta. */
export function headFields(base, m) {
  const url = base + m.path, desc = clip(m.desc, 160); // Google shows about 160 characters
  const ogT = m.ogTitle || m.title, ogD = m.ogDesc ? clip(m.ogDesc, 200) : desc, ogI = m.ogImage || m.image;
  return {
    title: m.title, description: desc,
    canonical: m.noindex && !m.canonical ? '' : m.canonical || url,
    robots: robotsValue(m),
    og: { title: ogT, description: ogD, image: ogI ? abs(base, ogI) : '' },
    twitter: { title: m.twTitle || ogT, description: m.twDesc ? clip(m.twDesc, 200) : ogD }
  };
}

/** The analytics loader (GA4 / GTM) for a page: only an indexable, public, existing page gets one; '' otherwise. */
export function analyticsFor(m, status = 200) {
  if (status !== 200 || m.noindex || NO_ANALYTICS.test(m.path || '')) return '';
  return analyticsSnippet(m.verification);
}

export function inject(html, base, m, status = 200) {
  const url = base + m.path;
  const h = headFields(base, m);
  m = { ...m, desc: h.description };
  const ogT = h.og.title, ogD = h.og.description, ogI = m.ogImage || m.image;
  const tags = [
    `<meta name="description" content="${esc(m.desc)}">`,
    m.keywords ? `<meta name="keywords" content="${esc(m.keywords)}">` : '',
    `<meta name="robots" content="${h.robots}">`,
    ...verifyTags(m.verification),
    h.canonical ? `<link rel="canonical" href="${esc(h.canonical)}">` : '',
    m.prev ? `<link rel="prev" href="${esc(m.prev)}">` : '',
    m.next ? `<link rel="next" href="${esc(m.next)}">` : '',
    // the product picture is a CSS background, so the browser would find it late; the address stays as stored (relative), so it is fetched from the host being read even when the preferred domain differs
    m.preload ? `<link rel="preload" as="image" href="${esc(m.preload)}" fetchpriority="high">` : '',
    `<meta property="og:site_name" content="${NAME}">`,
    `<meta property="og:type" content="${m.type || 'website'}">`,
    `<meta property="og:title" content="${esc(ogT)}">`,
    `<meta property="og:description" content="${esc(ogD)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    ogI ? `<meta property="og:image" content="${esc(abs(base, ogI))}">` : '',
    ogI && m.imageAlt && !m.ogImage ? `<meta property="og:image:alt" content="${esc(m.imageAlt)}">` : '', // only the page's own picture: its alt text does not describe a hand-picked share image
    `<meta name="twitter:card" content="${ogI ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${esc(h.twitter.title)}">`,
    `<meta name="twitter:description" content="${esc(h.twitter.description)}">`,
    ogI ? `<meta name="twitter:image" content="${esc(abs(base, ogI))}">` : '',
    m.fallback ? FB_CSS : '',
    ...(m.ld || []).map(ld),
    analyticsFor(m, status)
  ].filter(Boolean).join('\n');
  // the shell carries a generic description: remove it, the page has its own (two descriptions make Google pick one)
  // function replacers: a string replacement treats "$$", "$&", "$'" and "$`" in product text (for example "Save $$$") as patterns and corrupts the page
  let out = html.replace(/<meta name="description"[^>]*>\s*/g, '')
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(m.title)}</title>`)
    .replace('</head>', () => tags + '\n</head>');
  if (m.lang) out = out.replace(/<html lang="[^"]*"/, () => `<html lang="${m.lang}"`);
  if (m.fallback) out = out.replace('<div id="root"></div>', () => `<div id="root">${m.fallback}</div>`);
  return out;
}
