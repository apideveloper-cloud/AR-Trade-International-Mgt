// Addresses: of the site (preferred domain, SITE_URL or the request), and small helpers for request paths and picture links.
import { catalog } from './catalogue.js';

export const baseUrl = req => (process.env.SITE_URL || `${req.get('x-forwarded-proto') || req.protocol}://${req.get('host')}`).replace(/\/$/, '');
export const abs = (base, u) => (!u ? '' : /^https?:\/\//.test(u) ? u : base + u);
export const dec = s => { try { return decodeURIComponent(s); } catch { return s; } }; // a malformed %-escape in the address must be a 404, not a 500
export const search = req => { const q = req.originalUrl.indexOf('?'); return q < 0 ? '' : req.originalUrl.slice(q); };

// the address of the latest sitemap / feed request: what an admin action (no public request of its own) builds for when SITE_URL is not set
let lastBase = '';
export const rememberBase = base => { lastBase = base; };
export const defaultBase = () => (process.env.SITE_URL || lastBase || 'https://artradeinternational.com').replace(/\/$/, '');

/** The public address of the site: the preferred domain of the SEO settings, else `fallback` (SITE_URL, or the address of the request). */
export const canonicalBase = (S, fallback) => String(S?.general?.preferredDomain || fallback).replace(/\/$/, '');
export const siteBase = async fallback => canonicalBase((await catalog().catch(() => ({ S: {} }))).S, fallback);
