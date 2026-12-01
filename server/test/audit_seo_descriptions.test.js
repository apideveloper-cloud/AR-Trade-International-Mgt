import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endStop, sentenceClip } from '../src/seoHelpers.js';
import { DEFAULT_TEMPLATES, currentTemplate, renderTemplate, varsFor } from '../src/seoTemplate.js';
import { STATIC } from '../src/seo/constants.js';

test('a description never stops in the middle of a sentence or word', () => {
  // a saved excerpt is the first 190 characters of the article, cut wherever that falls
  const cut = 'Introduction to cheap toner. Looking for a good toner shop in Dhaka can feel like a long search, because every office needs its own cartridge. One of the things to chec';
  assert.equal(sentenceClip(cut), 'Introduction to cheap toner. Looking for a good toner shop in Dhaka can feel like a long search, because every office needs its own cartridge.');
  const noStops = 'word '.repeat(60).trim();
  const out = sentenceClip(noStops);
  assert.ok(out.length <= 155 && out.endsWith('word…'));
  assert.equal(sentenceClip('A short guide to picking a printer'), 'A short guide to picking a printer');
  assert.equal(sentenceClip('প্রিন্টার কেনার আগে কী দেখবেন।'), 'প্রিন্টার কেনার আগে কী দেখবেন।');
  assert.ok(!sentenceClip('Version 2.5 of the guide, with ' + 'more detail '.repeat(20)).endsWith('Version 2.'));
});

test('the category text gets a full stop before the next sentence', () => {
  assert.equal(endStop('Original laser toner'), 'Original laser toner.');
  assert.equal(endStop('Original toner.'), 'Original toner.');
  assert.equal(endStop(''), '');
  const vars = varsFor('category', { title: 'Toner', description: 'Original laser toner' }, {});
  assert.match(renderTemplate(DEFAULT_TEMPLATES.category.description, vars, { max: 155 }), /Original laser toner\. Best prices/);
});

test('a default saved with the SEO settings follows the new default, an owner text is kept', () => {
  for (const kind of ['brand', 'home']) {
    const old = kind === 'brand' ? 'Buy {brand} printers, toner and accessories in Bangladesh from {site_name_full}, Dhaka.'
      : 'Buy printer toner, ink, copiers, printers and computer accessories online in Bangladesh. Printer servicing and fast delivery in Dhaka.';
    assert.equal(currentTemplate(kind, 'description', old), DEFAULT_TEMPLATES[kind].description);
    assert.equal(currentTemplate(kind, 'description', 'My own words'), 'My own words');
  }
});

test('brand and fixed-page descriptions fit a search result', () => {
  for (const name of ['HP', 'Canon', 'Toshiba', 'ViewSonic']) {
    const text = renderTemplate(DEFAULT_TEMPLATES.brand.description, varsFor('brand', { name }, {}), { max: 155 });
    assert.ok(text.length >= 120 && text.length <= 155 && text.endsWith('.'), `${name}: ${text.length} ${text}`);
  }
  for (const [path, [, desc]] of Object.entries(STATIC)) assert.ok(desc.length >= 140 && desc.length <= 160, `${path}: ${desc.length}`);
});
