import { useMemo, useState } from 'react';
import { Search, Crown, ShieldCheck, ShieldOff, ShieldPlus, CirclePause, CirclePlay, RotateCcw, Trash2, Mail, Copy, Fingerprint, Settings2, ListChecks, Download } from '../icons';
import { Modal } from '../ui';
import { useToast } from './ctx';
import { friendly } from './common';
import { fmtN, rpc, dname, initial, avColor, isPrem, isAdm, isSusp, isNew, isDormant, fmtDate, ago, lastActive, trialEnd, refOf, csvSafe, download, dayKey, periodStart, DAY } from './common';

const FILTERS = [
  ['all', 'All', () => true],
  ['active', 'Active', (u, seen) => lastActive(u, seen) >= periodStart('week').getTime()],
  ['new', 'New', u => new Date(u.created_at).getTime() >= periodStart('week').getTime()],
  ['premium', 'Premium', isPrem],
  ['suspended', 'Suspended', isSusp],
  ['admin', 'Admins', isAdm],
  ['dormant', 'Dormant', isDormant],
  ['nosetup', 'No setup', u => !u.has_profile]
];

export default function Users({ me, users, act, reload }) {
  const toast = useToast();
  const [q, setQ] = useState(''), [filter, setFilter] = useState('all'), [sort, setSort] = useState('new'), [shown, setShown] = useState(40);
  const [open, setOpen] = useState(null);       // user id
  const [sheet, setSheet] = useState(null);     // { kind, user }
  const seen = act && act.seen ? Object.fromEntries(act.seen.map(x => [x.id, new Date(x.t).getTime()])) : {};
  const settingsTrial = 7;

  const list = useMemo(() => {
    const f = FILTERS.find(x => x[0] === filter) || FILTERS[0];
    const s = q.trim().toLowerCase();
    let l = users.filter(u => f[2](u, seen));
    if (s) l = l.filter(u => [u.name, u.email, u.school, u.course, u.id].some(v => v && String(v).toLowerCase().includes(s)));
    const t = x => x ? new Date(x).getTime() : 0;
    if (sort === 'active') l = [...l].sort((a, b) => t(b.last_sign_in_at) - t(a.last_sign_in_at));
    else if (sort === 'tests') l = [...l].sort((a, b) => b.tests_count - a.tests_count);
    else l = [...l].sort((a, b) => t(b.created_at) - t(a.created_at));
    return l;
  }, [users, q, filter, sort, act]);

  const current = open ? users.find(u => u.id === open) : null;
  const counts = FILTERS.map(([k, label, fn]) => [k, label, users.filter(u => fn(u, seen)).length]);

  function exportCsv() {
    const rows = [['Name', 'Email', 'Course', 'School', 'Target', 'Daily study', 'Role', 'Plan', 'Suspended', 'Joined', 'Last sign-in', 'Tests', 'Avg %']]
      .concat(list.map(u => [u.name, u.email, u.course, u.school, u.target_score, u.study_hours, u.role, isPrem(u) ? 'premium' : 'free', isSusp(u) ? 'yes' : 'no', u.created_at, u.last_sign_in_at, u.tests_count, u.avg_pct]));
    download('stride-users.csv', rows.map(r => r.map(csvSafe).join(',')).join('\n'));
    toast('Exported ' + (rows.length - 1) + ' accounts');
  }

  return (
    <>
      <div className="adm-search"><Search size={17} /><input className="field" placeholder="Search name, email, school, ID" value={q} onChange={e => { setQ(e.target.value); setShown(40); }} /></div>
      <div className="pills">{counts.map(([k, label, n]) => <button key={k} className={'pill' + (filter === k ? ' active' : '')} onClick={() => { setFilter(k); setShown(40); }}>{label} <span className="count">{fmtN(n)}</span></button>)}</div>
      <div className="adm-row-tools">
        <div className="seg">{[['new', 'Newest'], ['active', 'Recent sign-in'], ['tests', 'Most tests']].map(([k, l]) => <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{l}</button>)}</div>
        <button className="mini" onClick={exportCsv}><Download size={15} /> CSV</button>
      </div>
      <div className="urows">
        {!list.length && <p className="empty">No accounts match.</p>}
        {list.slice(0, shown).map(u => <button key={u.id} className="urow" onClick={() => setOpen(u.id)}>
          <span className="av" style={{ background: avColor(u) }}>{initial(u)}</span>
          <span className="ub"><b>{dname(u)}</b><small>{u.email}</small></span>
          <span className="tags"><Tags u={u} /></span></button>)}
        {list.length > shown && <button className="more-btn" onClick={() => setShown(s => s + 40)}>Show more ({list.length - shown} left)</button>}
      </div>

      {current && <UserSheet u={current} me={me} seen={seen} onClose={() => setOpen(null)} onOpen={setSheet} reload={reload} />}
      {sheet && sheet.kind === 'confirm' && <Confirm c={sheet.c} onClose={() => setSheet(null)} reload={reload} />}
      {sheet && sheet.kind !== 'confirm' && <ActionSheet kind={sheet.kind} u={sheet.user} me={me} onClose={() => setSheet(null)} reload={reload} onBack={() => setSheet(null)} />}
    </>
  );
}

function Tags({ u }) {
  return <>
    {u.is_super ? <em className="tag t-admin">Owner</em> : isAdm(u) ? <em className="tag t-admin">Admin</em> : null}
    {isPrem(u) && <em className="tag t-prem">Premium</em>}
    {isSusp(u) && <em className="tag t-susp">Suspended</em>}
    {!u.has_profile ? <em className="tag">No setup</em> : (isNew(u) && !isAdm(u) && !isPrem(u) && !isSusp(u) ? <em className="tag t-new">New</em> : null)}
  </>;
}

function UserSheet({ u, me, seen, onClose, onOpen, reload }) {
  const settingsTrial = 7;
  const toast = useToast();
  const self = u.id === me.id, adm = isAdm(u), owner = !!u.is_super, lockedAdm = (adm && !self) || owner, susp = isSusp(u), prem = isPrem(u);
  const lines = [
    ['Course', u.course || '—'], ['School', u.school || '—'], ['Target score', u.target_score ? u.target_score + '+' : '—'], ['Daily study', u.study_hours || '—'],
    ['Plan', prem ? 'Premium · ' + (u.plan_expires_at ? 'until ' + fmtDate(u.plan_expires_at) : 'lifetime') : 'Free'],
    ...(prem ? [] : [['Trial', (trialEnd(u, settingsTrial) > Date.now() ? 'Ends ' : 'Ended ') + fmtDate(trialEnd(u, settingsTrial))]]),
    ['Stride Points', String(u.stride_points || 0)],
    ['Status', susp ? 'Suspended · ' + (u.suspended_until ? fmtDate(u.suspended_until) : 'until lifted') : 'Active'],
    ...(susp && u.suspend_reason ? [['Reason', u.suspend_reason]] : []),
    ['Last active', lastActive(u, seen) ? ago(new Date(lastActive(u, seen)).toISOString()) : '—'],
    ['Joined', fmtDate(u.created_at)], ['ID', u.id.slice(0, 8) + '…']
  ];
  const act = (kind) => { onOpen({ kind, user: u }); };
  const confirmAct = (c) => onOpen({ kind: 'confirm', user: u, c });
  const items = [
    ['tests', ListChecks, 'View tests', `${fmtN(u.tests_count)} on record`],
    ['copy-email', Mail, 'Copy email', u.email],
    ['copy-id', Fingerprint, 'Copy user ID', 'For support lookups'],
    ['stats', Settings2, 'Edit user settings', 'Name, course, school, target, streak', 'gold']
  ];
  items.push(['plan', Crown, prem ? 'Change or end premium' : 'Give premium', prem ? 'Currently premium' : 'Unlock the subscription', 'gold']);
  if (u.has_profile) {
    items.push(['role', adm ? ShieldOff : ShieldPlus, adm ? 'Remove admin' : 'Make admin', owner ? 'Owner account is protected' : adm ? (self ? "You can't remove yourself" : 'Back to a normal student') : 'Full access to this console', owner || (adm && self) ? 'locked' : '']);
    if (susp) items.push(['unsuspend', CirclePlay, 'Lift suspension', 'Let them back in now', 'good']);
    else items.push(['suspend', CirclePause, 'Suspend account', lockedAdm || self ? (owner ? 'Owner account is protected' : 'Not available for admins') : 'Block access for a while', lockedAdm || self ? 'locked' : '']);
    items.push(['reset', RotateCcw, 'Reset progress', owner ? 'Owner account is protected' : 'Erase their test history', 'danger' + (owner ? ' locked' : '')]);
  }
  items.push(['delete', Trash2, 'Delete account', lockedAdm || self ? (owner ? 'Owner account is protected' : 'Not available for admins') : 'Permanently remove login and data', 'danger' + (lockedAdm || self ? ' locked' : '')]);

  const onItem = (k) => {
    if (k === 'copy-email') { navigator.clipboard.writeText(u.email).then(() => toast('Copied'), () => toast('Could not copy', true)); return; }
    if (k === 'copy-id') { navigator.clipboard.writeText(u.id).then(() => toast('Copied'), () => toast('Could not copy', true)); return; }
    if (k === 'tests' || k === 'stats' || k === 'plan' || k === 'role' || k === 'suspend' || k === 'delete') return act(k);
    if (k === 'unsuspend') return confirmAct({ title: 'Lift suspension?', text: `${dname(u)} will be able to sign in again right away.`, label: 'Lift suspension', style: 'primary', run: () => rpc('admin_unsuspend', { target: u.id }), done: 'Suspension lifted' });
    if (k === 'reset') return confirmAct({ title: 'Reset progress?', text: `This erases all ${fmtN(u.tests_count)} test results for ${dname(u)}. It can't be undone.`, label: 'Reset progress', style: 'danger', run: () => rpc('admin_reset_progress', { target: u.id }), done: 'Progress reset' });
  };

  return (
    <Modal title="" onClose={onClose} actions={[{ label: 'Close', style: 'ghost' }]}>
      <div className="u-head"><span className="av big" style={{ background: avColor(u) }}>{initial(u)}</span>
        <div style={{ minWidth: 0 }}><h3>{dname(u)}</h3><p className="muted">{u.email}</p></div></div>
      <div className="tags tags-left"><Tags u={u} /></div>
      <div className="p-stats">
        <div><div className="v">{fmtN(u.tests_count)}</div><div className="k">Tests</div></div>
        <div><div className="v">{u.avg_pct == null ? '—' : u.avg_pct + '%'}</div><div className="k">Average</div></div>
        <div><div className="v">{u.streak_count || 0}</div><div className="k">Streak</div></div>
      </div>
      <div className="info">{lines.map(([k, v]) => <div className="line" key={k}><span>{k}</span><span>{v}</span></div>)}</div>
      {!u.has_profile && <p className="muted small" style={{ margin: '10px 4px' }}>This person signed up but never finished setup, so profile actions are hidden.</p>}
      <div className="menu">{items.map(([k, I, h, p, cls]) => (
        <button key={k} className={'menu-item ' + (cls || '')} onClick={() => onItem(k)}>
          <span className="menu-ic"><I size={18} /></span><span className="menu-body"><h4>{h}</h4><p>{p}</p></span></button>))}</div>
    </Modal>
  );
}

/* Second-level sheets: plan, stats, role, suspend, reset/lift confirm, delete, tests list */
function ActionSheet({ kind, u, me, onClose, reload, onBack }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(0), [why, setWhy] = useState(''), [del, setDel] = useState(''), [streak, setStreak] = useState(String(u.streak_count || 0));
  const [nm, setNm] = useState(u.name || ''), [crs, setCrs] = useState(u.course || 'Sciences'), [sch, setSch] = useState(u.school || ''), [tgt, setTgt] = useState(String(u.target_score || '')), [hrs, setHrs] = useState(u.study_hours || '');
  const [pts, setPts] = useState(String(u.stride_points || 0)), [subs, setSubs] = useState(Array.isArray(u.subjects) ? u.subjects.join(', ') : (u.subjects || '')), [plan, setPlan] = useState(u.plan || 'free');
  const [tests, setTests] = useState(null);
  const back = { label: 'Back', style: 'ghost', close: false, onClick: onBack };
  const run = async (fn, msg) => { setBusy(true); try { await fn(); toast(msg); try { window.dispatchEvent(new CustomEvent('stride-pricing-saved')); } catch {} await reload(); onClose(); } catch (e) { toast(friendly(e), true); } finally { setBusy(false); } };

  if (kind === 'tests') {
    if (tests === null) import('../lib/supabase').then(({ supabase }) => supabase.from('tests').select('*').eq('user_id', u.id).order('date', { ascending: false }).limit(20).then(r => setTests(r.data || []), () => setTests([])));
    return <Modal title={dname(u) + ' · tests'} onClose={onClose} actions={[back]}>
      {tests === null ? <p className="muted">Loading…</p> : !tests.length ? <p className="muted">No tests yet.</p> : tests.map(t => <div className="test-item" key={t.id || t.date}><div className="test-body"><h4>{t.subject}</h4><p>{t.mode} · {fmtDate(t.date)}</p></div><div className="muted nowrap">{t.score}/{t.total}</div></div>)}
    </Modal>;
  }
  if (kind === 'stats') return <Modal title="Edit user settings" onClose={onClose} actions={[{ label: busy ? 'Saving…' : 'Save settings', style: 'primary', close: false, onClick: () => run(() => rpc('admin_set_profile', { p_user: u.id, p_streak: parseInt(streak, 10) || 0, p_name: nm, p_course: crs, p_school: sch, p_target: parseInt(tgt, 10) || null, p_hours: hrs, p_subjects: subs || null, p_plan: plan, p_points: parseInt(pts, 10) || 0 }), 'User settings updated') }, back]}>
    <label className="lbl">Name</label><input className="field" value={nm} onChange={e => setNm(e.target.value)} />
    <label className="lbl">Course</label><div className="seg">{['Sciences', 'Arts', 'Commerce'].map(c => <button key={c} className={crs === c ? 'on' : ''} onClick={() => setCrs(c)}>{c}</button>)}</div>
    <label className="lbl">School</label><input className="field" value={sch} onChange={e => setSch(e.target.value)} />
    <div className="two"><div><label className="lbl">Target score</label><input className="field" type="number" value={tgt} onChange={e => setTgt(e.target.value)} /></div>
    <div><label className="lbl">Study hours</label><input className="field" value={hrs} onChange={e => setHrs(e.target.value)} /></div></div>
    <label className="lbl">Streak count</label><input className="field" type="number" min="0" value={streak} onChange={e => setStreak(e.target.value)} />
    <label className="lbl">Subjects (comma separated)</label><input className="field" value={subs} onChange={e => setSubs(e.target.value)} placeholder="English, Mathematics, Physics, Chemistry" />
    <div className="two"><div><label className="lbl">Plan</label><div className="seg">{['free','premium'].map(c => <button key={c} className={plan === c ? 'on' : ''} onClick={() => setPlan(c)}>{c}</button>)}</div></div>
    <div><label className="lbl">Stride Points</label><input className="field" type="number" min="0" value={pts} onChange={e => setPts(e.target.value)} /></div></div>
  </Modal>;
  if (kind === 'plan') {
    const prem = isPrem(u), opts = [['1 month', 30], ['3 months', 90], ['1 year', 365], ['Lifetime', null]];
    const set = days => run(() => rpc('admin_set_plan', { target: u.id, new_plan: 'premium', expires: days == null ? null : new Date(Date.now() + days * DAY).toISOString() }), 'Premium set');
    const end = () => run(() => rpc('admin_set_plan', { target: u.id, new_plan: 'free', expires: null }), 'Moved to free');
    return <Modal title={prem ? 'Premium for ' + dname(u) : 'Give premium'} onClose={onClose} actions={[{ label: prem ? 'Set premium' : 'Give premium', style: 'primary', close: false, onClick: () => set(opts[pick][1]) }, ...(prem ? [{ label: 'End premium', style: 'danger', close: false, onClick: end }] : []), back]}>
      <p className="muted">{prem ? 'Pick a new length to replace the current one, or end premium.' : 'Choose how long this account keeps premium.'}</p>
      <Picker opts={opts} value={pick} onChange={setPick} />
    </Modal>;
  }
  if (kind === 'role') {
    const adm = isAdm(u);
    return <Modal title={adm ? 'Remove admin?' : 'Make admin?'} onClose={onClose} actions={[{ label: adm ? 'Remove admin' : 'Make admin', style: adm ? 'danger' : 'primary', close: false, onClick: () => run(() => rpc('admin_set_role', { target: u.id, new_role: adm ? 'user' : 'admin' }), adm ? 'Admin removed' : 'Now an admin') }, back]}>
      <p className="muted">{adm ? dname(u) + ' goes back to a normal student account.' : dname(u) + ' gets full access to this console.'}</p>
    </Modal>;
  }
  if (kind === 'suspend') {
    const opts = [['1 day', 1], ['7 days', 7], ['30 days', 30], ['Until lifted', null]];
    return <Modal title={'Suspend ' + dname(u)} onClose={onClose} actions={[{ label: 'Suspend account', style: 'danger', close: false, onClick: () => { const d = opts[pick][1]; run(() => rpc('admin_suspend', { target: u.id, until_at: d == null ? null : new Date(Date.now() + d * DAY).toISOString(), why }), 'Account suspended'); } }, back]}>
      <p className="muted">They'll be signed out and blocked until the time is up or you lift it.</p>
      <Picker opts={opts} value={pick} onChange={setPick} />
      <textarea className="field" maxLength={200} placeholder="Reason (they will see this)" value={why} onChange={e => setWhy(e.target.value)} style={{ marginTop: 12, minHeight: 80 }} />
    </Modal>;
  }
  if (kind === 'confirm') return null;
  if (kind === 'delete') return <Modal title="Delete this account?" onClose={onClose} actions={[{ label: 'Delete forever', style: 'danger', close: false, onClick: () => { if (del.trim() !== 'DELETE') return toast('Type DELETE first', true); run(() => rpc('admin_delete_user', { target: u.id }), 'Account deleted'); } }, back]}>
    <p className="muted">{dname(u)} ({u.email}) loses their login, profile and every test. This can't be undone.</p>
    <input className="field" placeholder="Type DELETE to confirm" autoComplete="off" value={del} onChange={e => setDel(e.target.value)} style={{ marginTop: 14 }} />
  </Modal>;
  return null;
}

function Confirm({ c, onClose, reload }) {
  const toast = useToast(); const [busy, setBusy] = useState(false);
  return <Modal title={c.title} onClose={onClose} actions={[{ label: busy ? 'Working…' : c.label, style: c.style, close: false, onClick: async () => { setBusy(true); try { await c.run(); toast(c.done); await reload(); onClose(); } catch (e) { toast(friendly(e), true); setBusy(false); } } }, { label: 'Cancel', style: 'ghost' }]}><p className="muted">{c.text}</p></Modal>;
}

export function Picker({ opts, value, onChange }) {
  return <div className="picker">{opts.map(([l], i) => <button key={l} className={'pk' + (value === i ? ' on' : '')} onClick={() => onChange(i)}>{l}</button>)}</div>;
}
