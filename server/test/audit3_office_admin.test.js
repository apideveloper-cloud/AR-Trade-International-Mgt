// Regression tests for the third office / admin audit (2026-12-02). Everything runs against a fake database: nothing connects to MySQL.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db.js';
import { invRouter } from '../src/inventory.js';
import adminRouter from '../src/admin.js';
import { like } from '../src/adminHelpers.js';
import { isDay } from '../src/overview/dates.js';
import { vendorBody } from '../src/inventory/pure.js';

const realQuery = pool.query, realConn = pool.getConnection;
let handler, calls, connHandler, ended;
const norm = s => s.replace(/\s+/g, ' ').trim();
pool.query = async (sql, args) => { calls.push([norm(sql), args]); return handler(norm(sql), args); };
pool.getConnection = async () => {
  const run = connHandler || handler;
  return {
    beginTransaction: async () => {}, commit: async () => { ended.push('commit'); }, rollback: async () => { ended.push('rollback'); }, release: () => {},
    query: async (sql, args) => { calls.push([norm(sql), args]); return run(norm(sql), args); }
  };
};
beforeEach(() => { calls = []; ended = []; connHandler = null; handler = () => [[]]; });
after(async () => { pool.query = realQuery; pool.getConnection = realConn; await pool.end().catch(() => {}); });

const find = (router, method, path) => {
  for (const l of router.stack) {
    if (l.route && l.route.path === path && l.route.methods[method]) return l.route.stack.at(-1).handle;
    if (l.handle?.stack) { const h = find(l.handle, method, path); if (h) return h; }
  }
  return null;
};
async function call(router, method, path, { body = {}, params = {}, query = {}, staff = { id: 1, name: 'Boss', role: 'Master Admin' } } = {}) {
  const h = find(router, method, path);
  assert.ok(h, 'route ' + method + ' ' + path);
  const out = { status: 200, body: undefined };
  const res = { status(s) { out.status = s; return this; }, json(b) { out.body = b; return this; }, set() { return this; }, send(b) { out.body = b; return this; } };
  const log = console.error; console.error = () => {};
  try { await h({ body, params, query, staff, headers: {} }, res); } finally { console.error = log; }
  return out;
}

test('a typed % _ or backslash in a list search is looked for as itself, not used as a wildcard', () => {
  assert.equal(like('50%'), '%50\\%%');
  assert.equal(like('a_b'), '%a\\_b%');
  assert.equal(like('a\\b'), '%a\\\\b%');
  assert.equal(like('  toner '), '%toner%');
  assert.equal(like(undefined), '%%');
});

test('the dashboard "as of" day must be a real calendar day', () => {
  assert.ok(isDay('2026-12-02'));
  assert.ok(isDay('2028-02-29'));
  assert.ok(!isDay('2026-13-45'));
  assert.ok(!isDay('2026-02-31'));
  assert.ok(!isDay('2026-2-3'));
  assert.ok(!isDay(undefined));
});

test('a vendor opening balance the database cannot hold is refused with 400', () => {
  assert.equal(vendorBody({ name: 'A', opening: -2500.4 }).opening, -2500);
  assert.equal(vendorBody({ name: 'A', opening: 'abc' }).opening, 0);
  for (const bad of [1e12, -1e12, Infinity, '1e999']) assert.throws(() => vendorBody({ name: 'A', opening: bad }), e => e.status === 400);
});

test('editing a vendor with a huge opening balance answers 400, not a server error', async () => {
  const r = await call(invRouter, 'put', '/vendors/:id', { params: { id: '3' }, body: { name: 'Acme', opening: 1e15 } });
  assert.equal(r.status, 400);
  assert.ok(!calls.some(c => c[0].startsWith('UPDATE field_vendors')));
});

test('a normal vendor edit still saves its opening balance', async () => {
  handler = sql => (sql.startsWith('UPDATE field_vendors') ? [{ affectedRows: 1 }] : [[]]);
  const r = await call(invRouter, 'put', '/vendors/:id', { params: { id: '3' }, body: { name: 'Acme', opening: '15000' } });
  assert.equal(r.status, 200);
  const up = calls.find(c => c[0].startsWith('UPDATE field_vendors'));
  assert.ok(up.at(1).includes(15000));
});

test('product specs are replaced in one transaction: a failed insert rolls back instead of leaving the product without specs', async () => {
  handler = sql => (sql.startsWith('SELECT id FROM products') ? [[{ id: 5 }]] : [[]]);
  connHandler = sql => { if (sql.startsWith('INSERT INTO product_specs')) throw new Error('boom'); return [{}]; };
  const r = await call(adminRouter, 'put', '/products/:id/specs', { params: { id: '5' }, body: { specs: [{ name: 'Yield', value: '2000 pages' }] } });
  assert.equal(r.status, 500);
  assert.deepEqual(ended, ['rollback']);
  assert.ok(calls.some(c => c[0].startsWith('DELETE FROM product_specs')), 'the delete ran, but inside the transaction');
  assert.ok(!calls.some(c => c[0].startsWith('UPDATE products SET edited')));
});

test('saving product specs still works and commits', async () => {
  handler = sql => (sql.startsWith('SELECT id FROM products') ? [[{ id: 5 }]] : [[]]);
  connHandler = () => [{}];
  const r = await call(adminRouter, 'put', '/products/:id/specs', { params: { id: '5' }, body: { specs: [{ name: 'Yield', value: '2000 pages' }, { name: '', value: 'x' }] } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, count: 1 });
  assert.deepEqual(ended, ['commit']);
});
