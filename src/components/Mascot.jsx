import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { Buddy, reduced } from '../lib/buddyEngine';

/* Stride Buddy — Nadia's blob guy: gradient circle, dot eyes, tiny smile.
   This file is only the drawing and the wiring. Expressions, movement, tap reactions and pausing live in lib/buddyEngine.js.
   mood: resting expression · interactive: can be tapped, held, rubbed, flicked · follow: eyes follow the pointer
   lookAt: function returning {x,y} on screen, null (nothing special) or false (busy, ignore the pointer) · frozen: a plain picture, no timers · api: ref with play(), face(), look(), gaze() */

export const COLOURS = {
  orange: ['#ffc08a', '#ff7a12', '#f24e00'],
  yellow: ['#ffe9a3', '#f5c542', '#e0a100'],
  green:  ['#c6f5a8', '#7ed957', '#43b02a'],
  blue:   ['#9d9dff', '#2e2ee6', '#1515a8'],
  cream:  ['#fdf6dd', '#f2e3b3', '#dfc47e'],
  pink:   ['#ffd3de', '#f2a7b8', '#e06f8c'],
  purple: ['#e3d3ff', '#a678f0', '#6d3fd4'],
  teal:   ['#b8f2e4', '#2ec4a6', '#0e8a73'],
  gold:   ['#fff0b3', '#f8cb4a', '#c98a00'],
  red:    ['#ffb199', '#f43f1e', '#b91c1c'],
};
const PARTS = ['float', 'act', 'fx', 'eyes', 'eL', 'eR', 'aL', 'aR', 'gl', 'gr', 'brows', 'cheeks', 'mouth', 'tear', 'zz'];



export default function Mascot({ colour = 'orange', size = 72, mood = 'happy', follow = false, delay = 0, className = '', style, interactive = false, enter = false, label, lookAt = null, frozen = false, api }) {
  const id = useId().replace(/[:]/g, ''), ref = useRef(null), eng = useRef(null), first = useRef(mood);
  const parts = useRef({}), set = useRef(null);
  if (!set.current) set.current = Object.fromEntries(PARTS.map(k => [k, el => { if (el) parts.current[k] = el; }]));
  const s = set.current, looks = useRef(lookAt); looks.current = lookAt;

  useLayoutEffect(() => {
    const b = eng.current = new Buddy(ref.current, parts.current, { mood, size, interactive, enter, delay, still: frozen, lookAt: lookAt ? () => looks.current && looks.current() : null });
    return () => { b.destroy(); eng.current = null; };
  }, [frozen]);
  useEffect(() => { if (first.current !== mood) { first.current = mood; eng.current && eng.current.setMood(mood); } }, [mood]);
  useImperativeHandle(api, () => ({
    play: (n, o) => eng.current && eng.current.play(n, o), face: (n, ms) => eng.current && eng.current.face(n, ms),
    look: () => eng.current && eng.current.look(), gaze: (x, y, ms) => eng.current && eng.current.gaze(x, y, ms)
  }), []);

  useEffect(() => {
    if (!follow || frozen || reduced()) return;
    let raf = 0;
    const onMove = e => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; const b = eng.current; if (looks.current && looks.current() !== null) return; if (b && b.on && !b.press) b.gazeAt(e.clientX, e.clientY, 2200); });
    };
    addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onMove, { passive: true });
    return () => { removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onMove); if (raf) cancelAnimationFrame(raf); };
  }, [follow, frozen]);

  const [hi, mid, deep] = COLOURS[colour] || COLOURS.orange;
  const line = { stroke: '#141414', strokeWidth: 3.4, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };
  const inner = (
    <span className="m-layer" ref={s.float}>
      <span className="m-layer" ref={s.act}>
        <svg viewBox="0 0 100 100" width="100%" height="100%">
          <defs>
            <radialGradient id={'mg' + id} cx="32%" cy="82%" r="95%">
              <stop offset="0%" stopColor={hi} /><stop offset="45%" stopColor={mid} /><stop offset="100%" stopColor={deep} />
            </radialGradient>
          </defs>
          <circle cx="50" cy="52" r="46" fill={`url(#mg${id})`} />
          <g ref={s.cheeks} fill={colour === 'red' || colour === 'orange' ? '#ff5a36' : '#ff8a5c'}><ellipse cx="24" cy="57" rx="7" ry="4.4" /><ellipse cx="76" cy="57" rx="7" ry="4.4" /></g>
          <path ref={s.brows} {...line} strokeWidth="3.2" />
          <g ref={s.eyes}>
            <ellipse ref={s.eL} cx="35" cy="44" fill="#141414" /><ellipse ref={s.eR} cx="65" cy="44" fill="#141414" />
            <path ref={s.aL} {...line} /><path ref={s.aR} {...line} />
            <path ref={s.gl} stroke="#141414" strokeLinecap="round" strokeLinejoin="round" /><path ref={s.gr} stroke="#141414" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <path ref={s.tear} d="M8 1 C11 6 13 8.4 13 11 A5 4.8 0 0 1 3 11 C3 8.4 5 6 8 1Z" fill="#8fd3ff" />
          <path ref={s.mouth} {...line} />
          <g ref={s.zz} className="m-zz" fill="currentColor"><path d="M80 12 h9 v2.4 l-5.6 6.4 h5.6 v2.6 h-9.4 v-2.4 l5.6 -6.4 h-5.2z" /><path d="M92 0 h6 v1.8 l-3.6 4 h3.6 v1.9 h-6.4 v-1.8 l3.6 -4 h-3.2z" /></g>
        </svg>
      </span>
      <span className="m-fx" ref={s.fx} aria-hidden="true" />
    </span>
  );
  const cls = 'mascot ' + className, st = { width: size, height: size, ...style };
  if (!interactive) return <span ref={ref} className={cls} style={st} aria-hidden="true">{inner}</span>;
  const on = fn => e => eng.current && fn(eng.current, e);
  return (
    <button type="button" ref={ref} className={cls + ' mascot-btn'} style={st} aria-label={label || 'Your Stride Buddy. Tap, double tap, hold, rub or flick him'}
      onPointerDown={e => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} eng.current && eng.current.down(e); }}
      onPointerMove={on((b, e) => b.drag(e))} onPointerUp={on((b, e) => b.up(e))} onPointerCancel={on((b, e) => b.up(e, true))}
      onContextMenu={e => e.preventDefault()} onClick={on((b, e) => { if (e.detail === 0) b.play('hop'); })}>{inner}</button>
  );
}
