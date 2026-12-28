/* Stride Buddy engine — everything that moves, outside React, so a wink never re-renders a page.

   Face   : a small set of numbers (eye openness, mouth curve, brow angle...) eased between expressions.
            The frame loop runs only while something is still changing, then stops completely.
   Body   : Web Animations on two nested wrappers. `float` breathes, `act` plays reactions and idle fidgets.
   Pause  : no timers, no frames and no animation while the buddy is off screen, the tab is hidden, a sheet or test
            covers him, or nobody has touched the app for a while (he dozes off, and wakes on the next touch). */

const INK = '#141414';
export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };

/* ---------- expressions ----------
   oL/oR eye openness · r eye size · aL/aR eye arc (1 = smiling ^, -1 = squeezed shut) · br/ba/by brow opacity, angle (+cross, -worried), lift
   mw mouth width · my height · ma/mb left/right curve (+smile, -frown) · mo how open · ck cheeks · tr tear · g eye symbol */
const f = o => ({ oL: 1, oR: 1, r: 4.6, aL: 0, aR: 0, br: 0, ba: 0, by: 0, mw: 7, my: 61, ma: 4, mb: 4, mo: 0, ck: 0, tr: 0, g: null, ...o });
export const FACES = {
  happy: f({ ck: .45 }),
  plain: f({ mw: 4.5, my: 62, ma: 2.7, mb: 2.7 }),
  calm: f({ oL: .12, oR: .12, mw: 4.5, my: 62, ma: 2.7, mb: 2.7 }),
  proud: f({ aL: 1, aR: 1, mw: 9, my: 60, ma: 6, mb: 6, ck: .45 }),
  hype: f({ r: 5.1, oL: 1.1, oR: 1.1, mw: 10, my: 58, ma: 5, mb: 5, mo: 4.2, ck: .5 }),
  wink: f({ aL: 1, ck: .45 }),
  focus: f({ br: 1, ba: .55, by: -1, mw: 6, ma: 1.6, mb: 4 }),
  worried: f({ br: 1, ba: -1, mw: 8, my: 65, ma: -3, mb: 3 }),
  panic: f({ r: 3.9, oL: 1.4, oR: 1.4, br: 1, ba: -1, by: -4, mw: 8.5, my: 66, ma: -3.4, mb: 3.4, mo: 2 }),
  sad: f({ oL: .82, oR: .82, br: 1, ba: -1.15, by: 1, mw: 7, my: 67, ma: -4, mb: -4 }),
  cry: f({ aL: -1, aR: -1, br: 1, ba: -1.2, mw: 7, my: 66, ma: -4.5, mb: -4.5, mo: 1.6, tr: 1 }),
  sleepy: f({ oL: .12, oR: .12, mw: 2, my: 63, ma: 0, mb: 0, mo: 2.2 }),
  yawn: f({ aL: -1, aR: -1, mw: 5, my: 63, ma: 0, mb: 0, mo: 8 }),
  surprised: f({ r: 5.4, oL: 1.35, oR: 1.35, mw: 3, my: 64, ma: 0, mb: 0, mo: 6 }),
  think: f({ br: 1, ba: -.2, by: -3, mw: 4.5, my: 63, ma: 0, mb: 2.4 }),
  laugh: f({ g: 'chev', mw: 10, my: 58, ma: 5, mb: 5, mo: 5, ck: .5 }),
  strain: f({ g: 'chev', mw: 6, my: 63, ma: -1.8, mb: 1.8, ck: .4 }),
  love: f({ g: 'heart', mw: 8, my: 61, ma: 5, mb: 5, ck: .6 }),
  star: f({ g: 'star', mw: 10, my: 58, ma: 5, mb: 5, mo: 4.6, ck: .5 }),
  dizzy: f({ g: 'spiral', mw: 8, my: 65, ma: -3, mb: 3 }),
  shy: f({ aL: -1, aR: -1, mw: 4, my: 62, ma: 1.4, mb: 1.4, ck: .6 }),
  peek: f({ aL: -1, oR: .8, mw: 4.5, my: 62, ma: 1, mb: 3.4, ck: .5 }),
  winceL: f({ aL: -1, br: 1, ba: .5, mw: 5, my: 64, ma: -1.6, mb: -1.6 }),
  winceR: f({ aR: -1, br: 1, ba: .5, mw: 5, my: 64, ma: -1.6, mb: -1.6 }),
  angry: f({ r: 3.6, br: 1, ba: 1, mw: 9, my: 66, ma: -4.7, mb: -4.7 }),
};
const KEYS = Object.keys(f({})).filter(k => k !== 'g');
const GLYPH = {
  chev: { l: 'M-4.5 -4.6 L3.4 0 L-4.5 4.6', r: 'M4.5 -4.6 L-3.4 0 L4.5 4.6', fill: 'none' },
  heart: { l: 'M0 6 C-9 -.5 -6 -7.6 0 -3 C6 -7.6 9 -.5 0 6Z', fill: INK },
  star: { l: 'M0 -7 L2 -2.2 L7 -1.9 L3.1 1.4 L4.4 6.4 L0 3.6 L-4.4 6.4 L-3.1 1.4 L-7 -1.9 L-2 -2.2Z', fill: INK },
  spiral: { l: 'M0 0 C1.6 -1.6 3 .6 1.4 2 C-1 4 -4 1.4 -3 -1.6 C-1.8 -5.4 4 -5.4 5.4 -1 C6.6 3.6 2 7 -2 6', fill: 'none' },
};

/* ---------- shared wake/sleep: one set of listeners for every buddy on the page ---------- */
const DOZE_AFTER = 30000, live = new Set();
let lastTouch = Date.now(), dozeT = 0, wired = false;
const COVERS = '.modal,.sheet-wrap,.test,.adm,.sim,.upg';
const refreshAll = () => live.forEach(b => b.refresh());
const armDoze = () => { clearTimeout(dozeT); dozeT = 0; if (!live.size || document.hidden) return; dozeT = setTimeout(onDoze, DOZE_AFTER + 60); };
const touched = () => {
  const asleep = Date.now() - lastTouch >= DOZE_AFTER; lastTouch = Date.now();
  if (asleep || !dozeT) armDoze();
  if (asleep) refreshAll();
};
let settleT = 0;
const settled = () => { touched(); clearTimeout(settleT); settleT = setTimeout(refreshAll, 350); };   // after a tap a sheet may have opened or closed
const onDoze = () => { const idle = Date.now() - lastTouch; if (idle < DOZE_AFTER) { clearTimeout(dozeT); dozeT = setTimeout(onDoze, DOZE_AFTER - idle + 60); } else { dozeT = 0; refreshAll(); } };
function wire() {
  if (wired) return; wired = true;
  addEventListener('pointerdown', touched, { passive: true, capture: true });
  addEventListener('pointerup', settled, { passive: true, capture: true });
  addEventListener('keydown', settled, { capture: true });
  addEventListener('scroll', touched, { passive: true, capture: true });
  addEventListener('popstate', settled);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lastTouch = Date.now(); clearTimeout(dozeT); dozeT = 0; if (!document.hidden) dozeT = setTimeout(onDoze, DOZE_AFTER + 60); refreshAll(); });
}

/* ---------- body moves: [transform, offset?] frames ---------- */
const T = (x = 0, y = 0, sx = 1, sy = 1, r = 0) => `translate(${x}%,${y}%) scale(${sx},${sy}) rotate(${r}deg)`;
const REST = T();
const MOVES = {
  enter:   { ms: 900, from: false, k: [[T(0, 34, .7, 1.15, -6)], [T(0, -18, 1.06, .92, 4), .42], [T(0, 4, .95, 1.05, -3), .64], [T(0, -5, 1.02, .98, 2), .82], [REST]], fade: true },
  soft:    { ms: 460, from: false, k: [[T(0, 6, .94, .94)], [T(0, -3, 1.02, 1.01), .6], [REST]] },
  hop:     { ms: 620, k: [[T(0, 3, 1.13, .84), .18], [T(0, -26, .93, 1.1), .46], [T(0, 2, 1.12, .86), .74], [T(0, -4, .98, 1.02), .88], [REST]] },
  bonk:    { ms: 560, k: [[T(0, 0, 1.28, .62), .22], [T(0, -6, .9, 1.14), .52], [T(0, 0, 1.06, .95), .76], [REST]] },
  boop:    { ms: 760, k: [[T(0, -44, .88, 1.16), .34], [T(0, 0, 1.2, .78), .64], [T(0, -9, .97, 1.04), .82], [REST]] },
  tipR:    { ms: 760, k: [[T(9, 0, .94, 1.04, 17), .24], [T(-4, 0, 1.03, .98, -9), .52], [T(1, 0, 1, 1, 4), .76], [REST]] },
  tipL:    { ms: 760, k: [[T(-9, 0, .94, 1.04, -17), .24], [T(4, 0, 1.03, .98, 9), .52], [T(-1, 0, 1, 1, -4), .76], [REST]] },
  nod:     { ms: 640, k: [[T(0, 5, 1.05, .92), .22], [T(0, -3, .98, 1.04), .46], [T(0, 4, 1.04, .94), .7], [REST]] },
  nope:    { ms: 620, k: [[T(-9, 0, 1, 1, -5), .16], [T(8, 0, 1, 1, 5), .36], [T(-6, 0, 1, 1, -4), .56], [T(4, 0, 1, 1, 2), .76], [REST]] },
  flip:    { ms: 900, k: [[T(0, 5, 1.2, .74, 0), .16], [T(0, -52, .92, 1.1, -190), .46], [T(0, -22, .96, 1.06, -330), .66], [T(0, 3, 1.18, .8, -360), .78], [T(0, -5, .97, 1.03, -360), .9], [T(0, 0, 1, 1, -360)]] },
  jiggle:  { ms: 440, k: [[T(-4, 0, 1.07, .93, -6), .2], [T(4, -4, .94, 1.07, 6), .42], [T(-3, 0, 1.05, .95, -5), .64], [T(2, -2, .98, 1.02, 3), .84], [REST]] },
  bop:     { ms: 420, k: [[T(0, 4, 1.12, .86, 0), .26], [T(0, -9, .96, 1.06, 5), .6], [REST]] },
  bopL:    { ms: 420, k: [[T(0, 4, 1.12, .86, 0), .26], [T(0, -9, .96, 1.06, -5), .6], [REST]] },
  dizzy:   { ms: 2200, k: [[T(6, 0, 1, 1, 13), .12], [T(-7, 1, 1, 1, -13), .3], [T(6, 0, 1, 1, 11), .48], [T(-5, 1, 1, 1, -9), .66], [T(3, 0, 1, 1, 5), .84], [REST]] },
  mad:     { ms: 1500, k: [[T(0, 3, 1.14, .84), .08], [T(-3, 0, 1.08, 1.08, -3), .16], [T(3, 0, 1.08, 1.08, 3), .24], [T(-3, 0, 1.08, 1.08, -3), .32], [T(3, 0, 1.08, 1.08, 3), .4], [T(-3, 0, 1.07, 1.07, -3), .5], [T(0, 0, 1.05, 1.05), .74], [REST]] },
  yay:     { ms: 1300, k: [[T(0, 4, 1.15, .82), .1], [T(0, -36, .92, 1.12, -9), .26], [T(0, 2, 1.13, .85), .42], [T(0, -30, .93, 1.1, 9), .58], [T(0, 2, 1.1, .88), .74], [T(0, -8, .98, 1.03), .87], [REST]] },
  slump:   { ms: 1700, ease: 'cubic-bezier(.4,0,.3,1)', k: [[T(0, 0, 1.12, .84), .3], [T(-1, 0, 1.13, .82, -3), .5], [T(1, 0, 1.12, .84, 2), .7], [REST]] },
  // idle fidgets: small, quiet
  tilt:    { ms: 1900, k: [[T(2, 0, 1, 1, 9), .25], [T(2, 0, 1, 1, 9), .7], [REST]] },
  sway:    { ms: 2400, k: [[T(-4, 0, 1, 1, -6), .2], [T(4, 0, 1, 1, 6), .45], [T(-3, 0, 1, 1, -4), .7], [REST]] },
  stretch: { ms: 1700, k: [[T(0, 0, 1.08, .9), .2], [T(0, -5, .9, 1.13), .5], [T(0, -5, .9, 1.13), .66], [T(0, 0, 1.04, .96), .84], [REST]] },
  puff:    { ms: 1600, k: [[T(0, -3, 1.08, 1.08), .35], [T(0, -3, 1.08, 1.08), .65], [REST]] },
  sigh:    { ms: 2200, ease: 'ease-in-out', k: [[T(0, -2, .98, 1.04), .3], [T(0, 0, 1.07, .9), .65], [REST]] },
  shiver:  { ms: 900, k: [.1, .22, .34, .46, .58, .7, .82].map((o, i) => [T(i % 2 ? 1.8 : -1.8, 0, .98, .98), o]).concat([[REST]]) },
  nodoff:  { ms: 2600, ease: 'ease-in-out', k: [[T(3, 3, 1.03, .96, 8), .62], [T(0, -5, .97, 1.05, -2), .72], [REST]] },
};
/* what he does on his own, by mood: [move, face for a moment, where he looks] */
const IDLE = {
  happy: [['hop'], ['tilt', null, [6, -2]], ['sway', 'proud'], ['stretch', 'yawn'], [null, 'wink'], ['puff', 'proud']],
  proud: [['puff'], ['sway'], ['hop'], [null, 'star'], ['tilt', 'wink']],
  hype: [['hop'], ['bop'], ['sway', 'star'], ['flip'], ['jiggle', 'laugh']],
  focus: [['nod'], ['tilt', 'think', [5, -5]], ['puff'], ['bop']],
  worried: [['shiver'], [null, null, [7, -4]], ['tilt', null, [-7, 2]], ['sigh', 'sad']],
  panic: [['shiver'], ['jiggle'], [null, null, [8, -4]], ['shiver', 'surprised']],
  sad: [['sigh'], ['sigh', 'cry'], [null, null, [-5, 5]], ['tilt', null, [0, 6]]],
  sleepy: [['nodoff'], ['stretch', 'yawn']],
  calm: [['sway'], ['sigh']],
  plain: [['tilt', null, [7, -2]], ['hop', 'happy'], [null, 'wink'], ['stretch', 'yawn'], [null, null, [-8, 3]]],
  think: [['tilt', null, [5, -5]], ['nod']],
};
const PART = {
  heart: ['#ff4d6d', 'M8 14 C-3 6 2 -1 8 4 C14 -1 19 6 8 14Z'],
  star: ['#ffc933', 'M8 0 L10.2 5.4 L16 5.8 L11.5 9.5 L13 15.2 L8 12 L3 15.2 L4.5 9.5 L0 5.8 L5.8 5.4Z'],
  note: ['currentColor', 'M5 1 L14 0 V10.5 A2.6 2.3 0 1 1 12 8.6 V3.6 L7 4.2 V12.5 A2.6 2.3 0 1 1 5 10.6Z'],
  drop: ['#5ab8ff', 'M8 1 C11 6 13 8.4 13 11 A5 4.8 0 0 1 3 11 C3 8.4 5 6 8 1Z'],
  puff: ['rgb(150 150 160/.55)', 'M8 2 A6 6 0 1 1 7.9 2Z'],
  z: ['currentColor', 'M3 2 H13 V4.4 L6.6 12 H13 V14.4 H3 V12 L9.4 4.4 H3Z'],
};

export class Buddy {
  constructor(el, parts, o) {
    this.el = el; this.p = parts; this.o = o; this.still = o.still || reduced();
    this.mood = FACES[o.mood] ? o.mood : 'happy'; this.temp = null; this.glyph = null;
    this.P = { ...FACES[this.mood] }; this.V = {}; this.G = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, s: FACES[this.mood].g ? 1 : 0 };
    this.B = 0; this.raf = 0; this.t = {}; this.seen = true; this.on = false; this.dozing = false;
    this.taps = { n: 0, last: 0, gaps: [], beat: 0 }; this.lock = 0; this.turn = 0;
    this.setGlyph(FACES[this.mood].g); this.draw();
    if (this.still) return;
    wire(); live.add(this); if (!dozeT) dozeT = setTimeout(onDoze, DOZE_AFTER + 60);
    if (typeof IntersectionObserver !== 'undefined') { this.io = new IntersectionObserver(es => { this.seen = es[es.length - 1].isIntersecting; this.refresh(); }); this.io.observe(el); }
    if (o.enter) this.move(o.enter === 'soft' ? 'soft' : 'enter', { delay: o.delay || 0 });
    this.refresh();
  }
  destroy() {
    live.delete(this); if (this.io) this.io.disconnect(); this.on = false; cancelAnimationFrame(this.raf); this.raf = 0;
    Object.values(this.t).forEach(clearTimeout); this.t = {};
    [this.bob, this.anim, this.hold].forEach(a => { if (a) { a.onfinish = null; a.cancel(); } });
    if (this.p.fx) this.p.fx.textContent = ''; if (!live.size) { clearTimeout(dozeT); dozeT = 0; }
  }

  /* ---------- pause / resume ---------- */
  covered() { for (const c of document.querySelectorAll(COVERS)) if (!c.contains(this.el)) return true; return false; }
  refresh() {
    if (this.still) return;
    const awake = this.seen && !document.hidden && !this.covered(), idle = Date.now() - lastTouch >= DOZE_AFTER;
    if (idle !== this.dozing) {
      this.dozing = idle;
      if (this.o.interactive) this.p.zz.style.opacity = idle ? .55 : 0;
      if (awake) { this.ease(); if (!idle && this.o.interactive) this.move('stretch'); }
      if (!idle) this.G.tx = this.G.ty = 0;
    }
    const on = awake && !idle; if (on === this.on) return; this.on = on;
    if (on) { this.loop(); this.blinkLater(); this.fidgetLater(rnd(3500, 7000)); if (this.o.lookAt) this.look(); this.ease(); }
    else {
      ['blink', 'fidget', 'look'].forEach(k => { clearTimeout(this.t[k]); delete this.t[k]; });
      if (!awake) { if (this.bob) this.bob.pause(); if (this.anim) this.anim.finish(); cancelAnimationFrame(this.raf); this.raf = 0; }
      // dozing: the current breath finishes on its own and is simply not started again, so he comes to rest upright
    }
  }
  loop() {   // one breath at a time
    if (!this.on) return;
    if (this.bob && this.bob.playState === 'paused') { this.bob.play(); return; }
    if (this.bob && this.bob.playState === 'running') return;
    if (this.covered()) return this.refresh();
    const m = this.mood, low = m === 'sad' || m === 'sleepy' || m === 'calm', up = m === 'hype' || m === 'panic', h = low ? 2.5 : up ? 11 : 7;
    this.bob = this.p.float.animate([
      { transform: 'none' }, { transform: `translateY(${-h}px) scale(.985,1.02) rotate(-1.2deg)`, offset: .28 }, { transform: `translateY(1px) scale(1.025,${low ? .95 : .965}) rotate(.8deg)`, offset: .52 },
      { transform: `translateY(${-h * .55}px) scale(.995,1.01) rotate(-.6deg)`, offset: .74 }, { transform: 'none' }], { duration: low ? 4600 : up ? 2000 : 3200, easing: 'ease-in-out' });
    this.bob.onfinish = () => { this.bob = null; this.loop(); };
  }
  later(k, fn, ms) { clearTimeout(this.t[k]); this.t[k] = setTimeout(() => { delete this.t[k]; fn(); }, ms); }
  blinkLater() { this.later('blink', () => { if (!this.on) return; this.blink(Math.random() < .2); this.blinkLater(); }, rnd(2400, 5200)); }
  fidgetLater(ms) {
    if (this.o.size < 50) return;   // small ones only breathe and blink
    this.later('fidget', () => {
      if (!this.on) return;
      if (!this.temp && !this.press && !this.anim && (!this.o.lookAt || this.o.lookAt() === null)) {
        const [mv, face, gaze] = pick(IDLE[this.mood] || IDLE.happy);
        if (gaze) this.gaze(gaze[0], gaze[1], 1700); else if (Math.random() < .5) this.gaze(rnd(-6, 6), rnd(-3, 4), 1500);
        if (face) this.face(face, 1700); if (mv) this.move(mv);
        if (face === 'cry' || this.mood === 'panic') this.spawn('drop', 1);
      }
      this.fidgetLater(rnd(5000, 9500));
    }, ms);
  }
  look() { if (!this.on || !this.o.lookAt) return; const p = this.o.lookAt(); if (p && !this.press) this.gazeAt(p.x, p.y); }

  /* ---------- face ---------- */
  setMood(m) { if (!FACES[m] || m === this.mood) return; this.mood = m; this.ease(); }
  face(name, ms) { this.temp = FACES[name] ? name : null; this.ease(); clearTimeout(this.t.face); if (ms) this.later('face', () => { this.temp = null; this.ease(); }, ms); }
  target() { return FACES[this.temp || (this.dozing && this.o.interactive ? 'sleepy' : this.mood)]; }
  setGlyph(g) {
    this.glyph = g; if (!g) return; const d = GLYPH[g];
    [[this.p.gl, d.l], [this.p.gr, d.r || d.l]].forEach(([n, path]) => { n.setAttribute('d', path); n.setAttribute('fill', d.fill); n.setAttribute('stroke-width', d.fill === 'none' ? 3 : 1.4); });
  }
  gaze(x, y, ms) { const G = this.G; G.tx = x; G.ty = y; this.ease(); clearTimeout(this.t.gaze); if (ms) this.later('gaze', () => { G.tx = G.ty = 0; this.ease(); }, ms); }
  gazeAt(cx, cy, ms) {
    const r = this.el.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height * .45), reach = Math.max(110, r.width * .62);
    this.gaze(clamp(dx / reach, -1, 1) * 10, clamp(dy / reach, -1, 1) * 7, ms);
  }
  blink(twice) { this.blinkAt = performance.now(); this.blinks = twice ? 2 : 1; this.ease(); }
  ease() {
    if (this.still) { const t = this.target(); this.P = { ...t }; this.setGlyph(t.g); this.G.s = t.g ? 1 : 0; this.G.x = this.G.tx; this.G.y = this.G.ty; return this.draw(); }
    if (!this.raf) { this.lt = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t)); }
  }
  frame(now) {
    const dt = Math.min(.034, Math.max(.001, (now - this.lt) / 1000)); this.lt = now;
    const t = this.target(), P = this.P, V = this.V, G = this.G; let moving = false;
    for (const k of KEYS) {
      const snap = k === 'br' || k === 'ck' || k === 'tr', K = snap ? 160 : 420, C = snap ? 26 : 27;
      V[k] = (V[k] || 0) + ((t[k] - P[k]) * K - (V[k] || 0) * C) * dt; P[k] += V[k] * dt;
      if (Math.abs(t[k] - P[k]) > .004 || Math.abs(V[k]) > .03) moving = true; else { P[k] = t[k]; V[k] = 0; }
    }
    G.vx += ((G.tx - G.x) * 150 - G.vx * 19) * dt; G.x += G.vx * dt; G.vy += ((G.ty - G.y) * 150 - G.vy * 19) * dt; G.y += G.vy * dt;
    if (Math.abs(G.tx - G.x) + Math.abs(G.ty - G.y) > .02 || Math.abs(G.vx) + Math.abs(G.vy) > .08) moving = true; else { G.x = G.tx; G.y = G.ty; G.vx = G.vy = 0; }
    // eye symbols shrink out before a different one grows in
    const want = t.g && t.g === this.glyph ? 1 : 0; G.s += (want - G.s) * Math.min(1, dt * 20);
    if (Math.abs(want - G.s) < .02) { G.s = want; if (t.g && t.g !== this.glyph) { this.setGlyph(t.g); moving = true; } } else moving = true;
    if (this.blinkAt) { const n = this.blinks, e = (now - this.blinkAt) / 170; if (e >= n) { this.blinkAt = 0; this.B = 0; } else { this.B = Math.sin((e % 1) * Math.PI); moving = true; } }
    if (this.glyph === 'spiral' && G.s > .1) { this.spin = (this.spin || 0) + dt * 420; moving = true; }
    this.draw();
    this.raf = moving ? requestAnimationFrame(n => this.frame(n)) : 0;
  }
  draw() {
    const P = this.P, G = this.G, p = this.p, n = v => v.toFixed(2);
    const eye = (el, arc, cx, open, a) => {
      const sm = clamp(1 - Math.abs(a) * 2, 0, 1) * (1 - G.s), h = clamp(Math.abs(a) * 2 - 1, 0, 1.3) * 6 * Math.sign(a);
      el.setAttribute('rx', n(P.r * (G.s ? 1 - G.s : 1))); el.setAttribute('ry', n(Math.max(.45, P.r * open * (1 - this.B * .92)) * sm)); el.style.opacity = sm > .06 ? 1 : 0;
      arc.setAttribute('d', `M${cx - 6} 45 Q${cx} ${n(45 - h)} ${cx + 6} 45`); arc.style.opacity = sm <= .06 && G.s < .5 ? 1 : 0;
    };
    eye(p.eL, p.aL, 35, P.oL, P.aL); eye(p.eR, p.aR, 65, P.oR, P.aR);
    const s = G.s, rot = this.glyph === 'spiral' ? (this.spin || 0) % 360 : 0;
    p.gl.setAttribute('transform', `translate(35 44) scale(${n(s)}) rotate(${n(rot)})`); p.gr.setAttribute('transform', `translate(65 44) scale(${n(s)}) rotate(${n(-rot)})`); p.gl.style.opacity = p.gr.style.opacity = s > .05 ? 1 : 0;
    p.eyes.setAttribute('transform', `translate(${n(G.x)} ${n(G.y)})`);
    p.brows.setAttribute('transform', `translate(${n(G.x * .8)} ${n(G.y * .8 + P.by)})`); p.brows.style.opacity = clamp(P.br, 0, 1);
    const b = P.ba * 2.6; p.brows.setAttribute('d', `M28 ${n(34.5 - b)} L41 ${n(34.5 + b)} M72 ${n(34.5 - b)} L59 ${n(34.5 + b)}`);
    p.cheeks.setAttribute('transform', `translate(${n(G.x * .4)} ${n(G.y * .4)})`); p.cheeks.style.opacity = clamp(P.ck, 0, 1);
    const w = P.mw, y = P.my, o = Math.max(0, P.mo), c = 50; p.mouth.setAttribute('transform', `translate(${n(G.x * .55)} ${n(G.y * .5)})`);
    p.mouth.setAttribute('fill', o > .25 ? INK : 'none');
    p.mouth.setAttribute('d', `M${n(c - w)} ${n(y)} C${n(c - w / 3)} ${n(y + P.ma - o)} ${n(c + w / 3)} ${n(y + P.mb - o)} ${n(c + w)} ${n(y)}` + (o > .25 ? ` C${n(c + w / 3)} ${n(y + P.mb + o * 1.5)} ${n(c - w / 3)} ${n(y + P.ma + o * 1.5)} ${n(c - w)} ${n(y)}Z` : ''));
    p.tear.style.opacity = clamp(P.tr, 0, 1); p.tear.setAttribute('transform', `translate(${n(G.x + 24)} ${n(49 + G.y)}) scale(.55)`);
  }

  /* ---------- body ---------- */
  move(name, o = {}) {
    const m = o.frames ? o : MOVES[name]; if (!m || this.still) return;
    const act = this.p.act, from = getComputedStyle(act).transform; if (this.anim) { this.anim.onfinish = null; this.anim.cancel(); } if (this.hold) { this.hold.cancel(); this.hold = null; }
    const ks = (m.frames || m.k).map(([transform, offset]) => (offset == null ? { transform } : { transform, offset }));
    if (m.from !== false) ks.unshift({ transform: from === 'none' ? REST : from, offset: 0 });
    if (m.fade) { ks[0].opacity = 0; ks[1].opacity = 1; ks[ks.length - 1].opacity = 1; }
    const a = this.anim = act.animate(ks, { duration: m.ms / (o.speed || 1), easing: m.ease || 'cubic-bezier(.35,.1,.3,1)', delay: o.delay || 0, fill: o.delay ? 'backwards' : 'none' });
    a.onfinish = () => { if (this.anim === a) this.anim = null; };
  }
  spawn(kind, n = 3, spread = 1) {
    if (this.still || !this.p.fx || document.hidden) return;
    const [fill, d] = PART[kind], S = this.el.offsetWidth || this.o.size, sz = clamp(S * .2, 11, 34);
    for (let i = 0; i < n && this.p.fx.childElementCount < 14; i++) {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('width', sz); s.setAttribute('height', sz);
      const q = document.createElementNS('http://www.w3.org/2000/svg', 'path'); q.setAttribute('d', d); q.setAttribute('fill', fill); s.appendChild(q);
      const side = n === 1 ? (Math.random() < .5 ? -1 : 1) : i / Math.max(1, n - 1) * 2 - 1, down = kind === 'drop';
      const x = (side * .5 + rnd(-.08, .08)) * S * spread, y = down ? rnd(.1, .25) * S : -rnd(.35, .7) * S, rot = rnd(-28, 28);
      s.style.left = S / 2 - sz / 2 + side * S * (down ? .3 : .12) + 'px'; s.style.top = (down ? .12 : .16) * S + 'px';
      this.p.fx.appendChild(s);
      const a = s.animate([{ transform: 'translate(0,0) scale(.2)', opacity: 0 }, { transform: `translate(${x * .55}px,${y * .6}px) scale(1.1) rotate(${rot / 2}deg)`, opacity: 1, offset: .35 }, { transform: `translate(${x}px,${y}px) scale(.8) rotate(${rot}deg)`, opacity: 0 }],
        { duration: rnd(850, 1250), delay: i * 45, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' });
      a.onfinish = a.oncancel = () => s.remove();
    }
  }

  /* named reactions, also used by pages: play('yay'), play('nope')... */
  play(name, o = {}) {
    const go = (mv, face, ms, part, n) => { this.face(face, ms); this.move(mv, o); if (part) this.spawn(part, n); };
    switch (name) {
      case 'yay': return go('yay', 'star', 1900, 'star', 6);
      case 'hype': return go('yay', 'hype', 1900, 'star', 5);
      case 'nope': return go('nope', 'worried', 1700);
      case 'slump': return go('slump', 'cry', 2400, 'drop', 2);
      case 'love': return go('sway', 'love', 1900, 'heart', 4);
      case 'laugh': return go('jiggle', 'laugh', 900);
      case 'flip': return go('flip', 'hype', 1200);
      case 'hop': return go('hop', 'proud', 1200);
      case 'surprised': return go('hop', 'surprised', 1000);
      default: if (MOVES[name]) this.move(name, o);
    }
  }

  /* ---------- touch: how you tap decides what he does ---------- */
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const r = this.el.getBoundingClientRect(), now = performance.now();
    this.press = { id: e.pointerId, t: now, x: e.clientX, y: e.clientY, lx: e.clientX, lt: now, vx: 0, dir: 0, turns: 0, ext: e.clientX, w: r.width, px: (e.clientX - r.left) / r.width * 100, py: (e.clientY - r.top) / r.height * 100 };
    if (this.still || now < this.lock) return;
    const a = this.press; clearTimeout(this.t.tapEnd);
    a.pose = this.pose(T(0, 2, 1.07, .91), 110);
    this.later('hold', () => {   // still pressing: he squashes down and loads like a spring
      if (this.press !== a) return; a.charge = performance.now(); this.taps.n = 0; this.face('strain'); buzz(10); this.pose(T(0, 6, 1.3, .6), 1300);
    }, 380);
  }
  pose(transform, ms) {
    const act = this.p.act, from = getComputedStyle(act).transform; if (this.anim) { this.anim.onfinish = null; this.anim.cancel(); this.anim = null; }
    const old = this.hold; this.hold = act.animate([{ transform: from === 'none' ? REST : from }, { transform }], { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }); if (old) old.cancel();
  }
  drag(e) {
    const a = this.press; if (!a || a.id !== e.pointerId || this.still) return;
    const now = performance.now(), dx = e.clientX - a.x, dy = e.clientY - a.y, step = e.clientX - a.lx;
    if (!a.moved && Math.hypot(dx, dy) < 10) return;
    if (!a.moved) { a.moved = true; clearTimeout(this.t.hold); }
    if (now - a.lt > 0) a.vx = a.vx * .6 + step / (now - a.lt) * .4; a.lx = e.clientX; a.lt = now;
    const far = e.clientX - a.ext; if (!a.dir) a.dir = Math.sign(far) || 1;
    if (Math.sign(far) === a.dir) a.ext = e.clientX; else if (Math.abs(far) > 9) { a.dir = -a.dir; a.ext = e.clientX; a.turns++; }
    if (now < this.lock) return;
    this.gazeAt(e.clientX, e.clientY);
    if (a.turns >= 2) {   // rubbing back and forth: that is a head rub
      if (this.temp !== 'love') { this.face('love'); buzz(8); }
      if (now - (a.heart || 0) > 320) { a.heart = now; this.spawn('heart', 1); }
    } else if (a.charge) { a.charge = 0; this.face('surprised'); }
    const L = clamp(dx / a.w * 26, -16, 16), H = clamp(dy / a.w * 20, -10, 8);
    this.pose(T(L * .8, H, 1 + Math.abs(L) / 160, 1 - Math.abs(L) / 260, L * .9), 90);
  }
  up(e, cancel) {
    const a = this.press; if (!a || (e && a.id !== e.pointerId)) return; this.press = null; clearTimeout(this.t.hold);
    const now = performance.now(), dx = a.lx - a.x;
    if (this.still) { if (!cancel && !a.moved) { this.turn++; this.face(['wink', 'surprised', 'proud', 'hype'][this.turn % 4], 1400); } return; }
    if (now < this.lock) return;
    if (this.hold && this.o.lookAt) this.look(); else this.gaze(0, 0);
    if (cancel) { this.temp = null; this.ease(); return this.move('soft', { frames: [[REST]], ms: 220 }); }
    if (a.turns >= 2) { buzz([10, 40, 10]); this.face('love', 1500); this.spawn('heart', 4); return this.move('sway'); }
    if (a.moved) {
      if (Math.abs(a.vx) > .45 && Math.abs(dx) > 18 && now - a.lt < 90) return this.roll(Math.sign(a.vx), clamp(Math.abs(a.vx), .5, 2.4));
      this.face('happy', 700); return this.move('jiggle');
    }
    if (a.charge) return this.launch(clamp((now - a.charge) / 1200, .15, 1));
    this.tap(a, now);
  }
  tap(a, now) {
    const S = this.taps, gap = now - S.last; S.last = now;
    if (gap < 900) S.gaps = [...S.gaps, gap].slice(-3); else { S.gaps = []; S.beat = 0; }
    S.n = gap < 340 ? S.n + 1 : 1;
    // steady, unhurried taps: he picks up the beat
    const g = S.gaps, steady = g.length >= 2 && g.every(x => x >= 340) && Math.max(...g) - Math.min(...g) < 150;
    if (S.n === 1 && steady) { S.beat++; buzz(12); this.face(S.beat > 3 ? 'hype' : 'proud', 1000); this.move(S.beat % 2 ? 'bop' : 'bopL'); return this.spawn('note', 1); }
    if (S.n >= 13) { S.n = 0; this.lock = now + 1700; buzz([50, 40, 90]); this.face('angry', 1700); this.move('mad'); return this.spawn('puff', 4); }
    if (S.n >= 8) { buzz(18); if (this.temp !== 'dizzy') this.spawn('star', 3); this.face('dizzy', 2200); return this.move('dizzy'); }
    if (S.n >= 3) { buzz(10); this.face('laugh', 900); return this.move('jiggle', { speed: 1 + S.n * .06 }); }
    if (S.n === 2) { buzz([12, 30, 16]); this.face('hype', 1200); return this.move('flip'); }
    buzz(14);
    const { px, py } = a;   // one tap: depends where the finger landed
    if (Math.hypot(px - 35, py - 44) < 11) { this.face('winceL', 1000); return this.move('tipR'); }
    if (Math.hypot(px - 65, py - 44) < 11) { this.face('winceR', 1000); return this.move('tipL'); }
    if (py < 27) { this.face('surprised', 800); return this.move('bonk'); }
    if (py > 78) { this.face('hype', 1000); return this.move('boop'); }
    if (px < 24) { this.face('shy', 1100); return this.move('tipR'); }
    if (px > 76) { this.face('shy', 1100); return this.move('tipL'); }
    const [mv, face] = [['hop', 'wink'], ['nod', 'proud'], ['jiggle', 'laugh'], ['puff', 'star'], ['hop', 'surprised']][this.turn++ % 5];
    this.face(face, 1300); this.move(mv);
  }
  launch(p) {   // the longer the hold, the higher the jump
    let c = this.el.parentElement; while (c && !/(auto|scroll|hidden)/.test(getComputedStyle(c).overflowY)) c = c.parentElement;
    const r = this.el.getBoundingClientRect(), roof = Math.max(45, (r.top - Math.max(0, c ? c.getBoundingClientRect().top : 0)) / r.width * 100);   // jumps stay inside a sheet
    const h = -Math.min(24 + p * 92, roof), spin = p > .7 ? 360 : 0; buzz([16, 30, Math.round(20 + p * 50)]);
    this.face(p > .7 ? 'star' : 'hype', 1000 + p * 700); if (p > .4) this.spawn('star', Math.round(p * 6));
    this.move('', { frames: [[T(0, h, .86, 1.2, spin * .55), .36], [T(0, h * .55, .92, 1.1, spin * .9), .54], [T(0, 2, 1.24, .74, spin), .7], [T(0, -9, .96, 1.05, spin), .83], [T(0, 0, 1.04, .96, spin), .92], [T(0, 0, 1, 1, spin)]], ms: 820 + p * 520 });
  }
  roll(dir, v) {   // flick him and he rolls away, then comes back
    const r = this.el.getBoundingClientRect(), room = dir > 0 ? innerWidth - r.right : r.left, far = clamp(Math.min(v * 70, room / r.width * 100), 22, 170) * dir, spin = far / 100 / Math.PI * 360;
    buzz([10, 20, 10, 20, 10]); this.face('surprised', 700); this.later('after', () => this.face(v > 1.5 ? 'dizzy' : 'laugh', 1000), 700);
    this.move('', { frames: [[T(far, 0, 1, 1, spin), .42], [T(far * .97, 0, 1.04, .96, spin * .97), .52], [T(-far * .1, 0, 1, 1, -spin * .1), .84], [REST]], ms: 1100 + v * 200 });
  }
}
