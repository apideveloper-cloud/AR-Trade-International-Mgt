import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOCKED_BOTS, blockBots, blockedBotsRobots, botKind } from '../src/middleware/botBlock.js';
import { robotsFor } from '../src/seoSchema.js';

const UA = {
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  googleRender: 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  bingbot: 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
  applebot: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)',
  facebookPreview: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  whatsapp: 'WhatsApp/2.23.20.0 A',
  fieldApp: 'Dart/3.5 (dart:io)',
  gptbot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
  claudebot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
  perplexity: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
  ccbot: 'CCBot/2.0 (https://commoncrawl.org/faq/)',
  ahrefs: 'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
  metaAi: 'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
  curl: 'curl/8.4.0', python: 'python-requests/2.32.3', wget: 'Wget/1.21.4', headless: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0.0.0 Safari/537.36'
};

test('people, search engines, link previews and the field app pass', () => {
  for (const k of ['chrome', 'iphone', 'googlebot', 'googleRender', 'bingbot', 'applebot', 'facebookPreview', 'whatsapp', 'fieldApp']) assert.equal(botKind(UA[k]), '', k);
});

test('AI crawlers and SEO-tool crawlers are named bots; scraping tools and an empty agent are tools', () => {
  for (const k of ['gptbot', 'claudebot', 'perplexity', 'ccbot', 'ahrefs', 'metaAi']) assert.equal(botKind(UA[k]), 'bot', k);
  for (const k of ['curl', 'python', 'wget', 'headless']) assert.equal(botKind(UA[k]), 'tool', k);
  assert.equal(botKind(''), 'tool');
});

const run = (method, path, ua) => {
  let status = 200, passed = false; const headers = {};
  const res = { setHeader: (k, v) => { headers[k.toLowerCase()] = v; }, status(n) { status = n; return this; }, type() { return this; }, send() { return this; } };
  blockBots({ method, path, headers: { 'user-agent': ua } }, res, () => { passed = true; });
  return { status: passed ? 200 : status, headers };
};

test('a named bot is refused everywhere except robots.txt; a tool only on pages', () => {
  assert.equal(run('GET', '/', UA.gptbot).status, 403);
  assert.equal(run('GET', '/api/bootstrap', UA.claudebot).status, 403);
  assert.equal(run('GET', '/robots.txt', UA.gptbot).status, 200);
  assert.equal(run('GET', '/shop/toner', UA.curl).status, 403);
  assert.equal(run('GET', '/api/bootstrap', UA.curl).status, 200, 'services that call the API keep working');
  assert.equal(run('POST', '/api/orders', UA.python).status, 200, 'callbacks keep working');
  assert.equal(run('GET', '/shop/toner', UA.googlebot).status, 200);
  assert.equal(run('GET', '/shop/toner', UA.chrome).headers['tdm-reservation'], '1');
});

test('robots.txt keeps the bot block, with the built-in text or the admin text', () => {
  const base = 'https://example.com';
  for (const robots of [{}, { customTxt: 'User-agent: *\nDisallow: /secret' }]) {
    const txt = robotsFor(base, robots, () => ({ ok: true }));
    assert.ok(txt.includes(blockedBotsRobots()), JSON.stringify(robots));
    assert.ok(/User-agent: \*\n(?:Allow|Disallow)/.test(txt), 'everyone else keeps the normal rules');
    assert.ok(txt.includes('User-agent: GPTBot') && txt.includes('User-agent: Google-Extended'));
    assert.ok(!/User-agent: \*\s*\nDisallow: \/\s*$/m.test(txt), 'search engines are never told to stay away');
  }
  assert.ok(!BLOCKED_BOTS.some(n => /^(googlebot|bingbot|applebot|duckduckbot|facebookexternalhit)$/i.test(n)));
});

test('block_Val switch: 0 lets every tool and AI read the site, 1 or a missing line blocks', async () => {
  const { blocking } = await import('../src/middleware/botBlock.js');
  assert.equal(blocking({}), true, 'missing line: block');
  for (const v of ['1', ' 1 ', 'true', 'yes', 'anything']) assert.equal(blocking({ block_Val: v }), true, v);
  for (const v of ['0', ' 0 ', 'false', 'off', 'no']) assert.equal(blocking({ block_Val: v }), false, v);
  assert.equal(blocking({ BLOCK_VAL: '0' }), false, 'the upper-case spelling works too');

  const before = process.env.block_Val;
  try {
    process.env.block_Val = '0';
    assert.equal(run('GET', '/', UA.gptbot).status, 200);
    assert.equal(run('GET', '/shop/toner', UA.curl).status, 200);
    assert.equal(run('GET', '/', UA.chrome).headers['tdm-reservation'], undefined);
    const txt = robotsFor('https://example.com', {}, () => ({ ok: true }));
    assert.ok(!txt.includes('GPTBot') && txt.includes('User-agent: *'), 'robots.txt without the block group');
    process.env.block_Val = '1';
    assert.equal(run('GET', '/', UA.gptbot).status, 403);
    assert.ok(robotsFor('https://example.com', {}, () => ({ ok: true })).includes('User-agent: GPTBot'));
  } finally {
    if (before === undefined) delete process.env.block_Val; else process.env.block_Val = before;
  }
});
