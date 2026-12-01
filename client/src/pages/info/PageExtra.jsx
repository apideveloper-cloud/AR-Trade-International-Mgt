import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmt } from '../../api.js';
import './pageExtra.css';

/** The intro text and questions that search engines are given for a page, shown to visitors too. */
const EMPTY = { intro: '', faq: [] };
const cache = new Map(); // kept for the visit, so moving between pages of a list does not make the text arrive twice

const clean = r => ({
  intro: String(r?.intro || '').trim(),
  faq: (Array.isArray(r?.faq) ? r.faq : []).filter(f => f && String(f.q || '').trim() && String(f.a || '').trim()),
  guide: r?.guide && Array.isArray(r.guide.rows) && Array.isArray(r.guide.links) ? r.guide : null
});

/** GET /page-extra for a category, brand or static page; empty while loading, when `type` or `id` is missing, or if the request fails. */
export function usePageExtra(type, id) {
  const key = type && id ? type + ':' + id : '';
  const [, setLoaded] = useState('');
  useEffect(() => {
    if (!key || cache.has(key)) return undefined;
    let live = true;
    api.get('/page-extra?type=' + encodeURIComponent(type) + '&id=' + encodeURIComponent(id))
      .then(r => { cache.set(key, clean(r)); if (live) setLoaded(key); })
      .catch(() => {});
    return () => { live = false; };
  }, [key, type, id]);
  return cache.get(key) || EMPTY;
}

/** Short text under a list heading, cut to a few lines with a "Read more" button when it is longer. */
export function PageIntro({ text }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useEffect(() => { setOpen(false); }, [text]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return undefined;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 1);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [text, open]);
  if (!text) return null;
  return (
    <div className="pxtra-intro">
      <p ref={ref} className={open ? 'pxtra-open' : undefined}>{text}</p>
      {(long || open) && <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Show less' : 'Read more'}</button>}
    </div>
  );
}

/** Under a category's products: the price list, how to choose, and related pages (the same data as the plain-HTML copy). */
export function CategoryGuide({ guide }) {
  if (!guide) return null;
  return (
    <div className="pxtra-guide">
      {guide.rows.length > 0 && (
        <section aria-labelledby="pxtra-prices">
          <h2 id="pxtra-prices">{guide.title}</h2>
          <table>
            <thead><tr><th scope="col">Product</th><th scope="col">Price</th></tr></thead>
            <tbody>{guide.rows.map(r => <tr key={r.href}><td><Link to={r.href}>{r.name}</Link></td><td>{fmt(r.price)}</td></tr>)}</tbody>
          </table>
          <p className="pxtra-note">{guide.note}</p>
        </section>
      )}
      {guide.tip && <section><h2>{guide.tip.title}</h2><p>{guide.tip.text}</p></section>}
      {guide.links.length > 0 && (
        <section>
          <h2>Related pages</h2>
          <ul className="pxtra-links">{guide.links.map(l => <li key={l.href}><Link to={l.href}>{l.text}</Link></li>)}</ul>
        </section>
      )}
    </div>
  );
}

/** "Frequently asked questions" block; renders nothing without questions. */
export function PageFaq({ faq }) {
  if (!faq?.length) return null;
  return (
    <section className="pxtra-faq">
      <h2>Frequently asked questions</h2>
      {faq.map((f, i) => <details className="faq" key={i + f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
    </section>
  );
}

/** The questions of a fixed page such as /about or /contact. */
export function StaticFaq({ id }) {
  return <PageFaq faq={usePageExtra('static', id).faq} />;
}
