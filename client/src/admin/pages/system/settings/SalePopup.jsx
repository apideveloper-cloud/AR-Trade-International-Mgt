import { useEffect, useState } from 'react';
import { adm } from '../../../adminApi.js';
import { useT } from '../../../i18n/lang.jsx';
import '../../../i18n/dict/system.js';
import { useDebounced } from '../../../hooks/useDebounced.js';
import { fmt, fmtDate, offPct } from '../../../../api.js';
import { PROMO_DEFAULTS, promoContent, promoState } from '../../../../promoContent.js';
import { F } from './parts.jsx';
import '../../../styles/admin-sale-popup.css';

const MAX = 3;
const TEXT_KEYS = ['promoKicker', 'promoTitle', 'promoBadge', 'promoCta', 'promoLink', 'promoPct'];

/** Why a chosen product would not appear in the popup (the storefront only shows live products with a picture and a price). */
const problem = (p, tr) => (!p ? tr('not found') : !p.active ? tr('hidden from the shop') : !p.img ? tr('no picture') : !p.price ? tr('no price') : '');

/** Settings → Popups: the sale popup's texts, dates, button and products, with a live preview and its current state. */
export function SalePopup({ s, setS }) {
  const tr = useT();
  const ids = s.promoIds || [];
  const [found, setFound] = useState({}); // product number -> product (as the admin product list returns it), or null when gone
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim(), 300);
  const [hits, setHits] = useState([]);
  const [searchErr, setSearchErr] = useState('');

  // look up the chosen products the page does not know yet (after loading the settings)
  useEffect(() => {
    const missing = ids.filter(id => !(id in found));
    if (!missing.length) return undefined;
    let live = true;
    Promise.all(missing.map(id => adm.get(`/products?q=${id}&size=5`).then(r => [id, r.rows.find(p => p.id === id) || null]).catch(() => [id, null])))
      .then(pairs => { if (live) setFound(f => ({ ...f, ...Object.fromEntries(pairs) })); });
    return () => { live = false; };
  }, [ids.join(','), found]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (dq.length < 2) { setHits([]); setSearchErr(''); return undefined; }
    let live = true;
    adm.get(`/products?q=${encodeURIComponent(dq)}&size=8`)
      .then(r => { if (live) { setHits(r.rows); setSearchErr(''); } })
      .catch(e => { if (live) { setHits([]); setSearchErr(tr(e.message)); } });
    return () => { live = false; };
  }, [dq]); // eslint-disable-line react-hooks/exhaustive-deps

  const setIds = next => setS(x => ({ ...x, promoIds: next }));
  const add = p => { setFound(f => ({ ...f, [p.id]: p })); if (!ids.includes(p.id) && ids.length < MAX) setIds([...ids, p.id]); setQ(''); };
  const remove = id => setIds(ids.filter(x => x !== id));
  const move = (i, d) => { const n = [...ids]; [n[i], n[i + d]] = [n[i + d], n[i]]; setIds(n); };
  const resetTexts = () => setS(x => ({ ...x, ...Object.fromEntries(TEXT_KEYS.map(k => [k, ''])) }));

  const state = promoState(s);
  const stateText = {
    on: tr('Showing on the home page now'),
    off: tr('Not showing: "Which popups show" leaves the sale popup out'),
    before: tr('Starts on {d}', { d: s.promoFrom && fmtDate(s.promoFrom) }),
    after: tr('Ended on {d}: visitors no longer see it', { d: s.promoUntil && fmtDate(s.promoUntil) })
  }[state];
  const chosen = ids.map(id => found[id]).filter(Boolean);
  const pv = promoContent(s, chosen.filter(p => p.active));

  return (
    <section className="obj spop">
      <div className="obj-hd">
        <b>{tr('Sale popup')}</b>
        <span className={'spop-state ' + state} role="status">{stateText}</span>
        <span className="sp" />
        <button type="button" className="a-btn ghost sm" onClick={resetTexts}>{tr('Use the built-in wording')}</button>
      </div>

      <div className="spop-grid">
        <div className="spop-form">
          <div className="a-fields">
            <F k="promoKicker" label={tr('Small line above the title')} placeholder={PROMO_DEFAULTS.kicker} maxLength={60} />
            <F k="promoTitle" label={tr('Title')} placeholder={PROMO_DEFAULTS.title} maxLength={60} />
            <F k="promoBadge" label={tr('Corner badge')} placeholder={PROMO_DEFAULTS.badge} maxLength={30} />
            <F k="promoPct" type="number" suffix="%" label={tr('"Up to" discount (empty = from the products)')} />
            <F k="promoCta" label={tr('Button text')} placeholder={PROMO_DEFAULTS.cta} maxLength={40} />
            <F k="promoLink" label={tr('Button goes to')} placeholder={PROMO_DEFAULTS.link} />
            <F k="promoFrom" type="date" label={tr('Show from (empty = now)')} />
            <F k="promoUntil" type="date" label={tr('Show until (empty = no end)')} />
          </div>
          <span className="spop-hint">{tr('Empty boxes use the wording shown in grey. The button can go to a page of this shop (starting with /) or a full https:// address. The coupon line uses the coupon code under Checkout & payments.')}</span>

          <div className="spop-prods">
            <b>{tr('Products in the popup ({n} of {max})', { n: ids.length, max: MAX })}</b>
            {!ids.length && <span className="spop-hint">{tr('None chosen: the popup shows the 3 products with the biggest discount (old price above the price) automatically.')}</span>}
            {ids.map((id, i) => {
              const p = found[id];
              const why = id in found ? problem(p, tr) : '';
              return (
                <div className="spop-row" key={id}>
                  <i className="spop-img" style={p?.img ? { backgroundImage: `url('${p.img}')` } : undefined} />
                  <span className="spop-name"><b>#{id}</b> {p ? p.name : (id in found ? '' : '…')}
                    <small>{p && p.price ? fmt(p.price) : ''}{p && offPct(p) > 0 ? ` · −${offPct(p)}%` : ''}{why && <em> · {tr('Will not show')}: {why}</em>}</small>
                  </span>
                  <button type="button" className="a-btn ghost sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={tr('Move up')}>↑</button>
                  <button type="button" className="a-btn ghost sm" disabled={i === ids.length - 1} onClick={() => move(i, 1)} aria-label={tr('Move down')}>↓</button>
                  <button type="button" className="a-btn ghost sm" onClick={() => remove(id)}>{tr('Remove')}</button>
                </div>
              );
            })}
            {ids.length < MAX && (
              <div className="spop-search">
                <input className="a-input" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Search a product by name, part number or ID to add it')} aria-label={tr('Search a product to add')} />
                {searchErr && <span className="a-msg err">{searchErr}</span>}
                {hits.length > 0 && (
                  <ul className="spop-hits">
                    {hits.map(p => (
                      <li key={p.id}>
                        <button type="button" onClick={() => add(p)} disabled={ids.includes(p.id)}>
                          <i className="spop-img" style={p.img ? { backgroundImage: `url('${p.img}')` } : undefined} />
                          <span><b>#{p.id}</b> {p.name}<small>{p.price ? fmt(p.price) : tr('no price')}{offPct(p) > 0 ? ` · −${offPct(p)}%` : ''}{problem(p, tr) && ` · ${problem(p, tr)}`}</small></span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {dq.length >= 2 && !hits.length && !searchErr && <span className="spop-hint">{tr('No product matches.')}</span>}
              </div>
            )}
          </div>
        </div>

        <div className="spop-pv" aria-label={tr('Preview')}>
          <div className="spop-pv-top">{pv.badge && <span>{pv.badge}</span>}</div>
          <span className="bn">{pv.kicker}</span>
          <b className="ttl">{pv.title}</b>
          {pv.pct > 0 && <b className="big">UP TO {pv.pct}% <i>OFF</i></b>}
          {pv.chosen
            ? <div className="spop-pv-items" style={{ '--n': Math.max(1, pv.items.length) }}>{pv.items.map(({ p, off }) => <span key={p.id}>{off > 0 && <em>−{off}%</em>}<i style={{ backgroundImage: `url('${p.img}')` }} /><b>{fmt(p.price)}</b></span>)}</div>
            : <div className="spop-pv-auto">{tr('3 biggest discounts, picked automatically')}</div>}
          {s.coupon && <div className="spop-pv-coupon">{tr('Extra {p}% off with code', { p: s.couponPct })} <b>{s.coupon}</b></div>}
          <span className="spop-pv-cta">{pv.cta}</span>
        </div>
      </div>
    </section>
  );
}
