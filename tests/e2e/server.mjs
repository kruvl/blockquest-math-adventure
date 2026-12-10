// Servidor estático mínimo que publica dist/ bajo una subruta, igual que GitHub Pages
// (https://USUARIO.github.io/REPOSITORIO/). Sirve para comprobar que las rutas funcionan.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const BASE = '/blockquest-math-adventure/';
const ROOT = join(process.cwd(), 'dist');
const PORT = Number(process.env.PORT ?? 4180);
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (!url.pathname.startsWith(BASE)) {
    res.writeHead(404).end('not found');
    return;
  }
  let rel = url.pathname.slice(BASE.length) || 'index.html';
  rel = normalize(rel).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(ROOT, rel));
    res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(PORT, () => console.log(`serving dist at http://localhost:${PORT}${BASE}`));
