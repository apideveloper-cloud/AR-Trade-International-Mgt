// Audit 3 (SEO): an old product address must not be redirected to a page that answers 404 (a product with no picture), a servicing page
// description is plain text, and a hidden category is noindex.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db.js';
import { productPage } from '../src/seo/pages/product.js';
import { categoryPage } from '../src/seo/pages/listing.js';
import { servicePage } from '../src/seo/pages/service.js';

const realQuery = pool.query;
after(() => { pool.query = realQuery; });
const ctx = (p, extra = {}) => ({ base: 'https://shop.test', p, qs: '', query: {}, site: {}, cats: [], prods: [], S: {}, tpl: () => '', faqOf: () => ({ f: [], ld: null, html: '' }), ...extra });

/** A fake database for findProduct / keptTwin: `old` is the row of /product/<id>, `twin` the row keptTwin() finds. */
function fake({ old, twin }) {
  pool.query = async sql => {
    const s = String(sql).replace(/\s+/g, ' ');
    if (s.startsWith('SELECT * FROM products WHERE slug = ? AND active = 1')) return [[]];
    if (s.startsWith('SELECT * FROM products WHERE id = ?')) return [[old]];
    if (s.startsWith('SELECT k.id')) return [twin ? [twin] : []];
    throw new Error('unexpected SQL ' + s.slice(0, 80));
  };
}

test('an old address whose product has no picture is a 404, not a redirect to a 404', async () => {
  fake({ old: { id: 21554, slug: 'hp-230a', name: 'HP 230A', active: 1, img: '' }, twin: { id: 21554, name: 'HP 230A', slug: 'hp-230a', img: '' } });
  const r = await productPage(ctx('/product/21554'), '21554');
  assert.equal(r.status, 404);
  assert.equal(r.redirect, undefined);
});

test('a removed duplicate is not sent to a kept listing that has no picture, but is sent to one that has', async () => {
  const old = { id: 7, slug: 'dup', name: 'HP 12A', active: 0, img: 'x.jpg', merged_into: 8 };
  fake({ old, twin: { id: 8, name: 'HP 12A', slug: 'hp-12a', img: '' } });
  // the old address is found by its slug (second lookup path): emulate with the words-only slug
  pool.query = async sql => {
    const s = String(sql).replace(/\s+/g, ' ');
    if (s.startsWith('SELECT * FROM products WHERE slug = ? AND active = 1')) return [[]];
    if (s.startsWith('SELECT * FROM products WHERE slug = ? AND active = 0')) return [[old]];
    if (s.startsWith('SELECT k.id')) return [[{ id: 8, name: 'HP 12A', slug: 'hp-12a', img: '' }]];
    throw new Error('unexpected SQL ' + s.slice(0, 80));
  };
  assert.equal((await productPage(ctx('/product/dup'), 'dup')).status, 404);
  pool.query = async sql => {
    const s = String(sql).replace(/\s+/g, ' ');
    if (s.startsWith('SELECT * FROM products WHERE slug = ? AND active = 1')) return [[]];
    if (s.startsWith('SELECT * FROM products WHERE slug = ? AND active = 0')) return [[old]];
    if (s.startsWith('SELECT k.id')) return [[{ id: 8, name: 'HP 12A', slug: 'hp-12a', img: 'https://shop.test/a.jpg' }]];
    throw new Error('unexpected SQL ' + s.slice(0, 80));
  };
  assert.equal((await productPage(ctx('/product/dup'), 'dup')).redirect, '/product/hp-12a');
});

test('a hidden category page is noindex', async () => {
  const cat = hidden => { pool.query = async sql => (String(sql).includes('FROM categories') ? [[{ id: 'toner', title: 'Toner', description: '', hidden }]] : [[]]); };
  const prods = [1, 2, 3].map(i => ({ id: i, category_id: 'toner', name: 'P' + i, slug: 'p' + i, img: 'https://x/y.jpg', brand: '' }));
  cat(1);
  assert.equal((await categoryPage(ctx('/shop/toner', { prods }), 'toner')).m.noindex, true);
  cat(0);
  assert.notEqual((await categoryPage(ctx('/shop/toner', { prods }), 'toner')).m.noindex, true);
});

test('a servicing page without its own description gets its excerpt as plain text', async () => {
  pool.query = async sql => (String(sql).includes('FROM site_pages') ? [[{ grp: 'servicing', title: 'Printer servicing', excerpt: '<p>We <b>fix</b> printers &amp; copiers.</p>', cover: '', body: '', meta_title: '', meta_desc: '', meta_keywords: '', noindex: 0 }]] : [[]]);
  const r = await servicePage(ctx('/services/printer-servicing'), 'printer-servicing');
  assert.equal(r.m.desc, 'We fix printers & copiers.');
});
