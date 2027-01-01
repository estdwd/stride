const V='stride-r6aaa3658c5ef42f2',SHELL=["./","./index.html","./stride.js?v=6aaa3658","./stride.css?v=c5ef42f2","./manifest.webmanifest","./icons/apple-touch-icon.png","./icons/badge-96.png","./icons/icon-192.png","./icons/icon-512.png","./icons/icon.svg","./icons/maskable-512.png","./icons/screenshot-home.png"];
try{importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js')}catch(e){}
// Install fetches the shell fresh (cache:'reload'), so a new deploy can never
// save the previous build's files under the new build's cache name.
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>fetch(u,{cache:'reload'}).then(x=>{if(x&&x.ok)return c.put(u,x)}).catch(()=>null)))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const ks=await caches.keys(),old=ks.filter(x=>x!==V&&x!=='stride-cdn');
  await Promise.all(old.map(x=>caches.delete(x)));
  await self.clients.claim();
  // This worker replaced an older build: reload open app pages once, so a deploy
  // (e.g. the liquid glass dock) appears without anyone hunting for a hard refresh.
  // First install has no old cache, so it never reloads. Test progress is autosaved.
  if(old.length){const cs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    await Promise.all(cs.map(c=>{try{const p=new URL(c.url).pathname;
      if((p.endsWith('/')||p.endsWith('/index.html'))&&c.visibilityState!=='hidden')return Promise.resolve(c.navigate(c.url)).catch(()=>null)}catch(_){}return null}));}
})()));
const CDN=/^https:\/\/(esm\.sh|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
// Pages are network-first: a fresh deploy wins on the next open, the saved copy is
// only the offline/slow-network fallback (3s), and it is refreshed in the background.
// (Cache-first pages were why deploys never showed up: the old index.html was served forever.)
async function navPage(e){
  const c=await caches.open(V);
  const cached=(await c.match('./index.html'))||(await c.match('./'));
  const net=fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}).then(async x=>{
    if(!x||!x.ok)return null;
    const hd=new Headers(x.headers);hd.delete('content-encoding');hd.delete('content-length');
    const fresh=new Response(await x.blob(),{status:200,headers:hd});
    await c.put('./index.html',fresh.clone());await c.put('./',fresh.clone());
    return fresh;
  }).catch(()=>null);
  e.waitUntil(net);
  const first=await Promise.race([net,new Promise(r=>setTimeout(()=>r(null),3000))]);
  return first||cached||(await net)||new Response('Stride is offline and is not saved on this phone yet. Connect once, then it works offline.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
}
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET')return; const u=new URL(r.url);
  if(u.hostname.endsWith('supabase.co')||u.hostname.includes('googleapis.com')&&u.hostname.startsWith('generative'))return;
  if(CDN.test(r.url)){e.respondWith(caches.open('stride-cdn').then(c=>c.match(r).then(h=>{const n=fetch(r).then(x=>{if(x&&(x.ok||x.type==='opaque'))c.put(r,x.clone());return x}).catch(()=>h);return h||n})));return}
  if(u.origin!==location.origin)return;
  if(r.mode==='navigate'){e.respondWith(navPage(e));return}
  if(u.pathname.includes('/icons/')){e.respondWith(caches.match(r).then(h=>h||fetch(r)).then(async x=>{
    if(!x)return new Response('',{status:404});
    const h=new Headers(x.headers);h.set('Content-Disposition','inline');
    if(!h.get('Content-Type')||h.get('Content-Type')==='application/octet-stream')h.set('Content-Type','image/png');
    return new Response(await x.clone().blob(),{status:x.status,headers:h})}).catch(()=>new Response('',{status:404})));return}
  // Version-stamped bundle files (?v=hash) never change under that name: cache-first.
  // Anything else same-origin: saved copy now, refreshed in the background.
  if(/[?&]v=[a-f0-9]+/.test(u.search)){e.respondWith(caches.match(r).then(h=>h||fetch(r).then(x=>{if(x&&x.ok)caches.open(V).then(c=>c.put(r,x.clone()));return x})));return}
  e.respondWith(caches.open(V).then(async c=>{const h=await c.match(r);
    const n=fetch(r).then(x=>{if(x&&x.ok)c.put(r,x.clone());return x}).catch(()=>h);
    e.waitUntil(n.catch(()=>null));return h||n}));
});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(_){try{d={body:e.data?e.data.text():''}}catch(_){}}
  const n=d.notification||d.custom||d,url=n.url||n.launchURL||(n.data&&n.data.url)||'./';
  e.waitUntil(self.registration.showNotification(n.title||n.headings||'Stride',{body:n.body||n.contents||'Time to keep your streak alive',icon:'icons/icon-192.png',badge:'icons/badge-96.png',tag:n.tag||'stride',data:{url}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();
  const url=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async l=>{
    for(const c of l){if(new URL(c.url).origin===location.origin){try{await c.focus()}catch(_){}
      if(c.url!==url&&'navigate' in c){try{await c.navigate(url)}catch(_){}}return}}
    return clients.openWindow(url)}))});
self.addEventListener('periodicsync',e=>{if(e.tag==='stride-4h-reminder'||e.tag==='stride-daily-reminder'){const h=new Date().getHours();if(h<7||h>=22)return;e.waitUntil(
  self.registration.showNotification('Your streak is on the line',{body:'Take a quick test to keep your streak alive.',icon:'icons/icon-192.png',badge:'icons/badge-96.png',tag:'stride-4h',data:{url:'./'}}))}});
