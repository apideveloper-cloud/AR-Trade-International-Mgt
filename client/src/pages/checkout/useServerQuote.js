import { useEffect, useState } from 'react';
import { api } from '../../api.js';

const WAIT_MS = 8000; // a slow answer must not hold the order back: the server prices it again when it is placed

/**
 * Asks the server what it would charge for `body` (POST /quote), so the review page never shows other amounts than the order will have.
 * `body` null = nothing to ask yet. Returns { checking, quote, error }: `quote` is missing when the question failed or timed out,
 * `error` is the server's reason when the order itself would be refused.
 */
export function useServerQuote(body, userId) {
  const key = body ? JSON.stringify({ body, userId: userId || 0 }) : '';
  const [res, setRes] = useState({ key: '' });
  useEffect(() => {
    if (!key) { setRes({ key: '' }); return undefined; }
    let live = true;
    const done = r => { if (live) { live = false; setRes({ key, ...r }); } };
    const timer = setTimeout(() => done({}), WAIT_MS);
    api.post('/quote', JSON.parse(key).body).then(quote => done({ quote })).catch(e => done({ error: e.status === 400 ? e.message : '' }));
    return () => { live = false; clearTimeout(timer); };
  }, [key]);
  return key && res.key === key ? { checking: false, quote: res.quote, error: res.error } : { checking: true };
}
