import { useEffect, useState } from 'react';

const QUERY = '(max-width: 700px)';
export const isPhone = () => { try { return window.matchMedia(QUERY).matches; } catch { return false; } };

/** True on phone-width screens, where the offer popups are a small bottom sheet instead of a full-screen dialog. */
export default function usePhone() {
  const [phone, setPhone] = useState(isPhone);
  useEffect(() => {
    let mq;
    try { mq = window.matchMedia(QUERY); } catch { return undefined; }
    const on = () => setPhone(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return phone;
}
