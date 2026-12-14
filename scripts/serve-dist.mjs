// Servidor estático curto para scripts/cards.mjs: serve dist/ em http://127.0.0.1:4173.
// Existe para o passo best-effort da automação diária rodar sem dependências além do Node.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain' };

http.createServer(async (req, res) => {
  try {
    const file = path.resolve(dist, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(dist)) { res.writeHead(403); res.end(); return; }
    const target = (await stat(file)).isDirectory() ? path.join(file, 'index.html') : file;
    res.writeHead(200, { 'content-type': types[path.extname(target)] || 'application/octet-stream' });
    res.end(await readFile(target));
  } catch {
    res.writeHead(404); res.end();
  }
}).listen(4173, '127.0.0.1', () => console.log('dist/ servido em http://127.0.0.1:4173'));
