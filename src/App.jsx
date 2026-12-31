import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import { swr, lsGet, lsSet } from './lib/swr';
import { wipeChats } from './lib/chats';
import { useAppData } from './lib/data';
import { courseInfo, hasCombo, mySubjects, sanitizeCombo } from './lib/subjects';
import { getGoal, syncTarget, targetInfo } from './lib/goal';
import { boundElsewhere } from './lib/device';
import { loadPush, osLink, scheduleReminder, armPeriodicReminder, showNote, notifOn } from './lib/notify';
import { UI } from './ui';
import GlowBg from './components/GlowBg';
import Dock from './components/Dock';
import Tutorial from './components/Tutorial';
import AIChat from './components/AIChat';
import { SubjectPicker, GoalPicker } from './components/Pickers';
import Login from './pages/Login';
import Home from './pages/Home';
import Practice from './pages/Practice';
import Notes from './pages/Notes';
import News, { seenAnn } from './pages/News';
import Stats from './pages/Stats';
import Profile from './pages/Profile';
import Upgrade from './pages/Upgrade';
import Test from './pages/Test';
import Simulator from './pages/Simulator';
import Admin from './admin/Admin';
import { dailyNotes } from './lib/content';
import { loadPoints } from './lib/points';
import { useBuddyState } from './lib/buddy';
import { isAdminProfile } from './lib/dev';

const ORDER = ['home', 'practice', 'notes', 'announce', 'stats', 'profile', 'ai'];
const saveUser = u => lsSet('stride_user', JSON.stringify({ id: u.id, email: u.email, created_at: u.created_at, user_metadata: u.user_metadata }));

function useOnline() {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => { const a = () => setOn(true), b = () => setOn(false); addEventListener('online', a); addEventListener('offline', b); return () => { removeEventListener('online', a); removeEventListener('offline', b); }; }, []);
  return on;
}

function Intro() {
  const [show, setShow] = useState(() => {
    try {
      if (sessionStorage.getItem('stride_intro')) return false;
      sessionStorage.setItem('stride_intro', '1');
    } catch {}
    return !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  });
  useEffect(() => { if (!show) return; const t = setTimeout(() => setShow(false), 1550); return () => clearTimeout(t); }, [show]);
  if (!show) return null;
  return <div className="intro" onClick={() => setShow(false)} role="presentation">
    <img src="icons/icon-512.png" alt="" /><b>Stride</b><small>Tap to skip</small></div>;
}

export default function App() {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('stride_user') || 'null'); } catch { return null; } });
  const [ready, setReady] = useState(false); const [recovery, setRecovery] = useState(false);
  const online = useOnline();

  useEffect(() => {
    let off = false;
    (async () => {
      /* Password-reset links land here with tokens in the hash (detectSessionInUrl is off,
         so nothing parsed them before v17.27 and Save password had no session). */
      try {
        const hp = new URLSearchParams(location.hash.replace(/^#/, ''));
        const qp = new URLSearchParams(location.search);
        if (hp.get('error') || qp.get('error')) {
          lsSet('stride_login_notice', 'That reset link has expired or was already used. Tap Forgot password to get a new one.');
          history.replaceState(null, '', location.pathname);
        } else if (hp.get('type') === 'recovery' && hp.get('access_token')) {
          const { error } = await supabase.auth.setSession({ access_token: hp.get('access_token'), refresh_token: hp.get('refresh_token') });
          history.replaceState(null, '', location.pathname);
          if (!error && !off) setRecovery(true);
          else lsSet('stride_login_notice', 'That reset link has expired. Tap Forgot password to get a new one.');
        } else if (qp.get('code')) {
          const { error } = await supabase.auth.exchangeCodeForSession(qp.get('code'));
          history.replaceState(null, '', location.pathname);
          if (!error && !off) setRecovery(true);
        }
      } catch {}
      if (off) return;
      supabase.auth.getSession().then(({ data: { session }, error }) => {   // reads the saved sign-in: works with no network
      if (off) return;
      if (session) {
        const last = +lsGet('stride_last_active', '0');
        if (last && Date.now() - last > 14 * 864e5) { supabase.auth.signOut(); return; }
        lsSet('stride_last_active', String(Date.now())); saveUser(session.user); setUser(session.user);
      } else if (!(error || !navigator.onLine)) { setUser(null); try { localStorage.removeItem('stride_user'); } catch {} }
      setReady(true);
      }).catch(() => setReady(true));
    })();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((ev, session) => {
      if (ev === 'SIGNED_OUT') { setUser(null); try { localStorage.removeItem('stride_user'); localStorage.removeItem('stride_last_active'); } catch {} swr.clear(); }
      else if (session) { saveUser(session.user); setUser(session.user); }
    });
    return () => { off = true; subscription.unsubscribe(); };
  }, []);

  const logout = useCallback(async () => {
    const uid = user && user.id;
    try { await supabase.auth.signOut(); } catch {}
    if (uid) wipeChats(uid);
    swr.clear(); setUser(null);
    try { localStorage.removeItem('stride_user'); } catch {}
  }, [user]);

  if (recovery) return <><GlowBg /><Login recoveryMode onRecoveryDone={() => setRecovery(false)} /></>;
  if (!ready && !user) return <><GlowBg /><div className="boot" /><Intro /></>;
  if (!user) return <><GlowBg /><Login /><Intro /></>;
  return <><Shell key={user.id} user={user} online={online} onLogout={logout} /><Intro /></>;
}

function InstallPrompt(){const[ev,setEv]=useState(null);
  useEffect(()=>{if(lsGet('stride_install_dismissed')||matchMedia('(display-mode: standalone)').matches)return;
    const f=e=>{e.preventDefault();setEv(e)};addEventListener('beforeinstallprompt',f);return()=>removeEventListener('beforeinstallprompt',f)},[]);
  if(!ev)return null;
  return <div className="install-bar"><span><b>Install Stride</b><small>Offline, faster, home-screen app</small></span>
    <button className="rc-go" onClick={async()=>{ev.prompt();await ev.userChoice.catch(()=>{});setEv(null)}}>Install</button>
    <button className="rc-x" aria-label="Dismiss" onClick={()=>{lsSet('stride_install_dismissed','1');setEv(null)}}>✕</button></div>}
function Shell({ user, online, onLogout }) {
  const D = useAppData(user);
  const { profile, patchProfile, tests, access, setAccess, reloadAccess, dyn, cfg, available, meta, synced, refresh } = D;
  const [page, setPage] = useState(()=>{const q=new URLSearchParams(location.search).get('page');return ORDER.includes(q)?q:'home'}), [msg, setMsg] = useState(''), [vig, setVig] = useState(0), [readTick, setReadTick] = useState(0), [, annTick] = useState(0);
  const [admin, setAdmin] = useState(false);
  const [upg, setUpg] = useState(false), [sim, setSim] = useState(false), [picker, setPicker] = useState(false), [goal, setGoal] = useState(false), [testCfg, setTestCfg] = useState(null), [aiSeen, setAiSeen] = useState(false);
  /* Tutorial: once per NEW account, keyed by uid. Accounts older than 7 days
     never get interrupted by it (replay lives in Profile > Tutorial). */
  const tutKey = 'stride_tutorial_' + user.id;
  const [tut, setTut] = useState(false), [tutDone, setTutDone] = useState(() => !!lsGet(tutKey));
  useEffect(() => {
    if (tutDone) return;
    const created = user.created_at ? Date.parse(user.created_at) : NaN;
    if (created && Date.now() - created > 7 * 864e5) { lsSet(tutKey, '1'); setTutDone(true); return; }
    const t = setTimeout(() => setTut(true), 900);
    return () => clearTimeout(t);
  }, [tutDone]);
  useEffect(() => { const f = () => setTut(true); addEventListener('stride-tutorial', f); return () => removeEventListener('stride-tutorial', f); }, []);
  const endTut = () => { lsSet(tutKey, '1'); setTut(false); setTutDone(true); };
  const tt = useRef(0), scroller = useRef(null), ctx = useRef({ user, profile });
  ctx.current = { user, profile };
  const toast = useCallback(m => { setMsg(m); clearTimeout(tt.current); tt.current = setTimeout(() => setMsg(''), 2300); }, []);
  const subjects = useMemo(() => mySubjects(profile, user, available), [profile, user, available]);
  const chFail = (() => { const c = (dyn.challenges || []).find(x => x.type === 'weekly'); return !!(c && c.expires_at && new Date(c.expires_at) < new Date() && tests.filter(x => Date.now() - new Date(x.date || x.created_at || 0) < 7 * 864e5).length < (c.target || 1)); })();
  const mood = useBuddyState(profile, tests, { challengeFailed: chFail });
  const go = useCallback(p => { setPage(p); if (scroller.current) scroller.current.scrollTop = 0; }, []);
  useEffect(() => { if (page === 'ai') setAiSeen(true); }, [page]);
  useEffect(()=>{const seq=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight'];let i=0;
    const f=e=>{i=e.key===seq[i]?i+1:(e.key===seq[0]?1:0);if(i===seq.length){i=0;import('./lib/fx').then(m=>{m.confetti(120);toast(m.EGGS.konami.title)})}};
    addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[]);
  useEffect(() => { const f = () => go('ai'); addEventListener('stride-ai-ask', f); return () => removeEventListener('stride-ai-ask', f); }, [go]);

  const requireAccess = useCallback(() => { if (!access.has_access) { setUpg(true); return false; } return true; }, [access.has_access]);
  useEffect(() => { const f = e => { if (requireAccess()) setTestCfg(e.detail); }; addEventListener('stride-start-test', f); return () => removeEventListener('stride-start-test', f); }, [requireAccess]);

  // one account per device (admins excepted); runs once the profile is known
  useEffect(() => { if (synced && boundElsewhere(user.id, isAdminProfile(profile))) { lsSet('stride_login_notice', 'Device bound to another account'); onLogout(); } }, [synced]);
  useEffect(() => { syncTarget(profile, user.id, cfg); }, [profile.target_course, cfg]);

  // subject combo: repair if it drifted from the stream, then ask once if never chosen
  const { key: ckey } = courseInfo(profile, user);
  useEffect(() => {
    if (!synced || !tutDone) return;
    if (hasCombo(profile)) {
      const fixed = sanitizeCombo(profile.subjects, ckey);
      if (JSON.stringify(fixed) !== JSON.stringify(profile.subjects)) { patchProfile({ subjects: fixed }); supabase.from('profiles').update({ subjects: fixed }).eq('id', user.id).then(() => {}, () => {}); }
    }
    let t;
    if (!hasCombo(profile) && Date.now() - (+lsGet('stride_subj_skip', '0')) > 3 * 864e5) t = setTimeout(() => setPicker(true), 2200);
    else if (!getGoal(profile, user.id) && (+lsGet('stride_goal_snooze', '0')) < Date.now()) t = setTimeout(() => setGoal(true), 3000);
    return () => clearTimeout(t);
  }, [synced, tutDone]);

  async function saveSubjects(list) {
    list = sanitizeCombo(list, ckey); patchProfile({ subjects: list }); lsSet('stride_subjects_' + user.id, JSON.stringify(list));
    supabase.from('profiles').update({ subjects: list }).eq('id', user.id).then(r => { if (r && r.error) supabase.auth.updateUser({ data: { subjects: list } }).then(() => {}, () => {}); }, () => {});
    toast('Subjects saved');
  }
  function saveGoal(course) { lsSet('stride_goal_' + user.id, JSON.stringify({ course })); patchProfile({ target_course: course }); supabase.from('profiles').update({ target_course: course }).eq('id', user.id).then(() => {}, () => {}); toast('Target saved'); }

  // reminders + push
  useEffect(() => { loadPush(ctx); armPeriodicReminder(); }, []);
  useEffect(() => { osLink(ctx.current); const stop = scheduleReminder(profile, cfg); return () => { if (typeof stop === 'function') stop(); }; }, [profile.last_login_date, profile.course, cfg]);
  // announcement marked Push -> local notification once per device when it arrives
  useEffect(() => {
    if (!notifOn()) return;
    (dyn.announcements || []).filter(a => a.notify && a.active !== false).forEach(a => {
      const k = 'stride_ann_push_' + a.id;
      if (!lsGet(k)) { lsSet(k, '1'); showNote(a.title || 'Stride', a.body || a.message || '', 'ann-' + a.id); }
    });
  }, [dyn.announcements]);

  function exitTest(refreshNow, nextCfg) { setTestCfg(null); if (refreshNow) refresh(true); if (nextCfg) setTimeout(() => window.dispatchEvent(new CustomEvent('stride-start-test', { detail: (lsSet('stride_test_config', JSON.stringify(nextCfg)), nextCfg) })), 50); }

  const suspended = profile.status === 'suspended' && (!profile.suspended_until || new Date(profile.suspended_until) > new Date());
  const premium = !!access.premium;
  const openSimulator = useCallback(() => { if (!access.premium) { toast('The JAMB Simulator is premium only.'); setUpg(true); return; } setSim(true); }, [access.premium, toast]);
  const ui = useMemo(() => ({ toast, openSimulator, openUpgrade: () => setUpg(true), openSubjects: () => setPicker(true), openGoal: () => setGoal(true), openAdmin: () => setAdmin(true), requireAccess, go }), [toast, requireAccess, go, openSimulator]);

  // a streak that failed to record on submit is sent again as soon as the app is online (not only on the next launch)
  useEffect(() => {
    if (!synced) return;
    let busy = false;
    const flush = () => {
      if (busy || !navigator.onLine || lsGet('stride_streak_pending') !== '1') return;
      busy = true;
      supabase.rpc('record_streak').then(({ data, error }) => {
        busy = false;
        if (error || !data) return;
        lsSet('stride_streak_pending', '0');
        patchProfile({ streak_count: data.n, last_login_date: data.last_login_date });
        if (data.isNew) lsSet('stride_streak_pop', String(data.n));
      }, () => { busy = false; });
    };
    flush(); addEventListener('online', flush);
    return () => removeEventListener('online', flush);
  }, [synced]);

  let body;
  if (suspended) body = <><header className="top-header"><h1>Account suspended</h1></header><div className="panel"><p style={{ lineHeight: 1.5 }}>Your access is paused{profile.suspended_until ? ' until ' + new Date(profile.suspended_until).toLocaleDateString() : ' until an admin lifts it'}.{profile.suspend_reason ? ' Reason: ' + profile.suspend_reason : ''}</p><button className="start-btn" onClick={onLogout} style={{ marginTop: 14 }}>Log out</button></div></>;
  else if (page === 'home') body = <Home user={user} profile={profile} tests={tests} dyn={dyn} cfg={cfg} access={access} available={available} subjects={subjects} go={go} toast={toast} vignette={() => setVig(v => v + 1)} readTick={readTick} buddyState={mood} />;
  else if (page === 'practice') body = <Practice user={user} profile={profile} tests={tests} meta={meta} available={available} subjects={subjects} access={access} />;
  else if (page === 'notes') body = <Notes user={user} notes={[...(dyn.notes || []), ...dailyNotes(subjects, 5)]} subjects={subjects} onRead={() => setReadTick(v => v + 1)} />;
  else if (page === 'announce') body = <News items={dyn.announcements || []} onSeen={() => annTick(v => v + 1)} />;
  else if (page === 'stats') body = <Stats profile={profile} tests={tests} subjects={subjects} cfg={cfg} />;
  else if (page === 'profile') body = <Profile user={user} profile={profile} tests={tests} subjects={subjects} access={access} buddyState={mood} channelLink={dyn.channelLink} onLogout={onLogout} />;

  return (
    <UI.Provider value={ui}>
      <div className="app">
        <GlowBg pageIndex={Math.max(0, ORDER.indexOf(page))} />
        {!online && <div className="offline-pill" role="status">Offline · showing saved data</div>}
        <main ref={scroller} className={'scroll' + (page === 'ai' ? ' ai-mode' : '')}>
          {page !== 'ai' && <div className="page page-enter" key={page} data-page={page}>{body}</div>}
          {aiSeen && !suspended && <div className="page" hidden={page !== 'ai'}><AIChat mood={mood.mood} user={user} premium={premium} subjects={subjects} online={online} toast={toast} onUpgrade={() => setUpg(true)} onBack={() => go('home')} /></div>}
        </main>
        {!testCfg && !admin && !sim && page !== 'ai' && <><InstallPrompt /><Dock page={page} onNav={go} onAction={() => go('practice')} unread={(dyn.announcements || []).some(a => !seenAnn().includes(a.id))} /></>}
        {admin && <Admin me={user} profile={profile} onClose={() => setAdmin(false)} toast={toast} />}
        {vig > 0 && <div className="streak-vignette" key={vig} aria-hidden="true" />}
        {testCfg && <Test key={testCfg.sid} cfg={testCfg} user={user} profile={profile} subjects={subjects} target={(targetInfo(profile, user.id, cfg) || {}).score || +lsGet('stride_target', '0') || 0}
          onExit={exitTest} onStreak={s => patchProfile({ streak_count: s.n, last_login_date: s.last_login_date })} toast={toast} />}
        {sim && <Simulator user={user} profile={profile} subjects={subjects} premium={premium} onUpgrade={() => setUpg(true)} toast={toast} onExit={refreshNow => { setSim(false); if (refreshNow) refresh(true); }} />}
        {upg && <Upgrade user={user} access={access} setAccess={setAccess} reload={reloadAccess} onClose={() => setUpg(false)} toast={toast} />}
        {picker && <SubjectPicker profile={profile} user={user} available={available} onSave={saveSubjects} onClose={() => setPicker(false)} />}
        {goal && <GoalPicker profile={profile} user={user} onSave={saveGoal} onClose={() => setGoal(false)} />}
        {tut && !testCfg && !sim && <Tutorial uid={user.id} onDone={endTut} />}
        <div className={'toast' + (msg ? ' show' : '')} role="status" aria-live="polite">{msg}</div>
      </div>
    </UI.Provider>
  );
}
