import { lsJson, lsSet } from './swr';
export const COURSES = { 'Medicine & Surgery': 300, 'Dentistry': 290, 'Law': 280, 'Pharmacy': 280, 'Nursing': 270, 'Medical Lab Science': 270, 'Computer Science': 260, 'Software Engineering': 260, 'Electrical Engineering': 260, 'Chemical Engineering': 255, 'Mechanical Engineering': 255, 'Civil Engineering': 250, 'Architecture': 250, 'Mass Communication': 250, 'Accounting': 240, 'Economics': 240, 'Biochemistry': 240, 'Psychology': 240, 'Banking & Finance': 230, 'Business Administration': 230, 'Political Science': 230, 'Microbiology': 230, 'English': 220, 'Education': 200, 'Agriculture': 200, 'Other': 200 };
export const getGoal = (profile, uid) => (profile && profile.target_course) ? { course: profile.target_course } : lsJson('stride_goal_' + uid, null);
export function targetInfo(profile, uid, cfg) {
  const g = getGoal(profile, uid);
  if (g && COURSES[g.course]) return { score: COURSES[g.course], label: g.course + ' (typical cut-off)' };
  const a = +(cfg && cfg.cfg_target_score);
  return a ? { score: a, label: 'Target score' } : null;
}
export function syncTarget(profile, uid, cfg) { try { const t = targetInfo(profile, uid, cfg); if (t) lsSet('stride_target', String(t.score)); else localStorage.removeItem('stride_target'); } catch {} }
export const myLevel = tests => { const r = tests.slice(0, 10).filter(x => x.total); return r.length ? Math.round(r.reduce((a, x) => a + x.score / x.total, 0) / r.length * 400) : 0; };
export const weeklyTests = tests => { const n = new Date(), m = new Date(n); m.setHours(0, 0, 0, 0); m.setDate(n.getDate() - ((n.getDay() + 6) % 7)); return tests.filter(x => new Date(x.date) >= m).length; };

const daysLeft = ts => { const t = new Date(ts).getTime(); return Number.isFinite(t) ? Math.max(0, Math.ceil((t - Date.now()) / 86400000)) : null; };
export const fmtD = ts => { try { return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch { return '—'; } };
export function accessInfo(a) {
  let text = '', cta = 'Upgrade', cls = '', show = true, tag = 'Upgrade', sub = 'Free trial';
  if (a.premium) {
    const left = a.lifetime ? 999 : daysLeft(a.premium_until);
    sub = a.lifetime ? 'Premium · lifetime' : (left == null ? 'Premium' : 'Premium · until ' + fmtD(a.premium_until)); tag = 'Premium';
    if (!a.lifetime && left != null && left <= 5) { text = `Premium ends in ${left} day${left === 1 ? '' : 's'}`; cta = 'Renew'; cls = 'warn'; } else show = false;
  } else if (a.has_access) {
    const left = daysLeft(a.trial_ends_at);
    text = left == null ? 'Free trial active' : `Free trial · ${left} day${left === 1 ? '' : 's'} left`; sub = text;
  }
  else { text = 'Free trial ended. Unlock practice.'; cta = 'Unlock'; cls = 'locked'; sub = 'Trial ended'; tag = 'Unlock'; }
  if (a.last_status === 'pending') { text = 'Receipt received. Awaiting approval.'; cta = 'View'; cls = ''; sub = 'Awaiting approval'; tag = 'Pending'; show = true; }
  return { text, cta, cls, show, sub, tag };
}
export { daysLeft };
