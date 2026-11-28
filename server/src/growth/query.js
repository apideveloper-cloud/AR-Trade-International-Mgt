// The database as the growth checks take it: injectable in tests, the shared pool otherwise.
import { pool } from '../db.js';

/** mysql2's own answer: [rows or result, fields]. */
export const poolQuery = (sql, params) => pool.query(sql, params);
/** Only the rows (or the result object of a write). */
export const poolRows = async (sql, params) => (await pool.query(sql, params))[0];
