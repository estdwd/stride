import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Trash2, Plus, Eye, EyeOff, Bell, BellOff } from '../icons';
import { useToast } from './ctx';
import { friendly } from './common';
import { SUBJECTS, AUDIENCES, EXPIRY, expiresFrom, fmtDate } from './common';
import { parseNoteQs } from './bulk';

const SUB = [['notes', 'Notes'], ['challenges', 'Challenges'], ['announce', 'Announcements'], ['plan', 'Plan & dashboard']];

export default function Content() {
  const [tab, setTab] = useState('notes');
  return (
    <>
      <div className="adm-subtabs">{SUB.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'notes' && <Notes />}
      {tab === 'challenges' && <Challenges />}
      {tab === 'announce' && <Announcements />}
      {tab === 'plan' && <Plan />}
    </>
  );
}

/* shared: audience + expiry controls */
function Controls({ aud, setAud, exp, setExp, cn, setCn, cu, setCu }) {
  return <>
    <label className="lbl">Who sees it</label>
    <select className="field sel" value={aud} onChange={e => setAud(e.target.value)}>{AUDIENCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    <label className="lbl">Stays up for</label>
    <select className="field sel" value={exp} onChange={e => setExp(e.target.value)}>{EXPIRY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    {exp === 'custom' && <div className="two"><input className="field" type="number" min="0" step="0.5" placeholder="How long" value={cn} onChange={e => setCn(e.target.value)} />
      <select className="field sel" value={cu} onChange={e => setCu(e.target.value)}><option value="h">hours</option><option value="d">days</option></select></div>}
  </>;
}

function useList(table, order = 'created_at') {
  const [rows, setRows] = useState(null);
  const load = () => supabase.from(table).select('*').order(order, { ascending: false }).then(r => { if (r.error) throw r.error; setRows(r.data || []); }).catch(() => setRows([]));
  useEffect(() => { load(); }, [table]);
  return [rows, load];
}

async function toggle(table, row, toast, reload) {
  const { error } = await supabase.from(table).update({ active: !row.active }).eq('id', row.id);
  if (error) return toast(friendly(error), true);
  reload();
}
async function remove(table, id, toast, reload, msg) {
  if (!window.confirm(msg)) return;
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) return toast(friendly(error), true);
  toast('Deleted'); reload();
}

function Notes() {
  const toast = useToast();
  const [rows, reload] = useList('daily_notes');
  const [f, setF] = useState({ title: '', content: '', subject: '', short: '0', json: '', aud: 'all', exp: 'never', cn: '', cu: 'h' });
  const set = (k, v) => setF(o => ({ ...o, [k]: v }));
  async function save() {
    const title = f.title.trim(), content = f.content.trim();
    if (!title || !content) return toast('Title and content required', true);
    let questions = null, n = parseInt(f.short, 10) || 0;
    try { questions = parseNoteQs(f.json); } catch (e) { return toast(e.message, true); }
    if (questions) n = questions.length;
    let expires_at; try { expires_at = expiresFrom(f.exp, f.cn, f.cu); } catch (e) { return toast(e.message, true); }
    const { error } = await supabase.from('daily_notes').insert([{ title, content, subject: f.subject || null, short_test_count: n, questions, active: true, audience: f.aud, expires_at }]);
    if (error) return toast(friendly(error), true);
    setF({ ...f, title: '', content: '', subject: '', short: '0', json: '' }); toast('Note saved'); reload();
  }
  return <>
    <div className="panel">
      <h3>New note</h3>
      <div className="form">
        <label className="lbl">Title</label><input className="field" value={f.title} onChange={e => set('title', e.target.value)} />
        <label className="lbl">Subject</label><select className="field sel" value={f.subject} onChange={e => set('subject', e.target.value)}><option value="">General</option>{SUBJECTS.map(s => <option key={s}>{s}</option>)}</select>
        <label className="lbl">Content (Markdown)</label><textarea className="field" rows={6} value={f.content} onChange={e => set('content', e.target.value)} />
        <label className="lbl">Short test (up to 10 questions, same format as bulk upload)</label><textarea className="field" rows={4} placeholder="Optional" value={f.json} onChange={e => set('json', e.target.value)} />
        <Controls aud={f.aud} setAud={v => set('aud', v)} exp={f.exp} setExp={v => set('exp', v)} cn={f.cn} setCn={v => set('cn', v)} cu={f.cu} setCu={v => set('cu', v)} />
        <button className="start-btn" onClick={save}><Plus size={16} /> Save note</button>
      </div>
    </div>
    <List rows={rows} empty="No notes yet." render={n => <>
      <div className="li-top"><b>{n.title}</b><span className={'tag ' + (n.active ? 't-new' : '')}>{n.active ? 'Live' : 'Hidden'}</span></div>
      <small className="muted">{n.subject || 'General'} · {n.audience || 'all'} · {n.short_test_count || 0} questions{n.expires_at ? ' · until ' + fmtDate(n.expires_at) : ''}</small>
      <div className="qrow-act"><button className="mini" onClick={() => toggle('daily_notes', n, toast, reload)}>{n.active ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Show</>}</button><button className="mini del" onClick={() => remove('daily_notes', n.id, toast, reload, 'Delete this note?')}><Trash2 size={14} /> Delete</button></div></>} />
  </>;
}

function Challenges() {
  const toast = useToast();
  const [rows, reload] = useList('challenges');
  const [f, setF] = useState({ title: '', desc: '', target: '3', reward: '', type: 'weekly', metric: 'tests', exp: 'never', cn: '', cu: 'h' });
  const set = (k, v) => setF(o => ({ ...o, [k]: v }));
  async function save() {
    const title = f.title.trim(); if (!title) return toast('Title required', true);
    let expires_at; try { expires_at = expiresFrom(f.exp, f.cn, f.cu); } catch (e) { return toast(e.message, true); }
    const { error } = await supabase.from('challenges').insert([{ name: title, description: f.desc.trim(), target: parseInt(f.target, 10) || 1, reward: parseInt(f.reward,10) || 0, type: f.type, metric: f.metric, active: true, expires_at }]);
    if (error) return toast(friendly(error), true);
    setF({ ...f, title: '', desc: '', target: '3', reward: '' }); toast('Challenge saved'); reload();
  }
  return <>
    <div className="panel">
      <h3>New challenge</h3>
      <div className="form">
        <label className="lbl">Title</label><input className="field" value={f.title} onChange={e => set('title', e.target.value)} />
        <label className="lbl">Description</label><input className="field" value={f.desc} onChange={e => set('desc', e.target.value)} />
        <div className="two"><div><label className="lbl">Target</label><input className="field" type="number" min="1" value={f.target} onChange={e => set('target', e.target.value)} /></div>
          <div><label className="lbl">Reward</label><input className="field" value={f.reward} onChange={e => set('reward', e.target.value)} placeholder="optional" /></div></div>
        <label className="lbl">Type</label><div className="seg">{['daily', 'weekly'].map(t => <button key={t} className={f.type === t ? 'on' : ''} onClick={() => set('type', t)}>{t}</button>)}</div>
        <label className="lbl">Counts</label><div className="seg">{[['tests', 'Tests'], ['notes', 'Notes'], ['both', 'Both']].map(([k, l]) => <button key={k} className={f.metric === k ? 'on' : ''} onClick={() => set('metric', k)}>{l}</button>)}</div>
        <label className="lbl">Stays up for</label>
        <select className="field sel" value={f.exp} onChange={e => set('exp', e.target.value)}>{EXPIRY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <button className="start-btn" onClick={save}><Plus size={16} /> Save challenge</button>
      </div>
    </div>
    <List rows={rows} empty="No challenges yet." render={c => <>
      <div className="li-top"><b>{c.title || c.name}</b><span className={'tag ' + (c.active ? 't-new' : '')}>{c.active ? 'Live' : 'Hidden'}</span></div>
      <small className="muted">{c.type} · target {c.target} · counts {c.metric || 'tests'}{c.reward ? ' · ' + c.reward : ''}</small>
      <div className="qrow-act"><button className="mini" onClick={() => toggle('challenges', c, toast, reload)}>{c.active ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Show</>}</button><button className="mini del" onClick={() => remove('challenges', c.id, toast, reload, 'Delete this challenge?')}><Trash2 size={14} /> Delete</button></div></>} />
  </>;
}

function Announcements() {
  const toast = useToast();
  const [rows, reload] = useList('announcements');
  const [f, setF] = useState({ title: '', body: '', notify: false, aud: 'all', exp: 'never', cn: '', cu: 'h' });
  const set = (k, v) => setF(o => ({ ...o, [k]: v }));
  async function save() {
    const title = f.title.trim(), body = f.body.trim(); if (!title || !body) return toast('Title and body required', true);
    let expires_at; try { expires_at = expiresFrom(f.exp, f.cn, f.cu); } catch (e) { return toast(e.message, true); }
    const { error } = await supabase.from('announcements').insert([{ title, message: body, active: true, notify: f.notify, audience: f.aud, expires_at }]);
    if (error) return toast(friendly(error), true);
    setF({ ...f, title: '', body: '' }); toast('Announcement posted'); reload();
  }
  return <>
    <div className="panel">
      <h3>New announcement</h3>
      <div className="form">
        <label className="lbl">Title</label><input className="field" value={f.title} onChange={e => set('title', e.target.value)} />
        <label className="lbl">Message</label><textarea className="field" rows={4} value={f.body} onChange={e => set('body', e.target.value)} />
        <label className="lbl">Send as</label><div className="seg">{[[false, 'In app'], [true, 'Push notification']].map(([v, l]) => <button key={l} className={f.notify === v ? 'on' : ''} onClick={() => set('notify', v)}>{l}</button>)}</div>
        <Controls aud={f.aud} setAud={v => set('aud', v)} exp={f.exp} setExp={v => set('exp', v)} cn={f.cn} setCn={v => set('cn', v)} cu={f.cu} setCu={v => set('cu', v)} />
        <button className="start-btn" onClick={save}><Plus size={16} /> Post announcement</button>
      </div>
    </div>
    <List rows={rows} empty="No announcements yet." render={a => <>
      <div className="li-top"><b>{a.title}</b><span className={'tag ' + (a.active ? 't-new' : '')}>{a.active ? 'Live' : 'Hidden'}</span></div>
      <p className="muted small">{a.body || a.message}</p>
      <small className="muted">{a.audience || 'all'}{a.notify ? ' · push' : ''}{a.expires_at ? ' · until ' + fmtDate(a.expires_at) : ''}</small>
      <div className="qrow-act"><button className="mini" onClick={() => toggle('announcements', a, toast, reload)}>{a.active ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Show</>}</button>
        <button className="mini" onClick={async () => { const { error } = await supabase.from('announcements').update({ notify: !a.notify }).eq('id', a.id); if (error) return toast(friendly(error), true); reload(); }}>{a.notify ? <><BellOff size={14} /> Stop push</> : <><Bell size={14} /> Push</>}</button>
        <button className="mini del" onClick={() => remove('announcements', a.id, toast, reload, 'Delete this announcement?')}><Trash2 size={14} /> Delete</button></div></>} />
  </>;
}

function List({ rows, empty, render }) {
  if (rows === null) return <p className="muted">Loading…</p>;
  if (!rows.length) return <p className="empty">{empty}</p>;
  return <div className="qlist">{rows.map(r => <div className="qrow" key={r.id}>{render(r)}</div>)}</div>;
}

const PLAN_KEYS = { all: 'daily_plan', sciences: 'daily_plan_sciences', arts: 'daily_plan_arts', commerce: 'daily_plan_commerce' };
const CFG = [['cfg_exam_name', 'Exam name', 'text'], ['cfg_exam_date', 'Exam date', 'date'], ['cfg_target_score', 'Default target score', 'number'], ['cfg_weekly_goal', 'Weekly test goal', 'number'],
  ['cfg_remind_hour', 'Reminder hour (0-23, blank = 7 PM)', 'number'], ['cfg_remind_title', 'Reminder title', 'text'], ['cfg_remind_text', 'Reminder text', 'text'],
  ['cfg_lb_title', 'Leaderboard title', 'text'], ['cfg_lb_period', 'Leaderboard period (week, month, all)', 'text'], ['cfg_lb_subject', 'Leaderboard subject (all or a subject)', 'text'], ['cfg_lb_group', 'Leaderboard group (everyone or course)', 'text']];

function Plan() {
  const toast = useToast();
  const [aud, setAud] = useState('all'), [items, setItems] = useState(''), [link, setLink] = useState(''), [cache, setCache] = useState({});
  const [exp, setExp] = useState('keep'), [cn, setCn] = useState(''), [cu, setCu] = useState('h');
  const [cfg, setCfg] = useState({}), [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase.from('app_settings').select('*').then(({ data }) => {
      const m = {}; (data || []).forEach(r => { m[r.key] = r.value; });
      setCache(m); setLink(m.channel_link || ''); setCfg(m); setLoaded(true);
    }, () => setLoaded(true));
  }, []);
  useEffect(() => {
    let arr = []; try { arr = JSON.parse(cache[PLAN_KEYS[aud]] || '[]'); } catch {}
    setItems(Array.isArray(arr) ? arr.join('\n') : '');
    const e = cache[PLAN_KEYS[aud] + '_exp']; setExp(e === undefined ? 'keep' : (e ? 'custom' : 'never'));
  }, [aud, cache]);

  async function savePlan() {
    const list = items.split('\n').map(x => x.trim()).filter(Boolean);
    if (list.length > 8) return toast('Max 8 tasks', true);
    if (list.some(x => x.length > 60)) return toast('Keep each task under 60 characters', true);
    if (link && !/^https:\/\//i.test(link.trim())) return toast('Channel link must start with https://', true);
    const k = PLAN_KEYS[aud];
    const rows = [{ key: k, value: JSON.stringify(list) }, { key: 'channel_link', value: link.trim() }];
    if (exp !== 'keep') { let iso = ''; try { iso = exp === 'never' ? '' : (expiresFrom(exp, cn, cu) || ''); } catch (e) { return toast(e.message, true); } rows.push({ key: k + '_exp', value: iso }); }
    const { error } = await supabase.from('app_settings').upsert(rows, { onConflict: 'key' });
    if (error) return toast(friendly(error), true);
    setCache(c => ({ ...c, ...Object.fromEntries(rows.map(r => [r.key, r.value])) })); toast('Plan saved');
  }
  async function saveCfg() {
    const tg = +cfg.cfg_target_score || 0, wk = +cfg.cfg_weekly_goal || 0;
    if (tg < 0 || tg > 400) return toast('Target must be between 0 and 400', true);
    if (wk < 0 || wk > 30) return toast('Weekly goal must be between 0 and 30', true);
    const rows = CFG.map(([k]) => ({ key: k, value: String(cfg[k] ?? '').trim() }));
    const { error } = await supabase.from('app_settings').upsert(rows, { onConflict: 'key' });
    if (error) return toast(friendly(error), true);
    toast('Dashboard settings saved');
  }

  if (!loaded) return <p className="muted">Loading…</p>;
  return <>
    <div className="panel">
      <h3>Daily plan</h3>
      <p className="muted small">{aud === 'all' ? 'Shown to every student with no plan of their own course.' : 'Students on ' + aud + ' see this instead of the Everyone plan.'}</p>
      <div className="form">
        <label className="lbl">Audience</label><select className="field sel" value={aud} onChange={e => setAud(e.target.value)}>{AUDIENCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <label className="lbl">Tasks (one per line, up to 8)</label><textarea className="field" rows={6} value={items} onChange={e => setItems(e.target.value)} />
        <label className="lbl">Plan stays up for</label>
        <div className="seg wrap">{[['keep', 'Keep'], ['never', 'Always'], ['24', '1 day'], ['168', '7 days'], ['custom', 'Custom']].map(([v, l]) => <button key={v} className={exp === v ? 'on' : ''} onClick={() => setExp(v)}>{l}</button>)}</div>
        {exp === 'custom' && <div className="two"><input className="field" type="number" min="0" value={cn} onChange={e => setCn(e.target.value)} placeholder="How long" /><select className="field sel" value={cu} onChange={e => setCu(e.target.value)}><option value="h">hours</option><option value="d">days</option></select></div>}
        <label className="lbl">Channel link (https)</label><input className="field" value={link} onChange={e => setLink(e.target.value)} placeholder="https://…" />
        <button className="start-btn" onClick={savePlan}>Save plan</button>
      </div>
    </div>
    <div className="panel">
      <h3>Dashboard</h3>
      <div className="form">
        {CFG.map(([k, l, t]) => <div key={k}><label className="lbl">{l}</label><input className="field" type={t} value={cfg[k] ?? ''} onChange={e => setCfg(c => ({ ...c, [k]: e.target.value }))} /></div>)}
        <button className="start-btn" onClick={saveCfg}>Save dashboard settings</button>
      </div>
    </div>
  </>;
}
