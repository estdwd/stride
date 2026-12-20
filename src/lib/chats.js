// Saved AI chats: on this device, per signed-in user, readable offline.
const k = uid => 'stride_chats_' + uid;
const MAX_CHATS = 40, MAX_MSGS = 80;

export function loadChats(uid) {
  try {
    const a = JSON.parse(localStorage.getItem(k(uid)) || '[]');
    if (!Array.isArray(a)) return [];
    return a.filter(c => c && typeof c.id === 'string' && Array.isArray(c.messages)).map(c => ({
      id: c.id, title: String(c.title || 'New chat').slice(0, 80), createdAt: +c.createdAt || Date.now(), updatedAt: +c.updatedAt || Date.now(),
      messages: c.messages.filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map(m => ({ role: m.role, content: m.content, t: +m.t || 0, stopped: !!m.stopped }))
    }));
  } catch { return []; }
}
export function saveChats(uid, list) {
  let l = list.filter(c => c.messages.length).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CHATS)
    .map(c => ({ ...c, messages: c.messages.slice(-MAX_MSGS) }));
  for (let i = 0; i < 6; i++) {
    try { localStorage.setItem(k(uid), JSON.stringify(l)); return; }
    catch { l = l.slice(0, Math.max(1, Math.floor(l.length / 2))); }   // storage full: drop the oldest half
  }
}
export const wipeChats = uid => { try { localStorage.removeItem(k(uid)); } catch {} };
export const newChat = () => ({
  id: (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + Math.random().toString(16).slice(2),
  title: 'New chat', createdAt: Date.now(), updatedAt: Date.now(), messages: []
});
