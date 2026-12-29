import { Fragment, useEffect, useRef } from 'react';
import { math, wrapBareTex } from '../lib/math';

/* Small, safe Markdown renderer for tutor replies. It builds React elements only (never raw HTML),
   so a reply can never inject markup or script. Links are limited to http(s). */
const INLINE = /(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\*[^*\s][^*\n]*\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;

function inline(text, key) {
  return String(text).split(INLINE).map((p, i) => {
    if (!p) return null;
    const k = key + '-' + i;
    if (/^\*\*[^*]+\*\*$/.test(p) || /^__[^_]+__$/.test(p)) return <strong key={k}>{p.slice(2, -2)}</strong>;
    if (/^`[^`]+`$/.test(p)) return <code key={k}>{p.slice(1, -1)}</code>;
    if (/^\*[^*]+\*$/.test(p)) return <em key={k}>{p.slice(1, -1)}</em>;
    const m = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(p);
    if (m) return <a key={k} href={m[2]} target="_blank" rel="noopener noreferrer nofollow">{m[1]}</a>;
    return <Fragment key={k}>{p}</Fragment>;
  });
}

export default function Md({ text, inline: inlineOnly = false }) {
  const ref = useRef(null);
  const clean = wrapBareTex(String(text == null ? '' : text));
  useEffect(() => {
    const el = ref.current;
    if (el && el.dataset.mdText !== clean) { el.dataset.mdText = clean; math(el); }
  });
  if (inlineOnly) return <span ref={ref} className="md-inline">{inline(clean, 'i')}</span>;
  const lines = clean.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0, n = 0;
  const key = () => 'b' + n++;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const fence = /^\s*```(\w*)/.exec(line);
    if (fence) {                                           // code block (an unfinished one is fine while streaming)
      const body = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++]);
      i++;
      out.push(<pre key={key()}><code>{body.join('\n')}</code></pre>);
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) { out.push(<p key={key()} className="md-h">{inline(h[2], 'h' + n)}</p>); i++; continue; }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) { out.push(<hr key={key()} />); i++; continue; }

    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])) {
      const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const head = cells(line); i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push(
        <div className="md-table" key={key()}><table>
          <thead><tr>{head.map((c, j) => <th key={j}>{inline(c, 'th' + j)}</th>)}</tr></thead>
          <tbody>{rows.map((r, a) => <tr key={a}>{r.map((c, j) => <td key={j}>{inline(c, 'td' + a + j)}</td>)}</tr>)}</tbody>
        </table></div>
      );
      continue;
    }
    const li = /^\s*([-*•]|\d+[.)])\s+/;
    if (li.test(line)) {
      const ordered = /^\s*\d/.test(line), items = [];
      while (i < lines.length && li.test(lines[i])) items.push(lines[i++].replace(li, ''));
      const L = ordered ? 'ol' : 'ul';
      out.push(<L key={key()}>{items.map((t, j) => <li key={j}>{inline(t, 'li' + j)}</li>)}</L>);
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      const q = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(<blockquote key={key()}>{inline(q.join(' '), 'q' + n)}</blockquote>);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^\s*(```|#{1,4}\s|>|[-*•]\s|\d+[.)]\s)/.test(lines[i])) para.push(lines[i++]);
    if (!para.length) { para.push(lines[i++]); }
    out.push(<p key={key()}>{para.map((t, j) => <Fragment key={j}>{j > 0 && <br />}{inline(t, 'p' + n + j)}</Fragment>)}</p>);
  }
  return <div ref={ref} className="md">{out}</div>;
}
