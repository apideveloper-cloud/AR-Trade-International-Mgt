// Audit regressions of the Merchant Center tools and the shop chat. No database and no outside call: the pool and fetch are fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db.js';
import { buildFeed } from '../src/merchantFeed.js';
import { itemHash } from '../src/growth/merchantMap.js';
import { diffItems, runMerchantSync, MAX_PER_RUN } from '../src/growth/merchantSync.js';
import { mountGrowthMerchantRoutes } from '../src/admin/growthMerchant.js';
import { chatReply } from '../src/chatbot.js';

const product = { id: 5, name: 'HP 12A Toner', slug: 'hp-12a', price: 900, old_price: 1000, sale_ends: '2027-01-31', stock: 2, active: 1, img: 'https://img.test/a.webp' };
const itemAt = iso => buildFeed({ base: 'https://shop.test', products: [product], now: new Date(iso) }).items[0];

test('Merchant sync: a product on sale is not "changed" just because the feed was built later', () => {
  const a = itemAt('2026-11-29T01:00:00Z'), b = itemAt('2026-11-29T01:30:00Z');
  assert.notEqual(a.sale_price_effective_date, b.sale_price_effective_date); // the start of the range is the build time
  assert.equal(itemHash(a), itemHash(b));
  const later = buildFeed({ base: 'https://shop.test', products: [{ ...product, sale_ends: '2027-02-15' }], now: new Date('2026-11-29T01:30:00Z') }).items[0];
  assert.notEqual(itemHash(a), itemHash(later)); // a new end date is a change
});

const item = pid => Object.assign({ id: 'S' + pid, title: 'T' + pid, price: '10.00 BDT' }, { pid });
const settings = { syncEnabled: true, accountId: '1', dataSourceId: '2', contentLanguage: 'en', feedLabel: 'BD' };

test('Merchant sync: products Google keeps refusing do not stop the others from being sent', async () => {
  const items = Array.from({ length: MAX_PER_RUN + 5 }, (_, i) => item(i + 1));
  const states = items.slice(0, MAX_PER_RUN).map(i => ({ product_id: i.pid, offer_id: i.id, hash: '', status: 'Error' }));
  const sent = [];
  await runMerchantSync({ deps: {
    settings: async () => settings, googleState: async () => ({ connected: true, merchantScope: true }), loadItems: async () => items,
    query: async sql => (String(sql).startsWith('SELECT') ? states : []), setIntegration: async () => {},
    api: { productInputName: () => 'n', deleteProductInput: async () => ({ ok: true }), insertProductInput: async (a, d, body) => { sent.push(body.offerId); return { ok: true }; } }
  } });
  for (let pid = MAX_PER_RUN + 1; pid <= MAX_PER_RUN + 5; pid++) assert.ok(sent.includes('S' + pid), 'new product ' + pid + ' was sent');
  assert.equal(sent.length, MAX_PER_RUN); // the rest of the run retries refused ones
});

test('Merchant sync: a product that left the feed is removed even when its last call failed', () => {
  const { remove } = diffItems([], [
    { product_id: 1, offer_id: 'S1', hash: '', status: 'Error' },
    { product_id: 2, offer_id: 'S2', hash: 'x', status: 'Synced' },
    { product_id: 3, offer_id: 'S3', hash: '', status: 'Deleted' }
  ]);
  assert.deepEqual(remove.map(r => r.pid), [1, 2]);
});

test('Merchant grid: clearing a group id or Google category saves an empty text (the columns are NOT NULL)', async () => {
  const writes = [];
  const real = pool.query;
  pool.query = async (sql, p) => { if (String(sql).startsWith('UPDATE products')) { writes.push(p); return [{ affectedRows: 1 }]; } return [[]]; };
  try {
    const routes = {};
    const add = m => (path, ...h) => { routes[m + ' ' + path] = h.at(-1); };
    mountGrowthMerchantRoutes({ get: add('GET'), post: add('POST'), delete: add('DELETE') }, () => (q, r, n) => n());
    await new Promise((resolve, reject) => routes['POST /growth/merchant/products']({ body: { changes: [{ id: 3, excluded: true, itemGroupId: '', googleCategory: '' }] } }, { json: resolve }, reject));
  } finally { pool.query = real; }
  assert.deepEqual(writes, [[1, '', '', 3]]);
});

const data = {
  products: [], cats: [{ id: 'toner', t: 'Toner' }],
  site: { phone: '01977554401', email: 'a@b.test', address: 'Santinagar', outsideFee: 150, insideFee: 60 },
  content: { faqs: [{ q: 'Wedding gift wrapping available?', a: 'Yes. Gift wrapping costs {fmt outsideFee}. Call {phone} or mail {email}, again {phone}.' }] }
};

test('chat: FAQ answers never show {phone}-style placeholders', async () => {
  const key = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  try {
    const r = await chatReply({ text: 'gift wrapping available' }, data);
    assert.equal(r.text, 'Yes. Gift wrapping costs ৳ 150. Call 01977554401 or mail a@b.test, again 01977554401.');
  } finally { if (key !== undefined) process.env.ANTHROPIC_API_KEY = key; }
});

test('chat (Claude mode): the newest message is the one sent, also when the earlier one is still unanswered', async () => {
  const key = process.env.ANTHROPIC_API_KEY, realFetch = globalThis.fetch;
  process.env.ANTHROPIC_API_KEY = 'test-key';
  let body;
  globalThis.fetch = async (u, o) => { body = JSON.parse(o.body); return { ok: true, json: async () => ({ content: [{ type: 'text', text: 'ok' }] }) }; };
  try {
    await chatReply({ text: 'and the price of delivery?', history: [{ from: 'agent', text: 'Welcome' }, { from: 'me', text: 'hello there' }] }, data);
  } finally { globalThis.fetch = realFetch; if (key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = key; }
  assert.deepEqual(body.messages, [{ role: 'user', content: 'and the price of delivery?' }]);
  assert.match(body.system, /Gift wrapping costs ৳ 150/);
  assert.doesNotMatch(body.system, /\{fmt|\{phone\}|\{email\}/);
});
