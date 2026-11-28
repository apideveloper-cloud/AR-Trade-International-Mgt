import { pressKeys } from './hooks/pressKeys.js';
import { useT } from './i18n/lang.jsx';

/** The console's table on a CSS grid: one header row and the data rows. rows = [{ key, item, cells: [node...], full }]; a row with full: true
 *  spans the whole width (the detail of the row before it). With `onRow`, a row that has an `item` can be opened by click, Enter or Space.
 *  Searching, paging and the "nothing here" notice belong to the caller; `children` go inside the table, after the rows. */
export function GridTable({ cols, head, rows, onRow, style, children }) {
  const tr = useT();
  return (
    <div className="fd-tbl" role="table" style={style}>
      <div className="fd-th" role="row" style={{ gridTemplateColumns: cols }}>{head.map(h => <span key={h}>{typeof h === 'string' ? tr(h) : h}</span>)}</div>
      {rows.map((r, i) => {
        const open = onRow && r.item ? () => onRow(r.item) : undefined;
        return (
          <div key={r.key ?? i} role="row" className={'fd-tr' + (open ? ' click' : '') + (r.full ? ' full' : '')} style={{ gridTemplateColumns: r.full ? '1fr' : cols }}
            onClick={open} tabIndex={open ? 0 : undefined} onKeyDown={open ? pressKeys(open) : undefined}>
            {r.cells.map((c, j) => <span key={j}>{c}</span>)}
          </div>
        );
      })}
      {children}
    </div>
  );
}
