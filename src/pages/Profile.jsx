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

const LABEL = { dark: 'Dark', light: 'Light', auto: 'Match my phone' };
function badges(p, tests) {
  const streak = (p && p.streak_count) || 0;
  const avg = sub => { const r = tests.filter(t => t.subject === sub && t.total); return r.length >= 5 ? r.reduce((a, t) => a + t.score / t.total * 100, 0) / r.length : 0; };
  return [
    { I: Flame, t: 'Streak starter', s: '3-day streak', on: streak >= 3 }, { I: Zap, t: 'Fire keeper', s: '7-day streak', on: streak >= 7 },
    { I: CalendarCheck, t: 'Month strong', s: '30-day streak', on: streak >= 30 }, { I: Calculator, t: 'Math master', s: '75%+ avg in 5+ tests', on: avg('Mathematics') >= 75 },
    { I: BookOpen, t: 'English ace', s: '75%+ avg in 5+ tests', on: avg('English') >= 75 }, { I: Timer, t: 'Mock ready', s: 'Finish a mock', on: tests.some(t => t.mode === 'mock') },
    { I: Trophy, t: 'Perfect score', s: 'Score 100% once', on: tests.some(t => t.total && t.score === t.total) }];
}

export default function Profile({ user, profile, tests, subjects, access, channelLink, onLogout }) {
  const ui = useUI(), mode = useTheme(), prefs = usePrefs(), ThemeIcon = mode === 'light' ? Sun : mode === 'dark' ? Moon : SunMoon;
  const [dlg, setDlg] = useState(null), [, tick] = useState(0), [pw, setPw] = useState({ cur: '', nw: '', cf: '' }), [busy, setBusy] = useState(false);
  const [canInstall, setCanInstall] = useState(!!window.__bip);
  useEffect(() => { const f = () => setCanInstall(true); window.addEventListener('stride-bip', f); return () => window.removeEventListener('stride-bip', f); }, []);
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const name = profile.name || user.email.split('@')[0], a = buildAnalytics(tests, subjects), ai = accessInfo(access), g = getGoal(profile, user.id);
  const st = notifState(), on = notifOn();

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
      <div className="panel"><div className="panel-head"><h3>Badges</h3><small>earned</small></div>
        <div className="badge-grid">{badges(profile, tests).map(b => <div key={b.t} className={'badge-card' + (b.on ? '' : ' locked')}><b.I size={20} /><span><b>{b.t}</b><small>{b.s}</small></span></div>)}</div></div>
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
      <p className="foot-note">Stride v17.16.1 &bull; Built for focus<br /><strong>Powered by JVR</strong></p>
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
