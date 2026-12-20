import { useEffect, useState } from 'react';
// Same storage key as the classic pages, so both stay in sync.
const KEY = 'stride_theme';
export const getMode = () => { try { return localStorage.getItem(KEY) || 'dark'; } catch { return 'dark'; } };
const resolve = m => m === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : m;

export function applyTheme() {
  const r = resolve(getMode());
  document.documentElement.setAttribute('data-theme', r);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', r === 'light' ? '#f5f5f3' : '#0c0c0e');
  window.dispatchEvent(new Event('stride-theme'));
  return r;
}
export function setMode(m) { try { localStorage.setItem(KEY, m); } catch {} applyTheme(); }
export function nextMode() { const o = ['dark', 'light', 'auto']; const n = o[(o.indexOf(getMode()) + 1) % 3]; setMode(n); return n; }
export function initTheme() {
  applyTheme();
  try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme); } catch {}
}
export function useTheme() {
  const [mode, setM] = useState(getMode);
  useEffect(() => {
    const f = () => setM(getMode());
    window.addEventListener('stride-theme', f);
    return () => window.removeEventListener('stride-theme', f);
  }, []);
  return mode;
}
