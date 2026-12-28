import { useEffect, useId, useRef, useState } from 'react';

/* Stride Buddy — Nadia's blob guy: gradient circle, dot eyes, tiny smile.
   Colour skins, expressions (mood), tap reactions,
   entrance bounce, eyes look around / blink / follow pointer.
   CSS carries bob/squash; reduced-motion turns everything still. */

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
const GAZES = [[0, 0], [-4.6, 0], [4.6, 0], [0, -3.2], [-3.6, 2.4], [3.6, 2.4], [-4.2, -2], [4.2, -2], [0, 0]];
const REACTIONS = ['wink', 'surprised', 'proud', 'happy'];
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Mascot({ colour = 'orange', size = 72, mood = 'happy', follow = false, delay = 0, className = '', style, interactive = false, enter = false, label }) {
  const id = useId().replace(/[:]/g, '');
  const [gaze, setGaze] = useState([0, 0]);
  const [blink, setBlink] = useState(false);
  const [react, setReact] = useState(null);
  const [squash, setSquash] = useState(0);
  const ref = useRef(null), reactIdx = useRef(0), reactTimer = useRef(0);
  const still = reduced();
  const face = react || mood;

  useEffect(() => {
    if (still) return;
    let alive = true, t1, t2;
    const look = () => { if (!alive) return; setGaze(GAZES[Math.floor(Math.random() * GAZES.length)]); t1 = setTimeout(look, 1800 + Math.random() * 2200); };
    const bl = () => { if (!alive) return; setBlink(true); setTimeout(() => alive && setBlink(false), 150); t2 = setTimeout(bl, 2600 + Math.random() * 2800); };
    t1 = setTimeout(look, 600 + delay); t2 = setTimeout(bl, 1400 + delay);
    return () => { alive = false; clearTimeout(t1); clearTimeout(t2); };
  }, [still, delay]);

  useEffect(() => {
    if (!follow || still) return;
    let raf = 0;
    const onMove = e => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = ref.current; if (!el) return;
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 220);
        setGaze([+(dx / d * 4.8 * k).toFixed(2), +(dy / d * 3.4 * k).toFixed(2)]);
      });
    };
    addEventListener('pointermove', onMove, { passive: true });
    return () => { removeEventListener('pointermove', onMove); if (raf) cancelAnimationFrame(raf); };
  }, [follow, still]);

  const tap = () => {
    try { navigator.vibrate && navigator.vibrate(14); } catch {}
    setBlink(true); setTimeout(() => setBlink(false), 160);
    const next = REACTIONS[reactIdx.current++ % REACTIONS.length];
    setReact(next); setSquash(s => s + 1);
    clearTimeout(reactTimer.current);
    reactTimer.current = setTimeout(() => setReact(null), 1400);
  };

  const [hi, mid, deep] = COLOURS[colour] || COLOURS.orange;
  const closed = blink || face === 'sleepy' || face === 'calm';
  const eyeY = closed ? 0.12 : face === 'surprised' ? 1.45 : 1;
  const eyeR = face === 'surprised' ? 5.4 : face === 'angry' ? 3.6 : 4.6;
  const inner = (
    <svg viewBox="0 0 100 100" width={size} height={size}>
      <defs>
        <radialGradient id={'mg' + id} cx="32%" cy="82%" r="95%">
          <stop offset="0%" stopColor={hi} />
          <stop offset="45%" stopColor={mid} />
          <stop offset="100%" stopColor={deep} />
        </radialGradient>
      </defs>
      <circle cx="50" cy="52" r="46" fill={`url(#mg${id})`} />
      {(face === 'proud' || face === 'happy') && <g fill="#ff8a5c" opacity=".45"><ellipse cx="24" cy="57" rx="7" ry="4.4" /><ellipse cx="76" cy="57" rx="7" ry="4.4" /></g>}
      {(face === 'worried' || face === 'angry') && <g stroke="#141414" strokeWidth="3.2" strokeLinecap="round" fill="none"><path d="M28 33 l13 5" /><path d="M72 33 l-13 5" /></g>}
      <g className="mascot-eyes" style={{ transform: `translate(${gaze[0]}px, ${gaze[1]}px)` }}>
        {face === 'wink' || face === 'proud'
          ? <path d="M29 45 q6 -6 12 0" stroke="#141414" strokeWidth="3.4" strokeLinecap="round" fill="none" />
          : <ellipse cx="35" cy="44" rx={eyeR} ry={eyeR * eyeY} fill="#141414" />}
        {face === 'proud'
          ? <path d="M59 45 q6 -6 12 0" stroke="#141414" strokeWidth="3.4" strokeLinecap="round" fill="none" />
          : <ellipse cx="65" cy="44" rx={eyeR} ry={eyeR * eyeY} fill="#141414" />}
      </g>
      {face === 'sleepy' && <circle cx="50" cy="63" r="3" fill="none" stroke="#141414" strokeWidth="2.6" />}
      {face === 'surprised' && <ellipse cx="50" cy="64" rx="4.6" ry="6" fill="#141414" />}
      {face === 'worried' && <path d="M42 65 q4 -4 8 0 q4 4 8 0" stroke="#141414" strokeWidth="3.2" strokeLinecap="round" fill="none" />}
      {face === 'proud' && <path d="M41 60 q9 9 18 0" stroke="#141414" strokeWidth="3.6" strokeLinecap="round" fill="none" />}
      {(face === 'happy' || face === 'wink') && <path d="M43 61 q7 6 14 0" stroke="#141414" strokeWidth="3.4" strokeLinecap="round" fill="none" />}
      {(face === 'plain' || face === 'calm') && <path d="M45.5 62 q4.5 4 9 0" stroke="#141414" strokeWidth="3.2" strokeLinecap="round" fill="none" />}
      {face === 'angry' && <path d="M41 66 q9 -7 18 0" stroke="#141414" strokeWidth="4" strokeLinecap="round" fill="none" />}
      {face === 'sleepy' && <text x="76" y="26" fontSize="13" fontWeight="700" fill="#141414" opacity=".55">z</text>}
    </svg>
  );
  const cls = 'mascot' + (enter && !still ? ' mascot-enter' : '') + (squash ? ' mascot-tapped' : '') + ' ' + className;
  const st = { width: size, height: size, animationDelay: delay + 'ms', ...style };
  if (interactive) return (
    <button type="button" ref={ref} key={squash} className={cls + ' mascot-btn'} style={st} onClick={tap} aria-label={label || 'Tap your Stride Buddy'}>{inner}</button>
  );
  return <span ref={ref} className={cls} style={st} aria-hidden="true">{inner}</span>;
}
