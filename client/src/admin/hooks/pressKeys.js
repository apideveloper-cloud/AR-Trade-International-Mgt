/** onKeyDown for a clickable row or card: Enter and Space act like a click. Keys pressed on a button or link inside it are left alone. */
export const pressKeys = action => e => {
  if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  action();
};
