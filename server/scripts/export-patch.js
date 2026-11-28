/** Writes a data-only catalog patch for the live DB (upserts, never drops, never touches orders/customers/staff).  npm run db:patch -- out.sql
 *  Run `npm run db:setup` on the target first so the new columns/tables exist. */
import fs from 'node:fs';
import { pool } from '../src/db.js';
import { sqlValue as esc } from './sqlValue.js';

const out = process.argv[2] || 'catalog-patch.sql';
// table -> [where, replaceChildren]  (replaceChildren: the rows of the exported products are removed, then inserted again; the rows of a
// product that exists only on the target are left alone)
const PLAN = [
  ['products', '', false], ['product_images', '', true], ['product_specs', '', true],
  ['site_pages', '', false], ['blog_posts', '', false],
  ['settings', "k IN ('content')", false]
];
const w = fs.createWriteStream(out);
w.write('-- AR Trade International: catalog patch (upserts only)\nSET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\nSTART TRANSACTION;\n\n');
let productIds = []; // filled by the products table, which comes first
for (const [t, where, wipe] of PLAN) {
  const [rows] = await pool.query(`SELECT * FROM \`${t}\`${where ? ' WHERE ' + where : ''}`);
  if (t === 'products') productIds = rows.map(r => r.id);
  if (wipe) for (let i = 0; i < productIds.length; i += 500) w.write(`DELETE FROM \`${t}\` WHERE product_id IN (${productIds.slice(i, i + 500).join(',')});\n`);
  for (let i = 0; i < rows.length; i += 200) {
    const part = rows.slice(i, i + 200);
    const keys = Object.keys(part[0]).filter(k => !(wipe && k === 'id')); // a child row's own id is given by the target: it may be taken there
    const cols = keys.map(k => '`' + k + '`').join(',');
    w.write(`INSERT INTO \`${t}\` (${cols}) VALUES\n${part.map(r => '(' + keys.map(k => esc(r[k])).join(',') + ')').join(',\n')}\n` +
      (wipe ? ';\n' : `ON DUPLICATE KEY UPDATE ${keys.map(k => `\`${k}\`=VALUES(\`${k}\`)`).join(',')};\n`));
  }
  console.log(t.padEnd(18), rows.length);
}
w.write('\nCOMMIT;\nSET FOREIGN_KEY_CHECKS = 1;\n');
w.end();
await new Promise(r => w.on('finish', r));
await pool.end();
