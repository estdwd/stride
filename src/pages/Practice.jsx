import { useEffect, useMemo, useState } from 'react';
import { lsGet } from '../lib/swr';
import { Target, AlarmClock, RotateCcw, Play, Lock, Minus, Plus, ArrowRight, GraduationCap, Check } from '../icons';
import { Modal } from '../ui';
import { useUI } from '../ui';
import { startTest, pct, ownMistakes, dueMistakes } from '../lib/data';
import { courseInfo, hasCombo, resolveSubject } from '../lib/subjects';

const Q_STEPS = [5, 10, 15, 20, 30, 40, 50], TIMES = [5, 10, 15, 30, 45, 60, 90];

export function weakSubjects(tests, subjects) {
  const map = {};
  tests.forEach(x => { if (!x.subject || !x.total || !subjects.includes(x.subject)) return; (map[x.subject] = map[x.subject] || { s: 0, t: 0 }); map[x.subject].s += x.score; map[x.subject].t += x.total; });
  return Object.keys(map).sort((a, b) => map[a].s / map[a].t - map[b].s / map[b].t).slice(0, 2);
}

export default function Practice({ user, profile, tests, meta, available, subjects, access }) {
  const ui = useUI();
  const info = courseInfo(profile, user);
  /* v17.28: Home search can land here with a subject already picked */
  const [sel, setSel] = useState(() => { const s = lsGet('stride_practice_subject'); return s ? [s] : []; }), [count, setCount] = useState(20), [diff, setDiff] = useState('medium');
  useEffect(() => { try { localStorage.removeItem('stride_practice_subject'); } catch {} }, []);
  const [mode, setMode] = useState('practice'), [time, setTime] = useState(15), [year, setYear] = useState('all');
  const [showAll, setShowAll] = useState(true), [review, setReview] = useState(null), [yearOpen, setYearOpen] = useState(false);

  const mock = mode === 'mock';
  const ready = available.length > 0;
  const usable = x => ready && available.includes(x);
  const chosen = mock ? subjects.slice(0, 4) : sel.filter(usable);
  const mine = new Set(subjects);
  const rest = [...new Set(info.list.map(s => resolveSubject(s, available)))].filter(x => !mine.has(x));
  const list = showAll ? [...subjects, ...rest] : subjects;
  const missing = subjects.filter(s => !usable(s));
  const years = useMemo(() => {
    const rows = meta.filter(r => r.year != null && (chosen.length === 0 || chosen.includes(r.subject)));
    return [...new Set(rows.map(d => d.year))].sort((a, b) => b - a);
  }, [meta, chosen.join('|')]);
  const yr = year === 'all' || years.map(String).includes(String(year)) ? year : 'all';

  const w = weakSubjects(tests, subjects), miss = ownMistakes(user.id, subjects), due = dueMistakes(user.id, subjects);
  const locked = !access.has_access;
  const need = () => { if (!access.has_access) { ui.openUpgrade(); return false; } return true; };

  function pick(s) {
    if (mock || !usable(s)) return;
    if (sel.includes(s)) return setSel(sel.filter(x => x !== s));
    if (mode === 'timed' && sel.length >= 4) return ui.toast('You can only select up to 4 subjects in Timed mode.');
    setSel([...sel, s]);
  }
  function changeMode(m) {
    setMode(m);
    if (m === 'practice') { setTime(0); if (count === 120) setCount(20); }
    else if (m === 'timed') { if (time === 0) setTime(15); if (sel.length > 4) { setSel(sel.slice(0, 4)); ui.toast('Max 4 subjects in Timed mode'); } if (count === 120) setCount(20); }
  }
  function begin() {
    if (!need()) return;
    let subjs = chosen, y = yr, c = count, t = time;
    if (mock) { if (!ready || subjects.some(s => !usable(s))) return ui.toast('Some of your subjects have no questions yet. Change them in Profile.'); y = yr; c = 120; t = 60; }
    else if (!ready) return ui.toast('Questions are still loading. Try again in a moment.');
    else if (!subjs.length) return ui.toast('Pick at least one subject with questions first.');
    else if (mode === 'timed' && subjs.length > 4) subjs = subjs.slice(0, 4);
    setReview({ subjs, y, c, t: mode === 'practice' ? 0 : t });
  }
  const drillWeak = () => { if (!need()) return; if (!w.length) return ui.toast('Take a few tests first so we can find your weak areas.'); startTest({ subjects: w, year: 'all', count: 20, difficulty: diff, mode: 'practice', time: 0 }); };
  const drillDue = () => { if (!need()) return; if (!due.length) return ui.toast('Nothing due for review right now.'); startTest({ retry: true, dueOnly: true, mode: 'practice', subjects: ['Mistakes'], year: 'all', count: 20 }); };
  const drillMiss = () => { if (!need()) return; if (!miss.length) return ui.toast('No missed questions yet. Finish a test first.'); startTest({ retry: true, mode: 'practice', subjects: ['Mistakes'], year: 'all', count: 20 }); };

  const map = {}; tests.forEach(t => { map[t.subject] = map[t.subject] || { s: 0, t: 0 }; map[t.subject].s += t.score; map[t.subject].t += t.total; });
  const keys = Object.keys(map).sort((a, b) => pct(map[b].s, map[b].t) - pct(map[a].s, map[a].t));

  return (
    <>
      <section className="pr-head" aria-label="My subjects">
        <div className="pr-head-top">
          <div><h1>My subjects</h1><p>{chosen.length ? chosen.length + ' selected — tap to change' : 'Tap subjects to select them'}</p></div>
          <span className="pr-count">{subjects.length} subjects</span>
        </div>
        <div className="pr-chips">{subjects.map(sub => (
          <button key={sub} type="button" aria-pressed={chosen.includes(sub)} className={'pr-chip' + (chosen.includes(sub) ? ' on' : '') + (!usable(sub) ? ' off' : '')} onClick={() => pick(sub)}>
            {chosen.includes(sub) && <Check size={14} strokeWidth={3} />}{sub}</button>))}
        </div>
      </section>
      <div className="panel pr-subjects">
        <div className="panel-head"><h3>Subjects</h3>
          <span className="row-gap"><small>{info.raw + (hasCombo(profile) ? ' · my 4' : '') + (missing.length && available.length ? ' · ' + missing.length + ' without questions' : '')}</small>
            <button type="button" className="link-btn" onClick={() => setShowAll(v => !v)}>{showAll ? 'Hide others' : 'Show others'}</button></span></div>
        <div className="pr-list">
          <div className="sub-label">{hasCombo(profile) ? 'Your 4 subjects' : 'Your ' + info.raw + ' subjects'}</div>
          {list.map((sub, i) => { const m = map[sub], p = m ? pct(m.s, m.t) : null, on = chosen.includes(sub); return (
            <span key={sub} style={{ display: 'contents' }}>
              {showAll && i === subjects.length && rest.length > 0 && <div className="sub-label">Other subjects</div>}
              <button type="button" className={'pr-row' + (on ? ' on' : '') + (!usable(sub) || mock ? ' disabled' : '')}
                aria-pressed={on} onClick={() => pick(sub)}>
                <span className="pr-check" aria-hidden="true">{on && <Check size={15} strokeWidth={3.2} />}</span>
                <span className="pr-name">{sub}</span>
                <span className="pr-meta">{!usable(sub) ? 'No questions yet' : p === null ? 'Not practised' : 'Mastery ' + p + '%'}</span>
              </button>
            </span>); })}
        </div>
        {mock && <p className="notice">Mock uses your 4 subjects automatically.</p>}
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Quick drills</h3><small>smart sessions</small></div>
        <div className="drill-row">
          <button className="drill-btn" onClick={drillWeak}><Target size={20} /><span><b>Weak-area drill</b><small>{w.length ? w.join(' + ') + ' · 20 Qs' : 'Take a test first'}</small></span></button>
          <button className="drill-btn" onClick={drillDue}><AlarmClock size={20} /><span><b>Review due ({due.length})</b><small>spaced repetition</small></span></button>
          <button className="drill-btn" onClick={drillMiss}><RotateCcw size={20} /><span><b>Missed questions</b><small>{miss.length ? miss.length + ' saved' + (due.length ? ' · ' + due.length + ' due' : '') : 'Nothing missed yet'}</small></span></button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>JAMB Simulator</h3><small>{access.premium ? 'premium' : 'premium only'}</small></div>
        <p className="muted small">The real UTME structure: 180 questions (60 Use of English + 40 x 3), one 2-hour timer, subject tabs, calculator, scored out of 400.</p>
        <button className="start-btn" style={{ marginTop: 12 }} onClick={() => ui.openSimulator()}>{access.premium ? <><Play size={18} /> Open simulator</> : <><Lock size={18} /> Unlock simulator</>}</button>
      </div>

      <div className="panel">
        <h3>Session setup</h3>
        <div className="field-row"><div className="field-label">Year<small>optional</small></div>
          <button type="button" className="field sel" style={{ textAlign: 'left', minHeight: 52 }} onClick={() => setYearOpen(true)}>{yr === 'all' ? 'All Years' : yr}</button></div>
        {mode !== 'mock' && <div className="field-row"><div className="field-label">Questions<small>per session</small></div>
          <div className="stepper"><button aria-label="Fewer questions" onClick={() => { const i = Q_STEPS.indexOf(count); if (i > 0) setCount(Q_STEPS[i - 1]); }}><Minus size={16} /></button><span className="val">{count}</span><button aria-label="More questions" onClick={() => { const i = Q_STEPS.indexOf(count); if (i < Q_STEPS.length - 1) setCount(Q_STEPS[i + 1]); }}><Plus size={16} /></button></div></div>}
        {mode === 'practice' && <div className="field-col"><div className="field-label">Difficulty</div><div className="seg">{['easy', 'medium', 'hard'].map(d => <button key={d} className={diff === d ? 'on' : ''} onClick={() => setDiff(d)}>{d[0].toUpperCase() + d.slice(1)}</button>)}</div></div>}
        <div className="field-col"><div className="field-label">Mode</div><div className="seg">{['practice', 'timed', 'mock'].map(m => <button key={m} className={mode === m ? 'on' : ''} onClick={() => changeMode(m)}>{m[0].toUpperCase() + m.slice(1)}</button>)}</div></div>
        {mode === 'timed' && <div className="field-col"><div className="field-label">Time limit</div><div className="seg wrap">{TIMES.map(t => <button key={t} className={time === t ? 'on' : ''} onClick={() => setTime(t)}>{t}m</button>)}</div></div>}
        {mock && <p className="notice">Mock is a standard JAMB exam: 120 questions across 4 core subjects, 1 hour. Only the year is configurable.</p>}
      </div>

      <button className="start-btn" onClick={begin}>{locked ? <><Lock size={18} /> Unlock to start</> : <><Play size={18} /> Review &amp; Start</>}</button>

      <div className="panel" style={{ marginTop: 14 }}>
        <div className="panel-head"><h3>Your mastery</h3><small>from recent tests</small></div>
        {!keys.length ? <p className="muted">No tests yet — your mastery shows up here.</p> : keys.map(k => { const p = pct(map[k].s, map[k].t); return (
          <div className="area" key={k}><div className="area-top"><span>{k}</span><span>{p}%</span></div><div className={'area-bar ' + (p >= 70 ? 'good' : 'weak')}><div style={{ width: p + '%' }} /></div></div>); })}
      </div>

      {yearOpen && (
        <Modal title="Pick a year" onClose={() => setYearOpen(false)} actions={[{ label: 'Close', style: 'ghost' }]}>
          <div className="year-list">
            <button className={yr === 'all' ? 'on' : ''} onClick={() => { setYear('all'); setYearOpen(false); }}>All Years</button>
            {years.map(y => <button key={y} className={String(yr) === String(y) ? 'on' : ''} onClick={() => { setYear(String(y)); setYearOpen(false); }}>{y}</button>)}
            {!years.length && <p className="muted">No years in the bank for these subjects yet.</p>}
          </div>
        </Modal>)}
      {review && (
        <Modal title="Review Session" onClose={() => setReview(null)} actions={[{ label: 'Start Now', style: 'primary', onClick: () => startTest({ subjects: review.subjs, year: review.y, count: review.c, difficulty: diff, mode, time: review.t }) }]}>
          <div className="summary-box">
            <div className="summary-row"><span>Subjects</span><span>{review.subjs.join(', ')}</span></div>
            <div className="summary-row"><span>Year</span><span>{review.y === 'all' ? 'All Years' : review.y}</span></div>
            <div className="summary-row"><span>Questions</span><span>{review.c}</span></div>
            <div className="summary-row"><span>Difficulty</span><span className="cap">{mock ? 'medium' : diff}</span></div>
            <div className="summary-row"><span>Mode</span><span className="cap">{mode}</span></div>
            <div className="summary-row"><span>Time</span><span>{mode === 'timed' ? review.t + ' mins' : mock ? '60 mins (JAMB standard)' : 'Infinite (Practice)'}</span></div>
          </div>
          <p className="muted" style={{ marginTop: 14 }}>Ready to begin.</p>
        </Modal>)}
    </>
  );
}
