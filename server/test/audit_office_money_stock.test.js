// Regression tests for the office audit (purchasing, vendor money, delivery hub, team, quotations, catalogue, settings).
// Everything runs against a fake database: nothing connects to MySQL.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { pool } from '../src/db.js';
import { secret } from '../src/util.js';
import { invRouter } from '../src/inventory.js';
import { hubRouter, liveRouter } from '../src/hub.js';
import { quoteRouter } from '../src/quotation.js';
import adminRouter, { guard } from '../src/admin.js';

const realQuery = pool.query, realConn = pool.getConnection;
let handler, calls, connHandler;
const norm = s => s.replace(/\s+/g, ' ').trim();
// what MySQL always answers for the numbering statements: an aggregate gives one row, and a record number is taken on the transaction's own connection
const numbering = sql => (sql.includes('MAX(CAST(SUBSTRING(invoice_no') ? [[{ n: 0 }]] : null);
const taken = sql => (sql.startsWith('UPDATE counters SET v = LAST_INSERT_ID') ? [{ insertId: 1002 }] : null);
pool.query = async (sql, args) => { calls.push([norm(sql), args]); return handler(norm(sql), args); };
pool.getConnection = async () => {
  const run = connHandler || handler;
  return { beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release: () => {}, query: async (sql, args) => { calls.push([norm(sql), args]); return taken(norm(sql)) || run(norm(sql), args); } };
};
beforeEach(() => { calls = []; connHandler = null; handler = sql => numbering(sql) || [[]]; });
after(async () => { pool.query = realQuery; pool.getConnection = realConn; await pool.end().catch(() => {}); });

const find = (router, method, path) => {
  for (const l of router.stack) {
    if (l.route && l.route.path === path && l.route.methods[method]) return l.route.stack.at(-1).handle;
    if (l.handle?.stack) { const h = find(l.handle, method, path); if (h) return h; }
  }
  return null;
};
/** Runs a route's own handler (after the guard) and returns { status, body }. */
async function call(router, method, path, { body = {}, params = {}, query = {}, staff = { id: 1, name: 'Boss', role: 'Master Admin' } } = {}) {
  const h = find(router, method, path);
  assert.ok(h, 'route ' + method + ' ' + path);
  const out = { status: 200, body: undefined };
  const res = { status(s) { out.status = s; return this; }, json(b) { out.body = b; return this; }, set() { return this; }, send(b) { out.body = b; return this; } };
  const log = console.error; console.error = () => {};
  try { await h({ body, params, query, staff, headers: {} }, res); } finally { console.error = log; }
  return out;
}

/**
 * A connection that behaves like MySQL's default REPEATABLE READ: the first plain (non-locking) SELECT fixes the snapshot,
 * locking reads always see the latest committed rows. `onLock` runs when the row lock is granted, i.e. the other request
 * has just committed.
 */
function repeatableRead(committed, lockPattern, onLock, answer) {
  let snap = null, granted = false;
  return (sql, args) => {
    const locking = / FOR (UPDATE|SHARE)$/.test(sql);
    if (locking && lockPattern.test(sql) && !granted) { granted = true; onLock(committed); }
    // MySQL: FOR UPDATE on the outer query does not make a sub-query a locking read, so a sub-query still reads the snapshot
    const plainPart = sql.startsWith('SELECT') && (!locking || sql.includes('(SELECT'));
    if (plainPart && !snap) snap = structuredClone(committed);
    return answer(sql, args, locking ? committed : snap || committed, snap || committed);
  };
}

// ---------- vendor payments ----------
test('two payments at once cannot pay the same purchase twice', async () => {
  const db = { payments: [] };
  handler = sql => (sql.startsWith('UPDATE counters') ? [{ insertId: 1002 }] : [[]]);
  connHandler = repeatableRead(db, /FROM stock_receipts/, d => d.payments.push({ receipt: 'GRN-1', amount: 1000 }), (sql, args, view, snapshot) => {
    const sub = sql.includes('FROM stock_receipts') ? snapshot : view; // the "paid" sub-query inside the locking statement
    const paid = sub.payments.reduce((a, p) => a + p.amount, 0);
    if (sql.includes('FROM field_vendors')) return [[{ id: 7, name: 'V' }]];
    if (sql.includes('FROM stock_receipts')) return [[{ id: 'GRN-1', total: 1000, vendor_id: 7, status: 'Stocked', paid }]];
    if (sql.includes('FROM vendor_payments')) return [[{ paid }]];
    if (sql.startsWith('INSERT INTO vendor_payments')) return [{}];
    return [[]];
  });
  const r = await call(invRouter, 'post', '/payments', { body: { vendorId: 7, receiptId: 'GRN-1', amount: 1000 } });
  assert.equal(r.status, 409, 'the second payment must be refused, the first one already paid the bill');
  assert.ok(!calls.some(c => c[0].startsWith('INSERT INTO vendor_payments')));
});

test('a normal payment against a purchase is still recorded', async () => {
  handler = sql => (sql.startsWith('UPDATE counters') ? [{ insertId: 1002 }] : [[]]);
  connHandler = sql => {
    if (sql.includes('FROM field_vendors')) return [[{ id: 7, name: 'V' }]];
    if (sql.includes('FROM stock_receipts')) return [[{ id: 'GRN-1', total: 1000, vendor_id: 7, status: 'Approved', paid: 400 }]];
    if (sql.startsWith('SELECT') && sql.includes('FROM vendor_payments')) return [[{ paid: 400 }]];
    return [{}];
  };
  const r = await call(invRouter, 'post', '/payments', { body: { vendorId: 7, receiptId: 'GRN-1', amount: 600 } });
  assert.deepEqual(r.body, { id: 'VPY-1002', amount: 600 });
});

test('a payment above the largest amount we can store is refused, not silently cut to 100,000,000', async () => {
  handler = sql => (sql.startsWith('UPDATE counters') ? [{ insertId: 1002 }] : [[]]);
  connHandler = sql => (sql.includes('FROM field_vendors') ? [[{ id: 7, name: 'V' }]] : [{}]);
  const r = await call(invRouter, 'post', '/payments', { body: { vendorId: 7, amount: 150000000 } });
  assert.equal(r.status, 400);
  assert.ok(!calls.some(c => c[0].startsWith('INSERT INTO vendor_payments')));
});

// ---------- purchases ----------
test('two purchases at once cannot both receive the same purchase order', async () => {
  const db = { receipts: [] };
  handler = sql => (sql.startsWith('UPDATE counters') ? [{ insertId: 1002 }] : sql.includes('MAX(') ? [[{ n: 0 }]] : [[]]);
  connHandler = repeatableRead(db, /FROM field_purchase_orders/, d => d.receipts.push({ id: 'GRN-1001', po: 'PO-1' }), (sql, args, view) => {
    if (sql.includes('FROM field_vendors')) return [[{ id: 7, name: 'V' }]];
    if (sql.includes('FROM products')) return [[{ id: 5, name: 'Toner' }]];
    if (sql.includes('FROM field_purchase_orders')) return [[{ vendor_id: 7, status: 'Approved' }]];
    if (sql.includes('FROM stock_receipts WHERE po_id')) return [view.receipts.filter(x => x.po === args[0])];
    return [{}];
  });
  const r = await call(invRouter, 'post', '/receipts', { body: { vendorId: 7, poId: 'PO-1', lines: [{ productId: 5, qty: 2, unitCost: 100 }] } });
  assert.equal(r.status, 409);
  assert.ok(!calls.some(c => c[0].startsWith('INSERT INTO stock_receipts')));
});

test('a null row in the posted lines is skipped instead of crashing the server', async () => {
  connHandler = sql => (sql.includes('FROM field_vendors') ? [[{ id: 7, name: 'V' }]] : [[]]);
  const r = await call(invRouter, 'post', '/receipts', { body: { vendorId: 7, lines: [null] } });
  assert.equal(r.status, 400);
  const a = await call(invRouter, 'post', '/receipts/:id/stock-in', { params: { id: 'GRN-1' }, body: { lines: [null] } });
  assert.equal(a.status, 404);
});

// ---------- vendors ----------
test('deleting a vendor with a non-numeric id says not found', async () => {
  handler = (sql, args) => { if (args?.some(Number.isNaN)) throw new Error("Unknown column 'NaN'"); return [[{ n: 0 }]]; };
  const r = await call(invRouter, 'delete', '/vendors/:id', { params: { id: 'abc' } });
  assert.equal(r.status, 404);
});

test('editing a vendor that does not exist says not found', async () => {
  handler = () => [{ affectedRows: 0 }];
  const r = await call(invRouter, 'put', '/vendors/:id', { params: { id: '999' }, body: { name: 'X' } });
  assert.equal(r.status, 404);
});

// ---------- delivery hub ----------
test('a closed order cannot be moved to another rider or courier (its cash would be lost)', async () => {
  handler = sql => (sql.startsWith('SELECT flow FROM orders') ? [[{ flow: 'Delivered' }]] : sql.includes('FROM staff') ? [[{ id: 4 }]] : [{ affectedRows: 1 }]);
  for (const [path, body] of [['/orders/:id/rider', { riderId: null }], ['/orders/:id/rider', { riderId: 4 }], ['/orders/:id/courier', { courier: 'Pathao' }]]) {
    const r = await call(hubRouter, 'put', path, { params: { id: 'AR-1' }, body });
    assert.equal(r.status, 400, path);
  }
  assert.ok(!calls.some(c => c[0].startsWith('UPDATE orders')));
});

test('an open order can still be assigned; an unknown order is 404', async () => {
  handler = sql => (sql.startsWith('SELECT flow FROM orders') ? [[{ flow: 'Packed' }]] : sql.includes('FROM staff') ? [[{ id: 4 }]] : [{ affectedRows: 1 }]);
  assert.deepEqual((await call(hubRouter, 'put', '/orders/:id/rider', { params: { id: 'AR-1' }, body: { riderId: 4 } })).body, { ok: true });
  handler = () => [[]];
  assert.equal((await call(hubRouter, 'put', '/orders/:id/courier', { params: { id: 'AR-9' }, body: { courier: 'Pathao' } })).status, 404);
});

test('a return that another request resolved a moment ago is not resolved again', async () => {
  handler = sql => {
    if (sql.includes('FROM order_returns')) return [[{ id: 3, order_id: 'AR-1', status: 'Requested', total: 500, reason: 'Wrong item delivered' }]];
    if (sql.startsWith('UPDATE order_returns')) return [{ affectedRows: sql.includes('status = "Requested"') ? 0 : 1 }];
    return [{ affectedRows: 1 }];
  };
  const r = await call(hubRouter, 'put', '/returns/:orderId', { params: { orderId: 'AR-1' }, body: { action: 'refund' } });
  assert.equal(r.status, 400);
  assert.ok(!calls.some(c => c[0].startsWith('UPDATE orders')), 'the order must not be moved to Returned');
});

test('a second return request that races the first answers 409, not 500', async () => {
  handler = sql => {
    if (sql.startsWith('SELECT * FROM orders')) return [[{ id: 'AR-1', customer_phone: '01712345678', flow: 'Delivered', pod: { at: Date.now() }, created_at: new Date() }]];
    if (sql.startsWith('INSERT INTO order_returns')) throw Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' });
    return [[]];
  };
  const r = await call(liveRouter, 'post', '/return', { body: { id: 'AR-1', phone: '01712345678', reason: 'Wrong item delivered' } });
  assert.equal(r.status, 409);
});

// ---------- admin orders ----------
test('an order whose rider cash is not handed in yet cannot be deleted', async () => {
  handler = sql => (sql.startsWith('SELECT') ? [[{ status: 'Cancelled', flow: 'Returned', cod_collected: 900, cod_deposited_at: null }]] : [{}]);
  const r = await call(adminRouter, 'delete', '/orders/:id', { params: { id: 'AR-1' } });
  assert.equal(r.status, 409);
  assert.ok(!calls.some(c => c[0].startsWith('DELETE')));
});

test('a cancelled order without outstanding cash can still be deleted', async () => {
  handler = sql => (sql.startsWith('SELECT') ? [[{ status: 'Cancelled', cod_collected: 0, cod_deposited_at: null }]] : [{}]);
  assert.deepEqual((await call(adminRouter, 'delete', '/orders/:id', { params: { id: 'AR-1' } })).body, { ok: true });
});

// ---------- catalogue ----------
const productRow = { id: 9, category_id: 'toner', brand: 'HP', name: 'T', price: 100, old_price: 0, stock: 3, active: 1, gallery: '[]' };
const catalogueDb = sql => {
  if (sql.startsWith('SELECT price, old_price, stock')) return [[{ ...productRow, stock_status: 'auto', sale_ends: null }]];
  if (sql.startsWith('SELECT id FROM categories')) return [[{ id: 'toner' }]];
  if (sql.startsWith('SELECT * FROM products')) return [[productRow]];
  return [{ affectedRows: 1 }];
};

test('saving the product form does not put the old stock figure back', async () => {
  handler = catalogueDb;
  // the form loaded the product when stock was 10; since then sales took it to 3. The stock box on the form is read only.
  const r = await call(adminRouter, 'put', '/products/:id', { params: { id: '9' }, body: { name: 'T', cat: 'toner', brand: 'HP', price: 100, old: 0, stock: 10, description: 'new text' } });
  assert.equal(r.status, 200);
  const upd = calls.find(c => c[0].startsWith('UPDATE products SET'));
  assert.ok(!/\bstock = \?/.test(upd[0]), upd[0]);
});

test('a deliberate stock-only change is still applied', async () => {
  handler = catalogueDb;
  await call(adminRouter, 'put', '/products/:id', { params: { id: '9' }, body: { stock: 7 } });
  assert.match(calls.find(c => c[0].startsWith('UPDATE products SET'))[0], /\bstock = \?/);
});

test('an unknown category is a 400, not a database error', async () => {
  handler = sql => (sql.startsWith('SELECT id FROM categories') ? [[]] : catalogueDb(sql));
  assert.equal((await call(adminRouter, 'put', '/products/:id', { params: { id: '9' }, body: { cat: 'nope' } })).status, 400);
  assert.equal((await call(adminRouter, 'post', '/products', { body: { name: 'N', brand: 'B', cat: 'nope' } })).status, 400);
  assert.ok(!calls.some(c => c[0].startsWith('INSERT INTO products') || c[0].startsWith('UPDATE products')));
});

// ---------- team ----------
test('handing over Master Admin twice at once cannot create two Master Admins', async () => {
  handler = sql => (sql.startsWith('SELECT * FROM staff') ? [[{ id: 2, name: 'B', status: 'Active', role: 'Admin' }]] : [{}]);
  // the first request already demoted the caller, so this demotion matches nothing
  connHandler = sql => [{ affectedRows: sql.includes('SET role = "Admin"') ? 0 : 1 }];
  const r = await call(adminRouter, 'post', '/staff/:id/make-master', { params: { id: '2' }, body: { confirm: 'TRANSFER' } });
  assert.equal(r.status, 409);
  assert.ok(!calls.some(c => c[0] === 'UPDATE staff SET role = ? WHERE id = ?'));
});

const runGuard = async token => {
  const out = { status: 200, next: false, body: null };
  await guard()({ headers: { authorization: 'Bearer ' + token } }, { status(s) { out.status = s; return this; }, json(b) { out.body = b; } }, () => { out.next = true; });
  return out;
};

test('the field app password-reset token is not an admin session', async () => {
  handler = () => [[{ id: 1, status: 'Active', role: 'Admin', session_id: 'abc' }]];
  const out = await runGuard(jwt.sign({ sid: 1, purpose: 'field-reset', pv: 'x' }, secret(), { expiresIn: '10m' }));
  assert.equal(out.next, false);
  assert.equal(out.status, 401);
  assert.equal((await runGuard(jwt.sign({ sid: 1, srole: 'Admin', sj: 'abc' }, secret()))).next, true);
});

test('the guard does not send database error text to the browser', async () => {
  handler = () => { throw new Error("Access denied for user 'shop'@'db-host'"); };
  const log = console.error; console.error = () => {};
  const out = await runGuard(jwt.sign({ sid: 1, srole: 'Admin' }, secret()));
  console.error = log;
  assert.equal(out.status, 500);
  assert.equal(out.body.error, 'Server error');
});

// ---------- quotations ----------
test('two share clicks at once hand out the same link', async () => {
  let stored = null;
  handler = (sql, args) => {
    if (sql.startsWith('SELECT id, share_token')) { const row = { id: 'Q1', share_token: stored }; stored = stored || 'a'.repeat(48); return [[row]]; } // the other click saves right after this read
    if (sql.startsWith('UPDATE quotations SET share_token')) { if (sql.includes('share_token IS NULL') && stored) return [{ affectedRows: 0 }]; stored = args[0]; return [{ affectedRows: 1 }]; }
    if (sql.startsWith('SELECT share_token')) return [[{ share_token: stored }]];
    return [{ affectedRows: 1 }];
  };
  const r = await call(quoteRouter, 'post', '/:id/share', { params: { id: 'Q1' } });
  assert.equal(r.body.token, 'a'.repeat(48));
  assert.equal(stored, 'a'.repeat(48), 'the first link must keep working');
});

// ---------- settings, jobs, content ----------
const settingsDb = site => sql => (sql.startsWith('SELECT v FROM settings') ? [[{ v: JSON.stringify(site) }]] : [{ affectedRows: 1 }]);

test('clearing the coupon code in Settings really removes it', async () => {
  handler = settingsDb({ coupon: 'EID20', couponPct: 20 });
  assert.equal((await call(adminRouter, 'put', '/settings', { body: { coupon: '' } })).body.coupon, '');
  assert.equal((await call(adminRouter, 'put', '/settings', { body: {} })).body.coupon, 'EID20');
  assert.equal((await call(adminRouter, 'put', '/settings', { body: { coupon: ' new10 ' } })).body.coupon, 'NEW10');
});

test('a new job never overwrites an existing job that has the same generated id', async () => {
  let first = null;
  handler = (sql, args) => {
    if (sql.startsWith('SELECT 1 FROM jobs') || sql.startsWith('SELECT id FROM jobs')) { if (first === null) { first = args[0]; return [[{ id: args[0] }]]; } return [[]]; }
    return [{ affectedRows: 1 }];
  };
  const r = await call(adminRouter, 'post', '/jobs', { body: { title: 'T', dept: 'D' } });
  assert.ok(first, 'the generated id must be checked');
  assert.notEqual(r.body.id, first);
});

test('the job list sends the deadline as stored, so editing a job cannot move it a day', async () => {
  handler = sql => (sql.startsWith('SELECT j.*') ? [[{ id: 'J-1', deadline: new Date(), deadline_text: '2026-12-01T00:00:00', open: 1 }]] : [[]]);
  const r = await call(adminRouter, 'get', '/jobs');
  assert.match(calls.at(-1)[0], /DATE_FORMAT\(j\.deadline/);
  assert.equal(r.body[0].deadline, '2026-12-01T00:00:00');
});

test('an unknown content section such as "constructor" is refused', async () => {
  handler = settingsDb({});
  assert.equal((await call(adminRouter, 'put', '/content/:section', { params: { section: 'constructor' }, body: { value: 'x' } })).status, 404);
});

test('a null row in a content list is ignored instead of crashing', async () => {
  handler = settingsDb({});
  const r = await call(adminRouter, 'put', '/content/:section', { params: { section: 'faqs' }, body: { value: [null, { q: 'Q', a: 'A' }] } });
  assert.deepEqual(r.body.value, [{ q: 'Q', a: 'A' }]);
});

test('a Bangla blog title keeps its vowel signs in the web address', async () => {
  handler = sql => (sql.startsWith('SELECT id FROM blog_posts') ? [[]] : [{ insertId: 4 }]);
  const r = await call(adminRouter, 'post', '/blog', { body: { title: 'প্রিন্টার টোনার', body: '<p>' + 'text '.repeat(10) + '</p>' } });
  assert.equal(r.body.slug, 'প্রিন্টার-টোনার');
});
