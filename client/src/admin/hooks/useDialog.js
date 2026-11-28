import { useEffect, useRef } from 'react';

// Behaviour every dialog and drawer shares: Escape closes the one on top, focus moves into it when it opens, Tab stays
// inside it, and focus returns to where it was when it closes.
const stack = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

function onKey(e) {
  const top = stack[stack.length - 1];
  if (!top || e.defaultPrevented || e.isComposing) return; // a control inside (e.g. an open list) has already used the key
  if (e.key === 'Escape') {
    if (e.target?.type === 'search' && e.target.value) return; // in a filled search box Escape only clears the text
    e.preventDefault(); top.close.current?.(); return;
  }
  const box = top.ref.current;
  if (e.key !== 'Tab' || !box || !box.contains(document.activeElement)) return;
  const items = [...box.querySelectorAll(FOCUSABLE)].filter(el => el.getClientRects().length > 0);
  if (!items.length) { e.preventDefault(); return; }
  const first = items[0], last = items[items.length - 1], at = document.activeElement;
  if (e.shiftKey && (at === first || at === box)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
}

/** Returns the ref for the dialog element (give that element tabIndex={-1}). Pass `open` when the component stays mounted while closed. */
export function useDialog(onClose, open = true) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  // read during render: an autoFocus inside the dialog moves focus before any effect runs
  const opener = useRef(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current) opener.current = document.activeElement;
  wasOpen.current = open;

  useEffect(() => {
    if (!open) return undefined;
    const me = { ref, close };
    const box = ref.current;
    if (!stack.length) window.addEventListener('keydown', onKey);
    stack.push(me);
    if (box && !box.contains(document.activeElement)) box.focus({ preventScroll: true });
    return () => {
      stack.splice(stack.indexOf(me), 1);
      if (!stack.length) window.removeEventListener('keydown', onKey);
      const back = opener.current, at = document.activeElement;
      if (box && !box.isConnected && back?.isConnected && (!at || at === document.body)) back.focus({ preventScroll: true });
    };
  }, [open]);
  return ref;
}
