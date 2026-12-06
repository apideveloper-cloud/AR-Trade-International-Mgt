import { useEffect, useState } from 'react';
import { adm } from '../../adminApi.js';
import { useT } from '../../i18n/lang.jsx';
import '../../i18n/dict/system.js';
import { Modal } from '../../ui.jsx';
import { useApiData } from '../../hooks/useApiData.js';
import { useBusy } from '../../hooks/useBusy.js';
import { deliveryPayload, validateDelivery } from './settings/deliveryModel.js';
import { DeliveryRules } from './settings/DeliveryRules.jsx';
import { PaymentMethods } from './settings/PaymentMethods.jsx';
import { PromoViewer, PvSample } from './settings/PromoPreview.jsx';
import { SalePopup } from './settings/SalePopup.jsx';
import { NewsletterPopup } from './settings/NewsletterPopup.jsx';
import { ServicePrices } from './settings/ServicePrices.jsx';
import { ActiveToggle, F, SecHead, SettingsCtx } from './settings/parts.jsx';
import { jump } from '../../hooks/scrollToId.js';
import '../../styles/admin-settings-tabs.css';

// one tab per group; every pane stays mounted (only hidden) so nothing typed is lost when switching, and one Save covers all
const TABS = [['site', '🖥️', 'Storefront'], ['popups', '🔔', 'Popups'], ['delivery', '🚚', 'Delivery & coupon'], ['pay', '💳', 'Payments'], ['contact', '📞', 'Contact & services']];
const HINT = { fontSize: 12, color: '#6b7080' };

/** Store settings page: storefront text, popups, checkout and delivery, payments, contact and servicing prices; one Save for all. */
export function Settings() {
  const tr = useT();
  const q = useApiData(() => adm.get('/settings'));
  const s = q.data, setS = q.setData;
  const [msg, setMsg] = useState('');
  const [saveErr, setErr] = useState('');
  const [saving, runSave] = useBusy();
  const [tab, setTab] = useState(() => { try { return sessionStorage.getItem('st_tab') || 'site'; } catch { return 'site'; } });
  const go = (t, then) => { setTab(t); try { sessionStorage.setItem('st_tab', t); } catch { /* not remembered */ } if (then) setTimeout(() => jump(then), 60); };
  const [pv, setPv] = useState(null);
  useEffect(() => { const t = setTimeout(() => window.dispatchEvent(new Event('resize')), 80); return () => clearTimeout(t); }, [tab]); // the delivery map was built while hidden: let it measure itself again // which sample the Preview button is showing
  const err = saveErr || (q.error ? tr(q.error) : '');
  const delErrs = s ? validateDelivery(s.delivery, tr) : [];
  if (!s) return err ? <div className="a-msg err">{err}</div> : <span className="spin" />;
  const set = k => e => setS(x => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const setFlag = k => v => setS(x => ({ ...x, [k]: v }));
  const setPay = (k, v) => setS(x => ({ ...x, payments: { ...x.payments, [k]: v } }));
  const setSvc = (i, k, v) => setS(x => ({ ...x, svcPrices: x.svcPrices.map((p, j) => (j === i ? { ...p, [k]: +v } : p)) }));
  const save = async e => {
    e.preventDefault(); setErr(''); setMsg('');
    if (delErrs.length) { setErr(tr('Fix the delivery settings first: {m}', { m: delErrs[0] })); go('delivery', 'st-checkout'); return; }
    await runSave(async () => {
      try { setS(await adm.put('/settings', { ...s, delivery: deliveryPayload(s.delivery) })); setMsg('Saved — the storefront updates immediately.'); } catch (er) { setErr(tr(er.message)); }
    });
  };
  const pvBtn = kind => <button type="button" className="pv-btn" onClick={() => setPv(kind)} title={tr('Show a sample of how this looks on the website')}>👁 {tr('Preview')}</button>;
  return (
    <SettingsCtx.Provider value={{ s, set }}>
    <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <section className="dash-hero">
        <div><small>{tr('Store settings')}</small><h2>{tr('Everything customers see and pay')}</h2><p>{tr('Website text and banners, home page, popups, delivery fees, coupon, payment methods and contact details. Save once at the bottom.')}</p></div>
      </section>
      <div className="st-tabs" role="tablist" aria-label={tr('Settings groups')}>
        {TABS.map(([id, ic, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => go(id)}><i aria-hidden="true">{ic}</i>{tr(l)}</button>)}
      </div>
      <div className="st-pane" hidden={tab !== 'site'}>
      <PromoViewer s={s} />
      <div className="a-card st-sec" id="st-store" style={{ '--h': 250 }}>
        <SecHead icon="🖥️" title={tr('Storefront content')} sub={tr('The ticker, home hero and offer banner every visitor sees')} />
        <section className="obj">
          <div className="obj-hd"><b>{tr('Promo ticker')}</b><ActiveToggle label="" on={!!s.showPromo} onChange={setFlag('showPromo')} /><span className="sp" />{pvBtn('ticker')}</div>
          <F k="promo" label={tr('Ticker text')} />
        </section>
        <section className="obj">
          <div className="obj-hd"><b>{tr('Home hero')}</b><span className="sp" />{pvBtn('hero')}</div>
          <div className="a-fields"><F k="heroTitle" label={tr('Headline')} /><label className="a-lbl">{tr('Subtext')}<textarea className="a-input" rows={2} value={s.heroSub || ''} onChange={set('heroSub')} /></label></div>
        </section>
        <section className="obj">
          <div className="obj-hd"><b>{tr('Offer banner')}</b><ActiveToggle label="" on={s.showOffer !== false} onChange={setFlag('showOffer')} /><span className="sp" />{pvBtn('offer')}</div>
          <div className="a-fields"><F k="offerTitle" label={tr('Headline')} /><F k="offerSub" label={tr('Subtext')} /></div>
        </section>
      </div>
      <div className="a-card st-sec" id="st-pnote" style={{ '--h': 200 }}>
        <SecHead icon="📝" title={tr('Product page note')} sub={tr('The small line under the price on every product page')} />
        <div className="a-fields">
          <label className="a-lbl">{tr('Note in English')}<textarea className="a-input" rows={2} maxLength={200} value={s.pdNoteEn || ''} onChange={set('pdNoteEn')} placeholder="Prices include VAT · Free delivery within 2 km of our Santinagar office · Warranty available" /></label>
          <label className="a-lbl">{tr('Note in Bangla')}<textarea className="a-input" rows={2} maxLength={200} value={s.pdNoteBn || ''} onChange={set('pdNoteBn')} placeholder="দাম ভ্যাটসহ · শান্তিনগর অফিস থেকে ২ কিমির মধ্যে ফ্রি ডেলিভারি · ওয়ারেন্টি আছে" /></label>
        </div>
        <div className="pv-frame"><p style={{ margin: 0, fontSize: 12.5, color: '#5d6679' }}>{s.pdNoteEn || tr('Built-in line: Prices include VAT · Free delivery within the free-delivery distance · Warranty (from each product)')}</p></div>
        <span style={HINT}>{tr('Empty = the built-in line, which also shows the warranty of each product. A note you type replaces it on every product that has a price. Bangla visitors see the Bangla note, or the English one when that is empty.')}</span>
      </div>
      <div className="a-card st-sec" id="st-home" style={{ '--h': 160 }}>
        <SecHead icon="🛍️" title={tr('Home page · category product rows')} sub={tr('Best products of each category, scrolling round and round')}><ActiveToggle label="" on={s.homeRails !== false} onChange={setFlag('homeRails')} /></SecHead>
        <div className="a-fields"><label className="a-lbl">{tr('Products per category row (1–20)')}<input className="a-input" type="number" min="1" max="20" value={s.homeRailLimit ?? 20} onChange={set('homeRailLimit')} /></label></div>
        <span style={HINT}>{tr('Each category shows its best products (with photo, price, popular or discounted first) up to this limit, scrolling round and round.')}</span>
      </div>
      </div>
      <div className="st-pane" hidden={tab !== 'popups'}>
      <div className="a-card st-sec" id="st-popups" style={{ '--h': 330 }}>
        <SecHead icon="🔔" title={tr('Popups')} sub={tr('The sale popup and the newsletter popup; only one opens at a time')} />
        <div className="a-fields">
          <label className="a-lbl">{tr('Which popups show')}<select className="a-input" value={s.popupMode || 'one'} onChange={set('popupMode')}>
            <option value="one">{tr('Only one popup per visit (recommended)')}</option>
            <option value="sequential">{tr('Both, one after the other (never together)')}</option>
            <option value="promo">{tr('Mega toner sale popup only')}</option>
            <option value="newsletter">{tr('Newsletter popup only')}</option>
            <option value="off">{tr('No popups')}</option>
          </select></label>
          <label className="a-lbl">{tr('Sale popup appears after (seconds)')}<input className="a-input" type="number" min="0" max="120" value={s.promoDelay ?? 1} onChange={set('promoDelay')} /></label>
          <label className="a-lbl">{tr('Newsletter popup appears after (seconds)')}<input className="a-input" type="number" min="1" max="600" value={s.nlDelay ?? 30} onChange={set('nlDelay')} /></label>
        </div>
        <ActiveToggle label={tr('Newsletter popup also when the visitor is about to leave')} on={s.nlExit !== false} onChange={setFlag('nlExit')} />
        <span style={HINT}>{tr('Each popup shows at most once per visit. A popup never opens while another is open.')}</span>
        <SalePopup s={s} setS={setS} />
        <NewsletterPopup s={s} setS={setS} />
      </div>
      </div>
      <div className="st-pane" hidden={tab !== 'delivery'}>
      <div className="a-card st-sec" id="st-checkout" style={{ '--h': 85 }}>
        <SecHead icon="🚚" title={tr('Delivery & coupon')} sub={tr('Delivery fees, free-delivery limit, coupon code and delivery areas')} />
        <div className="a-fields">
          <F k="outsideFee" type="number" prefix="৳" label={tr('Delivery fee: outside Dhaka')} /><F k="expressFee" type="number" prefix="৳" label={tr('Express delivery fee')} /><F k="freeOver" type="number" prefix="৳" label={tr('Free delivery over (Dhaka orders, 0 = off)')} />
          <F k="coupon" prefix="🏷️" label={tr('Coupon code')} style={{ textTransform: 'uppercase' }} /><F k="couponPct" type="number" suffix="%" label={tr('Coupon discount')} />
        </div>
        <DeliveryRules s={s} setS={setS} errors={delErrs} />
      </div>
      </div>
      <div className="st-pane" hidden={tab !== 'pay'}>
      <div className="a-card st-sec" id="st-pay" style={{ '--h': 150 }}>
        <SecHead icon="💳" title={tr('Payment methods')} sub={tr('Which ways customers can pay at checkout')} />
        <PaymentMethods payments={s.payments} onToggle={setPay} />
      </div>
      </div>
      <div className="st-pane" hidden={tab !== 'contact'}>
      <div className="a-card st-sec" id="st-contact" style={{ '--h': 200 }}>
        <SecHead icon="📞" title={tr('Store contact')} sub={tr('Shown in the header, footer, contact page and on invoices')} />
        <div className="a-fields"><F k="phone" prefix="☎" label={tr('Phone')} /><F k="whatsapp" prefix="💬" label={tr('WhatsApp number')} /><F k="landline" prefix="☏" label={tr('Landline (TNT)')} placeholder="+8802-58317706-07" maxLength={80} /><F k="email" prefix="✉" label={tr('Email')} /><F k="address" prefix="📍" label={tr('Address')} /></div>
      </div>
      <div className="a-card st-sec" id="st-svc" style={{ '--h': 15, gap: 8 }}>
        <SecHead icon="🛠️" title={tr('Servicing price list')} sub={tr('Regular price and the current offer price for each service')} />
        <ServicePrices prices={s.svcPrices} onChange={setSvc} />
      </div>
      </div>
      <div className="a-save"><span>{err ? <b style={{ color: '#ffb4ab' }}>{err}</b> : msg ? tr(msg) : tr('Changes apply to the storefront as soon as you save.')}</span><button className="a-btn" disabled={saving} style={{ background: 'oklch(0.82 0.13 85)', color: '#16181d', fontWeight: 800 }}>{tr('Save all settings')}</button></div>
    </form>
    {pv && <Modal kicker={tr('Preview')} title={tr('How it looks on the website')} narrow cls="pv-modal" onClose={() => setPv(null)} footer={<button type="button" className="a-btn" onClick={() => setPv(null)}>{tr('Close')}</button>}><PvSample kind={pv} s={s} /></Modal>}
    </SettingsCtx.Provider>
  );
}
