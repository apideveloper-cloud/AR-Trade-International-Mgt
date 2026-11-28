import { useEffect, useRef } from 'react';

/**
 * A filter box that is typed into freely while the caller sends the text to the server after a pause.
 * It stays the same DOM node (so the cursor is never lost) and is emptied only when the filter itself is cleared (Reset / Clear).
 */
export function TypedInput({ value, onType, ...props }) {
  const box = useRef(null);
  useEffect(() => { if ((value ?? '') === '' && box.current) box.current.value = ''; }, [value]);
  return <input ref={box} {...props} defaultValue={value ?? ''} onChange={e => onType(e.target.value)} />;
}
