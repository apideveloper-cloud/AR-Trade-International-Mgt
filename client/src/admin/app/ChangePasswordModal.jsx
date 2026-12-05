import { useState } from 'react';
import { adm, getAdminToken, setAdminToken } from '../adminApi.js';
import { Modal } from '../ui.jsx';
import { useT } from '../i18n/lang.jsx';
import '../i18n/dict/system.js';
import '../i18n/dict/sales.js'; // the password rule labels

/** "Change password" from the account menu: the signed-in person sets a new password. This browser stays signed in; other devices are signed out. */
export function ChangePasswordModal({ onClose }) {
  const tr = useT();
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const set = k => e => { setF(x => ({ ...x, [k]: e.target.value })); setErr(''); };
  const rules = [[tr('8+ characters'), f.next.length >= 8], [tr('A letter'), /[A-Za-z]/.test(f.next)], [tr('A number'), /\d/.test(f.next)]];
  const valid = f.current && rules.every(r => r[1]) && f.next === f.again;
  const submit = async e => {
    e.preventDefault();
    if (f.next !== f.again) { setErr(tr('The two new passwords are not the same')); return; }
    if (!valid) return;
    setBusy(true); setErr('');
    let remember = false;
    try { remember = !!localStorage.getItem('ar_admin_token'); } catch { /* storage unavailable */ }
    try {
      const r = await adm.put('/me/password', { current: f.current, next: f.next, remember });
      if (r.token && getAdminToken()) setAdminToken(r.token, remember);
      setDone(true);
    } catch (er) { setErr(tr(er.message)); }
    setBusy(false);
  };
  const type = show ? 'text' : 'password';
  return (
    <Modal narrow kicker={tr('Your account')} title={done ? tr('Password changed') : tr('Change password')} onClose={onClose} onSubmit={submit}
      footer={done
        ? <button type="button" className="a-btn grad" onClick={onClose}>{tr('Done')}</button>
        : <><button type="button" className="a-btn ghost" onClick={onClose}>{tr('Cancel')}</button><button className="a-btn grad" disabled={!valid || busy}>{busy ? tr('Saving…') : tr('Change password')}</button></>}>
      {done ? (
        <div className="a-msg ok" role="status">{tr('Your password is changed. Use it the next time you sign in, here and in the field app. Other devices were signed out.')}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="a-lbl">{tr('Current password')}<input className="a-input" type={type} value={f.current} onChange={set('current')} autoComplete="current-password" autoFocus required /></label>
          <label className="a-lbl">{tr('New password')}<input className="a-input" type={type} value={f.next} onChange={set('next')} autoComplete="new-password" required /></label>
          <label className="a-lbl">{tr('New password again')}<input className="a-input" type={type} value={f.again} onChange={set('again')} autoComplete="new-password" required /></label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', fontSize: 12.5 }}>
            {rules.map(([t, ok]) => <span key={t} style={{ color: ok ? 'oklch(0.45 0.13 150)' : '#6b7080', fontWeight: 700 }}>{ok ? '✓' : '○'} {t}</span>)}
            {f.again && <span style={{ color: f.next === f.again ? 'oklch(0.45 0.13 150)' : 'oklch(0.5 0.17 25)', fontWeight: 700 }}>{f.next === f.again ? '✓' : '✕'} {tr('Both new passwords match')}</span>}
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> {tr('Show the passwords')}</label>
          {err && <div className="a-msg err" role="alert">{err}</div>}
        </div>
      )}
    </Modal>
  );
}
