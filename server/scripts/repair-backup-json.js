// Repairs the JSON columns of a database that was RESTORED from a backup made before the encoding fix of src/backup/dump.js
// (those backups saved every non-English character of a JSON column garbled: its UTF-8 bytes read one character per byte).
//
//   1. restore the old .sql.gz into a NEW, empty database (never over the running one)
//   2. node scripts/repair-backup-json.js --database=<that database>            shows what would change
//   3. node scripts/repair-backup-json.js --database=<that database> --apply    changes it
//
// It refuses to touch the database the app is configured to use. Text that is already correct is left alone.
import 'dotenv/config';
import { fileURLToPath } from 'node:url';

/** The original of a garbled text, or null when the text is not garbled (nothing to repair). */
export function ungarble(text) {
  const s = String(text);
  if (!/[\u0080-ÿ]/.test(s) || /[^\u0000-ÿ]/.test(s)) return null; // plain English, or already holds real Unicode
  const fixed = Buffer.from(s, 'latin1').toString('utf8');
  return fixed.includes('�') ? null : fixed; // bytes that are not UTF-8 were never garbled this way
}

async function main() {
  const arg = name => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) || '';
  const database = arg('database'), apply = process.argv.includes('--apply');
  if (!database) throw new Error('Say which restored database to repair: --database=<name>');
  if (database.toLowerCase() === String(process.env.DB_NAME || '').toLowerCase()) throw new Error('That is the database the app is running on. Restore the backup into a new database and repair that one.');
  const { default: mysql } = await import('mysql2/promise');
  const db = await mysql.createConnection({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER, password: process.env.DB_PASS, database, charset: 'utf8mb4' });
  let total = 0;
  try {
    const [columns] = await db.query("SELECT TABLE_NAME t, COLUMN_NAME c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND DATA_TYPE = 'json' ORDER BY 1, 2", [database]);
    for (const { t, c } of columns) {
      const [keys] = await db.query("SELECT COLUMN_NAME k FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = 'PRIMARY' ORDER BY ORDINAL_POSITION", [database, t]);
      // a column the database stamps by itself on every change (updated_at) must keep its restored value: the repair is not an edit
      const [auto] = await db.query("SELECT COLUMN_NAME a FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND LOWER(EXTRA) LIKE '%on update%'", [database, t]);
      const keep = auto.map(x => `, \`${x.a}\` = \`${x.a}\``).join('');
      const [rows] = await db.query({ sql: `SELECT * FROM \`${t}\` WHERE \`${c}\` IS NOT NULL`, typeCast: (f, next) => (f.type === 'JSON' ? f.string('utf8') : next()), dateStrings: true });
      let n = 0;
      for (const row of rows) {
        const fixed = ungarble(row[c]);
        if (fixed === null) continue;
        JSON.parse(fixed); // a repair must still be JSON
        if (!keys.length) throw new Error(`${t} has no primary key: repair it by hand`);
        if (apply) await db.query(`UPDATE \`${t}\` SET \`${c}\` = ?${keep} WHERE ${keys.map(k => `\`${k.k}\` = ?`).join(' AND ')}`, [fixed, ...keys.map(k => row[k.k])]);
        n++;
      }
      if (n) console.log(`  ${t}.${c}: ${n} value(s)${apply ? ' repaired' : ' to repair'}`);
      total += n;
    }
  } finally { await db.end(); }
  console.log(`${total} value(s) ${apply ? 'repaired' : 'to repair (nothing changed: add --apply)'} in ${database}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.message); process.exit(1); });
