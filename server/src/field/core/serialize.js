// Runs jobs that share a key one after the other. A check-then-insert (for example "was this clientRef already saved?") is only safe
// when the retry waits for the first attempt to finish. The API runs as one process (deploy/ecosystem.config.cjs: instances 1).
const tails = new Map();

export function serialize(key, fn) {
  if (!key) return Promise.resolve().then(fn);
  const run = (tails.get(key) || Promise.resolve()).then(() => fn());
  const tail = run.then(() => {}, () => {}); // never rejects, so one failure does not stop the next job
  tails.set(key, tail);
  tail.then(() => { if (tails.get(key) === tail) tails.delete(key); });
  return run;
}
