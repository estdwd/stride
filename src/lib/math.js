import renderMathInElement from 'katex/dist/contrib/auto-render.mjs';
const OPT = { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false };
export const math = el => { try { if (el) renderMathInElement(el, OPT); } catch {} };
