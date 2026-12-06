import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { productPath } from '../../slug.js';
import { fmt } from '../../api.js';
import { Stars } from '../../components/Reviews.jsx';
import { useLang } from '../../storeLang.jsx';
import { useStore } from '../../store.jsx';
import { genuineClaim, overviewRows, partNumber, specLabel, stockText } from './productHelpers.js';
import './product-extra.css';
import './product-info.css';

/** "Part no. CF280A" with a small Copy button; says "Copied" for 1.5 s. */
function PartNo({ value }) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(value).then(() => {
      setDone(true); clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1500);
    }, () => {});
  };
  return (
    <span className="pd-part">
      <span className="pd-part-k">{t('Part no.', 'পার্ট নং')}</span> <b className="pd-part-v">{value}</b>
      <button type="button" className="pd-copy" onClick={copy} aria-label={t('Copy part number ', 'পার্ট নম্বর কপি করুন ') + value}>{t('Copy', 'কপি')}</button>
      <span className="pd-copied" aria-live="polite">{done ? t('Copied', 'কপি হয়েছে') : ''}</span>
    </span>
  );
}

/** Name, rating, part number, special and regular price, stock and a short "Quick overview" of the main specifications.
 *  The page also passes `full` (the detail record, may be null); not needed here because `rows` already holds its specs. */
export default function ProductSummary({ p, cat, prev, next, rv, off, stock, rows, dlv, warranty }) {
  const { lang, t } = useLang();
  const { site } = useStore();
  const custom = String(site?.[lang === 'bn' ? 'pdNoteBn' : 'pdNoteEn'] ?? '').trim() || String(site?.pdNoteEn ?? '').trim(); // set in Settings → Product page note
  const claim = genuineClaim(p.name) ? [t('Genuine product', 'আসল পণ্য'), warranty && t('official warranty', 'অফিসিয়াল ওয়ারেন্টি')].filter(Boolean).join(', ') : warranty ? t('Warranty available', 'ওয়ারেন্টি আছে') : '';
  const overview = overviewRows(p, rows);
  const part = partNumber(p, rows);
  const vat = p.price ? t('Prices include VAT', 'দাম ভ্যাটসহ') : t('Price depends on quantity and model — ask us and we reply quickly', 'দাম পরিমাণ ও মডেলের উপর নির্ভর করে — জিজ্ঞেস করুন, দ্রুত উত্তর দেব');
  return (
    <>
      <div className="pd-top">
        <h1 className="pn pd-name">{p.name}</h1>
        <div className="pd-nav"><Link to={productPath(prev)} title={t('Previous product', 'আগের পণ্য')} aria-label={t('Previous product', 'আগের পণ্য')}>‹</Link><Link to={productPath(next)} title={t('Next product', 'পরের পণ্য')} aria-label={t('Next product', 'পরের পণ্য')}>›</Link></div>
      </div>
      <div className="pd-meta">
        <a href="#reviews" className="rate-link"><Stars value={rv ? rv.avg : 0} size={14} /><span>{rv && rv.count ? `${rv.avg.toFixed(1)} (${rv.count} ${t(rv.count > 1 ? 'reviews' : 'review', 'রিভিউ')})` : t('No reviews yet', 'এখনও কোনো রিভিউ নেই')}</span></a>
        {part && <PartNo value={part} />}
        {cat && <span>{t('Category', 'ক্যাটাগরি')}: <Link to={'/shop/' + cat.id}>{cat.t}</Link></span>}
      </div>

      <div className="pd-prices">
        <div className="pd-pr special"><small>{off > 0 ? t('Special price', 'বিশেষ দাম') : t('Price', 'দাম')}</small><b>{p.price ? fmt(p.price) : t('On request', 'জিজ্ঞেস করুন')}</b></div>
        {off > 0 && <div className="pd-pr regular"><small>{t('Regular price', 'নিয়মিত দাম')}</small><s>{fmt(p.old)}</s></div>}
        {off > 0 && <span className="pd-save">{t('You save', 'সাশ্রয়')} {fmt(p.old - p.price)} ({off}%)</span>}
      </div>
      <p className="pd-pnote">{custom && p.price ? custom : <>{vat} · {t(`Free delivery within ${dlv.freeKm} km of our Santinagar office`, `শান্তিনগর অফিস থেকে ${dlv.freeKm} কিমির মধ্যে ফ্রি ডেলিভারি`)}{claim ? ' · ' + claim : ''}</>}</p>
      <p className="pd-stock" style={{ color: stock.tone }}>● {stockText(p, stock, lang)}</p>

      {overview.length > 0 && (
        <div className="pd-overview">
          <h2>{t('Quick overview', 'এক নজরে')}</h2>
          <ul>{overview.map(([k, v, more]) => <li key={k}><span>{specLabel(k, lang)}:</span> {v}{more > 0 && <> <a className="pd-more" href="#details">+{more} {t('more', 'আরও')}</a></>}</li>)}</ul>
        </div>
      )}
    </>
  );
}
