import { useState } from 'react';
import { fldAllTime } from '../../adminApi.js';
import { alertBox } from '../../ui.jsx';
import { GridTable } from '../../GridTable.jsx';
import { downloadCsv, todayBd } from '../../fieldKit.jsx';
import '../../i18n/dict/accounts.js';
import { useT } from '../../i18n/lang.jsx';

// The accountant's side of the console: money owed to us, money collected, expenses, purchase orders and the reports.
// The lists are paged and filtered by the server (useTable); the "all rows" CSV downloads read every page.
export const month0 = () => todayBd().slice(0, 7);

/** Every row of a server-paged list that matches the table's filters (200 per request), for the CSV downloads. */
export async function allRows(path, params) {
  const out = [];
  for (let page = 1; page <= 200; page++) {
    const qs = new URLSearchParams(Object.entries({ ...params, page, size: 200 }).filter(([, v]) => v !== '' && v != null));
    const d = await fldAllTime.get(`${path}?${qs}`);
    out.push(...d.rows);
    if (out.length >= d.total || !d.rows.length) break;
  }
  return out;
}

/** The console's grid table for one page of server rows (dimmed while the next page loads). See GridTable for the rows. */
export const Tbl = ({ t, ...table }) => <GridTable {...table} style={{ opacity: t.loading ? 0.6 : 1 }} />;

/** "Download all matching rows as CSV" button for a useTable list. */
export function CsvButton({ t, path, name, head, line, params }) {
  const tr = useT();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { const rows = await allRows(path, params || t.params); downloadCsv(name, head, rows.flatMap(line)); } catch (e) { alertBox(tr(e.message)); }
    setBusy(false);
  };
  return <button type="button" className="a-mini" style={{ width: 'auto', flex: 'none' }} disabled={busy || !t.data.total} onClick={run}>{busy ? tr('Preparing…') : tr('⤓ CSV')}</button>;
}
