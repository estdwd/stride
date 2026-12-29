/* Admin dev mode: only role admin / is_super. Stored per user on device. */
import { useEffect, useState } from 'react';
export const isAdminProfile = p => !!(p && (p.role === 'admin' || p.is_super));
const key = uid => 'stride_dev_' + uid;
export const devOn = (uid, profile) => isAdminProfile(profile) && (() => { try { return localStorage.getItem(key(uid)) === '1'; } catch { return false; } })();
export function setDev(uid, on) { try { localStorage.setItem(key(uid), on ? '1' : '0'); } catch {} window.dispatchEvent(new CustomEvent('stride-dev')); }
export function useDev(uid, profile) {
  const [on, setOn] = useState(() => devOn(uid, profile));
  useEffect(() => { const f = () => setOn(devOn(uid, profile)); f(); addEventListener('stride-dev', f); return () => removeEventListener('stride-dev', f); }, [uid, profile && profile.role, profile && profile.is_super]);
  return on;
}
