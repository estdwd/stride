import { SECRET } from './secret';
import { TOPICS } from './content';

/*  The Gemini key is stored AES-GCM encrypted (src/lib/secret.js) and only decrypted in memory at the
    moment of the first request. This keeps it out of plain view in the bundle, but a browser app can
    never truly hide a key: restrict it to your site (HTTP referrer) and cap its quota in Google AI Studio. */
const PASS = ['st', 'r1d', '3-', 'jvr', '::', 'g3m1n1'].join('');
const MODEL = 'gemini-flash-latest';
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL;

export const SYSTEM =
  "You are Stride's JAMB study tutor for Nigerian students. Explain clearly and briefly, with short steps and examples. " +
  'Help with JAMB subjects, past-question strategy and study planning. Use simple Markdown (short lists, **bold**, code blocks only for code). ' +
  'Answer greetings, slang and small talk warmly and briefly (for example "say walai" gets a playful reply), then steer back to studying. Never refuse a harmless message. ' +
  'For maths use $...$ KaTeX so it renders properly.';

const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let keyPromise = null;
function apiKey() {
  keyPromise ||= (async () => {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', enc.encode(PASS), 'PBKDF2', false, ['deriveKey']);
    const k = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: b64(SECRET.s), iterations: 150000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(SECRET.i) }, k, b64(SECRET.c));
    return new TextDecoder().decode(raw);
  })();
  keyPromise.catch(() => { keyPromise = null; });
  return keyPromise;
}

export class AIError extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

const textOf = j => ((j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [])
  .filter(p => p && !p.thought).map(p => p.text || '').join('');


/* ---- Local fallback tutor ----
   Greetings, slang, study plans and topic lookups are answered on-device:
   instant, works offline, and never uses the daily quota. If Gemini fails
   after a retry, the same local answer is shown instead of an error bubble,
   and the quota message is refunded (see AIChat). */
const norm = t => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
function planReply(subjects) {
  const subs = (subjects && subjects.length ? subjects : ['English', 'Mathematics', 'Physics', 'Chemistry']).slice(0, 4);
  const others = subs.filter(s => s !== 'English');
  const days = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'];
  const lines = days.map((d, i) => {
    if (i === 6) return '- **' + d + ' — Mock + review:** one timed mixed test (' + subs.join(', ') + '), then redo every wrong question slowly. Rest after.';
    const a = others[i % Math.max(1, others.length)] || subs[0];
    const b = others[(i + 1) % Math.max(1, others.length)] || subs[0];
    return '- **' + d + ':** English (30 mins: lexis + comprehension) · ' + a + ' (45 mins: learn one topic, then 20 questions) · ' + b + ' (30 mins: past questions, write down every mistake)';
  });
  return 'Here is a simple **7-day plan** for ' + subs.join(', ') + ':\n\n' + lines.join('\n') +
    '\n\n**Rules that make it work**\n- Same time every day beats long random hours.\n- After each session, write your mistakes in one place and redo them next day.\n- Phone face-down during each block. Short and focused wins.\n\nWant me to adjust it — more hours, fewer hours, or focus on your weakest subject?';
}
function topicReply(text) {
  const t = norm(text);
  let best = null, bestScore = 0;
  for (const x of TOPICS) {
    const words = norm(x.topic).split(/[^a-z0-9]+/).filter(w => w.length > 2);
    let score = words.filter(w => t.includes(w)).length;
    if (t.includes(norm(x.topic))) score += 3;
    if (score > bestScore) { bestScore = score; best = x; }
  }
  if (!best || bestScore < 1) return null;
  return '**' + best.topic + '** (' + best.subject + '), very simply:\n\n' + best.simple +
    '\n\n**Try this:** ' + best.q + '\n\n**Answer:** ' + best.a +
    '\n\nSay the rule back in your own words once — if you can, you own it. Want another example, or shall I quiz you on it?';
}
/* Returns a local answer, or null if this really needs Gemini.
   `instant` answers (greeting/slang/plan) skip Gemini and quota entirely. */
export function localReply(text, subjects) {
  const t = norm(text);
  if (!t) return null;
  if (/\b(walai|wallahi|walahi|wallah)\b/.test(t))
    return 'Walai 😭 I hear you, no wahala. I am here and ready.\n\nWhat are we studying — ' + ((subjects || []).join(', ') || 'which subject') + '? Drop the topic or the exact question and we will break it down small-small.';
  if (/^(hi+|hello+|hey+|yo|how far|good (morning|afternoon|evening)|oya|abeg|sup|what'?s up|na wa|e don tey)\b/.test(t) && t.length < 60)
    return 'Hey! Good to see you. Ready to study?\n\nYou can ask me to:\n- explain a topic simply\n- quiz you on ' + ((subjects || []).filter(s => s !== 'English')[0] || 'a subject') + '\n- make you a 7-day study plan\n\nWhat first?';
  if (/(7|seven)[-\s]?day|study plan|timetable|plan my (week|study)|reading plan/.test(t)) return planReply(subjects);
  if (/manage time|time management|exam time|finish.*exam|too slow/.test(t))
    return '**Exam time, simple version:**\n\n- First pass: answer every easy question fast. Skip anything that holds you past ~1 minute.\n- Second pass: come back to the skipped ones with the time left.\n- Never leave blanks — no negative marking, so guess smartly at the end.\n- Watch the clock every 20 questions, not every question.\n\nSpeed comes from practice under a timer. Want a timed drill now?';
  if (/explain a topic i find hard/.test(t))
    return 'Of course. Which topic is giving you trouble?\n\nTell me the subject and topic — for example "Physics, waves" or "English, concord" — or paste the exact question. I will explain it slowly, step by step, with an example.';
  if (/^quiz me/.test(t)) {
    const sub = (subjects || []).find(s => norm(t).includes(norm(s))) || (subjects || []).filter(s => s !== 'English')[0];
    const pool = TOPICS.filter(x => !sub || x.subject === sub);
    const x = pool[Math.floor(Date.now() / 864e5) % pool.length];
    return x ? 'Okay, quiz time — **' + x.subject + ', ' + x.topic + '**:\n\n' + x.q + '\n\nReply with your answer and I will mark it and explain.' : null;
  }
  return null;
}
/* Last-resort answer when Gemini is unreachable: topic lookup if possible,
   otherwise a helpful study-method answer. Never a dead end. */
export function fallbackReply(text, subjects) {
  return localReply(text, subjects) || topicReply(text) ||
    'I could not reach the full tutor just now, so here is help from your saved notes instead — and this message was **not counted** against your daily limit.\n\n**Try it this way:**\n- Write what the question is really asking, in your own words.\n- Write the rule or formula first, before any numbers.\n- Do one small step at a time and check each line.\n\nSend me the subject + topic (for example "Chemistry, moles") or paste the exact question, and I will break it down step by step.';
}

/** Streams a reply. onText receives each new piece of text. Resolves with the full reply. */
async function streamOnce({ messages, signal, onText }) {
  let key;
  try { key = await apiKey(); } catch { throw new AIError('config', 'The tutor is not set up correctly on this build.'); }

  let res;
  try {
    res = await fetch(BASE + ':streamGenerateContent?alt=sse', {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: messages.slice(-12).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content).slice(0, 2000) }] })),
        generationConfig: { temperature: 0.6, maxOutputTokens: 2048 }
      })
    });
  } catch (e) {
    if (e && e.name === 'AbortError') throw new AIError('aborted', 'Stopped');
    throw new AIError('network', 'Could not reach the tutor. Check your connection.');
  }
  if (!res.ok) {
    if (res.status === 429) throw new AIError('busy', 'The tutor is busy right now. Try again in a moment.');
    if (res.status === 400 || res.status === 403) throw new AIError('config', 'The tutor could not start. Please tell an admin.');
    throw new AIError('upstream', 'The tutor could not answer that. Your message was not counted.');
  }

  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = '', full = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      let cut;
      while ((cut = buf.indexOf('\n\n')) >= 0) {
        const ev = buf.slice(0, cut); buf = buf.slice(cut + 2);
        const data = ev.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('');
        if (!data || data === '[DONE]') continue;
        let j; try { j = JSON.parse(data); } catch { continue; }
        if (j.promptFeedback && j.promptFeedback.blockReason) throw new AIError('blocked', 'That message cannot be answered. Try rephrasing it.');
        const t = textOf(j);
        if (t) { full += t; onText(t); }
      }
    }
  } catch (e) {
    if (e instanceof AIError) throw e;
    if (e && e.name === 'AbortError') { const a = new AIError('aborted', 'Stopped'); a.partial = full; throw a; }
    const n = new AIError('network', 'The connection dropped. Try again.'); n.partial = full; throw n;
  }
  if (!full.trim()) throw new AIError('upstream', 'The tutor could not answer that. Try rephrasing. Your message was not counted.');
  return full;
}

/** Streams a reply, retrying the upstream once on a network/busy/upstream
    failure (never on abort, a blocked prompt, or a config error). */
export async function streamChat(args) {
  try { return await streamOnce(args); }
  catch (e) {
    if (!e || !['network', 'busy', 'upstream'].includes(e.kind) || (e.partial && e.partial.trim())) throw e;
    await new Promise(r => setTimeout(r, 700));
    if (args.signal && args.signal.aborted) throw new AIError('aborted', 'Stopped');
    return streamOnce(args);
  }
}
