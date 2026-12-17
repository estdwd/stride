import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Pencil, Trash2, Upload, Copy, Search, Eraser } from '../icons';
import { Modal } from '../ui';
import { useToast } from './ctx';
import { friendly } from './common';
import { SUBJECTS, fmtN } from './common';
import { parseQInput, AI_PROMPT } from './bulk';

const DIFF = ['easy', 'medium', 'hard'];
const blank = { subject: SUBJECTS[0], difficulty: 'medium', year: '', section: '', question: '', option_a: '', option_b: '', option_c: '', option_d: '', answer: 'a', image_url: '', explanation: '' };

let CACHE = null;   // kept for the session so switching admin tabs does not download up to 5,000 questions again
async function fetchAll(force) {
  if (!force && CACHE) return CACHE;
  let rows = [], from = 0;
  for (;;) {
    const { data, error } = await supabase.from('questions').select('*').order('created_at', { ascending: false }).order('id').range(from, from + 999);
    if (error) throw error;
    rows = rows.concat(data || []);
    if (!data || data.length < 1000 || rows.length >= 5000) break;
    from += 1000;
  }
  CACHE = rows;
  return rows;
}

export default function Questions() {
  const toast = useToast();
  const [all, setAll] = useState(null), [err, setErr] = useState(false);
  const [subj, setSubj] = useState('all'), [year, setYear] = useState('all'), [diff, setDiff] = useState('all'), [q, setQ] = useState('');
  const [edit, setEdit] = useState(null), [bulk, setBulk] = useState(false), [delAll, setDelAll] = useState(false), [shown, setShown] = useState(60);

  const load = (force = true) => { setErr(false); fetchAll(force).then(setAll, e => { toast(friendly(e), true); setErr(true); }); };
  useEffect(() => { load(false); }, []);

  const subjects = useMemo(() => [...new Set([...SUBJECTS, ...((all || []).map(x => x.subject).filter(Boolean))])].sort(), [all]);
  const years = useMemo(() => [...new Set((all || []).map(x => x.year).filter(Boolean))].sort((a, b) => b - a), [all]);
  const list = useMemo(() => (all || []).filter(x =>
    (subj === 'all' || x.subject === subj) && (year === 'all' || String(x.year) === year) && (diff === 'all' || x.difficulty === diff) &&
    (!q.trim() || (x.question || '').toLowerCase().includes(q.trim().toLowerCase()))), [all, subj, year, diff, q]);

  async function remove(id) {
    if (!window.confirm('Delete this question?')) return;
    const { error } = await supabase.from('questions').delete().eq('id', id);
    if (error) return toast(friendly(error), true);
    toast('Deleted'); load();
  }

  return (
    <>
      <div className="adm-row-tools wrap">
        <button className="mini ok" onClick={() => setEdit({ ...blank, _new: true })}><Plus size={15} /> Add question</button>
        <button className="mini" onClick={() => setBulk(true)}><Upload size={15} /> Bulk upload</button>
        <button className="mini del" onClick={() => setDelAll(true)}><Eraser size={15} /> Delete by filter</button>
      </div>
      <div className="adm-search"><Search size={17} /><input className="field" placeholder="Search question text" value={q} onChange={e => { setQ(e.target.value); setShown(60); }} /></div>
      <div className="filters">
        <select className="field sel" value={subj} onChange={e => { setSubj(e.target.value); setShown(60); }}><option value="all">All subjects</option>{subjects.map(s => <option key={s}>{s}</option>)}</select>
        <select className="field sel" value={year} onChange={e => { setYear(e.target.value); setShown(60); }}><option value="all">All years</option>{years.map(y => <option key={y} value={y}>{y}</option>)}</select>
        <select className="field sel" value={diff} onChange={e => { setDiff(e.target.value); setShown(60); }}><option value="all">Any difficulty</option>{DIFF.map(d => <option key={d}>{d}</option>)}</select>
      </div>
      <p className="muted small">{all ? fmtN(list.length) + ' of ' + fmtN(all.length) + ' questions' : 'Loading…'}</p>
      {err && <button className="start-btn" onClick={load}>Try again</button>}
      <div className="qlist">
        {all && !list.length && <p className="empty">No questions match.</p>}
        {list.slice(0, shown).map(x => (
          <div className="qrow" key={x.id}>
            <div className="qrow-top"><span className="q-chip sub">{x.subject}</span>{x.year ? <span className="q-chip">{x.year}</span> : null}<span className={'q-chip diff ' + x.difficulty}>{x.difficulty}</span><span className="q-chip">ans {String(x.answer || '').toUpperCase()}</span></div>
            <p className="qrow-q">{x.question}</p>
            <div className="qrow-act"><button className="mini" onClick={() => setEdit({ ...x, year: x.year || '', section: x.section || '', image_url: x.image_url || '', explanation: x.explanation || '', _new: false })}><Pencil size={14} /> Edit</button><button className="mini del" onClick={() => remove(x.id)}><Trash2 size={14} /> Delete</button></div>
          </div>))}
        {list.length > shown && <button className="more-btn" onClick={() => setShown(s => s + 60)}>Show more ({list.length - shown} left)</button>}
      </div>

      {edit && <QEditor q={edit} subjects={subjects} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      {bulk && <Bulk onClose={() => setBulk(false)} onDone={() => { setBulk(false); load(); }} />}
      {delAll && <DeleteByFilter subjects={subjects} years={years} onClose={() => setDelAll(false)} onDone={() => { setDelAll(false); load(); }} />}
    </>
  );
}

function QEditor({ q: init, subjects, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(init); const [busy, setBusy] = useState(false);
  const set = (k, v) => setF(o => ({ ...o, [k]: v }));
  async function save() {
    const payload = {
      subject: f.subject.trim(), difficulty: f.difficulty, year: parseInt(f.year, 10) || null, section: (f.section || '').trim() || null,
      question: f.question.trim(), option_a: f.option_a.trim(), option_b: f.option_b.trim(), option_c: f.option_c.trim(), option_d: f.option_d.trim(),
      answer: f.answer, image_url: (f.image_url || '').trim() || null, explanation: (f.explanation || '').trim() || null
    };
    if (!payload.subject) return toast('Subject is required', true);
    if (!payload.question || !payload.option_a) return toast('Fill at least the question and option A', true);
    setBusy(true);
    const { error } = f._new ? await supabase.from('questions').insert([payload]) : await supabase.from('questions').update(payload).eq('id', f.id);
    setBusy(false);
    if (error) return toast(friendly(error), true);
    toast('Question saved'); onSaved();
  }
  return (
    <Modal title={f._new ? 'New question' : 'Edit question'} onClose={onClose} actions={[{ label: busy ? 'Saving…' : 'Save question', style: 'primary', close: false, onClick: save }, { label: 'Cancel', style: 'ghost' }]}>
      <div className="form">
        <label className="lbl">Subject</label><select className="field sel" value={f.subject} onChange={e => set('subject', e.target.value)}>{subjects.map(s => <option key={s}>{s}</option>)}</select>
        <div className="two"><div><label className="lbl">Difficulty</label><select className="field sel" value={f.difficulty} onChange={e => set('difficulty', e.target.value)}>{DIFF.map(d => <option key={d}>{d}</option>)}</select></div>
          <div><label className="lbl">Year</label><input className="field" type="number" value={f.year} onChange={e => set('year', e.target.value)} placeholder="optional" /></div></div>
        <label className="lbl">Section / topic</label><input className="field" value={f.section} onChange={e => set('section', e.target.value)} />
        <label className="lbl">Question</label><textarea className="field" rows={4} value={f.question} onChange={e => set('question', e.target.value)} />
        {['a', 'b', 'c', 'd'].map(k => <div key={k}><label className="lbl">Option {k.toUpperCase()}</label><input className="field" value={f['option_' + k]} onChange={e => set('option_' + k, e.target.value)} /></div>)}
        <label className="lbl">Correct answer</label><div className="seg">{['a', 'b', 'c', 'd'].map(k => <button key={k} className={f.answer === k ? 'on' : ''} onClick={() => set('answer', k)}>{k.toUpperCase()}</button>)}</div>
        <label className="lbl">Image URL (https)</label><input className="field" value={f.image_url} onChange={e => set('image_url', e.target.value)} placeholder="optional" />
        <label className="lbl">Explanation</label><textarea className="field" rows={3} value={f.explanation} onChange={e => set('explanation', e.target.value)} />
      </div>
    </Modal>
  );
}

function Bulk({ onClose, onDone }) {
  const toast = useToast();
  const [txt, setTxt] = useState(''), [busy, setBusy] = useState(false);
  const parsed = useMemo(() => parseQInput(txt, {}), [txt]);
  const ok = parsed.qs.length > 0 && parsed.errs.length === 0;
  async function upload() {
    if (!ok) return;
    setBusy(true);
    try {
      for (let i = 0; i < parsed.qs.length; i += 200) {
        const { error } = await supabase.from('questions').insert(parsed.qs.slice(i, i + 200));
        if (error) throw error;
      }
      toast(parsed.qs.length + ' questions uploaded'); onDone();
    } catch (e) { toast(friendly(e), true); setBusy(false); }
  }
  return (
    <Modal title="Upload questions" onClose={onClose} actions={[{ label: busy ? 'Uploading…' : 'Upload ' + (parsed.qs.length || '') + ' questions', style: 'primary', close: false, onClick: upload }, { label: 'Close', style: 'ghost' }]}>
      <p className="muted small">A header line sets the subject and year for every question under it. Then one question per line.</p>
      <pre className="qfmt">{`sub: Physics, year: 2019\nA body moves at constant velocity when A. the net force is zero B. the force is constant C. there is no friction D. it has no mass, ans: A, why: Newton's first law`}</pre>
      <button className="mini" onClick={() => navigator.clipboard.writeText(AI_PROMPT).then(() => toast('Prompt copied'), () => toast('Could not copy', true))}><Copy size={14} /> Copy AI prompt</button>
      <textarea className="field" style={{ minHeight: 170, fontFamily: 'monospace', marginTop: 12 }} placeholder="Paste questions here…" value={txt} onChange={e => setTxt(e.target.value)} />
      <div className="prev">
        {!txt.trim() ? null : <p className={ok ? 'ok-t' : 'err-t'}>{parsed.qs.length} ready{parsed.errs.length ? ' · ' + parsed.errs.length + ' problem' + (parsed.errs.length === 1 ? '' : 's') : ''}</p>}
        {parsed.errs.slice(0, 4).map((e, i) => <p key={i} className="err-t small">Line {e.line}: {e.msg}</p>)}
        {parsed.qs.slice(0, 3).map((q, i) => <p key={i} className="small muted">{q.subject} · {q.question.slice(0, 90)}</p>)}
      </div>
    </Modal>
  );
}

function DeleteByFilter({ subjects, years, onClose, onDone }) {
  const toast = useToast();
  const [s, setS] = useState(subjects[0]), [y, setY] = useState('all'), [confirm, setConfirm] = useState(''), [busy, setBusy] = useState(false);
  async function go() {
    if (confirm.trim() !== 'DELETE') return toast('Type DELETE first', true);
    setBusy(true);
    let qb = supabase.from('questions').delete({ count: 'exact' }).eq('subject', s);
    if (y !== 'all') qb = qb.eq('year', parseInt(y, 10));
    const { error, count } = await qb;
    setBusy(false);
    if (error) return toast(friendly(error), true);
    toast(fmtN(count) + ' questions deleted'); onDone();
  }
  return (
    <Modal title="Delete questions by filter" onClose={onClose} actions={[{ label: busy ? 'Deleting…' : 'Delete matching', style: 'danger', close: false, onClick: go }, { label: 'Cancel', style: 'ghost' }]}>
      <p className="muted small">Removes every question in the subject (and year, if chosen). This cannot be undone.</p>
      <label className="lbl">Subject</label><select className="field sel" value={s} onChange={e => setS(e.target.value)}>{subjects.map(x => <option key={x}>{x}</option>)}</select>
      <label className="lbl">Year</label><select className="field sel" value={y} onChange={e => setY(e.target.value)}><option value="all">All years</option>{years.map(x => <option key={x} value={x}>{x}</option>)}</select>
      <input className="field" placeholder="Type DELETE to confirm" value={confirm} onChange={e => setConfirm(e.target.value)} style={{ marginTop: 12 }} />
    </Modal>
  );
}
