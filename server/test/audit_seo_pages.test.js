// Audit regressions of the page renderer, redirects and the SEO admin helpers. Fake database only: nothing reads or writes MySQL.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { pool } from '../src/db.js';
import { bustSeo, loadFeedReport, mountSeo } from '../src/seo.js';
import { makeRedirectLookup, plain } from '../src/seoHelpers.js';
import { legacyTarget } from '../src/legacyUrls.js';
import { urlFor } from '../src/admin/seoItemMap.js';
import { changeSlug } from '../src/admin/seoItems.js';

let feedReads = 0;
pool.query = async sql => {
  const s = String(sql).replace(/\s+/g, ' ');
  if (s.startsWith('SELECT * FROM products WHERE active = 1')) feedReads++;
  if (s.includes('SELECT 1 FROM jobs WHERE id = ?')) return [[{ 1: 1 }], []];
  return [[], []];
};

const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-audit-'));
fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><html lang="en"><head><title>shell</title></head><body><div id="root"></div></body></html>');
const app = express();
mountSeo(app, dist);
let server, at;
test.before(async () => { await new Promise(r => { server = app.listen(0, '127.0.0.1', r); }); at = 'http://127.0.0.1:' + server.address().port; });
test.after(() => { server.close(); fs.unlinkSync(path.join(dist, 'index.html')); fs.rmdirSync(dist); });
const get = u => fetch(at + u, { redirect: 'manual' });

test('a job link keeps its upper-case id (the app finds a job by exact id)', async () => {
  const r = await get('/careers/J-101');
  assert.equal(r.status, 200);
  // the other public pages still have one lower-case address
  const s = await get('/Careers');
  assert.equal(s.status, 301);
  assert.equal(s.headers.get('location'), '/careers');
  const t = await get('/careers/J-101/?utm=1');
  assert.equal(t.status, 301);
  assert.equal(t.headers.get('location'), '/careers/J-101?utm=1');
});

test('plain: a tag whose last attribute is class, id or style keeps its text', () => {
  assert.equal(plain('<p class="a">Hello world</p>'), 'Hello world');
  assert.equal(plain('<p style="text-align:justify">HP 79A toner.</p><p>Second.</p>'), 'HP 79A toner. Second.');
  assert.equal(plain("<span id='x'>A</span> B"), 'A B');
  assert.equal(plain('x <div data-id="1">Kept?</div> y'), 'x Kept? y');
  assert.equal(plain('class=“short-description”&gt;Scan Area'), 'Scan Area'); // the leftover fragment is still removed
});

test('redirect lookup: another request renewing the 30 s memo does not lose a redirect that is being read', async () => {
  let clock = 0, release;
  const gate = new Promise(r => { release = r; });
  const lookup = makeRedirectLookup({
    now: () => clock,
    fetch: async src => { if (src === '/old') { await gate; return { target: '/new', code: 301 }; } return null; }
  });
  const first = lookup.lookup('/old');
  clock = 31000;
  await lookup.lookup('/other'); // the memo is replaced while /old is still being read
  release();
  assert.deepEqual(await first, { target: '/new', code: 301 });
});

test('old feed and page-2 addresses of a page that still exists lead to that page', async () => {
  const db = { query: async () => [[]] };
  assert.equal(await legacyTarget('/shop/page/2', db), '/shop');
  assert.equal(await legacyTarget('/blog/feed', db), '/blog');
  assert.equal(await legacyTarget('/about/feed', db), '/about');
  assert.equal(await legacyTarget('/shop', db), null); // a live page never redirects to itself
  assert.equal(await legacyTarget('/nothing/page/2', db), null);
});

test('a save clears the kept Merchant feed report', async () => {
  bustSeo();
  feedReads = 0;
  await loadFeedReport('https://shop.test');
  await loadFeedReport('https://shop.test');
  assert.equal(feedReads, 1);
  bustSeo();
  await loadFeedReport('https://shop.test');
  assert.equal(feedReads, 2);
});

test('SEO editor: every site page has the address it really opens at', () => {
  for (const grp of ['servicing', 'company', 'clients']) assert.equal(urlFor('page', { slug: 'x', grp }), '/services/x');
});

test('changing a blog address works when a deleted article left SEO settings under the new address', async () => {
  const meta = new Set(['old-post', 'new-post']); // 'new-post' belonged to an article that was deleted
  const done = [];
  const db = {
    async query(sql, p = []) {
      const s = String(sql).replace(/\s+/g, ' ');
      if (s.startsWith('SELECT * FROM blog_posts WHERE slug = ?')) return [[{ id: 7, slug: 'old-post', title: 'Post' }]];
      if (s.startsWith('DELETE FROM seo_meta')) { if (p[1] !== p[2]) meta.delete(p[1]); return [{}]; }
      if (s.startsWith('UPDATE seo_meta SET entity_id')) {
        if (meta.has(p[0])) throw Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' });
        meta.delete(p[2]); meta.add(p[0]); return [{}];
      }
      if (s.startsWith('INSERT INTO seo_redirects')) done.push([p[0], p[1]]);
      if (s.startsWith('INSERT')) return [{ insertId: 1 }];
      return [[]];
    }
  };
  const r = await changeSlug(db, 'blog', 'old-post', 'new-post', 'tester');
  assert.equal(r.slug, 'new-post');
  assert.deepEqual(done, [['/blog/old-post', '/blog/new-post']]);
  assert.deepEqual([...meta], ['new-post']);
});
