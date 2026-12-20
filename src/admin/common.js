import { supabase } from '../lib/supabase';

export const DAY = 86400000;
export const SUBJECTS = ['Mathematics', 'English', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government', 'Literature', 'CRS / IRS', 'History', 'Accounting', 'Commerce', 'Further Maths', 'Computer Studies', 'Agricultural Science', 'Fine Arts', 'French', 'Geography', 'Music', 'Arabic', 'Hausa', 'Igbo', 'Yoruba', 'Home Economics', 'Technical Drawing'];
export const PAL = ['#EB7650', '#F8CB4A', '#F6EDCB', '#97D86E', '#8DB9EA'];
export const AUDIENCES = [['all', 'Everyone'], ['sciences', 'Sciences'], ['arts', 'Arts'], ['commerce', 'Commerce']];
export const EXPIRY = [['never', 'Never'], ['24', '24 hours'], ['168', '7 days'], ['720', '30 days'], ['custom', 'Custom']];

export const rpc = async (name, args) => { const { data, error } = await supabase.rpc(name, args || {}); if (error) throw error; return data; };
export const fmtN = n => Number(n || 0).toLocaleString();
export const naira = n => '₦' + Number(n || 0).toLocaleString();
export const dname = u => u.name || (u.email || '').split('@')[0] || 'Unnamed';
export const initial = u => (dname(u).trim().charAt(0) || '?');
export const avColor = u => PAL[(dname(u).charCodeAt(0) || 0) % PAL.length];
export const isPrem = u => u.plan === 'premium' && (!u.plan_expires_at || new Date(u.plan_expires_at) > new Date());
export const isAdm = u => u.role === 'admin';
export const isSusp = u => u.status === 'suspended' && (!u.suspended_until || new Date(u.suspended_until) > new Date());
export const isNew = u => Date.now() - new Date(u.created_at).getTime() < 7 * DAY;
export const isDormant = u => !u.last_sign_in_at || Date.now() - new Date(u.last_sign_in_at).getTime() > 30 * DAY;
export const fmtDate = d => { try { return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return '—'; } };
export const ago = d => {
  if (!d) return 'never';
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  if (s < 86400 * 30) return Math.floor(s / 86400) + 'd ago'; return fmtDate(d);
};
export const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const periodStart = p => { const d = new Date(); d.setHours(0, 0, 0, 0); if (p === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); if (p === 'month') d.setDate(1); return d; };
export const refOf = id => 'STR-' + String(id).replace(/-/g, '').slice(0, 5).toUpperCase();
export const lastActive = (u, seen) => Math.max(u.last_sign_in_at ? new Date(u.last_sign_in_at).getTime() : 0, (seen && seen[u.id]) || 0);
export const trialEnd = (u, days) => new Date(u.created_at).getTime() + (+days || 7) * DAY;
export const csvSafe = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
export function download(name, text) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}
export const expiresFrom = (choice, custom, unit) => {
  if (choice === 'never') return null;
  if (choice === 'custom') { const n = parseFloat(custom); if (!(n > 0)) throw new Error('Enter how long it should stay'); return new Date(Date.now() + (unit === 'd' ? n * 24 : n) * 36e5).toISOString(); }
  return new Date(Date.now() + (+choice) * 36e5).toISOString();
};

export const friendly = e => {
  const m = (e && e.message) || String(e);
  return /could not find the function|schema cache|does not exist/i.test(m) ? 'Admin setup is missing on the database. Run the admin setup SQL first.' : m;
};
