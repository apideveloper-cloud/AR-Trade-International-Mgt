import { useEffect, useRef } from 'react';

/** Keyboard way out of a drawer or popup: calls onClose on Esc while `active` is true (an Esc another control already used is ignored). */
export function useEscape(active, onClose) {
  const latest = useRef(onClose);
  latest.current = onClose;
  useEffect(() => {
    if (!active) return undefined;
    const key = e => { if (e.key === 'Escape' && !e.defaultPrevented) latest.current(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [active]);
}
