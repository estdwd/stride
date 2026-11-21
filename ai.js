/* Stride AI tutor: chat screen. Loaded by app.html. Talks only to the ai-chat edge function (Google Gemini). */
(function () {
  'use strict';

  const LIMIT = 15;
  const state = { msgs: [], busy: false, used: null, failed: null, loading: false };
  const ui = {};
  let ctx = null;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const left = () => (state.used == null ? null : Math.max(0, LIMIT - state.used));

  /* ---------- build the screen once ---------- */
  function build() {
    if (ui.root) return;
    const root = document.getElementById('ai');
    if (!root) return;
    ui.root = root;
    root.innerHTML = '';

    const head = el('div', 'ai-head');
    const title = el('div', 'ai-title');
    ui.sub = el('p', 'greet-sub', '');
    title.append(el('p', 'eyebrow', 'Premium'), el('h1', 'greet-name', 'AI tutor'), ui.sub);
    ui.newBtn = el('button', 'ai-new', 'New chat');
    ui.newBtn.type = 'button';
    ui.newBtn.addEventListener('click', () => { if (!state.busy) { state.msgs = []; state.failed = null; draw(); } });
    head.append(title, ui.newBtn);

    ui.gate = el('div', 'ai-gate');
    ui.gate.append(el('p', 'ai-gate-txt', 'The AI tutor is part of Premium. Ask questions about your JAMB subjects, up to ' + LIMIT + ' a day.'));
    ui.unlock = el('button', 'ai-unlock', 'Unlock Premium');
    ui.unlock.type = 'button';
    ui.unlock.addEventListener('click', () => ctx.openUpgrade());
    ui.gate.append(ui.unlock);

    ui.main = el('div', 'ai-main');
    ui.thread = el('div', 'ai-thread');
    ui.thread.setAttribute('aria-live', 'polite');
    const comp = el('div', 'ai-composer');
    ui.input = document.createElement('textarea');
    ui.input.rows = 1;
    ui.input.maxLength = 2000;
    ui.input.enterKeyHint = 'send';
    ui.input.setAttribute('aria-label', 'Message the tutor');
    ui.send = el('button', 'ai-send');
    ui.send.type = 'button';
    ui.send.setAttribute('aria-label', 'Send');
    ui.send.innerHTML = '<i data-lucide="send"></i>';
    comp.append(ui.input, ui.send);
    ui.foot = el('p', 'ai-foot', 'Answers can be wrong. Check important facts against your textbook.');
    ui.main.append(ui.thread, comp, ui.foot);

    root.append(head, ui.gate, ui.main);

    ui.send.addEventListener('click', () => send(ui.input.value));
    ui.input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(ui.input.value); } });
    ui.input.addEventListener('input', grow);
  }

  function grow() {
    ui.input.style.height = 'auto';
    ui.input.style.height = Math.min(ui.input.scrollHeight, 140) + 'px';
    ui.send.disabled = state.busy || !ui.input.value.trim() || left() === 0;
  }

  function draw() {
    if (!ui.root || !ctx) return;
    const premium = !!ctx.access.premium;
    ui.gate.hidden = premium;
    ui.main.hidden = !premium;
    const r = left();
    const out = premium && r === 0;
    ui.sub.textContent = !premium ? 'Premium feature'
      : r == null ? LIMIT + ' questions a day'
      : out ? 'Limit reached for today'
      : r + ' of ' + LIMIT + ' left today';
    ui.input.disabled = state.busy || out || !premium;
    ui.input.placeholder = out ? 'Back tomorrow. The limit resets at midnight Lagos time.' : 'Ask a question or describe what you need...';

    ui.thread.innerHTML = '';
    if (!state.msgs.length && !state.busy) ui.thread.append(intro());
    state.msgs.forEach(m => ui.thread.append(bubble(m)));
    if (state.busy) ui.thread.append(typing());
    if (state.failed) ui.thread.append(errorBar());
    if (out) ui.thread.append(el('p', 'ai-limit', "You've used today's " + LIMIT + ' messages. They reset at midnight Lagos time.'));
    ui.thread.scrollTop = ui.thread.scrollHeight;
    grow();
    ctx.icons();
  }

  function intro() {
    const box = el('div', 'ai-intro');
    box.append(el('p', 'ai-intro-txt', 'Hi, I am your JAMB tutor. Ask me to explain a topic, check your working, quiz you, or plan your study week.'));
    const subs = (ctx.subjects || []).filter(s => s !== 'English');
    const chips = ['Explain a topic I find hard', 'Make me a 7-day study plan', 'How should I manage time in the exam?'];
    if (subs[0]) chips.splice(1, 0, 'Quiz me on ' + subs[0]);
    const row = el('div', 'ai-chips');
    chips.forEach(t => {
      const c = el('button', 'ai-chip', t);
      c.type = 'button';
      c.addEventListener('click', () => send(t));
      row.append(c);
    });
    box.append(row);
    return box;
  }

  /* safe mini-formatter: paragraphs, bullet and numbered lists, **bold**. Never inserts HTML. */
  function inline(node, s) {
    String(s).split(/(\*\*[^*\n]+\*\*)/).forEach(part => {
      if (!part) return;
      if (/^\*\*[^*]+\*\*$/.test(part)) node.append(el('strong', '', part.slice(2, -2)));
      else node.append(document.createTextNode(part));
    });
  }
  function rich(box, text) {
    const bullet = /^\s*([-*•]|\d+[.)])\s+/;
    String(text).replace(/\r/g, '').split(/\n\s*\n/).forEach(block => {
      const lines = block.split('\n').filter(l => l.trim() !== '');
      if (!lines.length) return;
      if (lines.every(l => bullet.test(l))) {
        const list = el(/^\s*\d/.test(lines[0]) ? 'ol' : 'ul');
        lines.forEach(l => { const li = el('li'); inline(li, l.replace(bullet, '')); list.append(li); });
        box.append(list);
      } else {
        const p = el('p');
        lines.forEach((l, i) => { if (i) p.append(document.createElement('br')); inline(p, l.replace(/^#{1,6}\s*/, '')); });
        box.append(p);
      }
    });
  }

  function bubble(m) {
    const row = el('div', 'ai-row ' + m.role);
    if (m.role === 'assistant') row.append(el('span', 'ai-av', 'S'));
    const col = el('div', 'ai-col');
    const b = el('div', 'ai-b ' + m.role);
    if (m.role === 'assistant') rich(b, m.content); else b.textContent = m.content;
    col.append(b);
    if (m.role === 'assistant') {
      const cp = el('button', 'ai-copy', 'Copy');
      cp.type = 'button';
      cp.addEventListener('click', () => {
        if (!navigator.clipboard) return ctx.toast('Could not copy');
        navigator.clipboard.writeText(m.content).then(() => {
          cp.textContent = 'Copied';
          cp.classList.add('done');
          setTimeout(() => { cp.textContent = 'Copy'; cp.classList.remove('done'); }, 1500);
        }, () => ctx.toast('Could not copy'));
      });
      col.append(cp);
    }
    row.append(col);
    return row;
  }

  function typing() {
    const row = el('div', 'ai-row assistant');
    row.append(el('span', 'ai-av', 'S'));
    const col = el('div', 'ai-col');
    const b = el('div', 'ai-b assistant ai-typing');
    b.setAttribute('aria-label', 'Tutor is thinking');
    for (let i = 0; i < 3; i++) b.append(el('span'));
    col.append(b, el('span', 'ai-thinking', 'Thinking...'));
    row.append(col);
    return row;
  }

  function errorBar() {
    const box = el('div', 'ai-err');
    box.append(el('span', '', state.failed.msg));
    if (!state.failed.limit) {
      const retry = el('button', 'ai-retry', 'Try again');
      retry.type = 'button';
      retry.addEventListener('click', () => { const t = state.failed.text; state.failed = null; send(t); });
      box.append(retry);
    }
    return box;
  }

  /* ---------- sending ---------- */
  async function send(raw) {
    if (!ctx) return;
    if (!ctx.access.premium) return ctx.openUpgrade();
    const text = String(raw || '').trim();
    if (!text || state.busy || left() === 0) return;

    state.failed = null;
    state.msgs.push({ role: 'user', content: text });
    ui.input.value = '';
    state.busy = true;
    draw();
    ctx.slog('ai tutor: question sent', { characters: text.length });

    let reply = null, res = null, msg = '';
    try {
      const { data, error } = await ctx.supabase.functions.invoke('ai-chat', { body: { messages: state.msgs.slice(-12) } });
      res = data;
      if (error) { try { res = await error.context.json(); } catch (_) { res = null; } }
      if (res && res.reply) reply = res.reply;
      else msg = (res && res.error) || 'Could not reach the tutor. Check your connection.';
    } catch (_) {
      msg = 'Could not reach the tutor. Check your connection.';
    }

    state.busy = false;
    if (reply) {
      state.msgs.push({ role: 'assistant', content: reply });
      if (res && typeof res.remaining === 'number') state.used = LIMIT - res.remaining;
      ctx.slog('ai tutor: reply received', { left: left() });
    } else {
      state.msgs.pop();                       // not answered, so it is not kept in the chat
      const limit = !!(res && res.code === 'limit');
      if (limit) state.used = LIMIT;
      state.failed = { text, msg, limit };
      if (!limit) ui.input.value = text;      // give the question back so nothing is lost
      ctx.slog('ai tutor: not sent', { reason: (res && res.code) || 'network' });
    }
    draw();
  }

  async function loadStatus() {
    state.loading = true;
    try {
      const { data } = await ctx.supabase.rpc('ai_status');
      if (data && typeof data.used === 'number') state.used = data.used;
    } catch (_) {}
    state.loading = false;
    ctx.slog('ai tutor: today loaded', { left: left() });
    draw();
  }

  function open() {
    ctx = ctx || window.strideCtx;
    if (!ctx) return;
    build();
    if (ctx.access.premium && state.used == null && !state.loading) loadStatus();
    draw();
  }

  window.strideAI = { open };
})();
