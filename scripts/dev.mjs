// npm run dev  ->  runs build.mjs immediately, serves the app, and rebuilds
// automatically whenever anything in src/ changes. Refresh the page to see it.
import { spawn } from 'node:child_process';
import { watch, readFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = process.cwd();
let building = false, queued = false;
function build() {
  if (building) { queued = true; return; }
  building = true;
  const p = spawn(process.execPath, ['build.mjs'], { stdio: 'inherit' });
  p.on('close', () => { building = false; if (queued) { queued = false; build(); } });
}
build();
let timer;
watch(join(root, 'src'), { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(build, 150); });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.sql': 'text/plain', '.md': 'text/plain' };
createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (path === '/') path = '/index.html';
  const file = normalize(join(root, path));
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(readFileSync(file));
}).listen(5173, () => console.log('Stride dev: http://localhost:5173  (builds on start and on every src/ change)'));
