// Cleans the clutter the old website's product texts carry ("Quick Overview", "Call For Price", hard-coded phone numbers) at OUTPUT time only:
// the database keeps the text as imported. Pure; works on plain text and on HTML.

// a Bangladesh mobile (01XXXXXXXXX, +880 ..., also the import's one-digit-short typo) and a landline written with the country code
const MOBILE = String.raw`(?:\+\s?)?(?:88[\s-]?)?(?:0[\s-]?)?1[3-9]\d{2}[\s-]?\d{5,6}`;
const LAND = String.raw`\+?\s?880[\s-]?2[\s-]?\d{6,9}`;
const LOCAL = String.raw`(?:0?2[\s-]?)?\d{7,8}`; // "58317706": only believed after a label or after another number
const SUFFIX = String.raw`(?:[-–]\d{1,3}(?![\dA-Za-z]|\.\d))*`; // "-02", "-07"
const NUM = String.raw`(?:${MOBILE}|${LAND}|${LOCAL})(?!\d)${SUFFIX}`;
const WORD = String.raw`(?:call(?:\s+(?:us|now|at))?|whats[\s-]?app(?:\s+number(?:\s+list)?)?|hot[\s-]?line|phone|mobile|cell|telephone|tel|tnt|land[\s-]?line|contact(?:\s+us)?)(?![A-Za-z])`;
const LABEL = String.raw`(?<![A-Za-z])(?:company\s+)?${WORD}(?:\s*(?:[/&|+,]\s*)?(?:(?:or|and)\s+)?${WORD}){0,5}(?:\s*[:\-–—.#=]|\s*(?:number|num|no)(?![A-Za-z])\.?|\s+(?:at|on)(?![A-Za-z]))*\s*`;
// without a label only an unmistakable number goes: +880..., or 8801XXXXXXXXX-02 (a bare 880... can be a barcode)
const BARE = String.raw`(?<![\w.])(?:(?=\+\s?880)(?:${MOBILE}|${LAND})|(?=8801[3-9]\d{8}-\d{1,3}(?!\d))${MOBILE})(?!\d)${SUFFIX}`;
const JOIN = String.raw`(?:\s*(?:[,/&|;]|[-–]|(?<![A-Za-z])(?:or|and)(?![A-Za-z]))\s*(?:${LABEL})?|\s*(?:\.\s*)?${LABEL}|\s+(?=\+\s?880))`;
const PHONES = new RegExp(String.raw`(?:${LABEL}${NUM}|${BARE})(?:${JOIN}${NUM})*(?:[ \t]*[-–](?!\w))?(?:[ \t]*[.,;](?!\d))?`, 'gi');
// headings only: "call for price and availability" or "a quick overview of ..." inside a sentence stays
const FOR_PRICE = /call(?<=(?:^|[\n.!?|•\d]|over\s?view)\s*call)\s+for\s+(?:the\s+)?(?:best\s+|latest\s+)?prices?(?![A-Za-z])(?!\s+(?:in|and|or|of|to|on|details|from|list)(?![A-Za-z]))(?:[ \t]*[.!:,])?/gi;
const OVERVIEW = /quick(?<=(?:^|[\n.!?|•])\s*quick)\s*over\s*view(?![A-Za-z])(?!\s+(?:of|to|on|for)(?![A-Za-z]))(?:[ \t]*[:\-–])?/gi;

const TOKEN = /<!--[\s\S]*?-->|<\/?[A-Za-z][^<>]*>|&(?:nbsp|#160|#xa0|ndash|mdash|#8211|#8212|amp);/gi;
const BLOCK = /^<\/?(?:p|h[1-6]|br|li|ul|ol|div|table|tr|td|th|thead|tbody|section|article|blockquote|hr)(?![A-Za-z0-9])/i;
const ENTITY_CHAR = e => (/nbsp|160|xa0/i.test(e) ? ' ' : /amp/i.test(e) ? '&' : '-');

/** Removes every match of `re` from the visible text; tags are never touched, even when one sits inside a number. */
function cut(source, re) {
  let text = '';
  const at = []; // for each visible character: [start, end] in the source, or null for the line break a block tag stands for
  let last = 0;
  const plainRun = end => { for (let i = last; i < end; i++) { text += source[i]; at.push([i, i + 1]); } };
  for (const m of source.matchAll(TOKEN)) {
    plainRun(m.index);
    last = m.index + m[0].length;
    if (m[0][0] === '&') { text += ENTITY_CHAR(m[0]); at.push([m.index, last]); }
    else if (BLOCK.test(m[0])) { text += '\n'; at.push(null); }
  }
  plainRun(source.length);
  const gone = [];
  for (const m of text.matchAll(re)) for (let i = m.index; i < m.index + m[0].length; i++) if (at[i]) gone.push(at[i]);
  if (!gone.length) return source;
  let out = '', from = 0;
  for (const [s, e] of gone) { out += source.slice(from, s); from = e; }
  return out + source.slice(from);
}

const EMPTY = /<(p|h[1-6]|strong|b|em|i|u|span|a)(?:\s[^<>]*)?>((?:\s|&nbsp;|<br\s*\/?>)*)<\/\1>/gi;

/** The text without the import clutter. Model numbers, part numbers, page yields and prices are left alone. Unchanged text comes back as it was. */
export function cleanImported(value) {
  const source = String(value ?? '');
  let out = [FOR_PRICE, PHONES, OVERVIEW].reduce(cut, source);
  if (out === source) return source;
  for (let before = ''; before !== out;) { before = out; out = out.replace(EMPTY, (m, tag, inner) => (inner ? ' ' : '')); } // headings and paragraphs that are now empty
  out = out.replace(/(<(?:p|li|h[1-6])(?:\s[^<>]*)?>)(?:\s|<br\s*\/?>)+/gi, '$1').trim();
  return /<(?:img|table|iframe|video)\b/i.test(out) || out.replace(/<[^<>]*>|&nbsp;/g, '').trim() ? out : '';
}
