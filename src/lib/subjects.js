export const GROUPS = {
  sciences: ['English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Agricultural Science', 'Further Maths', 'Geography', 'Computer Studies'],
  arts: ['English', 'Literature', 'Government', 'CRS / IRS', 'History', 'Economics', 'French', 'Fine Arts', 'Music', 'Yoruba', 'Igbo', 'Hausa'],
  commerce: ['English', 'Mathematics', 'Economics', 'Accounting', 'Commerce', 'Government', 'Business Studies', 'Geography']
};
export const LOCKED = { sciences: ['English', 'Mathematics'], commerce: ['English', 'Mathematics'], arts: ['English'] };
export const DEFAULT_COMBO = {
  sciences: ['English', 'Mathematics', 'Physics', 'Chemistry'],
  arts: ['English', 'Literature', 'Government', 'CRS / IRS'],
  commerce: ['English', 'Mathematics', 'Economics', 'Accounting']
};
export const SUBJECT_MAP = {
  ...GROUPS, commercial: GROUPS.commerce,
  engineering: ['Mathematics', 'English', 'Physics', 'Chemistry', 'Further Maths', 'Technical Drawing'],
  medicine: ['Biology', 'Chemistry', 'Physics', 'English', 'Mathematics'],
  law: ['English', 'Literature', 'Government', 'History', 'CRS / IRS'],
  technology: ['Mathematics', 'English', 'Physics', 'Computer Studies', 'Further Maths']
};

/* audience key used by the server (plan, notes, announcements) */
export const courseKey = c => { const k = String(c || 'Sciences').toLowerCase().split(/[\s,/-]+/)[0]; return k === 'commercial' ? 'commerce' : k; };

/* stream of this student, read from the profile every time */
export function courseInfo(profile, user) {
  const raw = String((profile && profile.course) || (user && user.user_metadata && user.user_metadata.course) || 'Sciences');
  const c = raw.toLowerCase();
  let k = c.includes('art') ? 'arts' : (c.includes('comm') || c.includes('bus')) ? 'commerce' : c.includes('sci') ? 'sciences' : c.split(/[\s,/-]+/)[0];
  if (!SUBJECT_MAP[k]) k = 'sciences';
  return { raw, key: k, list: SUBJECT_MAP[k] };
}
export const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
// map a subject to the exact name used in the question bank (e.g. "Literature" -> "Literature in English")
export const resolveSubject = (name, avail) => {
  const n = norm(name);
  return (avail || []).find(x => norm(x) === n) || (avail || []).find(x => { const y = norm(x); return y && n && (y.includes(n) || n.includes(y)); }) || name;
};
export function sanitizeCombo(list, k) {
  const own = GROUPS[k] || [];
  if (!own.length) return (Array.isArray(list) && list.length ? list : (SUBJECT_MAP[k] || [])).slice(0, 4);
  const out = (LOCKED[k] || []).slice();
  (Array.isArray(list) ? list : []).forEach(s => { if (own.includes(s) && !out.includes(s) && out.length < 4) out.push(s); });
  (DEFAULT_COMBO[k] || own).forEach(s => { if (!out.includes(s) && out.length < 4) out.push(s); });
  return out.slice(0, 4);
}
export const hasCombo = p => !!p && Array.isArray(p.subjects) && p.subjects.length === 4;
export function mySubjects(profile, user, avail) {
  const { key } = courseInfo(profile, user);
  return sanitizeCombo(hasCombo(profile) ? profile.subjects : [], key).map(s => resolveSubject(s, avail));
}
