import { useEffect, useMemo, useRef, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { Book, BookOpen, ArrowLeft, ArrowRight, Play, Pause, Check } from '../icons';
import { useUI } from '../ui';
import { startTest } from '../lib/data';
import { lsGet, lsSet } from '../lib/swr';
import { math } from '../lib/math';
import { earn, askAI } from '../lib/points';
import { Sparkles } from '../icons';

DOMPurify.addHook('afterSanitizeAttributes', n => { if (n.tagName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer nofollow'); } });
export const noteRead = id => !!lsGet('stride_read_' + id);
const TINTS = ['var(--orange)', 'var(--yellow)', 'var(--cream)', 'var(--green)', 'var(--blue)'], ROTS = [-2.2, 1.8, -1.4, 2.2, -1.8, 1.4];

export default function Notes({ user, notes: given, subjects, onRead }) {
  const ui = useUI();
  const notes = given;
  const [openId, setOpenId] = useState(null), [auto, setAuto] = useState(false), [, tick] = useState(0);
  const timer = useRef(0), box = useRef(null);
  const n = notes.find(x => String(x.id) === String(openId));
  const html = useMemo(() => n ? DOMPurify.sanitize(marked.parse(n.content || '')) : '', [n]);
  const stop = () => { clearInterval(timer.current); timer.current = 0; setAuto(false); };
  useEffect(() => { if (n) math(box.current); return stop; }, [openId, html]);
  const scroller = () => document.querySelector('.scroll');
  const toggleAuto = () => { if (timer.current) return stop(); timer.current = setInterval(() => { const s = scroller(); if (s) s.scrollTop += 1; }, 30); setAuto(true); };
  const done = () => { lsSet('stride_read_' + n.id, new Date().toISOString()); stop(); tick(v => v + 1); onRead(); const got = user ? earn(user.id, 5, 'Note read: ' + n.title, 'note:' + n.id) : 0; ui.toast(got ? 'Nice! +' + got + ' Stride Points. Questions unlocked.' : 'Nice! Questions unlocked.'); };
  const open = id => { stop(); setOpenId(id); const s = scroller(); if (s) s.scrollTop = 0; };
  const take = () => {
    const custom = Array.isArray(n.questions) && n.questions.length ? n.questions : null;
    startTest({ custom, noteId: custom ? n.id : null, subjects: n.subject ? [n.subject] : (custom ? ['Daily note'] : subjects.slice(0, 1)), year: 'all', count: n.short_test_count, difficulty: 'medium', mode: 'practice', time: 0 });
  };

  if (!notes.length) return (<><header className="top-header"><h1>Notes</h1></header><div className="empty"><p>No notes here.<br />Practice now.</p></div></>);
  if (!n) return (
    <><header className="top-header"><h1>Notes</h1></header>
      <p className="notes-sub">{notes.length} note{notes.length === 1 ? '' : 's'} for today — tap one, read it slowly, then take its questions.</p>
      <div className="note-floats">{notes.map((x, i) => {
        const read = noteRead(x.id);
        const preview = (x.raw && x.raw.simple) || String(x.content || '').replace(/[#>*`_\[\]()]/g, '').replace(/\s+/g, ' ').trim().slice(0, 110);
        return (
        <button key={x.id} className={'note-float' + (i === 0 ? ' hero' : '') + (read ? ' read' : '')}
          style={{ background: TINTS[i % 5], '--rot': ROTS[i % 6] + 'deg', '--n': i }} onClick={() => open(x.id)}>
          <span className="nf-top">
            <span className="nf-ic"><BookOpen size={i === 0 ? 24 : 20} /></span>
            <span className="nf-subject">{x.subject || 'General'}</span>
            {read ? <span className="nf-read"><Check size={12} strokeWidth={3} /> Read</span> : <span className="nf-num">{i + 1}</span>}
          </span>
          <span className="nf-title">{x.title}</span>
          {preview && <span className="nf-preview">{preview}</span>}
          <span className="nf-foot">
            <small>{x.short_test_count > 0 ? x.short_test_count + ' questions after' : 'Read only'}</small>
            <span className="nf-go">{read ? 'Read again' : 'Start'} <ArrowRight size={15} /></span>
          </span>
        </button>); })}</div></>);
  const q = n.short_test_count > 0 ? n.short_test_count : 0;
  return (
    <>
      <header className="top-header"><h1>Notes</h1></header>
      <div className="note-container">
        <button className="start-btn" onClick={() => { stop(); setOpenId(null); }}><ArrowLeft size={18} /> All notes</button>
        <div className="note-header">{n.subject && <span className="note-subject">{n.subject}</span>}<h2>{n.title}</h2></div>
        <button className="start-btn" onClick={toggleAuto}>{auto ? <><Pause size={18} /> Pause</> : <><Play size={18} /> Auto-scroll</>}</button>
        <div className="markdown-body" ref={box} dangerouslySetInnerHTML={{ __html: html }} />
        {noteRead(n.id) ? (q > 0 ? <button className="start-btn" onClick={take}><Play size={18} /> Take Short Test ({q} Qs)</button> : <p className="muted center">You have read this note.</p>)
          : <button className="start-btn" onClick={done}><Check size={18} /> Done reading (+5 pts)</button>}
        <button className="start-btn ghost-btn" onClick={() => askAI('Explain this note very simply and correct my understanding. Note: ' + n.title + ' (' + (n.subject || '') + '). ' + String(n.content || '').replace(/[#*]/g, '').slice(0, 900) + ' Then quiz me on it one question at a time.')}><Sparkles size={18} /> Take to AI</button>
      </div>
    </>
  );
}
