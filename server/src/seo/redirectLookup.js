// The cached lookup of the admin-managed redirects (admin > SEO > Redirects).
import { pool } from '../db.js';
import { makeRedirectLookup } from '../seoHelpers.js';

let redirectMissing = 0;
/** One seo_redirects row for a source path ({target, code}); null when none, or when the table does not exist (yet). */
async function redirectRow(source) {
  if (Date.now() < redirectMissing) return null;
  try {
    const [[r]] = await pool.query('SELECT target, code FROM seo_redirects WHERE source = ? LIMIT 1', [source]);
    return r || null;
  } catch (e) {
    if (e?.code === 'ER_NO_SUCH_TABLE') redirectMissing = Date.now() + 30000;
    return null;
  }
}
export const redirects = makeRedirectLookup({ fetch: redirectRow });

export function resetRedirects() {
  redirectMissing = 0;
  redirects.clear();
}
