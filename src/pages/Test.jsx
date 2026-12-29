import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { lsGet, lsSet, lsJson } from '../lib/swr';
import { ownMistakes, getMistakes } from '../lib/data';
import { pickLocal, explanationsLocal, helpLocal } from '../lib/qbank';
import { earn, askAI, spend, loadPoints, setPoints } from '../lib/points';
import { useDev } from '../lib/dev';
import Mascot from '../components/Mascot';
import { useBuddy } from '../lib/buddy';
import { ymd } from '../lib/streak';
import { math } from '../lib/math';
import Md from '../components/Md';
import { Modal } from '../ui';
import { X, LayoutGrid, ChevronLeft, ChevronRight, Check, Flag, Flame, ListChecks, Share2, RotateCcw, Home, ArrowLeft, Target, Loader, BookX } from '../icons';

const RK = 'stride_test_resume', EXP_KEY = 'stride_exp_cache';
const fmtT = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const safeImg = u => (/^(https?:\/\/|data:image\/(svg\+xml|png|jpeg);)/i.test(u || '') ? u : null);

async function loadExplanations(ids, toast) {
  const cache = lsJson(EXP_KEY, {}), out = {}, need = [];
  ids.forEach(i => { if (cache[i]) out[i] = cache[i]; else need.push(i); });
  if (need.length) {
    try { const loc = await explanationsLocal(need); Object.assign(out, loc); need.splice(0, need.length, ...need.filter(i => !loc[String(i)])); } catch {}
  }
  if (need.length) {
    let rows = null;
    try { const r = await supabase.rpc('question_explanations', { p_ids: need }); if (!r.error) rows = r.data; } catch {}
    if (!rows || !rows.length) { try { const r = await supabase.from('questions').select('id, explanation').in('id', need); if (!r.error) rows = r.data; } catch {} }
    (rows || []).forEach(r => { if (r && r.explanation) { out[String(r.id)] = r.explanation; cache[String(r.id)] = r.explanation; } });
    try { const ks = Object.keys(cache); if (ks.length > 600) ks.slice(0, ks.length - 600).forEach(k => delete cache[k]); localStorage.setItem(EXP_KEY, JSON.stringify(cache)); } catch {}
    if (!rows) toast('Explanations could not load. Check your connection.');
  }
  return out;
}

async function loadQuestions(cfg, S, user, subjects, toast) {
  if (cfg.retry) return ownMistakes(user.id, subjects).filter(x => !cfg.dueOnly || !x.due || x.due <= Date.now()).slice(0, cfg.count || 20).map(x => ({ ...x }));
  if (Array.isArray(cfg.custom) && cfg.custom.length) {
    cfg.custom.forEach((c, i) => { if (c.explanation) S.customExp['n' + i] = c.explanation; if (c.answer) (S.customAns = S.customAns || {})['n' + i] = c.answer; });
    return cfg.custom.map(({ answer, explanation, ...q }, i) => ({ id: 'n' + i, subject: cfg.subjects[0], year: null, difficulty: 'medium', section: null, image_url: null, ...q }));
  }
  const key = 'qs_' + btoa(JSON.stringify({ s: cfg.subjects, y: cfg.year || 'all', c: cfg.count, d: cfg.difficulty || 'medium' }));
  try {
    const data = await Promise.race([pickLocal(cfg.subjects, cfg.year || 'all', cfg.count, cfg.difficulty || 'medium'), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 25000))]);
    if (data && data.length) lsSet(key, JSON.stringify(data));
    return data || [];
  } catch (e) {
    const hit = lsJson(key, null);
    if (hit && hit.length) { toast('Offline — using saved questions.'); return hit; }
    throw e;
  }
}

// a day only counts toward the streak once a test is submitted (one server call, idempotent per day)
async function countStreak() {
  try {
    const { data, error } = await supabase.rpc('record_streak');
    if (error || !data) throw error || new Error('no data');
    try { lsSet('stride_streak_pending', '0'); } catch {}
    if (data.isNew) lsSet('stride_streak_pop', String(data.n));
    return { n: data.n, isNew: !!data.isNew, last_login_date: data.last_login_date };
  } catch { lsSet('stride_streak_pending', '1'); return { n: 0, isNew: false, queued: true }; }
}

function useCountUp(to, ms = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => { const t0 = performance.now(); let id; const f = n => { const k = Math.min(1, (n - t0) / ms); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [to]);
  return v;
}

export default function Test({ cfg: c0, user, profile, subjects, target, onExit, onStreak, toast }) {
  const [cfg] = useState(() => ({ ...c0, sid: c0.sid || 's' + Date.now() }));
  const [phase, setPhase] = useState('loading'); const [attempt, setAttempt] = useState(0);           // loading | quiz | result | review | empty
  const [empty, setEmpty] = useState({ title: '', msg: '' });
  const [qs, setQs] = useState([]), [answers, setAnswers] = useState({}), [flags, setFlags] = useState({}), [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(null), [grid, setGrid] = useState(false), [dlg, setDlg] = useState(null);
  const [res, setRes] = useState(null), [rvOnly, setRvOnly] = useState(false);
  const [help, setHelp] = useState(null); const dev = useDev(user.id, profile); const [devShow, setDevShow] = useState(false), [devAll, setDevAll] = useState(false); const tapCount = useRef({}); const buddy = useBuddy(user.id);
  const S = useRef({ startedAt: 0, endsAt: 0, submitting: false, qStart: 0, qTimes: {}, customExp: {}, timer: 0 }).current;
  const live = useRef({}); live.current = { qs, answers, flags, idx };
  const submitRef = useRef(null), body = useRef(null);

  const save = useCallback(() => {
    const { qs, answers, flags, idx } = live.current;
    if (!qs.length || S.submitting) return;
    lsSet(RK, JSON.stringify({ sid: cfg.sid, uid: user.id, cfg, questions: qs, answers, flags, idx, startedAt: S.startedAt, endsAt: S.endsAt, customExp: S.customExp, customAns: S.customAns || {}, ts: Date.now() }));
  }, [cfg, user.id]);
  const clearProgress = () => { try { localStorage.removeItem(RK); } catch {} };

  function startTimer(min, abs) {
    S.endsAt = abs || Date.now() + min * 60000;
    clearInterval(S.timer);
    const step = () => {
      const s = Math.round((S.endsAt - Date.now()) / 1000);
      setLeft(Math.max(0, s));
      if (s <= 0) { clearInterval(S.timer); toast("Time's up — submitting your answers."); submitRef.current(true); }
    };
    step(); S.timer = setInterval(step, 1000);
  }

  useEffect(() => {
    let off = false;
    (async () => {
      let resumed = null;
      const r = lsJson(RK, null);
      if (r && r.uid === user.id && r.sid === cfg.sid && Date.now() - r.ts < 864e5) resumed = r; else if (r) clearProgress();
      let loaded = [];
      try { loaded = resumed ? resumed.questions : await loadQuestions(cfg, S, user, subjects, toast); }
      catch { if (!off) { setEmpty({ title: 'Could not load questions', msg: 'The questions took too long to load. Check your connection and try again.' }); setPhase('empty'); } return; }
      if (off) return;
      if (!loaded.length) { setEmpty({ title: 'No questions yet', msg: 'There are no questions for ' + cfg.subjects.join(', ') + (cfg.year && cfg.year !== 'all' ? ' in ' + cfg.year : '') + '. Try a different subject or year.' }); setPhase('empty'); return; }
      S.startedAt = Date.now(); setQs(loaded);
      if (resumed) { setAnswers(resumed.answers || {}); setFlags(resumed.flags || {}); S.customExp = resumed.customExp || {}; S.customAns = resumed.customAns || {}; setIdx(Math.min(resumed.idx || 0, loaded.length - 1)); S.startedAt = resumed.startedAt || S.startedAt; toast('Welcome back — your progress was restored.'); }
      setPhase('quiz');
      if (cfg.mode === 'timed') { if (cfg.time > 0) startTimer(cfg.time, resumed && resumed.endsAt); }
      else if (cfg.mode === 'mock') startTimer(cfg.time || 120, resumed && resumed.endsAt);
    })();
    const hide = () => { if (document.hidden) save(); };
    window.addEventListener('pagehide', save); document.addEventListener('visibilitychange', hide);
    return () => { off = true; clearInterval(S.timer); window.removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', hide); };
  }, [attempt]);

  useEffect(() => { if (phase === 'quiz') { save(); S.qStart = Date.now(); } }, [idx, answers, flags, phase]);
  useLayoutEffect(() => { if (phase === 'quiz' || phase === 'review') { math(body.current); window.scrollTo(0, 0); if (body.current) body.current.scrollTop = 0; } }, [idx, phase, rvOnly]);

  const q = qs[idx];
  const choose = k => {
    if (!answers[q.id]) S.qTimes[q.id] = Math.max(0, Date.now() - (S.qStart || Date.now())) / 1000;
    setAnswers(a => ({ ...a, [q.id]: k }));
  };
  const isPractice = cfg.mode === 'practice' || cfg.retry;
  const tapQuestion = () => {
    if (!isPractice || !q || help) return;
    const n = (tapCount.current[q.id] || 0) + 1; tapCount.current[q.id] = n;
    if (n >= 5) { tapCount.current[q.id] = 0; setHelp({ qid: q.id, stage: 'ask' }); try { navigator.vibrate && navigator.vibrate(20); } catch {} }
  };
  const payHelp = async () => {
    if (!help) return;
    if (loadPoints(user.id).balance < 500) { toast('Not enough Stride Points — Buddy help costs 500.'); return; }
    let got = null;
    try { got = q.correct ? { answer: q.correct, explanation: q.exp || '' } : (S.customAns && S.customAns[q.id]) ? { answer: S.customAns[q.id], explanation: S.customExp[q.id] || '' } : await helpLocal(q.id); } catch {}
    if (!got || !got.answer) { toast('Buddy could not find that answer. No points taken.'); return; }
    if (!spend(user.id, 500, 'Buddy help — answer revealed')) { toast('Not enough Stride Points — Buddy help costs 500.'); return; }
    setAnswers(a => ({ ...a, [q.id]: got.answer }));
    setHelp({ qid: q.id, stage: 'revealed', answer: got.answer, explanation: got.explanation || '' });
  };
  const toggleFlag = () => setFlags(f => { const n = { ...f }; if (n[q.id]) delete n[q.id]; else n[q.id] = 1; return n; });

  const devAnswer = async x => x.correct || (S.customAns && S.customAns[x.id]) || (await helpLocal(x.id).catch(() => null))?.answer || null;
  const devRevealAll = async () => { const next = { ...answers }; for (const x of qs) { const a = await devAnswer(x); if (a) next[x.id] = a; } setAnswers(next); setDevAll(true); toast('Dev: all answers filled'); };
  function confirmExit() {
    if (!qs.length || S.submitting || phase !== 'quiz') { onExit(phase === 'result' || phase === 'review'); return; }
    setDlg({ title: 'Leave the test?', body: 'Your progress is saved. You can resume from your dashboard' + (S.endsAt ? ' (the timer keeps running).' : '.'),
      actions: [{ label: 'Stay', style: 'ghost' }, { label: 'Save & exit', style: 'primary', onClick: () => { save(); onExit(false); } },
        { label: 'Discard', style: 'danger', onClick: () => { clearProgress(); try { localStorage.removeItem('stride_test_config'); } catch {} onExit(false); } }] });
  }
  function askSubmit() {
    const n = Object.keys(answers).length, lf = qs.length - n, fl = Object.keys(flags).length;
    if (lf > 0) setDlg({ title: 'Submit now?', body: `You still have ${lf} unanswered question${lf === 1 ? '' : 's'}${fl ? ' and ' + fl + ' flagged' : ''}. Unanswered ones will be marked wrong.`,
      actions: [{ label: 'Keep going', style: 'ghost' }, { label: 'Submit anyway', style: 'primary', onClick: () => submitRef.current(false) }] });
    else submit(false);
  }

  async function submit() {
    if (S.submitting) return;
    S.submitting = true; clearInterval(S.timer);
    const { qs, answers, flags } = live.current, total = qs.length;
    const timeTaken = S.startedAt ? Math.round((Date.now() - S.startedAt) / 1000) : 0;
    let graded = [], savedByRpc = false;
    const isCustom = Array.isArray(cfg.custom) && cfg.custom.length;
    /* Extra/custom/note questions (ids like extra-…, n0) are not in the
       database, so sending them to submit_test fails the whole submit.
       Grade those locally; only real DB ids go to the RPC. If the RPC
       fails or returns less than asked, grade everything locally from the
       cached bank and save the test row best-effort — the result screen
       is never blocked. */
    const isDbId = id => /^\d+$/.test(String(id)) || /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(String(id));
    const localGrade = async list => {
      const out = [];
      for (const x of list) {
        let c = x.correct || (S.customAns && S.customAns[x.id]) || null;
        if (!c) { try { const h = await helpLocal(x.id); c = h && h.answer; } catch {} }
        out.push({ id: x.id, is_correct: !!c && answers[x.id] === c, correct: c || null });
      }
      return out;
    };
    if (cfg.retry) graded = qs.map(x => ({ id: x.id, is_correct: answers[x.id] === x.correct, correct: x.correct }));
    else if (isCustom) graded = await localGrade(qs);
    else {
      const dbQs = qs.filter(x => isDbId(x.id)), localQs = qs.filter(x => !isDbId(x.id));
      let rpcGraded = null;
      if (dbQs.length) {
        try {
          const payload = {}; dbQs.forEach(x => { payload[x.id] = answers[x.id] || null; });
          const { data, error } = await supabase.rpc('submit_test', { p_mode: cfg.mode, p_answers: payload, p_note: cfg.noteId || null });
          if (error) throw error;
          if (Array.isArray(data) && data.length) { rpcGraded = data; savedByRpc = !localQs.length; }
        } catch { rpcGraded = null; }
      }
      const have = new Set((rpcGraded || []).map(g => String(g.id)));
      const missing = qs.filter(x => !have.has(String(x.id)));
      graded = [...(rpcGraded || []), ...(missing.length ? await localGrade(missing) : [])];
      if (!savedByRpc) {
        /* Best-effort direct save: one row per subject, same timestamp.
           Column sets shrink until one is accepted; failure never blocks. */
        try {
          const byId0 = {}; graded.forEach(g => { byId0[g.id] = g; });
          const per = {};
          qs.forEach(x => { const sub = x.subject || cfg.subjects[0] || 'Mixed'; per[sub] = per[sub] || { score: 0, total: 0 }; per[sub].total++; if (byId0[x.id] && byId0[x.id].is_correct) per[sub].score++; });
          const when = new Date().toISOString();
          const rows = Object.entries(per).map(([subject, v]) => ({ user_id: user.id, subject, score: v.score, total: v.total, mode: cfg.mode, date: when }));
          let r = await supabase.from('tests').insert(rows);
          if (r.error) r = await supabase.from('tests').insert(rows.map(({ mode, ...rest }) => rest));
          if (r.error) await supabase.from('tests').insert(rows.map(({ subject, mode, date, ...rest }) => rest));
        } catch {}
      }
    }
    lsSet('stride_tests_dirty', '1');
    const expMap = { ...S.customExp };
    try { const ids = qs.map(x => String(x.id)).filter(i => !/^n\d+$/.test(i)); if (ids.length) Object.assign(expMap, await loadExplanations(ids, toast)); } catch {}
    qs.forEach(x => { if (x.exp && !expMap[x.id]) expMap[x.id] = x.exp; });

    let correct = 0; const bySubject = {}, review = [], byId = {};
    graded.forEach(g => { byId[g.id] = g; });
    qs.forEach(x => {
      const g = byId[x.id] || {}, sub = x.subject || 'Mixed';
      bySubject[sub] = bySubject[sub] || { score: 0, total: 0 };
      bySubject[sub].total++;
      if (g.is_correct) { correct++; bySubject[sub].score++; }
      review.push({ t: S.qTimes[x.id] != null ? S.qTimes[x.id] : null, q: x, chosen: answers[x.id] || null, correct: g.correct || null, isCorrect: !!g.is_correct, exp: expMap[x.id] || '', subject: sub, flagged: !!flags[x.id] });
    });
    try { localStorage.removeItem('stride_test_config'); } catch {}
    clearProgress();

    // mistake bank: add misses, drop anything now answered correctly
    try {
      let bank = getMistakes(user.id); const missed = [];
      qs.forEach(x => {
        const g = byId[x.id] || {};
        if (/^n\d+$/.test(String(x.id))) return;
        const prev = bank.find(m => String(m.id) === String(x.id));
        bank = bank.filter(m => String(m.id) !== String(x.id));
        if (!g.is_correct && g.correct) {
          const miss = prev ? (prev.misses || 1) + 1 : 1, days = miss <= 1 ? 1 : miss === 2 ? 3 : 7;
          missed.push({ misses: miss, due: Date.now() + days * 86400000, id: x.id, question: x.question, option_a: x.option_a, option_b: x.option_b, option_c: x.option_c, option_d: x.option_d, subject: x.subject, year: x.year, difficulty: x.difficulty, image_url: x.image_url || null, correct: g.correct, exp: expMap[x.id] || '' });
        }
      });
      lsSet('stride_mistakes_' + user.id, JSON.stringify(missed.concat(bank).slice(0, 300)));
    } catch {}
    const streak = cfg.retry ? null : await countStreak();
    if (streak && streak.isNew && onStreak) onStreak(streak);
    if (streak && streak.queued) toast('Result saved. Your streak will count as soon as you are back online.');
    const pctv = Math.round(correct / total * 100);
    const subs = Object.values(bySubject), avg = subs.length ? subs.reduce((a, s) => a + s.score / s.total, 0) / subs.length : 0;
    const jamb = Math.round(avg * 400);
    try { localStorage.setItem('stride_result_' + Date.now(), JSON.stringify({ pct: pctv, jamb, total, correct, date: new Date().toISOString(), mode: cfg.mode })); } catch {}
    setRes({ correct, total, bySubject, timeTaken, review, streak, pct: pctv, jamb });
    setPhase('result'); window.scrollTo(0, 0);
  }
  submitRef.current = submit;

  const fl = Object.keys(flags).length, nAns = Object.keys(answers).length;
  return (
    <div className="test" ref={body}>
      <header className="test-header">
        <button className="round-btn sm" onClick={confirmExit} aria-label="Exit test"><X size={18} /></button>
        <div className="progress-wrap">
          {phase === 'quiz' && <>
            <div className="progress-top"><span>Question <b>{idx + 1}</b> of <b>{qs.length}</b></span><span>{nAns} answered</span></div>
            <div className="progress-bar"><div style={{ width: ((idx + 1) / qs.length * 100) + '%' }} /></div></>}
        </div>
        {phase === 'quiz' && left != null && <div className={'timer' + (left <= 60 ? ' danger' : left <= 300 ? ' warn' : '')}>{fmtT(left)}</div>}
        {phase === 'quiz' && <button className="round-btn sm" onClick={() => setGrid(true)} aria-label="Question navigator"><LayoutGrid size={18} /></button>}
      </header>

      <main className="test-main">
        {phase === 'loading' && <div className="empty-state"><div className="em-ic spin"><Loader size={34} /></div><h2>Loading questions…</h2><p>Hang on a second.</p></div>}
        {phase === 'empty' && <div className="empty-state"><div className="em-ic"><BookX size={34} /></div><h2>{empty.title}</h2><p>{empty.msg}</p><button className="start-btn" onClick={() => { setPhase('loading'); setAttempt(a => a + 1); }}><RotateCcw size={18} /> Try again</button><button className="start-btn ghost-btn" onClick={() => onExit(false)}><ArrowLeft size={18} /> Back to practice</button></div>}

        {phase === 'quiz' && q && <>
          <div className="q-card" onClick={tapQuestion}>
            <div className="q-meta">
              <span className="q-chip num">Q{idx + 1}</span><span className="q-chip sub">{q.subject}</span>
              {q.year ? <span className="q-chip">{q.year}</span> : null}
              {q.difficulty ? <span className={'q-chip diff ' + q.difficulty}>{q.difficulty}</span> : null}
              <button className={'q-chip flagbtn' + (flags[q.id] ? ' on' : '')} onClick={toggleFlag}><Flag size={12} /> {flags[q.id] ? 'Flagged' : 'Flag'}</button>
            </div>
            <div className="q-text"><Md text={q.question} /></div>{help && help.stage === 'revealed' && help.qid === q.id && <p className="helped-tag">Buddy helped ✓</p>}
            {safeImg(q.image_url) && <img className="q-img" src={safeImg(q.image_url)} alt="Question" loading="lazy" />}
          </div>
          {dev && <div className="dev-bar"><b>Dev mode</b>
            <button onClick={() => setDevShow(s => !s)}>{devShow ? 'Hide answer' : 'See answer'}</button>
            <button onClick={async () => { const a = await devAnswer(q); if (a) { setAnswers(s => ({ ...s, [q.id]: a })); toast('Dev: answer filled'); } }}>Fill answer</button>
            <button onClick={() => setIdx(i => Math.min(qs.length - 1, i + 1))}>Skip question</button>
            <button onClick={devRevealAll}>Get all answers</button>
            <button onClick={() => { setPoints(user.id, loadPoints(user.id).balance + 500); toast('Dev: +500 points'); }}>+500 points</button>
            <button onClick={() => { setPoints(user.id, 0); toast('Dev: points set to 0'); }}>Points = 0</button>
          </div>}
          {dev && devShow && <DevAnswer q={q} customAns={S.customAns} />}
          <div className="options">
            {['a', 'b', 'c', 'd'].map(k => q['option_' + k] ? (
              <button key={k} className={'opt' + (answers[q.id] === k ? ' chosen' : '')} onClick={() => choose(k)}><span className="opt-key">{k}</span><span className="opt-txt"><Md inline text={q['option_' + k]} /></span></button>) : null)}
          </div>
        </>}

        {phase === 'result' && res && <Result res={res} cfg={cfg} target={target} user={user}
          onReview={() => { setRvOnly(false); setPhase('review'); }} onHome={() => onExit(true)} toast={toast}
          onRetry={() => { onExit(true, { retry: true, mode: 'practice', subjects: ['Mistakes'], year: 'all', count: 20, sid: 'r' + Date.now() }); }}
          mistakes={ownMistakes(user.id, subjects).length} />}

        {phase === 'review' && res && <>
          <header className="rv-head"><h1>Review</h1><button className="round-btn sm" onClick={() => setPhase('result')} aria-label="Back to result"><ArrowLeft size={18} /></button></header>
          {(() => { const ts = res.review.map(r => r.t).filter(t => t != null); return ts.length ? <p className="muted">Avg time per question: {(ts.reduce((a, b) => a + b, 0) / ts.length).toFixed(1)}s</p> : null; })()}
          <div className="rv-tabs"><button className={rvOnly ? '' : 'on'} onClick={() => setRvOnly(false)}>All</button><button className={rvOnly ? 'on' : ''} onClick={() => setRvOnly(true)}>Wrong only</button></div>
          <div className="review-list">
            {res.review.map((r, i) => ({ r, i })).filter(x => !rvOnly || !x.r.isCorrect).map(({ r, i }, n) => (
              <div key={i} className={'review-item ' + (r.isCorrect ? 'correct' : 'wrong')} style={{ animationDelay: Math.min(n, 12) * 40 + 'ms' }}>
                <div className="review-q"><b>Q{i + 1}.</b> <Md inline text={r.q.question} />{r.flagged && <Flag size={13} className="flagged" />}</div>
                <div className="review-ans">
                  <div className="row"><span className="lbl">Your answer</span><span className={'val ' + (r.isCorrect ? 'good' : 'bad')}>{r.chosen ? <>{r.chosen.toUpperCase()} — <Md inline text={r.q['option_' + r.chosen] || ''} /></> : 'Not answered'}</span></div>
                  {!r.isCorrect && <div className="row"><span className="lbl">Correct</span><span className="val good">{r.correct ? <>{r.correct.toUpperCase()} — <Md inline text={r.q['option_' + r.correct] || ''} /></> : '—'}</span></div>}
                </div>
                {r.exp ? <div className="review-exp"><b>Explanation</b><Md text={r.exp} /></div> : null}
              </div>
            ))}
            {rvOnly && !res.review.some(r => !r.isCorrect) && <p className="muted center">Nothing wrong here.</p>}
          </div>
        </>}
      </main>

      {phase === 'quiz' && (
        <nav className="nav-bar">
          <button className="nav-btn prev" disabled={idx === 0} onClick={() => setIdx(i => i - 1)}><ChevronLeft size={18} /> Prev</button>
          {idx < qs.length - 1
            ? <button className="nav-btn next" onClick={() => setIdx(i => i + 1)}>Next <ChevronRight size={18} /></button>
            : <button className="nav-btn submit" onClick={askSubmit}>Submit <Check size={18} /></button>}
        </nav>)}

      {grid && (
        <div className="sheet-wrap" onClick={() => setGrid(false)}>
          <div className="sheet" role="dialog" aria-label="Questions" onClick={e => e.stopPropagation()}>
            <div className="sheet-grab" /><div className="sheet-head"><h3>Questions</h3><button className="round-btn sm" onClick={() => setGrid(false)} aria-label="Close"><X size={18} /></button></div>
            <div className="sheet-list">
              {Object.entries(qs.reduce((g, x, i) => { const s = x.subject || 'Mixed'; (g[s] = g[s] || []).push(i); return g; }, {})).map(([s, ids]) => (
                <div key={s}><h4 className="cells-h">{s}</h4><div className="cells">{ids.map(i => <button key={i} className={'cell' + (answers[qs[i].id] ? ' ans' : '') + (flags[qs[i].id] ? ' flag' : '') + (i === idx ? ' cur' : '')} onClick={() => { setIdx(i); setGrid(false); }}>{i + 1}</button>)}</div></div>))}
              <div className="legend"><span>{nAns} answered</span><span>{qs.length - nAns} left</span><span>{fl} flagged</span></div>
            </div>
          </div>
        </div>)}
      {help && phase === 'quiz' && (
        <div className="sheet-wrap" onClick={() => setHelp(null)}>
          <div className="sheet help-sheet" role="dialog" aria-label="Buddy help" onClick={e => e.stopPropagation()}>
            <div className="sheet-grab" />
            <div className="help-buddy"><Mascot colour={buddy.colour} size={92} mood={help.stage === 'revealed' ? 'proud' : 'surprised'} follow interactive enter /></div>
            {help.stage === 'ask' ? <>
              <h3 className="help-title">Need help?</h3>
              <p className="muted center">Your Buddy can reveal the answer and explanation for this question.</p>
              <p className="help-cost">500 Stride Points · you have {loadPoints(user.id).balance}</p>
              <button className="start-btn help-pay" onClick={payHelp}>Pay 500 points</button>
              <button className="start-btn ghost-btn" onClick={() => setHelp(null)}>No thanks</button>
            </> : <>
              <h3 className="help-title">Answer: {String(help.answer).toUpperCase()} — <Md inline text={q['option_' + help.answer] || ''} /></h3>
              {help.explanation ? <div className="muted help-exp" style={{lineHeight:1.55}}><Md text={help.explanation} /></div> : <p className="muted center">That option is now selected for you.</p>}
              <button className="start-btn help-pay" onClick={() => setHelp(null)}>Got it</button>
            </>}
          </div>
        </div>)}
      {dlg && <Modal title={dlg.title} onClose={() => setDlg(null)} actions={dlg.actions}><p>{dlg.body}</p></Modal>}
    </div>
  );
}

function DevAnswer({ q, customAns }) {
  const [a, setA] = useState(q.correct || (customAns && customAns[q.id]) || null);
  useEffect(() => { let off = false; if (!a) helpLocal(q.id).then(r => { if (!off && r) setA(r.answer); }).catch(() => {}); return () => { off = true; }; }, [q.id]);
  return <div className="dev-ans">Dev answer: <b>{a ? <>{String(a).toUpperCase()} — <Md inline text={q['option_' + a] || ''} /></> : 'loading…'}</b></div>;
}
function Result({ res, cfg, target, user, onReview, onHome, onRetry, mistakes, toast }) {
  const { correct, total, bySubject, timeTaken, streak, pct, jamb } = res;
  const jn = useCountUp(jamb), [rank, setRank] = useState(null);
  useEffect(() => { earn(user.id, 10 + correct * 2, 'Test finished (' + correct + '/' + total + ' correct)', 'test:' + (cfg.sid || (total + ':' + correct))); }, []);
  useEffect(() => {
    if (cfg.retry) return;
    supabase.rpc('leaderboard_v2', { p_days: 0, p_subject: null, p_course: null }).then(({ data }) => { const i = (data || []).findIndex(r => r.id === user.id); if (i >= 0) setRank(i + 1); }, () => {});
  }, []);
  async function share() {
    const text = `I scored ${pct}% (${correct}/${total}) on Stride. Estimated JAMB: ${jamb}/400.`, url = location.origin + location.pathname.replace(/[^/]*$/, '');
    if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text + ' ' + url); toast('Copied to clipboard'); } catch { window.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + url), '_blank'); }
  }
  return (
    <div className="result-screen">
      <div className="result-hero">
        <div className={'result-pct ' + (pct >= 75 ? 'good' : pct >= 50 ? 'mid' : '')}>{pct}%</div>
        <div className="result-sub">{correct} of {total} correct</div>
        <div className="result-time">Completed in {fmtT(timeTaken)}</div>
      </div>
      {!cfg.retry && (
        <div className="jamb"><div className="k">{cfg.mode === 'mock' ? 'JAMB score' : 'Estimated JAMB score'}</div><div className="v">{jn}<small> / 400</small></div>
          {target ? <div className={'gap ' + (jamb >= target ? 'good' : 'low')}><Target size={14} /> {jamb >= target ? (jamb - target) + ' above your target of ' + target : (target - jamb) + ' to go for your target of ' + target}</div> : null}</div>)}
      {rank && <p className="percentile">You're #{rank} on the all-time leaderboard</p>}
      {streak && !streak.queued && <div className={'streak-banner' + (streak.isNew ? ' fresh' : '')}><Flame size={30} /><div><b>{streak.n}-day streak</b><span>{streak.isNew ? 'Locked in for today. Keep it going tomorrow.' : 'Already counted today.'}</span></div></div>}
      {Object.keys(bySubject).length > 0 && (
        <div className="result-breakdown"><h3>By subject</h3>
          {Object.entries(bySubject).map(([s, v]) => { const p = Math.round(v.score / v.total * 100); return (
            <div key={s} className={'subj-row ' + (p >= 75 ? '' : p >= 50 ? 'mid' : 'lo')}><span className="name">{s}</span><span className="score">{v.score}/{v.total}</span><div className="bar"><div style={{ width: p + '%' }} /></div></div>); })}
        </div>)}
      <div className="result-actions">
        <button className="nav-btn next" onClick={onReview}><ListChecks size={18} /> Review answers</button>
        {res.review && res.review.some(r => !r.isCorrect) && <button className="nav-btn next" onClick={() => {
          const wrong = res.review.filter(r => !r.isCorrect).slice(0, 8);
          askAI('Correct my wrong answers very simply, one by one. For each: why my answer is wrong, why the correct one is right, and a memory trick.\n\n' + wrong.map((r, i) => (i + 1) + '. ' + r.q.question + '\nMy answer: ' + (r.chosen ? r.chosen.toUpperCase() + ' — ' + (r.q['option_' + r.chosen] || '') : 'Not answered') + '\nCorrect: ' + (r.correct ? r.correct.toUpperCase() + ' — ' + (r.q['option_' + r.correct] || '') : '?')).join('\n\n'));
          onHome();
        }}>Correct my wrongs with AI</button>}
        <button className="nav-btn next" onClick={share}>Share <Share2 size={18} /></button>
        {mistakes > 0 && !cfg.retry && <button className="nav-btn prev" onClick={onRetry}><RotateCcw size={18} /> Retry missed ({mistakes})</button>}
        <button className="nav-btn prev" onClick={onHome}><Home size={18} /> Back to app</button>
      </div>
    </div>
  );
}
