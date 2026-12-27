import { CSelect } from '../ui';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { SCHOOLS } from '../lib/schools';
import { GROUPS, LOCKED, DEFAULT_COMBO } from '../lib/subjects';
import { bindDevice, clearBinding } from '../lib/device';
import { lsSet, lsGet } from '../lib/swr';
import { nextMode } from '../lib/theme';
import { SunMoon } from '../icons';

export default function Login() {
  const [tab, setTab] = useState('signup'), [step, setStep] = useState(1), [busy, setBusy] = useState(false), [lock, setLock] = useState(false);
  const [msg, setMsg] = useState(() => { const n = lsGet('stride_login_notice'); try { localStorage.removeItem('stride_login_notice'); } catch {} return n ? { t: n, k: 'err' } : null; });
  const [f, setF] = useState({ name: '', age: '', course: 'Sciences', phone: '', email: '', password: '', school: '', target: '250', hours: '1-2' });
  const [si, setSi] = useState({ email: '', pass: '' });
  const [picked, setPicked] = useState(() => new Set(DEFAULT_COMBO.sciences));
  const set = (k, v) => setF(o => ({ ...o, [k]: v }));
  const key = f.course.toLowerCase(), locked = LOCKED[key] || ['English'], list = GROUPS[key] || GROUPS.sciences;
  useEffect(() => { setPicked(new Set(DEFAULT_COMBO[key] || ['English'])); }, [f.course]);
  const err = t => setMsg({ t, k: 'err' });

  async function isAdmin(id) { try { const { data } = await supabase.from('profiles').select('role').eq('id', id).single(); return !!data && data.role === 'admin'; } catch { return false; } }
  async function afterAuth(user) {
    lsSet('stride_last_active', String(Date.now()));
    if (!bindDevice(user.id, await isAdmin(user.id))) { await supabase.auth.signOut(); setLock(true); return false; }
    return true;
  }
  async function signIn(e) {
    e.preventDefault(); if (busy) return;
    if (!navigator.onLine) return err('You are offline. Connect to sign in.');
    if (!si.email || !si.pass) return err('Enter your email and password.');
    setBusy(true); setMsg(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email: si.email.trim(), password: si.pass });
    if (error) { setBusy(false); return err(/invalid/i.test(error.message) ? 'Wrong email or password.' : /email not confirmed/i.test(error.message) ? 'This account needs email confirmation. Check your inbox, or ask an admin to confirm it.' : error.message); }
    await afterAuth(data.user); setBusy(false);
  }
  function next(e) {
    e.preventDefault();
    if (!f.name.trim()) return err('Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return err('Enter a valid email address.');
    if (f.password.length < 6) return err('Password must be at least 6 characters.');
    setMsg(null); setStep(2);
  }
  function flip(n) {
    if (locked.includes(n)) return;
    const s = new Set(picked);
    if (s.has(n)) s.delete(n); else if (s.size >= 4) return err('You can only pick 4. Remove one first.'); else s.add(n);
    setMsg(null); setPicked(s);
  }
  async function finish() {
    if (!f.school) return err('Please select your school.');
    if (picked.size !== 4) return err('Pick exactly 4 subjects.');
    setBusy(true); setMsg(null);
    try {
      const email = f.email.trim(), subjects = [...picked];
      let { data: a, error: ae } = await supabase.auth.signInWithPassword({ email, password: f.password });
      if (ae && /invalid login credentials/i.test(ae.message)) {
        const r = await supabase.auth.signUp({ email, password: f.password, options: { emailRedirectTo: window.location.origin + '/', data: { course: f.course, subjects, name: f.name.trim() } } });
        if (r.error) { setBusy(false); return err(/already registered|user already/i.test(r.error.message) ? 'That email already has an account. Try signing in instead.' : r.error.message); }
        if (!r.data.session) { setBusy(false); return err('Email confirmation is still on. Turn off "Confirm email" in Supabase › Authentication › Providers › Email.'); }
        a = r.data;
      } else if (ae) { setBusy(false); return err(/email not confirmed/i.test(ae.message) ? 'This account needs email confirmation. Ask an admin to confirm it.' : ae.message); }
      const id = a.user.id;
      const payload = { id, name: f.name.trim() || email.split('@')[0], course: f.course, school: f.school, target_score: parseInt(f.target, 10), study_hours: f.hours, subjects, updated_at: new Date().toISOString() };
      let { error: de } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });
      if (de && /subjects/i.test(de.message || '')) { const p2 = { ...payload }; delete p2.subjects; ({ error: de } = await supabase.from('profiles').upsert(p2, { onConflict: 'id' })); }
      lsSet('stride_subjects_' + id, JSON.stringify(subjects));
      supabase.auth.updateUser({ data: { course: f.course, subjects, name: payload.name } }).then(() => {}, () => {});
      if (de) { setBusy(false); return err('Failed to save data: ' + de.message); }
      await afterAuth(a.user); setBusy(false);
    } catch (e) { setBusy(false); err('Something went wrong: ' + (e.message || e)); }
  }

  return (
    <main className="login">
      <button className="round-btn glass-btn theme-fab" onClick={nextMode} aria-label="Change theme"><SunMoon size={20} /></button>
      <section className="login-hero">
        <img src="icons/icon-512.png" alt="Stride" className="login-logo" />
        <p className="eyebrow">Stride · JAMB Prep</p>
        <h1>{tab === 'signup' ? 'Welcome.' : 'Welcome back.'}</h1>
        <p className="greet-sub">Let's get you prepped for JAMB — 8,800 questions, daily plans, notes, challenges and Stride Points, on any screen.</p>
        <ul className="login-points"><li>Daily plan + weekly challenge, auto</li><li>3,000 simple notes, new shuffle daily</li><li>AI tutor corrects your wrong answers</li></ul>
      </section>
      <section className="login-main">
      <div className="tabs" role="tablist"><button className={tab === 'signup' ? 'on' : ''} onClick={() => { setTab('signup'); setMsg(null); }}>Sign up</button><button className={tab === 'signin' ? 'on' : ''} onClick={() => { setTab('signin'); setMsg(null); }}>Sign in</button></div>

      {tab === 'signin' && <form onSubmit={signIn} className="panel login-card">
        <label>Email<input className="field" type="email" autoComplete="email" inputMode="email" value={si.email} onChange={e => setSi({ ...si, email: e.target.value })} /></label>
        <label>Password<input className="field" type="password" autoComplete="current-password" value={si.pass} onChange={e => setSi({ ...si, pass: e.target.value })} /></label>
        {msg && <p className={'status ' + msg.k} role="alert">{msg.t}</p>}
        <button className="start-btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form>}

      {tab === 'signup' && step === 1 && <form onSubmit={next} className="panel login-card">
        <label>Full name<input className="field" autoComplete="name" value={f.name} onChange={e => set('name', e.target.value)} /></label>
        <div className="two"><label>Age<input className="field" type="number" min="10" max="60" value={f.age} onChange={e => set('age', e.target.value)} /></label>
          <label>Course<CSelect value={f.course} onChange={v => set('course', v)} placeholder="Course" options={['Sciences','Arts','Commerce'].map(x=>[x,x])} /></label></div>
        <label>Phone<input className="field" type="tel" autoComplete="tel" value={f.phone} onChange={e => set('phone', e.target.value)} /></label>
        <label>Email<input className="field" type="email" autoComplete="email" inputMode="email" value={f.email} onChange={e => set('email', e.target.value)} /></label>
        <label>Password<input className="field" type="password" autoComplete="new-password" value={f.password} onChange={e => set('password', e.target.value)} /></label>
        {msg && <p className={'status ' + msg.k} role="alert">{msg.t}</p>}
        <button className="start-btn">Continue</button></form>}

      {tab === 'signup' && step === 2 && <div className="panel login-card">
        <label>School of choice<CSelect value={f.school} onChange={v => set('school', v)} placeholder="Select your school" options={SCHOOLS.map(s=>[s,s])} /></label>
        <div className="two"><label>Target score<CSelect value={f.target} onChange={v => set('target', v)} placeholder="Target score" options={['200','250','300','350'].map(v=>[v,v+'+'])} /></label>
          <label>Daily study<CSelect value={f.hours} onChange={v => set('hours', v)} placeholder="Daily study" options={[['<1','Less than 1 hr'],['1-2','1 - 2 hrs'],['3-5','3 - 5 hrs'],['5+','5+ hrs']]} /></label></div>
        <div className="subj-head"><span>{locked.join(' and ')} {locked.length > 1 ? 'are' : 'is'} compulsory</span><small>{picked.size}/4</small></div>
        <div className="sp-chips">{list.map(n => <button key={n} type="button" className={'sp-chip' + (picked.has(n) ? ' on' : '') + (locked.includes(n) ? ' locked' : '')} onClick={() => flip(n)}>{n}</button>)}</div>
        {msg && <p className={'status ' + msg.k} role="alert">{msg.t}</p>}
        <button className="start-btn" disabled={busy} onClick={finish}>{busy ? 'Saving…' : 'Complete Setup'}</button>
        <button type="button" className="link" onClick={() => { setStep(1); setMsg(null); }}>Back</button></div>}

      </section>
      {lock && <div className="modal"><div className="modal-back" /><div className="modal-card"><h3>This device belongs to another account</h3><p className="muted">Each student gets one device. Ask an admin, or switch accounts to clear the lock.</p>
        <div className="modal-actions"><button className="m-btn primary" onClick={() => { clearBinding(); setLock(false); }}>Switch account (clear binding)</button></div></div></div>}
    </main>
  );
}
