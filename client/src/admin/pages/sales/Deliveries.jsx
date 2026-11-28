import { useState } from 'react';
import { pressKeys } from '../../hooks/pressKeys.js';
import { can, fmtMoney, useTable } from '../../adminApi.js';
import { useStaff } from './staffContext.js';
import { Pager, Pill, Summary, Toolbar } from '../../ui.jsx';
import { AREA } from './constants.js';
import { OrderDrawer } from './OrderDrawer.jsx';
import { StatusDialog } from './StatusDialog.jsx';
import { DeliverySearch } from './DeliverySearch.jsx';
import { Avatar } from './Avatar.jsx';
import { useT } from '../../i18n/lang.jsx';
import '../../i18n/dict/sales.js';
import './salesInline.css';

/** Deliveries page: the packed/shipped queue with call, pick-up and delivered actions. */
export function Deliveries() {
  const tr = useT();
  const staff = useStaff();
  const rider = staff?.role === 'Delivery rider';
  const mayMove = can(staff, 'orders.status'); // the server also lets a rider only start a trip: closing it happens in the Delivery Hub
  const t = useTable('/orders', { status: 'Packed,Shipped', queue: 1, q: '', product: '', area: '', pay: '', from: '', to: '', min: '', max: '', size: 25 });
  const [move, setMove] = useState(null); // { order, to }: the remarks dialog
  const [open, setOpen] = useState(null);
  const rows = t.data.rows;
  const counts = t.data.counts || {}, queue = t.data.queue || {};
  const reload = t.reload;
  const loading = t.loading && !rows.length;
  const filtered = ['q', 'product', 'area', 'pay', 'from', 'to', 'min', 'max'].some(k => t.params[k]);
  return (
    <>
      <Summary items={[
        [tr('Waiting for pickup'), counts.Packed ?? 0, tr('packed, ready to go'), 'amber', 'box'],
        [tr('Out for delivery'), counts.Shipped ?? 0, tr('with a rider or courier'), 'blue', 'truck'],
        [tr('COD to collect'), fmtMoney(queue.cod), queue.codCount === 1 ? tr('{n} unpaid order', { n: 1 }) : tr('{n} unpaid orders', { n: queue.codCount ?? 0 }), 'red', 'money']
      ]} />
      <DeliverySearch lists={[t]} />
      <Toolbar t={t} search={false} />
      {t.error && <div className="a-msg err">{tr(t.error)}</div>}
      <section className="a-card dq">
        <div className="dq-hd">
          <div><b>{tr('Delivery queue')}</b><small>{tr('Pick up packed orders, then mark them delivered')}</small></div>
          <div className="a-chips">
            {[['Packed,Shipped', 'All', (counts.Packed ?? 0) + (counts.Shipped ?? 0)], ['Packed', 'Waiting for pickup', counts.Packed ?? 0], ['Shipped', 'Out for delivery', counts.Shipped ?? 0]].map(([k, l, n]) => <button key={k} type="button" className={'a-chip' + (t.params.status === k ? ' on' : '')} onClick={() => t.set({ status: k })}>{tr(l)} · {n}</button>)}
          </div>
        </div>
        {loading ? <span className="spin sinl-spin" /> : !rows.length ? (
          <div className="dq-empty"><span><svg viewBox="0 0 24 24"><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7" /><circle cx="7.5" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></svg></span><b>{filtered ? tr('No delivery matches your search') : tr('Nothing to deliver right now')}</b><small>{filtered ? tr('Change or reset the filters above to see more.') : tr('Orders appear here once they are packed. Set an order to Packed from the Orders page.')}</small></div>
        ) : rows.map(o => (
          <div key={o.id} className="dq-row" role="group" aria-label={o.id} tabIndex={0} title={tr('Click to view the details')} onClick={() => setOpen(o.id)} onKeyDown={pressKeys(() => setOpen(o.id))}>
            <Avatar name={o.customer.name} cls="dq-av" />
            <div className="dq-who"><b>{o.customer.name} <em className="mono">{o.id}</em></b><span>{o.address} · {tr(AREA[o.area])}</span><small>{tr('{n} item(s)', { n: o.items.reduce((a, i) => a + i.qty, 0) })}{o.slot ? ' · ' + o.slot : ''}</small></div>
            <div className="dq-amt"><b>{fmtMoney(o.total)}</b><small className={o.payStatus === 'Paid' ? 'ok' : 'due'}>{tr(o.payment)} · {o.payStatus === 'Paid' ? tr('Paid') : tr('collect')}</small></div>
            <Pill s={o.status} />
            <div className="dq-act" onClick={e => e.stopPropagation()}>
              <a href={'tel:' + o.customer.phone} className="a-mini" title={o.customer.phone}>☎ {tr('Call')}</a>
              {mayMove && o.status === 'Packed' && <button type="button" className="a-mini on" onClick={() => setMove({ order: o, to: 'Shipped' })}>{tr('Picked up')}</button>}
              {mayMove && !rider && o.status === 'Shipped' && <button type="button" className="a-mini ok" onClick={() => setMove({ order: o, to: 'Delivered' })}>{tr('Mark delivered')}</button>}
            </div>
          </div>
        ))}
      </section>
      <Pager t={t} />
      {move && <StatusDialog id={move.order.id} from={move.order.status} to={move.to} onClose={() => setMove(null)} onSaved={() => { setMove(null); reload(); }} />}
      {open && <OrderDrawer id={open} riderOnly={rider} canDelete={false} onClose={() => setOpen(null)} onChanged={reload} />}
    </>
  );
}
