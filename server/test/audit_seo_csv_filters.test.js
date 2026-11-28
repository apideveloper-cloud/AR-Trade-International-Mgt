import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db.js';
import { mountSeoCsvRoutes } from '../src/admin/seoCsvRoutes.js';
import { FILTERS, whereFor } from '../src/admin/seoBulkMap.js';

const real = pool.query;
const seen = [];
pool.query = async (sql, params) => { seen.push([sql, params]); return [[]]; };
after(async () => { pool.query = real; await pool.end().catch(() => {}); });

const routes = {};
mountSeoCsvRoutes({ get: (p, g, h) => (routes[p] = h), post: () => {} }, () => (req, res, next) => next());
const download = async query => {
  seen.length = 0;
  let status = 200;
  const res = { status(n) { status = n; return this; }, json() { return this; }, set() { return this; }, send() { return this; } };
  await routes['/seo/export.csv']({ query }, res);
  return { sql: seen[0]?.[0] || '', params: seen[0]?.[1], status };
};

test('the CSV download holds the same products as every filter of the list on screen', async () => {
  for (const filter of FILTERS) {
    const { sql } = await download({ filter });
    const { where } = whereFor({ filter });
    if (where) assert.ok(sql.includes(where), `${filter}: the download is not filtered`);
    else assert.ok(!/\bWHERE (?!entity_type)/.test(sql.split(') a ON')[1] || ''), `${filter}: nothing to filter`);
  }
});

test('search text and category narrow the download; an unknown filter is refused instead of exporting everything', async () => {
  const r = await download({ q: 'hp', cat: 'toner' });
  assert.ok(r.sql.includes('p.category_id = ?'));
  assert.ok(r.params.includes('toner') && r.params.includes('%hp%'));
  const bad = await download({ filter: 'no_such_filter' });
  assert.equal(bad.status, 400);
  assert.equal(bad.sql, '');
});
