import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { X, Copy, ImagePlus, Send, RefreshCw, Check, Sparkles, Infinity, Lightbulb, Target, Flame } from '../icons';
import { daysLeft, fmtD } from '../lib/goal';

const naira = n => '₦' + Number(n || 0).toLocaleString();
function compress(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error('compress')), 'image/jpeg', 0.72);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}
const PERKS = [[Infinity, 'Unlimited practice and full mocks'], [Lightbulb, 'Explanations after every test'], [Target, 'Weak-area drills and spaced review'], [Flame, 'Streaks, heatmap and leaderboard'], [Sparkles, 'AI tutor, 15 questions a day']];

export default function Upgrade({ user, access: a, setAccess, reload, onClose, toast }) {
  const [blob, setBlob] = useState(null), [preview, setPreview] = useState(null), [name, setName] = useState(''), [busy, setBusy] = useState(false);
  const top = useRef(null);
  useEffect(() => { reload(true);
    // fallback: if pricing cache/access is stale and bank details are missing, read them directly
    if (!a.account_number) supabase.rpc('pricing').then(({ data, error }) => {
      if (!error && data && data.account_number) setAccess({ ...a, price: +data.price || a.price, premium_days: data.premium_days === 'lifetime' ? 'lifetime' : data.premium_days, trial_days: +data.trial_days || a.trial_days, bank_name: data.bank_name, account_number: data.account_number, account_name: data.account_name });
    }, () => {}); const k = e => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; }; }, []);
  const ref = 'STR-' + user.id.replace(/-/g, '').slice(0, 5).toUpperCase(), pending = a.last_status === 'pending', TOTAL = +a.trial_days || 7;
  const copy = async (v, what) => { try { await navigator.clipboard.writeText(v); toast(what + ' copied'); } catch { toast('Long-press the number to copy it.'); } };
  async function pick(e) { const f = e.target.files && e.target.files[0]; if (!f) return; try { const b = await compress(f); setBlob(b); setPreview(old => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); }); } catch { setBlob(null); setPreview(old => { if (old) URL.revokeObjectURL(old); return null; }); toast('Please choose a screenshot (JPG or PNG).'); } e.target.value = ''; }
  async function submit() {
    if (!blob) return toast('Add your receipt screenshot first.');
    setBusy(true);
    const path = `${user.id}/${Date.now()}.jpg`;
    const up = await supabase.storage.from('receipts').upload(path, blob, { contentType: 'image/jpeg' });
    if (up.error) { setBusy(false); return toast('Upload failed. Check your connection and try again.'); }
    const ins = await supabase.from('payments').insert([{ user_id: user.id, amount: a.price, sender_name: name.trim() || null, receipt_path: path }]);
    if (ins.error) { await supabase.storage.from('receipts').remove([path]); setBusy(false); return toast(ins.error.code === '23505' ? 'You already have a receipt waiting for approval.' : 'Could not submit. Please try again.'); }
    setAccess({ ...a, last_status: 'pending', last_note: null }); setBlob(null); setPreview(old => { if (old) URL.revokeObjectURL(old); return null; }); setBusy(false);
    top.current && top.current.scrollTo({ top: 0, behavior: 'smooth' }); toast('Receipt received!');
  }
  async function check() { const n = await reload(); toast(n && n.last_status === 'pending' ? 'Still waiting for approval.' : (n && n.premium ? 'Premium is active!' : 'Status updated.')); }
  const tLeft = a.trial_ends_at ? daysLeft(a.trial_ends_at) : 0, tUsed = Math.min(TOTAL, Math.max(0, TOTAL - tLeft));
  if (a.premium) return (
    <div className="upg" role="dialog" aria-modal="true" aria-label="Premium active" ref={top}>
      <div className="upg-inner">
        <div className="upg-head"><div style={{ minWidth: 0 }}><p className="eyebrow">{a.lifetime ? 'Lifetime Premium' : 'Premium active'}</p>
          <h2>Thank you — you are in</h2></div>
          <button className="round-btn" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
        <section className="prem-hero">
          <span className="prem-badge"><Infinity size={22} /> {a.lifetime ? 'LIFETIME' : 'PREMIUM'}</span>
          <h3>{a.lifetime ? 'Paid once. Yours forever.' : 'Active until ' + fmtD(a.premium_until)}</h3>
          <p>{a.lifetime ? 'No renewals, no expiry date, nothing else to pay. Ever.' : 'Your premium access is active.'}</p>
        </section>
        <div className="panel"><h3>Unlocked for you</h3>
          <ul className="uh-list prem-list">{PERKS.map(([I, t]) => <li key={t}><span className="prem-check"><Check size={15} strokeWidth={3} /></span><I size={18} /><span>{t}</span></li>)}</ul>
        </div>
        <button className="start-btn" onClick={onClose}>Keep studying</button>
        <p className="muted small prem-foot">Payment reference {ref} · Need help? Message an admin from Profile.</p>
      </div>
    </div>
  );
  return (
    <div className="upg" role="dialog" aria-modal="true" aria-label="Upgrade to premium" ref={top}>
      <div className="upg-inner">
        <div className="upg-head"><div style={{ minWidth: 0 }}><p className="eyebrow">{a.premium ? (a.lifetime ? 'Lifetime access' : 'Active until ' + fmtD(a.premium_until)) : 'Stride Premium'}</p>
          <h2>{a.has_access ? 'Go Lifetime Premium' : 'Your free ' + TOTAL + ' days are over'}</h2></div>
          <button className="round-btn" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
        {!a.account_number ? <div className="panel"><h3>Payments are not open yet</h3><p className="muted">Please check back soon.</p></div> : <>
          {<div className="upg-hero"><div className="uh-top"><span className="uh-chip"><Sparkles size={14} /> {a.has_access ? 'Free trial · day ' + Math.min(TOTAL, tUsed + 1) + ' of ' + TOTAL : TOTAL + ' free days used'}</span></div>
            <div className="uh-meter"><i style={{ width: Math.round(tUsed / TOTAL * 100) + '%' }} /></div>
            <ul className="uh-list">{PERKS.map(([I, t]) => <li key={t}><I size={18} /><span>{t}</span></li>)}</ul></div>}
          <div className="pay-card">
            <div className="pc-top"><b>{a.bank_name || 'Bank transfer'}</b><span className="pc-tag">Bank transfer</span></div>
            <p className="pc-label">Step 1 · Send exactly</p><div className="pc-price">{naira(a.price || 1500)} <span>once</span></div><p className="pc-sub"><Infinity size={16} /> Lifetime Premium — pay once, never ends. No monthly fee.</p>
            <div className="pc-row"><div><span>Account number</span><b>{a.account_number}</b></div><button className="pc-copy" onClick={() => copy(a.account_number, 'Account number')} aria-label="Copy account number"><Copy size={18} /></button></div>
            <div className="pc-row small"><div><span>Bank</span><b>{a.bank_name || 'OPay'}</b></div><button className="pc-copy" onClick={() => copy(a.bank_name || 'OPay', 'Bank name')} aria-label="Copy bank name"><Copy size={18} /></button></div>
            {a.account_name && <div className="pc-row small"><div><span>Account name</span><b>{a.account_name}</b></div><button className="pc-copy" onClick={() => copy(a.account_name, 'Account name')} aria-label="Copy account name"><Copy size={18} /></button></div>}
            <div className="pc-row small"><div><span>Step 2 · Put this in the narration</span><b>{ref}</b></div><button className="pc-copy" onClick={() => copy(ref, 'Reference')} aria-label="Copy reference"><Copy size={18} /></button></div></div>
          {pending ? <div className="panel done-panel"><div className="done-ic"><Check size={26} /></div><h3>Receipt received — checking it</h3><p className="muted">Pending approval. Lifetime Premium switches on as soon as an admin confirms your transfer. You do not need to pay again.</p>
            <button className="start-btn" onClick={check}><RefreshCw size={18} /> Check status</button></div> : <>
            {a.last_status === 'rejected' && <div className="reject-note"><b>Your last receipt was not accepted.</b>{a.last_note ? <><br />{a.last_note}</> : null}<br />Please send a new one below.</div>}
            <div className="panel"><h3>How it works</h3><ol className="steps">
              <li><i>1</i><span>Transfer <b>{naira(a.price)}</b> to the account above using any bank app.</span></li>
              <li><i>2</i><span>Add <b>{ref}</b> as the narration so we can find you fast.</span></li>
              <li><i>3</i><span>Upload your receipt screenshot and tap submit.</span></li></ol></div>
            <div className="panel"><h3>Step 3 · Upload your receipt</h3>
              <label className={'drop' + (preview ? ' has' : '')} htmlFor="rc-file">{preview ? <><img src={preview} alt="Receipt preview" /><span>Tap to change</span></> : <><ImagePlus size={26} /><span>Tap to choose a screenshot</span></>}</label>
              <input type="file" id="rc-file" accept="image/*" hidden onChange={pick} />
              <input className="field" placeholder="Name on the transfer (optional)" maxLength={60} autoComplete="off" value={name} onChange={e => setName(e.target.value)} />
              <button className="start-btn" disabled={busy} onClick={submit}><Send size={18} /> {busy ? 'Sending…' : 'Submit receipt'}</button></div></>}
        </>}
      </div>
    </div>
  );
}
