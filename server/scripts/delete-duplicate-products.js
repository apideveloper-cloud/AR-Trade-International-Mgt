// Deletes duplicate products one pair at a time and keeps a full copy of each for later investigation.
//   node scripts/delete-duplicate-products.js --pairs 20546:5137,8493:8387            report only, changes nothing
//   node scripts/delete-duplicate-products.js --pairs 20546:5137,8493:8387 --apply    delete, one pair per transaction
// Each pair is REMOVE:KEEP (product numbers). For every removed product:
//   - the product row is copied to deleted_products (plus who, when, why and the kept number),
//     its pictures to deleted_product_images and its specification rows to deleted_product_specs;
//   - its reviews and stock reminders move to the kept product, so no customer's words are lost;
//   - its old address (/product/<slug>, and the old WordPress address if there was one) gets a 301 redirect to the kept product;
//   - then the product, its pictures and specs are deleted.
// A product that appears in orders, quotations, purchases, stock or returns is NOT deleted: the pair is skipped and reported.
import { pool } from '../src/db.js';

const apply = process.argv.includes('--apply');
const by = (process.argv.find(a => a.startsWith('--by=')) || '--by=script').slice(5).slice(0, 120);
const arg = process.argv[process.argv.indexOf('--pairs') + 1] || '';
const pairs = arg.split(',').map(s => s.trim()).filter(Boolean).map(s => s.split(':').map(n => parseInt(n, 10)));
if (!pairs.length || pairs.some(p => p.length !== 2 || !(p[0] > 0) || !(p[1] > 0) || p[0] === p[1])) {
  console.error('Give --pairs REMOVE:KEEP[,REMOVE:KEEP...] with two different product numbers in each pair');
  process.exit(1);
}

const MOVE = ['reviews', 'user_reminders']; // customer content: follows the product that stays
const ARCHIVE = { product_images: 'deleted_product_images', product_specs: 'deleted_product_specs' };
// derived data that is rebuilt by itself (search console, price history and checks); left alone, it does no harm
const IGNORE = /^(growth_|gsc_|merchant_|product_price|price_|schema_|deleted_)/;

const [[{ db }]] = await pool.query('SELECT DATABASE() db');
const cols = async t => (await pool.query('SELECT COLUMN_NAME c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION', [db, t]))[0].map(r => r.c);
const refTables = (await pool.query("SELECT TABLE_NAME t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND COLUMN_NAME = 'product_id'", [db]))[0].map(r => r.t);
const BLOCK = refTables.filter(t => !MOVE.includes(t) && !(t in ARCHIVE) && !IGNORE.test(t));

async function ensureArchive() {
  await pool.query('CREATE TABLE IF NOT EXISTS deleted_products LIKE products');
  const have = await cols('deleted_products');
  const add = [['deleted_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP'], ['deleted_by', "VARCHAR(120) NOT NULL DEFAULT ''"], ['kept_id', 'INT NULL'], ['delete_reason', "VARCHAR(300) NOT NULL DEFAULT ''"], ['moved', 'JSON NULL']];
  for (const [c, def] of add) if (!have.includes(c)) await pool.query(`ALTER TABLE deleted_products ADD COLUMN ${c} ${def}`);
  // the copy keeps the old slug and number; drop unique keys so a later copy can never be refused
  const [idx] = await pool.query("SELECT DISTINCT INDEX_NAME n FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'deleted_products' AND NON_UNIQUE = 0 AND INDEX_NAME <> 'PRIMARY'", [db]);
  for (const { n } of idx) await pool.query(`ALTER TABLE deleted_products DROP INDEX \`${n}\``);
  for (const [from, to] of Object.entries(ARCHIVE)) {
    if (!refTables.includes(from)) continue;
    await pool.query(`CREATE TABLE IF NOT EXISTS ${to} LIKE ${from}`);
    if (!(await cols(to)).includes('deleted_at')) await pool.query(`ALTER TABLE ${to} ADD COLUMN deleted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`);
  }
}

const pathOf = u => { try { return new URL(u, 'https://x.invalid').pathname.replace(/\/+$/, '').toLowerCase(); } catch { return ''; } };

async function check(remove, keep, q = pool) {
  const [[r]] = await q.query('SELECT * FROM products WHERE id = ?', [remove]);
  const [[k]] = await q.query('SELECT * FROM products WHERE id = ?', [keep]);
  if (!r) return { skip: 'already gone' };
  if (!k) return { skip: `kept product #${keep} does not exist` };
  if (!k.active) return { skip: `kept product #${keep} is hidden from the shop` };
  const used = [];
  for (const t of BLOCK) { const [[{ n }]] = await q.query(`SELECT COUNT(*) n FROM \`${t}\` WHERE product_id = ?`, [remove]); if (n) used.push(`${t} ${n}`); }
  if (used.length) return { skip: 'has history: ' + used.join(', '), r, k };
  return { r, k };
}

let done = 0, skipped = 0;
if (apply) await ensureArchive();
for (const [remove, keep] of pairs) {
  const head = `#${remove} -> keep #${keep}`;
  if (!apply) {
    const c = await check(remove, keep);
    if (c.skip) { skipped++; console.log(`SKIP ${head}: ${c.skip}`); } else { done++; console.log(`OK   ${head}: "${c.r.name}" -> "${c.k.name}"`); }
    continue;
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const c = await check(remove, keep, conn);
    if (c.skip) { await conn.rollback(); skipped++; console.log(`SKIP ${head}: ${c.skip}`); continue; }
    const moved = {};
    for (const t of MOVE) if (refTables.includes(t)) { const [u] = await conn.query(`UPDATE \`${t}\` SET product_id = ? WHERE product_id = ?`, [keep, remove]); if (u.affectedRows) moved[t] = u.affectedRows; }
    const pc = await cols('products');
    const dc = new Set(await cols('deleted_products'));
    const common = pc.filter(x => dc.has(x)).map(x => `\`${x}\``).join(', ');
    await conn.query(`INSERT INTO deleted_products (${common}, deleted_by, kept_id, delete_reason, moved) SELECT ${common}, ?, ?, ?, ? FROM products WHERE id = ?`,
      [by, keep, `duplicate of #${keep} ${String(c.k.name).slice(0, 200)}`, JSON.stringify(moved), remove]);
    for (const [from, to] of Object.entries(ARCHIVE)) {
      if (!refTables.includes(from)) continue;
      const fc = (await cols(from)).map(x => `\`${x}\``).join(', ');
      const [ins] = await conn.query(`INSERT INTO ${to} (${fc}) SELECT ${fc} FROM ${from} WHERE product_id = ?`, [remove]);
      if (ins.affectedRows) moved[to] = ins.affectedRows;
      await conn.query(`DELETE FROM ${from} WHERE product_id = ?`, [remove]);
    }
    const target = '/product/' + (c.k.slug || keep);
    const sources = [...new Set([c.r.slug && '/product/' + c.r.slug, c.r.source_url && pathOf(c.r.source_url)].filter(s => s && s !== '/' && s !== target))];
    // never redirect an address that still belongs to another product
    const free = [];
    for (const s of sources) {
      const [[taken]] = await conn.query("SELECT id FROM products WHERE id <> ? AND (CONCAT('/product/', slug) = ? OR source_url LIKE ?) LIMIT 1", [remove, s, '%' + s]);
      if (!taken) free.push(s);
    }
    sources.length = 0; sources.push(...free);
    for (const s of sources) await conn.query('INSERT INTO seo_redirects (source, target, code, auto) VALUES (?,?,301,1) ON DUPLICATE KEY UPDATE target = VALUES(target)', [s, target]);
    // anything that named the removed listing as its own kept twin now points at the listing that stays
    await conn.query('UPDATE products SET merged_into = ? WHERE merged_into = ?', [keep, remove]).catch(() => {});
    await conn.query('DELETE FROM products WHERE id = ?', [remove]);
    await conn.commit();
    done++;
    console.log(`DONE ${head}: "${c.r.name}" archived${Object.keys(moved).length ? ' ' + JSON.stringify(moved) : ''}; redirects: ${sources.join(' , ') || 'none'} -> ${target}`);
  } catch (e) {
    await conn.rollback().catch(() => {});
    skipped++;
    console.log(`FAIL ${head}: ${e.message}`);
  } finally { conn.release(); }
}
console.log(`\n${apply ? 'Deleted' : 'Would delete'}: ${done}. Skipped: ${skipped}.${apply ? '' : ' Nothing was changed (add --apply).'}`);
await pool.end();
