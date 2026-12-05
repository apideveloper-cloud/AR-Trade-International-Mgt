import { forwardRef } from 'react';
import { cleanHtml } from '../../sanitize.js';
import { specGroups } from './productHelpers.js';
import DeliveryWarranty from './DeliveryWarranty.jsx';

/** Specification / Description / Delivery & warranty tabs. The page owns the open tab, so the links beside the buy box can open "Delivery & warranty". */
const SpecTabs = forwardRef(function SpecTabs({ full, rows, dlv, site, genuine, tab, setTab }, ref) {
  const hasDesc = !!(full && (full.description || full.short));
  const tabs = [['spec', 'Specification'], ...(hasDesc ? [['desc', 'Description']] : []), ['ship', 'Delivery & warranty']];
  const open = tab === 'desc' && !hasDesc ? 'spec' : tab;
  return (
    <div className="ptabs2" ref={ref} id="details">
      <div className="bar2" role="tablist">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={open === k} className={open === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="body" key={open}>
        {open === 'desc' && <div className="bp-body pd-desc" dangerouslySetInnerHTML={{ __html: cleanHtml((full.short && !(full.description || '').includes(full.short.slice(0, 40)) ? full.short : '') + (full.description || '')) }} />}
        {open === 'spec' && (
          <>
            <table className="spec-table">
              <tbody>
                {specGroups(rows).map(([g, list]) => list.map(([k, v], i) => (
                  <tr key={g + k} className={i === 0 ? 'first' : undefined}>
                    {i === 0 && <th scope="rowgroup" rowSpan={list.length}>{g}</th>}
                    <td className="k">{k}</td>
                    <td>{v}</td>
                  </tr>
                )))}
              </tbody>
            </table>
            <div className="spec-note"><i>i</i>Please confirm your existing toner model matches before ordering.</div>
          </>
        )}
        {open === 'ship' && <DeliveryWarranty dlv={dlv} site={site} genuine={genuine} />}
      </div>
    </div>
  );
});

export default SpecTabs;
