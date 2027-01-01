import { useEffect, useMemo, useState } from 'react';
import { lsGet } from '../lib/swr';
import { Target, AlarmClock, RotateCcw, Play, Lock, ChevronRight, Check } from '../icons';
import { Modal } from '../ui';
import { useUI } from '../ui';
import { startTest, pct, ownMistakes, dueMistakes } from '../lib/data';
import { courseInfo, resolveSubject } from '../lib/subjects';

/* v17.48 — Practice, simple: tap chips to choose, segmented setup, start.
   No hero, no stat cards, no colour-block drills. */
const Q_STEPS = [10, 20, 30, 40], TIMES = [5, 10, 15, 30, 60];

export function weakSubjects(tests, subjects) {
  const map = {};
  tests.forEach(x => { if (!x.subject || !x.total || !subjects.includes(x.subject)) return; (map[x.subject] = map[x.subject] || { s: 0, t: 0 }); map[x.subject].s += x.score; map[x.subject].t += x.total; });
  return Object.keys(map).sort((a, b) => map[a].s / map[a].t - map[b].s / map[b].t).slice(0, 2);
}

export default function Practice({ user, profile, tests, meta, available, subjects, access }) {
  const ui = useUI();
  const info = courseInfo(profile, user);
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
    if (mode === 'timed' && sel.length >= 4) return ui.toast('Timed mode: up to 4 subjects.');
    setSel([...sel, s]);
  }
  function changeMode(m) {
    setMode(m);
    if (m === 'practice') setTime(0);
    else if (m === 'timed') { if (time === 0) setTime(15); if (sel.length > 4) { setSel(sel.slice(0, 4)); ui.toast('Max 4 subjects in Timed mode'); } }
  }
  function begin() {
    if (!need()) return;
    let subjs = chosen, c = count, t = time;
    if (mock) { if (!ready || subjects.some(s => !usable(s))) return ui.toast('Some of your subjects have no questions yet. Change them in Profile.'); c = 120; t = 60; }
    else if (!ready) return ui.toast('Questions are still loading. Try again in a moment.');
    else if (!subjs.length) return ui.toast('Pick at least one subject first.');
    else if (mode === 'timed' && subjs.length > 4) subjs = subjs.slice(0, 4);
    setReview({ subjs, y: yr, c, t: mode === 'practice' ? 0 : t });
  }
  const drillWeak = () => { if (!need()) return; if (!w.length) return ui.toast('Take a few tests first so we can find your weak areas.'); startTest({ subjects: w, year: 'all', count: 20, difficulty: diff, mode: 'practice', time: 0 }); };
  const drillDue = () => { if (!need()) return; if (!due.length) return ui.toast('Nothing due for review right now.'); startTest({ retry: true, dueOnly: true, mode: 'practice', subjects: ['Mistakes'], year: 'all', count: 20 }); };
  const drillMiss = () => { if (!need()) return; if (!miss.length) return ui.toast('No missed questions yet. Finish a test first.'); startTest({ retry: true, mode: 'practice', subjects: ['Mistakes'], year: 'all', count: 20 }); };

  const map = {}; tests.forEach(t => { map[t.subject] = map[t.subject] || { s: 0, t: 0 }; map[t.subject].s += t.score; map[t.subject].t += t.total; });
  const keys = Object.keys(map).sort((a, b) => pct(map[b].s, map[b].t) - pct(map[a].s, map[a].t));
  const seg = (opts, val, set, fmt = x => x) => (
    <div className="seg ez-seg">{opts.map(o => <button key={o} type="button" aria-pressed={val === o} className={val === o ? 'on' : ''} onClick={() => set(o)}>{fmt(o)}</button>)}</div>
  );

  return (
    <div className="ez">
      <header className="ez-head">
        <h1>Practice</h1>
      </header>

      <section className="ez-sec" aria-label="Choose subjects">
        <div className="ez-label"><span>Subjects</span>
          <span className="ez-count">{mock ? 'Mock: your 4' : chosen.length + ' selected'}</span>
          {rest.length > 0 && <button type="button" className="link-btn" onClick={() => setShowAll(v => !v)}>{showAll ? 'Hide' : 'More'}</button>}
        </div>
        <div className="ez-chips">
          {list.map(sub => { const m = map[sub], p = m ? pct(m.s, m.t) : null, on = chosen.includes(sub), off = !usable(sub); return (
            <button key={sub} type="button" aria-pressed={on} disabled={off || mock}
              className={'ez-chip' + (on ? ' on' : '') + (off ? ' off' : '')} onClick={() => pick(sub)}>
              <span className="ez-tick" aria-hidden="true">{on && <Check size={14} strokeWidth={3.4} />}</span>
              <span className="ez-chip-main"><b>{sub}</b><small>{off ? 'No questions' : p === null ? 'New' : p + '%'}</small></span>
            </button>); })}
        </div>
        {mock && <p className="ez-note">Your 4 subjects · 120 Qs · 1 hour</p>}
      </section>

      <section className="ez-sec" aria-label="Session setup">
        <div className="ez-label"><span>Session</span></div>
        <div className="ez-field"><span>Mode</span>{seg(['practice', 'timed', 'mock'], mode, changeMode, m => m[0].toUpperCase() + m.slice(1))}</div>
        {!mock && <div className="ez-field"><span>Questions</span>{seg(Q_STEPS, count, setCount)}</div>}
        {mode === 'practice' && <div className="ez-field"><span>Difficulty</span>{seg(['easy', 'medium', 'hard'], diff, setDiff, d => d[0].toUpperCase() + d.slice(1))}</div>}
        {mode === 'timed' && <div className="ez-field"><span>Time</span>{seg(TIMES, time, setTime, t => t + 'm')}</div>}
        <div className="ez-field"><span>Year</span>
          <button type="button" className="ez-year" onClick={() => setYearOpen(true)}>{yr === 'all' ? 'All years' : yr}<ChevronRight size={16} /></button></div>
      </section>

      <button type="button" className="start-btn ez-start" disabled={!locked && !mock && chosen.length === 0} onClick={begin}>
        {locked ? <><Lock size={18} /> Unlock to start</> : !mock && chosen.length === 0 ? 'Pick a subject' : <><Play size={18} /> Start {mode === 'practice' ? 'practice' : mode}</>}
      </button>

      <section className="ez-sec" aria-label="Quick drills">
        <div className="ez-label"><span>Drills</span></div>
        <div className="ez-rows">
          <button type="button" className="ez-row" onClick={drillWeak}><Target size={19} /><span><b>Weak areas</b><small>{w.length ? w.join(' + ') + ' · 20 Qs' : 'Take a test first'}</small></span><ChevronRight size={17} /></button>
          <button type="button" className="ez-row" onClick={drillDue}><AlarmClock size={19} /><span><b>Review</b><small>{due.length ? due.length + ' due' : 'Nothing due'}</small></span><ChevronRight size={17} /></button>
          <button type="button" className="ez-row" onClick={drillMiss}><RotateCcw size={19} /><span><b>Missed</b><small>{miss.length ? miss.length + ' saved' : 'None yet'}</small></span><ChevronRight size={17} /></button>
          <button type="button" className="ez-row" onClick={() => ui.openSimulator()}>{access.premium ? <Play size={19} /> : <Lock size={19} />}<span><b>JAMB Simulator</b><small>English + 3 · 180 Qs · 2h{access.premium ? '' : ' · Premium'}</small></span><ChevronRight size={17} /></button>
        </div>
      </section>

      {!!keys.length && (
        <section className="ez-sec" aria-label="Mastery">
          <div className="ez-label"><span>Mastery</span></div>
          {keys.map(k => { const p = pct(map[k].s, map[k].t); return (
            <div className="area" key={k}><div className="area-top"><span>{k}</span><span>{p}%</span></div><div className={'area-bar ' + (p >= 70 ? 'good' : 'weak')}><div style={{ width: p + '%' }} /></div></div>); })}
        </section>)}

      {yearOpen && (
        <Modal title="Year" onClose={() => setYearOpen(false)} actions={[{ label: 'Close', style: 'ghost' }]}>
          <div className="year-list">
            <button className={yr === 'all' ? 'on' : ''} onClick={() => { setYear('all'); setYearOpen(false); }}>All Years</button>
            {years.map(y => <button key={y} className={String(yr) === String(y) ? 'on' : ''} onClick={() => { setYear(String(y)); setYearOpen(false); }}>{y}</button>)}
            {!years.length && <p className="muted">No years yet.</p>}
          </div>
        </Modal>)}
      {review && (
        <Modal title="Review" onClose={() => setReview(null)} actions={[{ label: 'Start', style: 'primary', onClick: () => startTest({ subjects: review.subjs, year: review.y, count: review.c, difficulty: diff, mode, time: review.t }) }]}>
          <div className="summary-box">
            <div className="summary-row"><span>Subjects</span><span>{review.subjs.join(', ')}</span></div>
            <div className="summary-row"><span>Year</span><span>{review.y === 'all' ? 'All Years' : review.y}</span></div>
            <div className="summary-row"><span>Questions</span><span>{review.c}</span></div>
            <div className="summary-row"><span>Difficulty</span><span className="cap">{mock ? 'medium' : diff}</span></div>
            <div className="summary-row"><span>Mode</span><span className="cap">{mode}</span></div>
            <div className="summary-row"><span>Time</span><span>{mode === 'timed' ? review.t + ' min' : mock ? '60 min' : 'No limit'}</span></div>
          </div>
        </Modal>)}
    </div>
  );
}
