import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../api.js';
import { useEscape } from '../../useEscape.js';
import { useLang } from '../../storeLang.jsx';
import './quote-request.css';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** The message the shop receives: one line per detail, so it reads well in the admin inbox and the notification mail. */
function buildMessage({ product, part, qty, link, note }) {
  return [
    'Product: ' + product,
    'Part no.: ' + (part || '—'),
    'Quantity: ' + qty,
    'Link: ' + link,
    'Note: ' + (note || '—')
  ].join('\n');
}

/**
 * "Request a quotation" dialog for one product. Posts to the public contact form endpoint (/api/contact), so the
 * request lands in Admin > Messages like any other message. `onClose` is called on Esc, the backdrop, ✕ or Close;
 * the caller moves focus back to its own button.
 */
export default function QuoteRequest({ product, part = '', qty = 1, onClose }) {
  const titleId = useId();
  const { t } = useLang();
  const panel = useRef(null);
  const [f, setF] = useState({ name: '', contact: '', company: '', qty: String(Math.max(1, qty || 1)), note: '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  useEscape(true, onClose);

  // focus moves into the dialog; the page behind does not scroll while it is open
  useEffect(() => {
    panel.current?.querySelector('input, textarea, button')?.focus();
    const body = document.body.style, prev = body.overflow;
    body.overflow = 'hidden';
    return () => { body.overflow = prev; };
  }, []);
  // after sending, the form is gone: put focus on the dialog's Close button
  useEffect(() => { if (sent) panel.current?.querySelector('.qr-done button')?.focus(); }, [sent]);

  // Tab stays inside the dialog
  const trap = e => {
    if (e.key !== 'Tab' || !panel.current) return;
    const els = [...panel.current.querySelectorAll(FOCUSABLE)];
    if (!els.length) return;
    const first = els[0], last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  const set = k => e => { const v = e.target.value; setF(o => ({ ...o, [k]: v })); if (errs[k]) setErrs(o => ({ ...o, [k]: '' })); };

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = t('Please enter your name.', 'আপনার নাম লিখুন।');
    else if (f.name.trim().length > 120) e.name = t('Name is too long.', 'নাম অনেক লম্বা।');
    const c = f.contact.trim();
    if (!c) e.contact = t('Please enter a phone number or email so we can send the quotation.', 'কোটেশন পাঠাতে একটি ফোন নম্বর বা ইমেইল দিন।');
    else if (c.includes('@') ? !/^\S+@\S+\.\S+$/.test(c) : c.replace(/\D/g, '').length < 7) e.contact = t('Enter a valid phone number or email.', 'সঠিক ফোন নম্বর বা ইমেইল দিন।');
    else if (c.length > 160) e.contact = t('This is too long.', 'এটি অনেক লম্বা।');
    if (f.company.length > 160) e.company = t('Company name is too long.', 'প্রতিষ্ঠানের নাম অনেক লম্বা।');
    const n = Number(f.qty);
    if (!Number.isInteger(n) || n < 1) e.qty = t('Quantity must be a whole number, 1 or more.', 'পরিমাণ ১ বা তার বেশি পূর্ণ সংখ্যা হতে হবে।');
    if (f.note.length > 3000) e.note = t('Note is too long (3000 characters at most).', 'নোট অনেক লম্বা (সর্বোচ্চ ৩০০০ অক্ষর)।');
    return e;
  };

  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    const v = validate();
    setErrs(v);
    setErr('');
    const bad = Object.keys(v).find(k => v[k]);
    if (bad) { panel.current?.querySelector(`[name="${bad}"]`)?.focus(); return; }
    const link = window.location.origin + window.location.pathname;
    setBusy(true);
    try {
      await api.post('/contact', {
        name: f.name.trim(),
        contact: f.contact.trim(),
        company: f.company.trim(),
        subject: cut('Quotation request: ' + product, 160),
        msg: cut(buildMessage({ product, part, qty: Number(f.qty), link, note: f.note.trim() }), 5000)
      });
      setSent(true);
    } catch (er) {
      setErr(er.message || t('Something went wrong. Please try again or call us.', 'কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন বা আমাদের কল করুন।'));
    }
    setBusy(false);
  };

  const fieldErr = k => (errs[k] ? <span className="qr-ferr" id={`${titleId}-${k}-e`}>{errs[k]}</span> : null);
  const aria = k => (errs[k] ? { 'aria-invalid': true, 'aria-describedby': `${titleId}-${k}-e` } : {});

  return createPortal(
    <div className="pop-bg qr-bg" onClick={onClose}>
      <div ref={panel} className="qr-panel" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={e => e.stopPropagation()} onKeyDown={trap}>
        <div className="qr-hd">
          <h2 id={titleId}>{t('Request a quotation', 'কোটেশন চান')}</h2>
          <button type="button" className="qr-x" onClick={onClose} aria-label={t('Close', 'বন্ধ করুন')}>✕</button>
        </div>
        <p className="qr-prod"><b>{product}</b>{part ? <span>{t('Part no.', 'পার্ট নং')} {part}</span> : null}</p>
        {sent ? (
          <div className="qr-done" role="status">
            <p>{t('Thanks — we will send your quotation soon.', 'ধন্যবাদ — শিগগিরই আপনার কোটেশন পাঠাব।')}</p>
            <button type="button" className="btn btn-ghost qr-btn" onClick={onClose}>{t('Close', 'বন্ধ করুন')}</button>
          </div>
        ) : (
          <form className="qr-form" onSubmit={submit} noValidate>
            <label className="qr-lbl">{t('Name', 'নাম')}<input name="name" value={f.name} onChange={set('name')} autoComplete="name" required maxLength={120} {...aria('name')} />{fieldErr('name')}</label>
            <label className="qr-lbl">{t('Phone or email', 'ফোন বা ইমেইল')}<input name="contact" value={f.contact} onChange={set('contact')} autoComplete="tel" required maxLength={160} placeholder="01XXXXXXXXX or you@company.com" {...aria('contact')} />{fieldErr('contact')}</label>
            <div className="qr-row">
              <label className="qr-lbl">{t('Company', 'প্রতিষ্ঠান')} <small>{t('(optional)', '(ঐচ্ছিক)')}</small><input name="company" value={f.company} onChange={set('company')} autoComplete="organization" maxLength={160} {...aria('company')} />{fieldErr('company')}</label>
              <label className="qr-lbl qr-qty">{t('Quantity', 'পরিমাণ')}<input name="qty" type="number" inputMode="numeric" min={1} step={1} value={f.qty} onChange={set('qty')} required {...aria('qty')} />{fieldErr('qty')}</label>
            </div>
            <label className="qr-lbl">{t('Note', 'নোট')} <small>{t('(optional)', '(ঐচ্ছিক)')}</small><textarea name="note" rows={3} value={f.note} onChange={set('note')} maxLength={3000} placeholder={t('Delivery place, VAT invoice, needed by…', 'ডেলিভারির জায়গা, ভ্যাট চালান, কবে লাগবে…')} {...aria('note')} />{fieldErr('note')}</label>
            {err && <div className="qr-err" role="alert">{err}</div>}
            <div className="qr-acts">
              <button type="submit" className="btn qr-btn" disabled={busy}>{busy ? t('Sending…', 'পাঠানো হচ্ছে…') : t('Send request', 'অনুরোধ পাঠান')}</button>
              <button type="button" className="btn btn-ghost qr-btn" onClick={onClose}>{t('Cancel', 'বাতিল')}</button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
