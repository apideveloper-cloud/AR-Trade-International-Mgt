import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { productPath } from '../../slug.js';
import { popupAllowed, popupOpen } from '../../popupBus.js';
import { copyText, fmt } from '../../api.js';
import { promoContent, promoState } from '../../promoContent.js';
import { useStore } from '../../store.jsx';
import PopupShell from './PopupShell.jsx';
import usePopupSlot from './usePopupSlot.js';
import usePhone from './usePhone.js';
import './overlays.css';

/** Home-page sale popup, shown once per browser session. Its texts, dates, products and button come from Settings → Popups (promoContent.js). */
export default function PromoPopup() {
  const { pathname } = useLocation();
  const { products, site } = useStore();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const phone = usePhone();
  useEffect(() => {
    if (pathname !== '/') return undefined;
    const mode = site.popupMode || 'one';
    if (promoState(site) !== 'on') return undefined; // switched off, or outside its start and end dates
    const t = setTimeout(() => {
      try { if (sessionStorage.getItem('arPromoSeen')) return; } catch { /* storage unavailable */ }
      if (popupAllowed('promo', mode)) { popupOpen('promo'); setOpen(true); }
    }, Math.max(0, Number(site.promoDelay ?? 1)) * 1000);
    return () => clearTimeout(t);
  }, [pathname, site]);
  usePopupSlot('promo', open);
  // the phone sheet leaves the page usable, so the visitor can move on while it is open: it belongs to the home page only
  useEffect(() => {
    if (!open || !phone || pathname === '/') return;
    try { sessionStorage.setItem('arPromoSeen', '1'); } catch { /* storage unavailable */ }
    setOpen(false);
  }, [open, phone, pathname]);
  if (!open) return null;

  const close = () => { try { sessionStorage.setItem('arPromoSeen', '1'); } catch { /* storage unavailable */ } setOpen(false); };
  const c = promoContent(site, products);
  const external = /^https:/i.test(c.link);
  const cta = className => (external
    ? <a href={c.link} className={className} onClick={close} rel="noopener">{c.cta}</a>
    : <Link to={c.link} className={className} onClick={close}>{c.cta}</Link>);
  const copy = () => copyText(site.coupon).then(ok => { if (ok) setCopied(true); });

  if (phone) {
    return (
      <PopupShell sheet panelClass="pxpop-promo" label={c.title + ' offer'}>
        <button type="button" className="pxpop-x" onClick={close} title="Close" aria-label="Close offer">×</button>
        <b className="pxpop-title">{c.pct > 0 ? `${c.title}: up to ${c.pct}% off` : c.title}</b>
        {site.coupon && <div className="pxpop-row">
          <span className="pxpop-code">Extra {site.couponPct}% off with code <b>{site.coupon}</b></span>
          <button type="button" className="pxpop-copy" onClick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button>
        </div>}
        {cta('pxpop-cta')}
      </PopupShell>
    );
  }

  return (
    <PopupShell onClose={close} panelClass="promo-pop">
      <button className="x" onClick={close} title="Close" aria-label="Close">×</button>
      <div className="promo-card">
        <div className="ov-promo-top">
          <span className="brandpill"><img src="/ar-icon-round.png" alt="" />AR Trade</span>{c.badge && <span className="lt">{c.badge}</span>}
        </div>
        <div className="promo-head">
          <span className="bn">{c.kicker}</span>
          <span className="ttl">{c.title}</span>
          {c.pct > 0 && <span className="bigrow"><span className="big">UP TO {c.pct}%</span><span className="off">OFF</span></span>}
        </div>
        {c.items.length > 0 && <div className="promo-items" style={{ '--n': c.items.length }}>
          {c.items.map(({ p, off }) => (
            <Link key={p.id} to={productPath(p)} onClick={close}>{off > 0 && <em>−{off}%</em>}<div style={{ backgroundImage: `url('${p.img}')` }} /><b>{fmt(p.price)}</b></Link>
          ))}
        </div>}
        {site.coupon && <div className="promo-coupon">
          <div className="c"><small>Extra {site.couponPct}% off with code</small><b>{site.coupon}</b></div>
          <button onClick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button>
        </div>}
        {cta('promo-cta')}
        <div className="promo-cont">
          <a href="tel:+8801977554401"><i>☏</i><span><small>Call / WhatsApp</small><b>{site.phone}</b></span></a>
          <a href={'mailto:' + site.email}><i>@</i><span><small>Email</small><b>{site.email}</b></span></a>
        </div>
        <button className="promo-later" onClick={close}>No thanks, maybe later</button>
      </div>
    </PopupShell>
  );
}
