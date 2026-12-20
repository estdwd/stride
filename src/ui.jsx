import { createContext, useContext, useEffect } from 'react';
import { createPortal } from 'react-dom';
export const UI = createContext(null);
export const useUI = () => useContext(UI);

/* Bottom-sheet dialog. actions: [{ label, style: 'primary'|'danger'|'ghost', onClick, close:false }] */
export function Modal({ title, onClose, actions = [], children }) {
  useEffect(() => { const k = e => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [onClose]);
  return createPortal(
    <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-back" onClick={onClose} />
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
