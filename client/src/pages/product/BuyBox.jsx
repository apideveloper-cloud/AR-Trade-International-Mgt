import { forwardRef, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store.jsx';
import QuoteRequest from './QuoteRequest.jsx';
import { useLang } from '../../storeLang.jsx';
import './product-extra.css';
import './quote-request.css';

/** A 17px stroke icon used in the buy box buttons. */
const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);

/**
 * The numbers in a settings text, each on its own: "+8801977554401, 01711-000000" or the shorthand "+8801977554401-02"
 * (two numbers that differ in the last digits) give two numbers. Returns [{ label, href }].
 */
function splitPhones(text) {
  const out = [];
  String(text || '').split(/\s*(?:[,;/|]|\bor\b)\s*/i).forEach(part => {
    const s = part.trim();
    if (!s) return;
    const m = s.match(/^(.*\d)-(\d{1,2})$/); // "...4401-02": the second number swaps the last digits
    if (m && m[1].replace(/\D/g, '').length >= 7) {
      const first = m[1];
      out.push(first, first.slice(0, first.length - m[2].length) + m[2]);
    } else out.push(s);
  });
  return out.map(label => {
    let d = label.replace(/\D/g, '');
    if (label.trim().startsWith('+')) d = '+' + d;
    else if (d.startsWith('880')) d = '+' + d;
    else if (d.startsWith('0')) d = '+88' + d; // Bangladesh local number
    return { label, href: 'tel:' + d };
  }).filter(n => n.href.replace(/\D/g, '').length >= 7);
}

const PhoneIcon = () => <Icon><path d="M5 4h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 5.3 5.3l1.4-2.2L19 14.5V18a2 2 0 0 1-2 2A14 14 0 0 1 3 6a2 2 0 0 1 2-2z"/></Icon>;
const LandIcon = () => <Icon><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 7.5h8M8 12h2M12 12h2M8 16h2M12 16h2"/></Icon>;

/** One contact tile with every number as its own tel: link. */
function PhoneTile({ label, icon, nums }) {
  if (!nums.length) return null;
  return (
    <div>
      <i>{icon}</i>
      <span><small>{label}</small><span className="tel-list">{nums.map(n => <a key={n.href + n.label} href={n.href}>{n.label}</a>)}</span></span>
    </div>
  );
}

/**
 * Quantity, add to cart, buy now, wishlist, compare (or a WhatsApp link when not buyable), "Request a quotation"
 * and the contact tiles. `part` is the product's part number (may be empty), sent with a quotation request.
 */
const BuyBox = forwardRef(function BuyBox({ p, buyable, qty, setQty, wa, part = '' }, ref) {
  const { addToCart, wish, toggleWish, compare, toggleCompare, site } = useStore();
  const nav = useNavigate();
  const { t } = useLang();
  const inWish = wish.includes(p.id), inCmp = compare.includes(p.id);
  const [draft, setDraft] = useState(null); // what is typed in the quantity box while it has focus (may be empty)
  const [quoteOpen, setQuoteOpen] = useState(false);
  const quoteBtn = useRef(null);

  const stock = Number(p.stock) > 0 ? Number(p.stock) : Infinity;
  const clamp = n => Math.min(Math.max(1, Math.floor(n) || 1), stock);
  const typed = draft == null ? qty : Number(draft);
  const atCap = buyable && Number.isFinite(stock) && (qty >= stock || typed > stock);

  const onType = e => {
    const v = e.target.value;
    setDraft(v);
    const n = Number(v);
    if (v !== '' && Number.isFinite(n) && n >= 1) setQty(clamp(n));
  };
  const onBlurQty = () => { if (draft != null) setQty(clamp(Number(draft))); setDraft(null); };
  const step = d => { setDraft(null); setQty(q => clamp(q + d)); };

  const closeQuote = () => {
    setQuoteOpen(false);
    requestAnimationFrame(() => quoteBtn.current?.focus()); // back to the button that opened it
  };
  const quoteButton = (
    <button type="button" ref={quoteBtn} className="qr-open" aria-haspopup="dialog" onClick={() => setQuoteOpen(true)}>
      <Icon><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></Icon>{t('Request a quotation', 'কোটেশন চান')}
    </button>
  );

  const hotline = splitPhones(site?.phone);
  const landline = splitPhones(site?.landline ?? '+8802-58317706-07'); // admin: Settings > Landline (TNT); the office number until it is saved there, and an emptied box hides the tile

  return (
    <div className="buybox" ref={ref}>
      {buyable ? (
        <>
          <div className="line">
            <div className="qty3">
              <button type="button" aria-label={t('Decrease quantity', 'পরিমাণ কমান')} onClick={() => step(-1)} disabled={qty <= 1}>−</button>
              <input type="number" inputMode="numeric" min={1} max={Number.isFinite(stock) ? stock : undefined} step={1} aria-label={t('Quantity', 'পরিমাণ')}
                value={draft ?? qty} onChange={onType} onBlur={onBlurQty} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
              <button type="button" aria-label={t('Increase quantity', 'পরিমাণ বাড়ান')} onClick={() => step(1)} disabled={qty >= stock}>+</button>
            </div>
            <button className="cta add" onClick={() => addToCart(p, qty)}><span className="ic"><Icon><path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8.1a1.5 1.5 0 0 0 1.5-1.1L20 8H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/></Icon></span>{t('Add to cart', 'কার্টে যোগ করুন')}</button>
            <button className="cta buy" onClick={() => { addToCart(p, qty); nav('/checkout'); }}>{t('Buy now', 'এখনই কিনুন')} <span className="ar">→</span></button>
            <button className={'sqbtn' + (inWish ? ' on' : '')} title={inWish ? t('Remove from wishlist', 'পছন্দের তালিকা থেকে সরান') : t('Add to wishlist', 'পছন্দের তালিকায় রাখুন')} aria-label={inWish ? t('Remove from wishlist', 'পছন্দের তালিকা থেকে সরান') : t('Add to wishlist', 'পছন্দের তালিকায় রাখুন')} aria-pressed={inWish} onClick={() => toggleWish(p.id)}>{inWish ? '♥' : '♡'}</button>
            <button className={'sqbtn' + (inCmp ? ' on pfx-cmp-on' : '')} title={inCmp ? t('Remove from compare', 'তুলনা থেকে সরান') : t('Add to compare', 'তুলনায় যোগ করুন')} aria-label={inCmp ? t('Remove from compare', 'তুলনা থেকে সরান') : t('Add to compare', 'তুলনায় যোগ করুন')} aria-pressed={inCmp} onClick={() => toggleCompare(p.id)}>⇄</button>
          </div>
          {atCap && <p className="qty-cap" role="status">{t(`Only ${stock} in stock — ask us for more`, `স্টকে মাত্র ${stock}টি — বেশি লাগলে জানান`)}</p>}
          {quoteButton}
        </>
      ) : (
        <>
          <a href={wa} target="_blank" rel="noreferrer" className="cta buy pfx-ask">{p.price ? t('Out of stock — notify me on WhatsApp', 'স্টকে নেই — WhatsApp-এ জানাতে বলুন') : t('Call for price — ask on WhatsApp', 'দামের জন্য কল করুন — WhatsApp-এ জিজ্ঞেস করুন')}</a>
          {quoteButton}
        </>
      )}
      <div className="contacts2">
        <PhoneTile label={t('Hotline', 'হটলাইন')} icon={<PhoneIcon />} nums={hotline} />
        <PhoneTile label={t('Landline (TNT)', 'ল্যান্ডলাইন (TNT)')} icon={<LandIcon />} nums={landline} />
        <a className="wa2" href={wa} target="_blank" rel="noreferrer"><i><Icon><path d="M4 20l1.2-4.1A8 8 0 1 1 8.2 19z"/><path d="M9.2 8.8c.3 2.4 2.6 4.7 5 5l1.1-1.2-1.9-1-.8.7a3.6 3.6 0 0 1-1.6-1.6l.7-.8-1-1.9z"/></Icon></i><span><small>WhatsApp</small>{t('Order now →', 'এখনই অর্ডার করুন →')}</span></a>
      </div>
      {quoteOpen && <QuoteRequest product={p.name} part={part} qty={buyable ? qty : 1} onClose={closeQuote} />}
    </div>
  );
});

export default BuyBox;
