import { useEffect, useState } from 'react';
import Mascot from './Mascot';

function Odometer({ value }) {
  const digits = String(Math.max(0, Math.round(value || 0))).split('');
  return (
    <span className="od" aria-label={String(value)} role="img">
      {digits.map((d, i) => (
        <span className="od-col" key={digits.length - i} aria-hidden="true">
          <span className="od-strip" style={{ transform: `translateY(${-(+d) * 1}em)` }}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => <i key={n}>{n}</i>)}
          </span>
        </span>
      ))}
    </span>
  );
}

function Flame({ lit }) {
  return (
    <svg className={'flame-svg' + (lit ? ' lit' : '')} viewBox="0 0 64 80" aria-hidden="true">
      <path className="fl-out" d="M32 3c3 14 18 22 18 42 0 15-9 27-18 27S14 60 14 45c0-8 4-13 7-18 1 6 4 9 7 9-2-14 1-24 4-33z" />
      <path className="fl-mid" d="M32 26c2 10 12 16 12 28 0 10-6 17-12 17s-12-7-12-17c0-6 3-9 5-12 1 4 3 6 5 6-1-9 0-15 2-22z" />
      <path className="fl-in" d="M32 46c1 6 7 9 7 16 0 5-3 9-7 9s-7-4-7-9c0-4 2-5 3-8 1 2 2 3 3 3-.5-4-.5-7 1-11z" />
    </svg>
  );
}

const SPARKS = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2, r = 70 + ((i * 37) % 60);
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, d: (i * 29) % 140 };
});

/* celebrate: change this number to replay the "streak just grew" moment */
export default function StreakCard({ streak, today, week, celebrate }) {
  const [cel, setCel] = useState(0);
  useEffect(() => {
    if (!celebrate) return;
    setCel(c => c + 1);
    const t = setTimeout(() => setCel(0), 2600);
    return () => clearTimeout(t);
  }, [celebrate]);

  return (
    <article className={'card tall streak' + (today ? ' lit' : '') + (cel ? ' celebrate' : '')}><Mascot colour="orange" size={50} mood={today ? 'happy' : 'sleepy'} delay={700} className="mascot-peek" />
      <div className="card-head">
        <div>
          <h3>Day<br />Streak</h3>
          <p className="sub">{today ? 'locked in today' : streak ? 'take a test to keep it alive' : 'take a test to start'}</p>
        </div>
        <div className="flame-wrap">
          <Flame lit={today} />
          {today && <span className="embers" aria-hidden="true"><i /><i /><i /><i /><i /></span>}
          {cel > 0 && <span className="shock" key={'s' + cel} aria-hidden="true"><i /><i /></span>}
        </div>
      </div>
      <div>
        <div className="streak-num" aria-label={streak + " day streak"}>{streak}</div>
        <div className="week">
          {week.map((d, i) => (
            <div key={i} className={(d.on ? 'on' : '') + (d.today ? ' today' : '')} style={{ '--d': i * 70 + 'ms' }}><b />{d.label}</div>
          ))}
        </div>
      </div>
      {cel > 0 && (
        <span className="sparks" key={'p' + cel} aria-hidden="true">
          {SPARKS.map((s, i) => <i key={i} style={{ '--x': s.x + 'px', '--y': s.y + 'px', animationDelay: s.d + 'ms' }} />)}
        </span>
      )}
    </article>
  );
}
