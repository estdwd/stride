/* Slow, moving flat colour shapes behind the whole app. Pure transforms on solid circles (no blur filter),
   so it stays smooth on phones. Colours come from the theme tokens in styles.css (dark and light differ). */
export default function GlowBg({ pageIndex = 0 }) {
  return (
    <div className="glow-bg" aria-hidden="true" style={{ '--k': pageIndex }}>
      <i className="gb gb1" /><i className="gb gb2" /><i className="gb gb3" /><i className="gb gb4" />
    </div>
  );
}
