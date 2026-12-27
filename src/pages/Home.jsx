import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Sparkles, Trophy, Atom, Target, Bell, AlarmClock, Medal } from '../icons';
import StreakCard from '../components/StreakCard';
import { Modal, useUI } from '../ui';
import { effStreak, doneToday, weekDots, ymd, useLagosDay } from '../lib/streak';
import { challengeProgress, startTest, dueMistakes } from '../lib/data';
import { courseKey } from '../lib/subjects';
import { lsGet, lsSet, lsJson, swr } from '../lib/swr';
import { targetInfo, getGoal, myLevel, weeklyTests, accessInfo } from '../lib/goal';
import { noteRead } from './Notes';
import { seenAnn } from './News';
import { dailyPlan, weeklyChallenge, dailyNotes } from '../lib/content';
import { earn, loadPoints } from '../lib/points';

const planKey = () => 'stride_plan_' + new Date().toLocaleDateString('en-CA');
const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Leaderboard({ uid, profile, cfg }) {
  const period = cfg.cfg_lb_period || 'week', subj = cfg.cfg_lb_subject || 'all', grp = cfg.cfg_lb_group || 'everyone', sig = [period, subj, grp].join('|');
  const [rows, setRows] = useState(() => swr.get(uid, 'lb_' + sig, Infinity) || []);
  useEffect(() => {
    if (swr.get(uid, 'lb_' + sig, 300000) || !navigator.onLine) return;
    (async () => {
      const days = period === 'month' ? 30 : period === 'all' ? 0 : 7;
      let r = await supabase.rpc('leaderboard_v2', { p_days: days, p_subject: subj === 'all' ? null : subj, p_course: grp === 'course' ? courseKey(profile.course) : null });
      if (r.error) r = await supabase.rpc('leaderboard');
      if (r.data) { setRows(r.data); swr.set(uid, 'lb_' + sig, r.data); }
    })().catch(() => {});
  }, [sig]);
  if (!rows.length) return null;
  const label = (period === 'month' ? 'Last 30 days' : period === 'all' ? 'All time' : 'Last 7 days') + (subj !== 'all' ? ' · ' + subj : '') + (grp === 'course' ? ' · My course' : '');
  return (
    <div className="panel"><div className="panel-head"><h3>{cfg.cfg_lb_title || 'Leaderboard'}</h3><small>{label}</small></div>
      {rows.slice(0, 5).map((r, i) => (
        <div key={r.id || i} className={'lb-row' + (r.id === uid ? ' me' : '')} style={{ animationDelay: i * 50 + 'ms' }}>
          <span>{i < 3 ? <Medal size={18} style={{ color: ['#F8CB4A', '#C0C0C0', '#CD7F32'][i], verticalAlign: -4 }} /> : (i + 1) + '.'} {r.name || r.display_name || 'Student'}</span>
          <b>{r.score != null ? r.score : r.points != null ? r.points : r.avg != null ? r.avg + '%' : ''}</b></div>))}
    </div>
  );
}

export default function Home({ user, profile, tests, dyn, cfg, access, available, subjects, go, toast, vignette, readTick }) {
  const ui = useUI(), uid = user.id;
  const [done, setDone] = useState(() => lsJson(planKey(), [])), [bell, setBell] = useState(false), [resume, setResume] = useState(() => lsJson('stride_test_resume', null)), [armed, setArmed] = useState(false);
  const day = useLagosDay(), streak = effStreak(profile, day), today = doneToday(profile, day), week = useMemo(() => weekDots(profile, day), [profile, day]);
  useEffect(() => { setDone(lsJson(planKey(), [])); }, [day]);   // new day while the app is open: start the plan with fresh ticks

  const [celebrate, setCelebrate] = useState(0);
  useEffect(() => {
    const seenKey = 'stride_streak_seen_' + uid, flag = lsGet('stride_streak_pop');
    if (flag) { try { localStorage.removeItem('stride_streak_pop'); } catch {} }
    const seen = +lsGet(seenKey, '0') || 0;
    if (today && (flag || streak > seen) && !reduced()) setCelebrate(c => c + 1);
    lsSet(seenKey, String(streak));
    const gk = 'stride_glow_day_' + uid, t = ymd(new Date());
    if (today && lsGet(gk) !== t) { lsSet(gk, t); if (!reduced()) vignette(); }
  }, [streak, today, uid]);

  const h = new Date().getHours(), name = (profile.name || user.email.split('@')[0]).split(' ')[0];
  const auto = dailyPlan(subjects).tasks;
  const tasks = [...(dyn.planItems || []).map(label => ({ label, points: 10 })), ...auto].slice(0, 3).map((t, i) => ({ ...t, done: done.includes(i) })), left = tasks.filter(t => !t.done).length;
  const toggle = i => { const next = done.includes(i) ? done.filter(x => x !== i) : [...done, i]; setDone(next); lsSet(planKey(), JSON.stringify(next)); if (!done.includes(i)) { const got = earn(uid, tasks[i].points || 10, 'Plan task done', planKey() + ':' + tasks[i].label); if (got) toast('+' + got + ' Stride Points'); } };
  const weekly = (dyn.challenges || []).find(c => c.type === 'weekly') || weeklyChallenge(), prog = challengeProgress(weekly, tests);
  const chDone = prog >= weekly.target, chClaimed = !!loadPoints(uid).claimed['ch:' + weekly.id + ':' + Math.floor(Date.now() / (7 * 864e5))];
  const claimCh = () => { const got = earn(uid, weekly.points || 100, 'Weekly challenge complete', 'ch:' + weekly.id + ':' + Math.floor(Date.now() / (7 * 864e5))); toast(got ? '+' + got + ' Stride Points — challenge complete!' : 'Already claimed'); };
  const recList = subjects.filter(s => available.includes(s));
  const recSub = recList.length ? recList[Math.floor(Date.now() / 864e5) % recList.length] : null;
  const ai = accessInfo(access), due = dueMistakes(uid, subjects).length, notes = dyn.notes || [];
  const unread = notes.filter(n => !noteRead(n.id)).length, autoNotes = dailyNotes(subjects, 5), seen = seenAnn(), anns = dyn.announcements || [];
  const ti = targetInfo(profile, uid, cfg), g = getGoal(profile, uid), wk = +cfg.cfg_weekly_goal || 0, exam = cfg.cfg_exam_date;
  let days = null; if (exam) { const d = new Date(exam + 'T00:00:00'); if (!isNaN(d)) days = Math.ceil((d - new Date().setHours(0, 0, 0, 0)) / 864e5); }
  const lvl = myLevel(tests);

  const rOk = resume && resume.uid === uid && Date.now() - resume.ts < 864e5 && resume.questions;
  function mock() {
    const core = subjects.slice(0, 4);
    if (core.length < 4) return toast('Your course needs at least 4 subjects for a mock.');
    const miss = core.filter(s => !available.includes(s));
    if (!available.length) return toast('Questions are still loading. Try again in a moment.');
    if (miss.length) return toast(miss.join(', ') + ' has no questions yet. Change your subjects in Profile.');
    if (!ui.requireAccess()) return;
    startTest({ subjects: core, year: 'all', count: 120, difficulty: 'medium', mode: 'mock', time: 60 });
  }
  const study = () => { if (!recSub) return toast('None of your subjects have questions yet.'); go('practice'); toast('Study: ' + recSub); };

  return (
    <>
      <header className="top-header">
        <div style={{ minWidth: 0 }}>
          <p className="eyebrow">{h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}</p>
          <h1 className="greet-name">{name}</h1>
          <p className="greet-sub">{!tasks.length ? 'Nothing planned for today yet.' : left === 0 ? 'All done for today, nice work.' : left + ' tasks left to close out today.'}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="round-btn glass-btn" onClick={() => go('ai')} aria-label="AI tutor"><Sparkles size={20} /></button>
          {anns.length > 0 && <button className="round-btn glass-btn" onClick={() => setBell(true)} aria-label="Announcements"><Bell size={20} />{anns.some(a => !seen.includes(a.id)) && <span className="badge-dot" />}</button>}
          <button className="round-btn glass-btn" onClick={() => go('profile')} aria-label="Open profile"><span className="dots"><i /><i /><i /><i /></span></button>
        </div>
      </header>

      {ai.show && <button className={'trial-banner ' + ai.cls} onClick={() => ui.openUpgrade()}><span className="tb-ic"><Sparkles size={18} /></span><span className="tb-text">{ai.text}</span><span className="tb-cta">{ai.cta}</span></button>}

      {rOk && (() => {
        const total = resume.questions.length, n = Object.keys(resume.answers || {}).length, p = total ? Math.round(n / total * 100) : 0, r = resume.cfg;
        const label = r.retry ? 'Retry' : ({ mock: 'Mock test', timed: 'Timed test' }[r.mode] || 'Practice');
        let lf = ''; if (resume.endsAt && resume.endsAt > 1e12) { const m = Math.round((resume.endsAt - Date.now()) / 60000); lf = m > 0 ? ' · ' + m + ' min left' : ' · time is up'; }
        return <div className="resume-card"><div className="rc-ring" style={{ '--p': p }}><span>{p}%</span></div><div className="rc-body"><b>{label} in progress</b><small>{n} of {total} answered{lf}</small></div>
          <button className="rc-go" onClick={() => { lsSet('stride_test_config', JSON.stringify(r)); window.dispatchEvent(new CustomEvent('stride-start-test', { detail: r })); }}>Resume</button>
          <button className="rc-x" aria-label="Discard" onClick={() => { if (!armed) { setArmed(true); toast('Tap again to discard this test.'); setTimeout(() => setArmed(false), 3000); return; } try { localStorage.removeItem('stride_test_resume'); } catch {} setResume(null); }}>✕</button></div>;
      })()}

      {due > 0 && <button className="trial-banner due" onClick={() => { if (!ui.requireAccess()) return; startTest({ retry: true, dueOnly: true, mode: 'practice', subjects: ['Mistakes'], year: 'all', count: 20 }); }}><span className="tb-ic"><AlarmClock size={18} /></span><span className="tb-text">{due} question{due === 1 ? '' : 's'} due for review</span><span className="tb-cta">Review</span></button>}

      <div className="grid">
        <article className={'card tall c-orange' + (tasks.length && !left ? ' all-done' : '')}>
          <div className="card-head"><div><h3>Plan for the Day</h3><p className="sub">{tasks.length ? tasks.length - left + ' of ' + tasks.length + ' done' : 'Nothing planned'}</p></div></div>
          <ul className="tasks">{!tasks.length && <li>No plan set for today</li>}{tasks.map((t, i) => <li key={i} className={t.done ? 'done' : ''} onClick={() => toggle(i)}><span className="chk" /><span className="task-label">{t.label}</span></li>)}</ul>
        </article>
        <StreakCard streak={streak} today={today} week={week} celebrate={celebrate} />
        <article className="card wide c-blue" onClick={() => go('stats')}>
          <div className="badge"><Trophy size={22} /></div>
          <div className="text"><p className="eyebrow-dark">{prog + ' of ' + weekly.target + ' done · ' + (weekly.points || 100) + ' pts'}</p><h3>Weekly Challenge</h3><p className="sub" style={{color:'inherit',opacity:.75}}>{weekly.title}</p><div className="mini-bar"><div style={{ width: Math.min(100, Math.round(prog / weekly.target * 100)) + '%' }} /></div>
          {chDone && !chClaimed && <button className="rc-go" style={{marginTop:10}} onClick={e => { e.stopPropagation(); claimCh(); }}>Claim {weekly.points || 100} points</button>}
          {chDone && chClaimed && <p className="sub" style={{color:'inherit'}}>Claimed ✓</p>}</div>
        </article>
        <article className="card wide c-cream" onClick={study}><div className="badge"><Atom size={22} /></div><div className="text"><p className="eyebrow-dark">Recommended for you</p><h3>{recSub ? 'Study: ' + recSub : 'Loading…'}</h3></div></article>
        <article className="card wide c-green" onClick={mock}><div className="badge"><Target size={22} /></div><div className="text"><p className="eyebrow-dark">120 Qs &bull; 60 Mins</p><h3>Take a Full Mock</h3></div></article>
        <article className="card wide c-orange" onClick={() => ui.openSimulator()}><div className="badge"><AlarmClock size={22} /></div><div className="text"><p className="eyebrow-dark">180 Qs &bull; 2 Hours &bull; /400{access.premium ? '' : ' &bull; Premium'}</p><h3>JAMB Simulator</h3></div></article>
      </div>

      {(days !== null || ti || wk) ? (
        <div className="panel goal" style={{ marginTop: 16 }}>
          <div className="goal-top">{days === null ? <h3>Your goals</h3> : days > 0 ? <div className="goal-days">{days}<small>day{days === 1 ? '' : 's'} to {cfg.cfg_exam_name || 'your exam'}</small></div> : <div className="goal-days">{days === 0 ? 'Exam day' : 'Exam passed'}</div>}
            <button className="goal-chip" onClick={() => ui.openGoal()}>{g ? 'Edit target' : 'Set target'}</button></div>
          {ti && <div className="goal-row"><div className="gl"><span>Level ≈ {lvl} / 400</span><span>{ti.label}: {ti.score}</span></div><div className="gbar blue"><div style={{ width: Math.min(100, Math.round(lvl / ti.score * 100)) + '%' }} /></div></div>}
          {wk > 0 && (() => { const n = weeklyTests(tests); return <div className="goal-row"><div className="gl"><span>Weekly goal</span><span>{Math.min(n, wk)} of {wk} tests{n >= wk ? ' · done' : ''}</span></div><div className="gbar"><div style={{ width: Math.min(100, Math.round(n / wk * 100)) + '%' }} /></div></div>; })()}
        </div>
      ) : <button className="trial-banner" style={{ marginTop: 16 }} onClick={() => ui.openGoal()}><span className="tb-ic"><Target size={18} /></span><span className="tb-text">Set your JAMB target</span><span className="tb-cta">Set</span></button>}

      <div className="panel" style={{ marginTop: 16 }}>
        <><p className="eyebrow">Read for today · new notes daily</p><h3>{(notes[0] || autoNotes[0]).title}</h3><p className="muted small">{autoNotes.length + notes.length} notes today{unread ? ' · ' + unread + ' unread' : ''}</p><button className="start-btn" onClick={() => go('notes')}>Open notes</button></>
      </div>
      <Leaderboard uid={uid} profile={profile} cfg={cfg} />

      {bell && <Modal title="Announcements" onClose={() => setBell(false)} actions={[{ label: 'Got it', style: 'primary' }]}>
        {anns.map(a => <div className="panel" key={a.id}><h3>{a.title}</h3><p className="muted">{a.body || a.message}</p></div>)}</Modal>}
    </>
  );
}
