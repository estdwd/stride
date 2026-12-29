import renderMathInElement from 'katex/dist/contrib/auto-render.mjs';
const OPT = {
  delimiters: [
    { left: '$$', right: '$$', display: true },
    { left: '\\[', right: '\\]', display: true },
    { left: '\\(', right: '\\)', display: false },
    { left: '$', right: '$', display: false }
  ],
  throwOnError: false,
  ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
};
export const math = el => { try { if (el) renderMathInElement(el, OPT); } catch {} };
/* Wrap bare TeX (no $...$ around it) so explanations like \frac{1}{2} or
   \sqrt{x} render instead of showing raw. Already-delimited maths is left. */
export function wrapBareTex(text) {
  const t = String(text == null ? '' : text);
  if (!t.includes('\\')) return t;
  /* Only wrap commands OUTSIDE existing $...$ / $$...$$ / \(...\) maths —
     wrapping inside would break the delimiters and show raw TeX. */
  return t.split(/(\$\$[\s\S]*?\$\$|\$[^$]*\$|\\\([\s\S]*?\\\))/g).map(part => {
    if (!part || part.startsWith('$') || part.startsWith('\\(')) return part;
    return part
      .replace(/\\frac\{[^{}]*\}\{[^{}]*\}/g, m => '$' + m + '$')
      .replace(/\\sqrt(\[[^\]]*\])?\{[^{}]*\}/g, m => '$' + m + '$')
      .replace(/\\(times|div|pm|mp|leq|geq|neq|approx|infty|cdot|pi|theta|alpha|beta|gamma|lambda|mu|sigma|Delta|degree)\b/g, m => '$' + m + '$');
  }).join('');
}
