import { CSelect } from '../ui';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { SCHOOLS } from '../lib/schools';
import { GROUPS, LOCKED, DEFAULT_COMBO } from '../lib/subjects';
import { bindDevice, clearBinding } from '../lib/device';
import { lsSet, lsGet } from '../lib/swr';
import { nextMode } from '../lib/theme';
import { SunMoon, Eye, EyeOff } from '../icons';

export default function Login() {
  const [tab, setTab] = useState('signin'), [step, setStep] = useState(1), [busy, setBusy] = useState(false), [lock, setLock] = useState(false);
  const [msg, setMsg] = useState(() => { const n = lsGet('stride_login_notice'); try { localStorage.removeItem('stride_login_notice'); } catch {} return n ? { t: n, k: 'err' } : null; });
  const [f, setF] = useState({ name: '', age: '', course: 'Sciences', phone: '', email: '', password: '', school: '', target: '250', hours: '1-2' });
  const [si, setSi] = useState({ email: '', pass: '' }); const [recovery,setRecovery]=useState(()=>/type=recovery/.test(location.hash)); const [newPass,setNewPass]=useState('');
  const [showPass,setShowPass]=useState(false); const [view,setView]=useState('landing'); const [names,setNames]=useState({first:'',last:''});
  const setName=(k,v)=>{const n={...names,[k]:v};setNames(n);set('name',(n.first+' '+n.last).trim());};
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
  async function forgot(){const email=(si.email||f.email).trim();if(!/^\S+@\S+\.\S+$/.test(email))return err('Enter your email above first, then tap Forgot password.');
    setBusy(true);const{error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/'});
    setBusy(false);error?err(error.message):ok('Password reset email sent. Check your inbox (and spam).');}
  async function resend(){const email=(si.email||f.email).trim();if(!email)return err('Enter your email above first.');
    setBusy(true);const{error}=await supabase.auth.resend({type:'signup',email,options:{emailRedirectTo:window.location.origin+'/'}});
    setBusy(false);error?err(error.message):ok('Verification email resent. Check your inbox.');}
  async function google(){setBusy(true);const{error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+'/'}});
    if(error){setBusy(false);err(/provider|not enabled/i.test(error.message)?'Google sign-in is not switched on yet in Supabase. Use email for now.':error.message);}}
  async function saveNewPass(e){e.preventDefault();if(newPass.length<6)return err('Password must be at least 6 characters.');
    setBusy(true);const{error}=await supabase.auth.updateUser({password:newPass});setBusy(false);
    if(error)return err(error.message);setRecovery(false);history.replaceState(null,'',location.pathname);ok('Password updated. You are signed in.');}
  const G = <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>;
  const passField = (value, onChange, auto) => (
    <div className="login2-pass">
      <input type={showPass ? 'text' : 'password'} placeholder="Password" autoComplete={auto} value={value} onChange={onChange} />
      <button type="button" aria-label={showPass ? 'Hide password' : 'Show password'} onClick={() => setShowPass(v => !v)}>{showPass ? <EyeOff size={19} /> : <Eye size={19} />}</button>
    </div>);

  const blobs=[['π','b1','var(--green)'],['√','b2','#F2A7B8'],['∑','b3','var(--orange)'],['∞','b4','var(--blue)'],['Δ','b5','var(--yellow)'],['x²','b6','var(--cream)'],['θ','b7','var(--green)'],['%','b8','var(--blue)']];
  const scene=<div className="login3-scene" aria-hidden="true">
    <svg className="login3-lines" viewBox="0 0 390 340" preserveAspectRatio="none"><path d="M40 90 C120 30 250 40 330 95"/><path d="M55 235 C140 285 260 280 335 220"/><path d="M120 160 C180 120 230 190 285 150"/></svg>
    {blobs.map(([sym,cls,col])=><div key={cls} className={'login3-blob '+cls} style={{background:`radial-gradient(circle at 32% 28%, #ffffff88, transparent 42%), ${col}`}}>
      <span className="login3-sym">{sym}</span>
      <svg className="login3-face" viewBox="0 0 60 34"><circle cx="20" cy="12" r="3.4"/><circle cx="40" cy="12" r="3.4"/><path d="M20 24 Q30 32 40 24"/></svg>
    </div>)}
    <div className="login3-bubble">Hello~</div>
  </div>;
  const head = recovery ? 'New password' : tab === 'signup' ? (step === 2 ? 'Almost there' : 'Create an account') : 'Welcome back';
  return (
    <main className={'login3'+(view==='email'||recovery||tab==='signup'?' compact':'')}>
      <button className="round-btn glass-btn theme-fab" onClick={nextMode} aria-label="Change theme"><SunMoon size={20} /></button>
      <div className="login3-wrap">
        <header className="login3-hero">
          <h1 className="login3-word">stride</h1>
          {scene}
        </header>
        <section className="login3-panel">
        {view==='landing' && !recovery && <div className="login2-form login3-landing">
          <p className="login3-start">Sign in to get started</p>
          {msg && <p className={'status '+msg.k} role="alert">{msg.t}</p>}
          <button type="button" className="login2-google login3-google" disabled={busy} onClick={google}>{G} Sign in with Google</button>
          <button type="button" className="login2-btn login3-email-btn" onClick={()=>{setView('email');setTab('signin');setMsg(null)}}>Continue with email</button>
        <p className="login2-switch">New here? <button type="button" onClick={()=>{setView('email');setTab('signup');setStep(1);setMsg(null)}}>Create account</button></p>
        </div>}
        {(view==='email'||recovery) && <p className="login3-formhead">{head}</p>}
      {recovery && <form onSubmit={saveNewPass} className="login2-form">
        {passField(newPass, e => setNewPass(e.target.value), 'new-password')}
        {msg && <p className={'status '+msg.k} role="alert">{msg.t}</p>}
        <button className="login2-btn" disabled={busy}>{busy?'Saving…':'Save password'}</button></form>}
      {!recovery && view==='email' && tab === 'signin' && <form onSubmit={signIn} className="login2-form">
        <input className="login2-input" type="email" placeholder="Email" autoComplete="email" inputMode="email" value={si.email} onChange={e => setSi({ ...si, email: e.target.value })} />
        {passField(si.pass, e => setSi({ ...si, pass: e.target.value }), 'current-password')}
        {msg && <p className={'status ' + msg.k} role="alert">{msg.t}</p>}
        <button className="login2-btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="login2-links"><button type="button" onClick={forgot}>Forgot password?</button>
        <button type="button" onClick={resend}>Resend verification email</button></div>
        <button type="button" className="link" onClick={()=>{setView('landing');setMsg(null)}}>← Back</button>
        <p className="login2-switch">New here? <button type="button" onClick={()=>{setTab('signup');setStep(1);setMsg(null)}}>Create account</button></p></form>}

      {view==='email' && tab === 'signup' && step === 1 && <form onSubmit={next} className="login2-form">
        <div className="login2-names">
          <input placeholder="First Name" autoComplete="given-name" value={names.first} onChange={e => setName('first', e.target.value)} />
          <input placeholder="Last Name" autoComplete="family-name" value={names.last} onChange={e => setName('last', e.target.value)} />
        </div>
        <input className="login2-input" type="email" placeholder="Email" autoComplete="email" inputMode="email" value={f.email} onChange={e => set('email', e.target.value)} />
        {passField(f.password, e => set('password', e.target.value), 'new-password')}
        {msg && <p className={'status ' + msg.k} role="alert">{msg.t}</p>}
        <button className="login2-btn">Create account</button>
        <p className="login2-terms">Signing up for Stride means you agree to the <u>Privacy Policy</u> and <u>Terms of Service</u>.</p>
        <p className="login2-switch">Have an account? <button type="button" onClick={()=>{setTab('signin');setMsg(null)}}>Log in here</button></p></form>}

      {view==='email' && tab === 'signup' && step === 2 && <div className="login2-form">
        <div className="two"><label>Age<input className="field" type="number" min="10" max="60" value={f.age} onChange={e => set('age', e.target.value)} /></label>
          <label>Course<CSelect value={f.course} onChange={v => set('course', v)} placeholder="Course" options={['Sciences','Arts','Commerce'].map(x=>[x,x])} /></label></div>
        <label>Phone<input className="field" type="tel" autoComplete="tel" value={f.phone} onChange={e => set('phone', e.target.value)} /></label>
        <label>School of choice<CSelect value={f.school} onChange={v => set('school', v)} placeholder="Select your school" options={SCHOOLS.map(s=>[s,s])} /></label>
        <div className="two"><label>Target score<CSelect value={f.target} onChange={v => set('target', v)} placeholder="Target score" options={['200','250','300','350'].map(v=>[v,v+'+'])} /></label>
          <label>Daily study<CSelect value={f.hours} onChange={v => set('hours', v)} placeholder="Daily study" options={[['<1','Less than 1 hr'],['1-2','1 - 2 hrs'],['3-5','3 - 5 hrs'],['5+','5+ hrs']]} /></label></div>
        <div className="subj-head"><span>{locked.join(' and ')} {locked.length > 1 ? 'are' : 'is'} compulsory</span><small>{picked.size}/4</small></div>
        <div className="sp-chips">{list.map(n => <button key={n} type="button" className={'sp-chip' + (picked.has(n) ? ' on' : '') + (locked.includes(n) ? ' locked' : '')} onClick={() => flip(n)}>{n}</button>)}</div>
        {msg && <p className={'status ' + msg.k} role="alert">{msg.t}</p>}
        <button className="login2-btn" disabled={busy} onClick={finish}>{busy ? 'Saving…' : 'Complete Setup'}</button>
        <button type="button" className="link" onClick={() => { setStep(1); setMsg(null); }}>Back</button></div>}
        </section>
      </div>
      {lock && <div className="modal"><div className="modal-back" /><div className="modal-card"><h3>This device belongs to another account</h3><p className="muted">Each student gets one device. Ask an admin, or switch accounts to clear the lock.</p>
        <div className="modal-actions"><button className="m-btn primary" onClick={() => { clearBinding(); setLock(false); }}>Switch account (clear binding)</button></div></div></div>}
    </main>
  );
}
