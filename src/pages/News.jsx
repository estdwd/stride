import { useEffect } from 'react';
import { MegaphoneIcon } from '../icons';
import { lsJson, lsSet } from '../lib/swr';

export const seenAnn = () => lsJson('stride_seen_ann', []);
const when = d => { const days = Math.floor((Date.now() - new Date(d)) / 864e5); return days < 1 ? 'Today' : days === 1 ? 'Yesterday' : new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); };

export default function News({ items, onSeen }) {
  const seen = seenAnn();
  useEffect(() => { const t = setTimeout(() => { lsSet('stride_seen_ann', JSON.stringify(items.map(a => a.id))); onSeen(); }, 1200); return () => clearTimeout(t); }, [items.length]);
  return (
    <><header className="top-header"><h1>Announcements</h1></header>
      <div className="stack">{items.length ? items.map(a => (
        <div key={a.id} className={'panel ann' + (seen.includes(a.id) ? '' : ' unseen')}>
          <div className="ann-top"><span className="ann-ico"><MegaphoneIcon size={20} /></span><div className="ann-meta"><h3>{a.title}</h3><small>{when(a.created_at)}</small></div>{!seen.includes(a.id) && <span className="ann-tag">New</span>}</div>
          <p className="ann-body">{a.body || a.message}</p></div>)) : <p className="empty">No announcements yet.</p>}</div></>
  );
}
