import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Sparkles, Trophy, Atom, Target, Bell, AlarmClock, Medal, Search, X, BarChart2, Megaphone, BookOpen, LayoutGrid, User, ChevronRight } from '../icons';
import StreakCard from '../components/StreakCard';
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
import { dailyPlan, weeklyChallenge, dailyNotes, TOPICS, noteAsDyn } from '../lib/content';
import { earn, loadPoints } from '../lib/points';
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

/* v17.28 search: subjects, note topics, today's plan and pages, all local —
   no database call, results as you type, tap goes straight there. */
const normQ = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function HomeSearch({ subjects, available, todayNotes, tasks, go, toast, openSimulator }) {
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [hi, setHi] = useState(0);
  const boxRef = useRef(null), inputRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = e => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const pages = [
    { kind: 'Page', title: 'Practice', sub: 'Questions by subject and year', Icon: LayoutGrid, keys: 'practice questions test drill past', act: () => go('practice') },
    { kind: 'Page', title: 'Notes', sub: "Today's 5 long notes", Icon: BookOpen, keys: 'notes read study topics', act: () => go('notes') },
    { kind: 'Page', title: 'Stats', sub: 'Scores, streak and weak areas', Icon: BarChart2, keys: 'stats scores progress streak leaderboard average', act: () => go('stats') },
    { kind: 'Page', title: 'News', sub: 'Announcements', Icon: Megaphone, keys: 'news announcements updates', act: () => go('announce') },
    { kind: 'Page', title: 'Profile', sub: 'Points, badges, Buddy colour', Icon: User, keys: 'profile points badges buddy colour settings appearance', act: () => go('profile') },
    { kind: 'Page', title: 'JAMB Simulator', sub: '180 questions · 2 hours · /400', Icon: AlarmClock, keys: 'simulator jamb mock exam utme cbt', act: openSimulator },
    { kind: 'Page', title: 'AI tutor', sub: 'Ask anything, get corrected', Icon: Sparkles, keys: 'ai tutor help explain chat', act: () => go('ai') }
  ];
  const openNote = note => { lsSet('stride_search_note', JSON.stringify(note)); go('notes'); };
  const results = useMemo(() => {
    const query = normQ(q);
    if (!query) return [];
    const words = query.split(' ');
    const score = text => {
      const t = normQ(text);
      if (!words.every(w => t.includes(w))) return -1;
      return (t.startsWith(query) ? 4 : 0) + (t.includes(' ' + query) ? 2 : 0) + words.reduce((a, w) => a + (t.startsWith(w) ? 1 : 0), 0);
    };
    const out = [];
    const subjNames = [...new Set([...subjects, ...available])];
    subjNames.forEach(s => {
      const sc = score(s + ' practice questions');
      if (sc >= 0 && score(s) >= 0) out.push({ sc: sc + 3, kind: 'Practice', title: s, sub: 'Practice ' + s + ' questions', Icon: LayoutGrid,
        act: () => { lsSet('stride_practice_subject', s); go('practice'); } });
    });
    todayNotes.forEach(n => {
      const sc = score(n.title + ' ' + (n.subject || ''));
      if (sc >= 0) out.push({ sc: sc + 2, kind: 'Note · today', title: n.title, sub: n.subject || 'General', Icon: BookOpen, act: () => openNote(n) });
    });
    TOPICS.forEach(t => {
      const sc = score(t.topic + ' ' + t.subject);
      if (sc >= 0) out.push({ sc, kind: 'Note', title: t.topic, sub: t.subject + ' note', Icon: BookOpen,
        act: () => openNote(noteAsDyn({ id: 'search-' + t.subject + '-' + t.topic, subject: t.subject, topic: t.topic, title: t.topic, tip: '', simple: t.simple, question: t.q, answer: t.a })) });
    });
    tasks.forEach(t => {
      const sc = score(t.label);
      if (sc >= 0) out.push({ sc: sc + 1, kind: "Today's plan", title: shortTask(t.label), sub: t.done ? 'Done ✓' : 'In your plan for today', Icon: Target,
        act: () => { const el = document.querySelector('.card.tall'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast(t.done ? 'Already done ✓' : 'In your plan for today'); } });
    });
    pages.forEach(p => {
      const sc = score(p.title + ' ' + p.keys);
      if (sc >= 0) out.push({ sc: sc + 2, kind: p.kind, title: p.title, sub: p.sub, Icon: p.Icon, act: p.act });
    });
    return out.sort((a, b) => b.sc - a.sc).slice(0, 8);
  }, [q, subjects.join('|'), available.join('|')]);
  const pick = r => { setOpen(false); setQ(''); if (inputRef.current) inputRef.current.blur(); r.act(); };
  const quick = !q.trim() && open;
  return (
    <div className="home-search" ref={boxRef}>
      <div className={'hs-bar' + (open ? ' on' : '')}>
        <Search size={19} aria-hidden="true" />
        <input ref={inputRef} value={q} type="search" enterKeyHint="search" autoComplete="off"
          placeholder="Search subjects, topics, pages…" aria-label="Search Stride"
          role="combobox" aria-expanded={open} aria-controls="hs-results"
          onFocus={() => setOpen(true)}
          onChange={e => { setQ(e.target.value); setOpen(true); setHi(0); }}
          onKeyDown={e => {
            if (e.key === 'Escape') { setOpen(false); e.currentTarget.blur(); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(results.length - 1, h + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
            else if (e.key === 'Enter' && results[hi]) pick(results[hi]);
          }} />
        {q && <button type="button" className="hs-clear" aria-label="Clear search" onClick={() => { setQ(''); inputRef.current && inputRef.current.focus(); }}><X size={16} /></button>}
      </div>
      {open && (quick || results.length > 0 || q.trim()) && (
        <div className="hs-results" id="hs-results" role="listbox">
          {quick && <>
            <p className="hs-head">Jump to</p>
            <div className="hs-quick">
              {pages.slice(2, 6).map(p => <button key={p.title} type="button" onClick={() => pick(p)}><p.Icon size={16} />{p.title}</button>)}
            </div>
            <p className="hs-head">Your subjects</p>
            <div className="hs-quick">
              {subjects.map(s => <button key={s} type="button" onClick={() => pick({ act: () => { lsSet('stride_practice_subject', s); go('practice'); } })}>{s}</button>)}
            </div>
          </>}
          {results.map((r, i) => (
            <button key={r.kind + r.title + i} type="button" role="option" aria-selected={i === hi}
              className={'hs-item' + (i === hi ? ' hi' : '')} onMouseEnter={() => setHi(i)} onClick={() => pick(r)}>
              <span className="hs-ic"><r.Icon size={17} /></span>
              <span className="hs-text"><b>{r.title}</b><small>{r.sub}</small></span>
              <span className="hs-kind">{r.kind}</span>
            </button>
          ))}
          {!!q.trim() && !results.length && <p className="hs-none">Nothing for “{q.trim()}”. Try a subject or topic, like Physics or quadratics.</p>}
        </div>
      )}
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
  const study = () => { if (!recSub) return toast('None of your subjects have questions yet.'); go('practice'); toast('Study: ' + recSub); };

  return (
    <>
      <header className="top-header">
        <div className="greet-wrap"><span className="buddy-home"><Mascot colour={buddy.colour} size={68} mood={buddyState.mood} follow interactive enter="soft" api={buddyApi} />{say && <span className="buddy-say" key={say.id} role="status">{say.text}</span>}</span><div><p className="eyebrow">{h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}</p>
        <h1 className="greet-name" onClick={() => eggTap('floyd', 7, () => { confetti(90); setInfo({ title: EGGS.floyd.title, body: EGGS.floyd.body, mascot: true }); })}>{name}</h1></div></div>
        <div style={{display:'flex',gap:10}}>
          <button className="round-btn glass-btn" onClick={() => go('ai')} aria-label="AI tutor"><Sparkles size={20} /></button>
          <button className="round-btn glass-btn" onClick={() => anns.length ? setBell(true) : go('news')} aria-label="Notifications"><Bell size={20} />{anns.some(a => !seen.includes(a.id)) && <span className="badge-dot" />}</button>
        </div>
      </header>

      <HomeSearch subjects={subjects} available={available} todayNotes={[...notes, ...autoNotes]} tasks={tasks} go={go} toast={toast} openSimulator={() => ui.openSimulator()} />
      <div className="home-links">
        <button type="button" data-go="stats" onClick={() => go('stats')}><BarChart2 size={17} /><span>Stats</span><ChevronRight size={15} /></button>
        <button type="button" data-go="announce" onClick={() => go('announce')}><Megaphone size={17} /><span>News</span>{anns.some(a => !seen.includes(a.id)) && <span className="badge-dot" />}<ChevronRight size={15} /></button>
      </div>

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
      <div className="grid stagger">
        <article className={'card tall c-orange' + (tasks.length && !left ? ' all-done' : '')} {...lpPlan}>
          <div className="card-head"><div><h3>Today</h3><p className="sub">{tasks.length ? (tasks.length - left) + '/' + tasks.length : 'Nothing planned'}</p></div></div>
          <ul className="tasks">{!tasks.length && <li>No plan set for today</li>}{tasks.map((t, i) => <li key={i} className={t.done ? 'done' : ''} onClick={() => toggle(i)} {...lpTask} onPointerDown={e => { lpTaskIdx.current = i; lpTask.onPointerDown(e); }}><span className="chk" /><span className="task-label">{shortTask(t.label)}</span></li>)}</ul>
        </article>
        <div {...lpStreak} onClick={() => go('stats')} style={{cursor:'pointer'}}><StreakCard streak={streak} today={today} week={week} celebrate={celebrate} /></div>
        <article className="card wide c-blue" onClick={() => go('stats')} {...lpCh}><div className="badge"><Trophy size={22} /></div>
          <div className="text" style={{flex:1,minWidth:0}}><h3>Weekly challenge</h3>
          <div className="mini-bar" style={{width:'min(220px,100%)'}}><div style={{width: Math.min(100, weekly.target ? prog / weekly.target * 100 : 0) + '%'}} /></div>
          <p className="sub">{prog}/{weekly.target}{chDone && chClaimed ? ' · claimed ✓' : ''}</p></div>
          {chDone && !chClaimed && <button className="rc-go" onClick={e => { e.stopPropagation(); claimCh(); }}>Claim {weekly.points || 100}</button>}
        </article>
        <article className="card wide c-cream" onClick={study} {...lpStudy}><div className="badge"><Atom size={22} /></div><div className="text"><h3>{recSub ? 'Study ' + recSub : 'Study'}</h3></div></article>
        <article className="card wide c-green" onClick={mock} {...lpMock}><div className="badge"><Target size={22} /></div><div className="text"><h3>Full mock</h3></div></article>
        <article className="card wide c-orange" onClick={() => ui.openSimulator()} {...lpSim}><div className="badge"><AlarmClock size={22} /></div><div className="text"><h3>JAMB Simulator{access.premium ? '' : ' · Premium'}</h3></div></article>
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
