import test from 'node:test';
import assert from 'node:assert/strict';
import { dumpTypeCast } from '../src/backup/dump.js';

// a column as mysql2 hands it to typeCast: string() without an encoding reads the bytes as BINARY (one character per byte)
const column = (type, text) => ({ type, string: encoding => Buffer.from(text, 'utf8').toString(encoding === 'utf8' ? 'utf8' : 'latin1') });

test('a JSON column keeps Bangla, taka signs and dashes in a database backup', () => {
  const stored = '{"ticker":"ধামাকা অফার!","fee":"৳ 150","range":"3–5%"}';
  assert.equal(dumpTypeCast(column('JSON', stored), () => 'not used'), stored);
});

test('every other column is read the normal way', () => {
  for (const type of ['VAR_STRING', 'BLOB', 'DATETIME', 'NEWDECIMAL', 'LONG']) assert.equal(dumpTypeCast(column(type, 'x'), () => 'normal'), 'normal', type);
});
