import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promoPopupFields } from '../src/promoPopup.js';
import { PROMO_DEFAULTS, localDay, promoContent, promoState } from '../../client/src/promoContent.js';

test('settings save: texts are trimmed and cut, unsent fields keep their saved values', () => {
  const cur = { promoTitle: 'Old title', promoIds: [5], promoFrom: '2026-12-01' };
  const out = promoPopupFields({ promoKicker: '  Big   sale  ', promoBadge: 'x'.repeat(50) }, cur);
  assert.equal(out.promoKicker, 'Big sale');
  assert.equal(out.promoBadge.length, 30);
  assert.equal(out.promoTitle, 'Old title');
  assert.deepEqual(out.promoIds, [5]);
  assert.equal(out.promoFrom, '2026-12-01');
});

test('settings save: products are up to 3 different numbers in order', () => {
  assert.deepEqual(promoPopupFields({ promoIds: [7, '7', 3, 'x', -1, 9, 11] }, {}).promoIds, [7, 3, 9]);
  assert.deepEqual(promoPopupFields({ promoIds: 'nope' }, {}).promoIds, []);
});

test('settings save: button address must be a shop page or https, dates must be real and in order', () => {
  assert.equal(promoPopupFields({ promoLink: '/shop/toner' }, {}).promoLink, '/shop/toner');
  assert.equal(promoPopupFields({ promoLink: 'https://wa.me/8801977554401' }, {}).promoLink, 'https://wa.me/8801977554401');
  assert.equal(promoPopupFields({ promoLink: '' }, {}).promoLink, '');
  for (const bad of ['javascript:alert(1)', '//evil.example', 'http://x.test', 'offers']) assert.throws(() => promoPopupFields({ promoLink: bad }, {}), /must start with/);
  assert.throws(() => promoPopupFields({ promoFrom: '31/12/2026' }, {}), /look like/);
  assert.throws(() => promoPopupFields({ promoFrom: '2026-12-20', promoUntil: '2026-12-10' }, {}), /before its start/);
  assert.equal(promoPopupFields({ promoPct: '' }, {}).promoPct, '');
  assert.equal(promoPopupFields({ promoPct: '150' }, {}).promoPct, 90);
});

test('popup state: switched off, before, during and after its dates', () => {
  assert.equal(promoState({ popupMode: 'off' }, '2026-12-05'), 'off');
  assert.equal(promoState({ popupMode: 'newsletter' }, '2026-12-05'), 'off');
  assert.equal(promoState({}, '2026-12-05'), 'on');
  const s = { promoFrom: '2026-12-10', promoUntil: '2026-12-20' };
  assert.equal(promoState(s, '2026-12-09'), 'before');
  assert.equal(promoState(s, '2026-12-10'), 'on');
  assert.equal(promoState(s, '2026-12-20'), 'on');
  assert.equal(promoState(s, '2026-12-21'), 'after');
  assert.match(localDay(new Date(2026, 0, 5)), /^2026-01-05$/);
});

const P = [
  { id: 1, img: 'a.webp', price: 800, old: 1480 },
  { id: 2, img: 'b.webp', price: 950, old: 1640 },
  { id: 3, img: 'c.webp', price: 900, old: 1000 },
  { id: 4, img: 'd.webp', price: 500, old: 0 },
  { id: 5, img: '', price: 100, old: 900 }
];

test('popup content: built-in wording and the biggest discounts when nothing is set', () => {
  const c = promoContent({}, P);
  assert.equal(c.title, PROMO_DEFAULTS.title);
  assert.equal(c.link, '/offers');
  assert.deepEqual(c.items.map(x => x.p.id), [1, 2, 3]);
  assert.equal(c.pct, 46);
  assert.equal(c.chosen, false);
});

test('popup content: chosen products in the admin order; ones without a picture or price are skipped', () => {
  const c = promoContent({ promoIds: [4, 5, 2], promoTitle: 'Eid sale', promoPct: '' }, P);
  assert.deepEqual(c.items.map(x => x.p.id), [4, 2]);
  assert.equal(c.items[0].off, 0);
  assert.equal(c.pct, 42);
  assert.equal(c.title, 'Eid sale');
  assert.equal(promoContent({ promoIds: [4], promoPct: 30 }, P).pct, 30);
  assert.equal(promoContent({ promoIds: [4] }, P).pct, 0); // no "UP TO" line when nothing is discounted
  assert.deepEqual(promoContent({ promoIds: [99, 5] }, P).items.map(x => x.p.id), [1, 2, 3]); // none usable: back to automatic
});
