// The real page renderer and the public routes over a fake database (nothing is read from or written to MySQL).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { pool } from '../src/db.js';
import { bustSeo, mountSeo, previewMeta } from '../src/seo.js';
import { mountCatalogRoutes } from '../src/routes/catalog.js';
import { mountContentRoutes } from '../src/routes/content.js';
import { validateLd } from '../src/growth/schemaRules.js';

const PIC = 'https://img.test/a.webp';
const P = (id, extra) => ({ id, category_id: 'toner', brand: 'HP', name: 'HP 12A Compatible Toner ' + id, slug: 'p-' + id, img: PIC, price: 900, stock: 3, popular: 0, active: 1, warranty: 1,
  sku: 'S' + id, short_desc: '<h2>Quick Overview</h2><p>Call/WhatsApp: +8801977554401-02</p><p>Prints well.</p>', description: '<p>Call For Price</p><p>Yield 2000 pages</p>', meta_title: 'x | AR Trade', meta_desc: 'x. Genuine, fast delivery.', ...extra });
const products = [P(1), P(2, { price: 0 }), P(3)];
let seo = {};
const brands = [{ slug: 'hp', name: 'HP', description: '<b>HP</b> things', hidden: 0 }, { slug: 'old', name: 'Old', description: 'x', hidden: 1 }];
const faq = [{ q: 'Q?', a: 'A.' }];
const metaRows = { 'category|toner': { faq: JSON.stringify(faq) }, 'brand|hp': { faq }, 'home|home': { faq }, 'static|shop': { faq } };
const count = { categories: 0, brandSeed: 0 };

pool.query = async (sql, p = []) => {
  const s = String(sql).replace(/\s+/g, ' ');
  const rows = r => [r, []];
  if (s.includes('SELECT DISTINCT TRIM(brand)')) { count.brandSeed++; throw new Error('no brands table'); } // must never fail a page
  if (s.includes('FROM seo_meta WHERE entity_type = ?')) return rows([metaRows[p[0] + '|' + p[1]]].filter(Boolean));
  if (s.includes('FROM seo_meta')) return rows([]);
  if (s.includes('FROM settings WHERE k = "seo"')) return rows([{ v: JSON.stringify(seo) }]);
  if (s.includes('FROM settings WHERE k = "site"')) return rows([{ v: JSON.stringify({ payments: { COD: true } }) }]);
  if (s.includes('FROM settings')) return rows([{ v: '{}' }]);
  if (s.includes('ORDER BY sort_order') && s.includes('FROM categories')) { count.categories++; await new Promise(r => setTimeout(r, 20)); return rows([{ id: 'toner', title: 'Toner', description: 'All toner.' }]); }
  if (s.includes('FROM categories WHERE id = ?')) return rows(p[0] === 'toner' ? [{ id: 'toner', title: 'Toner', description: 'All toner.', hidden: 0 }] : []);
  if (s.includes('FROM categories')) return rows([{ id: 'toner' }]);
  if (s.includes('FROM brands WHERE slug = ? AND hidden = 0')) return rows(brands.filter(b => b.slug === p[0] && !b.hidden));
  if (s.includes('FROM brands WHERE slug = ?')) return rows(brands.filter(b => b.slug === p[0]).map(b => ({ ...b, id: b.slug })));
  if (s.includes('FROM brands')) return rows(brands.filter(b => !b.hidden));
  if (s.includes('COUNT(*) n FROM products')) return rows([{ n: 0 }]);
  if (s.includes('SELECT * FROM products WHERE slug = ?')) return rows(products.filter(x => x.slug === p[0]));
  if (s.includes('SELECT * FROM products WHERE id = ?')) return rows(products.filter(x => x.id === p[0]));
  if (s.includes('SELECT id FROM products WHERE slug = ?')) return rows(products.filter(x => x.slug === p[0]));
  if (s.includes('FROM products')) return rows(products);
  if (s.includes('FROM reviews')) return rows([{ n: 0, a: null }]);
  if (s.includes('FROM blog_posts WHERE slug = ?')) return rows([{ slug: 'bn', title: 'প্রিন্টার কেনার গাইড', excerpt: 'কীভাবে ভালো প্রিন্টার কিনবেন', body: '<p>আপনার অফিসের জন্য সঠিক প্রিন্টার বেছে নিন।</p>', author: '', cover: '', noindex: 0, d: '2026-01-01', dm: '2026-01-01' }]);
  if (s.includes('FROM site_pages WHERE slug = ?')) return rows([{ grp: p[0] === 'repair' ? 'servicing' : 'company', title: 'About us', excerpt: 'Who we are', body: '<p>Text</p>', cover: '', noindex: 0 }]);
  return rows([]);
};

const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-dist-'));
fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><html lang="en"><head><meta name="description" content="shell"><title>shell</title></head><body><div id="root"></div></body></html>');
const app = express();
mountCatalogRoutes(app);
mountContentRoutes(app);
mountSeo(app, dist);
let server, at;
test.before(async () => { delete process.env.SITE_URL; await new Promise(r => { server = app.listen(0, '127.0.0.1', r); }); at = 'http://127.0.0.1:' + server.address().port; });
test.after(() => { server.close(); fs.unlinkSync(path.join(dist, 'index.html')); fs.rmdirSync(dist); });
const text = async u => (await fetch(at + u, { redirect: 'manual' })).text();
const json = async u => (await fetch(at + u)).json();
const types = ld => ld.map(o => [].concat(o['@type'])[0]);

test('pages asked for together share one catalogue read, and a failing brand refresh breaks nothing', async () => {
  const log = console.error; console.error = () => {};
  try {
    bustSeo();
    const pages = await Promise.all(['/', '/shop', '/shop/toner', '/about'].map(u => previewMeta(u)));
    assert.deepEqual(pages.map(x => x.status), [200, 200, 200, 200]);
    assert.equal(count.categories, 1);
    assert.equal(count.brandSeed, 1);
    bustSeo();
    await previewMeta('/');
    assert.equal(count.brandSeed, 1); // at most every 10 minutes
  } finally { console.error = log; }
});

test('GET /api/products/:id says what the head says, with cleaned texts', async () => {
  const api = await json('/api/products/1'), head = await previewMeta('/product/p-1');
  assert.equal(api.metaTitle, head.title);
  assert.equal(api.metaDesc, head.description);
  assert.doesNotMatch(api.metaDesc, /genuine/i);
  assert.equal(api.short, '<p>Prints well.</p>');
  assert.equal(api.description, '<p>Yield 2000 pages</p>');
  assert.equal(head.ld.find(o => o['@type'] === 'Product').description, 'Prints well.');
});

test('a product page: picture and brand link in the plain HTML, relative preload', async () => {
  const html = await text('/product/p-1');
  assert.ok(html.includes(`<img src="${PIC}" alt="HP 12A Compatible Toner 1">`));
  assert.ok(html.includes('<a href="/brand/hp">HP</a>'));
  assert.ok(!html.includes('977554401'));
  assert.ok(html.includes('<html lang="en">'));
});

test('a product with no price, rating or review has no Product block and no schema error', async () => {
  const head = await previewMeta('/product/p-2');
  assert.deepEqual(types(head.ld), ['BreadcrumbList']);
  assert.deepEqual(validateLd(head.ld, 'product'), []);
});

test('share picture: first product on a listing, the share image elsewhere, the SEO setting over both', async () => {
  bustSeo();
  assert.equal((await previewMeta('/shop/toner')).og.image, PIC);
  assert.equal((await previewMeta('/brand/hp')).og.image, PIC);
  assert.equal((await previewMeta('/contact')).og.image, '/share-image.jpg');
  seo = { general: { defaultOgImage: '/api/uploads/site/share.png' } };
  bustSeo();
  for (const u of ['/shop/toner', '/contact']) assert.equal((await previewMeta(u)).og.image, '/api/uploads/site/share.png', u);
  assert.equal((await previewMeta('/product/p-1')).og.image, PIC);
  seo = {};
  bustSeo();
});

test('the preferred domain is the address of pages, sitemaps and robots.txt; without it the request host', async () => {
  bustSeo();
  assert.ok((await text('/contact')).includes(`<link rel="canonical" href="${at}/contact">`));
  assert.ok((await text('/robots.txt')).includes(`Sitemap: ${at}/sitemap.xml`));
  seo = { general: { preferredDomain: 'https://shop.example.com' } };
  bustSeo();
  assert.ok((await text('/contact')).includes('<link rel="canonical" href="https://shop.example.com/contact">'));
  assert.ok((await text('/robots.txt')).includes('Sitemap: https://shop.example.com/sitemap.xml'));
  assert.ok((await text('/sitemap.xml')).includes('<loc>https://shop.example.com/sitemap-products.xml</loc>'));
  assert.ok((await text('/sitemap-categories.xml')).includes('<loc>https://shop.example.com/shop/toner</loc>'));
  assert.equal((await previewMeta('/about')).canonical, 'https://shop.example.com/about');
  seo = {};
  bustSeo();
});

test('a mostly Bangla article is lang="bn"; a non-servicing page under /services is noindex,follow', async () => {
  assert.ok((await text('/blog/bn')).includes('<html lang="bn">'));
  assert.equal((await previewMeta('/services/company-profile')).robots, 'noindex, follow');
  assert.match((await previewMeta('/services/repair')).robots, /^index, follow/);
});

test('page-extra gives the intro and questions the plain HTML shows', async () => {
  const get = (t, id) => json(`/api/page-extra?type=${t}&id=${id}`);
  const { guide, ...category } = await get('category', 'toner');
  assert.deepEqual(category, { intro: 'All toner.', faq });
  assert.ok(guide.links.every(l => !l.href.includes('undefined')));
  for (const l of guide.links) assert.ok((await text('/shop/toner')).includes(`<a href="${l.href}">`), 'the plain HTML has the same link: ' + l.href);
  assert.deepEqual(await get('brand', 'hp'), { intro: 'HP things', faq });
  assert.deepEqual(await get('static', 'home'), { intro: '', faq });
  assert.deepEqual(await get('static', 'shop'), { intro: '', faq });
  for (const [t, id] of [['brand', 'old'], ['brand', 'nope'], ['category', 'nope'], ['static', 'nope'], ['static', 'faq'], ['product', '1'], ['category', ''], ['category', 'toner&id=x']]) assert.deepEqual(await get(t, id), { intro: '', faq: [] }, t + ' ' + id);
  assert.deepEqual(await json('/api/page-extra'), { intro: '', faq: [] });
  for (const u of ['/', '/shop', '/shop/toner', '/brand/hp']) assert.ok((await text(u)).includes('<dt>Q?</dt><dd>A.</dd>'), u);
  assert.ok((await text('/brand/hp')).includes('<p>HP things</p>'));
});

test('/shop links the brands that have enough products', async () => {
  const html = await text('/shop');
  assert.ok(html.includes('<h2>Shop by brand</h2><ul><li><a href="/brand/hp">HP</a></li></ul>'));
  assert.ok(!(await text('/shop/toner')).includes('Shop by brand'));
});
