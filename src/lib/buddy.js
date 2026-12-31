/* Stride Buddy: colour (saved per user on device), how he feels, and what he says. */
import { useEffect, useMemo, useState } from 'react';
import { effStreak, doneToday, useLagosDay } from './streak';
import { lsSet, lsJson } from './swr';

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
  const cur = loadBuddy(uid); const next = { colour: SKINS.some(s => s.id === (b && b.colour)) ? b.colour : cur.colour };
  try { localStorage.setItem(key(uid), JSON.stringify(next)); } catch {}
  window.dispatchEvent(new CustomEvent('stride-buddy'));
  return next;
}
export function useBuddy(uid) {
  const [b, setB] = useState(() => loadBuddy(uid));
  useEffect(() => { const f = () => setB(loadBuddy(uid)); f(); addEventListener('stride-buddy', f); return () => removeEventListener('stride-buddy', f); }, [uid]);
  return b;
}

/* ---------- mood: read from the streak and the overall score, never random ----------
   Returns { key, mood, line }. `key` names the situation (used so each message shows once a day), `line` explains it in plain words. */
export const lagosHour = () => +new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', hour12: false }) % 24;
export const dayPart = (hour = lagosHour()) => hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : hour >= 17 && hour < 22 ? 'evening' : 'night';
export const greetingHeading = (hour, name) => {
  const who = String(name || '').trim().split(/\s+/)[0] || 'there';
  return dayPart(hour) === 'night' ? 'Still up, ' + who + '?' : 'Good ' + dayPart(hour) + ', ' + who;
};
/* One short line at a time. The day + seed rotate the wording, so tapping
   Buddy does not repeat the same greeting back-to-back. Mood still wins
   when there is something real to react to. */
export function buddyGreeting(st, day, firstName, hour = lagosHour(), seed = 0) {
  const name = String(firstName || '').trim().split(/\s+/)[0];
  const moodLines = {
    cry: ['I am here. One small step?', 'We can climb back, gently.', 'No pressure. Start tiny.'],
    sad: ['One step at a time.', 'I have got you. Small first.', 'We go again, slowly.'],
    worried: ['One test settles this.', 'Still time. Let us lock it in.', 'Small session, big relief.'],
    panic: ['Quick one now — streak first!', 'One test before midnight.', 'Let us save the streak.'],
    sleepy: ['Streak safe. Rest well.', 'Quiet finish today.', 'Time to recharge.'],
    proud: ['Look at you go.', 'That is proper work.', 'Proud of this run.'],
    hype: ['We are moving!', 'Keep that fire going.', 'Strong run. More?'],
    focus: ['Locked in with you.', 'Steady reps win.', 'One clean session?'],
  };
  const partLines = {
    morning: ['Morning! One small win first?', 'Fresh day, fresh reps.', name ? 'Morning, ' + name + '. Ready?' : 'Morning. Ready?'],
    afternoon: ['Afternoon check-in. How far today?', 'A short session still counts.', name ? 'Back again, ' + name + '? Good.' : 'Back again? Good.'],
    evening: [name ? 'Evening, ' + name + '. One more rep?' : 'Evening. One more rep?', 'Good to see you tonight.', 'Let us finish today well.'],
    night: ['Still up? Keep it light.', 'Late one. Small steps only.', 'Rest counts too.'],
  };
  const lines = moodLines[st && st.mood] || partLines[dayPart(hour)];
  const daySeed = String(day || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const text = lines[Math.abs(daySeed + seed) % lines.length];
  const act = { cry: 'slump', sad: 'slump', worried: 'shiver', panic: 'nope', sleepy: null, proud: 'yay', hype: 'hype', focus: 'hop' }[st && st.mood] || (seed ? 'hop' : null);
  return { text, act, hello: true };
}
const dayGap = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(String(a).slice(0, 10) + 'T00:00:00Z')) / 864e5);
const score = list => { const m = list.reduce((a, t) => a + (t.total || 0), 0); return m ? list.reduce((a, t) => a + (t.score || 0), 0) / m * 100 : null; };
export const overallOf = tests => { const s = score(tests || []); return s == null ? null : Math.round(s); };
const days = n => n + (n === 1 ? ' day' : ' days');

export function buddyState(profile, tests, day, hour = lagosHour(), extra = {}) {
  const streak = effStreak(profile, day), today = doneToday(profile, day), last = profile && profile.last_login_date, was = (profile && profile.streak_count) || 0;
  const list = [...(tests || [])].filter(t => t.total).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const overall = overallOf(list), known = list.length >= 3;
  const trend = list.length >= 8 ? score(list.slice(0, 4)) - score(list.slice(4)) : 0;
  const S = (key, mood, line, say) => ({ key, mood, line, say: say || null, streak, today, overall, count: list.length, hour });

  // 0. tears first: very low scores, a failed/expired challenge
  if (extra.challengeFailed) return S('ch-fail', 'cry', 'He is crying. The weekly challenge slipped away. A new one starts now — go again.', 'Challenge slipped…');
  if (known && overall < 40 && !today) return S('low', 'cry', 'He is crying. Your average is ' + overall + '%. One small test together starts the climb.', 'We can climb back');
  // 1. the streak comes first
  if (!streak && was >= 2 && last && dayGap(last, day) <= 4) return S('lost', 'cry', 'He is sad. Your ' + was + '-day streak ended. One test starts a new one.', 'We lost our streak…');
  if (streak && !today && hour >= 20) return S('risk-now', 'panic', 'He is panicking. Your ' + streak + '-day streak ends at midnight.', 'Streak ends tonight!');
  if (streak && !today && hour >= 16) return S('risk', 'worried', 'He is worried. Your ' + streak + '-day streak still needs a test today.', 'Streak at risk!');
  if (today && (streak % 7 === 0 || streak === 3 || streak === 30 || streak === 50 || streak === 100)) return S('milestone', 'hype', 'He is buzzing. ' + days(streak) + ' in a row!', days(streak) + ' in a row!');
  // 2. then where the overall score is heading
  if (known && trend <= -8) return S('dip', 'worried', 'He is a bit worried. Your last few tests are below your usual ' + overall + '%.', today ? 'Streak locked in' : 'Scores dipped a bit');
  if (known && trend >= 8) return S('climb', 'hype', 'He is hyped. Your last few tests beat your usual average.', 'Scores are climbing!');
  if (today && (hour >= 22 || hour < 5)) return S('night', 'sleepy', 'He is sleepy. Streak is safe, so rest well.', 'Streak locked in');
  if (today) return S('safe', 'proud', 'He is proud. Today is locked in at ' + days(streak) + '.', 'Streak locked in');
  // 3. otherwise, the overall score on its own
  if (known && overall >= 70) return S('high', 'proud', 'He is proud of your ' + overall + '% average.');
  if (known && overall < 40) return S('low2', 'sad', 'He is sad about the ' + overall + '% average, but proud you showed up today.', 'One step at a time');
  if (known && overall < 50) return S('push', 'focus', 'He is locked in with you. Your average is ' + overall + '%, and he wants it higher.');
  if (!streak && list.length) return S('idle', 'plain', 'He is waiting. Take a test to start a streak.');
  return S('ok', 'happy', list.length ? 'He is happy. Keep the reps coming.' : 'He is happy to meet you. Take your first test together.');
}
export function useBuddyState(profile, tests, extra) {
  const day = useLagosDay(), [hour, setHour] = useState(lagosHour);
  useEffect(() => { const f = () => setHour(lagosHour()), id = setInterval(f, 60000); document.addEventListener('visibilitychange', f); return () => { clearInterval(id); document.removeEventListener('visibilitychange', f); }; }, []);
  return useMemo(() => buddyState(profile, tests, day, hour, extra || {}), [profile, tests, day, hour, extra && extra.challengeFailed]);
}

/* ---------- what he says ----------
   The hello shows once per Lagos day. Each status message also shows once per day, and only when it is news. */
const saidKey = uid => 'stride_buddy_said_' + uid, snapKey = uid => 'stride_buddy_snap_' + uid;
function sayOnce(uid, day, key) {
  const s = lsJson(saidKey(uid), null), keys = s && s.day === day && Array.isArray(s.keys) ? s.keys : [];
  if (keys.includes(key)) return false;
  lsSet(saidKey(uid), JSON.stringify({ day, keys: [...keys, key] })); return true;
}
/* Compares now with the last time he looked, so real changes get a real reaction. Returns a queue of { text, act }. */
export function buddyNews(uid, st, day, firstName, hour = st && st.hour != null ? st.hour : lagosHour()) {
  const out = [], old = lsJson(snapKey(uid), null);
  lsSet(snapKey(uid), JSON.stringify({ streak: st.streak, overall: st.overall, count: st.count }));
  if (sayOnce(uid, day, 'hello')) out.push(buddyGreeting(st, day, firstName, hour));
  if (old && st.streak > old.streak && st.today) { if (sayOnce(uid, day, 'up')) { sayOnce(uid, day, st.key); out.push({ text: st.streak === 1 ? 'New streak started!' : days(st.streak) + ' and counting!', act: 'yay' }); } }
  else if (old && st.streak < old.streak && old.streak > 1) { if (sayOnce(uid, day, 'lost')) out.push({ text: 'We lost our streak…', act: 'slump' }); }
  if (old && old.overall != null && st.overall != null && st.count > old.count && Math.abs(st.overall - old.overall) >= 1) {
    const d = st.overall - old.overall; out.push({ text: d > 0 ? 'Average up ' + d + '%!' : 'Average down ' + -d + '%. We go again', act: d > 0 ? 'hype' : 'slump' });
  }
  if (st.say && sayOnce(uid, day, st.key)) out.push({ text: st.say, act: { lost: 'slump', low: 'slump', 'ch-fail': 'slump', 'risk-now': 'nope', risk: 'shiver', milestone: 'yay', climb: 'hype' }[st.key] || null });
  return out;
}
