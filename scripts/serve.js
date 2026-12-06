// Local static server for dist/, mirroring Workers static assets: /d/7-2 and /d/7-2/ serve d/7-2/index.html,
// unknown paths get 404.html. Usage: node scripts/serve.js [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const port = Number(process.argv[2] ?? 8787);

async function resolve(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  const file = normalize(join(DIST, decoded));
  if (!file.startsWith(DIST)) return null;
  for (const candidate of [file, join(file, 'index.html')]) {
    const s = await stat(candidate).catch(() => null);
    if (s?.isFile()) return candidate;
  }
  return null;
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  const file = await resolve(pathname);
  const body = await readFile(file ?? join(DIST, '404.html'));
  res.writeHead(file ? 200 : 404, { 'content-type': TYPES[extname(file ?? '.html')] ?? 'application/octet-stream' });
  res.end(body);
}).listen(port, () => console.log(`http://localhost:${port}`));
