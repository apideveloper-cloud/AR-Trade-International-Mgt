// Product pictures on the website carry a faint company logo in the middle, so they cannot be copied to another site as they are.
// The files in server/uploads/products stay clean: the marked copy is made on the first request and kept in server/cache/wm.
// The clean picture stays reachable at /api/uploads/original/products/... for Google Merchant Center, which refuses marked images.
// Turn off with WATERMARK=0 in server/.env.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PRODUCTS = path.join(SERVER_ROOT, 'uploads/products');
const CACHE = path.join(SERVER_ROOT, 'cache/wm');
const LOGO = path.join(SERVER_ROOT, 'uploads/site/artrade-logo.png');
const IMG = /\.(jpe?g|png|webp)$/i;
const OPACITY = 0.14; // strength of the mark: faint, but it shows on white and on the product
const WIDTH = 0.62; // mark width as a share of the picture width
const VERSION = 'v2'; // change to rebuild every cached copy after a look change

export const watermarkOn = () => !['0', 'off', 'false', 'no'].includes(String(process.env.WATERMARK || '').trim().toLowerCase());

/** The product file a URL path (after /api/uploads/products) points at, or null when it leaves the folder or is not a picture. */
export function productFile(urlPath) {
  let rel;
  try { rel = decodeURIComponent(String(urlPath || '').split('?')[0]); } catch { return null; }
  if (!IMG.test(rel) || rel.includes('\0')) return null;
  const file = path.resolve(PRODUCTS, '.' + path.posix.normalize('/' + rel.replace(/\\/g, '/')));
  return file.startsWith(PRODUCTS + path.sep) ? file : null;
}

let logoCache = null;
const logoAt = async width => {
  logoCache ||= sharp(LOGO).ensureAlpha().toBuffer();
  const src = await logoCache;
  const w = Math.max(40, Math.round(width));
  const { data, info } = await sharp(src).resize({ width: w }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = Math.round(data[i] * OPACITY);
  return sharp(data, { raw: info }).png().toBuffer();
};

/** The marked copy of one product picture (Buffer), built with sharp. */
export async function markImage(file) {
  const img = sharp(file, { failOn: 'none' });
  const meta = await img.metadata();
  const W = meta.width || 0, H = meta.height || 0;
  if (!W || !H) throw new Error('no size');
  const logo = await logoAt(Math.min(W * WIDTH, H * 0.3 * (1158 / 227))); // wide logo (1158 x 227); never taller than 30% of the picture
  const out = img.rotate().composite([{ input: logo, gravity: 'centre' }]);
  const ext = path.extname(file).toLowerCase();
  if (ext === '.png') return out.png({ compressionLevel: 9 }).toBuffer();
  if (ext === '.webp') return out.webp({ quality: 86 }).toBuffer();
  return out.jpeg({ quality: 88, mozjpeg: true }).toBuffer();
}

const busy = new Map(); // one build per file at a time

async function cachedCopy(file) {
  const st = await fs.promises.stat(file);
  const rel = path.relative(PRODUCTS, file);
  const out = path.join(CACHE, VERSION, path.dirname(rel), `${Math.round(st.mtimeMs)}-${st.size}-${path.basename(rel)}`);
  if (fs.existsSync(out)) return out;
  if (!busy.has(out)) {
    busy.set(out, (async () => {
      const buf = await markImage(file);
      await fs.promises.mkdir(path.dirname(out), { recursive: true });
      const tmp = out + '.' + process.pid + '.tmp';
      await fs.promises.writeFile(tmp, buf);
      await fs.promises.rename(tmp, out);
      return out;
    })().finally(() => busy.delete(out)));
  }
  return busy.get(out);
}

const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

/** Mounted before the plain /api/uploads static files. */
export function mountWatermark(app) {
  // clean pictures, for the Google Merchant feed only
  app.get(/^\/api\/uploads\/original\/products\/(.+)$/, (req, res) => {
    const file = productFile(req.params[0]);
    if (!file || !fs.existsSync(file)) return res.status(404).end();
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.setHeader('X-Robots-Tag', 'noindex'); // Google Images should index the marked picture, not this one
    return res.sendFile(file);
  });
  app.get(/^\/api\/uploads\/products\/(.+)$/, async (req, res, next) => {
    if (!watermarkOn()) return next();
    const file = productFile(req.params[0]);
    if (!file || !fs.existsSync(file)) return next(); // the static handler answers 404 as before
    try {
      const out = await cachedCopy(file);
      res.setHeader('Cache-Control', 'public, max-age=604800'); // a week, not immutable: a later look change must reach browsers
      res.type(TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
      return res.sendFile(out);
    } catch (e) {
      console.warn('watermark failed, serving the plain picture:', path.relative(PRODUCTS, file), e.message);
      return next();
    }
  });
}

/** For feeds that need the clean picture: /api/uploads/products/x.jpg -> /api/uploads/original/products/x.jpg (others unchanged). */
export const cleanImagePath = u => String(u || '').replace(/(^|\/\/[^/]+)\/api\/uploads\/products\//, '$1/api/uploads/original/products/');
