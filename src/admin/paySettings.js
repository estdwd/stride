import { supabase } from '../lib/supabase';

/* Payment settings live in app_settings and are read by students through the pricing() function (supabase_v7.sql).
   Saving goes through admin_set_settings() so the server checks the numbers; the plain upsert is only a fallback
   for a database that has not had v7 run yet. */
export const PAY_KEYS = ['price', 'premium_days', 'trial_days', 'bank_name', 'account_number', 'account_name'];
export const PAY_DEFAULTS = { price: '3500', premium_days: 'lifetime', trial_days: '7', bank_name: 'Moniepoint', account_number: '', account_name: '' };
export const isLifetime = v => v === 'lifetime' || (+v > 3650);

export async function loadPay() {
  const { data } = await supabase.from('app_settings').select('key,value').in('key', PAY_KEYS);
  const m = { ...PAY_DEFAULTS }; (data || []).forEach(r => { if (r.value != null && r.value !== '') m[r.key] = String(r.value).replace(/^"|"$/g, ''); });
  if (isLifetime(m.premium_days)) m.premium_days = 'lifetime';
  return m;
}

export function checkPay(s, keys = PAY_KEYS) {
  const v = k => String(s[k] == null ? '' : s[k]).trim(), num = (k, min) => /^\d+$/.test(v(k)) && +v(k) >= min;
  if (keys.includes('price') && !num('price', 1)) return 'Price must be a whole number of naira';
  if (keys.includes('premium_days') && v('premium_days') !== 'lifetime' && !num('premium_days', 1)) return 'Premium days must be 1 or more, or Lifetime';
  if (keys.includes('trial_days') && !num('trial_days', 0)) return 'Trial days must be 0 or more';
  if (keys.includes('account_number') && !/^\d{6,12}$/.test(v('account_number'))) return 'Check the account number';
  if (keys.includes('bank_name') && !v('bank_name')) return 'Add the bank name';
  return '';
}

export async function savePay(s, keys = PAY_KEYS) {
  const rows = {}; keys.forEach(k => { rows[k] = String(s[k] == null ? '' : s[k]).trim(); });
  let { error } = await supabase.rpc('admin_set_settings', { p_rows: rows });
  if (error && /admin_set_settings|schema cache|could not find/i.test(error.message || '')) {
    ({ error } = await supabase.from('app_settings').upsert(keys.map(k => ({ key: k, value: rows[k] })), { onConflict: 'key' }));
  }
  if (!error) {
    try {
      const o = JSON.parse(localStorage.getItem('swr_pricing') || 'null');
      const d = { ...(o && o.d ? o.d : {}), ...rows };
      localStorage.setItem('swr_pricing', JSON.stringify({ t: Date.now(), u: o && o.u, d }));
      localStorage.removeItem('swr_access');
    } catch {}
    try { window.dispatchEvent(new CustomEvent('stride-pricing-saved')); } catch {}
  }
  return error;
}
