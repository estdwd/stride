import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { History, SquarePen, ArrowUp, ArrowLeft, Square, Copy, Check, RotateCcw, Trash2, X, Sparkles, WifiOff } from '../icons';
import { supabase } from '../lib/supabase';
import { streamChat, localReply, fallbackReply } from '../lib/gemini';
import { loadChats, saveChats, newChat } from '../lib/chats';
import Md from './Md';
import Mascot from './Mascot';
import { useBuddy } from '../lib/buddy';
import { Portal } from '../ui';

const LIMIT = 15;
const ago = t => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'Just now'; if (m < 60) return m + ' min ago';
  const h = Math.round(m / 60); if (h < 24) return h + ' h ago';
  const d = Math.round(h / 24); return d < 8 ? d + ' d ago' : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export default function AIChat({ mood = 'happy', user, premium, subjects, online, onUpgrade, toast, onBack }) {
  const uid = user.id; const buddy = useBuddy(uid);
  const [chats, setChats] = useState(() => loadChats(uid));
  const [activeId, setActiveId] = useState(null);          // null = a fresh, empty chat
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [stream, setStream] = useState('');
  const [err, setErr] = useState(null);                    // { msg, retry? }
  const [used, setUsed] = useState(null);
  const [sheet, setSheet] = useState(false);
  const [copied, setCopied] = useState(-1);
  const [armed, setArmed] = useState(null);                // chat id waiting for a second tap to delete
  const abortRef = useRef(null), scrollRef = useRef(null), stick = useRef(true), taRef = useRef(null);

  const chat = chats.find(c => c.id === activeId) || null;
  const msgs = chat ? chat.messages : [];
  const left = used == null ? null : Math.max(0, LIMIT - used);
  const out = premium && left === 0;

  const persist = useCallback(list => { setChats(list); saveChats(uid, list); }, [uid]);
  useEffect(() => () => { if (abortRef.current) abortRef.current.abort(); }, []);

  useEffect(() => {
    const consume = () => { try { const t = localStorage.getItem('stride_ai_pending'); if (t) { localStorage.removeItem('stride_ai_pending'); if (premium) send(t); else setInput(t); } } catch {} };
    consume(); addEventListener('stride-ai-ask', consume); return () => removeEventListener('stride-ai-ask', consume);
  }, [premium, online]);
  useEffect(() => {
    if (!premium || !online) return;
    supabase.rpc('ai_status').then(({ data }) => { if (data && typeof data.used === 'number') setUsed(data.used); }, () => {});
  }, [premium, online]);

  // keep the newest text in view unless the student scrolled up to read
  useLayoutEffect(() => { const el = scrollRef.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [msgs.length, stream, busy, err, activeId]);
  const onScroll = () => { const el = scrollRef.current; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90; };
  useEffect(() => { const t = taRef.current; if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 132) + 'px'; }, [input]);

  /* Takes one message from today's quota on the server, asks Gemini, and gives the message back if it fails. */
  async function run(chatId, history, fresh) {
    setErr(null); setBusy(true); setStream(''); stick.current = true;
    const ctl = new AbortController(); abortRef.current = ctl;
    let took = false, partial = '';
    const lastUser = [...history].reverse().find(m => m.role === 'user');
    const finish = (content, stopped) => {
      setChats(prev => {
        const next = prev.map(c => c.id === chatId ? { ...c, updatedAt: Date.now(), messages: [...history, { role: 'assistant', content, t: Date.now(), stopped: !!stopped }] } : c);
        saveChats(uid, next); return next;
      });
    };
    try {
      /* Greetings, slang, study plans, quizzes: answered on-device, instant,
         offline-safe, and never counted against the daily quota. */
      const local = lastUser && localReply(lastUser.content, subjects);
      if (local) { finish(local, false); return; }
      const { data: q, error } = await supabase.rpc('ai_take_quota', { p_limit: LIMIT });
      if (error) throw Object.assign(new Error('net'), { kind: 'network' });
      if (!q || !q.ok) { setUsed(LIMIT); finish("You've used today's " + LIMIT + ' tutor messages — they reset at midnight Lagos time.\n\n' + fallbackReply(lastUser ? lastUser.content : '', subjects), false); return; }
      took = true; setUsed(LIMIT - q.remaining);
      const reply = await streamChat({ messages: history, signal: ctl.signal, onText: t => { partial += t; setStream(s => s + t); } });
      finish(reply, false);
    } catch (e) {
      partial = (e && e.partial) || partial;
      if (e && e.kind === 'aborted' && partial.trim()) { finish(partial, true); }                 // stopped: keep what arrived, still counted
      else if (e && e.kind === 'aborted') { /* stopped before anything arrived: keep the question, no error bubble */ }
      else {
        /* Never a dead end: refund the quota message and answer locally. */
        if (took) { supabase.rpc('ai_refund_quota').then(() => setUsed(u => (u == null ? u : Math.max(0, u - 1))), () => {}); }
        finish(fallbackReply(lastUser ? lastUser.content : '', subjects), false);
      }
    } finally { setBusy(false); setStream(''); abortRef.current = null; }
  }

  function send(raw) {
    const text = String(raw || '').trim().slice(0, 2000);
    if (!text || busy) return;
    if (!premium) return onUpgrade();
    if (out && !localReply(text, subjects)) { /* quota done: local answers below still work */ }
    /* offline is fine: run() answers locally instead of erroring */
    let id = activeId, list = chats;
    if (!chat) { const c = newChat(); id = c.id; list = [c, ...chats]; setActiveId(id); }
    const target = list.find(c => c.id === id);
    const history = [...target.messages, { role: 'user', content: text, t: Date.now() }];
    const title = target.messages.length ? target.title : text.replace(/\s+/g, ' ').slice(0, 42);
    persist(list.map(c => c.id === id ? { ...c, title, updatedAt: Date.now(), messages: history } : c));
    setInput('');
    run(id, history, true);
  }
  const retry = () => { if (chat && chat.messages.length && chat.messages[chat.messages.length - 1].role === 'user') run(chat.id, chat.messages); };
  function regenerate() {
    if (busy || !chat) return;
    const h = [...chat.messages]; while (h.length && h[h.length - 1].role === 'assistant') h.pop();
    if (!h.length) return;
    persist(chats.map(c => c.id === chat.id ? { ...c, messages: h } : c));
    run(chat.id, h);
  }
  function copy(i, text) {
    if (!navigator.clipboard) return toast('Could not copy');
    navigator.clipboard.writeText(text).then(() => { setCopied(i); setTimeout(() => setCopied(-1), 1400); }, () => toast('Could not copy'));
  }
  const startNew = () => { if (busy) return; setActiveId(null); setErr(null); setSheet(false); setInput(''); };
  const open = id => { if (busy) return; setActiveId(id); setErr(null); setSheet(false); stick.current = true; };
  function remove(id) {
    if (armed !== id) { setArmed(id); setTimeout(() => setArmed(a => (a === id ? null : a)), 2500); return; }
    persist(chats.filter(c => c.id !== id)); setArmed(null);
    if (activeId === id) setActiveId(null);
  }

  const chips = useMemo(() => {
    const s = (subjects || []).filter(x => x !== 'English');
    return ['Explain a topic I find hard', s[0] ? 'Quiz me on ' + s[0] : 'Quiz me on a subject', 'Make me a 7-day study plan', 'How do I manage time in the exam?'];
  }, [subjects]);

  const sorted = [...chats].filter(c => c.messages.length).sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="ai">
      <header className="ai-head">
        {onBack && <button className="round-btn glass-btn ai-back" onClick={onBack} aria-label="Back to Home"><ArrowLeft size={20} /></button>}
        <Mascot colour={buddy.colour} size={56} mood={busy ? 'think' : mood} follow interactive enter />
        <div style={{ minWidth: 0, flex: 1 }}>
          <p className="eyebrow">Premium</p>
          <h1 className="greet-name">AI tutor</h1>
          <p className="greet-sub">{!premium ? 'Premium feature' : out ? 'Limit reached for today' : left == null ? LIMIT + ' questions a day' : left + ' of ' + LIMIT + ' left today'}</p>
        </div>
        {premium && (
          <div className="ai-tools">
            <button className="round-btn glass-btn" onClick={() => setSheet(true)} aria-label="Saved chats"><History size={20} />{sorted.length > 0 && <span className="badge-dot" />}</button>
            <button className="round-btn glass-btn" onClick={startNew} aria-label="New chat" disabled={busy}><SquarePen size={20} /></button>
          </div>
        )}
      </header>

      {!premium ? (
        <div className="panel ai-gate">
          <Sparkles size={22} />
          <p>The AI tutor is part of Premium: {LIMIT} questions a day, with answers that stay on your JAMB subjects. Your chats are saved on this device.</p>
          <button className="start-btn" onClick={onUpgrade}>Unlock Premium</button>
        </div>
      ) : (
        <>
          <div className="ai-scroll" ref={scrollRef} onScroll={onScroll}>
            {!msgs.length && !busy && (
              <div className="ai-intro">
                <Mascot colour={buddy.colour} size={84} mood="hype" follow interactive enter />
                <h2>What are we studying?</h2>
                <p>Ask for an explanation, check your working, get quizzed, or plan your week.</p>
                <div className="ai-chips">{chips.map(c => <button key={c} className="ai-chip" onClick={() => send(c)}>{c}</button>)}</div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={'ai-row ' + m.role}>
                {m.role === 'assistant' && <span className="ai-av ai-av-buddy"><Mascot colour={buddy.colour} size={34} mood="happy" frozen={busy || i !== msgs.length - 1} /></span>}
                <div className="ai-col">
                  <div className={'ai-b ' + m.role}>{m.role === 'assistant' ? <Md text={m.content} /> : m.content}</div>
                  {m.role === 'assistant' && (
                    <div className="ai-acts">
                      <button onClick={() => copy(i, m.content)}>{copied === i ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}</button>
                      {i === msgs.length - 1 && !busy && online && !out && <button onClick={regenerate}><RotateCcw size={14} /> Redo</button>}
                      {m.stopped && <span className="ai-note">Stopped</span>}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="ai-row assistant">
                <span className="ai-av ai-av-buddy"><Mascot colour={buddy.colour} size={34} mood="think" /></span>
                <div className="ai-col">
                  <div className="ai-b assistant">{stream ? <><Md text={stream} /><span className="caret" /></> : <span className="ai-typing" aria-label="Tutor is thinking"><i /><i /><i /></span>}</div>
                  {!stream && <span className="ai-note">Thinking…</span>}
                </div>
              </div>
            )}
            {err && (
              <div className="ai-err" role="alert">
                <span>{err.msg}</span>
                {err.retry && <button onClick={retry}>Try again</button>}
              </div>
            )}
          </div>

          <div className="ai-dockpad">
            {!online && <p className="ai-offline"><WifiOff size={14} /> Offline. You can read your saved chats.</p>}
            <div className={'composer' + (out ? ' off' : '')}>
              <textarea ref={taRef} rows={1} value={input} maxLength={2000} enterKeyHint="send"
                disabled={busy} aria-label="Message the tutor"
                placeholder={out ? 'Limit done — ask anyway, I will help from your notes…' : 'Ask a question…'}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); } }} />
              {busy
                ? <button className="send stop" onClick={() => abortRef.current && abortRef.current.abort()} aria-label="Stop"><Square size={16} fill="currentColor" /></button>
                : <button className="send" onClick={() => send(input)} disabled={!input.trim()} aria-label="Send"><ArrowUp size={20} strokeWidth={2.4} /></button>}
            </div>
          </div>
        </>
      )}

      {sheet && <Portal>
        <div className="sheet-wrap" onClick={() => setSheet(false)}>
          <div className="sheet" role="dialog" aria-label="Saved chats" onClick={e => e.stopPropagation()}>
            <div className="sheet-grab" />
            <div className="sheet-head"><h3>Saved chats</h3><button className="round-btn sm" onClick={() => setSheet(false)} aria-label="Close"><X size={18} /></button></div>
            <button className="sheet-new" onClick={startNew}><SquarePen size={18} /> New chat</button>
            <div className="sheet-list">
              {!sorted.length && <p className="sheet-empty">No saved chats yet. Ask something and it appears here.</p>}
              {sorted.map(c => {
                const last = c.messages[c.messages.length - 1];
                return (
                  <div key={c.id} className={'chat-item' + (c.id === activeId ? ' on' : '')}>
                    <button className="chat-open" onClick={() => open(c.id)}>
                      <b>{c.title}</b>
                      <span>{last ? last.content.replace(/[*`#>_]/g, '').slice(0, 70) : ''}</span>
                      <small>{ago(c.updatedAt)} · {c.messages.length} messages</small>
                    </button>
                    <button className={'chat-del' + (armed === c.id ? ' armed' : '')} onClick={() => remove(c.id)} aria-label={armed === c.id ? 'Tap again to delete' : 'Delete chat'}>
                      {armed === c.id ? 'Delete?' : <Trash2 size={17} />}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Portal>}
    </div>
  );
}
