import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { takeSeq } from '../src/util.js';
import { takeInvoiceNo } from '../src/inventory/numbering.js';

// nextSeq / nextInvoiceNo ask the pool for another connection. Called while a transaction holds one, ten such requests at the same
// time leave all ten connections held and all ten waiting: every database call of the server hangs until a restart.
const SRC = process.env.AUDIT_SRC || path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []));

/** The source of every transaction body: tx(async conn => { ... }) and beginTransaction() ... commit(). */
function transactionBodies(s) {
  const out = [];
  for (const m of s.matchAll(/\btx\(async \(?\w+\)? => \{|beginTransaction\(\);/g)) {
    let end;
    if (m[0].startsWith('beginTransaction')) end = s.indexOf('commit()', m.index);
    else { let depth = 1; for (end = m.index + m[0].length; end < s.length && depth; end++) depth += s[end] === '{' ? 1 : s[end] === '}' ? -1 : 0; }
    out.push(s.slice(m.index, end < 0 ? s.length : end));
  }
  return out;
}

test('no transaction asks the pool for a second connection to number a record', () => {
  const bad = [];
  let bodies = 0;
  for (const f of files(SRC)) {
    const s = fs.readFileSync(f, 'utf8');
    // helpers of the same file that number a record are as bad as the call itself
    const helpers = [...s.matchAll(/^(?:export )?async function (\w+)\([^)]*\)\s*\{([\s\S]*?)^\}/gm)].filter(h => /\b(nextSeq|nextInvoiceNo)\(/.test(h[2])).map(h => h[1]);
    for (const body of transactionBodies(s)) {
      bodies++;
      const call = ['nextSeq', 'nextInvoiceNo', ...helpers].find(n => new RegExp(`\\b${n}\\(`).test(body));
      if (call) bad.push(`${path.relative(SRC, f)}: ${call}()`);
    }
  }
  assert.ok(bodies > 10, 'the scan found the transactions');
  assert.deepEqual(bad, []);
});

test('inside a transaction the number is one UPDATE on that connection', async () => {
  const seen = [];
  const conn = { query: async (sql, args) => { seen.push([sql, args]); return [{ insertId: 1007 }]; } };
  assert.equal(await takeSeq(conn, 'stock_dmg', 'DMG-'), 'DMG-1007');
  assert.match(await takeInvoiceNo(conn, '26', 41), /^VSI-26-0*1007$/);
  assert.equal(seen.length, 2);
  for (const [sql] of seen) assert.match(sql, /^UPDATE counters SET v = LAST_INSERT_ID\(/);
  assert.deepEqual(seen[1][1], [41, 'vsi_26']);
});
