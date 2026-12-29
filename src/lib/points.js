/* Stride Points: earn from plans, challenges, tests, notes. Spend in Profile shop.
   Stored per user on device; every earn is claim-keyed so it cannot be farmed. */
import { useEffect, useState } from 'react';
const key = uid => 'stride_points_' + uid;
export function loadPoints(uid) {
  try { const p = JSON.parse(localStorage.getItem(key(uid)) || 'null'); if (p && typeof p.balance === 'number') return { history: [], claimed: {}, owned: {}, ...p }; } catch {}
  return { balance: 0, history: [], claimed: {}, owned: {} };
}
function save(uid, p) { try { localStorage.setItem(key(uid), JSON.stringify(p)); } catch {} window.dispatchEvent(new CustomEvent('stride-points')); return p; }
const doubled = p => p.owned.doubleUntil && p.owned.doubleUntil > Date.now();
export function earn(uid, amount, reason, claimKey) {
  if (!uid || !amount) return 0;
  const p = loadPoints(uid);
  if (claimKey && p.claimed[claimKey]) return 0;
  const got = doubled(p) ? amount * 2 : amount;
  p.balance += got;
  if (claimKey) p.claimed[claimKey] = 1;
  p.history = [{ t: Date.now(), amt: got, reason }, ...p.history].slice(0, 60);
  save(uid, p);
  return got;
}
export function spend(uid, amount, reason, apply) {
  const p = loadPoints(uid);
  if (p.balance < amount) return false;
  p.balance -= amount;
  if (apply) apply(p.owned);
  p.history = [{ t: Date.now(), amt: -amount, reason }, ...p.history].slice(0, 60);
  save(uid, p);
  return true;
}
export const SHOP = [
  { id: 'freeze', name: 'Streak Freeze', cost: 200, desc: 'Protects your streak for one missed day', apply: o => { o.freezes = (o.freezes || 0) + 1; } },
  { id: 'notes', name: 'Double Points Weekend', cost: 150, desc: '2x Stride Points on everything for 48 hours', apply: o => { o.doubleUntil = Date.now() + 1728e5; } },
  { id: 'double', name: 'Double Points Day', cost: 100, desc: '2x Stride Points on everything for 24 hours', apply: o => { o.doubleUntil = Date.now() + 864e5; } },
  { id: 'gold', name: 'Golden Badge', cost: 500, desc: 'A permanent golden badge in your collection', apply: o => { o.gold = true; }, once: true }
];
export function usePoints(uid) {
  const [p, setP] = useState(() => loadPoints(uid));
  useEffect(() => { const f = () => setP(loadPoints(uid)); f(); addEventListener('stride-points', f); return () => removeEventListener('stride-points', f); }, [uid]);
  return p;
}
export function askAI(text) {
  try { localStorage.setItem('stride_ai_pending', text.slice(0, 1900)); } catch {}
  window.dispatchEvent(new CustomEvent('stride-ai-ask'));
}

export function setPoints(uid, balance) { const p = loadPoints(uid); p.balance = Math.max(0, Math.round(balance) || 0); p.history = [{ t: Date.now(), amt: 0, reason: 'Dev mode: balance set to ' + p.balance }, ...p.history].slice(0, 60); return save(uid, p); }
export function addPoints(uid, amount) { const p = loadPoints(uid); return setPoints(uid, p.balance + (Math.round(amount) || 0)); }
