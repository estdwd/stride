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
<meta name="theme-color" content="#0c0c0e" /><meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" /><meta name="apple-mobile-web-app-title" content="Stride" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<link rel="manifest" href="manifest.webmanifest" /><link rel="apple-touch-icon" href="icons/apple-touch-icon.png" />
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23C9500F'/%3E%3Cpath d='M10 8h12v4H14v3h8v9H10v-4h8v-1h-8z' fill='%23fff'/%3E%3C/svg%3E" />
<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600&display=swap" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css" />
<link rel="stylesheet" href="${CSS}" /><title>Stride</title>
<style>html{background:#0c0c0e}html[data-theme=light]{background:#f5f5f3}</style></head>
<body><div id="root"></div>
<noscript>Stride needs JavaScript.</noscript>
<script type="module" src="${JS}"></script>
<script>if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))</script>
</body></html>`);
writeFileSync('manifest.webmanifest', JSON.stringify({
  id: './', name: 'Stride — JAMB Prep', short_name: 'Stride', start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
  background_color: '#0c0c0e', theme_color: '#0c0c0e', categories: ['education', 'productivity'],
  icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
}));
const files = []; (function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } })('icons');
const shell = ['./', './index.html', './' + JS, './' + CSS, './manifest.webmanifest', ...files.map(f => './' + f)];
writeFileSync('sw.js', `const V='stride-r${h('stride.js')}${h('stride.css')}',SHELL=${JSON.stringify(shell)};
try{importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js')}catch(e){}
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>null)))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='stride-cdn').map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const CDN=/^https:\\/\\/(esm\\.sh|cdn\\.jsdelivr\\.net|unpkg\\.com|fonts\\.googleapis\\.com|fonts\\.gstatic\\.com)\\//;
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET')return; const u=new URL(r.url);
  if(u.hostname.endsWith('supabase.co')||u.hostname.includes('googleapis.com')&&u.hostname.startsWith('generative'))return;
  if(CDN.test(r.url)){e.respondWith(caches.open('stride-cdn').then(c=>c.match(r).then(h=>{const n=fetch(r).then(x=>{if(x&&(x.ok||x.type==='opaque'))c.put(r,x.clone());return x}).catch(()=>h);return h||n})));return}
  if(u.origin!==location.origin)return;
  if(u.pathname.includes('/icons/')){e.respondWith(caches.match(r).then(h=>h||fetch(r)).then(async x=>{const h=new Headers(x.headers);h.set('Content-Disposition','inline');if(!h.get('Content-Type')||h.get('Content-Type')==='application/octet-stream')h.set('Content-Type','image/png');return new Response(await x.clone().blob(),{status:x.status,headers:h})}));return}
  if(r.mode==='navigate'){e.respondWith(caches.match(r,{ignoreSearch:true}).then(h=>h||fetch(r).catch(()=>caches.match('./index.html'))));return}
  e.respondWith(caches.match(r).then(h=>h||fetch(r).then(x=>{if(x&&x.ok)caches.open(V).then(c=>c.put(r,x.clone()));return x})));
});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(_){}e.waitUntil(self.registration.showNotification(d.title||'Stride',{body:d.body||'Time to keep your streak alive',icon:'icons/icon-192.png',badge:'icons/badge-96.png',tag:d.tag||'stride',data:{url:d.url||'./'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l)if('focus' in c)return c.focus();return clients.openWindow((e.notification.data&&e.notification.data.url)||'./')}))});
`);
console.log('built ' + JS + ' (' + Math.round(statSync('stride.js').size / 1024) + ' KB), ' + CSS + '. index.html, sw.js and manifest are connected to it.');
