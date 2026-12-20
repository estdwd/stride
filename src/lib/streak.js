import { useEffect, useState } from 'react';

export const ymd = d => d.toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });

/* Everything below works on Lagos calendar days written as 'YYYY-MM-DD', using UTC arithmetic.
   That way the result is the same on a phone set to any time zone, and never moves with daylight saving. */
const dayNum = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
const dayStr = n => new Date(n * 86400000).toISOString().slice(0, 10);
export const lagosToday = () => ymd(new Date());

/* A streak is shown only while it is alive (last day was today or yesterday).
   It is "done today" only when the day is recorded AND the count is at least 1. */
export function effStreak(p, today = lagosToday()) {
  const l = p && p.last_login_date; if (!l) return 0;
  const gap = dayNum(today) - dayNum(l);
  if (gap < 0 || gap > 1) return gap < 0 ? Math.max(p.streak_count || 0, 1) : 0;   // a date slightly ahead (clock skew) is not a lost streak
  return Math.max(p.streak_count || 0, 1);
}
export const doneToday = (p, today = lagosToday()) => !!p && !!p.last_login_date && dayNum(p.last_login_date) >= dayNum(today) && (p.streak_count || 0) > 0;

export function weekDots(p, today = lagosToday()) {
  const streak = effStreak(p, today), t = dayNum(today);
  const monday = t - ((new Date(t * 86400000).getUTCDay() + 6) % 7);
  const last = p && p.last_login_date ? dayNum(p.last_login_date) : null;
  return ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => {
    const day = monday + i, diff = last == null ? -1 : last - day;
    return { label, on: streak > 0 && diff >= 0 && diff < streak, today: dayStr(day) === today };
  });
}

/* Re-renders the page when the Lagos day changes (app left open past midnight, or reopened from the background),
   so "locked in today" and the week row never show yesterday's state. */
export function useLagosDay() {
  const [day, setDay] = useState(lagosToday);
  useEffect(() => {
    const check = () => setDay(d => { const n = lagosToday(); return n === d ? d : n; });
    const id = setInterval(check, 30000);
    document.addEventListener('visibilitychange', check); addEventListener('focus', check);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check); removeEventListener('focus', check); };
  }, []);
  return day;
}
