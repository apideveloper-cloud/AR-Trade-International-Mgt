import { useState } from 'react';
import { useT } from '../../../i18n/lang.jsx';
import '../../../i18n/dict/system.js';
import { NL_DEFAULTS, NL_KEYS, nlContent } from '../../../../nlContent.js';
import { F } from './parts.jsx';
import '../../../styles/admin-nl-popup.css';

const KEY = k => 'nl' + k[0].toUpperCase() + k.slice(1);
const LIMITS = { kicker: 40, big: 12, bigSmall: 12, sub: 90, note: 90, titleExit: 60, titleTimed: 60, text: 220, button: 40, later: 60, phoneTitle: 60 };

/** Settings → Popups → Newsletter popup: the wording on the left, a live likeness of the storefront popup on the right. */
export function NewsletterPopup({ s, setS }) {
  const tr = useT();
  const [view, setView] = useState('exit'); // which version the preview shows: exit | timed | phone
  const c = nlContent(s);
  const label = {
    kicker: tr('Small line above the big number'), big: tr('Big offer text'), bigSmall: tr('Small word after it'), sub: tr('Line under the offer'), note: tr('Note at the bottom of the blue side'),
    titleExit: tr('Title when the visitor is about to leave'), titleTimed: tr('Title when it opens after a delay'), text: tr('Text under the title'), button: tr('Button text'), later: tr('"No thanks" link text'), phoneTitle: tr('Phone title (small sheet at the bottom)')
  };
  const reset = () => setS(x => ({ ...x, ...Object.fromEntries(NL_KEYS.map(k => [k, ''])) }));
  const title = view === 'exit' ? c.titleExit : c.titleTimed;
  return (
    <section className="obj npop">
      <div className="obj-hd">
        <b>{tr('Newsletter popup')}</b>
        <span className="sp" />
        <button type="button" className="a-btn ghost sm" onClick={reset}>{tr('Use the built-in wording')}</button>
      </div>
      <div className="npop-grid">
        <div className="npop-form">
          <div className="a-fields">
            {Object.keys(NL_DEFAULTS).map(k => (
              <F key={k} k={KEY(k)} label={label[k]} placeholder={NL_DEFAULTS[k]} maxLength={LIMITS[k]} />
            ))}
          </div>
          <span className="npop-hint">{tr('Empty boxes use the wording shown in grey. The code the visitor receives after confirming the email is WELCOME10 and it gives 10% off, so keep the offer text in line with that.')}</span>
        </div>
        <div className="npop-side">
          <div className="npop-tabs" role="tablist" aria-label={tr('Preview')}>
            {[['exit', tr('About to leave')], ['timed', tr('After a delay')], ['phone', tr('Phone')]].map(([v, l]) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{l}</button>
            ))}
          </div>
          {view === 'phone' ? (
            <div className="npop-phone" aria-label={tr('Preview')}>
              <b>{c.phoneTitle}</b>
              <div className="npop-phone-row"><span>{tr('Your email')}</span><i>{tr('Send code')}</i></div>
              <small>{tr('I agree to receive marketing emails and can unsubscribe anytime.')}</small>
            </div>
          ) : (
            <div className="npop-pv" aria-label={tr('Preview')}>
              <div className="npop-l">
                <span className="npop-logo">AR</span>
                <div className="npop-offer">
                  <em>{c.kicker}</em>
                  <b className="npop-big">{c.big}{c.bigSmall && <small> {c.bigSmall}</small>}</b>
                  <span>{c.sub}</span>
                </div>
                <small>{c.note}</small>
              </div>
              <div className="npop-r">
                <h4>{title}</h4>
                <p>{c.text}</p>
                <span className="npop-in">you@company.com</span>
                <span className="npop-agree"><i />{tr('I agree to receive marketing emails…')}</span>
                <span className="npop-btn">{c.button}</span>
                <u>{c.later}</u>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
