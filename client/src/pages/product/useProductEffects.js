import { useEffect, useState } from 'react';
import { api } from '../../api.js';

// what a page without a description of its own gets (the built-in home description of server/src/seo.js)
const SITE_DESC = 'Shop printer toner, ink, copiers, printers and computer accessories in Bangladesh. Printer servicing and fast delivery in Dhaka. Order online or call today.';
const metaTag = n => document.head.querySelector(`meta[name="${n}"]`);
function setMeta(n, v) {
  let m = metaTag(n);
  if (!m) { m = document.createElement('meta'); m.name = n; document.head.appendChild(m); }
  m.content = v;
}

/** Title, description and keywords for SPA navigation: the server resolves them, so they equal the ones in the page's HTML head. */
export function useProductSeo(p, full) {
  useEffect(() => {
    if (!p) return undefined;
    const own = full && full.id === p.id ? full : null;
    document.title = own?.metaTitle || `${p.name} | AR Trade International`;
    if (own?.metaDesc) setMeta('description', own.metaDesc);
    if (own?.metaKeywords) setMeta('keywords', own.metaKeywords);
    // leaving: not "what was there before", which after a direct visit is this product's own text from the server
    return () => {
      document.title = 'AR Trade International';
      if (metaTag('description')) setMeta('description', SITE_DESC);
      metaTag('keywords')?.remove();
    };
  }, [p, full]);
}

/** True once the element has scrolled out above the viewport (shows the sticky buy bar). */
export function useScrolledPast(ref, deps) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => setPast(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return past;
}

/** True once the element has scrolled into view (starts the "How to order" animation); resets when deps change. */
export function useRevealed(ref, deps) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    setShown(false);
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return shown;
}

/** Full record (image gallery, description, meta) for a product number; null while loading or on error. */
export function useFullRecord(pid) {
  const [full, setFull] = useState(null);
  useEffect(() => {
    setFull(null);
    if (!pid) return undefined;
    let live = true;
    api.get('/products/' + pid).then(d => { if (live) setFull(d); }).catch(() => { if (live) setFull(null); });
    return () => { live = false; };
  }, [pid]);
  return full && full.id === pid ? full : null; // right after moving to another product the previous record is still in state
}

/** Reviews for a product (reloaded when the user changes) plus a `reload` for after a review is submitted. */
export function useReviews(pid, userId) {
  const [rv, setRv] = useState({ pid: null, d: null }); // tagged with its product, so another product's reviews are never drawn
  const reload = () => (pid ? api.get(`/products/${pid}/reviews`).then(d => setRv({ pid, d })).catch(() => setRv({ pid, d: null })) : null);
  useEffect(() => {
    setRv({ pid: null, d: null });
    if (!pid) return undefined;
    let live = true;
    api.get(`/products/${pid}/reviews`).then(d => { if (live) setRv({ pid, d }); }).catch(() => { if (live) setRv({ pid, d: null }); });
    return () => { live = false; };
  }, [pid, userId]);
  return [rv.pid === pid ? rv.d : null, reload];
}
