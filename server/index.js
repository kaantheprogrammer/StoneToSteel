// HTTP + WebSocket sunucusu.  `--dev` ile Vite aynı süreçte çalışır.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Lobby } from './rooms.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const DEV = process.argv.includes('--dev');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

if (!DEV && !existsSync(join(DIST, 'index.html'))) {
  console.error('dist/ bulunamadı. Önce "npm run build" çalıştır ya da geliştirme için "npm run dev" kullan.');
  process.exit(1);
}

let vite = null;
const http = createServer((req, res) => {
  if (vite) return vite.middlewares(req, res);
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  let file = normalize(join(DIST, path));
  if (file !== DIST && !file.startsWith(DIST + sep) && file !== DIST + sep) { res.writeHead(403).end(); return; }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
    'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  createReadStream(file).pipe(res);
});

if (DEV) {
  const { createServer: createVite } = await import('vite');
  vite = await createVite({ root: join(ROOT, 'client'), server: { middlewareMode: true, hmr: { server: http }, fs: { allow: [ROOT] } }, appType: 'spa' });
}

const lobby = new Lobby();
const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
http.on('upgrade', (req, socket, head) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws') { if (!DEV) socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => { ws.alive = true; ws.on('pong', () => { ws.alive = true; }); lobby.connect(ws); });
});
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
}, 20000).unref();

http.listen(PORT, () => {
  console.log(`\n  Stone to Steel çalışıyor${DEV ? ' (geliştirme)' : ''}\n  Bu bilgisayar : http://localhost:${PORT}`);
  for (const list of Object.values(networkInterfaces())) for (const a of list) if (a.family === 'IPv4' && !a.internal) console.log(`  Aynı ağdakiler : http://${a.address}:${PORT}`);
  console.log('');
});

export { http, lobby };
