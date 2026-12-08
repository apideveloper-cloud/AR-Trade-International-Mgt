import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmt } from '../api.js';
import { useStore } from '../store.jsx';
import { productPath } from '../slug.js';
import { highlight, matchProducts } from '../search.js';

const SHOWN = 8;
const GROUPS = 3;
/** The values of `key` found most often among the matches, biggest first. */
const top = (items, key) => {
  const n = {};
  items.forEach(p => { if (p[key]) n[p[key]] = (n[p[key]] || 0) + 1; });
  return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, GROUPS);
};
/** Highlights the beginning of the typed words inside a name. */
function Marked({ text, q }) {
  return highlight(text, q).map(([s, hit], i) => (hit ? <mark key={i}>{s}</mark> : s));
}

/** The header search box with live suggestions: type two letters and matching products appear. Up / Down choose, Enter opens, Esc closes. */
export default function LiveSearch({ q, setQ, onSubmit, inputRef, placeholder }) {
  const { products, cats } = useStore();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const box = useRef(null);
  const term = q.trim();
  const { list, total, inCats, brands } = useMemo(() => {
    if (term.length < 2) return { list: [], total: 0, inCats: [], brands: [] };
    const all = matchProducts(products, term);
    const inCats = top(all, 'cat').map(id => cats.find(c => c.id === id)).filter(Boolean);
    const found = top(all, 'brand'), words = term.toLowerCase().split(/\s+/);
    const named = found.filter(b => words.some(w => w.length > 1 && b.toLowerCase().startsWith(w))); // typing "can" means Canon, not every brand that fits a Canon
    return { list: all.slice(0, SHOWN), total: all.length, inCats, brands: named.length ? named : found };
  }, [products, cats, term]);

  useEffect(() => { setAt(-1); }, [term]);
  useEffect(() => {
    const away = e => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const openPage = to => { setOpen(false); nav(to); };
  const go = p => openPage(productPath(p));
  const toShop = (cat, words) => openPage(`/shop/${cat}?q=${encodeURIComponent(words)}`);
  const withBrand = b => (term.toLowerCase().includes(b.toLowerCase()) ? term : `${b} ${term}`);
  const onKey = e => {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (!open || !list.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt(i => (i + 1) % list.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(i => (i <= 0 ? list.length - 1 : i - 1)); }
    else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); go(list[at]); }
  };
  const show = open && term.length >= 2;

  return (
    <form className="search" onSubmit={e => { setOpen(false); onSubmit(e); }} ref={box} role="search">
      <i />
      <input ref={inputRef} value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey} placeholder={placeholder} aria-label="Search" autoComplete="off"
        role="combobox" aria-expanded={show} aria-controls="live-search-list" aria-activedescendant={at >= 0 ? 'ls-' + at : undefined} />
      <button type="submit"><svg className="search-ic" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg><span className="search-tx">Search</span></button>
      {show && (
        <div className="ls" id="live-search-list" role="listbox">
          {inCats.length > 0 && <div className="ls-group" role="group" aria-label="Categories"><p className="ls-h">Categories</p>
            {inCats.map(c => <button type="button" key={c.id} className="ls-link" onClick={() => toShop(c.id, term)}>{c.t}</button>)}</div>}
          {brands.length > 0 && <div className="ls-group" role="group" aria-label="Brands"><p className="ls-h">Brands</p>
            {brands.map(b => <button type="button" key={b} className="ls-link" onClick={() => toShop('all', withBrand(b))}>{b}</button>)}</div>}
          {list.length > 0 && <p className="ls-h">Products</p>}
          {list.length ? list.map((p, i) => (
            <button type="button" key={p.id} id={'ls-' + i} role="option" aria-selected={i === at} className={'ls-row' + (i === at ? ' on' : '')} onMouseEnter={() => setAt(i)} onClick={() => go(p)}>
              <span className="ls-img" style={p.img ? { backgroundImage: `url('${p.img}')` } : undefined} />
              <span className="ls-tx">
                <b><Marked text={p.name} q={term} /></b>
                <small>{[p.brand, p.part].filter(Boolean).join(' · ')}</small>
                <span className="ls-pr">{p.price ? <>{fmt(p.price)}{p.old > p.price && <s>{fmt(p.old)}</s>}</> : <em>Ask price</em>}{p.stock <= 0 && p.price > 0 && <i>Out of stock</i>}</span>
              </span>
            </button>
          )) : <div className="ls-none">No product found for <b>“{term}”</b>. Try a model or part number.</div>}
          <button type="submit" className="ls-all">{total > SHOWN ? `See all ${total} results for “${term}”` : `Search “${term}” in the shop`} →</button>
        </div>
      )}
    </form>
  );
}
