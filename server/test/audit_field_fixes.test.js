// Regression tests for the field / marketing audit. The real routers run against a fake pool: no database, no mail, loopback only.
// Run with:  npm test
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../src/db.js';

process.env.JWT_SECRET ||= 'audit-field-test-secret-0123456789abcdef';

// ---- fake database: each test installs `db`, a (sql, args) => rows function; every answer arrives a tick later so races can happen ----
let db = () => [];
const log = [];
const run = async (sql, args = []) => { await new Promise(r => setImmediate(r)); log.push({ sql, args }); return [await db(sql, args)]; };
const original = { query: pool.query, getConnection: pool.getConnection };
pool.query = run;
pool.getConnection = async () => ({ query: run, beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release: () => {} });

const { secret } = await import('../src/util.js');
const { guard } = await import('../src/admin.js');
const load = async p => (await import(p)).default;
const forgot = await load('../src/field/modules/forgot.js');
const week = await load('../src/field/modules/week.js');
const attendance = await load('../src/field/core/attendance.js');
const expenses = await load('../src/field/core/expenses.js');
const deliveries = await load('../src/field/modules/deliveries.js');
const leave = await load('../src/field/modules/leave.js');
const purchase = await load('../src/field/modules/purchase.js');
const reports = await load('../src/field/modules/reports.js');
const { invoiceRefsText } = await import('../src/field/modules/payments.js');
const { moduleGate, dropModuleCache } = await import('../src/field/gate.js');
const { addBdRange } = await import('../src/field/sales_util.js');
const { dateOk } = await import('../src/field/crm_util.js');
const { serialize } = await import('../src/field/core/serialize.js');
const { tick, onSubscribed } = await import('../src/mkt/worker.js');

const app = express();
app.use(express.json());
for (const [path, r] of Object.entries({ '/forgot': forgot, '/week': week, '/core': attendance, '/claims': expenses, '/deliveries': deliveries, '/leave': leave, '/purchase': purchase, '/reports': reports })) app.use(path, r);
app.use('/gated', moduleGate('purchase'), (req, res) => res.json({ ok: true }));
const server = app.listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r));
after(() => { server.close(); pool.query = original.query; pool.getConnection = original.getConnection; });

const person = (id, role) => ({ id, role, name: 'Test ' + id, status: 'Active', app_session_id: 'phone', password_hash: 'x' });
const tokenFor = s => jwt.sign({ sid: s.id, srole: s.role, sa: 'phone' }, secret(), { expiresIn: '5m' });
const call = async (method, url, { as, body } = {}) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}${url}`, {
    method, headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: 'Bearer ' + tokenFor(as) } : {}) }, body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, body: await res.json() };
};
const isGuardLookup = sql => sql === 'SELECT * FROM staff WHERE id = ?';
const throughGuard = async token => {
  let status = 200;
  await guard()({ headers: { authorization: 'Bearer ' + token } }, { status: c => ({ json: () => { status = c; } }) }, () => {});
  return status;
};

test('the password-reset token is not accepted as a signed-in session', async () => {
  const s = person(7, 'Manager');
  let codeHash = '';
  db = (sql, args) => {
    if (sql.startsWith('SELECT COUNT(*) n FROM field_reset_codes')) return [{ n: 0 }];
    if (sql.startsWith('INSERT INTO field_reset_codes')) { codeHash = args[1]; return { affectedRows: 1 }; }
    if (sql.startsWith('SELECT * FROM field_reset_codes')) return [{ id: 1, attempts: 0, code_hash: codeHash }];
    if (sql.startsWith('UPDATE')) return { affectedRows: 1 };
    return sql.includes('FROM staff') ? [s] : [];
  };
  const quiet = console.log; console.log = () => {};
  const sent = await call('POST', '/forgot/send', { body: { id: 'ART-0007', via: 'sms' } }).finally(() => { console.log = quiet; });
  const verified = await call('POST', '/forgot/verify', { body: { id: 'ART-0007', code: sent.body.devCode } });
  assert.equal(verified.status, 200);
  assert.equal(await throughGuard(verified.body.resetToken), 401);
  assert.equal(await throughGuard(tokenFor(s)), 200);
});

test('parallel wrong security codes cannot get more than five tries', async () => {
  const row = { id: 1, attempts: 0, code_hash: 'a'.repeat(64) };
  db = sql => {
    if (sql.startsWith('SELECT * FROM field_reset_codes')) return [{ ...row }];
    if (sql.startsWith('UPDATE field_reset_codes SET attempts')) { if (sql.includes('attempts < 5') && row.attempts >= 5) return { affectedRows: 0 }; row.attempts++; return { affectedRows: 1 }; }
    return sql.includes('FROM staff') ? [person(7, 'RM')] : [];
  };
  const answers = await Promise.all(Array.from({ length: 12 }, () => call('POST', '/forgot/verify', { body: { id: 'x', code: '000000' } })));
  assert.equal(answers.filter(a => a.status === 400).length, 5);
  assert.equal(answers.filter(a => a.status === 429).length, 7);
});

test('two clock-ins sent at once save one punch', async () => {
  const s = person(3, 'RM'), punches = [];
  db = (sql, args) => {
    if (isGuardLookup(sql)) return [s];
    if (sql.startsWith('SELECT type FROM field_attendance')) return punches.slice(-1);
    if (sql.startsWith('INSERT INTO field_attendance')) punches.push({ type: args[1] });
    return [];
  };
  const answers = await Promise.all([1, 2].map(() => call('POST', '/core/attendance', { as: s, body: { type: 'Clocked In' } })));
  assert.deepEqual(answers.map(a => a.status).sort(), [200, 409]);
  assert.equal(punches.length, 1);
});

test('a retry that overlaps the first request with the same clientRef saves one expense claim', async () => {
  const s = person(3, 'RM'), claims = [];
  const row = c => ({ id: c.id, name: s.name, title: 'Rickshaw', category: 'Transport', amount: '120.00', status: 'Pending', created_utc: '2026-11-29T04:00:00Z' });
  db = (sql, args) => {
    if (isGuardLookup(sql)) return [s];
    if (sql.includes('e.client_ref = ?')) return claims.filter(c => c.ref === args[1]).map(row);
    if (sql.startsWith('INSERT INTO field_expenses')) { claims.push({ id: claims.length + 1, ref: args[5] }); return { insertId: claims.length }; }
    if (sql.includes('WHERE e.id = ?')) return claims.filter(c => c.id === args[0]).map(row);
    return [];
  };
  const body = { title: 'Rickshaw', category: 'Transport', amount: 120, clientRef: 'abc-1' };
  const [a, b] = await Promise.all([1, 2].map(() => call('POST', '/claims/expenses', { as: s, body })));
  assert.equal(claims.length, 1);
  assert.equal(a.body.id, b.body.id);
});

test('serialize keeps going after a failed job and does not mix keys', async () => {
  const seen = [];
  const bad = serialize('k', async () => { throw new Error('boom'); });
  const good = serialize('k', async () => seen.push('second'));
  await assert.rejects(bad, /boom/);
  await good;
  await serialize(null, () => seen.push('no key'));
  assert.deepEqual(seen, ['second', 'no key']);
});

test('a forgotten clock-out does not swallow the next day', async () => {
  const s = person(3, 'RM');
  const now = Date.now(), bd = ms => new Date(ms + 6 * 3600e3).toISOString().slice(0, 10);
  const today = bd(now), t0 = new Date(today + 'T00:00:00Z');
  const saturday = t0.getTime() - ((t0.getUTCDay() + 1) % 7) * 864e5;
  const at = (day, hhmm) => new Date(`${new Date(saturday + day * 864e5).toISOString().slice(0, 10)}T${hhmm}:00+06:00`).toISOString();
  db = sql => {
    if (isGuardLookup(sql)) return [s];
    if (sql.startsWith('SELECT type,')) return [{ type: 'Clocked In', at: at(0, '09:00') }, { type: 'Clocked In', at: at(1, '09:05') }, { type: 'Clocked Out', at: at(1, '17:05') }];
    return [];
  };
  const { body } = await call('GET', '/week', { as: s });
  assert.equal(body.days[1].worked, true);
  assert.equal(body.days[1].firstIn, at(1, '09:05'));
  assert.equal(body.days[1].hours, 8);
  assert.ok(body.days[0].hours <= 15, 'the open day stops at its own midnight');
});

test('delivery counts cover every delivery, not only the 200 that are listed', async () => {
  const s = person(2, 'Manager');
  db = sql => {
    if (isGuardLookup(sql)) return [s];
    if (sql.startsWith('SELECT COUNT(*) n, COALESCE(SUM(d.status')) return [{ n: 500, pend: '20', amt: '90000' }];
    return [];
  };
  const { body } = await call('GET', '/deliveries', { as: s });
  assert.deepEqual(body.counts, { pending: 20, delivered: 480, all: 500 });
  assert.equal(body.pendingAmount, 90000);
  assert.equal(body.percent, 96);
});

test('leave for next year is checked against next year, and an absurd period is refused', async () => {
  const s = person(3, 'RM');
  const next = Number(new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 4)) + 1;
  db = (sql, args) => {
    if (isGuardLookup(sql)) return [s];
    if (sql.startsWith('SELECT COUNT(*) n FROM field_leave_requests')) return [{ n: 0 }];
    if (sql.startsWith('SELECT type, SUM(days)')) return args[1].startsWith(String(next)) ? [] : [{ type: 'Casual', used: 10 }]; // this year is used up
    if (sql.startsWith('INSERT INTO field_leave_requests')) return { insertId: 9 };
    if (sql.includes('WHERE l.id = ?')) return [{ id: 9, staff_id: 3, role: 'RM', type: 'Casual', from_date: `${next}-01-04`, to_date: `${next}-01-05`, days: 2, status: 'Open' }];
    return [];
  };
  const ok = await call('POST', '/leave', { as: s, body: { type: 'Casual', from: `${next}-01-04`, to: `${next}-01-05`, reason: 'family trip' } });
  assert.equal(ok.status, 200);
  const huge = await call('POST', '/leave', { as: s, body: { type: 'Unpaid', from: `${next}-01-04`, to: '9999-12-31', reason: 'a long one' } });
  assert.equal(huge.status, 400);
});

test('a rejected purchase order cannot be reopened after the requisition got a new order', async () => {
  const s = person(4, 'Purchase Officer');
  let writes = 0;
  db = sql => {
    if (isGuardLookup(sql)) return [s];
    if (sql.includes('FROM field_purchase_orders p')) return [{ id: 'PO-0884', pr_id: 'PR-0218', staff_id: 4, status: 'Rejected', grand_total: 1 }];
    if (sql.startsWith('SELECT status FROM field_purchase_requests')) return [{ status: 'Ordered' }];
    if (sql.startsWith('SELECT id FROM field_purchase_orders WHERE pr_id')) return [{ id: 'PO-0885' }];
    if (/^(UPDATE|DELETE|INSERT)/.test(sql)) writes++;
    return [];
  };
  const r = await call('POST', '/purchase/orders/PO-0884/reopen', { as: s });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /PO-0885/);
  assert.equal(writes, 0);
});

test('module switches follow the role the account has now, not the one in an old token', async () => {
  dropModuleCache();
  db = sql => (sql === 'SELECT role FROM staff WHERE id = ?' ? [{ role: 'Field Officer' }] : []);
  const demoted = await call('GET', '/gated', { as: person(8, 'Admin') }); // token still says Admin
  assert.equal(demoted.status, 403);
  db = sql => (sql === 'SELECT role FROM staff WHERE id = ?' ? [{ role: 'Purchase Officer' }] : []);
  assert.equal((await call('GET', '/gated', { as: person(8, 'Field Officer') })).status, 200);
});

test('sales and collection reports compare the UTC columns without converting them again', async () => {
  const s = person(2, 'Manager');
  db = sql => (isGuardLookup(sql) ? [s] : []);
  for (const url of ['/reports/summary?type=sales&period=day', '/reports/collection?period=day', '/reports/export?name=sales', '/reports/export?name=collection', '/reports/export?name=delivery', '/reports/export?name=ledger']) {
    log.length = 0;
    assert.equal((await call('GET', url, { as: s })).status, 200, url);
    const reads = log.filter(q => /FROM field_(sales_orders|payments|deliveries) /.test(q.sql));
    assert.ok(reads.length, url);
    for (const q of reads) assert.ok(!q.sql.includes('CONVERT_TZ'), url);
  }
  log.length = 0;
  await call('GET', '/reports/export?name=expense', { as: s }); // CURRENT_TIMESTAMP column: still converted
  assert.ok(log.some(q => q.sql.includes('FROM field_expenses') && q.sql.includes('CONVERT_TZ')));
  log.length = 0;
  await call('GET', '/reports/export?name=delivery', { as: s });
  assert.ok(log.some(q => q.sql.includes('field_deliveries') && q.sql.includes("o.status <> 'Cancelled'")), 'rejected orders are not listed as waiting deliveries');
});

test('web-console date filters on UTC columns use the Bangladesh day', () => {
  const cond = [], args = [];
  addBdRange(cond, args, 'o.created_at', { query: { from: '2026-11-29', to: '2026-11-29' } });
  assert.deepEqual(cond, ['o.created_at >= ?', 'o.created_at < ?']);
  assert.deepEqual(args, ['2026-11-28 18:00:00', '2026-11-29 18:00:00']);
  const none = [];
  addBdRange(none, [], 'x', { query: { from: '2026-02-31' } });
  assert.equal(none.length, 0);
});

test('visit dates must be real calendar dates', () => {
  assert.equal(dateOk('2026-02-28'), true);
  assert.equal(dateOk('2026-02-31'), false);
  assert.equal(dateOk('tomorrow'), false);
});

test('a long receipt keeps its invoice list inside the column', () => {
  assert.equal(invoiceRefsText(['INV-1', 'INV-2 (part)']), 'INV-1, INV-2 (part)');
  const many = Array.from({ length: 60 }, (_, i) => `INV-${2200 + i}`);
  const text = invoiceRefsText(many);
  assert.ok(text.length <= 255);
  const [, left] = /, \+(\d+) more$/.exec(text);
  assert.equal(text.split(', ').length - 1 + Number(left), 60);
});

test('a campaign that cannot be prepared stays Scheduled', async () => {
  const claimed = [];
  db = (sql, args) => {
    if (sql.startsWith('SELECT * FROM mkt_campaigns')) return [{ id: 5, status: 'Scheduled', design: '{}', audience: 'offers', subj_a: 'Hi' }];
    if (sql.startsWith('SELECT s.email, p.offers')) throw new Error('connection lost');
    if (sql.startsWith('UPDATE mkt_campaigns SET status = "Sent"')) { claimed.push(args); return { affectedRows: 1 }; }
    return [];
  };
  const quiet = console.error; console.error = () => {};
  await tick().finally(() => { console.error = quiet; });
  assert.equal(claimed.length, 0);
});

test('confirming a subscription twice at once queues the welcome series once', async () => {
  const outbox = [];
  db = sql => {
    if (sql.startsWith('SELECT * FROM mkt_automations')) return [{ id: 'welcome', steps: [['Day 0', 'Welcome'], ['Day 2', 'Tips']] }];
    if (sql.startsWith('SELECT COUNT(*) n FROM mkt_outbox')) return [{ n: outbox.length }];
    if (sql.startsWith('INSERT INTO mkt_outbox')) outbox.push(1);
    return [];
  };
  await Promise.all([onSubscribed('a@example.com'), onSubscribed('A@example.com')]);
  assert.equal(outbox.length, 2);
});
