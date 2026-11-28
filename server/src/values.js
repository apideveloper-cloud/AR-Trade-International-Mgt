// Tiny value helpers several modules need (one copy, here). No imports.

/** A database time as an ISO string; null when there is none. */
export const isoTime = d => (d ? new Date(d).toISOString() : null);
/** An object that is not an array (a falsy value is returned as it is, so use the result as a yes / no). */
export const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
