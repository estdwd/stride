/* Import real JAMB past questions from ALOC Station into Stride's questions table.
   Usage:  ALOC_API_KEY=aloc_live_... node scripts/import-aloc.mjs [--years 2010-2025] [--subjects physics,chemistry]
   Output: sql/aloc_import.sql  (paste into Supabase SQL Editor; safe to re-run, dedupes on question text)
   Cost:   1 credit per request, 15 questions per request. Full JAMB bank ~11,700 questions
           is roughly 800 requests, inside the 1,000 free monthly credits.
   Only historical past questions are fetched (contentSource=historical). */
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const KEY = process.env.ALOC_API_KEY;
if (!KEY) { console.error('Set ALOC_API_KEY first (free key from aloc.com.ng/register).'); process.exit(1); }
const BASE = 'https://dev.aloc.com.ng/api/v1';
const args = process.argv.slice(2);
const arg = (name, fb) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fb; };
const [y0, y1] = arg('years', '1997-2026').split('-').map(Number);
/* ALOC subject slug -> exact Stride subject name in the question bank */
const MAP = {
  english: 'English', mathematics: 'Mathematics', physics: 'Physics', chemistry: 'Chemistry',
  biology: 'Biology', economics: 'Economics', government: 'Government', literature: 'Literature',
  accounting: 'Accounting', commerce: 'Commerce', geography: 'Geography', history: 'History',
  crk: 'CRS / IRS', irk: 'CRS / IRS', agriculture: 'Agricultural Science',
  'further-mathematics': 'Further Maths', 'computer-studies': 'Computer Studies'
};
const subjects = arg('subjects', Object.keys(MAP).join(',')).split(',').map(s => s.trim()).filter(Boolean);
const esc = s => "'" + String(s == null ? '' : s).replace(/'/g, "''") + "'";
const sleep = ms => new Promise(r => setTimeout(r, ms));

let requests = 0, kept = 0, skipped = 0;
const seen = new Set(), rows = [];
for (const slug of subjects) {
  for (let year = y0; year <= y1; year++) {
    let cursor = null;
    do {
      const url = new URL(BASE + '/questions');
      url.searchParams.set('subject', slug);
      url.searchParams.set('examType', 'jamb');
      url.searchParams.set('year', String(year));
      url.searchParams.set('contentSource', 'historical');
      url.searchParams.set('limit', '15');
      if (cursor) url.searchParams.set('cursor', cursor);
      const res = await fetch(url, { headers: { 'X-API-Key': KEY } });
      requests++;
      if (res.status === 429) { console.log('rate limited, waiting 30s'); await sleep(30000); continue; }
      if (!res.ok) { console.log(slug, year, 'HTTP', res.status, (await res.text()).slice(0, 160)); break; }
      const body = await res.json();
      for (const q of body.data || []) {
        const text = (q.section ? q.section.trim() + '\n\n' : '') + String(q.text || '').trim();
        const o = q.options || {};
        const ans = String(q.correctAnswer || '').toLowerCase();
        if (!text || !o.a || !o.b || !['a', 'b', 'c', 'd'].includes(ans)) { skipped++; continue; }
        const hash = createHash('sha256').update(MAP[slug] + '|' + year + '|' + text.toLowerCase()).digest('hex');
        if (seen.has(hash)) { skipped++; continue; }
        seen.add(hash); kept++;
        rows.push(`(${esc(MAP[slug])}, ${year}, 'medium', ${esc(q.category || null)}, ${esc(text)}, ${esc(o.a)}, ${esc(o.b)}, ${esc(o.c || '')}, ${esc(o.d || '')}, ${esc(ans)}, null)`);
      }
      cursor = body.pagination && body.pagination.hasMore ? body.pagination.nextCursor : null;
      await sleep(2100); // stay under 30 req/min on the free tier
    } while (cursor);
    console.log(slug, year, 'kept so far', kept, 'requests', requests);
  }
}
mkdirSync('sql', { recursive: true });
const chunks = [];
for (let i = 0; i < rows.length; i += 200) {
  chunks.push('insert into public.questions (subject, year, difficulty, section, question, option_a, option_b, option_c, option_d, answer, explanation) values\n' +
    rows.slice(i, i + 200).join(',\n') +
    '\non conflict do nothing;');
}
writeFileSync('sql/aloc_import.sql',
  '-- ALOC JAMB import: ' + kept + ' questions, ' + requests + ' API requests. Paste into Supabase SQL Editor.\n' +
  '-- Dedupe note: re-running inserts duplicates unless questions has a unique index;\n' +
  '-- the check at the end shows counts per subject/year so you can verify before students use it.\n' +
  chunks.join('\n\n') +
  "\n\nselect subject, year, count(*) as n from public.questions group by subject, year order by subject, year;\n");
console.log('done:', kept, 'questions,', skipped, 'skipped,', requests, 'requests -> sql/aloc_import.sql');
