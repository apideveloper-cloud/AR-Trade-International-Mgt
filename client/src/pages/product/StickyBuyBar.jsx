import { createPortal } from 'react-dom';
import { fmt } from '../../api.js';
import { useLang } from '../../storeLang.jsx';
import { stockInfo, stockText as stockLine } from './productHelpers.js';

/** Bar pinned to the bottom of the screen once the main buy box has scrolled away.
 *  While hidden it is inert (React 18 has no boolean inert prop, so the empty string is passed) and its button
 *  is out of the tab order, so keyboard users never land on an invisible button. */
export default function StickyBuyBar({ p, on, stockText, qty, onAdd }) {
  const { lang, t } = useLang();
  return createPortal(
    <div className={'sticky-buy' + (on ? ' on' : '')} aria-hidden={!on} inert={on ? undefined : ''}>
      <div className="in">
        <span className="th" style={{ backgroundImage: p.img ? `url('${p.img}')` : 'none' }} />
        <div className="nm"><b>{p.name}</b><span>{stockLine(p, { ...stockInfo(p), text: stockText }, lang)}</span></div>
        <span className="pr">{fmt(p.price)}</span>
        <button type="button" className="cta add" tabIndex={on ? undefined : -1} onClick={() => onAdd(p, qty)}>{t('Add to cart', 'কার্টে যোগ করুন')}</button>
      </div>
    </div>, document.body
  );
}
