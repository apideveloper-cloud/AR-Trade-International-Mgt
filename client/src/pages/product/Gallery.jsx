import { useState } from 'react';
import { useLang } from '../../storeLang.jsx';
import { specLabel } from './productHelpers.js';

/** Main stage + thumbnail row under it (CSS background image with hover zoom) + prev/next/expand buttons.
 *  Stock and saving are shown once, in the price block, so the picture carries no brand chip, stock pill or discount badge. */
export default function Gallery({ p, views, view, setView, onExpand }) {
  const { lang, t } = useLang();
  const [zoom, setZoom] = useState(null); // { x, y } while hovering the image
  const cur = views[Math.min(view, views.length - 1)];
  const curImg = cur.img || p.img;
  const step = d => setView(v => (v + d + views.length) % views.length);
  const onMove = e => {
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };
  const stop = fn => e => { e.stopPropagation(); fn(); };

  return (
    <div className="gal-row">
      {p.img && (
        <div className="thumbs">
          {views.map((v, i) => (
            <button key={v.k} type="button" className={i === view ? 'on' : ''} onClick={() => setView(i)} title={specLabel(v.k, lang)}>
              <span style={{ backgroundImage: `url('${v.img || p.img}')`, backgroundSize: v.img ? 'contain' : `${v.s * 100}%`, backgroundPosition: v.img ? 'center' : v.o }} /><em>{specLabel(v.k, lang)}</em>
            </button>
          ))}
        </div>
      )}
      <div className={'stage' + (zoom ? ' zoom' : '')} onMouseMove={onMove} onMouseLeave={() => setZoom(null)} onClick={() => p.img && onExpand()}>
        {p.img ? <div className="img" role="img" aria-label={p.name} style={{ backgroundImage: `url('${curImg}')`, transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : cur.o, ...(view || zoom ? { transform: `scale(${zoom ? cur.s * 1.7 : cur.s})` } : null) }} /> : <div className="ph">{p.brand}</div>}
        {p.isNew && <div className="tl"><span className="newb">{t('NEW', 'নতুন')}</span></div>}
        <span className="hint">⌕ {t('Hover to zoom · click to expand', 'জুম করতে মাউস রাখুন · বড় করতে ক্লিক করুন')}</span>
        {p.img && <>
          <button type="button" className="sbtn exp" title={t('Full-screen view', 'পূর্ণ পর্দায় দেখুন')} aria-label={t('Full-screen view', 'পূর্ণ পর্দায় দেখুন')} onClick={stop(onExpand)}>⤢</button>
          <button type="button" className="sbtn pv" title={t('Previous view', 'আগের ছবি')} aria-label={t('Previous view', 'আগের ছবি')} onClick={stop(() => step(-1))}>‹</button>
          <button type="button" className="sbtn nx" title={t('Next view', 'পরের ছবি')} aria-label={t('Next view', 'পরের ছবি')} onClick={stop(() => step(1))}>›</button>
          <span className="count">{view + 1} / {views.length}</span>
        </>}
      </div>
    </div>
  );
}

/** The image currently shown (used by the full-screen view). */
export const currentImage = (p, views, view) => views[Math.min(view, views.length - 1)].img || p.img;
