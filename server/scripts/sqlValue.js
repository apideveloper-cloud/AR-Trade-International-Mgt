// A value read through the pool, written back as an SQL literal (db:export and db:patch).
const pad = n => String(n).padStart(2, '0');
// mysql2 returns a DATE / DATETIME / TIMESTAMP as a local-time Date: the local parts are the stored text. toISOString() would move
// every value by the time zone (in Dhaka a DATE would become the day before).
const dateTime = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

export function sqlValue(v) {
  if (v === null || v === undefined) return 'NULL';
  if (v instanceof Date) return `'${dateTime(v)}'`;
  if (Buffer.isBuffer(v)) return `X'${v.toString('hex')}'`;
  if (typeof v === 'number' || typeof v === 'bigint') return String(v);
  if (typeof v === 'object') v = JSON.stringify(v);
  return "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\0/g, '') + "'";
}
