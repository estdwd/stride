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
  // Register our worker first, at the app root scope, so OneSignal reuses the
  // same registration instead of racing it (a common reason push never arrives).
  const ready = ('serviceWorker' in navigator)
    ? navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch(() => null)
    : Promise.resolve(null);
  const s = document.createElement('script'); s.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'; s.defer = true; document.head.appendChild(s);
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(async OS => {
    try {
      await ready;
      await OS.init({ appId: APP_ID, serviceWorkerPath: 'sw.js', serviceWorkerParam: { scope: './' }, notifyButton: { enable: false } });
      window.__os = OS; osLink(ctxRef.current);
      if (notifOn()) { try { await OS.User.PushSubscription.optIn(); } catch {} armPeriodicReminder(); }
    } catch (e) { try { console.warn('OneSignal init failed', e); } catch {} }
  });
}
export async function showNote(title, body, tag) {
  try { if (window.StrideNative && window.StrideNative.notify) { window.StrideNative.notify(title, body || ''); return true; } } catch {}
  if (notifState() !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: tag || 'stride', renotify: true, data: { url: './' } });
    return true;
  } catch { try { new Notification(title, { body, icon: 'icons/icon-192.png' }); return true; } catch { return false; } }
}
export async function sendTestNotification() {
  const st = notifState();
  if (st === 'unsupported') return 'This browser cannot show notifications. Install Stride to your home screen and try again.';
  if (st === 'denied') return 'Notifications are blocked for Stride. Allow them in phone/browser settings, then tap Test again.';
  if (st !== 'granted') { const r = await toggleNotifications(); if (notifState() !== 'granted') return r; }
  lsSet('stride_notif', 'on'); armPeriodicReminder();
  const ok = await showNote('Stride test notification', 'It works. Reminders come every 4 hours in the daytime.', 'stride-test');
  return ok ? 'Test sent — check your notification shade.' : 'Could not show it. Install Stride and allow notifications, then try again.';
}
export const PUSH_VARIANTS = [
  ['Your streak is on the line', 'Take a quick test to keep your streak alive.'],
  ['JAMB waits for nobody', 'Ten questions now beats cramming later.'],
  ['Small steps, big score', 'One practice test today moves your target closer.'],
  ['Beat yesterday', 'Open Stride and top your last score.'],
  ['English first', 'A quick Use of English drill sharpens everything.'],
  ['Weak areas shrink daily', 'Review one mistake and turn it into a mark.'],
  ['Future you says thanks', 'Study a little now, thank yourself on exam day.'],
  ['Mock mode', 'Try the JAMB Simulator and feel the real CBT pressure.'],
  ['Consistency wins', 'Show up today. That is the whole secret.'],
  ['One test, zero excuses', 'It takes minutes. Your admission is worth it.'],
  ['Notes are waiting','Five fresh notes today. Read one, earn points.'],
  ['Challenge check','Your weekly challenge will not finish itself.'],
  ['Mistakes are marks','Retry your wrong questions and collect the marks.'],
  ['Simulator Sunday','Feel CBT pressure before the real day.'],
  ['Points up for grabs','Tick today\'s plan and bank Stride Points.'],
  ['Leaderboard moves','Someone just passed you. Take it back.'],
  ['Morning brain','Hard topic first while your brain is fresh.'],
  ['Night revision','Read one note before sleep. Memory loves it.'],
  ['Cut-off gap','Every test closes the gap to your course.'],
  ['No zero days','Even 10 questions keeps momentum alive.'],
  ['English marks hide','Idioms and concord are free marks. Grab them.'],
  ['CEO Floyd believes','Show up today. That is the assignment.'],
  ['Streak shield','Do not let yesterday\'s work waste.'],
  ['Badge hunting','One more session could unlock a badge.']
];

export const variantFor = (d = new Date()) => PUSH_VARIANTS[Math.floor(d.getTime() / 864e5) % PUSH_VARIANTS.length];
export function smartVariant(profile, d = new Date()) { const h=d.getHours(), streak=effStreak(profile||{});
  if (streak>=3 && h>=17) return ['Streak shield','Your '+streak+'-day streak needs one test tonight.'];
  if (h<10) return PUSH_VARIANTS[16]; if (h>=20) return PUSH_VARIANTS[17];
  return variantFor(d); }
export function scheduleReminder(profile, cfg = {}) {
  if (!notifOn()) return () => {};
  let timer = 0, stopped = false;
  const tick = () => {
    if (stopped) return;
    const now = new Date(), h = now.getHours();
    if (h >= 7 && h < 22) {
      const slot = ymd(now) + '-' + Math.floor(h / 4);
      if (lsGet('stride_remind_slot') !== slot) {
        lsSet('stride_remind_slot', slot);
        const v = smartVariant(profile);
        showNote(cfg.cfg_remind_title || v[0], cfg.cfg_remind_text || v[1], 'stride-4h');
      }
    }
    // wake at the next 4-hour boundary (07/11/15/19/23), not 4h after app open
    const next = new Date(now); next.setMinutes(0, 0, 0);
    next.setHours(h - (h % 4) + 4);
    timer = setTimeout(tick, Math.max(1000, next - now));
  };
  // Check the current slot soon after open (old code waited a full 4 hours,
  // so short sessions never got a reminder), then on each boundary.
  timer = setTimeout(tick, 1500);
  const onVis = () => { if (!document.hidden) { clearTimeout(timer); timer = setTimeout(tick, 500); } };
  document.addEventListener('visibilitychange', onVis);
  try { if (window.StrideNative && window.StrideNative.scheduleReminder) window.StrideNative.scheduleReminder(4); } catch {}
  return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); };
}
/* Best-effort background reminder where the browser supports Periodic Background Sync
   (installed PWA on Chrome/Android). The service worker shows the streak note. */
export async function armPeriodicReminder() {
  try {
    if (!notifOn() || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.ready;
    if (!('periodicSync' in reg)) return;
    const st = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => null);
    if (st && st.state === 'denied') return;
    await reg.periodicSync.register('stride-4h-reminder', { minInterval: 4 * 3600 * 1000 });
  } catch {}
}
export async function toggleNotifications() {
  const st = notifState(), os = window.__os;
  if (st === 'unsupported') return 'Notifications are not supported on this browser.';
  if (st === 'denied') return 'Notifications are blocked. Allow them for Stride in your browser or phone settings.';
  if (st === 'granted') {
    const off = lsGet('stride_notif') !== 'off'; lsSet('stride_notif', off ? 'off' : 'on');
    try { if (os) { if (off) await os.User.PushSubscription.optOut(); else await os.User.PushSubscription.optIn(); } } catch {}
    if (!off) { armPeriodicReminder(); showNote('Stride', 'Reminders are on. Every 4 hours in the daytime.'); }
    return off ? 'Reminders turned off.' : 'Reminders turned on.';
  }
  let ok = false;
  try { if (os) { await os.Notifications.requestPermission(); ok = Notification.permission === 'granted'; if (ok) await os.User.PushSubscription.optIn(); } } catch {}
  if (!ok && Notification.permission !== 'granted') { try { ok = (await Notification.requestPermission()) === 'granted'; } catch {} }
  if (ok || Notification.permission === 'granted') { lsSet('stride_notif', 'on'); armPeriodicReminder(); showNote('Stride', 'Reminders are on. Finish a test daily to keep your streak alive.'); return 'Reminders are on.'; }
  return 'Notifications were not allowed.';
}
