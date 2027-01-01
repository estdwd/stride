import { supabase } from './supabase';
import { extraQuestions } from './extraQuestions';
const merged=rows=>[...rows,...extraQuestions()];

/* Question bank cache: the full 8,800-question bank downloads ONCE into
   IndexedDB, then Practice, Simulator, explanations and Admin all read
   locally. The database is only re-asked for a cheap count check at most
   once a week (and only re-downloads if the count changed). */
const DB = 'stride-qbank', STORE = 'bank', KEY = 'all', META = 'meta';
const BANK_VERSION = 2; // v17.35 questions v2: force one re-download (count stays 8,800)
let MEM = null, loading = null, BY_SUBJECT = null, BY_ID = null;
function index(rows){ MEM=rows; BY_SUBJECT=new Map(); BY_ID=new Map(); for(const q of rows){ BY_ID.set(String(q.id),q); const a=BY_SUBJECT.get(q.subject); if(a)a.push(q); else BY_SUBJECT.set(q.subject,[q]); } return MEM; }

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function get(k) {
  try {
    const db = await idb();
    return await new Promise((res, rej) => {
      const q = db.transaction(STORE).objectStore(STORE).get(k);
      q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error);
    });
  } catch { return null; }
}
async function put(k, v) {
  try {
    const db = await idb();
    await new Promise((res, rej) => {
      const q = db.transaction(STORE, 'readwrite').objectStore(STORE).put(v, k);
      q.onsuccess = res; q.onerror = () => rej(q.error);
    });
  } catch {}
}

async function download() {
  let rows = [], from = 0;
  for (;;) {
    const { data, error } = await supabase.from('questions').select('*').order('id').range(from, from + 999);
    if (error) throw error;
    rows = rows.concat(data || []);
    if (!data || data.length < 1000) break;
    from += 1000;
  }
  await put(KEY, rows);
  await put(META, { count: rows.length, checked: Date.now(), version: BANK_VERSION });
  try{ navigator.storage && navigator.storage.persist && navigator.storage.persist(); }catch{}
  return index(merged(rows));
}

export async function bank(force = false) {
  if (!force && MEM) return MEM;
  if (loading) return loading;
  loading = (async () => {
    if (!force) {
      const cached = await get(KEY);
      if (cached && cached.length) {
        index(merged(cached));
        // once-a-week cheap count check in the background; re-download only if changed
        const meta = await get(META);
        if (!meta || meta.version !== BANK_VERSION) return download();
        if (Date.now() - meta.checked > 7 * 86400000) {
          supabase.from('questions').select('id', { count: 'exact', head: true }).then(async ({ count, error }) => {
            if (error || count == null) return;
            if (count !== cached.length) download().catch(() => {});
            else put(META, { count, checked: Date.now(), version: BANK_VERSION });
          }, () => {});
        }
        return MEM;
      }
    }
    return download();
  })();
  try { return await loading; } finally { loading = null; }
}

const shuffle = a => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[x[i], x[j]] = [x[j], x[i]]; } return x; };

/* Local pick_questions replacement: no DB call once the bank is cached.
   Answers are stripped so test screens never hold them. */
export async function pickLocal(subjects, year, count, difficulty) {
  await bank();
  let pool = subjects.flatMap(s => BY_SUBJECT.get(s) || []).filter(q => !year || year === 'all' || String(q.year) === String(year));
  if (difficulty && difficulty !== 'all') {
    const d = pool.filter(q => q.difficulty === difficulty);
    if (d.length >= count) pool = d;
  }
  // spread evenly across the requested subjects
  const per = Math.max(1, Math.ceil(count / Math.max(1, subjects.length)));
  let out = [];
  subjects.forEach(s => { out = out.concat(shuffle(pool.filter(q => q.subject === s)).slice(0, per)); });
  if (out.length < count) {
    const have = new Set(out.map(q => q.id));
    out = out.concat(shuffle(pool.filter(q => !have.has(q.id))).slice(0, count - out.length));
  }
  return shuffle(out).slice(0, count).map(({ answer, ...q }) => q);
}

export async function explanationsLocal(ids) {
  await bank(); const out = {};
  ids.forEach(id => { const q = BY_ID.get(String(id)); if (q && q.explanation) out[String(id)] = q.explanation; });
  return out;
}

export async function helpLocal(id) {
  await bank(); const q = BY_ID.get(String(id));
  return q ? { answer: q.answer || q.correct || null, explanation: q.explanation || '' } : null;
}
