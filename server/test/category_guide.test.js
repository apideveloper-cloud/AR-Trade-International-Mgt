import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ROWS, brandLinks, categoryGuideHtml, priceRows } from '../src/categoryGuide.js';

const product = (id, name, price, brand = 'Toshiba') => ({ id, name, slug: 'p-' + id, price, brand, category_id: 'copier-toner' });

test('the price list takes the most popular priced products and puts them in name order', () => {
  const popular = [product(1, 'Toshiba T-5018P', 10800), product(2, 'Sharp MX-312AT', 0), product(3, 'Toshiba T-3008P', 9000), product(4, 'Canon NPG-84', 10000)];
  assert.deepEqual(priceRows(popular).map(r => [r.name, r.price, r.href]), [['Canon NPG-84', 10000, '/product/p-4'], ['Toshiba T-3008P', 9000, '/product/p-3'], ['Toshiba T-5018P', 10800, '/product/p-1']]);
  const many = Array.from({ length: 40 }, (_, i) => product(i, 'Model ' + i, 100 + i));
  assert.equal(priceRows(many).length, MAX_ROWS);
  assert.ok(priceRows(many).every(r => Number(r.name.slice(6)) < MAX_ROWS), 'the rows are the first (most popular) ones');
});

test('fewer than three prices is not a price list', () => {
  assert.deepEqual(priceRows([product(1, 'A', 5), product(2, 'B', 6), product(3, 'C', 0)]), []);
});

test('brand links point only at brand pages with enough products, most stocked in the category first', () => {
  const here = [product(1, 'a', 1, 'Sharp'), product(2, 'b', 1, 'Toshiba'), product(3, 'c', 1, 'Toshiba'), product(4, 'd', 1, 'Ricoh')];
  const all = [...here, product(5, 'e', 1, 'Sharp'), product(6, 'f', 1, 'Sharp'), product(7, 'g', 1, 'Toshiba')];
  const brands = [{ slug: 'ricoh', name: 'Ricoh' }, { slug: 'sharp', name: 'Sharp' }, { slug: 'toshiba', name: 'Toshiba' }, { slug: 'canon', name: 'Canon' }];
  assert.deepEqual(brandLinks(here, all, brands).map(l => l.href), ['/brand/toshiba', '/brand/sharp']);
});

test('the plain HTML shows the same block, with everything from the database escaped', () => {
  const html = categoryGuideHtml({ title: 'Toner <b> prices', note: 'Prices can change.', rows: [{ name: 'A "x" <script>', href: '/product/a', price: 12500 }], tip: { title: 'How', text: 'Match the code.' }, links: [{ href: '/shop/copier', text: 'Photocopiers' }] });
  assert.ok(html.includes('<h2>Toner &lt;b&gt; prices</h2><table>'));
  assert.ok(html.includes('<a href="/product/a">A &quot;x&quot; &lt;script&gt;</a></td><td>৳12,500</td>'));
  assert.ok(html.includes('<h2>How</h2><p>Match the code.</p>') && html.includes('<a href="/shop/copier">Photocopiers</a>'));
  assert.ok(!html.includes('<script>'));
  assert.equal(categoryGuideHtml(null), '');
  assert.ok(!categoryGuideHtml({ title: 't', note: 'n', rows: [], tip: null, links: [] }).includes('<table>'));
});
