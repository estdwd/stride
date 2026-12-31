import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { X, Users, Megaphone, Wallet, Settings2, BarChart3, Download, RefreshCw, Crown, UserPlus, Activity, Layers } from '../icons';
import { fmtN, naira, rpc, dayKey, periodStart, download, csvSafe, DAY } from './common';
import AdminUsers from './Users';
import AdminQuestions from './Questions';
import AdminContent from './Content';
import AdminPayments from './Payments';
import AdminSettings from './Settings';
import { ToastCtx } from './ctx';
import { isAdminProfile } from '../lib/dev';
import { Panel } from './parts';
import { friendly } from './common';
export { friendly };

const TABS = [['overview', 'Overview', BarChart3], ['users', 'Users', Users], ['questions', 'Questions', Layers], ['content', 'Content', Megaphone], ['payments', 'Payments', Wallet], ['settings', 'Settings', Settings2], ['dev', 'Dev console', Activity]];
const PERIODS = [['today', 'Today'], ['week', 'This week'], ['month', 'This month']];
const PLABEL = { today: 'today', week: 'this week', month: 'this month' };

export default function Admin({ me, profile, onClose, toast }) {
  const [gate, setGate] = useState({ state: 'checking', msg: '' });
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState({ users: [], stats: null, act: null });
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(0);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const [users, stats] = await Promise.all([rpc('admin_list_users'), rpc('admin_stats')]);
      let act = null;
      try { act = await rpc('admin_activity', { p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Lagos', p_days: 62, p_with_seen: true }); } catch {}
      setData({ users: users || [], stats, act });
      setPending(stats ? stats.pending_payments : 0);
    } catch (e) { toast(friendly(e), true); }
    finally { setBusy(false); }
  }, [toast]);

  // light refresh after a payment is reviewed: just the pending count, not every user and 62 days of activity
  const refreshPending = useCallback(async () => {
    try { const st = await rpc('admin_stats'); setPending(st ? st.pending_payments : 0); setData(d => ({ ...d, stats: st || d.stats })); } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      try {
        let ok = false, fresh = null;
        try { ok = await rpc('is_admin'); } catch {}
        /* Fresh profile, explicit columns only — live profiles has NO email
           column (email comes from the auth user, me.email). Admin is
           role='admin' OR is_super OR is_admin, however it was recorded. */
        try {
          const { data } = await supabase.from('profiles')
            .select('id,name,role,is_super,is_admin').eq('id', me.id).single();
          fresh = data;
        } catch {}
        if (ok !== true && (isAdminProfile(fresh) || isAdminProfile(profile))) ok = true;
        if (ok !== true) {
          const who = ((fresh && fresh.name) || (profile && profile.name) || 'This account') +
            (me && me.email ? ' (' + me.email + ')' : '');
          return setGate({ state: 'denied', who,
            msg: 'You are signed in as ' + who + ', and this account is not an admin. ' +
              'Sign in with the admin account, or run sql/RUN_THIS_v13_admin_restore.sql in Supabase to sync role/is_admin/is_super, then reopen.' });
        }
        setGate({ state: 'ok', msg: '' });
        await load();
        // housekeeping, same as the classic console: drop expired notes/announcements, old logs
        try { await rpc('admin_cleanup'); } catch {}
        const cut = new Date(Date.now() - DAY).toISOString();
        supabase.from('announcements').delete().lt('expires_at', cut).then(() => {}, () => {});
        supabase.from('daily_notes').delete().lt('expires_at', cut).then(() => {}, () => {});
      } catch (e) {
        const m = (e && e.message) || '';
        setGate({ state: 'error', msg: /function|schema|does not exist|schema cache/i.test(m) ? 'Admin setup is missing on the database. Run supabase_v6.sql, supabase_v7.sql and the admin setup SQL from the classic app, then reopen this panel.' : 'Could not check access. ' + m });
      }
    })();
    const k = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);

  return (
    <ToastCtx.Provider value={toast}>
      <div className="adm" role="dialog" aria-modal="true" aria-label="Admin console">
        <header className="adm-head">
          <div style={{ minWidth: 0 }}>
            <p className="eyebrow">Admin</p>
            <h1>Console</h1>
          </div>
          <div className="adm-tools">
            {gate.state === 'ok' && <button className={'round-btn glass-btn' + (busy ? ' spin' : '')} onClick={load} aria-label="Refresh" disabled={busy}><RefreshCw size={18} /></button>}
            <button className="round-btn glass-btn" onClick={onClose} aria-label="Close admin"><X size={20} /></button>
          </div>
        </header>

        {gate.state === 'checking' && <div className="adm-gate"><p className="muted">Checking access…</p></div>}
        {gate.state !== 'checking' && gate.state !== 'ok' && <div className="adm-gate"><h2>{gate.state === 'denied' ? 'Admins only' : 'Setup needed'}</h2>{gate.who && <p className="adm-who">Signed in as <b>{gate.who}</b></p>}<p className="muted">{gate.msg}</p><button className="start-btn" onClick={onClose}>Close</button></div>}

        {gate.state === 'ok' && <>
          <nav className="adm-tabs" aria-label="Admin sections">
            {TABS.map(([k, label, I]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                <I size={15} />{label}{k === 'payments' && pending > 0 && <span className="adm-badge">{pending > 99 ? '99+' : pending}</span>}
              </button>))}
          </nav>
          <div className="adm-body">
            {tab === 'overview' && <Overview data={data} />}
            {tab === 'users' && <AdminUsers me={me} users={data.users} act={data.act} reload={load} />}
            {tab === 'questions' && <AdminQuestions />}
            {tab === 'content' && <AdminContent />}
            {tab === 'payments' && <AdminPayments onChange={refreshPending} />}
            {tab === 'settings' && <AdminSettings me={me} users={data.users} reload={load} />}
            {tab === 'dev' && <DevConsole toast={toast} me={me} />}
          </div>
        </>}
      </div>
    </ToastCtx.Provider>
  );
}


function Overview({ data }) {
  const [p, setP] = useState('week');
  const { users, stats: s, act } = data;
  if (!s) return <p className="muted">No data yet.</p>;
  const start = periodStart(p).getTime();
  const newN = users.filter(u => new Date(u.created_at).getTime() >= start).length;
  const activeN = act && act.active ? act.active[p] : users.filter(u => (u.last_sign_in_at ? new Date(u.last_sign_in_at).getTime() : 0) >= start).length;
  const from = dayKey(periodStart(p));
  const days = ((act && act.days) || []).filter(d => d.d >= from);
  const tests = act ? days.reduce((a, d) => a + Number(d.tests), 0) : s.tests_7d;
  const qs = act ? days.reduce((a, d) => a + Number(d.qs), 0) : s.questions;
  const pctSum = days.reduce((a, d) => a + Number(d.pct), 0);
  const avg = act ? (tests ? Math.round(pctSum / tests * 10) / 10 : 0) : (s.avg_score || 0);
  const weekly = p === 'month';
  const buckets = (() => {
    const out = [], n = weekly ? 8 : 14, w0 = periodStart('week'), d0 = periodStart('today');
    for (let i = n - 1; i >= 0; i--) {
      const a = new Date(weekly ? w0 : d0); a.setDate(a.getDate() - i * (weekly ? 7 : 1));
      const b = new Date(a); b.setDate(b.getDate() + (weekly ? 7 : 1));
      out.push({ a, b, lab: weekly ? a.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : a.toLocaleDateString(undefined, { weekday: 'narrow' }), tip: a.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) });
    }
    return out;
  })();
  const signups = buckets.map(b => ({ ...b, n: users.filter(u => { const t = new Date(u.created_at); return t >= b.a && t < b.b; }).length }));
  const testsBy = buckets.map(b => { const lo = dayKey(b.a), hi = dayKey(b.b); return { ...b, n: ((act && act.days) || []).filter(d => d.d >= lo && d.d < hi).reduce((x, d) => x + Number(d.tests), 0) }; });

  return (
    <>
      <div className="seg" style={{ marginBottom: 14 }}>{PERIODS.map(([k, l]) => <button key={k} className={p === k ? 'on' : ''} onClick={() => setP(k)}>{l}</button>)}</div>
      <div className="adm-cards">
        <Card cls="c-orange" label="All users" sub={fmtN(newN) + ' joined ' + PLABEL[p]} value={s.total_users} icon={Users} />
        <Card cls="c-green" label="Active" sub={'used the app ' + PLABEL[p]} value={activeN} icon={Activity} />
        <Card cls="c-blue" label="New" sub={'joined ' + PLABEL[p]} value={newN} icon={UserPlus} />
        <Card cls="c-cream" label="Premium" sub="paid subscribers" value={s.premium} icon={Crown} />
      </div>
      <div className="stat-grid">
        <div className="stat"><div className="k">Suspended</div><div className="v">{fmtN(s.suspended)}</div></div>
        <div className="stat"><div className="k">Admins</div><div className="v">{fmtN(s.admins)}</div></div>
        <div className="stat"><div className="k">Tests {PLABEL[p]}</div><div className="v">{fmtN(tests)}</div><div className="k mt">{fmtN(s.tests_total)} all time</div></div>
        <div className="stat"><div className="k">Average {PLABEL[p]}</div><div className="v">{avg}<small>%</small></div><div className="k mt">{s.avg_score || 0}% all time</div></div>
        <div className="stat"><div className="k">Questions {PLABEL[p]}</div><div className="v">{fmtN(qs)}</div><div className="k mt">{fmtN(s.questions)} all time</div></div>
        <div className="stat"><div className="k">Pending payments</div><div className="v">{fmtN(s.pending_payments)}</div></div>
        <div className="stat wide"><div className="k">Revenue · 30 days</div><div className="v">{naira(s.revenue_30d)}</div><div className="k mt">{naira(s.revenue_total)} all time</div></div>
      </div>
      <Panel title="Sign-ups" sub={weekly ? 'last 8 weeks' : 'last 14 days'}><Bars items={signups} /></Panel>
      {act && <Panel title="Tests taken" sub={weekly ? 'last 8 weeks' : 'last 14 days'}><Bars items={testsBy} /></Panel>}
      <Panel title="Courses" sub="students per course"><Ranked list={s.courses || []} /></Panel>
      <Panel title="Top schools" sub="first choice"><Ranked list={s.schools || []} /></Panel>
      <Panel title="Subjects" sub="average score"><Subjects list={s.subjects || []} /></Panel>
      <Live act={act} users={users} stats={s} />
      <div className="adm-actions">
        <button className="mini" onClick={() => exportUsers(users)}><Download size={15} /> Export users CSV</button>
      </div>
    </>
  );
}

function exportUsers(users) {
  const cols = ['name', 'email', 'course', 'school', 'plan', 'plan_expires_at', 'created_at', 'last_sign_in_at', 'tests_count', 'avg_pct', 'streak_count'];
  const csv = [cols.join(',')].concat(users.map(u => cols.map(c => csvSafe(u[c])).join(','))).join('\n');
  download('stride-users-' + dayKey(new Date()) + '.csv', csv);
}

function Live({ act, users, stats }) {
  const a = (act && act.active) || {};
  const today = dayKey(new Date());
  const td = ((act && act.days) || []).find(d => d.d === today) || { tests: 0, qs: 0 };
  const newToday = users.filter(u => new Date(u.created_at).getTime() >= periodStart('today').getTime()).length;
  const cell = (k, v) => <div className="stat"><div className="k">{k}</div><div className="v">{fmtN(v)}</div></div>;
  return (
    <Panel title="Live" sub="refreshes with the page">
      {act ? <div className="stat-grid">{cell('Online now', a.online)}{cell('Active today', a.today)}{cell('New today', newToday)}{cell('Tests today', td.tests)}{cell('Questions today', td.qs)}{cell('Pending payments', stats.pending_payments)}</div>
        : <p className="muted">Live stats need the activity SQL. Run supabase_v6.sql and the stride-v6 SQL from the classic app, then refresh.</p>}
    </Panel>
  );
}

function Card({ cls, label, sub, value, icon: I }) {
  return <article className={'card sc ' + cls}><div className="card-head"><div><h3>{label}</h3><p className="sub">{sub}</p></div><span className="ic"><I size={18} /></span></div><div className="big">{fmtN(value)}</div></article>;
}
function Bars({ items }) {
  const max = Math.max(...items.map(x => x.n), 1);
  return <div className="bars">{items.map((d, i) => <div key={i} className={'bar' + (d.n ? '' : ' zero')} title={d.tip + ': ' + d.n}><b>{d.n || ''}</b><i style={{ height: Math.max(4, Math.round(d.n / max * 100)) + '%' }} /><span>{d.lab}</span></div>)}</div>;
}
function Ranked({ list }) {
  if (!list.length) return <p className="muted">Nothing here yet.</p>;
  const max = Math.max(...list.map(x => x.n), 1);
  return list.map(x => <div className="area" key={x.k}><div className="area-top"><span>{x.k}</span><span>{fmtN(x.n)}</span></div><div className="area-bar"><div style={{ width: Math.round(x.n / max * 100) + '%' }} /></div></div>);
}
function Subjects({ list }) {
  if (!list.length) return <p className="muted">Nothing here yet.</p>;
  return list.map(x => { const tone = x.avg >= 70 ? 'good' : x.avg >= 50 ? 'mid' : 'weak'; return (
    <div className="area" key={x.k}><div className="area-top"><span>{x.k}</span><span>{fmtN(x.n)} tests · {x.avg == null ? 0 : x.avg}%</span></div><div className={'area-bar ' + tone}><div style={{ width: (x.avg || 0) + '%' }} /></div></div>); });
}

function DevConsole({ toast, me }) {
  const [info, setInfo] = useState('Checking…');
  const check = async () => {
    const lines = [];
    lines.push('Notification permission: ' + ('Notification' in window ? Notification.permission : 'unsupported'));
    lines.push('Installed app (standalone): ' + (matchMedia('(display-mode: standalone)').matches ? 'yes' : 'no — install Stride to home screen for Android push'));
    try { const r = await navigator.serviceWorker.getRegistration(); lines.push('Service worker: ' + (r && r.active ? 'active' : 'not active')); } catch { lines.push('Service worker: error'); }
    lines.push('OneSignal loaded: ' + (window.__os ? 'yes' : 'no'));
    try { if (window.__os) lines.push('Push subscription: ' + (window.__os.User.PushSubscription.optedIn ? 'opted in' : 'not opted in')); } catch {}
    setInfo(lines.join('\n'));
  };
  useEffect(() => { check(); }, []);
  const test = async () => {
    const { toggleNotifications, showNote } = await import('../lib/notify');
    toast(await toggleNotifications());
    await showNote('Stride test notification', 'Native Android notifications are working on this device.', 'dev-test');
    check();
  };
  const [dev, setDevState] = useState(() => { try { return localStorage.getItem('stride_dev_' + me.id) === '1'; } catch { return false; } });
  const [pts, setPts] = useState('');
  return <div className="panel"><h3>Dev mode</h3>
    <p className="muted small">Admin only. In Practice: see answers, fill answer, skip, get all answers. On Home: complete plan/challenge.</p>
    <button className="start-btn" onClick={async () => { const { setDev } = await import('../lib/dev'); setDev(me.id, !dev); setDevState(!dev); toast(!dev ? 'Dev mode on' : 'Dev mode off'); }}>{dev ? 'Turn dev mode off' : 'Turn dev mode on'}</button>
    <div style={{ display: 'flex', gap: 8, marginTop: 12 }}><input className="field" type="number" placeholder="Set my Stride Points" value={pts} onChange={e => setPts(e.target.value)} />
    <button className="start-btn" style={{ width: 'auto' }} onClick={async () => { const { setPoints } = await import('../lib/points'); setPoints(me.id, parseInt(pts, 10) || 0); toast('Points set to ' + (parseInt(pts, 10) || 0)); }}>Set points</button></div>
    <h3 style={{ marginTop: 22 }}>Dev console — notifications</h3>
    <pre style={{ whiteSpace: 'pre-wrap', fontSize: '.85rem', lineHeight: 1.6 }}>{info}</pre>
    <button className="start-btn" onClick={test}>Send test notification to this device</button>
    <button className="start-btn" style={{ marginTop: 10 }} onClick={check}>Re-check</button>
    <p className="muted small">Android push needs: Stride installed to home screen (or the APK), notifications allowed, and OneSignal opted in. This panel shows which one is missing.</p></div>;
}
