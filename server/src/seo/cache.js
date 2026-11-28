// The one cache of the sitemap documents and the Merchant feed.
import { makeSitemapCache } from '../seoHelpers.js';

export const cache = makeSitemapCache();
/** The catalogue changed: the next sitemap / feed request rebuilds. bustSeo() calls it. */
export function markSitemapDirty() { cache.markDirty(); }
