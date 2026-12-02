// Keeps AI crawlers, SEO-tool crawlers and scraping tools away from the site (owner's request, 2026-12-02).
// Search engines (Googlebot, Bingbot, DuckDuckBot, Applebot ...) and link previews (Facebook, WhatsApp, X, LinkedIn, Telegram) stay allowed:
// blocking them would take the shop out of search results. A user agent can be faked, so this stops honest bots only.

/** robots.txt names of AI crawlers, AI assistants and SEO-tool crawlers: each gets "Disallow: /". */
export const BLOCKED_BOTS = [
  // AI training crawlers and AI assistants
  'GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'Claude-Web', 'anthropic-ai',
  'Google-Extended', 'Applebot-Extended', 'CCBot', 'PerplexityBot', 'Perplexity-User', 'Bytespider', 'Amazonbot',
  'meta-externalagent', 'meta-externalfetcher', 'FacebookBot', 'cohere-ai', 'cohere-training-data-crawler', 'Diffbot', 'YouBot',
  'Timpibot', 'ImagesiftBot', 'Omgilibot', 'omgili', 'AI2Bot', 'Ai2Bot-Dolma', 'DuckAssistBot', 'MistralAI-User', 'PanguBot',
  'Kangaroo Bot', 'iaskspider', 'Webzio-Extended', 'VelenPublicWebCrawler', 'TikTokSpider', 'Scrapy',
  // SEO-tool and data-collection crawlers
  'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'BLEXBot', 'DataForSeoBot', 'serpstatbot', 'Barkrowler', 'MegaIndex',
  'ZoominfoBot', 'magpie-crawler'
];
/** Names that only appear in robots.txt (they never visit with that user agent): no point matching them. */
const ROBOTS_ONLY = new Set(['Google-Extended', 'Applebot-Extended', 'Webzio-Extended']);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAMED = new RegExp('(?:^|[^a-z0-9])(?:' + BLOCKED_BOTS.filter(n => !ROBOTS_ONLY.has(n)).map(esc).join('|') + ')(?:[^a-z0-9-]|$)', 'i');
/** Scraping libraries and command-line tools. Only kept off the pages: payment callbacks, the field app and other services use /api. */
const TOOLS = /(?:^|[^a-z0-9])(?:python-requests|python-urllib|python-httpx|aiohttp|httrack|wget|curl|go-http-client|libwww-perl|lwp::simple|java\/|apache-httpclient|node-fetch|headlesschrome|phantomjs|selenium|puppeteer|playwright)(?:[^a-z0-9-]|$)/i;

/** The group appended to every robots.txt: one "Disallow: /" for all names above. */
export const blockedBotsRobots = () => ['# AI crawlers, AI assistants and SEO-tool crawlers may not read this site', ...BLOCKED_BOTS.map(n => 'User-agent: ' + n), 'Disallow: /', ''].join('\n');

/** 'bot' for a named crawler (refused everywhere), 'tool' for a scraping tool (refused on pages), '' otherwise. */
export function botKind(userAgent) {
  const ua = String(userAgent || '');
  if (NAMED.test(ua)) return 'bot';
  if (!ua.trim() || TOOLS.test(ua)) return 'tool';
  return '';
}

/**
 * The switch, `block_Val` in server/.env: 1 = block (also when the line is missing), 0 = do not block anything, for example while the owner
 * runs a scan with his own tools. Read on every request; the server reads .env when it starts, so restart it after changing the value.
 */
export function blocking(env = process.env) {
  const v = String(env.block_Val ?? env.BLOCK_VAL ?? '1').trim().toLowerCase();
  return !['0', 'false', 'off', 'no'].includes(v);
}

/** Express middleware. Everyone may read /robots.txt (that is where the rules are). */
export function blockBots(req, res, next) {
  if (!blocking()) return next(); // block_Val = 0: every tool and AI may read the site
  res.setHeader('tdm-reservation', '1'); // W3C TDMRep: text and data mining rights are reserved
  if (req.path === '/robots.txt') return next();
  const kind = botKind(req.headers['user-agent']);
  const page = (req.method === 'GET' || req.method === 'HEAD') && !req.path.startsWith('/api/') && !req.path.startsWith('/feeds/');
  if (kind === 'bot' || (kind === 'tool' && page)) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.status(403).type('text/plain').send('Automated access to this site is not allowed.');
  }
  next();
}
