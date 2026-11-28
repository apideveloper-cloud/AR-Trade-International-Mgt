/** Smooth-scroll to a section by element id. */
export const jump = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
