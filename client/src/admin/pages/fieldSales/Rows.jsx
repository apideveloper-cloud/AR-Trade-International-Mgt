import { GridTable } from '../../GridTable.jsx';
import '../../i18n/dict/field.js';
import './fieldSales.css';

/** The console's grid table for one server page (the paging, search and "no rows" notice live outside, in Toolbar / ListFilter / Pager / Empty). */
export function Rows({ t, rows, ...table }) {
  return rows.length ? <GridTable {...table} rows={rows} style={{ opacity: t.loading ? 0.6 : 1 }} /> : null;
}
