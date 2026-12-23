import { lsGet, lsSet } from './swr';
import { effStreak, ymd } from './streak';
const APP_ID = '666ab3cc-b164-41b0-9d2e-7cc81d77c1b9';
export const notifState = () => ('Notification' in window ? Notification.permission : 'unsupported');
export const notifOn = () => notifState() === 'granted' && lsGet('stride_notif') !== 'off';
export function osLink(ctx) {
  try {
    const os = window.__os; if (!os || !ctx || !ctx.user) return;
    os.login(ctx.user.id);
    os.User.addTags({ course: String((ctx.profile && ctx.profile.course) || ''), last_study: String((ctx.profile && ctx.profile.last_login_date) || ''), streak: String(effStreak(ctx.profile)) });
    if (notifOn()) os.User.PushSubscription.optIn();
  } catch {}
}
export function loadPush(ctxRef) {
  if (window.__osLoading) return; window.__osLoading = 1;
  const s = document.createElement('script'); s.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'; s.defer = true; document.head.appendChild(s);
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(async OS => { try { await OS.init({ appId: APP_ID, serviceWorkerPath: 'sw.js' }); window.__os = OS; osLink(ctxRef.current); } catch {} });
}
export async function showNote(title, body, tag) {
  try { const reg = await navigator.serviceWorker.ready; await reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: tag || 'stride', data: { url: './' } }); }
  catch { try { new Notification(title, { body, icon: 'icons/icon-192.png' }); } catch {} }
}
export function scheduleReminder(profile, cfg) {
  if (!notifOn() || profile.last_login_date === ymd(new Date())) return 0;
  const rh = cfg.cfg_remind_hour, hr = (rh === undefined || rh === '' || isNaN(+rh)) ? 19 : Math.min(23, Math.max(0, +rh));
  const t = new Date(); t.setHours(hr, 0, 0, 0);
  let ms = t - Date.now();
  // Reminder hour already passed: nudge once today (guarded), not on every app open.
  if (ms < 0) { if (lsGet('stride_remind_day') === ymd(new Date())) return 0; ms = 60 * 1000; }
  return setTimeout(() => {
    if (profile.last_login_date === ymd(new Date()) || lsGet('stride_remind_day') === ymd(new Date())) return;
    lsSet('stride_remind_day', ymd(new Date()));
    showNote(cfg.cfg_remind_title || 'Your streak is on the line', cfg.cfg_remind_text || 'Take a quick test to keep your streak alive.', 'streak');
  }, ms);
}
/* Best-effort background reminder where the browser supports Periodic Background Sync
   (installed PWA on Chrome/Android). The service worker shows the streak note. */
export async function armPeriodicReminder() {
  try {
    if (!notifOn() || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.ready;
    if (!('periodicSync' in reg)) return;
    const st = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => null);
    if (st && st.state !== 'granted') return;
    await reg.periodicSync.register('stride-daily-reminder', { minInterval: 12 * 3600 * 1000 });
  } catch {}
}
export async function toggleNotifications() {
  const st = notifState(), os = window.__os;
  if (st === 'unsupported') return 'Notifications are not supported on this browser.';
  if (st === 'denied') return 'Notifications are blocked. Allow them for Stride in your browser or phone settings.';
  if (st === 'granted') {
    const off = lsGet('stride_notif') !== 'off'; lsSet('stride_notif', off ? 'off' : 'on');
    try { if (os) { if (off) await os.User.PushSubscription.optOut(); else await os.User.PushSubscription.optIn(); } } catch {}
    return off ? 'Reminders turned off.' : 'Reminders turned on.';
  }
  let ok = false;
  try { if (os) { await os.Notifications.requestPermission(); ok = Notification.permission === 'granted'; if (ok) await os.User.PushSubscription.optIn(); } } catch {}
  if (!ok && Notification.permission !== 'granted') { try { ok = (await Notification.requestPermission()) === 'granted'; } catch {} }
  if (ok || Notification.permission === 'granted') { lsSet('stride_notif', 'on'); armPeriodicReminder(); showNote('Stride', 'Reminders are on. Finish a test daily to keep your streak alive.'); return 'Reminders are on.'; }
  return 'Notifications were not allowed.';
}
