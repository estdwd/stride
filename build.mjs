// node build.mjs  ->  writes index.html, stride.js, stride.css, sw.js, manifest.webmanifest into this folder
import { build } from 'esbuild';
import { writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

await build({
  entryPoints: { stride: 'src/main.jsx' }, outdir: '.', bundle: true, format: 'esm', minify: true, jsx: 'automatic',
  target: 'es2020', external: ['https://*'], define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none',
  loader: { '.js': 'jsx' }
}).catch(e => { console.error('\nBUILD FAILED: index.html was NOT updated, so the site still serves the old bundle.\nRun "npm install" if a package is missing.'); process.exit(1); });

// Version stamp from the real bundle bytes: index.html and the service worker point at exactly this build,
// so a browser can never pair a new index.html with an old stride.js (or the reverse).
const h = f => createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 8);
const JS = 'stride.js?v=' + h('stride.js'), CSS = 'stride.css?v=' + h('stride.css');
writeFileSync('index.html', `<!DOCTYPE html>
<html lang="en" data-theme="dark"><head>
<meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="description" content="Stride — JAMB prep with questions, notes, plans and simulator." /><meta name="theme-color" content="#0c0c0e" /><meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" /><meta name="apple-mobile-web-app-title" content="Stride" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<link rel="manifest" href="manifest.webmanifest" /><link rel="apple-touch-icon" href="icons/apple-touch-icon.png" />
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23FF4900'/%3E%3Cpath d='M7 4h18a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H15v2h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h12v-2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z' fill='%23fff'/%3E%3C/svg%3E" />
<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css" />
<link rel="stylesheet" href="${CSS}" /><title>Stride</title>
<style>html{background:#0c0c0e}html[data-theme=light]{background:#f5f5f3}</style></head>
<body><svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="stride-refract" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="n"/><feGaussianBlur in="n" stdDeviation="2" result="b"/><feDisplacementMap in="SourceGraphic" in2="b" scale="14" xChannelSelector="R" yChannelSelector="G"/></filter></svg><div id="root"></div>
<noscript>Stride needs JavaScript.</noscript>
<script type="module" src="${JS}"></script>
<script>if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))addEventListener('load',()=>{navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{const check=()=>reg.update().catch(()=>{});check();let last=Date.now();addEventListener('online',check);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>60000){last=Date.now();check()}})}).catch(()=>{})})</script>
</body></html>`);
writeFileSync('manifest.webmanifest', JSON.stringify({
  id: './', name: 'Stride — JAMB Prep', short_name: 'Stride', start_url: './', scope: './', display: 'standalone', display_override: ['window-controls-overlay','standalone','minimal-ui'], orientation: 'portrait', lang:'en', dir:'ltr', description:'JAMB prep: 10,900+ questions, daily plans, notes, simulator, Stride Points.',
  background_color: '#0c0c0e', theme_color: '#0c0c0e', categories: ['education', 'productivity'],
  shortcuts:[{name:'Practice',short_name:'Practice',url:'./?page=practice',icons:[{src:'icons/icon-192.png',sizes:'192x192'}]},{name:'Notes',short_name:'Notes',url:'./?page=notes',icons:[{src:'icons/icon-192.png',sizes:'192x192'}]},{name:'Stats',short_name:'Stats',url:'./?page=stats',icons:[{src:'icons/icon-192.png',sizes:'192x192'}]}],
  screenshots:[{src:'icons/screenshot-home.png',sizes:'390x844',type:'image/png',form_factor:'narrow',label:'Stride Home'}],
  icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
}));
const files = []; (function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } })('icons');
const shell = ['./', './index.html', './' + JS, './' + CSS, './manifest.webmanifest', ...files.map(f => './' + f)];
writeFileSync('sw.js', `const V='stride-r${h('stride.js')}${h('stride.css')}',SHELL=${JSON.stringify(shell)};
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
const CDN=/^https:\\/\\/(esm\\.sh|cdn\\.jsdelivr\\.net|unpkg\\.com|fonts\\.googleapis\\.com|fonts\\.gstatic\\.com)\\//;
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
`);
console.log('built ' + JS + ' (' + Math.round(statSync('stride.js').size / 1024) + ' KB), ' + CSS + '. index.html, sw.js and manifest are connected to it.');
