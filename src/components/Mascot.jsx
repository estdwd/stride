import { useEffect, useId, useRef, useState } from 'react';

/* Stride mascot guy — Nadia's orange blob: gradient circle, dot eyes, tiny smile.
   Eyes look around on a light interval, blink, and (follow) glance at the pointer.
   CSS carries bob/squash; reduced-motion turns everything still. */

const COLOURS = {
  orange: ['#ffc08a', '#ff7a12', '#f24e00'],
  yellow: ['#ffe9a3', '#f5c542', '#e0a100'],
  green:  ['#c6f5a8', '#7ed957', '#43b02a'],
  blue:   ['#bcdcfb', '#6fa8dc', '#3d7bc4'],
  cream:  ['#fdf6dd', '#f2e3b3', '#dfc47e'],
  pink:   ['#ffd3de', '#f2a7b8', '#e06f8c'],
};
const GAZES = [[0, 0], [-3.4, 0], [3.4, 0], [0, -2.4], [-2.6, 1.8], [2.6, 1.8], [0, 0]];
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Mascot({ colour = 'orange', size = 72, mood = 'happy', follow = false, delay = 0, className = '', style }) {
  const id = useId().replace(/[:]/g, '');
  const [gaze, setGaze] = useState([0, 0]);
  const [blink, setBlink] = useState(false);
  const ref = useRef(null);
  const still = reduced();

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

  const [hi, mid, deep] = COLOURS[colour] || COLOURS.orange;
  const eyeY = blink || mood === 'sleepy' ? 0.12 : 1;
  return (
    <span ref={ref} className={'mascot ' + className} style={{ width: size, height: size, animationDelay: delay + 'ms', ...style }} aria-hidden="true">
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <radialGradient id={'mg' + id} cx="32%" cy="82%" r="95%">
            <stop offset="0%" stopColor={hi} />
            <stop offset="45%" stopColor={mid} />
            <stop offset="100%" stopColor={deep} />
          </radialGradient>
        </defs>
        <circle cx="50" cy="52" r="46" fill={`url(#mg${id})`} />
        <g className="mascot-eyes" style={{ transform: `translate(${gaze[0]}px, ${gaze[1]}px)` }}>
          {mood === 'wink'
            ? <path d="M30 44 q5 -4 10 0" stroke="#141414" strokeWidth="3.4" strokeLinecap="round" fill="none" />
            : <ellipse cx="35" cy="44" rx="4.6" ry={4.6 * eyeY} fill="#141414" />}
          <ellipse cx="65" cy="44" rx="4.6" ry={4.6 * eyeY} fill="#141414" />
        </g>
        {mood === 'sleepy'
          ? <circle cx="50" cy="63" r="3" fill="none" stroke="#141414" strokeWidth="2.6" />
          : <path d="M43 61 q7 6 14 0" stroke="#141414" strokeWidth="3.4" strokeLinecap="round" fill="none" />}
        {mood === 'sleepy' && <text x="76" y="26" fontSize="13" fontWeight="700" fill="#141414" opacity=".55">z</text>}
      </svg>
    </span>
  );
}
