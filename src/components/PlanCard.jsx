import { useEffect, useRef, useState } from 'react';
import { Check, ListChecks } from '../icons';

const HOLD = 480;

/* The plan stays tucked away: the card only shows progress. Press and hold to open it.
   Keyboard and screen readers open it with Enter (a click with no pointer). */
export default function PlanCard({ total, doneCount, onOpen }) {
  const [state, setState] = useState('');   // '' | 'holding' | 'hint'
  const timer = useRef(0), hint = useRef(0), start = useRef({ x: 0, y: 0 }), live = useRef(false);
  const stop = () => { clearTimeout(timer.current); live.current = false; };
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(hint.current); }, []);
  const down = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stop(); clearTimeout(hint.current); live.current = true;
    start.current = { x: e.clientX, y: e.clientY }; setState('holding');
    timer.current = setTimeout(() => {
      live.current = false; setState('');
      if (navigator.vibrate) navigator.vibrate(18);
      onOpen();
    }, HOLD);
  };
  const move = e => { if (live.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) { stop(); setState(''); } };
  const cancel = () => { if (live.current) { stop(); setState(''); } };
  const up = () => {
    if (!live.current) return;
    stop(); setState('hint'); hint.current = setTimeout(() => setState(''), 1500);
  };
  const all = total > 0 && doneCount === total, R = 19, C = 2 * Math.PI * R;
  return (
    <button type="button" className={'plan ' + state + (all ? ' all' : '')}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={cancel} onPointerCancel={cancel}
      onContextMenu={e => e.preventDefault()} onClick={e => { if (e.detail === 0) onOpen(); }}
      aria-label={`Today's plan, ${doneCount} of ${total} done. Hold, or press Enter, to view.`} aria-haspopup="dialog">
      <span className="plan-ring" aria-hidden="true">
        <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r={R} /><circle className="on" cx="24" cy="24" r={R} style={{ strokeDasharray: C, strokeDashoffset: C * (1 - (total ? doneCount / total : 0)) }} /></svg>
        <span>{all ? <Check size={20} strokeWidth={3.2} /> : <ListChecks size={19} />}</span>
      </span>
      <span className="plan-text">
        <b>Today's plan</b>
        <small aria-live="polite">{state === 'hint' ? 'Keep holding to open' : all ? 'All done' : `${doneCount} of ${total} done`}</small>
      </span>
      <span className="plan-hold" aria-hidden="true"><i />Hold</span>
    </button>
  );
}
