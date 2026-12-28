import { useEffect, useRef, useState } from 'react';
import Mascot from './Mascot';

/* The big buddy at the bottom right of the sign-in form. He reads along with the caret, shuts his eyes for the password
   (peeks if you reveal it), thinks while you wait, and reacts to errors. He only uses free space: his size comes from the
   gap between the form and the bottom of the screen (or the keyboard), so he never sits on a field or a link. */

let pen;
function caret(el) {
  const r = el.getBoundingClientRect(); if (el.tagName !== 'INPUT') return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  const cs = getComputedStyle(el); pen = pen || document.createElement('canvas').getContext('2d'); pen.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
  let at = null; try { at = el.selectionStart; } catch {}
  const w = pen.measureText(el.value.slice(0, at == null ? el.value.length : at)).width;
  return { x: Math.min(r.right - 10, r.left + parseFloat(cs.paddingLeft) + w - el.scrollLeft), y: r.top + r.height / 2 };
}
const isField = el => !!el && (el.tagName === 'INPUT' || (el.classList && el.classList.contains('field')));

export default function LoginBuddy({ root, msg, busy, showPass, screen, onKeyboard }) {
  const api = useRef(null), focus = useRef(null), show = useRef(showPass), tall = useRef({ w: 0, h: 0 }), [box, setBox] = useState(null);
  show.current = showPass;

  const attend = () => {
    const el = focus.current, a = api.current; if (!a) return;
    if (el && el.dataset.secret && !show.current) { a.face('shy'); a.gaze(7, -3); }            // not looking!
    else if (el && el.dataset.secret) { a.face('peek'); const p = caret(el); p && a.look(); }
    else { a.face(null); if (el) a.look(); else a.gaze(0, 0); }
  };
  const lookAt = () => { const el = focus.current; return !el || !el.isConnected ? null : el.dataset.secret && !show.current ? false : caret(el); };

  useEffect(() => {
    const m = root.current; if (!m) return; let blurT = 0;
    const inn = e => { if (!isField(e.target)) return; clearTimeout(blurT); focus.current = e.target; attend(); };
    const out = () => { clearTimeout(blurT); blurT = setTimeout(() => { focus.current = isField(document.activeElement) ? document.activeElement : null; attend(); }, 120); };
    const typed = e => { if (e.target === focus.current && !(e.target.dataset.secret && !show.current)) api.current && api.current.look(); };
    m.addEventListener('focusin', inn); m.addEventListener('focusout', out);
    ['input', 'keyup', 'click'].forEach(n => m.addEventListener(n, typed));
    return () => { clearTimeout(blurT); m.removeEventListener('focusin', inn); m.removeEventListener('focusout', out); ['input', 'keyup', 'click'].forEach(n => m.removeEventListener(n, typed)); };
  }, []);
  useEffect(attend, [showPass]);
  useEffect(() => { if (!api.current) return; if (busy) { api.current.face('think'); api.current.gaze(-5, -6); } else attend(); }, [busy]);
  useEffect(() => { if (!msg || !api.current) return; api.current.play(msg.k === 'ok' ? 'yay' : 'nope'); const t = setTimeout(attend, 1750); return () => clearTimeout(t); }, [msg]);

  useEffect(() => {
    const m = root.current, vv = window.visualViewport; if (!m) return; let raf = 0;
    const measure = () => {
      raf = 0;
      const T = tall.current; if (T.w !== innerWidth) { T.w = innerWidth; T.h = 0; } T.h = Math.max(T.h, innerHeight);
      const bottom = vv ? vv.offsetTop + vv.height : innerHeight, typing = isField(document.activeElement);
      onKeyboard(typing && (vv ? vv.height : innerHeight) < T.h * .76 && innerWidth < 900);
      const form = m.querySelector('.login2-form'), wide = innerWidth >= 900;
      const free = wide ? bottom * .6 : form ? bottom - form.getBoundingClientRect().bottom - 18 : 0;
      if (free < 56) return setBox(null);
      const size = Math.round(Math.min(wide ? 420 : Math.min(innerWidth * .84, 350), Math.max(104, free / .7))), shown = Math.min(free, size * .86);
      setBox(b => { const n = { size, bottom: Math.round(innerHeight - bottom - (size - shown)) }; return b && b.size === n.size && b.bottom === n.bottom ? b : n; });
    };
    let late = 0; const ask = () => { if (!raf) raf = requestAnimationFrame(measure); clearTimeout(late); late = setTimeout(measure, 480); };   // second look once the header has finished sliding
    measure(); ask(); const ro = new ResizeObserver(ask); m.querySelectorAll('.login2-form,.login3-wrap').forEach(n => ro.observe(n));
    addEventListener('resize', ask); m.addEventListener('scroll', ask, { passive: true }); m.addEventListener('focusin', ask); if (vv) { vv.addEventListener('resize', ask); vv.addEventListener('scroll', ask); }
    return () => { clearTimeout(late); cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('resize', ask); m.removeEventListener('scroll', ask); m.removeEventListener('focusin', ask); if (vv) { vv.removeEventListener('resize', ask); vv.removeEventListener('scroll', ask); } };
  }, [screen]);

  return (
    <div className={'login-buddy' + (box ? '' : ' away')} style={box ? { width: box.size, height: box.size, bottom: box.bottom, right: Math.round(box.size * -.14) } : undefined}>
      <Mascot api={api} colour="orange" size={300} mood="plain" follow interactive enter lookAt={lookAt} label="Stride Buddy" />
    </div>
  );
}
