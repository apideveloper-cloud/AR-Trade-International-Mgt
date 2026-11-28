// Regression tests of the shop audit: checkout, order status changes and customer accounts. Everything runs on a fake database.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_HOST = '127.0.0.1'; process.env.DB_PORT = '1'; // never a real database, whatever server/.env says (dotenv does not overwrite these)
const { pool } = await import('../src/db.js');

const POOL_SIZE = 10; // the real connectionLimit in db.js
let used = 0;
const waiting = [];
const acquire = () => (used < POOL_SIZE ? (used++, Promise.resolve()) : new Promise(r => waiting.push(r)));
const free = () => { const next = waiting.shift(); if (next) next(); else used--; };
const tick = () => new Promise(r => setImmediate(r));

let answer = () => [[]];
let log = [];
const run = async (sql, params = []) => { await tick(); log.push({ sql: String(sql), params }); return answer(String(sql), params); };
pool.query = async (sql, params) => { await acquire(); try { return await run(sql, params); } finally { free(); } };
pool.getConnection = async () => { await acquire(); return { query: run, beginTransaction: tick, commit: tick, rollback: tick, release: free }; };
const reset = fn => { log = []; answer = fn || (() => [[]]); };

const util = await import('../src/util.js');
const { applyFlow, returnEligible } = await import('../src/flow.js');
const { mountOrderRoutes } = await import('../src/routes/orders.js');
const { mountAuthRoutes } = await import('../src/routes/auth.js');
const accountRouter = (await import('../src/account.js')).default;

const fakeApp = () => {
  const routes = {};
  const add = m => (path, ...h) => { routes[m + ' ' + path] = h.at(-1); };
  return { routes, get: add('GET'), post: add('POST'), put: add('PUT'), delete: add('DELETE'), use() {} };
};
const app = fakeApp();
mountOrderRoutes(app);
mountAuthRoutes(app);
const accountHandler = (method, path) => accountRouter.stack.find(l => l.route?.path === path && l.route.methods[method]).route.stack.at(-1).handle;

const call = async (handler, req) => {
  const out = { status: 200, body: undefined };
  const res = { status(s) { out.status = s; return this; }, json(b) { out.body = b; return this; }, append() {}, setHeader() {} };
  await handler({ params: {}, query: {}, body: {}, headers: {}, ...req }, res);
  return out;
};

test('nextSeq: a failed first CREATE TABLE is tried again (it must not block every new order until a restart)', async () => {
  let creates = 0;
  reset(sql => {
    if (sql.startsWith('CREATE TABLE IF NOT EXISTS counters') && ++creates === 1) throw new Error('database is starting');
    if (sql.startsWith('UPDATE counters')) return [{ insertId: 7 }];
    return [[]];
  });
  await assert.rejects(() => util.nextSeq('t', 'orders', 'AR-', 1));
  assert.equal(await util.nextSeq('t', 'orders', 'AR-', 1), 'AR-7');
});

const shop = { insideFee: 80, outsideFee: 150, suburbFee: 100, freeOver: 0, vatPct: 5, memberPct: 0, couponPct: 5, expressFee: 100 };
let seq = 10500;
const orderDb = sql => {
  if (sql.startsWith('SELECT k, v FROM settings')) return [[{ k: 'site', v: shop }]];
  if (sql.includes('FROM products WHERE active = 1 AND id IN')) return [[{ id: 1, name: 'Toner', price: 500, old_price: 0, stock: 100, img: '' }]];
  if (sql.startsWith('UPDATE counters')) return [{ insertId: ++seq }];
  if (sql.startsWith('UPDATE products SET stock')) return [{ affectedRows: 1 }];
  if (sql.startsWith('SELECT * FROM orders WHERE id')) return [[{ id: 'AR-1', total: 650, discount: 0, member_discount: 0 }]];
  return [[]];
};
const orderBody = { items: [{ id: 1, qty: 1 }], customer: { name: 'Rahim', phone: '01712345678' }, address: 'House 1', district: 'Khulna', partner: 'redx' };

test('checkout: more simultaneous orders than the pool has connections still all finish', async () => {
  reset(orderDb);
  const orders = Promise.all(Array.from({ length: 25 }, () => call(app.routes['POST /api/orders'], { body: orderBody })));
  let timer;
  const done = await Promise.race([orders, new Promise(r => { timer = setTimeout(() => r('hung'), 4000); })]);
  clearTimeout(timer);
  assert.notEqual(done, 'hung', 'every pool connection is held by an order that waits for one more');
  assert.deepEqual([...new Set(done.map(r => r.status))], [200]);
  assert.equal(used, 0);
});

test('checkout: "customer": null is a 400, not a server error', async () => {
  reset(orderDb);
  const r = await call(app.routes['POST /api/orders'], { body: { ...orderBody, customer: null } });
  assert.equal(r.status, 400);
});

test('order flow: a change that read the order before it was cancelled cannot bring it back', async () => {
  reset(sql => (sql.startsWith('UPDATE orders') ? [{ affectedRows: sql.includes('flow NOT IN') ? 0 : 1 }] : [[]]));
  await assert.rejects(() => applyFlow('AR-1', 'Packed', 'x'), e => e.status === 409);
  assert.equal(log.some(q => q.sql.startsWith('INSERT INTO order_history')), false);
});

test('order flow: only a refund / replacement may change a delivered order', async () => {
  reset(sql => (sql.startsWith('UPDATE orders') ? [{ affectedRows: 1 }] : [[]]));
  const blocked = async flow => { log = []; await applyFlow('AR-1', flow); return log.find(q => q.sql.startsWith('UPDATE orders SET flow')).params.at(-1); };
  assert.deepEqual(await blocked('Packed'), ['Delivered', 'Cancelled', 'Returned']);
  assert.deepEqual(await blocked('Returned'), ['Cancelled', 'Returned']);
});

test('returns: the 7 days start at delivery, also when the admin console marked the order Delivered', async () => {
  const order = { flow: 'Placed', created_at: new Date(Date.now() - 20 * 864e5), pod: null };
  reset(sql => {
    if (sql.startsWith('UPDATE orders')) return [{ affectedRows: 1 }];
    return [[]];
  });
  await applyFlow('AR-1', 'Delivered', 'handed over');
  const upd = log.find(q => q.sql.startsWith('UPDATE orders'));
  assert.match(upd.sql, /pod = COALESCE\(pod, \?\)/);
  const pod = upd.params.find(p => typeof p === 'string' && p.startsWith('{'));
  assert.equal(returnEligible({ ...order, flow: 'Delivered', pod }, 'Wrong item delivered').ok, true);
});

test('returns: a proof of delivery given by the hub is kept as it is', async () => {
  reset(sql => (sql.startsWith('UPDATE orders') ? [{ affectedRows: 1 }] : [[]]));
  await applyFlow('AR-1', 'Delivered', 'OTP verified', { pod: '{"at":1,"method":"otp"}' });
  assert.equal(log.find(q => q.sql.startsWith('UPDATE orders SET flow')).sql.match(/pod = /g).length, 1);
});

test('sign-in and forgot password by email never match another account through the digits inside the address', async () => {
  for (const [route, body] of [['POST /api/auth/login', { id: 'rahim01712345678@example.com', password: 'secret123' }], ['POST /api/auth/forgot', { id: 'rahim01712345678@example.com' }]]) {
    reset();
    await call(app.routes[route], { body });
    const q = log.find(x => x.sql.includes('FROM users WHERE email = ?'));
    assert.deepEqual(q.params, ['rahim01712345678@example.com', ''], route);
  }
});

test('sign-in by mobile number still searches the stored form', async () => {
  reset();
  await call(app.routes['POST /api/auth/login'], { body: { id: '+880 1712-345678', password: 'secret123' } });
  assert.deepEqual(log.find(x => x.sql.includes('FROM users')).params, ['+880 1712-345678', '01712345678']);
});

test('register: the internal quick-account address cannot be taken by someone else', async () => {
  reset();
  const r = await call(app.routes['POST /api/auth/register'], { body: { name: 'X', email: '01812345678@noemail.invalid', phone: '01912345678', password: 'secret123' } });
  assert.equal(r.status, 400);
  assert.equal(log.length, 0);
});

const me = { id: 5, name: 'A', email: 'a@x.com', phone: '01712345678', address: '', area: 'inside', profile: null };

test('profile: a changed mobile number must be a real one, and the internal address cannot be taken', async () => {
  const put = accountHandler('put', '/profile');
  for (const body of [{ phone: '12' }, { email: '01812345678@noemail.invalid' }]) {
    reset();
    const r = await call(put, { user: me, body });
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(log.some(q => q.sql.startsWith('UPDATE users')), false);
  }
});

test('profile: saving the form with the number and address the account already has still works', async () => {
  const quick = { ...me, email: '01712345678@noemail.invalid', phone: '01712345678' };
  reset(sql => (sql.startsWith('SELECT * FROM users') ? [[quick]] : sql.startsWith('UPDATE') ? [{ affectedRows: 1 }] : [[]]));
  const r = await call(accountHandler('put', '/profile'), { user: quick, body: { name: 'A', phone: quick.phone, email: quick.email } });
  assert.equal(r.status, 200);
});

test('PUT /api/auth/me: a changed mobile number must be a real one', async () => {
  reset(sql => (sql.startsWith('SELECT * FROM users') ? [[me]] : [[]]));
  const r = await call(app.routes['PUT /api/auth/me'], { user: { id: 5 }, body: { phone: '12' } });
  assert.equal(r.status, 400);
  assert.equal(log.some(q => q.sql.startsWith('UPDATE users')), false);
});
