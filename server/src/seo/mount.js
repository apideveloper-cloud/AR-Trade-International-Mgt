// The express routes of search-engine support: robots.txt, the sitemaps, the Merchant feed, the IndexNow key file and the HTML shell of every page.
import fs from 'node:fs';
import path from 'node:path';
import { pool } from '../db.js';
import { wrap } from '../util.js';
import { redirectTarget } from '../seoHelpers.js';
import { indexNowKeyOf, robotsFor } from '../seoSchema.js';
import { validateRobotsTxt } from '../seoSettings.js';
import { buildFeedTable, feedAccess } from '../merchantFeed.js';
import { legacyTarget } from '../legacyUrls.js';
import { logNotFound, startNotFoundFlush } from '../notFoundLog.js';
import { catalog } from './catalogue.js';
import { feedDoc, merchantSettings } from './feed.js';
import { inject } from './head.js';
import { redirects } from './redirectLookup.js';
import { resolveMeta } from './resolve.js';
import { SITEMAP_PATHS, sitemapDoc } from './sitemaps.js';
import { baseUrl, canonicalBase, dec, rememberBase, search, siteBase } from './urls.js';

/** Public content pages: their address is forced to lower case and no trailing slash. Tokens (reset, prefs) and the apps are not touched. */
const PUBLIC_PAGE = /^\/(shop|brand|product|blog|services|about|contact|faq|offers|careers|policy)(\/|$)/i;
/** A job address ends in the job's id (J-101), which the app compares exactly: its case must not be changed. */
const JOB_PAGE = /^\/careers\/./i;
/** The SEO settings; {} when the catalogue cannot be read. */
const seoSettings = async () => (await catalog().catch(() => ({ S: {} }))).S;

let shell = { t: 0, html: '' };
/** The built index.html, read again only when the file changes. */
function template(dist) {
  const f = path.join(dist, 'index.html');
  const t = fs.statSync(f).mtimeMs;
  if (t !== shell.t) shell = { t, html: fs.readFileSync(f, 'utf8') };
  return shell.html;
}

function mountRobots(app) {
  app.get('/robots.txt', wrap(async (req, res) => {
    const S = await seoSettings();
    res.type('text/plain').send(robotsFor(canonicalBase(S, baseUrl(req)), S.robots, validateRobotsTxt));
  }));
}

/** /sitemap.xml is an index of the child sitemaps; every document is cached (see makeSitemapCache) until markSitemapDirty() or 10 minutes. */
function mountSitemaps(app) {
  const sendCached = (res, ent, type) => res.set('Last-Modified', new Date(ent.at).toUTCString()).set('Cache-Control', 'public, max-age=300').type(type).send(ent.body);
  for (const p of SITEMAP_PATHS) {
    app.get(p, wrap(async (req, res) => {
      const base = baseUrl(req);
      rememberBase(base);
      sendCached(res, await sitemapDoc(await siteBase(base), p), 'application/xml');
    }));
  }
}

/** Google Merchant Center feed: 404 (normal not-found handling) until the merchantFeed flag is switched on.
 *  With a token set (Merchant settings) the feed needs ?token=...; a wrong or missing token is a plain 404 (the feed's existence is not revealed). */
function mountMerchantFeed(app) {
  const FEED_TYPES = { xml: 'application/xml; charset=utf-8', tsv: 'text/tab-separated-values; charset=utf-8', csv: 'text/csv; charset=utf-8' };
  for (const [ext, type] of Object.entries(FEED_TYPES)) {
    app.get('/feeds/google-merchant.' + ext, async (req, res, next) => {
      try {
        const { S } = await catalog();
        const m = await merchantSettings();
        const acc = feedAccess(m, S.flags?.merchantFeed === true, req.query.token);
        if (acc !== 'ok') return next();
        const base = baseUrl(req);
        rememberBase(base);
        const e = await feedDoc(base);
        res.set('X-Robots-Tag', 'noindex');
        if (m.feedToken) res.set('Cache-Control', 'private, no-store');
        else res.set('Cache-Control', 'public, max-age=300');
        res.set('Last-Modified', new Date(e.at).toUTCString()).type(type).send(ext === 'xml' ? e.body : buildFeedTable(e.meta.items, ext === 'csv' ? ',' : '\t'));
      } catch (e) { next(e); }
    });
  }
}

/** IndexNow key file: /<key>.txt answers with exactly the key; any other .txt path falls through. */
function mountIndexNowKey(app) {
  app.get(/^\/([a-f0-9]{32})\.txt$/, async (req, res, next) => {
    try {
      const k = indexNowKeyOf(await seoSettings());
      if (k && req.params[0] === k) return res.type('text/plain').send(k);
      next();
    } catch (e) { next(e); }
  });
}

/** The admin-managed redirect for this address ({ source, hit }), or null (any failure means "no redirect").
 *  The 404 monitor logs the address as sent (percent-encoded), so a redirect made from that list is stored encoded: try the decoded spelling, then the sent one. */
async function adminRedirect(shown, sent) {
  let source = shown, hit = await redirects.lookup(shown).catch(() => null);
  if (!hit && sent !== shown) { source = sent; hit = await redirects.lookup(sent).catch(() => null); }
  return hit ? { source, hit } : null;
}

/** The HTML shell for every non-API page, with the right meta for the URL. */
function mountPages(app, dist) {
  app.get(/^(?!\/api).*/, wrap(async (req, res) => {
    const p = req.path.replace(/\/+$/, '') || '/';
    // one address per page: lower case, no trailing slash (a second spelling would be a duplicate page for search engines)
    const shown = dec(p);
    if (PUBLIC_PAGE.test(shown) && !JOB_PAGE.test(shown) && shown !== shown.toLowerCase()) return res.redirect(301, encodeURI(shown.toLowerCase()) + search(req));
    if (PUBLIC_PAGE.test(req.path) && req.path.length > 1 && req.path.endsWith('/')) return res.redirect(301, p + search(req));
    // admin-managed redirects (old product / blog / page addresses)
    const moved = await adminRedirect(shown, p);
    if (moved) {
      pool.query('UPDATE seo_redirects SET hits = hits + 1, last_hit = NOW() WHERE source = ?', [moved.source]).catch(() => {}); // not awaited, errors ignored
      return res.redirect(moved.hit.code, redirectTarget(moved.hit.target));
    }
    const base = await siteBase(baseUrl(req));
    const R = await resolveMeta({ base, p, query: req.query, qs: search(req) });
    if (R.redirect) return res.redirect(301, R.redirect);
    if (R.status === 404) { // an address of the old website: send it to the page that replaced it
      const old = await legacyTarget(shown, pool).catch(() => null);
      if (old) return res.redirect(301, old + (old.includes('?') ? '' : search(req)));
    }
    if (R.status === 404 && req.method === 'GET') { logNotFound(req.path, req.get('referer')); startNotFoundFlush(pool); } // 404 monitor (admin > SEO > 404s); the flusher starts on the first 404
    res.status(R.status).type('html').send(inject(template(dist), base, R.m, R.status));
  }));
}

export function mountSeo(app, dist) {
  // the order matters: the page shell answers every other non-API address
  mountRobots(app);
  mountSitemaps(app);
  mountMerchantFeed(app);
  mountIndexNowKey(app);
  mountPages(app, dist);
}
