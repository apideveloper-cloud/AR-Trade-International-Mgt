// Search-engine support: robots.txt, sitemap.xml and per-page <title>/meta/JSON-LD injected into the HTML shell,
// so crawlers (and link previews) see the real product data without having to run the React app.
// This file is the public entry; the parts live in ./seo/ (mount.js routes, resolve.js + pages/ one per page type, head.js, sitemaps.js, feed.js).
import { resetSeoStore } from './seoStore.js';
import { resetLegacyIndex } from './legacyUrls.js';
import { markSitemapDirty } from './seo/cache.js';
import { resetCatalogue } from './seo/catalogue.js';
import { resetRedirects } from './seo/redirectLookup.js';
import { resetFeedReport } from './seo/feed.js';

export { feedAccess } from './merchantFeed.js';
export { markSitemapDirty };
export { rebuildSitemaps, sitemapStatus, sitemapUrls } from './seo/sitemaps.js';
export { bumpFeedSettings, feedPreview, feedStatus, loadFeedItems, loadFeedReport } from './seo/feed.js';
export { analyticsFor, headFields, inject } from './seo/head.js';
export { previewMeta } from './seo/resolve.js';
export { mountSeo } from './seo/mount.js';

/** Admin routes call this after saving SEO settings, brands or products: the next request reads everything again. */
export function bustSeo() {
  markSitemapDirty();
  resetCatalogue();
  resetFeedReport();
  resetSeoStore();
  resetLegacyIndex();
  resetRedirects();
}
