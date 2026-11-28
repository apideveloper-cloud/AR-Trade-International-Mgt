import { useEffect, useRef } from 'react';
import { useEscape } from '../../useEscape.js';

/**
 * Dimmed full-screen backdrop that closes on outside click or Esc; clicks inside the panel do not bubble.
 * With `sheet` (phones) there is no backdrop: a small non-modal panel sits at the bottom and the page behind it
 * stays scrollable and clickable (a full-screen popup on a phone counts as an intrusive interstitial in search).
 */
export default function PopupShell({ onClose, bgClass = '', panelClass, sheet = false, label, children }) {
  const ref = useRef(null);
  useEscape(!sheet, () => onClose?.());
  // the chat button moves up by the sheet's height (see overlays.css)
  useEffect(() => {
    const el = ref.current;
    if (!sheet || !el) return undefined;
    const root = document.documentElement.style;
    const measure = () => root.setProperty('--pxpop-h', el.offsetHeight + 'px');
    measure();
    const ro = window.ResizeObserver ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => { ro?.disconnect(); root.removeProperty('--pxpop-h'); };
  }, [sheet]);
  if (sheet) return <div ref={ref} className={'pxpop-sheet ' + panelClass} role="dialog" aria-modal="false" aria-label={label}>{children}</div>;
  return (
    <div className={('pop-bg ' + bgClass).trim()} onClick={onClose}>
      <div className={panelClass} onClick={e => e.stopPropagation()}>{children}</div>
    </div>
  );
}
