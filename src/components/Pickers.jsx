import { useState } from 'react';
import { Modal, useUI } from '../ui';
import { courseInfo, GROUPS, LOCKED, sanitizeCombo, hasCombo, resolveSubject } from '../lib/subjects';
import { COURSES, getGoal } from '../lib/goal';
import { lsSet } from '../lib/swr';

export function SubjectPicker({ profile, user, available, onSave, onClose }) {
  const ui = useUI(), { key, list } = courseInfo(profile, user), locked = LOCKED[key] || [];
  const [sel, setSel] = useState(() => new Set(sanitizeCombo(hasCombo(profile) ? profile.subjects : [], key)));
  const flip = n => {
    if (locked.includes(n)) return;
    const s = new Set(sel);
    if (s.has(n)) s.delete(n); else if (s.size >= 4) return ui.toast('Max 4. Remove one first.'); else s.add(n);
    setSel(s);
  };
  return (
    <Modal title="Your 4 JAMB subjects" onClose={() => { lsSet('stride_subj_skip', String(Date.now())); onClose(); }}
      actions={[{ label: 'Later', onClick: () => lsSet('stride_subj_skip', String(Date.now())) },
        { label: 'Save', style: 'primary', close: false, onClick: () => { if (sel.size !== 4) return ui.toast('Pick exactly 4 subjects.'); onSave([...sel]); onClose(); } }]}>
      <p className="sp-hint">{locked.join(' and ')} compulsory. Pick {4 - locked.length} more. <b>{sel.size}/4</b></p>
      <div className="sp-chips">{list.map(n => {
        const nq = available.length && !available.includes(resolveSubject(n, available));
        return <button key={n} type="button" className={'sp-chip' + (sel.has(n) ? ' on' : '') + (nq ? ' nq' : '') + (locked.includes(n) ? ' locked' : '')} onClick={() => flip(n)}>{n + (nq ? ' (soon)' : '')}</button>;
      })}</div>
    </Modal>
  );
}

export function GoalPicker({ profile, user, onSave, onClose }) {
  const ui = useUI(), g = getGoal(profile, user.id) || {}, [c, setC] = useState(g.course || '');
  return (
    <Modal title="What are you aiming for?" onClose={onClose}
      actions={[{ label: 'Later', style: 'ghost', onClick: () => lsSet('stride_goal_snooze', String(Date.now() + 864e5)) },
        { label: 'Save', style: 'primary', close: false, onClick: () => { if (!c) return ui.toast('Choose a course first.'); onSave(c); onClose(); } }]}>
      <p className="muted">Pick your target course so we can track your score against the typical JAMB cut-off.</p>
      <select className="field sel" value={c} onChange={e => setC(e.target.value)}><option value="">Choose a course</option>{Object.keys(COURSES).map(x => <option key={x}>{x}</option>)}</select>
    </Modal>
  );
}
