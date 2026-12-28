import { confetti, eggTap, EGGS } from '../lib/fx';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Sun, Moon, SunMoon, LogOut, ChevronRight, Download, Shield, MessageCircle, LifeBuoy, CreditCard, Bell, KeyRound, Trash2, Flame, Zap, CalendarCheck, Calculator, BookOpen, Timer, Trophy, Sparkles, Image, LayoutGrid, Settings2 } from '../icons';
import { Modal, useUI } from '../ui';
import { nextMode, useTheme, usePrefs, setPref } from '../lib/theme';
import { accessInfo, getGoal } from '../lib/goal';
import { effStreak } from '../lib/streak';
import { hasCombo } from '../lib/subjects';
import { notifState, notifOn, toggleNotifications } from '../lib/notify';
import { pct, fmtDate } from '../lib/data';
import { buildAnalytics } from './Stats';
import { swr } from '../lib/swr';
import { wipeChats } from '../lib/chats';
import { usePoints, spend, SHOP } from '../lib/points';
import Mascot, { COLOURS } from '../components/Mascot';
import { SKINS, ITEMS, useBuddy, saveBuddy, unlockState } from '../lib/buddy';

const LABEL = { dark: 'Dark', light: 'Light', auto: 'Match my phone' };
function badges(p, tests, pts) {
  const streak = (p && p.streak_count) || 0;
  const avg = sub => { const r = tests.filter(t => t.subject === sub && t.total); return r.length >= 5 ? r.reduce((a, t) => a + t.score / t.total * 100, 0) / r.length : 0; };
  return [
    { I: Flame, t: 'Streak starter', s: '3-day streak', on: streak >= 3 }, { I: Zap, t: 'Fire keeper', s: '7-day streak', on: streak >= 7 },
    { I: CalendarCheck, t: 'Month strong', s: '30-day streak', on: streak >= 30 }, { I: Calculator, t: 'Math master', s: '75%+ avg in 5+ tests', on: avg('Mathematics') >= 75 },
    { I: BookOpen, t: 'English ace', s: '75%+ avg in 5+ tests', on: avg('English') >= 75 }, { I: Timer, t: 'Mock ready', s: 'Finish a mock', on: tests.some(t => t.mode === 'mock') },
    { I: Trophy, t: 'Perfect score', s: 'Score 100% once', on: tests.some(t => t.total && t.score === t.total) },
    { I: Zap, t: 'Points starter', s: 'Earn 100 Stride Points', on: pts.balance >= 100 || pts.history.some(h => h.amt > 0) },
    { I: Sparkles, t: 'Points pro', s: 'Hold 500 Stride Points', on: pts.balance >= 500 },
    { I: Trophy, t: 'Points legend', s: 'Hold 2000 Stride Points', on: pts.balance >= 2000 },
    { I: CalendarCheck, t: 'Challenge crusher', s: 'Claim a weekly challenge', on: Object.keys(pts.claimed).some(k => k.startsWith('ch:')) },
    { I: BookOpen, t: 'Note reader', s: 'Read 10 notes', on: Object.keys(pts.claimed).filter(k => k.startsWith('note:')).length >= 10 },
    { I: Timer, t: 'Test regular', s: 'Finish 25 tests', on: tests.length >= 25 },
    { I: Flame, t: 'Golden badge', s: 'Buy it with 500 points', on: !!pts.owned.gold }];
}

export default function Profile({ user, profile, tests, subjects, access, channelLink, onLogout }) {
  const ui = useUI(), mode = useTheme(), prefs = usePrefs(), ThemeIcon = mode === 'light' ? Sun : mode === 'dark' ? Moon : SunMoon;
  const [dlg, setDlg] = useState(null), [, tick] = useState(0), [pw, setPw] = useState({ cur: '', nw: '', cf: '' }), [busy, setBusy] = useState(false);
  const [canInstall, setCanInstall] = useState(!!window.__bip);
  useEffect(() => { const f = () => setCanInstall(true); window.addEventListener('stride-bip', f); return () => window.removeEventListener('stride-bip', f); }, []);
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const name = profile.name || user.email.split('@')[0], a = buildAnalytics(tests, subjects), ai = accessInfo(access), g = getGoal(profile, user.id);
  const st = notifState(), on = notifOn(), pts = usePoints(user.id), badgeList = badges(profile, tests, pts), earned = badgeList.filter(b => b.on).length;
  const buddy = useBuddy(user.id);
  const buddyCtx = { streak: effStreak(profile), badges: earned, owned: pts.owned };
  const pickBuddy = (kind, def) => {
    const u = unlockState(def, buddyCtx);
    if (!u.open) {
      if (u.cost) {
        if (pts.balance < u.cost) return ui.toast(def.name + ' needs ' + u.cost + ' Stride Points — you have ' + pts.balance);
        if (!spend(user.id, u.cost, 'Buddy ' + def.name, o => { o.buddyItems = { ...(o.buddyItems || {}), [def.id]: true }; })) return ui.toast('Not enough points');
        ui.toast(def.name + ' unlocked for your Buddy');
      } else return ui.toast(def.name + ' unlocks with: ' + u.why);
    }
    saveBuddy(user.id, { ...buddy, [kind]: def.id });
  };

  async function install() {
    if (window.__bip) { window.__bip.prompt(); const { outcome } = await window.__bip.userChoice; if (outcome === 'accepted') setCanInstall(false); window.__bip = null; }
    else if (ios) setDlg('ios'); else ui.toast('To install, open this page in Chrome, Edge, or Samsung Internet and use the browser menu.');
  }
  async function changePw() {
    if (!pw.cur) return ui.toast('Enter your current password');
    if (pw.nw.length < 6) return ui.toast('New password must be at least 6 characters');
    if (pw.nw !== pw.cf) return ui.toast('New passwords do not match');
    setBusy(true);
    const v = await supabase.auth.signInWithPassword({ email: user.email, password: pw.cur });
    if (v.error) { setBusy(false); return ui.toast(/invalid login credentials/i.test(v.error.message) ? 'Current password is incorrect' : v.error.message); }
    const u = await supabase.auth.updateUser({ password: pw.nw }); setBusy(false);
    if (u.error) return ui.toast(u.error.message);
    setDlg(null); setPw({ cur: '', nw: '', cf: '' }); ui.toast('Password updated');
  }
  async function del() {
    await supabase.from('tests').delete().eq('user_id', user.id); await supabase.from('profiles').delete().eq('id', user.id);
    await onLogout();
  }
  const Item = ({ I, h, p, tag, onClick, danger, href }) => {
    const inner = <><span className="menu-ic"><I size={20} /></span><span className="menu-body"><h4>{h}</h4><p>{p}</p></span>{tag ? <span className="tag">{tag}</span> : <ChevronRight size={18} />}</>;
    return href ? <a className={'menu-item' + (danger ? ' danger' : '')} href={href} target="_blank" rel="noopener noreferrer" onClick={onClick}>{inner}</a> : <button className={'menu-item' + (danger ? ' danger' : '')} onClick={onClick}>{inner}</button>;
  };
  return (
    <>
      <header className="top-header"><h1>Profile</h1></header>
      <div className="panel profile-card">
        <div className="avatar">{name.charAt(0).toUpperCase()}</div><h2>{name}</h2><p className="mail">{user.email}</p>
        <div className="p-stats"><div><div className="v">{tests.length}</div><div className="k">Tests</div></div><div><div className="v">{effStreak(profile)}</div><div className="k">Streak</div></div><div><div className="v">{a.overall}%</div><div className="k">Average</div></div></div>
        <div className="info">
          <div className="line"><span>Unique ID</span><span>{'STR-' + user.id.replace(/-/g, '').slice(0, 5).toUpperCase()}</span></div>
          <div className="line"><span>Course</span><span>{profile.course || 'Sciences'}</span></div>
          <button className="line tap" onClick={() => ui.openSubjects()}><span>My subjects</span><span className="accent">{hasCombo(profile) ? '4 chosen' : 'Set'}</span></button>
          <button className="line tap" onClick={() => ui.openGoal()}><span>Target course</span><span className="accent">{g ? g.course : 'Set'}</span></button>
          <div className="line"><span>Member since</span><span>{user.created_at ? fmtDate(user.created_at) : '—'}</span></div>
        </div>
      </div>
      <div className="panel buddy-panel">
        <div className="buddy-head"><Mascot colour={buddy.colour} item={buddy.item} size={92} mood="proud" follow interactive enter />
          <div><h3>My Stride Buddy</h3><p className="muted small">Tap him. Dress him. He cheers your streak on Home.</p>
          <p className="muted small">{pts.balance} pts · {effStreak(profile)}-day streak · {earned} badges</p></div></div>
        <h4 className="buddy-label">Skin colour</h4>
        <div className="buddy-swatches">{SKINS.map(sk => { const u = unlockState(sk, buddyCtx); return (
          <button key={sk.id} type="button" className={'buddy-swatch' + (buddy.colour === sk.id ? ' on' : '') + (u.open ? '' : ' locked')} onClick={() => pickBuddy('colour', sk)} aria-label={sk.name + (u.open ? '' : ' locked, ' + sk.why)}>
            <span style={{ background: 'radial-gradient(circle at 32% 82%, ' + COLOURS[sk.id][0] + ', ' + COLOURS[sk.id][1] + ' 55%, ' + COLOURS[sk.id][2] + ')' }} />
            <small>{u.open ? sk.name : '🔒 ' + sk.why}</small></button>); })}</div>
        <h4 className="buddy-label">Accessory</h4>
        <div className="buddy-items">{ITEMS.map(it => { const u = unlockState(it, buddyCtx); return (
          <button key={it.id} type="button" className={'buddy-item' + (buddy.item === it.id ? ' on' : '') + (u.open ? '' : ' locked')} onClick={() => pickBuddy('item', it)}>
            <Mascot colour={buddy.colour} item={it.id} size={44} />
            <small>{it.name}{u.open ? '' : ' · 🔒 ' + it.why}</small></button>); })}</div>
      </div>
      <div className="panel menu">
        <Item I={Sparkles} h="Stride Points" p={pts.balance + ' points · earn from plans, challenges, tests'} tag={String(pts.balance)} onClick={() => setDlg('points')} />
        <Item I={Trophy} h="Badges" p={earned + ' of ' + badgeList.length + ' earned'} tag={earned + '/' + badgeList.length} onClick={() => setDlg('badges')} />
      </div>
      {profile.role === 'admin' && <button className="admin-entry" onClick={() => ui.openAdmin()}>
        <span className="menu-ic"><Shield size={20} /></span>
        <span className="menu-body"><h4>Admin panel</h4><p>Manage the platform</p></span>
        <ChevronRight size={18} /></button>}
      <div className="panel menu">
        {canInstall || (ios && !standalone) ? <Item I={Download} h="Install Stride" p="Add to your home screen" onClick={install} /> : null}
        <Item I={MessageCircle} h="Join the channel" p="Updates, tips & new features" href={channelLink || undefined} onClick={e => { if (!channelLink) { e.preventDefault(); ui.toast('Channel link not set yet'); } }} />
        <Item I={LifeBuoy} h="Help & support" p="Reach an admin" onClick={() => setDlg('help')} />
        <Item I={CreditCard} h="Subscription plan" p={ai.sub} tag={ai.tag} onClick={() => ui.openUpgrade()} />
        <Item I={ThemeIcon} h="Appearance" p={LABEL[mode] + ' · ' + (prefs.ui === 'glass' ? 'Liquid glass' : 'Flat')} onClick={() => setDlg('appearance')} />
        <Item I={Bell} h="Notifications" p={st === 'denied' ? 'Allow notifications in browser settings' : 'Daily streak reminders'} tag={st === 'unsupported' ? 'N/A' : st === 'denied' ? 'Blocked' : on ? 'On' : 'Enable'} onClick={async () => { ui.toast(await toggleNotifications()); tick(v => v + 1); }} />
        <Item I={KeyRound} h="Change password" p="Update your sign-in password" onClick={() => setDlg('pw')} />
      </div>
      <div className="panel menu">
        <Item I={Trash2} h="Delete account" p="Erase all data permanently" danger onClick={() => setDlg('del')} />
        <Item I={LogOut} h="Log out" p="Sign out of this device" onClick={onLogout} />
      </div>
      <p className="foot-note" onClick={()=>eggTap('floyd',7,()=>{confetti(90);alert(EGGS.floyd.title+"\n"+EGGS.floyd.body)})}>Stride v17.23.0 &bull; Built for focus<br /><strong>Powered by JVR</strong></p>
      {dlg === 'badges' && <Modal title="Badges" onClose={() => setDlg(null)} actions={[{ label: 'Done', style: 'primary' }]}>
        <p className="muted">{earned} of {badgeList.length} earned. Keep your streak, finish challenges and stack Stride Points.</p>
        <div className="badge-grid">{badgeList.map(b => <div key={b.t} className={'badge-card' + (b.on ? '' : ' locked')}><b.I size={20} /><span><b>{b.t}</b><small>{b.s}</small></span></div>)}</div></Modal>}
      {dlg === 'points' && <Modal title="Stride Points" onClose={() => setDlg(null)} actions={[{ label: 'Done', style: 'primary' }]}>
        <div className="points-hero"><b>{pts.balance}</b><span>Stride Points{pts.owned.freezes ? ' · ' + pts.owned.freezes + ' streak freeze' + (pts.owned.freezes > 1 ? 's' : '') : ''}{pts.owned.doubleUntil > Date.now() ? ' · 2x active' : ''}</span></div>
        <p className="muted small">Earn: plan task +10 · note read +5 · test +10 and +2 per correct · weekly challenge up to +375.</p>
        <h4 style={{margin:'14px 0 8px'}}>Spend points</h4>
        <div className="menu">{SHOP.map(item => { const ownedOnce = item.once && pts.owned[item.id === 'notes' ? 'notePack' : 'gold'];
          return <button key={item.id} className="menu-item" disabled={ownedOnce || pts.balance < item.cost} style={{opacity: ownedOnce || pts.balance < item.cost ? .45 : 1}}
            onClick={() => { if (spend(user.id, item.cost, 'Bought ' + item.name, item.apply)) ui.toast(item.name + ' unlocked'); }}>
            <span className="menu-body"><h4>{item.name}</h4><p>{item.desc}</p></span><span className="tag">{ownedOnce ? 'Owned' : item.cost + ' pts'}</span></button>; })}</div>
        <h4 style={{margin:'14px 0 8px'}}>History</h4>
        {pts.history.length ? pts.history.slice(0, 15).map((h, i) => <div className="line" key={i} style={{display:'flex',justifyContent:'space-between',padding:'7px 0'}}><span>{h.reason}</span><b style={{color: h.amt > 0 ? 'var(--green,#4caf50)' : 'inherit'}}>{h.amt > 0 ? '+' : ''}{h.amt}</b></div>) : <p className="muted">No points yet. Finish a plan task today.</p>}
      </Modal>}
      {dlg === 'appearance' && <Modal title="Appearance" onClose={() => setDlg(null)} actions={[{ label: 'Done', style: 'primary' }]}>
        <div className="menu">
        <Item I={ThemeIcon} h="Theme" p={LABEL[mode]} tag="Change" onClick={nextMode} />
        <Item I={Sparkles} h="Interface style" p={prefs.ui === 'glass' ? 'Liquid glass' : 'Flat'} tag={prefs.ui === 'glass' ? 'Glass' : 'Flat'} onClick={() => setPref('ui', prefs.ui === 'glass' ? 'flat' : 'glass')} />
        <Item I={Image} h="Background" p="Colour glow behind screens" tag={prefs.bg ? 'On' : 'Off'} onClick={() => setPref('bg', !prefs.bg)} />
        <Item I={LayoutGrid} h="Dot grid" p="Black dots over background" tag={prefs.dots ? 'On' : 'Off'} onClick={() => setPref('dots', !prefs.dots)} />
        </div></Modal>}
      {dlg === 'help' && <Modal title="Help & support" onClose={() => setDlg(null)} actions={[{ label: 'Message Admin', style: 'primary', onClick: () => { location.href = 'https://wa.me/2348129341178'; } }]}><p>Reach an admin for account issues.</p><p><strong>Admin Contact:</strong> 08129341178</p></Modal>}
      {dlg === 'ios' && <Modal title="Install on iPhone/iPad" onClose={() => setDlg(null)} actions={[{ label: 'Got it', style: 'primary' }]}><p>Apple requires you to add the app to your Home Screen manually:</p><ol className="steps-plain"><li>Tap the <b>Share</b> button in Safari.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b> in the top right corner.</li></ol></Modal>}
      {dlg === 'del' && <Modal title="Delete account?" onClose={() => setDlg(null)} actions={[{ label: 'Yes, delete', style: 'danger', onClick: del }]}><p>This permanently erases your profile and tests.</p></Modal>}
      {dlg === 'pw' && <Modal title="Change password" onClose={() => setDlg(null)} actions={[{ label: busy ? 'Updating…' : 'Update password', style: 'primary', close: false, onClick: changePw }, { label: 'Cancel', style: 'ghost' }]}>
        <p>Enter your current password, then choose a new one.</p>
        <input className="field" type="password" placeholder="Current password" autoComplete="current-password" value={pw.cur} onChange={e => setPw({ ...pw, cur: e.target.value })} />
        <input className="field" type="password" placeholder="New password (at least 6 characters)" autoComplete="new-password" value={pw.nw} onChange={e => setPw({ ...pw, nw: e.target.value })} />
        <input className="field" type="password" placeholder="Confirm new password" autoComplete="new-password" value={pw.cf} onChange={e => setPw({ ...pw, cf: e.target.value })} /></Modal>}
    </>
  );
}
