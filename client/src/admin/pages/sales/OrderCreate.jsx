// "New order": staff take an order for a customer (phone call, walk-in, field sale). The server prices it exactly like the website checkout.
import { useEffect, useState } from 'react';
import { adm, fmtMoney } from '../../adminApi.js';
import { Modal } from '../../ui.jsx';
import { IconBtn } from '../../IconBtn.jsx';
import { useDebounced } from '../../fieldKit.jsx';
import { CustomerPick } from '../../CustomerPick.jsx';
import { AREA, PAYMENTS } from './constants.js';
import { SOURCES, sourceFor } from './sources.js';
import '../inventory/inventory.css';
import { useT } from '../../i18n/lang.jsx';
import '../../i18n/dict/sales.js';
import './orderCreate.css';

/** Search the catalogue and hand the chosen product back. */
function Pick({ onPick }) {
  const tr = useT();
  const [q, setQ] = useState(''); const dq = useDebounced(q.trim(), 250); const [rows, setRows] = useState(null);
  useEffect(() => {
    if (dq.length < 2) { setRows(null); return undefined; }
    let stale = false;
    adm.get(`/products?q=${encodeURIComponent(dq)}&priced=1&size=8&page=1`).then(r => { if (!stale) setRows(r.rows || r.items || []); }).catch(e => { if (!stale) setRows({ error: e.message }); });
    return () => { stale = true; };
  }, [dq]);
  return (
    <div className="iv-pick">
      <input className="a-input" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} placeholder={tr('Search a product to add…')} aria-label={tr('Search products')} />
      {dq.length >= 2 && (
        <div className="iv-res">
          {rows === null ? <small>{tr('Searching…')}</small> : rows.error ? <small role="alert">{tr(rows.error)}</small> : !rows.length ? <small>{tr('No product found.')}</small> : rows.map(p => (
            <button key={p.id} type="button" onClick={() => { onPick(p); setQ(''); }}><span>{p.name}</span><em>{tr('{price} · stock {n}', { price: fmtMoney(p.price), n: p.stock })}</em></button>
          ))}
        </div>
      )}
    </div>
  );
}

const CUSTOMER_KINDS = [['Existing', 'Existing customer'], ['Upcoming', 'Upcoming customer'], ['New', 'New customer']];

const loadCustomers = (type, q) => adm.get(`/order-customers?type=${type}&q=${encodeURIComponent(q)}`);

export function OrderCreate({ staff, onClose, onCreated }) {
  const tr = useT();
  const [kind, setKind] = useState('Existing'); const [picked, setPicked] = useState(false); const [custErr, setCustErr] = useState('');
  const [f, setF] = useState({ name: '', phone: '', email: '', address: '', area: 'inside', payment: 'Cash on delivery', note: '', source: sourceFor(staff.role) });
  const [lines, setLines] = useState([]);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = k => e => setF(v => ({ ...v, [k]: e.target.value }));
  const need = kind === 'New' || picked; // for Existing / Upcoming the "choose a customer" message comes first
  const sub = lines.reduce((t, l) => t + l.price * l.qty, 0);
  const setQty = (id, qty) => setLines(ls => ls.map(l => (l.id === id ? { ...l, qty: Math.max(1, Math.min(999, parseInt(qty, 10) || 1)) } : l)));
  const add = p => setLines(ls => (ls.some(l => l.id === p.id) ? ls.map(l => (l.id === p.id ? { ...l, qty: l.qty + 1 } : l)) : [...ls, { id: p.id, name: p.name, price: p.price, stock: p.stock, qty: 1 }]));
  const submit = async e => {
    e.preventDefault(); setErr('');
    if (kind !== 'New' && !picked) { setCustErr(kind === 'Upcoming' ? tr('Choose an upcoming customer from the list, or switch to "New customer" to type one in.') : tr('Choose an existing customer from the list, or switch to "New customer" to type one in.')); return; }
    if (!lines.length) { setErr(tr('Add at least one product.')); return; }
    setBusy(true);
    try {
      const o = await adm.post('/orders', { source: f.source, customer: { name: f.name, phone: f.phone, email: f.email }, address: f.address, area: f.area, payment: f.payment, note: f.note, items: lines.map(l => ({ id: l.id, qty: l.qty })) });
      onCreated(o); onClose();
    } catch (x) { setErr(tr(x.message)); setBusy(false); }
  };
  return (
    <Modal side cls="oc" kicker={tr('Orders')} title={tr('New order')} onClose={onClose} onSubmit={submit}
      footer={<><button type="button" className="a-btn ghost" onClick={onClose}>{tr('Cancel')}</button><button className="a-btn grad" disabled={busy}>{busy ? tr('Saving…') : tr('Create order')}</button></>}>
      <div className="oc-form">
        <div className="oc-main">
          {err && <div className="a-msg err">{err}</div>}
          <section className="pu-card">
            <header className="iv-lhd"><b>{tr('Customer')}</b>
              <div className="iv-seg" role="radiogroup" aria-label={tr('Customer type')}>
                {CUSTOMER_KINDS.map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => { if (kind === k) return; setCustErr(''); setPicked(false); setKind(k); setF(v => ({ ...v, name: '', phone: '', email: '', address: '' })); }}>{tr(label)}</button>)}
              </div>
            </header>
            <div className="oc-grid">
              {kind !== 'New' && (
                <div className="a-lbl oc-w2">{kind === 'Upcoming' ? tr('Upcoming customer') : tr('Existing customer')}
                  <CustomerPick load={loadCustomers} type={kind} bad={!!custErr} selected={picked ? f.name : ''} onClear={() => { setPicked(false); setF(v => ({ ...v, name: '', phone: '', email: '', address: '' })); }}
                    onPick={c => { setCustErr(''); setPicked(true); setF(v => ({ ...v, name: c.name, phone: c.phone || v.phone, email: c.email || v.email, address: c.address || v.address })); }} />
                  {custErr && <small className="qt-err" role="alert">{custErr}</small>}
                </div>
              )}
              <label className="a-lbl">{tr('Name')}<input className="a-input" required={need} value={f.name} onChange={set('name')} /></label>
              <label className="a-lbl">{tr('Mobile')}<input className="a-input" required={need} value={f.phone} onChange={set('phone')} placeholder="01XXXXXXXXX" /></label>
              <label className="a-lbl"><span>{tr('Email')} <small>{tr('(optional)')}</small></span><input className="a-input" type="email" value={f.email} onChange={set('email')} /></label>
              <label className="a-lbl">{tr('Delivery area')}<select className="a-input" value={f.area} onChange={set('area')}>{Object.entries(AREA).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label>
              <label className="a-lbl oc-span2">{tr('Delivery address')}<textarea className="a-input" required={need} rows={2} maxLength={500} value={f.address} onChange={set('address')} /></label>
            </div>
          </section>
          <section className="iv-lines">
            <header className="iv-lhd"><b>{tr('Products')}</b><span>{lines.length ? (lines.length === 1 ? tr('{n} product', { n: 1 }) : tr('{n} products', { n: lines.length })) : tr('Add one or more')}</span></header>
            <div className="oc-add"><Pick onPick={add} /></div>
            {lines.length ? (
              <div className="oc-lt">
                {lines.map(l => (
                  <div key={l.id} className="oc-lr">
                    <span title={l.name}><b>{l.name}</b><small>{tr('{price} · stock {n}', { price: fmtMoney(l.price), n: l.stock })}</small></span>
                    <input className="a-input r" type="number" min="1" max="999" value={l.qty} onChange={e => setQty(l.id, e.target.value)} aria-label={tr('Quantity')} />
                    <strong>{fmtMoney(l.price * l.qty)}</strong>
                    <IconBtn icon="trash" tone="bad" title={tr('Remove this product')} onClick={() => setLines(ls => ls.filter(x => x.id !== l.id))} />
                  </div>
                ))}
                <div className="iv-lt-sum"><span>{tr('Subtotal (delivery and any discount are added when you save)')}</span><b>{fmtMoney(sub)}</b></div>
              </div>
            ) : <div className="iv-lempty">{tr('No products added yet. Search above and pick as many as the customer wants.')}</div>}
          </section>
        </div>
        <aside className="oc-side">
          <div className="pu-sum"><small>{tr('Subtotal')}</small><b>{fmtMoney(sub)}</b><div className="pu-sum-row"><span>{tr('Products')}</span><em>{lines.length}</em></div><div className="pu-sum-row"><span>{tr('Units')}</span><em>{lines.reduce((t, l) => t + l.qty, 0)}</em></div></div>
          <section className="pu-card oc-box">
            <div className="a-lbl">{tr('Order generated by')}
              <div className="oc-src" role="radiogroup" aria-label={tr('Order generated by')}>
                {SOURCES.filter(s => s.staff).map(s => (
                  <button key={s.key} type="button" role="radio" aria-checked={f.source === s.key} className={f.source === s.key ? 'on' : ''} onClick={() => setF(v => ({ ...v, source: s.key }))}><i>{s.icon}</i><b>{tr(s.key)}</b><small>{tr(s.hint)}</small></button>
                ))}
              </div>
            </div>
            <label className="a-lbl">{tr('Payment')}<select className="a-input" value={f.payment} onChange={set('payment')}>{PAYMENTS.map(p => <option key={p} value={p}>{tr(p)}</option>)}</select></label>
            <label className="a-lbl"><span>{tr('Note')} <small>{tr('(optional)')}</small></span><textarea className="a-input" rows={3} maxLength={500} value={f.note} onChange={set('note')} placeholder={tr('Delivery time, gate pass, special request…')} /></label>
          </section>
        </aside>
      </div>
    </Modal>
  );
}
