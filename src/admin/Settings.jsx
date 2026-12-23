import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { ShieldOff, UserPlus } from '../icons';
import { Panel } from './parts';
import { useToast } from './ctx';
import { friendly } from './common';
import { rpc, isAdm, dname, initial, avColor } from './common';
import { Modal } from '../ui';
import { PAY_KEYS, PAY_DEFAULTS, loadPay, checkPay, savePay } from './paySettings';


export default function Settings({ me, users, reload }) {
  const toast = useToast();
  const [s, setS] = useState(PAY_DEFAULTS), [saving, setSaving] = useState(false), [email, setEmail] = useState(''), [pending, setPending] = useState(null);
  useEffect(() => { loadPay().then(setS, () => {}); }, []);
  const set = (k, v) => setS(o => ({ ...o, [k]: v }));

  async function save() {
    const bad = checkPay(s); if (bad) return toast(bad, true);
    setSaving(true); const error = await savePay(s); setSaving(false);
    if (error) return toast(friendly(error), true);
    toast('Payment settings saved. Students see them now.');
  }

  const admins = users.filter(isAdm);
  const found = users.find(x => (x.email || '').toLowerCase() === email.trim().toLowerCase());
  function addAdmin() {
    if (!email.trim()) return toast('Enter an email', true);
    if (!found) return toast('No account with that email', true);
    if (isAdm(found)) return toast('Already an admin', true);
    if (!found.has_profile) return toast('They have not finished setup yet', true);
    setPending({ kind: 'make', u: found });
  }

  return <>
    <Panel title="Payment" sub="live on the student upgrade screen">
      <div className="form">
        <label className="lbl">Price (₦)</label><input className="field" inputMode="numeric" value={s.price} onChange={e => set('price', e.target.value)} />
        <div className="two"><div><label className="lbl">Premium length</label><div className="seg"><button className={s.premium_days === 'lifetime' ? 'on' : ''} onClick={() => set('premium_days', 'lifetime')}>Lifetime</button><button className={s.premium_days !== 'lifetime' ? 'on' : ''} onClick={() => set('premium_days', s.premium_days === 'lifetime' ? '30' : s.premium_days)}>Days</button></div>{s.premium_days !== 'lifetime' && <input className="field" style={{ marginTop: 8 }} inputMode="numeric" value={s.premium_days} onChange={e => set('premium_days', e.target.value)} />}</div>
          <div><label className="lbl">Free trial days</label><input className="field" inputMode="numeric" value={s.trial_days} onChange={e => set('trial_days', e.target.value)} /></div></div>
        <label className="lbl">Bank name</label><input className="field" value={s.bank_name} onChange={e => set('bank_name', e.target.value)} />
        <label className="lbl">Account number</label><input className="field" inputMode="numeric" value={s.account_number} onChange={e => set('account_number', e.target.value)} />
        <label className="lbl">Account name</label><input className="field" value={s.account_name} onChange={e => set('account_name', e.target.value)} />
        <button className="start-btn" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save payment settings'}</button>
      </div>
    </Panel>

    <Panel title="Admins" sub={admins.length + (admins.length === 1 ? ' admin' : ' admins')}>
      <div className="form">
        <div className="adm-search"><input className="field" type="email" placeholder="Email of an existing account" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addAdmin(); }} /><button className="mini ok" onClick={addAdmin}><UserPlus size={15} /> Add</button></div>
      </div>
      <div className="urows" style={{ marginTop: 12 }}>
        {admins.map(u => <div className="urow static" key={u.id}>
          <span className="av" style={{ background: avColor(u) }}>{initial(u)}</span>
          <span className="ub"><b>{dname(u)}</b><small>{u.email}</small></span>
          <span className="tags">{u.is_super ? <em className="tag t-admin">Owner</em> : u.id === me.id ? <em className="tag">You</em> : <button className="mini del" onClick={() => setPending({ kind: 'remove', u })}><ShieldOff size={14} /> Remove</button>}</span></div>)}
      </div>
    </Panel>

    {pending && <Modal title={pending.kind === 'make' ? 'Make admin?' : 'Remove admin?'} onClose={() => setPending(null)} actions={[{ label: pending.kind === 'make' ? 'Make admin' : 'Remove admin', style: pending.kind === 'make' ? 'primary' : 'danger', close: false, onClick: async () => {
      try { await rpc('admin_set_role', { target: pending.u.id, new_role: pending.kind === 'make' ? 'admin' : 'user' }); toast(pending.kind === 'make' ? 'Now an admin' : 'Admin removed'); setPending(null); setEmail(''); reload(); } catch (e) { toast(friendly(e), true); } } }, { label: 'Cancel', style: 'ghost' }]}>
      <p className="muted">{pending.kind === 'make' ? dname(pending.u) + ' gets full access to this console.' : dname(pending.u) + ' goes back to a normal student account.'}</p>
    </Modal>}
  </>;
}
