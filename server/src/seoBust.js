// Clears the page renderer's caches after an admin change. ./seo.js is loaded on demand, so the callers (and their tests) do not load it with them.
export async function bustSeo() {
  try { const m = await import('./seo.js'); if (typeof m.bustSeo === 'function') await m.bustSeo(); } catch { /* optional */ }
}
