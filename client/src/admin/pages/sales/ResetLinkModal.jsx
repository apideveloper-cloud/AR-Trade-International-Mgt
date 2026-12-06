import { useState } from 'react';
import { Modal } from '../../ui.jsx';
import { useT } from '../../i18n/lang.jsx';
import '../../i18n/dict/sales.js';
import { Rich } from '../growth/parts.jsx';
import './salesInline.css';

const mailtoOf = l => 'mailto:' + l.email + '?subject=' + encodeURIComponent('AR Trade International: set a new password')
  + '&body=' + encodeURIComponent('Hello ' + l.name + ',\n\nUse this one-time link to set a new password (valid ' + (l.hours || 24) + ' hours, works once):\n' + l.url + '\n\nAR Trade International');

/** Shows a one-time password reset link with copy and WhatsApp actions. `link` is { name, phone, url, hours }. */
export function ResetLinkModal({ link, onClose }) {
  const tr = useT();
  const [copied, setCopied] = useState(false);
  return (
    <Modal kicker={tr('Password reset')} title={tr('Reset link for {name}', { name: link.name })} onClose={onClose}
      footer={<>
        <button type="button" className="a-btn sm" onClick={async () => { try { await navigator.clipboard.writeText(link.url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard refused: the link is in the box below to copy by hand */ } }}>{copied ? tr('Copied ✓') : tr('Copy link')}</button>
        <a className="a-btn ghost sm" target="_blank" rel="noreferrer" href={`https://wa.me/88${String(link.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(`AR Trade: set a new password here (valid ${link.hours || 24} hours): ` + link.url)}`}>{tr('Send on WhatsApp')}</a>
        {link.email && <a className="a-btn ghost sm" href={mailtoOf(link)} title={tr('Opens your email program with the message ready to send')}>{tr('Send by email')}</a>}
        <button type="button" className="a-btn ghost sm" onClick={onClose}>{tr('Close')}</button>
      </>}>
      <div className="sinl-col">
        <span className="sinl-note"><Rich text={tr('Send this one-time link to <b>{name}</b>{phone}. It stays valid for <b>{hours} hours</b> and works once. The customer opens it and chooses a new password.', { name: link.name, phone: link.phone ? ' (' + link.phone + ')' : '', hours: link.hours })} /></span>
        <input className="a-input sinl-mono" readOnly aria-label={tr('Create reset link')} value={link.url} onFocus={e => e.target.select()} />
      </div>
    </Modal>
  );
}
