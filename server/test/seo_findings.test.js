import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanImported } from '../src/importedText.js';
import { genuineClaim, makeSitemapCache, mostlyBangla, plain, productDescription } from '../src/seoHelpers.js';
import { DEFAULT_TEMPLATES, renderTemplate, varsFor } from '../src/seoTemplate.js';
import { mergeSeoSettings } from '../src/seoSettings.js';
import { productHead } from '../src/productMeta.js';
import { productFallback } from '../src/seoFallback.js';
import { PUBLIC_READ_APIS } from '../src/seoSchema.js';
import { validateLd } from '../src/growth/schemaRules.js';

test('genuine is claimed only when the name says so and it is not compatible, China or refilled', () => {
  for (const n of ['HP 12A Original Toner Cartridge', 'Canon Genuine 047 Drum']) assert.equal(genuineClaim(n), true, n);
  for (const n of ['HP 12A Toner', 'Toshiba China T-2323C Compatible Toner', 'HP 12A Compatible Original Quality Toner', 'Canon Refill Ink, original colour', 'Remanufactured Genuine HP 05A', 'Originality Test Kit', '']) assert.equal(genuineClaim(n), false, n);
  for (const price of [0, 900]) {
    assert.match(productDescription({ name: 'HP 12A Original Toner', price }), /Genuine product/);
    for (const name of ['HP 12A Compatible Toner', 'HP 12A Toner']) {
      assert.doesNotMatch(productDescription({ name, price }), /genuine|original product/i);
      for (const f of ['description', 'ogDescription']) assert.doesNotMatch(renderTemplate(DEFAULT_TEMPLATES.product[f], varsFor('product', { name, price }, {})), /genuine/i);
    }
    assert.match(renderTemplate(DEFAULT_TEMPLATES.product.description, varsFor('product', { name: 'HP 12A Original Toner', price }, {})), /Genuine product/);
  }
  for (const k of ['category', 'brand', 'home']) assert.doesNotMatch(DEFAULT_TEMPLATES[k].description + DEFAULT_TEMPLATES[k].ogDescription, /genuine/i);
});

test('an old default template saved in the settings counts as the default; an owner text is kept', () => {
  const old = 'Buy genuine {name_lower} online in Bangladesh.[ {description}] Best prices and fast delivery in Dhaka.';
  const oldProduct = '{if price}Buy {product_name} at ৳{price} in Bangladesh. Genuine product, fast delivery in Dhaka[ and cash on delivery].{else}{product_name} from {site_name_full}, Dhaka. Genuine product with fast delivery in Dhaka. Call or message us for the latest price.{/if}';
  const s = mergeSeoSettings({ templates: { category: { description: old, ogDescription: old }, product: { description: oldProduct }, brand: { description: 'Genuine {brand} from us.' } } });
  assert.equal(s.templates.category.description, DEFAULT_TEMPLATES.category.description);
  assert.equal(s.templates.category.ogDescription, DEFAULT_TEMPLATES.category.ogDescription);
  assert.equal(s.templates.product.description, DEFAULT_TEMPLATES.product.description);
  assert.equal(s.templates.brand.description, 'Genuine {brand} from us.');
});

test('import clutter is removed from HTML without breaking the markup', () => {
  const cases = [
    ['<h2>Quick Overview</h2>\n<h4>Call For Price</h4>\n<p>Call/WhatsApp: +8801977554401-02</p>\n<p>Model: CB435A</p>', '<p>Model: CB435A</p>'],
    ['<h2>Quick Overview</h2>\n<p>Call/WhatsApp +8801977554401-02,<br />\nTNT+8802-58317706-58317707.</p>\n<h2>Key Features</h2>', '<h2>Key Features</h2>'],
    ['<h2>Quick OverView</h2>\n<h4><strong>Call/WhatsApp: +8801977554401-03</strong></h4>\n<p>Brand: Canon</p>', '<p>Brand: Canon</p>'],
    ['<p><strong>Call/WhatsApp:</strong> +8801977554401-02<br />\n<strong>TNT:</strong> +88029339748<br />\n<strong>Email:</strong> info@example.com</p>', '<p><strong>Email:</strong> info@example.com</p>'],
    ['<p>Call/WhatsApp: <strong>+</strong>8801977554401</p>\n<p>Page yield: 1500</p>', '<p>Page yield: 1500</p>']
  ];
  for (const [from, want] of cases) assert.equal(cleanImported(from).replace(/\n+/g, '\n'), want, from);
});

test('import clutter is removed from plain text', () => {
  const to = s => plain(cleanImported(s));
  assert.equal(to('Quick Overview Call/WhatsApp: +8801977554401-02. Model: HP 230A'), 'Model: HP 230A');
  assert.equal(to('Quick Overview Call For Price Call/WhatsApp +8801977554401-06, TNT+8802-58317706-58317707,9339748. Model: Epson L3250'), 'Model: Epson L3250');
  assert.equal(to('Call For Price Call: 8801977554401-03, Quick Overview Printing Color: Black'), 'Printing Color: Black');
  assert.equal(to('Quick Overview Call:Number+8801977554401-06 Toner Color: Black'), 'Toner Color: Black');
  assert.equal(to('Quick Overview Call For Price'), '');
  assert.equal(to('For details call us 01977554401-07 or mail us.'), 'For details or mail us.');
  assert.equal(to('Hotline: 01977554401, Phone: +880258317706'), '');
  assert.equal(to('Quick Overview Call/WhatsApp +880197755440Call for price1-02, TNT+8802-58317706-58317707. Done'), 'Done');
});

test('model numbers, part numbers, yields, prices and barcodes are left alone', () => {
  for (const s of [
    'HP 12A (Q2612A) Toner, page yield 2000 pages, price 4,500 BDT', 'Part No: 106R01634 / MPN 950XDB-KC3', 'EAN 8801643123456 and 8806092000000', 'Product code 01712345678 only',
    'Canon NPG-59 C-EXV42 yield 10200; Ricoh MP 2014AD 842128', 'Intel Core i7-1165G7, Mobile Printing: Apple AirPrint', 'This is a quick overview of the printer.', 'Please call for price and availability.',
    'Phone: supports 1200 x 1200 dpi', '<p>Call button, 30000 pages</p>', '<a href="tel:+8801977554401">Ring us</a>', ''
  ]) assert.equal(cleanImported(s), s, s);
  assert.equal(cleanImported(null), '');
  assert.equal(cleanImported('Call/WhatsApp: 01977554401 - 2 year warranty').includes('2 year warranty'), true);
});

test('one product title and description for the page head and the API', () => {
  const x = { id: 5, name: 'HP 12A Compatible Toner', price: 900, sku: 'S5', meta_title: 'HP 12A | AR Trade', meta_desc: 'HP 12A. Genuine, fast delivery.' };
  const h = productHead({ x, category: 'Toner', S: mergeSeoSettings({}), site: { payments: { COD: false } } });
  assert.equal(h.title, 'HP 12A Compatible Toner – Price in BD | AR Trade'); // the imported title and description are replaced
  assert.equal(h.desc, 'Buy HP 12A Compatible Toner at ৳900 in Bangladesh. Fast delivery in Dhaka.');
  assert.equal(productHead({ x: { ...x, meta_title: 'My own title', meta_desc: 'My own words.' } }).desc, 'My own words.');
  assert.match(productHead({ x, twins: 1 }).title, /\(S5\)/);
  const m = productHead({ x, meta: { meta_title: 'From the SEO editor', meta_description: 'word '.repeat(60) } });
  assert.equal(m.title, 'From the SEO editor');
  assert.ok(m.desc.length <= 160);
  assert.match(productHead({ x, S: mergeSeoSettings({ templates: { product: { title: '{product_name} in Dhaka' } } }) }).title, /in Dhaka$/);
});

test('product plain-HTML copy has the main picture and a brand link, both escaped', () => {
  const x = { id: 1, name: 'A "B" <C>', brand: 'HP' };
  const html = productFallback({ x, price: 1, related: [], cats: [], site: {}, desc: '', img: { src: '/api/uploads/a".webp', alt: '<alt>' }, brandPage: 'hp' });
  assert.ok(html.includes('<img src="/api/uploads/a&quot;.webp" alt="&lt;alt&gt;">'));
  assert.ok(html.includes('<dt>Brand</dt><dd><a href="/brand/hp">HP</a></dd>'));
  const bare = productFallback({ x, price: 1, related: [], cats: [], site: {}, desc: '' });
  assert.ok(!bare.includes('<img') && bare.includes('<dd>HP</dd>'));
});

test('a Product with only a rating or review is not an error; one with nothing still is', () => {
  const p = { '@type': 'Product', name: 'T', image: 'i', sku: 's', brand: 'b' };
  assert.deepEqual(validateLd([{ ...p, aggregateRating: { ratingValue: '5.0', reviewCount: 1 } }], 'product'), []);
  assert.deepEqual(validateLd([p], 'product').map(x => x.code), ['product_offers_missing']);
  assert.deepEqual(validateLd([{ '@type': 'BreadcrumbList', itemListElement: [{ position: 1, name: 'Home', item: '/' }] }], 'product'), []); // the price-0 page
});

test('mostly Bangla text', () => {
  assert.equal(mostlyBangla('প্রিন্টার সার্ভিসিং ঢাকা HP'), true);
  assert.equal(mostlyBangla('Printer servicing in Dhaka (ঢাকা)'), false);
  assert.equal(mostlyBangla(''), false);
});

test('the sitemap cache never holds more than its cap', async () => {
  const c = makeSitemapCache({ max: 3 });
  for (let i = 0; i < 10; i++) await c.get('host' + i, async () => ({ body: 'x' }));
  assert.deepEqual([...Array(10).keys()].filter(i => c.peek('host' + i)), [7, 8, 9]);
  await c.get('host9', async () => ({ body: 'y' }), true); // a rebuild of a kept key evicts nothing
  assert.ok(c.peek('host7'));
});

test('the page-extra API is open to search engines like the other page APIs', () => assert.ok(PUBLIC_READ_APIS.includes('/api/page-extra')));

test('the text cleaner finishes quickly on text that used to make it backtrack for minutes', () => {
  const t = Date.now();
  for (const s of ['call '.repeat(8000), 'call/or '.repeat(5000), 'phone number '.repeat(4000), 'call' + ' '.repeat(40000) + 'x', ' '.repeat(40000) + 'quick overview', '+8801977554401' + ' '.repeat(40000), '+8801977554401 , '.repeat(3000)]) cleanImported(s);
  assert.ok(Date.now() - t < 5000, 'took ' + (Date.now() - t) + ' ms');
});
