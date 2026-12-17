import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { ShieldOff, UserPlus } from '../icons';
import { Panel } from './parts';
import { useToast } from './ctx';
import { friendly } from './common';
import { rpc, isAdm, dname, initial, avColor } from './common';
import { Modal } from '../ui';

const SET_KEYS = ['price', 'premium_days', 'trial_days', 'bank_name', 'account_number', 'account_name'];
const DEFAULTS = { price: '3500', premium_days: '30', trial_days: '7', bank_name: 'Moniepoint', account_number: '', account_name: '' };

export default function Settings({ me, users, reload }) {
  const toast = useToast();
  const [s, setS] = useState(DEFAULTS), [saving, setSaving] = useState(false), [email, setEmail] = useState(''), [pending, setPending] = useState(null);
  useEffect(() => { supabase.from('app_settings').select('*').in('key', SET_KEYS).then(({ data }) => { const m = { ...DEFAULTS }; (data || []).forEach(r => { m[r.key] = r.value; }); setS(m); }, () => {}); }, []);
  const set = (k, v) => setS(o => ({ ...o, [k]: v }));

  async function save() {
    const v = k => String(s[k] || '').trim();
    const num = (k, min) => /^\d+$/.test(v(k)) && +v(k) >= min;
    if (!num('price', 1)) return toast('Price must be a number', true);
    if (!num('premium_days', 1)) return toast('Premium days must be 1 or more', true);
    if (!num('trial_days', 0)) return toast('Trial days must be 0 or more', true);
    if (!/^\d{6,12}$/.test(v('account_number'))) return toast('Check the account number', true);
    if (!v('bank_name')) return toast('Add the bank name', true);
    const rows = SET_KEYS.map(k => ({ key: k, value: v(k) }));
    setSaving(true);
    const { error } = await supabase.from('app_settings').upsert(rows, { onConflict: 'key' });
    setSaving(false);
    if (error) return toast(friendly(error), true);
    toast('Payment settings saved');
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
    <Panel title="Payment" sub="shown to students on the upgrade screen">
      <div className="form">
        <label className="lbl">Price (₦)</label><input className="field" inputMode="numeric" value={s.price} onChange={e => set('price', e.target.value)} />
        <div className="two"><div><label className="lbl">Premium days</label><input className="field" inputMode="numeric" value={s.premium_days} onChange={e => set('premium_days', e.target.value)} /></div>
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
