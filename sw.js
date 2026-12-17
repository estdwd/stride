const V='stride-r1795936035985',SHELL=["./","./index.html","./stride.js","./stride.css","./manifest.webmanifest","./icons/apple-touch-icon.png","./icons/badge-96.png","./icons/icon-192.png","./icons/icon-512.png","./icons/icon.svg","./icons/maskable-512.png"];
try{importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js')}catch(e){}
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>null)))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='stride-cdn').map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const CDN=/^https:\/\/(esm\.sh|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET')return; const u=new URL(r.url);
  if(u.hostname.endsWith('supabase.co')||u.hostname.includes('googleapis.com')&&u.hostname.startsWith('generative'))return;
  if(CDN.test(r.url)){e.respondWith(caches.open('stride-cdn').then(c=>c.match(r).then(h=>{const n=fetch(r).then(x=>{if(x&&(x.ok||x.type==='opaque'))c.put(r,x.clone());return x}).catch(()=>h);return h||n})));return}
  if(u.origin!==location.origin)return;
  if(u.pathname.includes('/icons/')){e.respondWith(caches.match(r).then(h=>h||fetch(r)).then(async x=>{const h=new Headers(x.headers);h.set('Content-Disposition','inline');if(!h.get('Content-Type')||h.get('Content-Type')==='application/octet-stream')h.set('Content-Type','image/png');return new Response(await x.clone().blob(),{status:x.status,headers:h})}));return}
  if(r.mode==='navigate'){e.respondWith(caches.match(r,{ignoreSearch:true}).then(h=>h||fetch(r).catch(()=>caches.match('./index.html'))));return}
  e.respondWith(caches.match(r).then(h=>{const n=fetch(r).then(x=>{if(x&&x.ok)caches.open(V).then(c=>c.put(r,x.clone()));return x}).catch(()=>h);return h||n}));
});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(_){}e.waitUntil(self.registration.showNotification(d.title||'Stride',{body:d.body||'Time to keep your streak alive',icon:'icons/icon-192.png',badge:'icons/badge-96.png',tag:d.tag||'stride',data:{url:d.url||'./'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l)if('focus' in c)return c.focus();return clients.openWindow((e.notification.data&&e.notification.data.url)||'./')}))});
