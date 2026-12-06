// The newsletter popup's own wording, set in Settings → Popups. Every field is optional; an empty one uses the built-in wording.
const LIMITS = { nlKicker: 40, nlBig: 12, nlBigSmall: 12, nlSub: 90, nlNote: 90, nlTitleExit: 60, nlTitleTimed: 60, nlText: 220, nlButton: 40, nlLater: 60, nlPhoneTitle: 60 };

const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** The newsletter-popup fields of a settings save: the sent ones cleaned, the rest kept as they were. */
export function newsletterPopupFields(b, cur) {
  const out = {};
  for (const [k, max] of Object.entries(LIMITS)) out[k] = k in b ? text(b[k], max) : (cur[k] ?? '');
  return out;
}
