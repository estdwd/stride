import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Home, LayoutGrid, BookOpen, Plus, Megaphone, BarChart2, User } from '../icons';

/* Finance-app style dock (reference screenshot), Stride's own icons:
   a solid pill holding every destination, the active one expanding into a white
   lens with its label, and the + action as its own circle beside it.
   No liquid glass / blur here — it lagged on phones. The spring, drag-preview
   and expanding-label animation stay; only the material changed. */
const ITEMS = [
  { id: 'home', Icon: Home, label: 'Home' },
  { id: 'practice', Icon: LayoutGrid, label: 'Practice' },
  { id: 'notes', Icon: BookOpen, label: 'Notes' },
  { id: 'announce', Icon: Megaphone, label: 'News' },
  { id: 'stats', Icon: BarChart2, label: 'Stats' },
  { id: 'profile', Icon: User, label: 'Profile' }
];
const N = ITEMS.length;
export default function Dock({ page, onNav, onAction }) {
  const laneRef = useRef(null), lensRef = useRef(null), btnRefs = useRef([]), icoRefs = useRef([]);
  const S = useRef({ x: 0, w: 96, vx: 0, vw: 0, press: 0, pv: 0, drag: false, raf: 0, last: 0, near: -1, id: null, until: 0, eff: -1 }).current;
  const [preview, setPreview] = useState(-1);              // item under the finger while dragging

  const pageIdx = ITEMS.findIndex(i => i.id === page);
  const effIdx = preview >= 0 ? preview : pageIdx;         // expanded item: finger first, then the page
  S.eff = effIdx;

  const target = () => {
    const b = btnRefs.current[S.eff];
    return b ? { x: b.offsetLeft, w: b.offsetWidth } : null;
  };

  const frame = t => {
    const dt = Math.min(0.032, (t - S.last) / 1000 || 0.016); S.last = t;
    const tg = target();
    // springs: loose while the finger drags (liquid lag), bouncy when it lands.
    // The target itself is still expanding/contracting (flex transition), so the
    // lens chases a moving pill and stretches with it — that is the liquid part.
    const k = S.drag ? 380 : 240, c = S.drag ? 28 : 17;
    if (tg) {
      S.vx += (-k * (S.x - tg.x) - c * S.vx) * dt; S.x += S.vx * dt;
      S.vw += (-k * (S.w - tg.w) - c * S.vw) * dt; S.w += S.vw * dt;
    }
    const pt = S.drag ? 1 : 0;
    S.pv += (-320 * (S.press - pt) - 22 * S.pv) * dt; S.press += S.pv * dt;

    const speed = Math.min(Math.abs(S.vx) / 1300, 1);
    const sx = (1 + 0.05 * S.press) * (1 + 0.1 * speed), sy = (1 + 0.1 * S.press) * (1 - 0.08 * speed);
    const lens = lensRef.current;
    if (lens) {
      lens.style.width = Math.max(40, S.w).toFixed(1) + 'px';
      lens.style.transform = `translate3d(${S.x}px,0,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    }
    for (let i = 0; i < N; i++) {
      const el = icoRefs.current[i];
      if (el) el.style.transform = i === S.eff
        ? `translateY(${(-2 * S.press).toFixed(2)}px) scale(${(1 + 0.14 * Math.max(0, S.press)).toFixed(3)})`
        : '';
    }
    const settled = tg && !S.drag && t > S.until
      && Math.abs(S.x - tg.x) < 0.1 && Math.abs(S.w - tg.w) < 0.1
      && Math.abs(S.vx) < 0.6 && Math.abs(S.vw) < 0.6
      && Math.abs(S.press) < 0.003 && Math.abs(S.pv) < 0.02;
    if (settled) {
      S.x = tg.x; S.w = tg.w; S.press = 0; S.raf = 0;
      if (lens) { lens.style.width = S.w + 'px'; lens.style.transform = `translate3d(${S.x}px,0,0)`; }
      return;
    }
    S.raf = requestAnimationFrame(frame);
  };
  const kick = holdMs => {
    if (holdMs) S.until = Math.max(S.until, performance.now() + holdMs);
    if (!S.raf) { S.last = performance.now(); S.raf = requestAnimationFrame(frame); }
  };

  // first paint: lens starts exactly on the active pill, no slide-in from the edge
  useLayoutEffect(() => {
    const tg = target();
    if (tg) { S.x = tg.x; S.w = tg.w; }
    kick(60);
    const lane = laneRef.current;
    if (!lane) return;
    const ro = new ResizeObserver(() => kick(120));
    ro.observe(lane);
    return () => { ro.disconnect(); cancelAnimationFrame(S.raf); S.raf = 0; };
  }, []);

  // follow the expanded item (page change or drag preview)
  useEffect(() => { kick(560); }, [effIdx]);

  const idxAt = clientX => {
    let best = 0, bd = 1e9;
    btnRefs.current.forEach((b, i) => {
      if (!b) return;
      const r = b.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - clientX);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  const showPreview = i => {
    if (i !== S.near) { S.near = i; if (S.drag && navigator.vibrate) navigator.vibrate(7); }
    setPreview(i);
  };
  const down = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    S.drag = true; S.id = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    lensRef.current && lensRef.current.classList.add('pressed');
    showPreview(idxAt(e.clientX));
    kick(200);
  };
  const move = e => { if (S.drag) { showPreview(idxAt(e.clientX)); kick(120); } };
  const release = (e, cancel) => {
    if (!S.drag) return;
    S.drag = false; S.near = -1;
    lensRef.current && lensRef.current.classList.remove('pressed');
    try { e.currentTarget.releasePointerCapture(S.id); } catch {}
    const idx = idxAt(e.clientX);
    setPreview(-1);
    if (!cancel) onNav(ITEMS[idx].id);
    kick(560);
  };

  return (
    <nav className="dock" aria-label="Main">
      <div className="dock-pill">
        <div className="dock-track" />
        <div className="dock-lane" ref={laneRef}>
          <div ref={lensRef} className={'lens' + (effIdx < 0 ? ' away' : '')} />
        </div>
        <div className="dock-items" onPointerDown={down} onPointerMove={move} onPointerUp={e => release(e, false)} onPointerCancel={e => release(e, true)}>
          {ITEMS.map((it, i) => (
            <button key={it.id} ref={el => (btnRefs.current[i] = el)} type="button" aria-label={it.label}
              aria-current={it.id === page ? 'page' : undefined}
              className={'nav-item' + (i === effIdx ? ' active' : '')}
              onClick={e => { if (e.detail === 0) onNav(it.id); }}>
              <span ref={el => (icoRefs.current[i] = el)} className="ico"><it.Icon size={22} strokeWidth={i === effIdx ? 2.2 : 1.9} /></span>
              <span className="nav-label" aria-hidden="true">{it.label}</span>
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="dock-plus" aria-label="Start practice" onClick={onAction}>
        <Plus size={27} strokeWidth={2.4} />
      </button>
    </nav>
  );
}
 !== 0) return;
    S.drag = true; S.id = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    lensRef.current && lensRef.current.classList.add('pressed');
    showPreview(idxAt(e.clientX));
    kick(200);
  };
  const move = e => { if (S.drag) { showPreview(idxAt(e.clientX)); kick(120); } };
  const release = (e, cancel) => {
    if (!S.drag) return;
    S.drag = false; S.near = -1;
    lensRef.current && lensRef.current.classList.remove('pressed');
    try { e.currentTarget.releasePointerCapture(S.id); } catch {}
    const idx = idxAt(e.clientX);
    setPreview(-1);
    if (!cancel) onNav(ITEMS[idx].id);
    kick(560);
  };

  return (
    <nav className="dock" aria-label="Main">
      <div className="dock-pill">
        {REFRACTS && map && (
          <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
            <filter id="stride-lens" x="0" y="0" width={dim.w} height={dim.h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
              <feImage href={map} x="0" y="0" width={dim.w} height={dim.h} preserveAspectRatio="none" result="m" />
              <feDisplacementMap ref={dispRef} in="SourceGraphic" in2="m" scale="34" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </svg>
        )}
        <div className="dock-track" />
        <div className="dock-lane" ref={laneRef}>
          <div ref={lensRef} className={'lens' + (effIdx < 0 ? ' away' : '') + (REFRACTS ? ' refract' : '')} style={{ width: dim.w }} />
        </div>
        <div className="dock-items" onPointerDown={down} onPointerMove={move} onPointerUp={e => release(e, false)} onPointerCancel={e => release(e, true)}>
          {ITEMS.map((it, i) => (
            <button key={it.id} ref={el => (btnRefs.current[i] = el)} type="button" aria-label={it.label}
              aria-current={it.id === page ? 'page' : undefined}
              className={'nav-item' + (i === effIdx ? ' active' : '')}
              onClick={e => { if (e.detail === 0) onNav(it.id); }}>
              <span ref={el => (icoRefs.current[i] = el)} className="ico"><it.Icon size={22} strokeWidth={i === effIdx ? 2.2 : 1.9} /></span>
              <span className="nav-label" aria-hidden="true">{it.label}</span>
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="dock-plus" aria-label="Start practice" onClick={onAction}>
        <Plus size={27} strokeWidth={2.4} />
      </button>
    </nav>
  );
}
