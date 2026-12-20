import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Home, LayoutGrid, BookOpen, Plus, Megaphone, BarChart2, User } from '../icons';

const ITEMS = [
  { id: 'home', Icon: Home, label: 'Home' },
  { id: 'practice', Icon: LayoutGrid, label: 'Practice' },
  { id: 'notes', Icon: BookOpen, label: 'Notes' },
  { id: 'fab', Icon: Plus, label: 'Start practice', action: true },
  { id: 'announce', Icon: Megaphone, label: 'News' },
  { id: 'stats', Icon: BarChart2, label: 'Stats' },
  { id: 'profile', Icon: User, label: 'Profile' }
];
const N = ITEMS.length;
const REFRACTS = typeof navigator !== 'undefined' && /Chrome\//.test(navigator.userAgent) && !/Android|Mobile/.test(navigator.userAgent);   // backdrop-filter: url() works on desktop Chromium only

/* Displacement map for the lens. Red/green channels encode how far each pixel of what is behind the glass is
   pulled; it is strongest on the curved rim and fades to nothing in the flat middle, like a thick glass pill. */
function buildMap(w, h) {
  const sc = 2, W = Math.round(w * sc), H = Math.round(h * sc);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  const r = H / 2, bez = Math.min(r * 0.95, 20 * sc);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = Math.min(Math.max(x, r), W - r), dx = x - cx, dy = y - r;
    const dist = Math.hypot(dx, dy), depth = r - dist;
    let ox = 0, oy = 0;
    if (depth >= 0 && depth < bez) {
      const t = 1 - depth / bez, mag = Math.pow(t, 2.1), L = dist || 1;
      ox = -(dx / L) * mag; oy = -(dy / L) * mag;          // sample from just inside the rim: edges look magnified
    }
    const i = (y * W + x) * 4;
    d[i] = 128 + ox * 127; d[i + 1] = 128 + oy * 127; d[i + 2] = 128; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

export default function Dock({ page, onNav, onAction }) {
  const laneRef = useRef(null), lensRef = useRef(null), dispRef = useRef(null), btnRefs = useRef([]), icoRefs = useRef([]);
  const S = useRef({ x: 0, vx: 0, tx: 0, press: 0, pv: 0, drag: false, raf: 0, last: 0, iw: 48, lw: 54, near: -1, moved: false, id: null, active: -1 }).current;
  const [map, setMap] = useState(null);
  const [dim, setDim] = useState({ w: 54, h: 50 });

  const activeIdx = ITEMS.findIndex(i => i.id === page);
  const leftFor = i => (i + 0.5) * S.iw - S.lw / 2;
  const idxAt = px => Math.max(0, Math.min(N - 1, Math.floor(px / S.iw)));

  const frame = t => {
    const dt = Math.min(0.032, (t - S.last) / 1000 || 0.016); S.last = t;
    // springs: a loose one while the finger drags (liquid lag), a bouncy one when it lands
    const k = S.drag ? 380 : 240, c = S.drag ? 28 : 17;
    S.vx += (-k * (S.x - S.tx) - c * S.vx) * dt; S.x += S.vx * dt;
    const pt = S.drag ? 1 : 0;
    S.pv += (-320 * (S.press - pt) - 22 * S.pv) * dt; S.press += S.pv * dt;

    const speed = Math.min(Math.abs(S.vx) / 1300, 1);
    const sx = (1 + 0.2 * S.press) * (1 + 0.26 * speed), sy = (1 + 0.14 * S.press) * (1 - 0.14 * speed);
    const lens = lensRef.current;
    if (lens) lens.style.transform = `translate3d(${S.x}px,0,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    if (dispRef.current) dispRef.current.setAttribute('scale', (34 + 40 * Math.max(0, S.press)).toFixed(1));

    const mid = S.x + S.lw / 2;
    let near = 0, best = 1e9;
    for (let i = 0; i < N; i++) {
      const dd = Math.abs((i + 0.5) * S.iw - mid), infl = Math.max(0, 1 - dd / (S.iw * 1.15));
      if (dd < best) { best = dd; near = i; }
      const el = icoRefs.current[i];
      if (el) el.style.transform = `translateY(${(-5 * infl * S.press).toFixed(2)}px) scale(${(1 + 0.34 * infl * (0.3 + 0.7 * Math.max(0, S.press))).toFixed(3)})`;
    }
    if (near !== S.near) {
      S.near = near;
      btnRefs.current.forEach((b, i) => b && b.classList.toggle('near', i === near));
      if (S.drag && navigator.vibrate) navigator.vibrate(7);
    }
    const settled = !S.drag && Math.abs(S.x - S.tx) < 0.05 && Math.abs(S.vx) < 0.4 && Math.abs(S.press) < 0.003 && Math.abs(S.pv) < 0.02;
    if (settled) { S.x = S.tx; S.press = 0; S.raf = 0; if (lens) lens.style.transform = `translate3d(${S.x}px,0,0)`; return; }
    S.raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!S.raf) { S.last = performance.now(); S.raf = requestAnimationFrame(frame); } };

  // measure, size the lens, rebuild the refraction map when the size changes
  useLayoutEffect(() => {
    const lane = laneRef.current; if (!lane) return;
    S.active = activeIdx;
    const measure = () => {
      const w = lane.clientWidth, h = lane.clientHeight;
      S.iw = w / N; S.lw = Math.round(S.iw + 6);
      const lh = Math.round(h - 12);
      setDim(p => (p.w === S.lw && p.h === lh) ? p : { w: S.lw, h: lh });
      S.tx = S.active >= 0 ? leftFor(S.active) : leftFor(0);
      if (!S.drag) { S.x = S.tx; kick(); }
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(lane);
    return () => { ro.disconnect(); cancelAnimationFrame(S.raf); S.raf = 0; };
  }, []);
  useEffect(() => { if (REFRACTS) setMap(buildMap(dim.w, dim.h)); }, [dim.w, dim.h]);

  // follow the active page
  useEffect(() => {
    S.active = activeIdx;
    if (!S.drag) { S.tx = leftFor(activeIdx >= 0 ? activeIdx : 0); kick(); }
  }, [activeIdx]);

  const release = (e, cancel) => {
    if (!S.drag) return;
    S.drag = false; lensRef.current && lensRef.current.classList.remove('pressed');
    try { e.currentTarget.releasePointerCapture(S.id); } catch {}
    const rect = laneRef.current.getBoundingClientRect();
    const idx = idxAt(e.clientX - rect.left);
    if (!cancel) {
      const it = ITEMS[idx];
      if (it.action) { S.tx = leftFor(S.active >= 0 ? S.active : 0); onAction && onAction(); }
      else { S.active = idx; S.tx = leftFor(idx); onNav(it.id); }
    } else S.tx = leftFor(S.active >= 0 ? S.active : 0);
    kick();
  };
  const down = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const rect = laneRef.current.getBoundingClientRect();
    S.drag = true; S.moved = false; S.id = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    lensRef.current && lensRef.current.classList.add('pressed');
    S.tx = Math.max(-4, Math.min(rect.width - S.lw + 4, e.clientX - rect.left - S.lw / 2));
    kick();
  };
  const move = e => {
    if (!S.drag) return;
    const rect = laneRef.current.getBoundingClientRect();
    S.tx = Math.max(-4, Math.min(rect.width - S.lw + 4, e.clientX - rect.left - S.lw / 2));
    kick();
  };

  return (
    <nav className="dock" aria-label="Main">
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
        <div ref={lensRef} className={'lens' + (activeIdx < 0 ? ' away' : '') + (REFRACTS ? ' refract' : '')} style={{ width: dim.w, height: dim.h }} />
      </div>
      <div className="dock-items" onPointerDown={down} onPointerMove={move} onPointerUp={e => release(e, false)} onPointerCancel={e => release(e, true)}>
        {ITEMS.map((it, i) => (
          <button key={it.id} ref={el => (btnRefs.current[i] = el)} type="button" aria-label={it.label}
            aria-current={it.id === page ? 'page' : undefined}
            className={'nav-item' + (it.action ? ' fab' : '') + (it.id === page ? ' active' : '')}
            onClick={e => { if (e.detail === 0) (it.action ? onAction() : onNav(it.id)); }}>
            <span ref={el => (icoRefs.current[i] = el)} className="ico"><it.Icon size={it.action ? 20 : 22} strokeWidth={it.action ? 2.4 : 1.9} /></span>
          </button>
        ))}
      </div>
    </nav>
  );
}
