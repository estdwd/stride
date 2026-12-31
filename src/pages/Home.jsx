import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Sparkles, Trophy, Atom, Target, AlarmClock, BookOpen, Check, Lock, ChevronRight, X, User } from '../icons';
import StreakCard from '../components/StreakCard';
import PlanCard from '../components/PlanCard';
import Mascot, { COLOURS } from '../components/Mascot';
import AiLogo from '../components/AiLogo';
import { Modal, Portal, useUI } from '../ui';
import { effStreak, doneToday, weekDots, ymd, useLagosDay } from '../lib/streak';
import { challengeProgress, startTest, dueMistakes } from '../lib/data';
import { courseKey } from '../lib/subjects';
import { lsGet, lsSet, lsJson, swr, once } from '../lib/swr';
import { useLongPress } from '../lib/longpress';
import { myLevel, weeklyTests, targetInfo } from '../lib/goal';
import { getGoal, accessInfo } from '../lib/goal';
import { dailyPlan, weeklyChallenge, dailyNotes } from '../lib/content';
import { earn, loadPoints } from '../lib/points';
import { useBuddy, buddyNews, buddyGreeting, greetingHeading, SKINS, saveBuddy } from '../lib/buddy';
import { useDev } from '../lib/dev';
import { confetti, eggTap, EGGS } from '../lib/fx';

const shortTask = label => String(label || '')
  .replace(/^Past Qs: (\d+) (\S+) \((.+)\)$/, '$1 $2 Qs · $3')
  .replace(/^Retry wrong (\S+) Qs \((.+)\)$/, 'Retry $1 · $2')
  .replace(/ \((.+)\)$/, ' · $1')
  .replace(/ — 5 key points$/, '')
  .replace(/ out loud$/, '')
  .slice(0, 38);
const planKey = () => 'stride_plan_' + new Date().toLocaleDateString('en-CA');
const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Leaderboard({ uid, profile, cfg }) {
  const period = cfg.cfg_lb_period || 'week', subj = cfg.cfg_lb_subject || 'all', grp = cfg.cfg_lb_group || 'everyone', sig = [period, subj, grp].join('|');
  const [rows, setRows] = useState(() => swr.get(uid, 'lb_' + sig, Infinity) || []);
  useEffect(() => {
    if (swr.get(uid, 'lb_' + sig, 600000) || !navigator.onLine) return;
    once('lb:' + uid + sig, async () => {
      const days = period === 'month' ? 30 : period === 'all' ? 0 : 7;
      let r = await supabase.rpc('leaderboard_v2', { p_days: days, p_subject: subj === 'all' ? null : subj, p_course: grp === 'course' ? courseKey(profile.course) : null });
      if (r.error) r = await supabase.rpc('leaderboard');
      if (r.data) { setRows(r.data); swr.set(uid, 'lb_' + sig, r.data); }
    }).catch(() => {});
  }, [sig]);
  const scoreOf = r => +(r.points ?? r.score ?? r.avg_pct ?? r.avg ?? 0) || 0;
  const all = rows.filter(r => scoreOf(r) > 0), scored = all.slice(0, 3), mine = all.findIndex(r => r.id === uid);
  const label = (period === 'month' ? '30 days' : period === 'all' ? 'All time' : '7 days') + (subj !== 'all' ? ' · ' + subj : '') + (grp === 'course' ? ' · My course' : '');
  const nm = r => r.id === uid ? 'You' : (r.name || r.display_name || 'Student');
  return (
    <section className="lb"><div className="lb-head"><h3>Top students</h3><small>{label}</small></div>
      {scored.length ? <>
        <ol className="podium">{scored.map((r, i) => (
          <li key={r.id || i} className={'p' + (i + 1) + (r.id === uid ? ' me' : '')}>
            <span className="pd-ava" aria-hidden="true">{String(r.name || r.display_name || 'S').slice(0, 1).toUpperCase()}</span>
            <b>{nm(r)}</b><small>{scoreOf(r)}</small><span className="pd-step">{i + 1}</span>
          </li>))}</ol>
        {mine > 2 && <div className="pd-you"><span>{mine + 1}</span><b>You</b><small>{scoreOf(all[mine])}</small></div>}
      </> : <p className="lb-none">Finish a test to join.</p>}
    </section>
  );
}



export default function Home({ user, profile, tests, dyn, cfg, access, available, subjects, go, toast, vignette, readTick, buddyState }) {
  const ui = useUI(), uid = user.id;
  const [done, setDone] = useState(() => lsJson(planKey(), [])), [resume, setResume] = useState(() => lsJson('stride_test_resume', null)), [armed, setArmed] = useState(false);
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

  const hour = buddyState && buddyState.hour != null ? buddyState.hour : new Date().getHours();
  const rawName = (profile && profile.name) || (user && user.email ? user.email.split('@')[0] : '') || 'there';
  const name = String(rawName).trim().split(/\s+/)[0].replace(/[^\p{L}\p{N}'-]/gu, '') || 'there';
  const auto = dailyPlan(subjects).tasks;
  const tasks = [...(dyn.planItems || []).map(label => ({ label, points: 10 })), ...auto].slice(0, 3).map((t, i) => ({ ...t, done: done.includes(i) })), left = tasks.filter(t => !t.done).length;
  const toggle = i => { const next = done.includes(i) ? done.filter(x => x !== i) : [...done, i]; setDone(next); lsSet(planKey(), JSON.stringify(next)); if (!done.includes(i)) { const got = earn(uid, tasks[i].points || 10, 'Plan task done', planKey() + ':' + tasks[i].label); if (got) { toast('+' + got + ' Stride Points'); floatPts(got); if (next.length===tasks.length) confetti(90); } } };
  const weekly = (dyn.challenges || []).find(c => c.type === 'weekly') || weeklyChallenge(), prog = challengeProgress(weekly, tests);
  const chDone = prog >= weekly.target, chClaimed = !!loadPoints(uid).claimed['ch:' + weekly.id + ':' + Math.floor(Date.now() / (7 * 864e5))];
  const claimCh = () => { const got = earn(uid, weekly.points || 100, 'Weekly challenge complete', 'ch:' + weekly.id + ':' + Math.floor(Date.now() / (7 * 864e5))); if(got){confetti(110);floatPts(got);} toast(got ? '+' + got + ' Stride Points — challenge complete!' : 'Already claimed'); };
  const recList = subjects.filter(s => available.includes(s));
  const recSub = recList.length ? recList[Math.floor(Date.now() / 864e5) % recList.length] : null;
  const ai = accessInfo(access), due = dueMistakes(uid, subjects).length, notes = dyn.notes || [];
  const autoNotes = dailyNotes(subjects, 5);
  const g = getGoal(profile, uid), exam = cfg.cfg_exam_date;
  let days = null; if (exam) { const d = new Date(exam + 'T00:00:00'); if (!isNaN(d)) days = Math.ceil((d - new Date().setHours(0, 0, 0, 0)) / 864e5); }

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
  const [info, setInfo] = useState(null);
  const buddy = useBuddy(uid); const dev = useDev(uid, profile);
  // Buddy: mood follows the streak and overall score; the hello shows once a day, news shows once each
  const buddyApi = useRef(null), sayQ = useRef([]), sayT = useRef(0), greetSeed = useRef(0), [say, setSay] = useState(null);
  const showNextSay = () => {
    clearTimeout(sayT.current); sayT.current = 0;
    const n = sayQ.current.shift();
    setSay(n ? { ...n, id: Date.now() + Math.random() } : null);
    if (!n) return;
    if (n.act && buddyApi.current) buddyApi.current.play(n.act);
    sayT.current = setTimeout(showNextSay, 3800);
  };
  useEffect(() => {
    const news = buddyNews(uid, buddyState, day, name, hour); if (!news.length) return;
    sayQ.current.push(...news);
    if (!sayT.current) sayT.current = setTimeout(showNextSay, 450);
  }, [uid, buddyState.key, buddyState.streak, buddyState.count, buddyState.overall, day, name, hour]);
  useEffect(() => () => { clearTimeout(sayT.current); sayT.current = 0; sayQ.current = []; }, []);
  const dismissSay = () => showNextSay();
  const tapBuddy = () => {
    greetSeed.current += 1;
    sayQ.current = [buddyGreeting(buddyState, day, name, hour, greetSeed.current)];
    showNextSay();
  };
  const ti = targetInfo(profile, uid, cfg), lvl = myLevel(tests), wk = weeklyTests(tests);
  const [planOpen, setPlanOpen] = useState(false);
  const [buddyOpen, setBuddyOpen] = useState(false);
  const sheetBuddy = useRef(null);
  const lpBuddy = useLongPress(() => setBuddyOpen(true), 450);
  const lpStreak = useLongPress(() => setInfo({ title: 'Day Streak', body: today ? 'Locked in today. Come back tomorrow to keep it alive.' : 'Take a test today to keep your streak alive.', rows: [['Current streak', streak + (streak === 1 ? ' day' : ' days')], ['Today', today ? 'Done ✓' : 'Not yet']] }));
  const lpCh = useLongPress(() => setInfo({ title: 'Weekly challenge', body: weekly.title || 'Finish the target before Sunday.', rows: [['Progress', prog + ' of ' + weekly.target], ['Reward', (weekly.points || 100) + ' Stride Points'], ['Status', chClaimed ? 'Claimed ✓' : chDone ? 'Complete — tap Claim' : 'In progress']] }));
  const lpStudy = useLongPress(() => setInfo({ title: recSub ? 'Study ' + recSub : 'Study', body: 'Recommended for you today. Opens Practice with your subjects.', rows: recSub ? [['Subject', recSub]] : [] }));
  const lpMock = useLongPress(() => setInfo({ title: 'Full mock', body: 'A full timed mock across your first four subjects.', rows: [['Questions', '120'], ['Time', '60 minutes']] }));
  const lpSim = useLongPress(() => setInfo({ title: 'JAMB Simulator', body: 'Simulator by Stride, not affiliated with JAMB. The real UTME shape: 60 Use of English + 40 each for three subjects.', rows: [['Questions', '180'], ['Time', '2 hours'], ['Score', '/400'], ['Access', access.premium ? 'Premium ✓' : 'Premium only']] }));
  const lpCount = useLongPress(() => setInfo({ title: cfg.cfg_exam_name || 'JAMB 2027', rows: [['Days left', days === null ? '—' : String(days)], ['Your level', '≈ ' + lvl + ' / 400'], ...(ti ? [[ti.label, String(ti.score)]] : []), ['Weekly goal', wk + ' of 7 tests']], body: ti ? (lvl >= ti.score ? 'You are at or above the typical cut-off. Keep the reps coming.' : (ti.score - lvl) + ' points to the typical cut-off. Steady daily practice closes that gap.') : 'Set a target course so we can show your cut-off gap.' }));
  const lpNotes = useLongPress(() => setInfo({ title: "Today's notes", body: 'Five fresh notes every day, shuffled for your subjects, with questions under each.', rows: [['Today', String(autoNotes.length + notes.length) + ' notes'], ['First up', (notes[0] || autoNotes[0]).title]] }));
  const [floats,setFloats]=useState([]);
  const floatPts=n=>{const id=Date.now()+Math.random();setFloats(f=>[...f,{id,n}]);setTimeout(()=>setFloats(f=>f.filter(x=>x.id!==id)),1400);};
  const study = () => { if (!recSub) return toast('None of your subjects have questions yet.'); go('practice'); toast('Study: ' + recSub); };

  const trial = ai.show && !ai.cls && access.has_access;
  const chip = trial ? ai.text.replace('Free trial · ', '').replace('Free trial active', 'Free trial') : '';

  return (
    <div className="hm">
      <header className="hm-head">
        <span className="buddy-home" title="Tap Buddy for a greeting · hold for his page" onClick={tapBuddy} {...lpBuddy}><Mascot colour={buddy.colour} size={52} mood={buddyState.mood} follow interactive enter="soft" api={buddyApi} label="Your Stride Buddy. Tap to play, hold to open his page" /></span>
        <div className="hm-who">
          <h1 onClick={() => eggTap('floyd', 7, () => { confetti(90); setInfo({ title: EGGS.floyd.title, body: EGGS.floyd.body, mascot: true }); })}>{greetingHeading(hour, name)}</h1>
          {say ? <span className="buddy-say" key={say.id} role="status" aria-live="polite"><span>{say.text}</span><button type="button" className="buddy-say-x" aria-label="Dismiss Buddy message" onClick={dismissSay}><X size={12} strokeWidth={3} /></button></span>
            : trial && <button className="hm-trial" onClick={() => ui.openUpgrade()}>{chip}<b>Upgrade</b></button>}
        </div>
        <button className="round-btn hm-spark" onClick={() => go('ai')} aria-label="AI tutor" title="AI tutor"><AiLogo size={30} /></button>
        <button className="hm-profile" onClick={() => go('profile')} aria-label={'Open profile for ' + name} title="Profile">
          <span className="hm-avatar" aria-hidden="true"><User size={21} strokeWidth={2.4} /></span>
        </button>
      </header>

      {ai.show && !trial && <button className={'trial-banner ' + ai.cls} onClick={() => ui.openUpgrade()}><span className="tb-ic"><Sparkles size={18} /></span><span className="tb-text">{ai.text}</span><span className="tb-cta">{ai.cta}</span></button>}

      {rOk && (() => {
        const total = resume.questions.length, n = Object.keys(resume.answers || {}).length, p = total ? Math.round(n / total * 100) : 0, r = resume.cfg;
        const label = r.retry ? 'Retry' : ({ mock: 'Mock test', timed: 'Timed test' }[r.mode] || 'Practice');
        let lf = ''; if (resume.endsAt && resume.endsAt > 1e12) { const m = Math.round((resume.endsAt - Date.now()) / 60000); lf = m > 0 ? ' · ' + m + ' min left' : ' · time is up'; }
        return <div className="resume-card"><div className="rc-ring" aria-label={p + '% answered'}><svg viewBox="0 0 44 44" aria-hidden="true"><circle className="rc-track" cx="22" cy="22" r="19" /><circle className="rc-prog" cx="22" cy="22" r="19" strokeDasharray={(p * 1.194) + ' 119.4'} /></svg><span>{p}%</span></div><div className="rc-body"><b>{label} in progress</b><small>{n} of {total} answered{lf}</small></div>
          <button className="rc-go" onClick={() => { lsSet('stride_test_config', JSON.stringify(r)); window.dispatchEvent(new CustomEvent('stride-start-test', { detail: r })); }}>Resume</button>
          <button className="rc-x" aria-label="Discard" onClick={() => { if (!armed) { setArmed(true); toast('Tap again to discard this test.'); setTimeout(() => setArmed(false), 3000); return; } try { localStorage.removeItem('stride_test_resume'); } catch {} setResume(null); }}>✕</button></div>;
      })()}

      {due > 0 && <button className="trial-banner due" onClick={() => { if (!ui.requireAccess()) return; startTest({ retry: true, dueOnly: true, mode: 'practice', subjects: ['Mistakes'], year: 'all', count: 20 }); }}><span className="tb-ic"><AlarmClock size={18} /></span><span className="tb-text">{due} question{due === 1 ? '' : 's'} due for review</span><span className="tb-cta">Review</span></button>}

      {floats.map(f => <span key={f.id} className="pts-float">+{f.n}</span>)}
      {dev && <div className="dev-bar"><b>Dev mode</b>
        <button onClick={() => { const all = tasks.map((_, i) => i); setDone(all); lsSet(planKey(), JSON.stringify(all)); toast('Dev: plan complete'); }}>Complete plan</button>
        <button onClick={() => { earn(uid, weekly.points || 100, 'Dev: weekly challenge', 'ch:' + weekly.id + ':' + Math.floor(Date.now() / (7 * 864e5))); toast('Dev: challenge claimed'); }}>Complete challenge</button>
      </div>}

      <div className="hm-cols">
        <div className="hm-main">
          <StreakCard streak={streak} today={today} week={week} celebrate={celebrate} onKeep={() => go('practice')} {...lpStreak} />
          <PlanCard total={tasks.length} doneCount={tasks.length - left} onOpen={() => setPlanOpen(true)} />
          <nav className="hm-tiles" aria-label="Practice">
            <button className="tile t-study" onClick={study} {...lpStudy}><span className="tile-ic"><Atom size={22} /></span><b>Study</b><small>{recSub || 'No subject'}</small></button>
            <button className="tile t-mock" onClick={mock} {...lpMock}><span className="tile-ic"><Target size={22} /></span><b>Full mock</b><small>120 Qs</small></button>
            <button className="tile t-sim" onClick={() => ui.openSimulator()} {...lpSim}><span className="tile-ic"><AlarmClock size={22} /></span><b>Simulator</b><small>{access.premium ? '/400' : <><Lock size={11} /> Premium</>}</small></button>
            <button className="tile t-notes" onClick={() => go('notes')} {...lpNotes}><span className="tile-ic"><BookOpen size={22} /></span><b>Notes</b><small>{autoNotes.length + notes.length} today</small></button>
          </nav>
        </div>

        <aside className="hm-side">
          {days !== null ? (
            <section className="count" {...lpCount}>
              <span className="count-n">{days > 0 ? days : days === 0 ? '0' : '✓'}</span>
              <span className="count-t"><b>{days > 0 ? 'days left' : days === 0 ? 'Exam day' : 'Exam passed'}</b><small>{cfg.cfg_exam_name || 'Your exam'}</small></span>
              <button className="count-goal" onClick={() => ui.openGoal()}><Target size={15} />{g ? 'Target' : 'Set target'}</button>
            </section>
          ) : <button className="count empty" onClick={() => ui.openGoal()}><Target size={20} /><b>Set your JAMB target</b><ChevronRight size={18} /></button>}

          <section className={'wk' + (chDone ? ' full' : '')} {...lpCh}>
            <button className="wk-hit" onClick={() => go('stats')} aria-label={`Weekly challenge, ${prog} of ${weekly.target}`} />
            <span className="wk-ic" aria-hidden="true"><Trophy size={20} /></span>
            <span className="wk-body"><b>Weekly challenge</b><span className="wk-bar"><i style={{ transform: `scaleX(${Math.min(1, weekly.target ? prog / weekly.target : 0)})` }} /></span></span>
            {chDone && !chClaimed ? <button className="wk-claim" onClick={claimCh}>Claim {weekly.points || 100}</button>
              : <span className="wk-n">{chClaimed ? <Check size={18} strokeWidth={3} /> : <>{prog}<small>/{weekly.target}</small></>}</span>}
          </section>

          <Leaderboard uid={uid} profile={profile} cfg={cfg} />
        </aside>
      </div>


      {buddyOpen && <Portal>
        <div className="buddy-sheet" role="dialog" aria-modal="true" aria-label="Your Stride Buddy">
          <button className="round-btn glass-btn buddy-sheet-x" onClick={() => setBuddyOpen(false)} aria-label="Close Buddy page"><X size={20} /></button>
          <p className="eyebrow">Your Buddy</p>
          <h2 className="buddy-sheet-mood">Feeling {buddyState.mood}</h2>
          <div className="buddy-sheet-stage">
            <Mascot colour={buddy.colour} size={210} mood={buddyState.mood} follow interactive enter api={sheetBuddy} />
          </div>
          <p className="buddy-sheet-line">{buddyState.line}</p>
          <div className="buddy-sheet-why">
            <div><span>Streak</span><b>{streak} {streak === 1 ? 'day' : 'days'}{today ? ' · done today ✓' : ' · not yet today'}</b></div>
            <div><span>Average score</span><b>{buddyState.overall == null ? 'No tests yet' : buddyState.overall + '% over ' + buddyState.count + ' tests'}</b></div>
            <div><span>Weekly challenge</span><b>{prog} of {weekly.target}{chClaimed ? ' · claimed ✓' : chDone ? ' · complete — claim it' : ''}</b></div>
          </div>
          <div className="buddy-sheet-play">
            {[['hop', 'Hop'], ['yay', 'Yay'], ['flip', 'Flip'], ['love', 'Love'], ['laugh', 'Laugh']].map(([act, label]) => (
              <button key={act} type="button" onClick={() => sheetBuddy.current && sheetBuddy.current.play(act)}>{label}</button>))}
          </div>
          <h3 className="buddy-sec">Colour</h3>
          <div className="buddy-swatches" role="group" aria-label="Buddy colour">{SKINS.map(sk => (
            <button key={sk.id} type="button" className={'buddy-swatch' + (buddy.colour === sk.id ? ' on' : '')}
              onClick={() => { saveBuddy(uid, { colour: sk.id }); sheetBuddy.current && sheetBuddy.current.play('flip'); }}
              aria-label={sk.name} aria-pressed={buddy.colour === sk.id}>
              <span style={{ background: COLOURS[sk.id][1] }} /><small>{sk.name}</small></button>))}
          </div>
          <p className="buddy-hint">Tap, double tap, hold, rub or flick him. Colour only — no items.</p>
        </div>
      </Portal>}
      {planOpen && <Modal title="Today's plan" onClose={() => setPlanOpen(false)} actions={[{ label: 'Close', style: 'primary' }]}>
        {!tasks.length && <p className="muted">No plan set for today.</p>}
        <ul className="ps-list">{tasks.map((t, i) => <li key={i} style={{ animationDelay: 60 + i * 60 + 'ms' }}>
          <button type="button" role="checkbox" aria-checked={t.done} className={'ps-row' + (t.done ? ' done' : '')} onClick={() => toggle(i)}>
            <span className="ps-chk" aria-hidden="true">{t.done && <Check size={15} strokeWidth={3.5} />}</span>
            <span className="ps-label">{shortTask(t.label)}</span>
            <span className="ps-pts">+{t.points || 10}</span>
          </button></li>)}</ul>
      </Modal>}
      {info && <Modal title={info.title} onClose={() => setInfo(null)} actions={[{ label: 'Got it', style: 'primary' }]}>
        {info.body && <p className="muted" style={{lineHeight:1.55}}>{info.body}</p>}
        {(info.rows || []).map(([k, v]) => <div className="info-row" key={k}><span>{k}</span><b>{v}</b></div>)}
      </Modal>}
    </div>
  );
}
