// Regression tests of the shop audit: the price-check routes (kept catalogue, rate limit) and the default address. Fake database.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_HOST = '127.0.0.1'; process.env.DB_PORT = '1';
const { pool } = await import('../src/db.js');
let log = [];
let answer = () => [[]];
pool.query = async (sql, params = []) => { log.push({ sql: String(sql), params }); return answer(String(sql), params); };

const { getBootCache, setBootCache, invalidateBootCacheOnWrite } = await import('../src/middleware/cache.js');
const { mountOrderRoutes } = await import('../src/routes/orders.js');
const accountRouter = (await import('../src/account.js')).default;

const kept = (method, path) => {
  setBootCache({ ok: 1 });
  invalidateBootCacheOnWrite({ method, path }, {}, () => {});
  return !!getBootCache();
};

test('the price checks, which only read, keep the catalogue in memory', () => {
  for (const p of ['/quote', '/quote/', '/Quote', '/delivery/quote']) assert.equal(kept('POST', p), true, p);
});

test('every real write still throws the kept catalogue away (staff quotations included)', () => {
  for (const [m, p] of [['POST', '/orders'], ['PUT', '/admin/products/1'], ['POST', '/quotes'], ['POST', '/quotes/5/email'], ['DELETE', '/admin/categories/x']]) assert.equal(kept(m, p), false, p);
});

test('POST /api/quote has a rate limit, wide enough for a normal checkout', async () => {
  const routes = {};
  const add = (path, ...h) => { routes[path] = h; };
  mountOrderRoutes({ get() {}, post: add });
  const first = routes['/api/quote'][0];
  const tryAt = async n => {
    log = [];
    answer = sql => (sql.startsWith('SELECT n, reset_at FROM rate_hits') ? [[{ n, reset_at: Date.now() + 60000 }]] : [[]]);
    let passed = false, status = 200;
    await first({ ip: '1.2.3.4', headers: {}, body: {} }, { status(s) { status = s; return this; }, json() {}, setHeader() {} }, () => { passed = true; });
    return { passed, status, key: log.find(q => q.sql.startsWith('INSERT INTO rate_hits'))?.params[0] };
  };
  assert.deepEqual(await tryAt(150), { passed: true, status: 200, key: 'quote|1.2.3.4' });
  assert.deepEqual(await tryAt(201), { passed: false, status: 429, key: 'quote|1.2.3.4' });
});

/** A tiny address book that answers the statements of DELETE /addresses/:id. */
async function removeAddress(book, id) {
  let userAddress;
  log = [];
  answer = (sql, p) => {
    if (sql.startsWith('DELETE FROM user_addresses')) { const i = book.findIndex(a => String(a.id) === String(p[0]) && a.user_id === p[1]); if (i >= 0) book.splice(i, 1); return [{ affectedRows: i >= 0 ? 1 : 0 }]; }
    if (sql.startsWith('SELECT') && sql.includes('FROM user_addresses')) return [book.slice(0, 1)];
    if (sql.startsWith('UPDATE user_addresses SET is_default = 1')) { if (book.some(a => a.is_default)) return [{ affectedRows: 0 }]; book.find(a => a.id === p[0]).is_default = 1; return [{ affectedRows: 1 }]; }
    if (sql.startsWith('UPDATE users SET address')) { userAddress = p[0]; return [{ affectedRows: 1 }]; }
    return [[]];
  };
  const handler = accountRouter.stack.find(l => l.route?.path === '/addresses/:id' && l.route.methods.delete).route.stack.at(-1).handle;
  await handler({ params: { id: String(id) }, user: { id: 5 }, body: {} }, { status() { return this; }, json() {} });
  return userAddress;
}
const adr = (id, is_default, line) => ({ id, user_id: 5, is_default, line, area: 'Santinagar', thana: 'Paltan', district: 'Dhaka' });

test('deleting the default address moves the account address to the new default', async () => {
  assert.equal(await removeAddress([adr(1, 1, 'Old house'), adr(2, 0, 'New house')], 1), 'New house, Santinagar, Paltan, Dhaka');
});

test('deleting another address leaves the account address alone', async () => {
  assert.equal(await removeAddress([adr(1, 1, 'Home'), adr(2, 0, 'Office')], 2), undefined);
});
