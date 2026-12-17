export const ymd = d => d.toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });

/* A streak is shown only while it is alive (last day was today or yesterday).
   It is "done today" only when the day is recorded AND the count is at least 1. */
export function effStreak(p) {
  const l = p && p.last_login_date; if (!l) return 0;
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (l !== ymd(new Date()) && l !== ymd(y)) return 0;
  return Math.max(p.streak_count || 0, 1);
}
export const doneToday = p => !!p && p.last_login_date === ymd(new Date()) && (p.streak_count || 0) > 0;

export function weekDots(p) {
  const streak = effStreak(p), today = ymd(new Date());
  const now = new Date();
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const last = p && p.last_login_date ? new Date(p.last_login_date + 'T00:00:00') : null;
  return ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => {
    const day = new Date(monday); day.setDate(monday.getDate() + i);
    const diff = last ? Math.round((last - new Date(ymd(day) + 'T00:00:00')) / 86400000) : -1;
    return { label, on: streak > 0 && diff >= 0 && diff < streak, today: ymd(day) === today };
  });
}
