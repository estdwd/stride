import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { lsGet, lsSet, lsJson } from '../lib/swr';
import { math } from '../lib/math';
import { pickLocal, helpLocal } from '../lib/qbank';
import Md from '../components/Md';
import { Modal } from '../ui';
import { Calculator, Loader, Lock, Check } from '../icons';
import { GROUPS, courseInfo, resolveSubject } from '../lib/subjects';

/* Stride JAMB Simulator: full UTME structure (60 Use of English + 40 x 3 = 180,
   one 2-hour timer, subject tabs, numbered palette, calculator, keyboard A-D/N/P/S,
   auto-submit at zero, each subject scored /100, total /400, no negative marking).
   CBT-style interface inspired by the real exam layout. Not affiliated with JAMB. */
const RK = 'stride_sim_resume';
const fmt = s => [s / 3600, s / 60 % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');
const isEnglish = s => /english/i.test(s || '');
const want = s => isEnglish(s) ? 60 : 40;

async function pick(subject, count) {
  const data = await Promise.race([pickLocal([subject], 'all', count, 'all'), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 25000))]);
  return (data || []).slice(0, count);
}

function Calc({ onClose }) {
  const [expr, setExpr] = useState(''), [out, setOut] = useState('');
  const press = k => {
    if (k === 'C') { setExpr(''); setOut(''); return; }
    if (k === '⌫') { setExpr(e => e.slice(0, -1)); return; }
    if (k === '=') {
      try {
        if (!/^[0-9.+\-*/()% ]+$/.test(expr) || !expr.trim()) throw 0;
        const v = Function('"use strict";return(' + expr.replace(/%/g, '/100') + ')')();
        setOut(String(Math.round(v * 1e10) / 1e10));
      } catch { setOut('Error'); }
      return;
    }
    setExpr(e => (e + k).slice(0, 40));
  };
  return (
    <div className="sim-calc" role="dialog" aria-label="Calculator">
      <div className="sim-calc-head"><span>Calculator</span><button onClick={onClose} aria-label="Close calculator">✕</button></div>
      <div className="sim-calc-screen"><div className="sim-calc-expr">{expr || '0'}</div><div className="sim-calc-out">{out}</div></div>
      <div className="sim-calc-grid">
        {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '%', '+', '(', ')', '⌫', 'C'].map(k =>
          <button key={k} onClick={() => press(k)}>{k === '*' ? '×' : k === '/' ? '÷' : k}</button>)}
        <button className="sim-calc-eq" onClick={() => press('=')}>=</button>
      </div>
    </div>
  );
}

export default function Simulator({ user, profile, subjects, premium, onExit, onUpgrade, toast }) {
  /* v17.48: exactly 4 subjects — English compulsory (locked), choose any other 3. */
  const english = useMemo(() => subjects.find(isEnglish) || 'English', [subjects.join('|')]);
  const pool = useMemo(() => {
    const mine = courseInfo(profile, user).list;
    const all = [...subjects, ...mine, ...Object.values(GROUPS).flat()];
    return [...new Set(all.map(x => resolveSubject(x, subjects)))].filter(x => !isEnglish(x));
  }, [subjects.join('|')]);
  const [others, setOthers] = useState(() => subjects.filter(x => !isEnglish(x)).slice(0, 3));
  const subs = useMemo(() => [english, ...others], [english, others.join('|')]);
  const ready4 = others.length === 3;
  function toggleOther(x) {
    if (others.includes(x)) return setOthers(others.filter(y => y !== x));
    if (others.length >= 3) return toast('Only 3 others — English makes 4. Remove one first.');
    setOthers([...others, x]);
  }
  const [phase, setPhase] = useState('intro'); // intro | loading | exam | result
  const [papers, setPapers] = useState({});    // subject -> questions[]
  const [answers, setAnswers] = useState({});
  const [tab, setTab] = useState(0), [pos, setPos] = useState([0, 0, 0, 0]);
  const [left, setLeft] = useState(7200), [dlg, setDlg] = useState(null), [calc, setCalc] = useState(false);
  const [res, setRes] = useState(null), [review, setReview] = useState(false), [short, setShort] = useState([]);
  const S = useRef({ endsAt: 0, timer: 0, submitting: false }).current;
  const live = useRef({}); live.current = { papers, answers, tab, pos };
  const body = useRef(null);
  const name = profile.name || (user.email || 'Candidate').split('@')[0];
  const totalQs = subs.reduce((a, s) => a + (papers[s] || []).length, 0);
  const answered = Object.keys(answers).length;

  useEffect(() => () => clearInterval(S.timer), []);
  useEffect(() => { if (phase === 'exam') math(body.current); }, [tab, pos, phase]);

  function save() {
    const { papers, answers, tab, pos } = live.current;
    if (!Object.keys(papers).length || S.submitting) return;
    lsSet(RK, JSON.stringify({ uid: user.id, subs, papers, answers, tab, pos, endsAt: S.endsAt, ts: Date.now() }));
  }
  useEffect(() => { if (phase === 'exam') save(); }, [answers, tab, pos, phase]);

  function startTimer(endsAt) {
    S.endsAt = endsAt; clearInterval(S.timer);
    const step = () => {
      const s = Math.round((S.endsAt - Date.now()) / 1000);
      setLeft(Math.max(0, s));
      if (s <= 0) { clearInterval(S.timer); toast("Time's up — submitting your exam."); submit(true); }
    };
    step(); S.timer = setInterval(step, 1000);
  }

  async function begin() {
    if (!premium) { onUpgrade(); return; }
    if (!ready4) { toast('Choose exactly 3 subjects to go with English.'); return; }
    const r = lsJson(RK, null);
    if (r && r.uid === user.id && JSON.stringify(r.subs) === JSON.stringify(subs) && r.endsAt > Date.now() && Date.now() - r.ts < 864e5) {
      setPapers(r.papers); setAnswers(r.answers || {}); setTab(r.tab || 0); setPos(r.pos || [0, 0, 0, 0]);
      setPhase('exam'); startTimer(r.endsAt); toast('Simulator resumed — timer kept running.');
      return;
    }
    setPhase('loading');
    try {
      const got = await Promise.all(subs.map(async s => [s, await pick(s, want(s)).catch(() => [])]));
      const p = {}, miss = [];
      got.forEach(([s, qs]) => { p[s] = qs; if (qs.length < want(s)) miss.push(s + ' ' + qs.length + '/' + want(s)); });
      const n = Object.values(p).reduce((a, q) => a + q.length, 0);
      if (!n) { setPhase('intro'); toast('No questions could load. Check your connection and try again.'); return; }
      setShort(miss); setPapers(p); setAnswers({}); setTab(0); setPos([0, 0, 0, 0]);
      setPhase('exam'); startTimer(Date.now() + 7200 * 1000);
      if (miss.length) toast('Question bank is short for ' + miss.join(', ') + ' — scores will scale to /100 each.');
    } catch { setPhase('intro'); toast('Could not load the simulator. Try again.'); }
  }

  const subject = subs[tab], qs = papers[subject] || [], idx = Math.min(pos[tab] || 0, Math.max(0, qs.length - 1)), q = qs[idx];
  const go = (t, i) => { setTab(t); setPos(p => { const n = [...p]; n[t] = i; return n; }); };
  const move = d => {
    if (d > 0 && idx < qs.length - 1) go(tab, idx + 1);
    else if (d > 0 && tab < subs.length - 1) go(tab + 1, pos[tab + 1] || 0);
    else if (d < 0 && idx > 0) go(tab, idx - 1);
    else if (d < 0 && tab > 0) { const prev = papers[subs[tab - 1]] || []; go(tab - 1, Math.max(0, prev.length - 1)); }
  };
  const choose = k => { if (q) setAnswers(a => ({ ...a, [q.id]: k })); };

  useEffect(() => {
    if (phase !== 'exam') return;
    const k = e => {
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) return;
      const key = e.key.toLowerCase();
      if (['a', 'b', 'c', 'd'].includes(key)) choose(key);
      else if (key === 'n') move(1);
      else if (key === 'p') move(-1);
      else if (key === 's') askSubmit();
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });

  function askSubmit() {
    const per = subs.map(s => { const list = papers[s] || []; return s + ': ' + list.filter(x => answers[x.id]).length + '/' + list.length; }).join(' · ');
    setDlg({ title: 'Submit exam?', body: 'Answered ' + answered + ' of ' + totalQs + '. ' + per + '. Unanswered questions score zero. This ends the simulator.',
      actions: [{ label: 'Keep writing', style: 'ghost' }, { label: 'Submit', style: 'primary', onClick: () => submit(false) }] });
  }
  function askExit() {
    if (phase !== 'exam') { onExit(false); return; }
    setDlg({ title: 'Leave the simulator?', body: 'Your answers are saved on this device and the timer keeps running.',
      actions: [{ label: 'Stay', style: 'ghost' }, { label: 'Save & exit', style: 'primary', onClick: () => { save(); onExit(false); } },
        { label: 'Discard', style: 'danger', onClick: () => { try { localStorage.removeItem(RK); } catch {} onExit(false); } }] });
  }

  async function submit(auto) {
    if (S.submitting) return;
    S.submitting = true; clearInterval(S.timer);
    const { papers, answers } = live.current;
    const all = subs.flatMap(s => (papers[s] || []).map(x => ({ ...x, subject: s })));
    /* Extra questions (extra-… ids) are not in the DB: grade them locally,
       send only DB ids to submit_test, and never block the result. */
    const isDbId = id => /^\d+$/.test(String(id)) || /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(String(id));
    let graded = [], savedByRpc = false;
    const dbQs = all.filter(x => isDbId(x.id));
    if (dbQs.length) {
      try {
        const payload = {}; dbQs.forEach(x => { payload[x.id] = answers[x.id] || null; });
        const { data, error } = await supabase.rpc('submit_test', { p_mode: 'mock', p_answers: payload, p_note: null });
        if (error) throw error;
        if (Array.isArray(data) && data.length) { graded = data; savedByRpc = dbQs.length === all.length; }
      } catch { graded = []; }
    }
    const have = new Set(graded.map(g => String(g.id)));
    for (const x of all) {
      if (have.has(String(x.id))) continue;
      let c = x.correct || null;
      if (!c) { try { const h = await helpLocal(x.id); c = h && h.answer; } catch {} }
      graded.push({ id: x.id, is_correct: !!c && answers[x.id] === c, correct: c || null });
    }
    if (!savedByRpc) {
      try {
        const byId0 = {}; graded.forEach(g => { byId0[g.id] = g; });
        const when = new Date().toISOString();
        const rows = subs.map(sub => { const list = papers[sub] || []; return { user_id: user.id, subject: sub, score: list.filter(x => byId0[x.id] && byId0[x.id].is_correct).length, total: list.length, mode: 'mock', date: when }; }).filter(r => r.total > 0);
        let r = await supabase.from('tests').insert(rows);
        if (r.error) await supabase.from('tests').insert(rows.map(({ mode, ...rest }) => rest));
      } catch {}
    }
    try { localStorage.removeItem(RK); lsSet('stride_tests_dirty', '1'); } catch {}
    supabase.rpc('record_streak').then(({ data }) => { if (data && data.isNew) lsSet('stride_streak_pop', String(data.n)); }, () => lsSet('stride_streak_pending', '1'));
    const byId = {}; graded.forEach(g => { byId[g.id] = g; });
    const per = subs.map(s => {
      const list = papers[s] || [], correct = list.filter(x => byId[x.id] && byId[x.id].is_correct).length;
      return { subject: s, correct, total: list.length, score: list.length ? Math.round(correct / list.length * 100) : 0 };
    });
    setRes({ per, total: per.reduce((a, x) => a + x.score, 0), auto,
      review: all.map(x => ({ q: x, chosen: answers[x.id] || null, correct: (byId[x.id] || {}).correct || null, ok: !!(byId[x.id] || {}).is_correct })) });
    setPhase('result'); window.scrollTo(0, 0);
  }

  if (!premium) return (
    <div className="sim-wrap"><div className="sim-intro">
      <img src="icons/icon-192.png" alt="Stride" className="sim-logo" />
      <h1>JAMB Simulator</h1>
      <p className="sim-lock"><Lock size={16} /> Premium only</p>
      <p>180 Qs · 2 hours · /400. English + any 3.</p>
      <button className="start-btn" onClick={onUpgrade}>Unlock with Premium</button>
      <button className="start-btn ghost-btn" onClick={() => onExit(false)}>Back</button>
      <p className="sim-fine">By Stride · not JAMB.</p>
    </div></div>
  );

  if (phase === 'intro' || phase === 'loading') return (
    <div className="sim-wrap"><div className="sim-intro">
      <img src="icons/icon-192.png" alt="Stride" className="sim-logo" />
      <h1>JAMB Simulator</h1>
      <p>English + any <b>3</b> others.</p>
      <div className="sim-pick-label"><span>Subjects</span><span className="sim-pick-count">{others.length}/3</span></div>
      <div className="ez-chips sim-chips">
        <button type="button" className="ez-chip on locked" disabled aria-pressed="true" title="English is compulsory">
          <span className="ez-tick" aria-hidden="true"><Lock size={13} strokeWidth={2.6} /></span>
          <span className="ez-chip-main"><b>Use of English</b><small>Compulsory · 60 Qs</small></span>
        </button>
        {pool.map(x => { const on = others.includes(x); return (
          <button key={x} type="button" aria-pressed={on} className={'ez-chip' + (on ? ' on' : '')} onClick={() => toggleOther(x)}>
            <span className="ez-tick" aria-hidden="true">{on && <Check size={14} strokeWidth={3.4} />}</span>
            <span className="ez-chip-main"><b>{x}</b><small>40 Qs</small></span>
          </button>); })}
      </div>
      <p className="ez-note">{ready4 ? 'Ready: ' + subs.join(', ') + ' — 180 questions, 2 hours, scored /400.' : 'Pick ' + (3 - others.length) + ' more subject' + (3 - others.length === 1 ? '' : 's') + ' to start.'}</p>
      <button className="start-btn" disabled={phase === 'loading' || !ready4} onClick={begin}>
        {phase === 'loading' ? <><Loader size={18} className="spin" /> Loading your paper…</> : ready4 ? 'Start simulator' : 'Pick 3 (' + others.length + '/3)'}
      </button>
      <button className="start-btn ghost-btn" onClick={() => onExit(false)}>Back</button>
      <p className="sim-fine">By Stride · not JAMB.</p>
    </div></div>
  );

  if (phase === 'result' && res) return (
    <div className="sim-wrap"><div className="sim-intro sim-result">
      <p className="eyebrow">{res.auto ? 'Time up — auto-submitted' : 'Simulator complete'}</p>
      <div className="sim-total">{res.total}<small> / 400</small></div>
      {res.per.map(x => (
        <div key={x.subject} className="sim-score-row"><span>{x.subject}</span><small>{x.correct}/{x.total} correct</small><b>{x.score}/100</b></div>
      ))}
      <button className="start-btn" onClick={() => setReview(v => !v)}>{review ? 'Hide review' : 'Review answers'}</button>
      {review && <div className="sim-review">{res.review.map((r, i) => (
        <div key={i} className={'review-item ' + (r.ok ? 'correct' : 'wrong')}>
          <div className="review-q"><b>{r.q.subject} Q{i + 1}.</b> <Md inline text={r.q.question} /></div>
          <div className="review-ans"><div className="row"><span className="lbl">Your answer</span>
            <span className={'val ' + (r.ok ? 'good' : 'bad')}>{r.chosen ? <>{r.chosen.toUpperCase()} — <Md inline text={r.q['option_' + r.chosen] || ''} /></> : 'Not answered'}</span></div>
            {!r.ok && <div className="row"><span className="lbl">Correct</span><span className="val good">{r.correct ? <>{r.correct.toUpperCase()} — <Md inline text={r.q['option_' + r.correct] || ''} /></> : '—'}</span></div>}
          </div>
        </div>))}</div>}
      <button className="start-btn ghost-btn" onClick={() => onExit(true)}>Done</button>
      <p className="sim-fine">By Stride · not JAMB.</p>
    </div></div>
  );

  return (
    <div className="sim" ref={body}>
      <div className="sim-head">
        <div className="sim-cand">
          <div><span>Examination:</span> Stride JAMB Simulator</div>
          <div><span>Candidate:</span> {name}</div>
          <div><span>Subjects:</span> {subs.join(', ')}</div>
        </div>
        <div className="sim-head-r">
          <div className="sim-time-label">Remaining Time</div>
          <div className={'sim-time' + (left <= 300 ? ' danger' : '')}>{fmt(left)}</div>
          <div className="sim-head-btns">
            <button onClick={() => setDlg({ title: 'Instruction', body: 'Answer all questions. Use the subject tabs to switch papers any time. Green numbers in the palette are answered. Keyboard: A-D to answer, N next, P previous, S submit. The exam auto-submits when time runs out.', actions: [{ label: 'Got it', style: 'primary' }] })}>Instruction</button>
            <button onClick={() => { const i = qs.findIndex(x => !answers[x.id]); if (i >= 0) go(tab, i); else toast(subject + ' fully answered.'); }}>Edit</button>
            <button onClick={askSubmit}>Submit</button>
          </div>
        </div>
        <img src="icons/icon-192.png" alt="" className="sim-head-logo" />
      </div>

      <div className="sim-tabs" role="tablist">
        {subs.map((s, i) => {
          const list = papers[s] || [], done = list.filter(x => answers[x.id]).length;
          return <button key={s} role="tab" aria-selected={i === tab} className={i === tab ? 'on' : ''}
            onClick={() => go(i, pos[i] || 0)}>{isEnglish(s) ? 'Use of English' : s}<small>{done}/{list.length}</small></button>;
        })}
        <button className="sim-calc-btn" onClick={() => setCalc(v => !v)} aria-label="Calculator"><Calculator size={16} /></button>
        <button className="sim-exit" onClick={askExit}>Exit</button>
      </div>

      {short.length > 0 && <p className="sim-short">Bank short: {short.join(' · ')} — scores scale to /100 per subject.</p>}

      <main className="sim-main">
        {q ? <>
          <p className="sim-instr">{isEnglish(subject) ? 'Choose the option that best completes each sentence or answers the question.' : 'Answer all questions in this subject. Choose one option.'}</p>
          <div className="sim-qbox">
            <div className="sim-qnum">Question {idx + 1}</div>
            <div className="sim-qtext"><Md text={q.question} /></div>
            {/^(https?:\/\/|data:image\/(svg\+xml|png|jpeg);)/i.test(q.image_url || '') && <img className="q-img" src={q.image_url} alt="Question" loading="lazy" />}
            <div className="sim-opts">
              {['a', 'b', 'c', 'd'].map(k => q['option_' + k] ? (
                <label key={k} className={'sim-opt' + (answers[q.id] === k ? ' chosen' : '')}>
                  <input type="radio" name={'q' + q.id} checked={answers[q.id] === k} onChange={() => choose(k)} />
                  <b>{k.toUpperCase()}.</b><span><Md inline text={q['option_' + k]} /></span>
                </label>) : null)}
            </div>
          </div>
        </> : <p className="sim-instr">No questions loaded for {subject}.</p>}

        <div className="sim-nav">
          <button disabled={tab === 0 && idx === 0} onClick={() => move(-1)}>‹ Previous</button>
          <span>{answered} of {totalQs} answered</span>
          <button disabled={tab === subs.length - 1 && idx >= qs.length - 1} onClick={() => move(1)}>Next ›</button>
        </div>

        <div className="sim-palette" aria-label="Question palette">
          {qs.map((x, i) => (
            <button key={x.id} className={(answers[x.id] ? 'ans ' : '') + (i === idx ? 'cur' : '')} onClick={() => go(tab, i)}>{i + 1}</button>
          ))}
        </div>
      </main>

      {calc && <Calc onClose={() => setCalc(false)} />}
      <footer className="sim-foot">Stride JAMB Simulator · Simulator by Stride, not affiliated with JAMB</footer>
      {dlg && <Modal title={dlg.title} onClose={() => setDlg(null)} actions={dlg.actions}><p>{dlg.body}</p></Modal>}
    </div>
  );
}
