// Regression tests of the third audit, server part 1 (storefront and core). Everything runs on a fake database.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_HOST = '127.0.0.1'; process.env.DB_PORT = '1'; // never a real database, whatever server/.env says
const { pool } = await import('../src/db.js');

let answer = () => [[]];
let log = [];
let txOpened = 0;
const run = async (sql, params = []) => { log.push({ sql: String(sql), params }); return answer(String(sql), params); };
pool.query = run;
pool.getConnection = async () => { txOpened++; return { query: run, beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release() {} }; };
const reset = fn => { log = []; txOpened = 0; answer = fn || (() => [[]]); };

const util = await import('../src/util.js');
const { mountFormRoutes } = await import('../src/routes/forms.js');
const { mountAuthRoutes } = await import('../src/routes/auth.js');
const { mountOrderRoutes } = await import('../src/routes/orders.js');
const { registerOrderRoutes } = await import('../src/hub/routesOrders.js');
const accountRouter = (await import('../src/account.js')).default;

const fakeApp = () => {
  const routes = {};
  const add = m => (path, ...h) => { routes[m + ' ' + path] = h.at(-1); };
  return { routes, get: add('GET'), post: add('POST'), put: add('PUT'), delete: add('DELETE'), use() {} };
};
const app = fakeApp();
mountFormRoutes(app); mountAuthRoutes(app); mountOrderRoutes(app); registerOrderRoutes(app);
const accountHandler = (method, path) => accountRouter.stack.find(l => l.route?.path === path && l.route.methods[method]).route.stack.at(-1).handle;

const call = async (handler, req) => {
  const out = { status: 200, body: undefined };
  const res = { status(s) { out.status = s; return this; }, json(b) { out.body = b; return this; }, append() {}, setHeader() {} };
  await handler({ params: {}, query: {}, body: {}, headers: {}, ip: '1.2.3.4', ...req }, res);
  return out;
};

test('opt-in: a second request for the same pending address within the hour sends no new mail and adds no row', async () => {
  reset(sql => (sql.startsWith('SELECT token, status') ? [[{ token: 'OPT-X', status: 'Pending', recent: 1 }]] : [[]]));
  const r = await call(app.routes['POST /api/optin'], { body: { email: 'victim@example.com' } });
  assert.deepEqual(r.body, { email: 'victim@example.com', status: 'Pending' });
  assert.equal(log.some(q => q.sql.startsWith('INSERT INTO consents')), false);
});

test('opt-in: a pending address older than an hour gets a fresh confirmation row', async () => {
  reset(sql => (sql.startsWith('SELECT token, status') ? [[{ token: 'OPT-X', status: 'Pending', recent: 0 }]] : [[]]));
  const r = await call(app.routes['POST /api/optin'], { body: { email: 'late@example.com' } });
  assert.equal(r.body.status, 'Pending');
  assert.equal(log.some(q => q.sql.startsWith('INSERT INTO consents')), true);
});

test('password reset: two requests with the same link at once, only the first changes the password', async () => {
  reset(sql => {
    if (sql.startsWith('SELECT id, user_id FROM password_resets')) return [[{ id: 3, user_id: 9 }]];
    if (sql.startsWith('UPDATE password_resets SET used_at = NOW() WHERE id')) return [{ affectedRows: 0 }]; // the other request got there first
    return [[]];
  });
  const r = await call(app.routes['POST /api/auth/reset'], { body: { token: 'abc', password: 'Passw0rdOK' } });
  assert.equal(r.status, 400);
  assert.equal(log.some(q => q.sql.startsWith('UPDATE users SET password_hash')), false);
});

test('password reset: the first request claims the link, then sets the password', async () => {
  reset(sql => {
    if (sql.startsWith('SELECT id, user_id FROM password_resets')) return [[{ id: 3, user_id: 9 }]];
    if (sql.startsWith('UPDATE password_resets SET used_at = NOW() WHERE id')) return [{ affectedRows: 1 }];
    if (sql.startsWith('SELECT * FROM users')) return [[{ id: 9, name: 'A', role: 'customer', password_hash: 'h' }]];
    return [[]];
  });
  const r = await call(app.routes['POST /api/auth/reset'], { body: { token: 'abc', password: 'Passw0rdOK' } });
  assert.equal(r.status, 200);
  const claim = log.findIndex(q => q.sql.startsWith('UPDATE password_resets SET used_at = NOW() WHERE id'));
  const setPw = log.findIndex(q => q.sql.startsWith('UPDATE users SET password_hash'));
  assert.ok(claim >= 0 && setPw > claim, 'the link is claimed before the password changes');
});

test('register: a simultaneous duplicate (unique key) is a 409, not a server error', async () => {
  reset(sql => {
    if (sql.startsWith('INSERT INTO users')) throw Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' });
    return [[]];
  });
  const r = await call(app.routes['POST /api/auth/register'], { body: { name: 'Rahim', email: 'r@example.com', password: 'Passw0rdOK', phone: '01712345678' } });
  assert.equal(r.status, 409);
});

test('quote: the same product sent twice is one line checked against the stock once', async () => {
  const shop = { insideFee: 80, outsideFee: 150, suburbFee: 100, freeOver: 0, vatPct: 5, memberPct: 0, couponPct: 5, expressFee: 100 };
  reset(sql => {
    if (sql.startsWith('SELECT k, v FROM settings')) return [[{ k: 'site', v: shop }]];
    if (sql.includes('FROM products WHERE active = 1 AND id IN')) return [[{ id: 1, name: 'Toner', price: 500, old_price: 0, stock: 5, img: '' }]];
    return [[]];
  });
  const r = await call(app.routes['POST /api/quote'], { body: { items: [{ id: 1, qty: 3 }, { id: 1, qty: 3 }], district: 'Khulna', partner: 'redx' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.count, 6);
  assert.deepEqual(r.body.short, [{ id: 1, name: 'Toner', avail: 5, qty: 6 }]); // 5 in stock, not 3 + 3 each "available"
});

test('hub: a rider id that is not a number is refused, it does not take the rider off the order', async () => {
  reset();
  const r = await call(app.routes['PUT /orders/:id/rider'], { params: { id: 'AR-1' }, body: { riderId: 'abc' }, staff: { role: 'Admin' } });
  assert.equal(r.status, 400);
  assert.equal(log.some(q => q.sql.startsWith('UPDATE orders')), false);
});

test('hub: a failed-attempt reason is cut to 255 characters before it is stored', async () => {
  reset(sql => (sql.startsWith('SELECT * FROM orders WHERE id') ? [[{ id: 'AR-1', flow: 'Out for delivery', rider_id: 4, status: 'Shipped', attempts: null }]] : [[]]));
  await call(app.routes['POST /orders/:id/fail'], { params: { id: 'AR-1' }, body: { reason: 'x'.repeat(5000) }, staff: { role: 'Delivery rider', id: 4 } });
  const upd = log.find(q => q.sql.startsWith('UPDATE orders SET attempts'));
  assert.equal(JSON.parse(upd.params[0])[0].reason.length, 255);
});

test('refill reminders: the next date counts from today in Dhaka, not from the database CURDATE()', async () => {
  reset(sql => (sql.startsWith('SELECT id FROM products') ? [[{ id: 7 }]] : [[]]));
  await call(accountHandler('post', '/reminders'), { user: { id: 5 }, body: { productId: 7, qty: 1, every: 30 } });
  const ins = log.find(q => q.sql.startsWith('INSERT INTO user_reminders'));
  assert.ok(!ins.sql.includes('CURDATE'));
  assert.ok(ins.params.includes(util.today()));
});

test('account deletion runs as one transaction', async () => {
  reset();
  const r = await call(accountHandler('delete', '/me'), { user: { id: 5 }, body: { confirm: 'DELETE' } });
  assert.equal(r.status, 200);
  assert.equal(txOpened, 1);
  assert.ok(log.some(q => q.sql.startsWith('DELETE FROM users')));
});
