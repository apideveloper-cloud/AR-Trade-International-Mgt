/** Smoothly scrolls the element with this id to the top of the screen (used by the "On this page" menus). */
export const scrollToId = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
