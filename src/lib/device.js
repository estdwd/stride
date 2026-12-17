const BU = 'stride_bound_user', BD = 'stride_bound_device', DK = 'stride_device_id';
export function deviceId() {
  try { let id = localStorage.getItem(DK); if (!id) { id = (crypto.randomUUID && crypto.randomUUID()) || 'd-' + Date.now() + Math.random().toString(36).slice(2); localStorage.setItem(DK, id); } return id; }
  catch { return 'unknown'; }
}
/* One account per device (admins excepted). Returns false when the device belongs to someone else. */
export function bindDevice(userId, isAdmin) {
  if (isAdmin) return true;
  try {
    const bu = localStorage.getItem(BU), bd = localStorage.getItem(BD);
    if (bu && bu !== userId && bd === deviceId()) return false;
    localStorage.setItem(BU, userId); localStorage.setItem(BD, deviceId());
  } catch {}
  return true;
}
export const boundElsewhere = (userId, isAdmin) => {
  if (isAdmin) return false;
  try { const bu = localStorage.getItem(BU); return !!bu && bu !== userId && localStorage.getItem(BD) === localStorage.getItem(DK); } catch { return false; }
};
export const clearBinding = () => { try { localStorage.removeItem(BU); localStorage.removeItem(BD); } catch {} };
