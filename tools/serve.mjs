// npm start : serve this folder. ES modules do not load from file://.
// npm run together : the same, and one world that everyone who opens the page shares.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Host } from '../src/sim/together.js';
import { createWorld } from '../src/sim/sim.js';

const root = normalize(join(fileURLToPath(import.meta.url), '../..'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const shared = process.argv.includes('--together'), port = Number(process.env.PORT ?? 8080), address = process.env.HOST ?? (shared ? '0.0.0.0' : '127.0.0.1');
const kept = process.env.WORLD ?? join(root, 'shared-world.json');
// All that a page needs, and all that anyone gets. A list of what to refuse would miss the other names a disk knows a file by: /Shared-World.json, on a Mac or on Windows.
const given = (file) => { const [top, ...rest] = relative(root, file).split(sep); return rest.length ? ['css', 'src', 'vendor'].includes(top) : top === 'index.html'; };

let host = null;
if (shared) {
  host = existsSync(kept) ? Host.load(readFileSync(kept, 'utf8')) : new Host(createWorld(Number(process.env.SEED) || 1 + Math.floor(Math.random() * 9999), { player: false }));
  const keep = () => { writeFileSync(`${kept}.new`, host.save(), { mode: 0o600 }); renameSync(`${kept}.new`, kept); };
  let next = performance.now();
  setInterval(() => { for (let n = 0; performance.now() >= next && n < 20; n++) { host.tick(); next += 100; } if (performance.now() > next + 1000) next = performance.now(); }, 25);
  setInterval(() => { if (host.online.size) keep(); }, 30000);
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { keep(); process.exit(0); });
}

async function told(req) {
  let text = '';
  for await (const part of req) { text += part; if (text.length > 4000) throw new Error('too long'); }
  return JSON.parse(text);
}
async function together(path, req, res) {
  if (req.method !== 'POST') return void res.writeHead(405).end();
  let m;
  try { m = await told(req); if (!m || typeof m !== 'object') throw 0; } catch { return void res.writeHead(400).end(); }
  if (path === '/together/act') return void res.writeHead(host.command(m.key, m.name, m.args) ? 204 : 410).end();
  if (path !== '/together/join') return void res.writeHead(404).end();
  if (host.online.size >= 40) return void res.writeHead(409).end('This world is full.');
  const send = (o) => { if (res.writableLength > 4e6) res.destroy(); else res.write(`${JSON.stringify(o)}\n`); };   // whoever cannot keep up starts anew
  const why = host.join(m.key, m.name, send, () => { send({ k: 'bye', why: 'You went on playing on another page.' }); res.end(); });
  if (why) return void res.writeHead(409, { 'content-type': 'text/plain; charset=utf-8' }).end(why);
  res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  res.on('close', () => host.leave(m.key, send));
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'), path = decodeURIComponent(url.pathname);
    if (host && path.startsWith('/together/')) return await together(path, req, res);
    if (host && path === '/' && !url.searchParams.has('together') && !url.searchParams.has('alone')) return void res.writeHead(302, { location: '/?together' }).end();
    const file = normalize(join(root, path === '/' ? 'index.html' : path));
    if (!given(file)) throw new Error('not for you');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body);
  } catch { if (!res.headersSent) res.writeHead(404); res.end('Not found'); }
}).listen(port, address, () => {
  console.log(`Vinyarda is at http://localhost:${port}`);
  if (shared && address === '0.0.0.0') for (const a of Object.values(networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log(`Others on your network: http://${a.address}:${port}`);
});
