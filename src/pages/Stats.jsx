import { useEffect, useState } from 'react';
import { TrendingUp, Lightbulb } from '../icons';
import { useUI } from '../ui';
import { ymd, effStreak } from '../lib/streak';
import { pct, fmtDate } from '../lib/data';
import { weakSubjects } from './Practice';
import { startTest } from '../lib/data';

const RING = 2 * Math.PI * 52;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function buildAnalytics(tests, subjects) {
  const totalScore = tests.reduce((a, t) => a + t.score, 0), totalMax = tests.reduce((a, t) => a + t.total, 0);
  const best = tests.reduce((a, t) => Math.max(a, pct(t.score, t.total)), 0);
  const map = {};
  tests.filter(t => !t.subject || subjects.includes(t.subject)).forEach(t => { map[t.subject] = map[t.subject] || { score: 0, total: 0 }; map[t.subject].score += t.score; map[t.subject].total += t.total; });
  const ord = Object.keys(map).sort((a, b) => pct(map[a].score, map[a].total) - pct(map[b].score, map[b].total));
  return { overall: pct(totalScore, totalMax), best, questions: totalMax, map, focus: ord.slice(0, 3), strong: [...ord].reverse().slice(0, 3) };
}

function Calendar({ cfg }) {
  let ex = cfg.cfg_exam_date;
  if (!ex) { const t = new Date(), y = t.getFullYear(); ex = y + '-04-20'; if (new Date(ex + 'T00:00:00') < t) ex = (y + 1) + '-04-20'; }
  const exam = new Date(ex + 'T00:00:00'), today = new Date(); today.setHours(0, 0, 0, 0);
  const left = Math.ceil((exam - today) / 864e5);
  const start = new Date(today); start.setDate(today.getDate() - 15 * 7 - ((today.getDay() + 6) % 7));
  const end = new Date(exam); end.setDate(exam.getDate() + (6 - (exam.getDay() + 6) % 7));
  const weeks = Math.ceil((end - start) / (7 * 864e5));
  let cur = -1; const labels = [], cells = [];
  for (let w = 0; w < weeks; w++) {
    const d = new Date(start); d.setDate(start.getDate() + w * 7);
    labels.push(d.getMonth() !== cur ? (cur = d.getMonth(), MONTHS[cur]) : '');
    for (let k = 0; k < 7; k++) {
      const c = new Date(start); c.setDate(start.getDate() + w * 7 + k);
      const cls = c > exam ? 'none' : c < today ? 'past' : c.getTime() === today.getTime() ? 'now' : '';
      cells.push(<i key={w + '-' + k} className={'cal ' + cls} title={c.toDateString()} />);
    }
  }
  return (<div>
    <div className="cal-title">{left > 0 ? left + ' days left' : left === 0 ? 'Today is the day!' : 'Exam passed'} &bull; {exam.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</div>
    <div className="cal-scroll"><div className="cal-months">{labels.map((l, i) => <span key={i}>{l}</span>)}</div>
      <div className="cal-body"><div className="cal-days"><span>Mon</span><span /><span>Wed</span><span /><span>Fri</span><span /><span /></div><div className="cal-grid">{cells}</div></div></div></div>);
}

function Heatmap({ tests }) {
  const key = t => { const s = String(t.date || ''); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ymd(new Date(t.date)); };
  const counts = {}; tests.forEach(t => { if (t.date) { const k = key(t); counts[k] = (counts[k] || 0) + 1; } });
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayK = ymd(today), start = new Date(today); start.setDate(start.getDate() - 90);
  const first = ymd(start); start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const cells = []; let active = 0, total = 0;
  for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
    const k = ymd(d), n = counts[k] || 0;
    if (k >= first) { if (n) active++; total += n; }
    cells.push(<div key={k} className={'hm-cell ' + (n >= 3 ? 'l3' : n === 2 ? 'l2' : n === 1 ? 'l1' : '') + (k === todayK ? ' today' : '') + (k < first ? ' pre' : '')} title={k + ': ' + n + ' test' + (n === 1 ? '' : 's')} />);
  }
  // pad the rest of this week with invisible cells so the grid stays a clean rectangle
  for (let i = (today.getDay() + 6) % 7; i < 6; i++) cells.push(<div key={'future-' + i} className="hm-cell future" />);
  return (<><div className="hm-days"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div><div className="hm-grid">{cells}</div>
    <div className="hm-foot"><span>{active} active day{active === 1 ? '' : 's'} · {total} test{total === 1 ? '' : 's'} in 13 weeks</span><span className="hm-legend">Less <i /><i className="l1" /><i className="l2" /><i className="l3" /> More</span></div></>);
}

const Area = ({ k, a, cls }) => { const p = pct(a.map[k].score, a.map[k].total); return <div className="area"><div className="area-top"><span>{k}</span><span>{p}%</span></div><div className={'area-bar ' + cls}><div style={{ width: p + '%' }} /></div></div>; };

export default function Stats({ profile, tests, subjects, cfg }) {
  const ui = useUI(), a = buildAnalytics(tests, subjects), [on, setOn] = useState(false), w = weakSubjects(tests, subjects);
  useEffect(() => { const id = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(id); }, []);
  const drill = () => { if (!ui.requireAccess()) return; if (!w.length) return ui.toast('Take a few tests first so we can find your weak areas.'); startTest({ subjects: w, year: 'all', count: 20, difficulty: 'medium', mode: 'practice', time: 0 }); };
  return (
    <>
      <header className="top-header"><h1>Analytics</h1></header>
      <div className="panel"><div className="panel-head"><h3>JAMB Countdown</h3><small>days remaining</small></div><Calendar cfg={cfg} /></div>
      <div className="panel"><div className="ring-wrap">
        <svg className="ring" viewBox="0 0 120 120" aria-hidden="true"><circle className="ring-bg" cx="60" cy="60" r="52" /><circle className="ring-fg" cx="60" cy="60" r="52" style={{ strokeDasharray: RING, strokeDashoffset: on ? RING * (1 - a.overall / 100) : RING }} /></svg>
        <div className="ring-meta"><div className="big">{a.overall}%</div><div className="delta"><TrendingUp size={14} /> <span>overall score</span></div><div className="goal">Goal: 80%</div></div></div></div>
      <div className="panel"><div className="panel-head"><h3>Streak heatmap</h3><small>last 90 days</small></div><Heatmap tests={tests} /></div>
      <div className="stat-grid">
        <div className="stat"><div className="k">Tests taken</div><div className="v">{tests.length}</div></div>
        <div className="stat"><div className="k">Questions answered</div><div className="v">{a.questions}</div></div>
        <div className="stat"><div className="k">Best score</div><div className="v">{a.best}<small>%</small></div></div>
        <div className="stat"><div className="k">Day streak</div><div className="v">{effStreak(profile)}</div></div></div>
      <div className="panel"><div className="panel-head"><h3>Focus areas</h3><small>lowest scores</small></div>
        {a.focus.length ? a.focus.map(k => <Area key={k} k={k} a={a} cls="weak" />) : <p className="muted">Take a test to unlock focus areas.</p>}
        <button className="start-btn" style={{ marginTop: 14 }} onClick={drill}>Drill my weak areas</button></div>
      <div className="panel"><div className="panel-head"><h3>Strongest</h3><small>keep it up</small></div>{a.strong.length ? a.strong.map(k => <Area key={k} k={k} a={a} cls="good" />) : <p className="muted">Nothing yet.</p>}</div>
      <div className="panel"><div className="panel-head"><h3>Recent tests</h3><small>{tests.length} total</small></div>
        {!tests.length ? <p className="muted">No tests recorded yet.</p> : tests.slice(0, 6).map(t => { const p = pct(t.score, t.total); return (
          <div className="test-item" key={t.id || t.date}><div className={'test-icon ' + (p >= 75 ? 'hi' : p >= 50 ? 'mid' : 'lo')}>{p}</div><div className="test-body"><h4>{t.subject}</h4><p>{t.mode} &bull; {fmtDate(t.date)}</p></div><div className="muted nowrap">{t.score}/{t.total}</div></div>); })}</div>
      <div className="callout"><div className="ic"><Lightbulb size={20} /></div>
        <p>{a.focus.length ? <>Your weakest area is <strong>{a.focus[0]}</strong> at {pct(a.map[a.focus[0]].score, a.map[a.focus[0]].total)}%. A 20-question practice block there would lift your overall score the fastest.</> : 'Take a few tests and personalised insights will appear here.'}</p></div>
    </>
  );
}
