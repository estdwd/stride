import { SECRET } from './secret';

/*  The Gemini key is stored AES-GCM encrypted (src/lib/secret.js) and only decrypted in memory at the
    moment of the first request. This keeps it out of plain view in the bundle, but a browser app can
    never truly hide a key: restrict it to your site (HTTP referrer) and cap its quota in Google AI Studio. */
const PASS = ['st', 'r1d', '3-', 'jvr', '::', 'g3m1n1'].join('');
const MODEL = 'gemini-flash-latest';
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL;

export const SYSTEM =
  "You are Stride's JAMB study tutor for Nigerian students. Explain clearly and briefly, with short steps and examples. " +
  'Help with JAMB subjects, past-question strategy and study planning. Use simple Markdown (short lists, **bold**, code blocks only for code). ' +
  'If asked about something unrelated to studying, politely steer back to studying.';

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

/** Streams a reply. onText receives each new piece of text. Resolves with the full reply. */
export async function streamChat({ messages, signal, onText }) {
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
