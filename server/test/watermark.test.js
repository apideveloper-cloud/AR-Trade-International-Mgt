import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { productFile, cleanImagePath, watermarkOn } from '../src/middleware/watermark.js';

test('productFile stays inside uploads/products and only takes pictures', () => {
  const f = productFile('toner/a.jpg');
  assert.ok(f && f.endsWith(path.join('uploads', 'products', 'toner', 'a.jpg')));
  assert.equal(productFile('../../.env'), null);
  assert.equal(productFile('..%2F..%2Fsrc%2Fdb.js'), null);
  assert.ok(productFile('%2e%2e/%2e%2e/x.jpg').endsWith(path.join('uploads', 'products', 'x.jpg'))); // climbing up is clamped at the folder
  assert.equal(productFile('toner/a.txt'), null);
  assert.equal(productFile('%E0%A4%A'), null); // broken escape
});

test('cleanImagePath points product pictures at the clean copy, nothing else', () => {
  assert.equal(cleanImagePath('https://x.test/api/uploads/products/toner/a.jpg'), 'https://x.test/api/uploads/original/products/toner/a.jpg');
  assert.equal(cleanImagePath('/api/uploads/products/a.jpg'), '/api/uploads/original/products/a.jpg');
  assert.equal(cleanImagePath('https://x.test/api/uploads/site/logo.png'), 'https://x.test/api/uploads/site/logo.png');
  assert.equal(cleanImagePath('https://cdn.test/img/products/a.jpg'), 'https://cdn.test/img/products/a.jpg');
});

test('WATERMARK=0 turns the mark off', () => {
  const old = process.env.WATERMARK;
  process.env.WATERMARK = '0'; assert.equal(watermarkOn(), false);
  delete process.env.WATERMARK; assert.equal(watermarkOn(), true);
  if (old !== undefined) process.env.WATERMARK = old;
});
