/* Stride Buddy: colour only, saved per user on device. */
import { useEffect, useState } from 'react';

export const SKINS = [
  { id: 'orange', name: 'Orange' },
  { id: 'yellow', name: 'Yellow' },
  { id: 'green',  name: 'Green' },
  { id: 'blue',   name: 'Blue' },
  { id: 'cream',  name: 'Cream' },
  { id: 'pink',   name: 'Pink' },
  { id: 'purple', name: 'Purple' },
  { id: 'teal',   name: 'Teal' },
  { id: 'gold',   name: 'Gold' },
];
const key = uid => 'stride_buddy_' + (uid || 'guest');
export function loadBuddy(uid) {
  try {
    const b = JSON.parse(localStorage.getItem(key(uid)) || 'null');
    if (b && SKINS.some(s => s.id === b.colour)) return { colour: b.colour };
  } catch {}
  return { colour: 'orange' };
}
export function saveBuddy(uid, b) {
  const next = { colour: SKINS.some(s => s.id === (b && b.colour)) ? b.colour : 'orange' };
  try { localStorage.setItem(key(uid), JSON.stringify(next)); } catch {}
  window.dispatchEvent(new CustomEvent('stride-buddy'));
  return next;
}
export function useBuddy(uid) {
  const [b, setB] = useState(() => loadBuddy(uid));
  useEffect(() => { const f = () => setB(loadBuddy(uid)); f(); addEventListener('stride-buddy', f); return () => removeEventListener('stride-buddy', f); }, [uid]);
  return b;
}
