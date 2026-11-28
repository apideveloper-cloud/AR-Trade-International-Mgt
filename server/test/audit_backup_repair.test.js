import test from 'node:test';
import assert from 'node:assert/strict';
import { ungarble } from '../scripts/repair-backup-json.js';

const garbled = s => Buffer.from(s, 'utf8').toString('latin1'); // what an old backup saved

test('text garbled by an old backup comes back exactly', () => {
  for (const s of ['{"ticker":"ধামাকা অফার! ৳ 150"}', '["3–5%","“quoted”"]', '{"name":"café"}']) assert.equal(ungarble(garbled(s)), s, s);
});

test('healthy text is left alone, so the repair is safe to run twice', () => {
  for (const s of ['{"a":"plain English"}', '{"t":"ধামাকা ৳"}', '["3–5%"]', '{"name":"café"}', '{"x":"Ünal"}']) assert.equal(ungarble(s), null, s);
});
