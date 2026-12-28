/* Stride Buddy: skin colour + accessory, saved per user on device.
   Some skins/items are free, some unlock with streak/badges, premium ones
   are bought once with Stride Points (owned.buddyItems in points.js). */
import { useEffect, useState } from 'react';

export const SKINS = [
  { id: 'orange', name: 'Orange' },
  { id: 'yellow', name: 'Yellow' },
  { id: 'green',  name: 'Green' },
  { id: 'blue',   name: 'Blue' },
  { id: 'cream',  name: 'Cream',  lock: { streak: 3 },  why: '3-day streak' },
  { id: 'pink',   name: 'Pink',   lock: { cost: 150 },  why: '150 pts' },
  { id: 'purple', name: 'Purple', lock: { badges: 3 },  why: 'Earn 3 badges' },
  { id: 'teal',   name: 'Teal',   lock: { cost: 250 },  why: '250 pts' },
  { id: 'gold',   name: 'Gold',   lock: { cost: 500 },  why: '500 pts' },
];
export const ITEMS = [
  { id: 'none',       name: 'None' },
  { id: 'cap',        name: 'Cap' },
  { id: 'bow',        name: 'Bow' },
  { id: 'star',       name: 'Star clip',  lock: { cost: 100 }, why: '100 pts' },
  { id: 'beanie',     name: 'Beanie',     lock: { streak: 3 }, why: '3-day streak' },
  { id: 'glasses',    name: 'Glasses',    lock: { badges: 2 }, why: 'Earn 2 badges' },
  { id: 'headphones', name: 'Headphones', lock: { cost: 250 }, why: '250 pts' },
  { id: 'crown',      name: 'Crown',      lock: { streak: 7 }, why: '7-day streak' },
];
const key = uid => 'stride_buddy_' + (uid || 'guest');
export function loadBuddy(uid) {
  try { const b = JSON.parse(localStorage.getItem(key(uid)) || 'null'); if (b && b.colour) return { colour: 'orange', item: 'none', ...b }; } catch {}
  return { colour: 'orange', item: 'none' };
}
export function saveBuddy(uid, b) {
  try { localStorage.setItem(key(uid), JSON.stringify(b)); } catch {}
  window.dispatchEvent(new CustomEvent('stride-buddy'));
  return b;
}
export function useBuddy(uid) {
  const [b, setB] = useState(() => loadBuddy(uid));
  useEffect(() => { const f = () => setB(loadBuddy(uid)); f(); addEventListener('stride-buddy', f); return () => removeEventListener('stride-buddy', f); }, [uid]);
  return b;
}
/* ctx: { streak, badges, owned } — owned is points.owned */
export function unlockState(def, ctx = {}) {
  const lock = def.lock;
  if (!lock) return { open: true };
  const owned = (ctx.owned && ctx.owned.buddyItems) || {};
  if (owned[def.id]) return { open: true, owned: true };
  if (lock.streak && (ctx.streak || 0) >= lock.streak) return { open: true };
  if (lock.badges && (ctx.badges || 0) >= lock.badges) return { open: true };
  if (lock.cost) return { open: false, cost: lock.cost, why: def.why };
  return { open: false, why: def.why };
}
