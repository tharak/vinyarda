// A world with several people in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorld, loadWorld, settler, act, say } from '../src/sim/sim.js';
import { Host, MOST, cleanCommand, cleanName, newsFor, print, tick } from '../src/sim/together.js';

const KEY = (n) => `key-of-player-${String(n).padStart(4, '0')}`;
/** A page: it knows only what it is sent. */
function page(host, n, name = `P${n}`) {
  const p = { key: KEY(n), w: null, id: null, said: [], off: 0, over: false, get me() { return settler(p.w, p.id); }, go: (cmd, args = {}) => host.command(p.key, cmd, args) };
  p.send = (m) => {
    m = JSON.parse(JSON.stringify(m));
    if (m.k === 'world') { p.w = loadWorld(m.text); p.id = m.id; return; }
    const all = m.c ?? [], said = tick(p.w, all);
    all.forEach(([id], k) => { if (id === p.id) p.said.push(said[k]); });
    if (m.print && m.print !== print(p.w)) p.off++;
  };
  p.why = host.join(p.key, name, p.send, () => { p.over = true; });
  return p;
}
const run = (host, n) => { for (let i = 0; i < n; i++) host.tick(); };
const world = (seed = 3) => new Host(createWorld(seed, { player: false }));

test('two people live in the same world, and see each other act', () => {
  const host = world(), a = page(host, 1, 'Ana'); run(host, 40);
  const b = page(host, 2, 'Bruno'); run(host, 5);
  assert.equal(a.me.name, 'Ana'); assert.equal(settler(a.w, b.id).name, 'Bruno'); assert.ok(!a.me.mind && !b.me.mind);
  assert.equal(a.w.settlers.length, 6);
  const { x, y } = a.me; a.go('go', { x: x + 5, y });
  run(host, 60);
  assert.deepEqual(a.said, [null]); assert.ok(Math.hypot(a.me.x - x, a.me.y - y) > 2);
  assert.deepEqual([settler(b.w, a.id).x, settler(b.w, a.id).y], [a.me.x, a.me.y]);
});

test('the pages keep the very same world as the server, whoever comes and goes', () => {
  const host = world(8), all = [page(host, 1)]; run(host, 700);
  all.push(page(host, 2)); run(host, 900); all.push(page(host, 3)); run(host, 700);
  host.leave(all[1].key); run(host, 1500);
  for (const p of [all[0], all[2]]) { assert.equal(p.off, 0); assert.equal(print(p.w), print(host.w)); assert.deepEqual(p.w.left, host.w.left); }
});

test('goods pass from one player to another', () => {
  const host = world(), a = page(host, 1, 'Ana'), b = page(host, 2, 'Bruno'); run(host, 2);
  for (const w of [host.w, a.w, b.w]) { const m = w.markets[0]; for (const id of [a.id, b.id]) Object.assign(settler(w, id), { x: m.x, y: m.y + 1 }); settler(w, a.id).inv.wood = 3; settler(w, b.id).coins = 100; }
  a.go('list', { id: 'wood', n: 3, price: 4 }); run(host, 1);
  b.go('take', { offer: b.w.listings.find((l) => l.by === a.id).id, n: 3 }); run(host, 1);
  assert.deepEqual([a.said, b.said], [[null], [null]]);
  assert.ok(a.me.coins > 11); assert.equal(Math.round(b.me.coins), 88);
  assert.ok(newsFor(a.w, a.me, a.w.feed.at(-1)).startsWith('Bruno bought 3')); assert.equal(newsFor(b.w, b.me, b.w.feed.at(-1)), null);
});

test('whoever leaves is played on for, and gets the same settler back', () => {
  const host = world(), a = page(host, 1), b = page(host, 2); run(host, 3);
  const { id } = a; host.leave(a.key); run(host, 2);
  assert.ok(settler(host.w, id).mind); assert.ok(!settler(b.w, b.id).mind); assert.equal(a.go('stop'), false);
  const again = page(host, 1); run(host, 2);
  assert.equal(again.id, id); assert.ok(!again.me.mind);
  const third = page(host, 1); run(host, 1); assert.ok(again.over && !third.over, 'the newest page counts');
  host.leave(again.key, again.send); run(host, 1); assert.ok(!settler(host.w, id).mind, 'and the old one closing changes nothing');
});

test('time stands still when nobody is there', () => {
  const host = world(), t = host.w.t; run(host, 50); assert.equal(host.w.t, t);
  const a = page(host, 1); run(host, 10); assert.ok(host.w.t > t); host.leave(a.key); run(host, 1);
  const then = host.w.t; run(host, 50); assert.equal(host.w.t, then);
});

test('a full world gives its simulated settlers away, and then nobody is let in', () => {
  const host = world(), all = Array.from({ length: MOST }, (_, n) => { const p = page(host, n); run(host, 1); return p; });
  assert.ok(all.every((p) => p.why === null)); assert.equal(host.w.settlers.length, MOST);
  assert.equal(new Set(all.map((p) => p.id)).size, MOST); assert.ok(host.w.settlers.every((s) => !s.mind));
  assert.match(page(host, 99).why, /full/);
  host.leave(all[4].key); run(host, 1); assert.match(page(host, 99).why, /full/);
  host.now = () => Date.now() + 15 * 864e5; const late = page(host, 99); run(host, 1); assert.equal(late.id, all[4].id);
});

test('the world and its seats survive a restart', () => {
  const host = world(), a = page(host, 1); run(host, 100);
  const next = Host.load(host.save()), b = page(next, 1); run(next, 1);
  assert.equal(b.id, a.id); assert.equal(Math.round(next.w.t), Math.round(host.w.t));
});

test('names are only letters, digits and spaces, and nobody has the same one', () => {
  assert.equal(cleanName('<img src=x>'), 'img srcx'); assert.equal(cleanName('  José   da Silva Sauro'), 'José da Silva'); assert.equal(cleanName('<>'), 'Settler'); assert.equal(cleanName({}), 'object Object');
  const host = world(), a = page(host, 1, 'Ana'), b = page(host, 2, 'Ana'); run(host, 1);
  assert.deepEqual([a.me.name, b.me.name], ['Ana', 'Ana 2']);
});

test('nobody can speak for someone else, or send what breaks the world', () => {
  const host = world(), a = page(host, 1); run(host, 2);
  for (const [name, args] of [['constructor', {}], ['sell', { id: 'constructor', n: 1 }], ['sell', { id: 'wood', n: -5 }], ['fetch', { id: 'wood', n: 0.5 }], ['go', { x: NaN, y: 1 }], ['go', { x: { y: 1 } }], ['go', null], [3, {}], ['stop', { __proto__x: 1, 'a b': 2 }]]) assert.equal(cleanCommand(name, args), null);
  a.go('arrive', { name: 'x' }); a.go('back', { id: 1 }); run(host, 1);
  assert.deepEqual(a.said, ['You cannot do that.', 'You cannot do that.']);
  for (let n = 0; n < 200; n++) a.go('stop'); run(host, 1); assert.ok(a.said.length < 70);
});

test('any command with any words in it leaves everyone with sound goods and coins', () => {
  const host = world(5), a = page(host, 1), b = page(host, 2); run(host, 2);
  let r = 7; const dice = (n) => { r = (r * 16807) % 2147483647; return r % n; }, pick = (l) => l[dice(l.length)];
  const names = ['walk', 'go', 'gather', 'hunt', 'attack', 'loot', 'open', 'claim', 'hire', 'recruit', 'dismiss', 'call', 'offer', 'craft', 'queue', 'unqueue', 'steal', 'build', 'raise', 'equip', 'unequip', 'drop', 'use', 'sell', 'buy', 'give', 'list', 'take', 'post', 'deliver', 'bid', 'answer', 'cancel', 'stow', 'stowAll', 'upgrade', 'fetch', 'pile', 'settle', 'strike', 'mount', 'pave'];
  const words = ['wood', 'stone', 'copper_sword', 'ring', 'bag', 'weapon', 'house', 'market', 'goblin', 'nonsense', 'orc', 'horse', 0, 1, 2, 3, 5, 12, -1, 1.5, 100, 40000, 1e7, true, false, null], keys = ['id', 'n', 'x', 'y', 'dx', 'dy', 'i', 'k', 'm', 'from', 'to', 'price', 'each', 'slot', 'race', 'camp', 'quest', 'offer', 'bid', 'on', 'yes'];
  const gifts = (w) => { for (const p of [a, b]) { const s = settler(w, p.id); s.inv = { wood: 9, stone: 9, copper_sword: 1 }; s.coins += 200; s.hp = 100; } };
  for (let k = 0; k < 3000; k++) {
    if (k % 100 === 0) for (const w of [host.w, a.w, b.w]) gifts(w);
    const args = {}; for (const key of keys) if (dice(2) && Object.keys(args).length < 8) args[key] = pick(words);
    pick([a, b]).go(pick(names), args); host.tick();
  }
  for (const s of host.w.settlers) {
    assert.ok(Number.isFinite(s.coins) && s.coins >= -1e-6 && Number.isFinite(s.x) && Number.isFinite(s.y), s.name);
    for (const bag of [s.inv, ...Object.values(s.chests)]) for (const [id, n] of Object.entries(bag)) assert.ok(Number.isInteger(n) && n > 0, `${s.name}: ${id} ${n}`);
  }
  assert.equal(a.off + b.off, 0);
});

test('the news speaks of others by name, and what is meant for them stays theirs', () => {
  const host = world(), a = page(host, 1, 'Ana'), b = page(host, 2, 'Bruno'); run(host, 1);
  const hear = (p, text, who) => { say(p.w, text, who); return newsFor(p.w, p.me, p.w.feed.at(-1)); };
  assert.equal(hear(a, 'Ana now hold Grimwatch. Nobody lives there but you.', a.id), 'You now hold Grimwatch. Nobody lives there but you.');
  assert.equal(hear(b, 'Ana now hold Grimwatch. Nobody lives there but you.', a.id), 'Ana now holds Grimwatch.');
  assert.equal(hear(b, 'Your bag is full.', a.id), null); assert.equal(hear(b, 'Your bag is full.', b.id), 'Your bag is full.');
  assert.ok(act);
});

test('the server lets two pages in, passes on what they do and keeps its files to itself', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vinyarda-')), file = join(dir, 'world.json'), port = 20000 + (process.pid % 20000), at = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [join(import.meta.dirname ?? '.', '../tools/serve.mjs'), '--together'], { env: { ...process.env, PORT: port, HOST: '127.0.0.1', WORLD: file, SEED: '4' }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise((yes) => server.stdout.once('data', yes));
    const post = (path, body, signal) => fetch(`${at}/together/${path}`, { method: 'POST', body: JSON.stringify(body), signal });
    const enter = async (n) => {
      const stop = new AbortController(), r = await post('join', { key: KEY(n), name: `P${n}` }, stop.signal), read = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
      const next = async (want) => { for (;;) { const i = rest.indexOf('\n'); if (i >= 0) { const m = JSON.parse(rest.slice(0, i)); rest = rest.slice(i + 1); if (want(m)) return m; } else rest += (await read.read()).value; } };
      return { next, stop, id: (await next((m) => m.k === 'world')).id };
    };
    const a = await enter(1), b = await enter(2);
    assert.equal((await post('act', { key: KEY(1), name: 'walk', args: { dx: 1, dy: 0 } })).status, 204);
    const seen = await b.next((m) => m.c?.some(([id, name]) => id === a.id && name === 'walk')); assert.ok(seen);
    assert.equal((await post('act', { key: KEY(9), name: 'stop', args: {} })).status, 410); assert.equal((await post('join', { name: 'x' })).status, 409);
    assert.equal((await fetch(`${at}/`, { redirect: 'manual' })).headers.get('location'), '/?together');
    for (const path of ['', 'src/main.js', 'css/style.css', 'vendor/three.js']) assert.equal((await fetch(`${at}/${path}?alone`)).status, 200, `${path} is part of the page`);
    for (const path of ['.git/config', 'package.json', 'README.md', 'tools/serve.mjs', 'test/old.js', 'src/..%2fpackage.json', 'src']) assert.equal((await fetch(`${at}/${path}`)).status, 404, `${path} is not`);
    a.stop.abort(); assert.ok(await b.next((m) => m.c?.some(([id, name, x]) => id === 0 && name === 'away' && x.id === a.id))); b.stop.abort();
    const done = new Promise((yes) => server.once('exit', yes)); server.kill('SIGTERM'); await done;
    assert.ok(existsSync(file)); assert.equal(JSON.parse(readFileSync(file, 'utf8')).seats.length, 2);
  } finally { server.kill('SIGKILL'); rmSync(dir, { recursive: true, force: true }); }
});
