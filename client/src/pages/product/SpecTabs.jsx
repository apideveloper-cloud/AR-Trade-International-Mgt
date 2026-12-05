import { forwardRef } from 'react';
import { cleanHtml } from '../../sanitize.js';
import { waLink } from '../../api.js';
import { specGroups, specLabel, isConsumable } from './productHelpers.js';
import { useLang } from '../../storeLang.jsx';
import DeliveryWarranty from './DeliveryWarranty.jsx';
import './product-info.css';

/** Specification / Description / Delivery & warranty tabs. The page owns the open tab, so the links beside the buy box can open "Delivery & warranty".
 *  `rows.notes` (from specRows) holds the maker's sales sentences; they show in the Description tab, not as specifications. */
const SpecTabs = forwardRef(function SpecTabs({ full, rows, dlv, site, genuine, tab, setTab, warranty = true, cat, name = '', loadError = false, onRetry }, ref) {
  const { lang, t } = useLang();
  const notes = rows.notes || [];
  // the warranty row's value is written by the code (Yes / No), so it follows the language too
  const WARRANTY_BN = { Yes: 'হ্যাঁ', No: 'না', 'Yes — 100% original product': 'হ্যাঁ — ১০০% আসল পণ্য' };
  const val = (k, v) => (lang === 'bn' && k === 'Warranty' && WARRANTY_BN[v] ? WARRANTY_BN[v] : v);
  const html = full ? (full.short && !(full.description || '').includes(full.short.slice(0, 40)) ? full.short : '') + (full.description || '') : '';
  const hasDesc = !!html || notes.length > 0;
  const tabs = [['spec', t('Specification', 'স্পেসিফিকেশন')], ...(hasDesc ? [['desc', t('Description', 'বিবরণ')]] : []), ['ship', t('Delivery & warranty', 'ডেলিভারি ও ওয়ারেন্টি')]];
  const open = tab === 'desc' && !hasDesc ? 'spec' : tab;
  const fits = isConsumable(cat, name);
  const wa = site && site.whatsapp ? waLink(site, `Hi, will this fit my printer? ${name}\nMy printer model: `) : '';
  return (
    <div className="ptabs2" ref={ref} id="details">
      <div className="bar2" role="tablist">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={open === k} className={open === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="body" key={open}>
        {open === 'desc' && (
          <>
            {html && <div className="bp-body pd-desc" dangerouslySetInnerHTML={{ __html: cleanHtml(html) }} />}
            {notes.length > 0 && (
              <section className="pd-notes">
                <h3>{t('Notes from the maker', 'নির্মাতার কথা')}</h3>
                <ul>{notes.map(([k, v]) => <li key={k + v}>{/^(n\.?\s?b\.?|note)$/i.test(k) ? v : <><b>{k}:</b> {v}</>}</li>)}</ul>
              </section>
            )}
          </>
        )}
        {open === 'spec' && (
          <>
            {loadError && (
              <p className="pd-loaderr" role="status">{t("Some details didn't load.", 'কিছু তথ্য লোড হয়নি।')} {onRetry && <button type="button" onClick={onRetry}>{t('Retry', 'আবার চেষ্টা করুন')}</button>}</p>
            )}
            <table className="spec-table">
              <tbody>
                {specGroups(rows).map(([g, list]) => list.map(([k, v], i) => {
                  const same = list.length === 1 && g.toLowerCase().includes(String(k).toLowerCase()); // "Service & warranty | Warranty" would say it twice
                  return (
                    <tr key={g + k} className={i === 0 ? 'first' : undefined}>
                      {i === 0 && <th scope="rowgroup" rowSpan={list.length}>{specLabel(g, lang)}</th>}
                      {same ? <td colSpan={2}>{val(k, v)}</td> : <><td className="k">{specLabel(k, lang)}</td><td>{val(k, v)}</td></>}
                    </tr>
                  );
                }))}
              </tbody>
            </table>
            {fits && (
              <p className="pd-fits">
                {wa ? <a href={wa} target="_blank" rel="noopener noreferrer">{t('Not sure it fits? Send us your printer model', 'চলবে কি না নিশ্চিত নন? আপনার প্রিন্টারের মডেল পাঠান')}</a> : t('Not sure it fits? Send us your printer model.', 'চলবে কি না নিশ্চিত নন? আপনার প্রিন্টারের মডেল পাঠান।')}
              </p>
            )}
          </>
        )}
        {open === 'ship' && <DeliveryWarranty dlv={dlv} site={site} genuine={genuine} warranty={warranty} />}
      </div>
    </div>
  );
});

export default SpecTabs;
