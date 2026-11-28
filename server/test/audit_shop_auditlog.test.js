// Regression test of the shop audit: Express matches paths whatever their letter case, so the audit log must too. Fake database.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_HOST = '127.0.0.1'; process.env.DB_PORT = '1';
const { pool } = await import('../src/db.js');
const writes = [];
pool.query = async (sql, params) => { if (String(sql).startsWith('INSERT INTO audit_log')) writes.push(params); return [[]]; };
const { auditMiddleware } = await import('../src/audit.js');

const send = async (originalUrl, baseUrl, path, method = 'PUT') => {
  writes.length = 0;
  let finish;
  const req = { method, originalUrl, baseUrl, route: { path }, params: { id: 'AR-1' }, body: { status: 'Cancelled' }, headers: {}, ip: '1.2.3.4', socket: {} };
  const res = { statusCode: 200, json() {}, on: (e, f) => { finish = f; } };
  auditMiddleware(req, res, () => {});
  finish?.();
  await new Promise(r => setImmediate(r));
  return writes[0];
};

test('a staff change is logged however the address is capitalised, with the same description', async () => {
  const normal = await send('/api/admin/orders/AR-1/status', '/api/admin', '/orders/:id/status');
  const shouting = await send('/API/Admin/orders/AR-1/status', '/API/Admin', '/orders/:id/status');
  assert.ok(normal, 'the normal spelling is logged');
  assert.ok(shouting, 'the capitalised spelling is logged too');
  assert.deepEqual(shouting.slice(3, 8), normal.slice(3, 8)); // module, action, entity, entity id, method
});

test('GPS pings are still skipped in any spelling', async () => {
  assert.equal(await send('/api/Field/Track', '/api/Field', '/track', 'POST'), undefined);
});
