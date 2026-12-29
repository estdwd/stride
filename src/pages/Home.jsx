import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Sparkles, Trophy, Atom, Target, Bell, AlarmClock, Medal, Flame, Zap, ArrowRight } from '../icons';
import Mascot from '../components/Mascot';
import { Modal, useUI } from '../ui';
import { effStreak, doneToday, weekDots, ymd, useLagosDay } from '../lib/streak';
import { challengeProgress, startTest, dueMistakes } from '../lib/data';
import { courseKey } from '../lib/subjects';
import { lsGet, lsSet, lsJson, swr, once } from '../lib/swr';
import { useLongPress } from '../lib/longpress';
import { myLevel, weeklyTests, targetInfo } from '../lib/goal';
import { getGoal, accessInfo } from '../lib/goal';
import { seenAnn } from './News';
import { dailyPlan, weeklyChallenge, dailyNotes } from '../lib/content';
import { earn, loadPoints, usePoints } from '../lib/points';
import { useBuddy, buddyNews } from '../lib/buddy';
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
  const scored = rows.filter(r => scoreOf(r) > 0).slice(0, 5);
  const label = (period === 'month' ? 'Last 30 days' : period === 'all' ? 'All time' : 'Last 7 days') + (subj !== 'all' ? ' · ' + subj : '') + (grp === 'course' ? ' · My course' : '');
  return (
    <div className="panel"><div className="panel-head"><h3>Leaderboard</h3><small>{label}</small></div>
      {scored.length ? scored.map((r, i) => (
        <div key={r.id || i} className={'lb-row' + (r.id === uid ? ' me' : '')} style={{ animationDelay: i * 50 + 'ms' }}>
          <span>{i < 3 ? <Medal size={18} style={{ color: ['#F8CB4A', '#C0C0C0', '#CD7F32'][i], verticalAlign: -4 }} /> : (i + 1) + '.'} {r.name || r.display_name || 'Student'}</span>
          <b>{scoreOf(r)}</b></div>))
      : <div className="lb-empty"><span className="lb-txt"><b>No scores yet</b><span>Finish a test to appear here</span></span></div>}
    </div>
  );
}

export default function Home({ user, profile, tests, dyn, cfg, access, available, subjects, go, toast, vignette, readTick, buddyState }) {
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
  const toggle = i => { const next = done.includes(i) ? done.filter(x => x !== i) : [...done, i]; setDone(next); lsSet(planKey(), JSON.stringify(next)); if (!done.includes(i)) { const got = earn(uid, tasks[i].points || 10, 'Plan task done', planKey() + ':' + tasks[i].label); if (got) { toast('+' + got + ' Stride Points'); floatPts(got); if (next.length===tasks.length) confetti(90); } } };
  const weekly = (dyn.challenges || []).find(c => c.type === 'weekly') || weeklyChallenge(), prog = challengeProgress(weekly, tests);
  const chDone = prog >= weekly.target, chClaimed = !!loadPoints(uid).claimed['ch:' + weekly.id + ':' + Math.floor(Date.now() / (7 * 864e5))];
  const claimCh = () => { const got = earn(uid, weekly.points || 100, 'Weekly challenge complete', 'ch:' + weekly.id + ':' + Math.floor(Date.now() / (7 * 864e5))); if(got){confetti(110);floatPts(got);} toast(got ? '+' + got + ' Stride Points — challenge complete!' : 'Already claimed'); };
  const recList = subjects.filter(s => available.includes(s));
  const recSub = recList.length ? recList[Math.floor(Date.now() / 864e5) % recList.length] : null;
  const ai = accessInfo(access), due = dueMistakes(uid, subjects).length, notes = dyn.notes || [];
  const autoNotes = dailyNotes(subjects, 5), seen = seenAnn(), anns = dyn.announcements || [];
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
  const buddy = useBuddy(uid);
  // Buddy: mood follows the streak and overall score; the hello shows once a day, news shows once each
  const buddyApi = useRef(null), sayQ = useRef([]), sayT = useRef(0), [say, setSay] = useState(null);
  const nextSay = () => { const n = sayQ.current.shift(); setSay(n ? { ...n, id: Date.now() } : null); if (!n) { sayT.current = 0; return; } if (n.act && buddyApi.current) buddyApi.current.play(n.act); sayT.current = setTimeout(nextSay, 3200); };
  useEffect(() => {
    const news = buddyNews(uid, buddyState, day, name); if (!news.length) return;
    sayQ.current.push(...news); if (!sayT.current) sayT.current = setTimeout(nextSay, 450);
  }, [buddyState.key, buddyState.streak, buddyState.count, buddyState.overall, day]);
  useEffect(() => () => { clearTimeout(sayT.current); sayT.current = 0; }, []);
  const ti = targetInfo(profile, uid, cfg), lvl = myLevel(tests), wk = weeklyTests(tests);
  const lpTaskIdx = { current: 0 };
  const lpPlan = useLongPress(() => setInfo({ title: 'Plan for the Day', body: 'Three tasks, shuffled fresh every day. Tap one to tick it off.', rows: [['Done', (tasks.length - left) + ' of ' + tasks.length], ['Points', '+' + tasks.reduce((a, t) => a + (t.points || 10), 0) + ' Stride Points if you finish all three']] }));
  const lpTask = useLongPress(() => { const t = tasks[lpTaskIdx.current]; if (t) setInfo({ title: t.label, rows: [['Points', '+' + (t.points || 10) + ' Stride Points'], ['Status', t.done ? 'Done ✓' : 'Not done yet'], ...(t.subject ? [['Subject', t.subject]] : []), ...(t.topic ? [['Topic', t.topic]] : [])], body: 'Small daily reps beat one big cram. Tick it off when you finish.' }); });
  const lpStreak = useLongPress(() => setInfo({ title: 'Day Streak', body: today ? 'Locked in today. Come back tomorrow to keep it alive.' : 'Take a test today to keep your streak alive.', rows: [['Current streak', streak + (streak === 1 ? ' day' : ' days')], ['Today', today ? 'Done ✓' : 'Not yet']] }));
  const lpCh = useLongPress(() => setInfo({ title: 'Weekly challenge', body: weekly.title || 'Finish the target before Sunday.', rows: [['Progress', prog + ' of ' + weekly.target], ['Reward', (weekly.points || 100) + ' Stride Points'], ['Status', chClaimed ? 'Claimed ✓' : chDone ? 'Complete — tap Claim' : 'In progress']] }));
  const lpStudy = useLongPress(() => setInfo({ title: recSub ? 'Study ' + recSub : 'Study', body: 'Recommended for you today. Opens Practice with your subjects.', rows: recSub ? [['Subject', recSub]] : [] }));
  const lpMock = useLongPress(() => setInfo({ title: 'Full mock', body: 'A full timed mock across your first four subjects.', rows: [['Questions', '120'], ['Time', '60 minutes']] }));
  const lpSim = useLongPress(() => setInfo({ title: 'JAMB Simulator', body: 'Simulator by Stride, not affiliated with JAMB. The real UTME shape: 60 Use of English + 40 each for three subjects.', rows: [['Questions', '180'], ['Time', '2 hours'], ['Score', '/400'], ['Access', access.premium ? 'Premium ✓' : 'Premium only']] }));
  const lpCount = useLongPress(() => setInfo({ title: cfg.cfg_exam_name || 'JAMB 2027', rows: [['Days left', days === null ? '—' : String(days)], ['Your level', '≈ ' + lvl + ' / 400'], ...(ti ? [[ti.label, String(ti.score)]] : []), ['Weekly goal', wk + ' of 7 tests']], body: ti ? (lvl >= ti.score ? 'You are at or above the typical cut-off. Keep the reps coming.' : (ti.score - lvl) + ' points to the typical cut-off. Steady daily practice closes that gap.') : 'Set a target course so we can show your cut-off gap.' }));
  const lpNotes = useLongPress(() => setInfo({ title: "Today's notes", body: 'Five fresh notes every day, shuffled for your subjects, with questions under each.', rows: [['Today', String(autoNotes.length + notes.length) + ' notes'], ['First up', (notes[0] || autoNotes[0]).title]] }));
  const [floats,setFloats]=useState([]);
  const floatPts=n=>{const id=Date.now()+Math.random();setFloats(f=>[...f,{id,n}]);setTimeout(()=>setFloats(f=>f.filter(x=>x.id!==id)),1400);};
  const pts = usePoints(uid);
  const overallPct = tests.length ? Math.round(tests.reduce((a,t)=>a+(t.score||0),0) / Math.max(1,tests.reduce((a,t)=>a+(t.total||0),0)) * 100) : 0;
  const perfMonths = [2,1,0].map(back => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth()-back);
    const inMonth = tests.filter(t => { const x = new Date(t.date); return x.getFullYear()===d.getFullYear() && x.getMonth()===d.getMonth(); });
    return { label: d.toLocaleDateString(undefined,{month:'long'}), n: inMonth.length,
      pct: inMonth.length ? Math.round(inMonth.reduce((a,t)=>a+(t.score||0),0)/Math.max(1,inMonth.reduce((a,t)=>a+(t.total||0),0))*100) : 0 }; });
  const study = () => { if (!recSub) return toast('None of your subjects have questions yet.'); go('practice'); toast('Study: ' + recSub); };

  return (
    <>
      <header className="top-header">
        <div className="greet-wrap"><span className="buddy-home"><Mascot colour={buddy.colour} size={68} mood={buddyState.mood} follow interactive enter="soft" api={buddyApi} />{say && <span className="buddy-say" key={say.id} role="status">{say.text}</span>}</span><div><h1 className="greet-name ref-hello" onClick={() => eggTap('floyd', 7, () => { confetti(90); setInfo({ title: EGGS.floyd.title, body: EGGS.floyd.body, mascot: true }); })}>Hello, {name}</h1>
        <p className="ref-progress"><Zap size={13} /> Progress: {overallPct}%</p></div></div>
        <div className="top-actions">
          <button className="round-btn glass-btn" onClick={() => go('ai')} aria-label="AI tutor"><Sparkles size={20} /></button>
          <button className="round-btn glass-btn" onClick={() => anns.length ? setBell(true) : go('announce')} aria-label="Notifications"><Bell size={20} />{anns.some(a => !seen.includes(a.id)) && <span className="badge-dot" />}</button>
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

      {floats.map(f=><span key={f.id} className="pts-float">+{f.n}</span>)}
      <div className="home2 stagger">
        <article className={'home-hero ref-hero' + (tasks.length && !left ? ' all-done' : '')} {...lpPlan}>
          <div className="hh-top"><div><h3>Today's plan</h3><p>{tasks.length ? (tasks.length - left) + ' of ' + tasks.length + ' done' : 'Nothing planned'}</p></div>
            <span className="hh-trophy" aria-hidden="true"><Trophy size={30} /></span></div>
          <ul className="tasks">{!tasks.length && <li>No plan set for today</li>}{tasks.map((t, i) => <li key={i} className={t.done ? 'done' : ''} onClick={() => toggle(i)} {...lpTask} onPointerDown={e => { lpTaskIdx.current = i; lpTask.onPointerDown(e); }}><span className="chk" /><span className="task-label">{shortTask(t.label)}</span></li>)}</ul>
          <div className="ref-hero-foot"><div className="hh-bar"><div style={{ width: (tasks.length ? (tasks.length - left) / tasks.length * 100 : 0) + '%' }} /></div>
            <button type="button" className="ref-arrow" aria-label="Practice" onClick={e => { e.stopPropagation(); go('practice'); }}><ArrowRight size={20} /></button></div>
        </article>

        <div className="home-minis ref-minis">
          <article className="home-mini c-yellow" onClick={() => go('stats')} {...lpStreak}>
            <span className="hm-ic"><Flame size={20} /></span><b>{streak}</b><small>Day streak{today ? ' · locked in ✓' : ''}</small>
            <span className="ref-week">{week.map((d, i) => <i key={i} className={d.on ? 'on' : ''} title={d.label} />)}</span>
          </article>
          <article className="home-mini c-blue" onClick={() => go('profile')}>
            <span className="hm-ic"><Zap size={20} /></span><b>{pts.balance}</b><small>Stride Points</small>
            <span className="ref-mini-sub">{wk} test{wk === 1 ? '' : 's'} this week</span>
          </article>
        </div>

        <article className="card wide c-green ref-challenge" onClick={() => go('stats')} {...lpCh}><div className="badge"><Trophy size={22} /></div>
          <div className="text" style={{flex:1,minWidth:0}}><h3>Weekly challenge</h3>
          <div className="mini-bar" style={{width:'min(220px,100%)'}}><div style={{width: Math.min(100, weekly.target ? prog / weekly.target * 100 : 0) + '%'}} /></div>
          <p className="sub">{prog}/{weekly.target}{chDone && chClaimed ? ' · claimed ✓' : ''}</p></div>
          {chDone && !chClaimed && <button className="rc-go" onClick={e => { e.stopPropagation(); claimCh(); }}>Claim {weekly.points || 100}</button>}
        </article>

        <section className="panel home-perf ref-perf" aria-label="Progress performance">
          <div className="panel-head"><h3>Progress performance</h3><small>last 3 months</small></div>
          {tests.length ? <div className="perf-bars">{perfMonths.map((m, i) => (
            <div className="perf-col" key={m.label + i}>
              <div className="perf-segs">{[0,1,2,3].map(k => <span key={k} className={m.n && k < Math.max(1, Math.round(m.pct / 25)) ? 'on tone' + i : ''} />)}</div>
              <b>{m.label}</b><small>{m.n} test{m.n === 1 ? '' : 's'}{m.n ? ' · ' + m.pct + '%' : ''}</small>
            </div>))}</div>
          : <p className="muted">No tests yet — finish one and your months show up here.</p>}
        </section>

        <div>
          <div className="hc-head"><h3>My subjects</h3></div>
          <article className="hc-card dark" onClick={study} {...lpStudy}><div className="badge"><Atom size={22} /></div>
            <div className="text"><h3>{recSub ? 'Study ' + recSub : 'Study'}</h3><p>Recommended for you today</p></div>
            <span className="hc-arrow"><ArrowRight size={19} /></span></article>
          <article className="hc-card cream" onClick={mock} {...lpMock}><div className="badge"><Target size={22} /></div>
            <div className="text"><h3>Full mock</h3><p>120 questions · 60 minutes</p></div>
            <span className="hc-arrow"><ArrowRight size={19} /></span></article>
          <article className="hc-card orange" onClick={() => ui.openSimulator()} {...lpSim}><div className="badge"><AlarmClock size={22} /></div>
            <div className="text"><h3>JAMB Simulator{access.premium ? '' : ' · Premium'}</h3><p>180 questions · 2 hours · /400</p></div>
            <span className="hc-arrow"><ArrowRight size={19} /></span></article>
        </div>
      </div>

      {days !== null ? (
        <div className="panel goal home-count" style={{ marginTop: 18 }} {...lpCount}>
          <div className="goal-top" style={{ marginBottom: 0 }}>
            {days > 0 ? <div className="goal-days">{days}<small>days to {cfg.cfg_exam_name || 'your exam'}</small></div>
              : <div className="goal-days">{days === 0 ? 'Exam day' : 'Exam passed'}</div>}
            <button className="goal-chip" onClick={() => ui.openGoal()}>{g ? 'Edit target' : 'Set target'}</button>
          </div>
        </div>
      ) : <button className="trial-banner" style={{ marginTop: 18 }} onClick={() => ui.openGoal()}><span className="tb-ic"><Target size={18} /></span><span className="tb-text">Set your JAMB target</span><span className="tb-cta">Set</span></button>}

      <button className="panel home-notes" style={{ marginTop: 18 }} onClick={() => go('notes')} {...lpNotes}>
        <span className="hn-text"><b>Today's notes</b><small>{(notes[0] || autoNotes[0]).title}</small></span>
        <span className="hn-count">{autoNotes.length + notes.length}</span>
      </button>
      <Leaderboard uid={uid} profile={profile} cfg={cfg} />

      {info && <Modal title={info.title} onClose={() => setInfo(null)} actions={[{ label: 'Got it', style: 'primary' }]}>
        {info.body && <p className="muted" style={{lineHeight:1.55}}>{info.body}</p>}
        {(info.rows || []).map(([k, v]) => <div className="info-row" key={k}><span>{k}</span><b>{v}</b></div>)}
      </Modal>}
      {bell && <Modal title="Announcements" onClose={() => setBell(false)} actions={[{ label: 'Got it', style: 'primary' }]}>
        {anns.map(a => <div className="panel" key={a.id}><h3>{a.title}</h3><p className="muted">{a.body || a.message}</p></div>)}</Modal>}
    </>
  );
}
