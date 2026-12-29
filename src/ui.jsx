import { createContext, useContext, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
export const UI = createContext(null);
export const useUI = () => useContext(UI);

/* Bottom-sheet dialog. actions: [{ label, style: 'primary'|'danger'|'ghost', onClick, close:false }] */
export function Modal({ title, onClose, actions = [], children }) {
  const born = useRef(Date.now());
  useEffect(() => { const k = e => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [onClose]);
  return createPortal(
    <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-back" onClick={() => { if (Date.now() - born.current > 450) onClose(); }} />
      <div className="modal-card">
        {title ? <h3>{title}</h3> : null}
        <div className="modal-body">{children}</div>
        <div className="modal-actions">
          {actions.map((a, i) => <button key={i} className={'m-btn ' + (a.style || '')} onClick={() => { if (a.onClick) a.onClick(); if (a.close !== false) onClose(); }}>{a.label}</button>)}
        </div>
      </div>
    </div>,
    document.body
  );
}

export const Portal = ({ children }) => createPortal(children, document.body);

import { useState } from 'react';
/* Custom in-app picker menu — never the system dropdown. options: [[value,label],...] */
export function CSelect({ value, onChange, options, placeholder, search }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState('');
  const cur = options.find(o => String(o[0]) === String(value));
  const norm = x => String(x || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const words = norm(q).split(' ').filter(Boolean);
  const shown = words.length ? options.filter(([v, l]) => words.every(w => norm(l + ' ' + v).includes(w))) : options;
  const close = () => { setOpen(false); setQ(''); };
  return <>
    <button type="button" className="field sel csel" onClick={() => setOpen(true)}>{cur ? cur[1] : (placeholder || 'Choose')}</button>
    {open && <Modal title={placeholder || 'Choose'} onClose={close} actions={[{ label: 'Cancel', style: 'ghost' }]}>
      {search && <div className="csel-search">
        <input type="search" enterKeyHint="search" autoComplete="off" autoFocus value={q}
          placeholder={search} aria-label={search} onChange={e => setQ(e.target.value)} />
        {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')}>✕</button>}
      </div>}
      <div className="menu csel-menu">{shown.map(([v, l]) => <button key={String(v)} className="menu-item" onClick={() => { onChange(v); close(); }}>
        <span className="menu-body"><h4>{l}</h4></span>{String(v) === String(value) ? <span className="tag">Selected</span> : null}</button>)}
        {!shown.length && <p className="csel-none">Nothing matches “{q.trim()}”. Try a shorter name.</p>}
      </div>
      {search && <p className="csel-count">{shown.length} of {options.length}</p>}
    </Modal>}
  </>;
}
