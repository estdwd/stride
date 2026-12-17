/* Question text parser (ported from the classic admin). Accepts a header line per subject/year block
   followed by one question per line, or a JSON array. */
import { SUBJECTS } from './common';

const SUBJ_ALIAS = (() => {
  const m = {};
  SUBJECTS.forEach(x => { m[x.toLowerCase()] = x; });
  Object.entries({
    'maths': 'Mathematics', 'math': 'Mathematics', 'eng': 'English', 'use of english': 'English', 'english language': 'English',
    'phy': 'Physics', 'chem': 'Chemistry', 'bio': 'Biology', 'econs': 'Economics', 'econ': 'Economics',
    'govt': 'Government', 'gov': 'Government', 'lit': 'Literature', 'literature in english': 'Literature',
    'crs': 'CRS / IRS', 'irs': 'CRS / IRS', 'crk': 'CRS / IRS', 'crs/irs': 'CRS / IRS',
    'christian religious studies': 'CRS / IRS', 'islamic religious studies': 'CRS / IRS',
    'acct': 'Accounting', 'principles of accounts': 'Accounting', 'further math': 'Further Maths',
    'further mathematics': 'Further Maths', 'computer': 'Computer Studies', 'agric': 'Agricultural Science',
    'agriculture': 'Agricultural Science', 'art': 'Fine Arts', 'geo': 'Geography'
  }).forEach(([k, v]) => { m[k] = v; });
  return m;
})();
export const normSubject = x => SUBJ_ALIAS[String(x || '').trim().toLowerCase().replace(/\s+/g, ' ')] || null;
const Q_HEAD = /^(sub|subject|year|yr|diff|difficulty|sec|section|topic)\s*[:=]/i;
const Q_ANS = /(?:^|[\s,;])ans(?:wer)?\s*[:=]\s*\(?([A-Da-d])\b/i;

function parseQLine(line) {
  const marks = [];
  const re = /(?:^|[\s,;(])([A-D])(?:\.\s+|\)\s*)/g;
  let m;
  while ((m = re.exec(line))) marks.push({ l: m[1], start: m.index + m[0].indexOf(m[1]), end: m.index + m[0].length });
  let pick = null;
  for (let i = marks.length - 1; i >= 0 && !pick; i--) {
    if (marks[i].l !== 'A') continue;
    const b = marks.findIndex((x, k) => k > i && x.l === 'B');
    const c = b < 0 ? -1 : marks.findIndex((x, k) => k > b && x.l === 'C');
    const d = c < 0 ? -1 : marks.findIndex((x, k) => k > c && x.l === 'D');
    if (d > 0) pick = [marks[i], marks[b], marks[c], marks[d]];
  }
  if (!pick) return { err: 'could not find options A. B. C. D.' };
  const rest = line.slice(pick[3].end);
  const am = Q_ANS.exec(rest);
  if (!am) return { err: 'missing "ans: A" (or B, C, D) after option D' };
  const clean = t => t.replace(/[\s,;]+$/, '').trim();
  const q = line.slice(0, pick[0].start).replace(/[\s,;(]+$/, '').trim();
  const o = [
    clean(line.slice(pick[0].end, pick[1].start)), clean(line.slice(pick[1].end, pick[2].start)),
    clean(line.slice(pick[2].end, pick[3].start)), clean(rest.slice(0, am.index))
  ];
  let why = rest.slice(am.index + am[0].length).replace(/^[\s,;.)]+/, '');
  const wm = /^(?:why|exp(?:l(?:anation)?)?)\s*[:=]\s*/i.exec(why);
  if (wm) why = why.slice(wm[0].length);
  if (q.length < 3) return { err: 'question text is empty' };
  const miss = o.findIndex(x => !x);
  if (miss >= 0) return { err: 'option ' + 'ABCD'[miss] + ' is empty' };
  return { q, a: o[0], b: o[1], c: o[2], d: o[3], ans: am[1].toLowerCase(), why: why.trim() };
}

function parseQText(txt, o) {
  const qs = [], errs = [];
  const cur = { subject: null, year: null, difficulty: 'medium', section: null };
  let n = 0;
  String(txt || '').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    if (Q_HEAD.test(line) && !/(?:^|[\s,;])ans(?:wer)?\s*[:=]/i.test(line)) {
      const re = /(sub|subject|year|yr|diff|difficulty|sec|section|topic)\s*[:=]\s*([^,;]*)/gi;
      let m;
      if (/(?:^|[\s,;])(?:sub|subject)\s*[:=]/i.test(line)) { cur.year = null; cur.difficulty = 'medium'; cur.section = null; }
      while ((m = re.exec(line))) {
        const k = m[1].toLowerCase(), v = m[2].trim();
        if (k === 'sub' || k === 'subject') {
          const sj = normSubject(v);
          if (!sj && !o.loose) errs.push({ n: n + 1, line: i + 1, msg: 'unknown subject "' + v + '". Use a name from the list' });
          cur.subject = sj || (o.loose ? null : '__bad');
        } else if (k === 'year' || k === 'yr') {
          if (/^(none|-|n\/a|null|)$/i.test(v)) cur.year = null;
          else if (/^\d{4}$/.test(v)) cur.year = parseInt(v, 10);
          else errs.push({ n: n + 1, line: i + 1, msg: 'bad year "' + v + '"' });
        } else if (k === 'diff' || k === 'difficulty') {
          const d = v.toLowerCase()[0];
          cur.difficulty = d === 'e' ? 'easy' : d === 'h' ? 'hard' : d === 'm' ? 'medium' : cur.difficulty;
        } else cur.section = v || null;
      }
      return;
    }
    n++;
    const r = parseQLine(line);
    if (r.err) { errs.push({ n, line: i + 1, msg: r.err }); return; }
    if (!o.loose && !cur.subject) { errs.push({ n, line: i + 1, msg: 'no subject yet. Add a header line first, like  sub: Physics, year: 2019' }); return; }
    if (cur.subject === '__bad') return;
    qs.push({ subject: cur.subject, difficulty: cur.difficulty, year: cur.year, section: cur.section, question: r.q, option_a: r.a, option_b: r.b, option_c: r.c, option_d: r.d, answer: r.ans, explanation: r.why || null });
  });
  return { qs, errs };
}

function parseQJson(txt, o) {
  let a;
  try { a = JSON.parse(txt); } catch { return { qs: [], errs: [{ n: 1, line: 1, msg: 'invalid JSON' }] }; }
  if (!Array.isArray(a)) a = [a];
  const qs = [], errs = [];
  a.forEach((x, i) => {
    const ans = String((x && x.answer) || '').toLowerCase();
    if (!x || !x.question || !x.option_a || !x.option_b || !['a', 'b', 'c', 'd'].includes(ans)) { errs.push({ n: i + 1, line: i + 1, msg: 'needs question, option_a, option_b, answer (a-d)' }); return; }
    const sj = normSubject(x.subject) || (x.subject ? String(x.subject).trim() : null);
    if (!o.loose && !sj) { errs.push({ n: i + 1, line: i + 1, msg: 'missing subject' }); return; }
    qs.push(Object.assign({}, x, { subject: sj, answer: ans }));
  });
  return { qs, errs };
}

export function parseQInput(txt, o = {}) {
  const t = String(txt || '').trim();
  if (!t) return { qs: [], errs: [] };
  return (t[0] === '[' || t[0] === '{') ? parseQJson(t, o) : parseQText(t, o);
}

/* Short form used by notes: up to 10 questions, lenient about subject. */
export function parseNoteQs(txt) {
  const t = (txt || '').trim(); if (!t) return null;
  const { qs, errs } = parseQInput(t, { loose: true });
  if (errs.length) throw new Error('Question ' + errs[0].n + ': ' + errs[0].msg);
  if (!qs.length) throw new Error('No questions found');
  if (qs.length > 10) throw new Error('Max 10 questions');
  return qs.map(q => ({ question: q.question, option_a: q.option_a, option_b: q.option_b, option_c: q.option_c, option_d: q.option_d, answer: q.answer, explanation: q.explanation || '' }));
}

export const AI_PROMPT = `You are a JAMB UTME question setter. Write multiple-choice questions in the exact style of real JAMB past questions (Nigeria, current syllabus).

OUTPUT FORMAT (follow it exactly and output nothing else):

1) Start with ONE header line:
sub: <Subject>, year: <YYYY>
- Subject must be exactly one of: ${SUBJECTS.join(', ')}
- If the questions are not from a specific past paper, write: year: none
- Optional extras on the same line: diff: easy|medium|hard and sec: <topic>
  Example: sub: Physics, year: 2019, diff: medium, sec: Mechanics
- Add a new header line whenever the subject, year, difficulty or topic changes. It applies to every question below it.

2) Then write ONE question per line, in this shape:
<question> A. <option> B. <option> C. <option> D. <option>, ans: <A, B, C or D>, why: <short reason>

STRICT RULES
- Every question sits on ONE line. Never break a question across lines.
- No numbering, bullets, bold, markdown, code blocks, tables, or any text before or after the questions.
- Exactly four options A to D and exactly one correct answer. Wrong options must be believable JAMB-style distractors.
- Never write "A." "B." "C." "D." or the words "ans:" or "why:" inside a question or inside an option.
- Maths and science: write formulas in LaTeX between single dollar signs, e.g. $x^2 + 5x + 6 = 0$. For money write N500, not a dollar sign.
- Keep "why" to one short, correct sentence (under 25 words).
- Check every answer twice before writing it.

MY REQUEST:
<write what you want here, for example: 20 Chemistry questions on acids, bases and salts>`;
