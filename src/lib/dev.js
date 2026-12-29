/* Admin dev mode: only role admin / is_super. Stored per user on device. */
import { useEffect, useState } from 'react';
const truthy = v => v === true || v === 1 || /^(true|t|yes|1)$/i.test(String(v || '').trim());
/* Admin however it was recorded: role 'admin' in any case/spacing, a
   super-admin role, is_super, or a legacy is_admin flag. */
export const isAdminProfile = p => !!(p && (truthy(p.is_super) || truthy(p.is_admin) || /admin/i.test(String(p.role || '').trim())));
const key = uid => 'stride_dev_' + uid;
export const devOn = (uid, profile) => isAdminProfile(profile) && (() => { try { return localStorage.getItem(key(uid)) === '1'; } catch { return false; } })();
export function setDev(uid, on) { try { localStorage.setItem(key(uid), on ? '1' : '0'); } catch {} window.dispatchEvent(new CustomEvent('stride-dev')); }
export function useDev(uid, profile) {
  const [on, setOn] = useState(() => devOn(uid, profile));
  useEffect(() => { const f = () => setOn(devOn(uid, profile)); f(); addEventListener('stride-dev', f); return () => removeEventListener('stride-dev', f); }, [uid, profile && profile.role, profile && profile.is_super, profile && profile.is_admin]);
  return on;
}
