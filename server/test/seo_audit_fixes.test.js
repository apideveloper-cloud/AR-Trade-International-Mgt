import test from 'node:test';
import assert from 'node:assert/strict';
import { PUBLIC_READ_APIS, robotsTxt } from '../src/seoSchema.js';
import { fillContent, fillTokens, sitemapAllowed } from '../src/seoHelpers.js';
import { legacyTarget, resetLegacyIndex } from '../src/legacyUrls.js';

// Google's rule: the longest matching Allow / Disallow wins, and Allow wins a tie.
const allowed = (txt, path) => {
  let best = { len: -1, ok: true };
  for (const m of txt.matchAll(/^(Allow|Disallow): (\S+)$/gm)) {
    const re = new RegExp('^' + m[2].replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'));
    const ok = m[1] === 'Allow';
    if (re.test(path) && (m[2].length > best.len || (m[2].length === best.len && ok))) best = { len: m[2].length, ok };
  }
  return best.ok;
};

test('robots.txt lets Google fetch what the pages need and keeps private APIs closed', () => {
  const r = robotsTxt('https://x.com');
  for (const p of ['/api/bootstrap', '/api/products/12', '/api/products/hp-05a/reviews', '/api/bestsellers', '/api/blog', '/api/blog/a-post', '/api/pages', '/api/pages/printer-servicing', '/api/jobs', '/api/uploads/products/a.webp', '/product/hp-05a']) assert.ok(allowed(r, p), p);
  for (const p of ['/api/admin/products', '/api/account/profile', '/api/orders', '/api/orders/track?id=1', '/api/auth/me', '/api/hub/x', '/api/field/x', '/api/inv/x', '/api/quotes', '/api/mkt/x', '/api/prefs/t', '/api/review-request/t', '/api/chat', '/api/live/x', '/admin', '/cart']) assert.ok(!allowed(r, p), p);
  for (const p of PUBLIC_READ_APIS) assert.ok(r.includes('Allow: ' + p), p);
});

test('tokens in FAQ and policy texts are filled like the browser fills them', () => {
  const site = { phone: '+880 1', insideFee: 60, outsideFee: 1200, address: 'Dhaka' };
  assert.equal(fillTokens('Call {phone}. Fee {fmt insideFee} / {fmt outsideFee} / {fmt missing} {unknown}', site), 'Call +880 1. Fee ৳ 60 / ৳ 1,200 / free {unknown}');
  const c = fillContent({ faqs: [{ q: 'Where? {address}', a: '{phone}' }], policies: [{ k: 'terms', t: 'Terms', secs: [{ h: 'At {address}', p: '{phone}' }] }], slides: [1] }, site);
  assert.deepEqual(c.faqs[0], { q: 'Where? Dhaka', a: '+880 1' });
  assert.deepEqual(c.policies[0].secs[0], { h: 'At Dhaka', p: '+880 1' });
  assert.deepEqual(c.slides, [1]);
  assert.deepEqual(fillContent(undefined, site), { faqs: [], policies: [] });
});

test('a sitemap leaves out noindex pages and pages whose canonical is another page', () => {
  assert.ok(sitemapAllowed(undefined, '/about'));
  assert.ok(sitemapAllowed({ robots_index: 1 }, '/about'));
  assert.ok(!sitemapAllowed({ robots_index: 0 }, '/about'));
  assert.ok(sitemapAllowed({ canonical_url: 'https://x.com/about/' }, '/about'));
  assert.ok(sitemapAllowed({ canonical_url: 'https://x.com/' }, '/'));
  assert.ok(sitemapAllowed({ canonical_url: 'https://x.com/blog/%E0%A6%86' }, '/blog/আ'));
  assert.ok(!sitemapAllowed({ canonical_url: 'https://x.com/contact' }, '/about'));
  assert.ok(!sitemapAllowed({ canonical_url: 'https://x.com/about?v=2' }, '/about'));
});

test('addresses of the old website lead to the new pages', async () => {
  const db = { query: async (sql, [v] = []) => [
    /FROM categories/.test(sql) ? ['toner', 'copier-toner', 'ink', 'printer', 'copier', 'computer', 'scanner', 'camera', 'parts'].map(id => ({ id }))
      : /FROM blog_posts/.test(sql) && v === 'old-post' ? [{ slug: 'old-post' }]
        : /FROM site_pages/.test(sql) && v === 'old-service' ? [{ slug: 'old-service' }] : []] };
  const to = p => legacyTarget(p, db);
  assert.equal(await to('/printer-servicing'), '/services/printer-servicing');
  assert.equal(await to('/Privacy-Policy'), '/policy/privacy');
  assert.equal(await to('/buy-photocopier-toner-with-best-price-in-bangladesh'), '/shop/copier-toner');
  assert.equal(await to('/wp/buy-photocopier-toner-with-best-price-in-bangladesh'), '/shop/copier-toner');
  assert.equal(await to('/faq_cat/toner'), '/faq');
  assert.equal(await to('/product-tag/312a'), '/shop?q=312a');
  assert.equal(await to('/product-tag/hp-laser/page/2'), '/shop?q=hp%20laser');
  assert.equal(await to('/wp/product-tag/china-304a-black-laserjet-toner-reasonable-price-in-bangladesh/feed'), '/shop/toner');
  assert.equal(await to('/product-category/office/toner'), '/shop/toner');
  assert.equal(await to('/wp/product-category/latest-office-equipment-in-bangladesh/computer-price-in-bangladesh'), '/shop/computer');
  assert.equal(await to('/wp/product-category/all-popular-printer-in-bangladesh/dot-printer-in-bangladesh/all-dot/feed'), '/shop/printer');
  assert.equal(await to('/wp/product-category/all-inkjet-printer-price-in-bangladesh'), '/shop/printer'); // "inkjet" is a printer, not ink
  assert.equal(await to('/wp/product-category/photocopier-toner-price'), '/shop/copier-toner');
  assert.equal(await to('/product-category/nothing'), '/shop');
  assert.equal(await to('/wp'), '/');
  assert.equal(await to('/wp/shop'), '/shop');
  assert.equal(await to('/wp/blog'), '/blog');
  assert.equal(await to('/old-post'), '/blog/old-post');
  assert.equal(await to('/old-service'), '/services/old-service');
  for (const p of ['/', '/no-such-page', '/favicon.ico', '/constructor', '/shop/no-such', '/product/no-such', '/feed', '/wp/wp-content/uploads/2016/06/a.jpg', '/wp/member/someone/feed', '/wp/author/admin/feed']) assert.equal(await to(p), null, p);
});

test('an old product address leads to its product by the stored old address, never by a similar name', async () => {
  const row = (id, slug, old, o = {}) => ({ id, slug, img: 'x.jpg', active: 1, merged_into: null, source_url: old && 'https://artradeinternational.com/product/' + old + '/', ...o });
  const rows = [
    row(1, 'hp-china-37a-black-compatible-laser-jet-toner', 'hp-china-37a-black-compatible-laserjet-toner'),
    row(2, 'hp-china-26a-black-compatible-laserjet-toner', 'hp-26a-old'),
    row(3, 'kept-listing', 'kept-old'),
    row(4, '', 'removed-duplicate', { active: 0, merged_into: 3 }),
    row(5, 'gone', 'hidden-no-replacement', { active: 0 }),
    row(6, 'no-picture', 'no-picture-old', { img: '' }),
    row(7, 'twin-a', 'shared-old'), row(8, 'twin-b', 'shared-old'),
    row(9, 'bangla-product', '%E0%A6%9F%E0%A7%8B%E0%A6%A8%E0%A6%BE%E0%A6%B0'),
    row(10, 'never-imported', '')
  ];
  let reads = 0;
  const db = { query: async sql => { if (/FROM products/.test(sql)) reads++; return [/FROM products/.test(sql) ? rows : []]; } };
  const to = p => legacyTarget(p, db, { picture: img => !!img });
  const want = '/product/hp-china-37a-black-compatible-laser-jet-toner';
  const [a, b] = await Promise.all([to('/product/hp-china-37a-black-compatible-laserjet-toner'), to('/wp/product/hp-china-37a-black-compatible-laserjet-toner')]);
  assert.equal(a, want);
  assert.equal(b, want);
  assert.equal(await to('/wp/product/hp-china-37a-black-compatible-laserjet-toner/feed'), want);
  assert.equal(await to('/product/removed-duplicate'), '/product/kept-listing');
  assert.equal(await to('/product/kept-old/contact-us'), '/product/kept-listing');
  assert.equal(await to('/product/kept-old/something-else'), null);
  assert.equal(await to('/wp/product/টোনার'), '/product/bangla-product');
  for (const p of ['/product/hp-china-38a-black-compatible-laserjet-toner', '/product/hidden-no-replacement', '/product/no-picture-old', '/product/shared-old', '/product/never-imported']) assert.equal(await to(p), null, p);
  assert.equal(reads, 1, 'the table is read once, also for callers that arrive together');
  resetLegacyIndex();
  await to('/product/kept-old');
  assert.equal(reads, 2);
});
