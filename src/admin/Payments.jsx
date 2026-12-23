import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Check, X, Crown, Image as ImageIcon } from '../icons';
import { Modal } from '../ui';
import { useToast } from './ctx';
import { friendly } from './common';
import { rpc, naira, refOf, ago, fmtDate, DAY } from './common';
import { Panel } from './parts';
import { loadPay, checkPay, savePay } from './paySettings';
import { lsGet, lsSet } from '../lib/swr';

const FILTERS = [['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']];

export default function Payments({ onChange }) {
  const toast = useToast();
  const [all, setAll] = useState(null), [filter, setFilter] = useState('pending'), [urls, setUrls] = useState({});
  const [dlg, setDlg] = useState(null), [view, setView] = useState(null), [days, setDays] = useState('30'), [shown, setShown] = useState(12);

  const load = async () => {
    try {
      const list = (await rpc('admin_list_payments', { flt: 'all' })) || [];
      setAll(list); onChange && onChange();
      await prune(list);
    } catch (e) { toast(friendly(e), true); setAll([]); }
  };
  async function prune(list) {
    if (lsGet('stride_prune_day') === new Date().toDateString()) return;   // old receipts are cleared once a day, not on every visit
    const old = list.filter(p => p.receipt_path && p.status !== 'pending' && p.reviewed_at && Date.now() - new Date(p.reviewed_at).getTime() > 30 * DAY);
    lsSet('stride_prune_day', new Date().toDateString());
    if (!old.length) return;
    const { error } = await supabase.storage.from('receipts').remove(old.map(p => p.receipt_path));
    if (error) return;
    await supabase.from('payments').update({ receipt_path: null }).in('id', old.map(p => p.id));
  }
  useEffect(() => {
    load();
    loadPay().then(m => setDays(m.premium_days), () => {});
  }, []);
  useEffect(() => { setShown(12); }, [filter]);
  useEffect(() => {
    if (!all) return;
    const vis = all.filter(p => filter === 'all' || p.status === filter).slice(0, shown);
    const need = vis.map(p => p.receipt_path).filter(x => x && !urls[x]);
    if (!need.length) return;
    supabase.storage.from('receipts').createSignedUrls(need, 3600).then(({ data }) => {
      const m = {}; (data || []).forEach(d => { if (d.signedUrl) m[d.path] = d.signedUrl; });
      setUrls(u => ({ ...u, ...m }));
    }, () => {});
  }, [all, filter, shown]);

  const full = (all || []).filter(p => filter === 'all' || p.status === filter), list = full.slice(0, shown);
  const pendingN = (all || []).filter(p => p.status === 'pending').length;

  return (
    <>
      <PriceCard onSaved={m => setDays(m.premium_days)} />
      <div className="pills">{FILTERS.map(([k, l]) => <button key={k} className={'pill' + (filter === k ? ' active' : '')} onClick={() => setFilter(k)}>{l} <span className="count">{all ? (k === 'all' ? all.length : all.filter(p => p.status === k).length) : '…'}</span></button>)}</div>
      {all && pendingN > 0 && filter !== 'pending' && <p className="muted small">{pendingN} waiting for review</p>}
      <div className="qlist">
        {all && !list.length && <p className="empty">{filter === 'pending' ? 'No pending payments.' : 'Nothing here yet.'}</p>}
        {list.map(p => {
          const nm = p.name || (p.email || '').split('@')[0] || 'Unnamed', url = urls[p.receipt_path];
          const tone = p.status === 'approved' ? 't-new' : p.status === 'rejected' ? 't-susp' : 't-prem';
          return (
            <div className="pay" key={p.id}>
              <div className="pay-top"><b>{nm}</b><span className={'tag ' + tone}>{p.status[0].toUpperCase() + p.status.slice(1)}</span></div>
              <small className="muted">{p.email}</small>
              <div className="pay-mid">
                {!p.receipt_path ? <div className="rcpt">Receipt removed</div>
                  : url ? <button className="rcpt" onClick={() => setView(url)} aria-label="View receipt"><img src={url} alt="Receipt" loading="lazy" /></button>
                  : <div className="rcpt"><ImageIcon size={18} /> Receipt unavailable</div>}
                <div className="pay-info">
                  <div className="line"><span>Amount</span><span>{naira(p.amount)}</span></div>
                  <div className="line"><span>Reference</span><span>{refOf(p.user_id)}</span></div>
                  {p.sender_name && <div className="line"><span>Sent from</span><span>{p.sender_name}</span></div>}
                  <div className="line"><span>Submitted</span><span>{ago(p.created_at)}</span></div>
                  {p.status === 'approved' && p.premium_now && <div className="line"><span>Premium</span><span>{p.plan_expires_at ? 'until ' + fmtDate(p.plan_expires_at) : 'lifetime'}</span></div>}
                  {p.status === 'rejected' && p.review_note && <div className="line"><span>Reason</span><span>{p.review_note}</span></div>}
                </div>
              </div>
              <div className="qrow-act">
                {p.status === 'pending' && <>
                  <button className="mini ok" onClick={() => setDlg({ kind: 'approve', p })}><Check size={14} /> Approve</button>
                  <button className="mini del" onClick={() => setDlg({ kind: 'reject', p, why: '' })}><X size={14} /> Reject</button></>}
                {p.status === 'approved' && p.premium_now && <button className="mini del" onClick={() => setDlg({ kind: 'revoke', p })}><Crown size={14} /> Revoke premium</button>}
              </div>
            </div>);
        })}
      </div>
      {full.length > list.length && <button className="mini" style={{ margin: '12px auto 0', display: 'flex' }} onClick={() => setShown(n => n + 12)}>Show more ({full.length - list.length} left)</button>}

      {dlg && dlg.kind === 'approve' && <Modal title="Approve payment?" onClose={() => setDlg(null)} actions={[{ label: days === 'lifetime' ? 'Give lifetime premium' : 'Give ' + days + ' days of premium', style: 'primary', close: false, onClick: async () => {
        try { await rpc('admin_review_payment', { pid: dlg.p.id, approve: true, why: '' }); toast('Premium activated'); setDlg(null); load(); } catch (e) { toast(friendly(e), true); } } }, { label: 'Cancel', style: 'ghost' }]}>
        <p className="muted">{dlg.p.name || dlg.p.email} says they paid {naira(dlg.p.amount)} (reference <b>{refOf(dlg.p.user_id)}</b>). Check your bank app first. {days === 'lifetime' ? <>Approving gives <b>lifetime premium — it never ends</b>.</> : <>Approving gives <b>{days} days</b> of premium, added to any time they already have.</>}</p>
      </Modal>}
      {dlg && dlg.kind === 'reject' && <Modal title="Reject payment?" onClose={() => setDlg(null)} actions={[{ label: 'Reject', style: 'danger', close: false, onClick: async () => {
        try { await rpc('admin_review_payment', { pid: dlg.p.id, approve: false, why: dlg.why || '' }); toast('Payment rejected'); setDlg(null); load(); } catch (e) { toast(friendly(e), true); } } }, { label: 'Cancel', style: 'ghost' }]}>
        <p className="muted">Tell the student why, so they can send a correct receipt.</p>
        <textarea className="field" maxLength={200} placeholder="Reason (they will see this)" value={dlg.why} onChange={e => setDlg({ ...dlg, why: e.target.value })} style={{ minHeight: 90 }} />
      </Modal>}
      {dlg && dlg.kind === 'revoke' && <Modal title="Revoke premium?" onClose={() => setDlg(null)} actions={[{ label: 'Revoke premium', style: 'danger', close: false, onClick: async () => {
        try { await rpc('admin_set_plan', { target: dlg.p.user_id, new_plan: 'free', expires: null }); toast('Moved to free'); setDlg(null); load(); } catch (e) { toast(friendly(e), true); } } }, { label: 'Cancel', style: 'ghost' }]}>
        <p className="muted">{dlg.p.name || dlg.p.email} goes back to the free plan right away.</p>
      </Modal>}
      {view && <Modal title="Receipt" onClose={() => setView(null)} actions={[{ label: 'Close', style: 'ghost' }]}><img src={view} alt="Receipt" style={{ width: '100%', borderRadius: 14 }} /></Modal>}
    </>
  );
}


/* Quick price editor: the same values as Settings, shown where payments are handled. Students get the new price on their next open of the upgrade screen. */
function PriceCard({ onSaved }) {
  const toast = useToast();
  const [m, setM] = useState(null), [busy, setBusy] = useState(false), [saved, setSaved] = useState(null);
  const KEYS = ['price', 'premium_days', 'trial_days'];
  useEffect(() => { loadPay().then(x => { setM(x); setSaved(x); }, () => {}); }, []);
  if (!m) return null;
  const dirty = KEYS.some(k => String(m[k]).trim() !== String(saved[k]).trim());
  async function save() {
    const bad = checkPay(m, KEYS); if (bad) return toast(bad, true);
    setBusy(true); const error = await savePay(m, KEYS); setBusy(false);
    if (error) return toast(friendly(error), true);
    setSaved({ ...m }); onSaved && onSaved(m); toast('Price updated. Students see ' + naira(m.price) + ' now.');
  }
  return (
    <Panel title="Price" sub={'students pay ' + naira(saved.price) + ' for ' + (saved.premium_days === 'lifetime' ? 'lifetime — never ends' : saved.premium_days + ' days')}>
      <div className="form">
        <label className="lbl">Price (₦)</label><input className="field" inputMode="numeric" value={m.price} onChange={e => setM({ ...m, price: e.target.value })} />
        <div className="two"><div><label className="lbl">Premium length</label><div className="seg"><button className={m.premium_days === 'lifetime' ? 'on' : ''} onClick={() => setM({ ...m, premium_days: 'lifetime' })}>Lifetime</button><button className={m.premium_days !== 'lifetime' ? 'on' : ''} onClick={() => setM({ ...m, premium_days: m.premium_days === 'lifetime' ? '30' : m.premium_days })}>Days</button></div>{m.premium_days !== 'lifetime' && <input className="field" style={{ marginTop: 8 }} inputMode="numeric" value={m.premium_days} onChange={e => setM({ ...m, premium_days: e.target.value })} />}</div>
          <div><label className="lbl">Free trial days</label><input className="field" inputMode="numeric" value={m.trial_days} onChange={e => setM({ ...m, trial_days: e.target.value })} /></div></div>
        <button className="start-btn" disabled={busy || !dirty} onClick={save}>{busy ? 'Saving…' : dirty ? 'Save price' : 'Price is up to date'}</button>
        <p className="muted small">Bank details are in Settings. Receipts already sent keep the price they were sent at.</p>
      </div>
    </Panel>
  );
}
