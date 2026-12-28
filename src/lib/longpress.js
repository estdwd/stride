import { useRef } from 'react';
/* Long-press: hold 450ms -> haptic + callback. Cancels on move/scroll/release.
   The click that follows a fired long-press is suppressed (capture phase),
   so normal taps are completely unchanged. */
export function useLongPress(onLong, ms = 450) {
  const st = useRef({ t: 0, x: 0, y: 0, fired: 0 });
  const clear = () => { clearTimeout(st.current.t); st.current.t = 0; };
  return {
    onPointerDown: e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation(); clear(); st.current.x = e.clientX; st.current.y = e.clientY;
      st.current.t = setTimeout(() => {
        st.current.fired = Date.now();
        if (navigator.vibrate) navigator.vibrate(18);
        onLong();
      }, ms);
    },
    onPointerMove: e => { if (Math.hypot(e.clientX - st.current.x, e.clientY - st.current.y) > 10) clear(); },
    onPointerUp: clear, onPointerCancel: clear, onPointerLeave: clear,
    onContextMenu: e => e.preventDefault(),
    onClickCapture: e => { if (Date.now() - st.current.fired < 700) { e.preventDefault(); e.stopPropagation(); } }
  };
}
