// What the newsletter popup ("Wait — before you go") says, worked out from the admin's Settings → Popups fields.
// Shared by the storefront popup and the admin preview, so both always agree. An empty field uses the built-in wording.
export const NL_DEFAULTS = {
  kicker: 'Welcome offer',
  big: '10%',
  bigSmall: 'off',
  sub: 'your first order of toner, ink & printers.',
  note: 'Code unlocks after you confirm your email.',
  titleExit: 'Wait — before you go.',
  titleTimed: 'Join the AR Trade list.',
  text: 'Get 10% off your first order, plus Friday deals and refill reminders. One or two emails a week, at most.',
  button: 'Send my 10% code',
  later: "No thanks, I'll pay full price",
  phoneTitle: 'Get 10% off your first order'
};

const pick = (site, k, d) => (String(site?.[k] ?? '').trim() || d);

export function nlContent(site) {
  const o = {};
  for (const k of Object.keys(NL_DEFAULTS)) o[k] = pick(site, 'nl' + k[0].toUpperCase() + k.slice(1), NL_DEFAULTS[k]);
  return o;
}

/** Field keys in the settings, in the order the admin shows them. */
export const NL_KEYS = Object.keys(NL_DEFAULTS).map(k => 'nl' + k[0].toUpperCase() + k.slice(1));
