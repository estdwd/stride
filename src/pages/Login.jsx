import { CSelect } from '../ui';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { SCHOOLS } from '../lib/schools';
import { GROUPS, LOCKED, DEFAULT_COMBO } from '../lib/subjects';
import { bindDevice, clearBinding } from '../lib/device';
import { lsSet, lsGet } from '../lib/swr';
import { nextMode } from '../lib/theme';
import { SunMoon, Eye, EyeOff, ArrowLeft } from '../icons';
import Mascot from '../components/Mascot';
import LoginBuddy from '../components/LoginBuddy';

export default function Login({ recoveryMode = false, onRecoveryDone } = {}) {
  const [tab, setTab] = useState('signin'), [step, setStep] = useState(1), [busy, setBusy] = useState(false), [lock, setLock] = useState(false);
  const [msg, setMsg] = useState(() => { const n = lsGet('stride_login_notice'); try { localStorage.removeItem('stride_login_notice'); } catch {} return n ? { t: n, k: 'err' } : null; });
  const [f, setF] = useState({ name: '', age: '', course: 'Sciences', phone: '', email: '', password: '', school: '', target: '250', hours: '1-2' });
  const [si, setSi] = useState({ email: '', pass: '' }); const [recovery,setRecovery]=useState(recoveryMode); const [newPass,setNewPass]=useState(''); const [newPass2,setNewPass2]=useState(''); const [saved,setSaved]=useState(false); const [sentTo,setSentTo]=useState(''); const [cool,setCool]=useState(0);
  const [showPass,setShowPass]=useState(false); const [view,setView]=useState('landing'); const [names,setNames]=useState({first:'',last:''});
  const mainRef=useRef(null); const [kb,setKb]=useState(false);
  const setName=(k,v)=>{const n={...names,[k]:v};setNames(n);set('name',(n.first+' '+n.last).trim());};
  const [picked, setPicked] = useState(() => new Set(DEFAULT_COMBO.sciences));
  const set = (k, v) => setF(o => ({ ...o, [k]: v }));
  const key = f.course.toLowerCase(), locked = LOCKED[key] || ['English'], list = GROUPS[key] || GROUPS.sciences;
  useEffect(() => { setPicked(new Set(DEFAULT_COMBO[key] || ['English'])); }, [f.course]);
  const err = t => setMsg({ t, k: 'err' });
  useEffect(()=>{if(!cool)return;const t=setTimeout(()=>setCool(c=>c-1),1000);return()=>clearTimeout(t)},[cool]);

  async function isAdmin(id) { try { const { data } = await supabase.from('profiles').select('role,is_super,is_admin').eq('id', id).single(); return !!data && (data.is_super === true || data.is_admin === true || /admin/i.test(String(data.role || ''))); } catch { return false; } }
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
        if (!r.data.session) { setBusy(false); setTab('signin');return ok('Account created. Verify your email from the link we sent, then sign in.'); }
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

  const ok=t=>setMsg({t,k:'ok'});
  async function forgot(){if(busy||cool>0)return;const email=(si.email||f.email).trim();if(!/^\S+@\S+\.\S+$/.test(email))return err('Enter your email above first, then tap Forgot password.');
    if(!navigator.onLine)return err('You are offline. Connect, then tap Forgot password again.');
    setBusy(true);setMsg(null);const{error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/'});
    setBusy(false);if(error)return err(/rate|too many|seconds/i.test(error.message)?'Too many reset emails. Wait a minute, then try again.':error.message);
    setSentTo(email);setCool(30);ok('Reset link sent to '+email+'. Open it on this phone, then choose a new password. Check spam too.');}
  async function saveNewPass(e){e.preventDefault();if(busy)return;if(newPass.length<6)return err('Password must be at least 6 characters.');
    if(newPass!==newPass2)return err('The two passwords do not match. Type them again.');
    setBusy(true);setMsg(null);const{error}=await supabase.auth.updateUser({password:newPass});setBusy(false);
    if(error)return err(/session|expired|invalid|jwt/i.test(error.message)?'This reset link has expired. Go back to sign in and tap Forgot password for a new link.':error.message);
    setSaved(true);ok('Password updated. You are signed in.');}
  const passField = (value, onChange, auto, ph = 'Password') => (
    <div className="login2-pass">
      <input type={showPass ? 'text' : 'password'} data-secret="1" placeholder={ph} aria-label={ph} autoComplete={auto} value={value} onChange={onChange} />
      <button type="button" onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()} aria-label={showPass ? 'Hide password' : 'Show password'} onClick={() => setShowPass(v => !v)}>{showPass ? <EyeOff size={19} /> : <Eye size={19} />}</button>
    </div>);

  const head = recovery ? 'New password' : tab === 'signup' ? (step === 2 ? 'Almost there' : 'Create an account') : 'Welcome back';
  if (view === 'landing' && !recovery) return (
    <main className="login-shot">
      <section className="login-shot-stage">
        <img className="login-shot-logo" src="icons/icon-512.png" alt="Stride" />
        <Mascot colour="blue" size={170} mood="calm" interactive enter delay={350} className="login-shot-blue" />
        <Mascot colour="orange" size={350} mood="plain" follow interactive enter className="login-shot-orange" />
      </section>
      <section className="login-shot-bottom">
        {msg && <p className={'status ' + msg.k} role="alert">{msg.t}</p>}
        <button type="button" className="login-shot-btn" onClick={() => { setView('email'); setTab('signin'); setMsg(null); }}>Continue with email</button>
        <p className="login-shot-switch">New here? <button type="button" onClick={() => { setView('email'); setTab('signup'); setStep(1); setMsg(null); }}>Create account</button></p>
      </section>
      {lock && <div className="modal"><div className="modal-back" /><div className="modal-card"><h3>This device belongs to another account</h3><p className="muted">Each student gets one device. Ask an admin, or switch accounts to clear the lock.</p>
        <div className="modal-actions"><button className="m-btn primary" onClick={() => { clearBinding(); setLock(false); }}>Switch account (clear binding)</button></div></div></div>}
    </main>
  );
  return (
    <main ref={mainRef} className={'login3 compact login-email' + (kb ? ' kb' : '')}>
      <LoginBuddy root={mainRef} msg={msg} busy={busy} showPass={showPass} screen={tab + step + recovery} onKeyboard={setKb} />
      <button className="round-btn glass-btn theme-fab" onClick={nextMode} aria-label="Change theme"><SunMoon size={20} /></button>
      {!recovery && <button type="button" className="login-back-btn" onClick={() => { if (tab === 'signup' && step === 2) setStep(1); else setView('landing'); setMsg(null); }} aria-label="Back"><ArrowLeft size={18} strokeWidth={2.4} /><span>Back</span></button>}
      <div className="login3-wrap">
        <header className="login-email-head">
          <img className="login-email-logo" src="icons/icon-512.png" alt="Stride" />
          <h1>stride</h1>
        </header>
        <section className="login3-panel login-email-panel">
        <p className="login3-formhead">{head}</p>
      {recovery && !saved && <form onSubmit={saveNewPass} className="login2-form">
        <p className="login2-help">Choose a new password for your account. At least 6 characters.</p>
        {passField(newPass, e => setNewPass(e.target.value), 'new-password', 'New password')}
        {passField(newPass2, e => setNewPass2(e.target.value), 'new-password', 'Repeat new password')}
        {msg && <p className={'status '+msg.k} role="alert">{msg.t}</p>}
        <button className="login2-btn" disabled={busy}>{busy?'Saving…':'Save new password'}</button></form>}
      {recovery && saved && <div className="login2-form">
        {msg && <p className={'status '+msg.k} role="alert">{msg.t}</p>}
        <button className="login2-btn" onClick={()=>{setRecovery(false);onRecoveryDone&&onRecoveryDone();}}>Continue to Stride</button></div>}
      {!recovery && view==='email' && tab === 'signin' && <form onSubmit={signIn} className="login2-form">
        <input className="login2-input" type="email" placeholder="Email" aria-label="Email" autoComplete="email" inputMode="email" value={si.email} onChange={e => setSi({ ...si, email: e.target.value })} />
        {passField(si.pass, e => setSi({ ...si, pass: e.target.value }), 'current-password')}
        <div className="login2-links"><button type="button" disabled={busy||cool>0} onClick={forgot}>{sentTo?(cool>0?'Resend link in '+cool+'s':'Resend reset link'):'Forgot password?'}</button></div>
        {msg && <p className={'status ' + msg.k} role="alert">{msg.t}</p>}
        <button className="login2-btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="login2-switch">New here? <button type="button" onClick={()=>{setTab('signup');setStep(1);setMsg(null)}}>Create account</button></p></form>}

      {view==='email' && tab === 'signup' && step === 1 && <form onSubmit={next} className="login2-form">
        <div className="login2-names">
          <input placeholder="First Name" aria-label="First name" autoComplete="given-name" value={names.first} onChange={e => setName('first', e.target.value)} />
          <input placeholder="Last Name" aria-label="Last name" autoComplete="family-name" value={names.last} onChange={e => setName('last', e.target.value)} />
        </div>
        <input className="login2-input" type="email" placeholder="Email" aria-label="Email" autoComplete="email" inputMode="email" value={f.email} onChange={e => set('email', e.target.value)} />
        {passField(f.password, e => set('password', e.target.value), 'new-password')}
        {msg && <p className={'status ' + msg.k} role="alert">{msg.t}</p>}
        <button className="login2-btn">Create account</button>
        <p className="login2-switch">Have an account? <button type="button" onClick={()=>{setTab('signin');setMsg(null)}}>Sign in</button></p></form>}

      {view==='email' && tab === 'signup' && step === 2 && <div className="login2-form">
        <div className="two"><label>Age<input className="field" type="number" min="10" max="60" value={f.age} onChange={e => set('age', e.target.value)} /></label>
          <label>Course<CSelect search="Search courses…" value={f.course} onChange={v => set('course', v)} placeholder="Course" options={['Sciences','Arts','Commerce'].map(x=>[x,x])} /></label></div>
        <label>Phone<input className="field" type="tel" autoComplete="tel" value={f.phone} onChange={e => set('phone', e.target.value)} /></label>
        <label>School of choice<CSelect search="Search schools…" value={f.school} onChange={v => set('school', v)} placeholder="Select your school" options={SCHOOLS.map(s=>[s,s])} /></label>
        <div className="two"><label>Target score<CSelect value={f.target} onChange={v => set('target', v)} placeholder="Target score" options={['200','250','300','350'].map(v=>[v,v+'+'])} /></label>
          <label>Daily study<CSelect value={f.hours} onChange={v => set('hours', v)} placeholder="Daily study" options={[['<1','Less than 1 hr'],['1-2','1 - 2 hrs'],['3-5','3 - 5 hrs'],['5+','5+ hrs']]} /></label></div>
        <div className="subj-head"><span>{locked.join(' and ')} {locked.length > 1 ? 'are' : 'is'} compulsory</span><small>{picked.size}/4</small></div>
        <div className="sp-chips">{list.map(n => <button key={n} type="button" className={'sp-chip' + (picked.has(n) ? ' on' : '') + (locked.includes(n) ? ' locked' : '')} onClick={() => flip(n)}>{n}</button>)}</div>
        {msg && <p className={'status ' + msg.k} role="alert">{msg.t}</p>}
        <button className="login2-btn" disabled={busy} onClick={finish}>{busy ? 'Saving…' : 'Complete Setup'}</button></div>}
        </section>
      </div>
      {lock && <div className="modal"><div className="modal-back" /><div className="modal-card"><h3>This device belongs to another account</h3><p className="muted">Each student gets one device. Ask an admin, or switch accounts to clear the lock.</p>
        <div className="modal-actions"><button className="m-btn primary" onClick={() => { clearBinding(); setLock(false); }}>Switch account (clear binding)</button></div></div></div>}
    </main>
  );
}
