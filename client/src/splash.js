/** Fades out the first-visit splash (it is plain HTML in index.html). Safe to call more than once. */
export function hideSplash() {
  const splash = document.getElementById('splash');
  if (!splash || splash.classList.contains('out')) return;
  splash.classList.add('out');
  try { sessionStorage.setItem('arSplash', '1'); } catch { /* private mode */ }
  setTimeout(() => splash.remove(), 300);
}
