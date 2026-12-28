// Saved-copy cache (same shape and 'swr_' prefix as the classic app), scoped to one user.
export const swr = {
  get(uid, k, ttl = Infinity) {
    try {
      const o = JSON.parse(localStorage.getItem('swr_' + k) || 'null');
      if (o && o.u === uid && Date.now() - o.t < ttl) return o.d;
    } catch {}
    return null;
  },
  set(uid, k, d) { try { localStorage.setItem('swr_' + k, JSON.stringify({ t: Date.now(), u: uid, d })); } catch {} },
  age(uid, k) { try { const o = JSON.parse(localStorage.getItem('swr_' + k) || 'null'); return o && o.u === uid ? Date.now() - o.t : Infinity; } catch { return Infinity; } },
  invalidate(k) { try { localStorage.removeItem('swr_' + k); } catch {} },
  clear() { try { Object.keys(localStorage).filter(k => k.startsWith('swr_')).forEach(k => localStorage.removeItem(k)); } catch {} }
};
export const lsGet = (k, fb = null) => { try { const v = localStorage.getItem(k); return v == null ? fb : v; } catch { return fb; } };
export const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
export const lsJson = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch { return fb; } };

/* In-flight dedupe: concurrent callers share one request. */
const inflight = new Map();
export function once(key, fn) {
  if (inflight.has(key)) return inflight.get(key);
  const p = Promise.resolve().then(fn).finally(() => inflight.delete(key));
  inflight.set(key, p); return p;
}
