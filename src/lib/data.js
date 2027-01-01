import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { swr, lsGet, lsSet, once } from './swr';
import { courseKey } from './subjects';

const SAVED = Infinity;

/* Saved copy first (instant, works offline), then refreshed in the background when connected. */
export function useAppData(user) {
  const uid = user.id;
  const [profile, setProfile] = useState(() => swr.get(uid, 'profile', SAVED) ||
    { id: uid, name: (user.email || 'student').split('@')[0], course: (user.user_metadata && user.user_metadata.course) || 'Sciences', subjects: user.user_metadata && user.user_metadata.subjects, role: user.user_metadata && user.user_metadata.role, is_super: user.user_metadata && user.user_metadata.is_super, is_admin: user.user_metadata && user.user_metadata.is_admin });
  const [tests, setTests] = useState(() => swr.get(uid, 'tests', SAVED) || []);
  const [access, setAccess] = useState(() => swr.get(uid, 'access', SAVED) || { has_access: true });
  const [dyn, setDyn] = useState(() => swr.get(uid, 'dyn', SAVED) || { notes: [], planItems: [], challenges: [], announcements: [] });
  const [meta, setMeta] = useState(() => swr.get(uid, 'meta', SAVED) || []);
  const [avail, setAvail] = useState(() => swr.get(uid, 'avail', SAVED) || null);
  const [cfg, setCfg] = useState(() => swr.get(uid, 'cfg', SAVED) || {});
  const [synced, setSynced] = useState(false);
  const busy = useRef(false), again = useRef(false), last = useRef(0), prof = useRef(profile);
  prof.current = profile;

  const patchProfile = useCallback(p => setProfile(old => { const n = { ...old, ...p }; swr.set(uid, 'profile', n); return n; }), [uid]);
  /* my_access says who has access; pricing() says what it costs right now. Admin edits show up here without a redeploy.
     Pricing is cached for 5 minutes (the upgrade screen asks for a fresh copy), so this stays one cheap call. */
  const reloadAccess = useCallback(fresh => once('access:' + uid + (fresh ? ':f' : ''), async () => {
    try {
      if (!fresh && swr.age(uid, 'access') < 300000) return swr.get(uid, 'access', Infinity);
      const needPrice = fresh || !swr.get(uid, 'pricing', 300000);
      const [r, pr] = await Promise.all([supabase.rpc('my_access'), needPrice ? supabase.rpc('pricing') : null]);
      if (pr && !pr.error && pr.data && typeof pr.data === 'object') swr.set(uid, 'pricing', pr.data);
      const price = swr.get(uid, 'pricing', Infinity) || {};
      if (!r.error && r.data) {
        const live = {}; ['price', 'premium_days', 'trial_days', 'bank_name', 'account_number', 'account_name'].forEach(k => { if (price[k] != null && price[k] !== '') live[k] = k === 'premium_days' && (price[k] === 'lifetime' || +price[k] > 3650) ? 'lifetime' : (k === 'price' || k.endsWith('_days') ? +price[k] : String(price[k]).replace(/^"|"$/g, '')); });
        const a = { ...r.data, ...live }; setAccess(a); swr.set(uid, 'access', a); return a;
      }
    } catch {}
    return null;
  }), [uid]);

  const refresh = useCallback(async force => {
    if (!navigator.onLine) return;
    if (busy.current) { if (force) again.current = true; return; }   // a forced refresh (e.g. right after a test) runs as soon as the current one ends
    if (!force && Date.now() - last.current < 120000) return;
    busy.current = true; last.current = Date.now();
    try {
      const dirty = lsGet('stride_tests_dirty');
      const jobs = [
        (swr.age(uid, 'profile') < 300000 && prof.current && (prof.current.role != null || prof.current.is_super != null || prof.current.is_admin != null)) ? null : supabase.from('profiles').select('*').eq('id', uid).single().then(r => { if (r.data) { setProfile(r.data); swr.set(uid, 'profile', r.data); } }),
        reloadAccess(),
        (!dirty && swr.get(uid, 'tests', 600000)) ? null : supabase.from('tests').select('*').eq('user_id', uid).order('date', { ascending: false })
          .then(r => { if (r.data) { setTests(r.data); swr.set(uid, 'tests', r.data); try { localStorage.removeItem('stride_tests_dirty'); } catch {} } }),
        swr.get(uid, 'meta', 7 * 864e5) /* question meta: weekly at most, bank itself is IndexedDB-cached */ ? null : supabase.rpc('question_meta').then(async r => { if (r.data && r.data.length) { setMeta(r.data); swr.set(uid, 'meta', r.data); } else if (!swr.get(uid, 'avail', 7 * 864e5)) { const a = await supabase.rpc('subjects_with_questions'); if (!a.error && Array.isArray(a.data)) { const list = a.data.map(x => x.subject).filter(Boolean); setAvail(list); swr.set(uid, 'avail', list); } } }),
        swr.get(uid, 'dyn', 600000) ? null : fetchDyn(uid, courseKey(prof.current.course)).then(d => { if (d) { setDyn(d); swr.set(uid, 'dyn', d); } }),
        swr.get(uid, 'cfg', 1800000) ? null : supabase.rpc('stride_config').then(r => { if (!r.error && r.data && typeof r.data === 'object') { setCfg(r.data); swr.set(uid, 'cfg', r.data); } })
      ].filter(Boolean).map(p => Promise.resolve(p).catch(() => {}));
      await Promise.all(jobs);
      setSynced(true);
      const seen = +lsGet('stride_seen', '0');
      if (Date.now() - seen > 36e5) { lsSet('stride_seen', String(Date.now())); supabase.rpc('touch_seen').then(() => {}, () => {}); }
    } finally { busy.current = false; if (again.current) { again.current = false; refresh(true); } }
  }, [uid, reloadAccess]);

  useEffect(() => {
    refresh(false);
    const on = () => refresh(false), vis = () => { if (!document.hidden) refresh(false); };
    const priced = () => { swr.invalidate('pricing'); swr.invalidate('access'); reloadAccess(true); };
    window.addEventListener('online', on); document.addEventListener('visibilitychange', vis);
    window.addEventListener('stride-pricing-saved', priced);
    window.addEventListener('focus', vis);
    return () => { window.removeEventListener('online', on); document.removeEventListener('visibilitychange', vis); window.removeEventListener('stride-pricing-saved', priced); window.removeEventListener('focus', vis); };
  }, [refresh]);

  const fromMeta = [...new Set((meta || []).map(q => q.subject).filter(Boolean))];
  const available = avail || fromMeta;
  return { profile, patchProfile, tests, setTests, access, setAccess, reloadAccess, dyn, meta, available, cfg, synced, refresh };
}

async function fetchDyn(uid, aud) {
  const nowIso = new Date().toISOString(), dayAgo = new Date(Date.now() - 864e5).toISOString();
  // live items only: not expired, and meant for everyone or for this student's course
  const live = async (table, withAud, asc, limit, legacyDay) => {
    let q = supabase.from(table).select('*').eq('active', true).or('expires_at.is.null,expires_at.gt.' + nowIso);
    if (withAud) q = q.in('audience', ['all', aud]);
    q = q.order('created_at', { ascending: asc });
    let r = await (limit ? q.limit(limit) : q);
    if (r.error) {
      let o = supabase.from(table).select('*').eq('active', true);
      if (legacyDay) o = o.gte('created_at', dayAgo);
      o = o.order('created_at', { ascending: asc });
      r = await (limit ? o.limit(limit) : o);
    }
    return r;
  };
  const planP = (async () => {
    try {
      const [r1, lk] = await Promise.all([supabase.rpc('daily_plan_for', { p_course: aud }), supabase.rpc('public_setting', { p_key: 'channel_link' })]);
      let plan = r1.data, ok = !lk.error;
      if (r1.error) { const r2 = await supabase.rpc('daily_plan'); plan = r2.data; ok = ok && !r2.error; }
      return { plan: Array.isArray(plan) ? plan : [], link: lk.data || '', ok };
    } catch { return { plan: [], link: '', ok: false }; }
  })();
  const [notesR, chR, annR, plan] = await Promise.all([
    live('daily_notes', true, false, 20, true), live('challenges', false, true, 0, false), live('announcements', true, false, 0, true), planP
  ]);
  let challenges = chR.data || [];
  const dailies = challenges.filter(c => c.type === 'daily');
  if (dailies.length > 1) { const pick = dailies[Math.floor(Date.now() / 864e5) % dailies.length]; challenges = challenges.filter(c => c.type !== 'daily' || c === pick); }
  if (notesR.error && chR.error && annR.error) return null; // only keep saved copy when everything failed; one broken table must not freeze announcements
  return {
    notes: (notesR.data || []).map(n => (Array.isArray(n.questions) && n.questions.length) ? { ...n, short_test_count: n.questions.length } : n),
    planItems: plan.plan, channelLink: plan.link, challenges,
    announcements: annR.data || []
  };
}

export function challengeProgress(c, tests) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  if (c.type === 'weekly') start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const t = new Set((tests || []).filter(x => new Date(x.date) >= start).map(x => String(x.date).slice(0, 19))).size;
  let notes = 0;
  try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key && key.startsWith('stride_read_')) { const d = new Date(localStorage.getItem(key)); if (!isNaN(d) && d >= start) notes++; } } } catch {}
  const m = c.metric || 'tests';
  return Math.min(m === 'notes' ? notes : m === 'both' ? t + notes : t, c.target);
}

/* Starts a test inside the app (the Shell listens for this). */
export function startTest(cfg) {
  cfg.sid = cfg.sid || 's' + Date.now();
  try { localStorage.removeItem('stride_test_resume'); } catch {}
  lsSet('stride_test_config', JSON.stringify(cfg));
  window.dispatchEvent(new CustomEvent('stride-start-test', { detail: cfg }));
}

/* mistake bank helpers (stored on the device) */
export const getMistakes = uid => { try { const a = JSON.parse(localStorage.getItem('stride_mistakes_' + uid) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
export const ownMistakes = (uid, subjects) => getMistakes(uid).filter(x => !x.subject || subjects.includes(x.subject));
export const dueMistakes = (uid, subjects) => ownMistakes(uid, subjects).filter(x => !x.due || x.due <= Date.now());
export const pct = (s, t) => (t ? Math.round(s / t * 100) : 0);
export const fmtDate = ts => { try { return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch { return '—'; } };
