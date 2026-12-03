import { useEffect } from 'react';

const WORDS_HOLD = 'Type a model or part no.…';
const WORDS_HOLD_SHORT = 'Model or part no.';

let ctx;
/** Width in pixels of a text in the input's own font. */
const textWidth = (el, s) => {
  ctx = ctx || document.createElement('canvas').getContext('2d');
  const cs = getComputedStyle(el);
  ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return ctx.measureText(s).width;
};

/** The longest form of a hint that fits the box: as written, then without "Search", the (part no.) and the "…", then cut at a word. */
export function fitHint(s, fits) {
  if (fits(s)) return s;
  let t = s.replace(/^search\s+/i, '').replace(/…$/, '').trim();
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if (fits(t)) return t;
  t = t.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  while (!fits(t) && t.includes(' ')) t = t.slice(0, t.lastIndexOf(' '));
  return t;
}

/** Types the given words into the search box placeholder; pauses while the box is focused or filled. Each hint is shortened to fit narrow (phone) boxes. */
export default function useTypewriter(words, ref) {
  useEffect(() => {
    const list = words.filter(Boolean);
    if (!list.length) return undefined;
    let w = 0, i = 0, del = false, hold = 0, s = '';
    const fitTo = el => { const room = el.clientWidth - 6; return x => textWidth(el, x + '|') <= room; };
    const t = setInterval(() => {
      const el = ref.current;
      if (!el) return;
      if (el.value || document.activeElement === el) {
        const h = fitTo(el)(WORDS_HOLD) ? WORDS_HOLD : WORDS_HOLD_SHORT;
        if (el.placeholder !== h) el.placeholder = h;
        return;
      }
      if (hold > 0) { hold--; return; }
      if (i === 0 && !del) s = fitHint(list[w], fitTo(el));
      if (!del) { i++; if (i >= s.length) { del = true; hold = 22; } }
      else { i -= 2; if (i <= 0) { i = 0; del = false; w = (w + 1) % list.length; hold = 4; } }
      el.placeholder = s.slice(0, Math.max(0, i)) + (del && hold ? '' : '|');
    }, 70);
    return () => clearInterval(t);
  }, [words, ref]);
}
