// One world with several people in it. The server and every page run the same world: the server says which commands
// belong to which tick, everybody carries them out, and as the rules are exact, everybody has the same world.
import { act, step, newcomer, settler, saveWorld, loadWorld } from './sim.js';
import { makeMind } from './bots.js';

export const MOST = 12;   // settlers in a world, simulated ones included
export const CHECK = 50;   // ticks between two looks at whether a page still has the same world

// What happens to the seats is a command too, from settler 0, whom nobody can be.
const SEATS = {
  arrive: (w, { name }) => { newcomer(w, freeName(w, name)); return null; },
  back(w, { id }) { const s = settler(w, id); if (s) { s.mind = null; s.task = null; } return null; },
  away(w, { id }) { const s = settler(w, id); if (s && !s.mind) { s.mind = makeMind(w, w.settlers.indexOf(s)); s.task = null; s.paving = false; } return null; },
  heir(w, { id, name }) { const s = settler(w, id); if (s) { s.name = freeName(w, name); s.mind = null; s.task = null; } return null; },
  even(w) { w.spentAt.forEach((t, i) => { if (t) w.spentAt[i] = Math.round(t); }); return null; },   // as a saved world has it
};

/** One tick: the commands, each [settler, name, args], and then a tenth of a second. Returns what came of each command. */
export function tick(w, commands = []) {
  const said = commands.map(([id, name, args]) => {
    try { return id === 0 ? SEATS[name](w, args) : act(w, id, name, args); } catch { return 'You cannot do that.'; }
  });
  step(w, 0.1);
  return said;
}

/** Short, and different as soon as two worlds are. */
export const print = (w) => `${w.rng}:${w.nextId}:${w.settlers.map((s) => `${Math.round(s.x)},${Math.round(s.y)},${Math.round(s.coins)}`).join(';')}`;

/** Letters, digits and spaces: a name ends up in what others read. */
export const cleanName = (text) => String(text ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() || 'Settler';
function freeName(w, name) {
  const taken = new Set(['You', ...w.settlers.map((s) => s.name)]);
  if (!taken.has(name)) return name;
  for (let n = 2; ; n++) if (!taken.has(`${name} ${n}`)) return `${name} ${n}`;
}

const NUMBERS = new Set(['dx', 'dy', 'x', 'y', 'i', 'n', 'm', 'price', 'each', 'from', 'to', 'camp', 'quest', 'offer', 'bid']), NEEDS = { walk: ['dx', 'dy'], go: ['x', 'y'], build: ['k', 'x', 'y'], pile: ['x', 'y'] };
/** A command as it came over the network, or null. Nothing in it is to be trusted. */
export function cleanCommand(name, args) {
  if (typeof name !== 'string' || name in {} || typeof args !== 'object' || !args || Array.isArray(args)) return null;
  const out = {}, list = Object.entries(args);
  if (list.length > 8) return null;
  for (const [k, v] of list) {
    if (k in {} || !/^\w{1,12}$/.test(k)) return null;
    if (typeof v === 'number' ? !Number.isFinite(v) || Math.abs(v) > 1e7 : typeof v === 'string' ? !/^[\w:.-]{1,60}$/.test(v) || v in {} : typeof v !== 'boolean' && v !== null) return null;
    if (NUMBERS.has(k) && v !== null && typeof v !== 'number') return null;
    if (k === 'n' && !(Number.isInteger(v) && v > 0)) return null;
    out[k] = v;
  }
  return (NEEDS[name] ?? []).every((k) => (out[k] ?? null) !== null) ? [name, out] : null;
}

/** The news of a shared world as `me` should hear it, or null when it is for someone else. The rules speak to one player. */
export function newsFor(w, me, { who, text }) {
  const s = who && settler(w, who);
  if (!s || (s.mind && s !== me)) return text;
  const own = text.startsWith(`${s.name} `);
  if (s === me) return own ? `You${text.slice(s.name.length)}` : text;
  if (!own) return null;
  return text.replace(/ now hold /, ' now holds ').replace(/ now have /, ' now has ').replace(/ took down your /, ' took down their ').replace(/^(.*? now holds [^.]*\.).*$/, '$1');
}

/** The host's side: the world, who sits where, and whose commands wait for the next tick. It knows no network. */
export class Host {
  constructor(world, seats = [], now = Date.now) { Object.assign(this, { w: world, seats, now, n: 0, queue: [], waiting: [], online: new Map() }); }

  /** Someone with this key comes in. send(message) reaches them, close() ends their connection. Returns why not, or null. */
  join(key, name, send, close = () => {}) {
    if (typeof key !== 'string' || !/^[\w-]{16,64}$/.test(key)) return 'This page has no key.';
    let seat = this.seats.find((s) => s.key === key);
    if (!seat) {
      const soon = this.queue.filter(([who, n]) => who === 0 && n === 'arrive').length, called = cleanName(name);
      const mine = new Set(this.seats.map((s) => s.id)), long = this.now() - 14 * 864e5;
      if (this.w.settlers.length + soon < MOST) { seat = { key, id: null }; this.queue.push([0, 'arrive', { name: called }, seat]); }
      else {   // nobody's settler first, and then whoever has been away for two weeks
        const free = this.w.settlers.find((s) => s.mind && !mine.has(s.id)), old = !free && this.seats.find((s) => s.id && !this.online.has(s.key) && s.seen < long);
        if (!free && !old) return 'This world is full.';
        if (old) this.seats.splice(this.seats.indexOf(old), 1);
        seat = { key, id: (free ?? old).id };
        this.queue.push([0, 'heir', { id: seat.id, name: called }]);
      }
      this.seats.push(seat);
    } else if (seat.id) this.queue.push([0, 'back', { id: seat.id }]);
    seat.seen = this.now();
    this.online.get(key)?.close();   // the same person on another page: the newest counts
    this.online.set(key, { seat, send, close, in: false, owes: 0 });
    return null;
  }

  leave(key, send) {
    const o = this.online.get(key);
    if (!o || (send && o.send !== send)) return;
    this.online.delete(key); o.seat.seen = this.now();
    if (o.seat.id) this.queue.push([0, 'away', { id: o.seat.id }]); else o.seat.gone = true;
  }

  command(key, name, args) {
    const o = this.online.get(key);
    if (!o?.in || o.owes > 60) return false;
    o.owes++;
    const c = cleanCommand(name, args);
    this.queue.push(c ? [o.seat.id, ...c] : [o.seat.id, '', {}]);   // a bad one gets its answer in its turn too
    return true;
  }

  /** A tenth of a second. With nobody there, time stands still. */
  tick() {
    if (!this.online.size && !this.queue.length) return;
    const list = this.queue.splice(0), fresh = [...this.online.values()].filter((o) => !o.in);
    if (fresh.length) list.push([0, 'even', {}]);
    const before = new Set(this.w.settlers.map((s) => s.id)), commands = list.map(([id, name, args]) => [id, name, args]);
    tick(this.w, commands); this.n++;
    const born = this.w.settlers.filter((s) => !before.has(s.id));
    for (const [who, name, , seat] of list) if (who === 0 && name === 'arrive') { seat.id = born.shift().id; if (seat.gone) { delete seat.gone; if (!this.online.has(seat.key)) this.queue.push([0, 'away', { id: seat.id }]); } }
    const news = { k: 'tick', n: this.n, ...(commands.length && { c: commands }), ...(this.n % CHECK === 0 && { print: print(this.w) }) };
    for (const o of this.online.values()) if (o.in) { o.owes = 0; o.send(news); }
    if (!fresh.length) return;
    const text = saveWorld(this.w);
    for (const o of fresh) { o.in = true; o.send({ k: 'world', n: this.n, id: o.seat.id, text }); }
  }

  save() { return JSON.stringify({ seats: this.seats.filter((s) => s.id), world: saveWorld(this.w) }); }
  static load(text) {
    const { seats, world } = JSON.parse(text), host = new Host(loadWorld(world), seats);
    for (const s of seats) host.queue.push([0, 'away', { id: s.id }]);   // nobody is back yet
    return host;
  }
}
