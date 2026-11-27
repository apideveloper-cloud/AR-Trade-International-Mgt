// Addresses of the old website that still appear in search results and links. Looked up only for a request that would otherwise be a 404,
// so a real page or a redirect made in the admin always wins.
const FIXED = {
  '/printer-servicing': '/services/printer-servicing',
  '/photocopier-servicing': '/services/photocopier-servicing',
  '/computer-servicing': '/services/computer-servicing',
  '/cctv-camera-servicing': '/services/cctv-camera-servicing',
  '/privacy-policy': '/policy/privacy',
  '/buy-photocopier-toner-with-best-price-in-bangladesh': '/shop/copier-toner',
  '/about-us': '/about',
  '/contact-us': '/contact'
};

/** The new address of an old one, or null. `p` is the decoded path without a trailing slash. `db` is only asked for the patterns that need it. */
export async function legacyTarget(p, db) {
  const s = String(p || '').toLowerCase();
  if (Object.hasOwn(FIXED, s)) return FIXED[s];
  if (/^\/faq_cat(\/|$)/.test(s)) return '/faq';
  let r;
  if ((r = s.match(/^\/product-tag\/([^/]+)(\/page\/\d+)?$/))) return '/shop?q=' + encodeURIComponent(r[1].replace(/-+/g, ' ').trim());
  if ((r = s.match(/^\/product-category\/(?:.*\/)?([^/]+)$/))) {
    const [rows] = await db.query('SELECT id FROM categories WHERE id = ? AND hidden = 0', [r[1]]);
    return rows.length ? '/shop/' + encodeURIComponent(rows[0].id) : '/shop';
  }
  // the old site kept blog articles and servicing pages at the root: /<slug>
  if ((r = s.match(/^\/([^/.]+)$/))) {
    const [posts] = await db.query('SELECT slug FROM blog_posts WHERE slug = ? AND status = "Published"', [r[1]]);
    if (posts.length) return encodeURI('/blog/' + posts[0].slug);
    const [pages] = await db.query('SELECT slug FROM site_pages WHERE slug = ? AND status = "Published" AND grp = "servicing"', [r[1]]);
    if (pages.length) return encodeURI('/services/' + pages[0].slug);
  }
  return null;
}
