// Audit regression of the live-database patch script (npm run db:patch). It runs against a fake pool and writes only to a temp file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pool } from '../src/db.js';

test('db:patch keeps dates as stored and only replaces the pictures and specifications of the exported products', async () => {
  const rows = {
    products: [{ id: 1, name: "O'Hara", sale_ends: new Date(2027, 0, 31), updated_at: new Date(2026, 10, 29, 0, 30, 5) }, { id: 2, name: 'B', sale_ends: null, updated_at: null }],
    product_images: [{ id: 10, product_id: 1, path: '/a.webp' }]
  };
  pool.query = async sql => [rows[/FROM `(\w+)`/.exec(sql)?.[1]] || []];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'db-patch-')), out = path.join(dir, 'patch.sql');
  const argv = process.argv[2];
  process.argv[2] = out;
  try {
    await import('../scripts/export-patch.js');
    const sql = fs.readFileSync(out, 'utf8');
    // a DATE comes from mysql2 as local midnight: written in UTC it would become the day before in Dhaka
    assert.match(sql, /'2027-01-31 00:00:00'/);
    assert.match(sql, /'2026-11-29 00:30:05'/);
    assert.match(sql, /'O\\'Hara'/);
    // a product created only on the live site keeps its pictures and specifications
    assert.ok(!/DELETE FROM `product_(images|specs)`;/.test(sql), 'no unconditional DELETE');
    assert.match(sql, /DELETE FROM `product_images` WHERE product_id IN \(1,2\);/);
    assert.match(sql, /DELETE FROM `product_specs` WHERE product_id IN \(1,2\);/);
    // the live site gives child rows their ids: an exported id could already belong to a live-only product's picture
    assert.match(sql, /INSERT INTO `product_images` \(`product_id`,`path`\) VALUES\n\(1,'\/a\.webp'\)/);
  } finally {
    process.argv[2] = argv;
    if (fs.existsSync(out)) fs.unlinkSync(out);
    fs.rmdirSync(dir);
  }
});
