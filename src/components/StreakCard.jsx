import { useEffect, useRef, useState } from 'react';
import { Check } from '../icons';

/* Digits roll up like a meter when the streak grows. */
function Odometer({ value, snap }) {
  const digits = String(Math.max(0, Math.round(value || 0))).split('');
  return (
    <span className={'sk-od' + (snap ? ' snap' : '')} aria-hidden="true">
      {digits.map((d, i) => (
        <span className="sk-col" key={digits.length - i}>
          <span style={{ transform: `translateY(${-d}em)` }}>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => <i key={n}>{n}</i>)}</span>
        </span>
      ))}
    </span>
  );
}

/* The flame is Font Awesome Free's "fire" (CC BY 4.0), split into its outer and inner shapes so each can move. */
const OUT = 'M159.3 5.4c7.8-7.3 19.9-7.2 27.7 .1c27.6 25.9 53.5 53.8 77.7 84c11-14.4 23.5-30.1 37-42.9c7.9-7.4 20.1-7.4 28 .1c34.6 33 63.9 76.6 84.5 118c20.3 40.8 33.8 82.5 33.8 111.9C448 404.2 348.2 512 224 512C98.4 512 0 404.1 0 276.5c0-38.4 17.8-85.3 45.4-131.7C73.3 97.7 112.7 48.6 159.3 5.4z';
const IN = 'M225.7 416c25.3 0 47.7-7 68.8-21c42.1-29.4 53.4-88.2 28.1-134.4c-4.5-9-16-9.6-22.5-2l-25.2 29.3c-6.6 7.6-18.5 7.4-24.7-.5c-16.5-21-46-58.5-62.8-79.8c-6.3-8-18.3-8.1-24.7-.1c-33.8 42.5-50.8 69.3-50.8 99.4C112 375.4 162.6 416 225.7 416z';

function Flame() {
  return (
    <svg className="sk-flame" viewBox="0 0 448 512" aria-hidden="true">
      <defs>
        <linearGradient id="skOut" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff9d1c" /><stop offset=".55" stopColor="#ff5a0a" /><stop offset="1" stopColor="#e0280c" /></linearGradient>
        <linearGradient id="skIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb51f" /><stop offset="1" stopColor="#ffe45c" /></linearGradient>
      </defs>
      <g className="sk-body">
        <path className="sk-f out" d={OUT} /><path className="sk-f mid" d={IN} />
        <g transform="translate(224 416) scale(.5) translate(-224 -416)"><path className="sk-f core" d={IN} /></g>
      </g>
    </svg>
  );
}

const SPARKS = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.12, r = 66 + ((i * 41) % 70);
  return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r), d: 260 + (i * 31) % 160, s: 4 + (i % 3) * 2 };
});
const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/* celebrate: change this number to replay the "streak just grew" moment */
export default function StreakCard({ streak, today, week, celebrate, onKeep, ...rest }) {
  const [cel, setCel] = useState(0), [shown, setShown] = useState(streak), [puff, setPuff] = useState(0);
  const t = useRef([]);
  useEffect(() => { if (!cel) setShown(streak); }, [streak, cel]);
  useEffect(() => {
    if (!celebrate) return;
    t.current.forEach(clearTimeout);
    setCel(celebrate); setShown(Math.max(0, streak - 1));
    t.current = [setTimeout(() => setShown(streak), 420), setTimeout(() => setCel(0), 2600)];
    return () => t.current.forEach(clearTimeout);
  }, [celebrate]);
  const word = today ? 'Done today' : streak ? 'Not done today' : 'Start today';

  return (
    <section className={'sk' + (today ? ' lit' : '') + (cel ? ' celebrate' : '')} aria-label={streak + ' day streak. ' + word} {...rest}>
      <div className="sk-top">
        <div className="sk-info">
          <div className="sk-num"><Odometer value={shown} snap={cel > 0 && shown < streak} /></div>
          <p className="sk-label">day streak</p>
          {today ? <span className="sk-state"><Check size={14} strokeWidth={3} />{word}</span>
            : <button type="button" className="sk-keep" onClick={onKeep} onPointerDown={e => e.stopPropagation()}>{streak ? 'Keep it going' : 'Light it'}</button>}
        </div>
        <button type="button" className="sk-fire" aria-label="Poke the flame" onClick={() => setPuff(p => p + 1)}>
          <span className="sk-halo" />
          <span className={'sk-puff' + (puff ? (puff % 2 ? ' a' : ' b') : '')}><Flame /></span>
          {today && <span className="sk-embers" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>}
          {cel > 0 && <span className="sk-burst" key={cel} aria-hidden="true"><b /><b />{SPARKS.map((s, i) => <i key={i} style={{ '--x': s.x + 'px', '--y': s.y + 'px', width: s.s, height: s.s, animationDelay: s.d + 'ms' }} />)}</span>}
          {cel > 0 && <span className="sk-plus" key={'p' + cel}>+1</span>}
        </button>
      </div>
      <ol className="sk-week">
        {week.map((d, i) => (
          <li key={i} className={(d.on ? 'on' : '') + (d.today ? ' today' : '')} style={{ '--d': i * 55 + 'ms' }} aria-label={DAY[i] + (d.on ? ', done' : '') + (d.today ? ', today' : '')}>
            <span aria-hidden="true">{d.label}</span>
            <b aria-hidden="true">{d.on && <Check size={14} strokeWidth={3.5} />}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}
