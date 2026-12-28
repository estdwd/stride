import { useEffect, useId, useRef, useState } from 'react';

/* Stride Buddy — Nadia's blob guy: gradient circle, dot eyes, tiny smile.
   Skins (colour), accessories (item), expressions (mood), tap reactions,
   entrance bounce, eyes look around / blink / follow pointer.
   CSS carries bob/squash; reduced-motion turns everything still. */

export const COLOURS = {
  orange: ['#ffc08a', '#ff7a12', '#f24e00'],
  yellow: ['#ffe9a3', '#f5c542', '#e0a100'],
  green:  ['#c6f5a8', '#7ed957', '#43b02a'],
  blue:   ['#bcdcfb', '#6fa8dc', '#3d7bc4'],
  cream:  ['#fdf6dd', '#f2e3b3', '#dfc47e'],
  pink:   ['#ffd3de', '#f2a7b8', '#e06f8c'],
  purple: ['#e3d3ff', '#a678f0', '#6d3fd4'],
  teal:   ['#b8f2e4', '#2ec4a6', '#0e8a73'],
  gold:   ['#fff0b3', '#f8cb4a', '#c98a00'],
};
const GAZES = [[0, 0], [-3.4, 0], [3.4, 0], [0, -2.4], [-2.6, 1.8], [2.6, 1.8], [0, 0]];
const REACTIONS = ['wink', 'surprised', 'proud', 'happy'];
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function Accessory({ item }) {
  const ink = '#141414';
  switch (item) {
    case 'cap': return <g><path d="M22 30 a30 24 0 0 1 56 0 z" fill="#1d2433" /><path d="M70 30 q22 2 24 9 q-14 5 -26 1 z" fill="#141414" /><circle cx="50" cy="9" r="4" fill="#f26b3a" /></g>;
    case 'beanie': return <g><path d="M20 34 a31 27 0 0 1 60 0 z" fill="#3d7bc4" /><rect x="17" y="31" width="66" height="10" rx="5" fill="#2b5f9e" /><circle cx="50" cy="6" r="6" fill="#fff" /></g>;
    case 'glasses': return <g fill="none" stroke={ink} strokeWidth="3.2"><circle cx="35" cy="44" r="11" /><circle cx="65" cy="44" r="11" /><path d="M46 42 q4 -3 8 0" /><path d="M24 42 l-9 -4 M76 42 l9 -4" /></g>;
    case 'bow': return <g><path d="M62 16 L46 6 q-4 12 3 18 z" fill="#e06f8c" /><path d="M64 16 L82 7 q3 13 -5 18 z" fill="#f2a7b8" /><circle cx="63" cy="16" r="5.5" fill="#c4212f" /></g>;
    case 'headphones': return <g><path d="M16 52 a36 36 0 0 1 68 0" fill="none" stroke={ink} strokeWidth="6" strokeLinecap="round" /><rect x="8" y="46" width="14" height="24" rx="7" fill="#f26b3a" /><rect x="78" y="46" width="14" height="24" rx="7" fill="#f26b3a" /></g>;
    case 'crown': return <g><path d="M28 24 L24 6 L40 16 L50 2 L60 16 L76 6 L72 24 z" fill="#f8cb4a" stroke="#c98a00" strokeWidth="2" strokeLinejoin="round" /><circle cx="50" cy="18" r="3.4" fill="#e8615a" /></g>;
    case 'star': return <path d="M74 8 l3.2 7 7.6.8 -5.6 5.2 1.5 7.5 -6.7 -3.8 -6.7 3.8 1.5 -7.5 -5.6 -5.2 7.6 -.8 z" fill="#f8cb4a" stroke="#c98a00" strokeWidth="1.6" strokeLinejoin="round" />;
    default: return null;
  }
}

export default function Mascot({ colour = 'orange', size = 72, mood = 'happy', item = 'none', follow = false, delay = 0, className = '', style, interactive = false, enter = false, label }) {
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
        setGaze([+(dx / d * 3.6 * k).toFixed(2), +(dy / d * 2.6 * k).toFixed(2)]);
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
  const closed = blink || face === 'sleepy';
  const eyeY = closed ? 0.12 : face === 'surprised' ? 1.45 : 1;
  const eyeR = face === 'surprised' ? 5.4 : 4.6;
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
      {face === 'worried' && <g stroke="#141414" strokeWidth="3.2" strokeLinecap="round" fill="none"><path d="M28 33 l13 5" /><path d="M72 33 l-13 5" /></g>}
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
      {face === 'sleepy' && <text x="76" y="26" fontSize="13" fontWeight="700" fill="#141414" opacity=".55">z</text>}
      <Accessory item={item} />
    </svg>
  );
  const cls = 'mascot' + (enter && !still ? ' mascot-enter' : '') + (squash ? ' mascot-tapped' : '') + ' ' + className;
  const st = { width: size, height: size, animationDelay: delay + 'ms', ...style };
  if (interactive) return (
    <button type="button" ref={ref} key={squash} className={cls + ' mascot-btn'} style={st} onClick={tap} aria-label={label || 'Tap your Stride Buddy'}>{inner}</button>
  );
  return <span ref={ref} className={cls} style={st} aria-hidden="true">{inner}</span>;
}
