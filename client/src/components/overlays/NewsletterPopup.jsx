import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { popupAllowed, popupOpen } from '../../popupBus.js';
import { useStore } from '../../store.jsx';
import PopupShell from './PopupShell.jsx';
import usePopupSlot from './usePopupSlot.js';
import usePhone, { isPhone } from './usePhone.js';
import { nlContent } from '../../nlContent.js';
import './overlays.css';

/** Newsletter popup: after a delay and on exit intent (once per session), then the double opt-in demo mail. */
export default function NewsletterPopup() {
  const { content, optIn, subscribed, optMail, say, site } = useStore();
  const [mode, setMode] = useState(null);
  const [err, setErr] = useState('');
  const phone = usePhone();
  const c = nlContent(site);
  const pp = content.popup || { on: true, delay: 30, exit: true };
  const pmode = site.popupMode || 'one';
  const delay = Number(site.nlDelay ?? pp.delay ?? 30);
  const exitOn = site.nlExit ?? pp.exit;

  useEffect(() => {
    if (!pp.on || pmode === 'off') return undefined;
    let done = false;
    const show = m => {
      if (done) return;
      try { if (sessionStorage.getItem('ar_nl_seen')) { done = true; return; } } catch { /* storage unavailable */ }
      if (subscribed || optMail) return;
      if (!popupAllowed('newsletter', pmode)) return; // another popup is open (or this visit already had one): never stack
      try { sessionStorage.setItem('ar_nl_seen', '1'); } catch { /* storage unavailable */ }
      done = true; popupOpen('newsletter'); setMode(m);
    };
    // the timed popup waits politely until nothing else is open
    let t = setTimeout(function tick() { show('timed'); if (!done) t = setTimeout(tick, 4000); }, Math.max(1, delay) * 1000);
    const out = e => { if (exitOn && !isPhone() && !e.relatedTarget && e.clientY <= 0) show('exit'); }; // no exit intent on phones
    document.addEventListener('mouseout', out);
    return () => { done = true; clearTimeout(t); document.removeEventListener('mouseout', out); };
  }, [pp.on, pmode, delay, exitOn, subscribed, optMail]);
  usePopupSlot('newsletter', !!mode);

  if (!mode) return null;
  const close = () => setMode(null);
  const submit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const email = String(fd.get('email') || '').trim();
    const bad = m => { setErr(m); say(m); }; // red message in the form and a toast
    if (!email) return bad('Please enter your email address.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return bad('That email does not look right. Try name@company.com');
    if (!fd.get('agree')) return bad('Please tick the box to agree to receive emails.');
    setErr('');
    try { await optIn(email, mode === 'exit' ? 'Exit-intent popup' : 'Newsletter popup'); close(); } catch (er) { bad(er.message); }
  };
  if (phone) {
    return (
      <PopupShell sheet panelClass="pxpop-nl" label="Newsletter sign-up">
        <button type="button" className="pxpop-x" onClick={close} title="Close" aria-label="Close sign-up">×</button>
        <b className="pxpop-title">{c.phoneTitle}</b>
        <form onSubmit={submit} noValidate className="pxpop-form">
          <div className="pxpop-row">
            <input name="email" type="email" autoComplete="email" placeholder="Your email" aria-label="Email address" onChange={() => setErr('')} className={'pxpop-input' + (err ? ' is-err' : '')} />
            <button className="pxpop-send">Send code</button>
          </div>
          <label className="pxpop-agree">
            <input type="checkbox" name="agree" onChange={() => setErr('')} />
            <span>I agree to receive marketing emails and can unsubscribe anytime. <Link to="/policy/privacy" onClick={close}>Privacy policy</Link></span>
          </label>
          {err && <div className="pxpop-err" role="alert">⚠ {err}</div>}
        </form>
      </PopupShell>
    );
  }
  return (
    <PopupShell onClose={close} bgClass="ov-nl-bg" panelClass="nl">
      <button className="x" onClick={close} title="Close" aria-label="Close">×</button>
      <div className="l">
        <img className="ov-nl-logo" src="/ar-icon-round.png" alt="AR Trade" />
        <div className="ov-nl-offer">
          <span className="ov-nl-kicker">{c.kicker}</span>
          <span className="ov-nl-big">{c.big}{c.bigSmall && <span className="ov-nl-big-off"> {c.bigSmall}</span>}</span>
          <span className="ov-nl-sub">{c.sub}</span>
        </div>
        <span className="ov-nl-note">{c.note}</span>
      </div>
      <form className="r" onSubmit={submit} noValidate>
        <h3>{mode === 'exit' ? c.titleExit : c.titleTimed}</h3>
        <span className="ov-nl-text">{c.text}</span>
        <input name="email" type="email" placeholder="you@company.com" aria-label="Email address" onChange={() => setErr('')} className={'ov-nl-input' + (err ? ' is-err' : '')} />
        <label className="ov-nl-agree">
          <input type="checkbox" name="agree" onChange={() => setErr('')} className="ov-nl-check" />
          <span>I agree to receive marketing emails from AR Trade International. I can unsubscribe anytime. See our <Link to="/policy/privacy" onClick={close} className="ov-nl-policy">privacy policy</Link>.</span>
        </label>
        {err && <div className="form-err ov-nl-err" role="alert">⚠ {err}</div>}
        <button className="btn btn-grad btn-pill ov-nl-send">{c.button}</button>
        <button type="button" onClick={close} className="ov-nl-later">{c.later}</button>
      </form>
    </PopupShell>
  );
}
