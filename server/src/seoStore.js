// The two SEO reads every renderer shares: the settings and one seo_meta row. seo.js, productMeta.js and pageExtra.js use them.
import { pool } from './db.js';
import { parseJson } from './util.js';
import { mergeSeoSettings } from './seoSettings.js';

let metaMissing = 0;
/** After a save the next read asks the table again (it may exist by now). */
export function resetSeoStore() { metaMissing = 0; }

/** One seo_meta row ({} when none, or when the table does not exist yet). */
export async function seoMeta(type, id) {
  if (Date.now() < metaMissing) return {};
  try { const [[r]] = await pool.query('SELECT * FROM seo_meta WHERE entity_type = ? AND entity_id = ? LIMIT 1', [type, String(id)]); return r || {}; }
  catch (e) { if (e?.code === 'ER_NO_SUCH_TABLE') metaMissing = Date.now() + 30000; return {}; }
}
/** settings k='seo' merged with the defaults; {} when missing or broken. */
export async function loadSeoSettings() {
  try { return mergeSeoSettings(parseJson((await pool.query('SELECT v FROM settings WHERE k = "seo"'))[0][0]?.v) || {}) || {}; } catch { return {}; }
}
