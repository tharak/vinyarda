// Puts a frame together: ground, roads, shade, then everything that stands on the land from the
// back to the front, then mist, sunbeams and the light of the hour, and last the words.
import { SIZE, NODES, BUILDINGS, ANIMALS, SQUARE, STAGE, STAGES, hideOf, HP, DAY, THEFT_TIME, baseOf } from '../sim/data.js';
import { towerOf, walled } from '../sim/towers.js';
import { at, FOREST, HILL, inside, SAND, WATER } from '../sim/world.js';
import { riding, treasure, level, market, settler, cannotBuild, cannotPile, swingTime, craftTime } from '../sim/sim.js';
import { CALM, clamp, dice, ease, ell, hash, INK, lay, line, poly, shadeOf, sharp, sheet } from './paint.js';
import { drawLand, drawRoads, makeLand } from './land.js';
import { drawShoal, glint, nodeOf } from './nature.js';
import { chimneyOf, EMBER, fire, flag, hallOf, houseOf, lairOf, LOW, marketOf, paving, pileOf, relicOf, rune, runeAt, sackOf, smoke, spireOf, WARD, wardOf } from './town.js';
import { PAINT, partsOf, risingAt, ruinOf, inWalls } from './castle.js';
import { advance, begin, blaze, gauges, gaze, paintTint, ping, ripple } from './wave.js';
import { stamp } from './icons.js';
import { colours, denOf, GLOW as LIT, kindOfTower, TALL, toils, TOWER_AT, yardOf } from './foes.js';
import { blow, beastOf, chips, drawBench, drawCast, drawHat, fishing, personOf, tunicOf, working } from './folk.js';

export function makeView(canvas) {
  const V = { canvas, g: canvas.getContext('2d'), zoom: 1, x: 0, y: 0, w: 1, h: 1, tile: 40, px: 45, seen: new Map(), land: null, tint: null, tintAt: -1, edges: [], shade: null, light: null };
  return Object.assign(V, FLAT(V));
}
// What the page asks of a view. The view in depth answers the same questions in its own way.
const DOORS = { tower: [1.1, 5.4], city: [1.6, 3.9], world: [0.85, 4.4], build: [1.2, 2.4], quests: [0.95, 1.8], keep: [3, 3.6], barracks: [1, 1.1], stall: [0.8, 1.3] };
const FLAT = (V) => ({
  draw: drawFrame, yaw: 0, tall: TALL, foot: 1.2, seat: 1.68, portrait: null,
  // A point of the land under the finger, or above it at a height.
  toWorld: (px, py, up = 0) => ({ x: V.x + (px - V.w / 2) / V.tile, y: V.y + (py - V.h / 2) / V.tile + up }),
  at: (x, y, up = 0) => [V.w / 2 + (x - V.x) * V.tile, V.h / 2 + (y - up - V.y) * V.tile],
  miss: (px, py, x, y, up) => { const p = V.toWorld(px, py, up); return Math.hypot(x - p.x, y - p.y); },   // how far off, in tiles
  // Buildings and the like: the smaller the number, the further in front. Null when missed.
  onto: (px, py, k, x, y) => { const p = V.toWorld(px, py), [wide, tall] = DOORS[k], dy = p.y - y; return Math.abs(p.x - x) < wide && dy < 0.7 && dy > -tall ? -y : null; },
  // The crown of a tree covers the tile above it, so the tree in front comes first.
  node: (px, py, w) => { const p = V.toWorld(px, py); for (const [dy, tree] of [[1, true], [0], [0.75], [1.3, true], [1.9, true]]) if (inside(p.x, p.y + dy)) { const i = at(p.x, p.y + dy); if (w.kind[i] && w.left[i] && (!tree || w.kind[i] === 1)) return i; } return -1; },
});
export const flatten = (V) => Object.assign(V, FLAT(V));

export function fit(V) {
  const r = V.canvas.getBoundingClientRect(), d = Math.min(V.most ??= 2, devicePixelRatio || 1);
  V.w = r.width; V.h = r.height; V.dpr = d;
  V.canvas.width = Math.max(1, Math.round(r.width * d)); V.canvas.height = Math.max(1, Math.round(r.height * d));
  V.soft = d > 1 ? 4 : 3; V.shade = sheet(V.canvas.width / V.soft, V.canvas.height / V.soft); V.light = sheet(V.canvas.width / 8, V.canvas.height / 8);
}

// ---------------------------------------------------------------- zones

// The edge of the zones follows the tiles. Here it becomes smooth lines, with a ward stone now and then.
// A line round a base is `wild`: nobody is safe from other settlers in there, so it glows like embers.
function edgesOf(w) {
  const W = SIZE + 1, at = new Map(), edges = [], wild = (z) => !!w.markets[z - 1]?.tower, add = (a, b, one, two) => { const e = { a, b, used: false, wild: wild(one) || wild(two) }; edges.push(e); for (const v of [a, b]) { if (!at.has(v)) at.set(v, []); at.get(v).push(e); } };
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const z = w.zone[y * SIZE + x];
    const right = x + 1 < SIZE ? w.zone[y * SIZE + x + 1] : 0, down = y + 1 < SIZE ? w.zone[(y + 1) * SIZE + x] : 0;
    if (z !== right) add(y * W + x + 1, (y + 1) * W + x + 1, z, right);
    if (z !== down) add((y + 1) * W + x, (y + 1) * W + x + 1, z, down);
  }
  const lines = [];
  for (const e of edges) if (!e.used) {
    e.used = true;
    const run = [e.a, e.b];
    for (const way of [1, -1]) for (;;) { const v = way > 0 ? run[run.length - 1] : run[0], next = at.get(v).find((o) => !o.used && o.wild === e.wild); if (!next) break; next.used = true; const to = next.a === v ? next.b : next.a; if (way > 0) run.push(to); else run.unshift(to); }
    const ring = run[0] === run[run.length - 1] && run.length > 3; if (ring) run.pop();
    let p = run.map((v) => ({ x: v % W, y: Math.floor(v / W) }));
    const n = p.length;
    for (let k = 0; k < 4; k++) p = p.map((o, i) => { if (!ring && (!i || i === n - 1)) return o; const a = p[(i + n - 1) % n], b = p[(i + 1) % n]; return { x: (a.x + 2 * o.x + b.x) / 4, y: (a.y + 2 * o.y + b.y) / 4 }; });
    if (ring) p.push(p[0]);
    let all = 0; for (let i = 1; i < p.length; i++) all += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    const step = all / Math.max(1, Math.round(all / 3.4)), posts = [{ ...p[0], i: 0 }]; let gone = 0;
    for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y); while (gone + l >= step * posts.length - 1e-6 && l > 0) { const f = (step * posts.length - gone) / l; posts.push({ x: p[i - 1].x + (p[i].x - p[i - 1].x) * f, y: p[i - 1].y + (p[i].y - p[i - 1].y) * f, i }); } gone += l; }
    const path = new Path2D(); p.forEach((o) => path.lineTo(o.x, o.y));
    lines.push({ path, posts, line: p, now: p, home: posts.map((o) => ({ ...o })), wild: e.wild });
  }
  return lines;
}

// What an older people left in the wild. It lies where nothing grows, and gives way to roads and cities.
export function relicsOf(w) {
  const all = [], n = 9;
  for (let by = 0; by < SIZE; by += n) for (let bx = 0; bx < SIZE; bx += n) {
    const r = dice(by * 131 + bx * 17 + 5); if (r() > 0.72) continue;
    for (let k = 0; k < 14; k++) {
      const x = bx + Math.floor(r(n)), y = by + Math.floor(r(n)), i = y * SIZE + x, on = w.ground[i], round = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) round.push((y + dy) * SIZE + x + dx);
      if (x < 2 || y < 2 || x > SIZE - 3 || y > SIZE - 3 || on === WATER || round.some((j) => w.kind[j] || w.ground[j] !== on) || w.towers.some((c) => Math.hypot(c.x - x, c.y - y) < 8)) continue;
      const pick = { [SAND]: ['bones'], [FOREST]: ['shrooms', 'log', 'shrooms', 'statue', 'arch'], [HILL]: ['stones', 'arch', 'statue', 'bones'] }[on] ?? ['stones', 'arch', 'log', 'statue', 'bones'];
      all.push({ x: x + 0.5, y: y + 0.75, k: pick[Math.floor(r(pick.length))], round }); break;
    }
  }
  return all;
}

// ---------------------------------------------------------------- the hour of the day

// A day begins in the morning and ends with a night. The sun goes from one side to the other.
export function sky(w) {
  const f = (w.t % DAY) / DAY, night = ease(0.68, 0.79, f) * (1 - ease(0.9, 0.985, f)), gold = clamp(ease(0.54, 0.66, f) * (1 - ease(0.7, 0.8, f)) + ease(0.9, 0.96, f) + (f < 0.1 ? 1 - ease(0, 0.1, f) : 0));
  const to = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  return { night, lean: night > 0.5 ? 0.5 : -0.85 + 1.85 * clamp((f + 0.04) / 0.72), gold, depth: 0.42 - 0.2 * night, tone: to(to([255, 255, 255], [255, 196, 140], gold * 0.72), [76, 86, 142], night * 0.95) };
}
// Light comes in four kinds: of fire, of the wards, and of those who live in lairs, the last cold as the dead.
const GLOW = { gold: ['255,206,132', '255,176,96', '255,140,60'], ward: ['190,255,240', '110,240,215', '50,190,190'], fell: ['216,255,150', '140,230,90', '70,170,60'], cold: ['210,255,248', '110,210,220', '50,120,170'] }, glows = {};
let haze = null, fog = null, beam = null;
function glowOf(kind = 'gold') { if (!glows[kind]) { const c = glows[kind] = sheet(64, 64), g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32), [a, b, d] = GLOW[kind]; f.addColorStop(0, `rgba(${a},1)`); f.addColorStop(0.35, `rgba(${b},.55)`); f.addColorStop(1, `rgba(${d},0)`); g.fillStyle = f; g.fillRect(0, 0, 64, 64); } return glows[kind]; }
function fogOf() { if (!fog) { fog = sheet(160, 64); const g = fog.getContext('2d'), r = dice(12); for (let n = 0; n < 34; n++) { const x = 80 + r(56, -56), y = 32 + r(10, -10), a = r(26, 12); g.save(); g.translate(x, y); g.scale(1, 0.5); const f = g.createRadialGradient(0, 0, 0, 0, 0, a); f.addColorStop(0, 'rgba(214,224,232,.16)'); f.addColorStop(1, 'rgba(214,224,232,0)'); g.fillStyle = f; g.fillRect(-a, -a, 2 * a, 2 * a); g.restore(); } } return fog; }
function beamOf() { if (!beam) { beam = sheet(48, 96); const g = beam.getContext('2d'), across = g.createLinearGradient(0, 0, 48, 0); across.addColorStop(0, 'rgba(255,226,150,0)'); across.addColorStop(0.3, 'rgba(255,226,150,.55)'); across.addColorStop(0.6, 'rgba(255,236,180,.9)'); across.addColorStop(1, 'rgba(255,226,150,0)'); g.fillStyle = across; g.fillRect(0, 0, 48, 96); g.globalCompositeOperation = 'destination-in'; const down = g.createLinearGradient(0, 0, 0, 96); down.addColorStop(0, 'rgba(0,0,0,0)'); down.addColorStop(0.25, 'rgba(0,0,0,1)'); down.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = down; g.fillRect(0, 0, 48, 96); } return beam; }
function clouds(g) {   // soft shapes that repeat, thrown on the land as shade
  if (!haze) {
    const n = 128, c = sheet(n, n), h = c.getContext('2d');
    for (let k = 0; k < 26; k++) { const q = hash(k * 7 + 3), x = (q % 40) + 20 + (k % 3) * 22, y = ((q >> 8) % 26) + 26 + (k % 2) * 30, r = 9 + ((q >> 14) % 12); for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { const f = h.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); f.addColorStop(0, 'rgba(16,10,44,.36)'); f.addColorStop(1, 'rgba(16,10,44,0)'); h.fillStyle = f; h.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
    haze = g.createPattern(c, 'repeat');
  }
  return haze;
}

// ---------------------------------------------------------------- a frame

export function smoothed(V, o, dt) {
  const p = V.seen.get(o.id);
  if (!p || Math.hypot(p.x - o.x, p.y - o.y) > 3) { const n = { x: o.x, y: o.y, up: 0 }; V.seen.set(o.id, n); return n; }
  const k = 1 - Math.exp(-dt * 16), dx = o.x - p.x, dy = o.y - p.y;
  if (Math.hypot(dx, dy) > 0.02) p.up += ((dy < 0 && -dy > Math.abs(dx) * 1.3 ? 1 : 0) - p.up) * Math.min(1, dt * 12); else if (!o.moving) p.up *= 1 - Math.min(1, dt * 1.5);
  p.x += dx * k; p.y += dy * k;
  return p;
}
export const SPLINTERS = { 1: ['#d6ae78', '#8a6848', '#5a7d3c'], 2: ['#c9c2b6', '#87827d', '#ffe9b8'], 3: ['#ffe2ad', '#f39a45', '#7f7469'], 4: ['#f0fbff', '#9ec4dc', '#6b6878'], 5: ['#7b9040', '#d9c2ff', '#2c5636'] };

// What both views keep up with: a new world, zones that move, the city that grows. Says where to look then.
export function keepUp(V, w, me, ui, t) {
  if (V.world !== w) { V.world = w; V.land = makeLand(w); V.relics = relicsOf(w); V.seen.clear(); V.tintAt = -1; V.zones = V.wave = V.fills = null; V.pull = 1; V.away = false; }
  if (!V.wave && (Math.abs(w.t - V.tintAt) > 0.9 || V.tintAt < 0)) {
    V.tintAt = w.t; if (V.seen.size > 800) V.seen.clear();
    if (!V.zones || w.zone.some((z, i) => z !== V.zones[i])) { const old = V.zones, was = V.reaches; V.zones = w.zone.slice(); V.reaches = new Map(w.markets.map((m) => [m.id, m.reach])); V.edges = edgesOf(w); if (old) begin(V, w, old, was, t); else paintTint(w, V); }
  }
  advance(V, w, me, t);
  return ui.placing ? null : gaze(V, me, t);
}

export function drawFrame(V, w, me, ui, t, dt) {
  const { g } = V, G = keepUp(V, w, me, ui, t);
  // While the city you are in grows, you see all of it.
  const whole = (V.w < 520 ? 34 : 42) * V.zoom, far = G ? Math.min(1, Math.max(0.4, (Math.min(V.w, V.h * 0.8) / 2 / (G.reach + 1.6)) / whole)) : 1;
  V.show = !!G?.busy; V.pull = G ? 1 + (far - 1) * G.on : 1; V.tile = whole * V.pull; V.px = sharp(whole * V.dpr, V.zoom !== 1);
  // A device that cannot keep up gets a world with less going on in the air, and then a coarser picture.
  V.slow = (V.slow ?? 0) + (clamp(dt, 0, 0.1) - (V.slow ?? 0)) * 0.02; if (V.slow > 0.03) V.plain = true; else if (V.slow < 0.019) V.plain = false;
  V.lag = V.slow > 0.034 ? (V.lag ?? 0) + Math.min(dt, 0.1) : 0; if (V.lag > 2.5 && V.dpr > 1.2) { V.most = V.dpr > 1.5 ? 1.5 : 1.2; V.lag = 0; V.slow = 0.02; fit(V); V.px = sharp(whole * V.dpr, V.zoom !== 1); }
  V.beat = (V.beat ?? 0) + 1;
  const eye = smoothed(V, me, dt), S = sky(w), px = V.px, s = V.tile * V.dpr;
  look(V, G ? { x: eye.x + (G.m.x - eye.x) * G.on, y: eye.y + (G.m.y - eye.y) * G.on } : eye, ui.placing, dt, V.show ? 0 : ui.cover);
  const ox = V.ox = Math.round(V.dpr * (V.w / 2 - V.x * V.tile)), oy = V.oy = Math.round(V.dpr * (V.h / 2 - V.y * V.tile)), base = () => g.setTransform(s, 0, 0, s, ox, oy);
  g.imageSmoothingEnabled = true; g.globalAlpha = 1;
  drawLand(V.land, g, V, t);
  base();
  const hw = V.w / V.tile / 2, hh = V.h / V.tile / 2;
  const x0 = Math.max(0, Math.floor(V.x - hw - 1)), x1 = Math.min(SIZE - 1, Math.ceil(V.x + hw + 1)), y0 = Math.max(0, Math.floor(V.y - hh - 1)), y1 = Math.min(SIZE - 1, Math.ceil(V.y + hh + 3.2));
  const seen = (o, pad = 2) => o.x > x0 - pad && o.x < x1 + pad && o.y > y0 - pad && o.y < y1 + pad;
  let l = SIZE, r = -1, u = SIZE, d = -1;   // only where a zone is in view
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.zone[y * SIZE + x]) { l = Math.min(l, x); r = Math.max(r, x); u = Math.min(u, y); d = Math.max(d, y); }
  if (r >= 0) { l = Math.max(0, l - 1); u = Math.max(0, u - 1); r = Math.min(SIZE, r + 2); d = Math.min(SIZE, d + 2); g.globalAlpha = 0.34; g.drawImage(V.tint, l, u, r - l, d - u, l, u, r - l, d - u); g.globalAlpha = 1; }
  drawRoads(g, w, x0, y0, x1, y1);
  for (const m of w.markets) if (!m.tower && seen(m, 7)) lay(g, paving(m, SQUARE, px), m.x, m.y);
  g.save(); const out = new Path2D(); out.rect(x0 - 9, y0 - 9, x1 - x0 + 19, y1 - y0 + 19); for (const c of w.towers) if (walled(c) && seen(c, 9)) out.rect(c.x - 5.1, c.y - 6.9, 10.2, 10.8); g.clip(out, 'evenodd');   // not where walls stand
  g.lineCap = 'round'; for (const e of V.edges) { const v = CALM ? 0.5 : 0.5 + Math.sin(t * 1.3) * 0.2; const [glow, core] = e.wild ? EMBER : [WARD, '#e4fff8']; for (const [c, l, a] of [[glow, 0.34, 0.13], [glow, 0.12, 0.22], [core, 0.035, 0.6]]) { g.globalAlpha = a * (0.6 + v * 0.7); g.strokeStyle = c; g.lineWidth = l; g.stroke(e.path); } g.globalAlpha = 1; } g.restore();
  ripple(g, V, t);

  // Whatever stands on the land: `p` is a kept picture, `f` draws the rest, `cast` a shadow.
  const all = [], lamps = [], add = (o) => all.push(o), folk = [];
  const gust = (x, y) => (CALM || V.plain ? 0 : ease(0.45, 0.95, Math.sin(x * 0.16 + y * 0.09 - t * 0.55)));   // wind crosses the land in gusts
  const hits = new Map(); for (const o of w.settlers) if (o.task?.k === 'gather' && working(w, o) && seen(o)) hits.set(o.task.i, o);
  for (const a of w.animals) if (toils(a) && seen(a)) hits.set(a.node, a);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * SIZE + x, k = w.kind[i]; if (!k) continue;
    if (NODES[k].water) { if (w.left[i]) { g.save(); g.translate(x + 0.5, y + 0.7); drawShoal(g, k, w.left[i], i, CALM ? 0 : t); g.restore(); } continue; }
    const n = nodeOf(w, i, NODES[k].amount, px); if (!n) continue;
    const h = hash(i + 5), by = hits.get(i), since = by ? blow(by.id, t).since : 9;
    add({ x: x + 0.5 + ((h & 31) - 15.5) / 110, y: y + 0.7 + ((h >> 5 & 31) - 15.5) / 160, p: n.p, tall: n.tall, sway: gust(x, y) * (n.sway ?? 0) * Math.sin(t * 2.6 + x * 0.9 + y * 0.5) + (since < 0.35 ? Math.sin(since * 40) * 0.03 * (1 - since / 0.35) : 0), f: by || n.glint ? () => { if (n.glint) glint(g, i, t); if (by) chips(g, 0, k === 1 ? -0.4 : -0.25, since, SPLINTERS[k], i); } : null });
  }
  for (const m of w.markets) if (!m.tower && seen(m, 6)) {
    add({ x: m.x, y: m.y, p: marketOf(m, px), f: m.look > 0.5 ? () => ward(g, t, m.id) : null }); if (m.look > 0.5) lamps.push([m.x, m.y - 1.2, 4.4, 0.95, 'ward'], [m.x - 1.6, m.y - 0.7, 2, 0.6], [m.x + 1.6, m.y - 0.7, 2, 0.6]);
    for (const [k, o] of Object.entries(SQUARE)) if (k !== 'market') { const x = m.x + o.x, y = m.y + o.y; if (m.look > 0.5) { lamps.push([x, y - 0.6, 2.7, 0.85]); if (k === 'city' || k === 'world') lamps.push([x, y - 2.8, 2, 0.6]); } add({ x, y, p: hallOf(k, m, px), mine: true, tall: { city: 3.4, world: 3.8, build: 1.9, quests: 1.4 }[k], wide: { city: 1.5, world: 0.6, build: 1.1, quests: 0.8 }[k], f: m.look > 0.45 && (k === 'city' || k === 'world') ? () => (k === 'city' ? flag(g, 0.62, -4.82, '#93231f', t, 0.8, m.id) : flag(g, 0, -5.0, '#4a3a6e', t, 0.7, m.id + 3)) : null }); }
  }
  const piles = [];
  for (const o of w.settlers) for (const id in o.piles) if (seen(o.piles[id])) { const m = market(w, +id), p = o.piles[id]; piles.push({ s: o, m, p, value: treasure(o, m) }); }
  const heap = (value, o) => pileOf(value, tunicOf(o, o === me), px, (c) => drawHat(c, 'gold_crown'));
  for (const o of piles) add({ x: o.p.x, y: o.p.y, p: heap(o.value, o.s), f: o.value > 40 ? () => glint(g, o.s.id * 31 + o.m.id, t * 1.6) : null });
  for (const b of w.buildings) if (seen(b)) { add({ x: b.x, y: b.y + 0.3, p: houseOf(b, px), mine: true, tall: 2.4, wide: 1, f: b.look > 0.6 ? () => smoke(g, ...chimneyOf(b), t, b.id) : null }); if (b.look > 0.45) lamps.push([b.x, b.y - 0.6, 2.7, 0.85]); }
  for (const d of w.drops) if (seen(d)) add({ x: d.x, y: d.y, p: sackOf(px), f: () => glint(g, Math.round(d.x * 9), t * 2) });
  for (const c of w.towers) if (seen(c, 9)) {
    const full = Object.keys(c.hoard).length > 0 || c.coins > 0, lord = c.master && settler(w, c.master), lit = c.race ? LIT[c.race] : lord && c.level ? 'gold' : null, cloth = lord ? tunicOf(lord, lord === me) : colours[c.race] ?? null, kind = kindOfTower(c), y = c.y + TOWER_AT + 0.9, grand = c.level >= STAGE.castle, home = lit && !c.race;
    add({ x: c.x, y, p: c.level ? spireOf(kind, lit, cloth, px) : ruinOf(kind, cloth, px), mine: true, tall: c.level ? 5 : 1.8, wide: 1.1 }); if (lit) lamps.push([c.x, y - 0.2, 3, 0.8, lit], [c.x, y - 4.6, 2.2, 0.7, lit]);
    for (const o of partsOf(c.level)) { const q = PAINT[o.k], big = grand && (o.k === 'corner' || o.k === 'gate'); add({ x: c.x + o.x, y: c.y + o.y + q.y, p: q.of(kind, lit, cloth, px, o, big), mine: true, tall: big ? q.tall * 1.7 : q.tall, wide: q.wide }); if (lit && o.k !== 'rampart') lamps.push([c.x + o.x, c.y + o.y + q.y - 0.5, o.k === 'keep' ? 4 : 2, 0.75, lit]); }
    const rise = risingAt(w, c), grow = (x, y, p, tall) => add({ x: c.x + x, y: c.y + y, f: () => { g.beginPath(); g.rect(-4, -8, 8, 8.2); g.clip(); lay(g, p, 0, (1 - rise.f) * tall); } });   // out of the ground, as it is built
    if (rise && !c.level) grow(0, TOWER_AT + 0.92, spireOf(kind, null, cloth, px), 5.5); else if (rise) for (const o of rise.parts) grow(o.x, o.y + PAINT[o.k].y, PAINT[o.k].of(kind, null, cloth, px, o, false), PAINT[o.k].tall);
    add({ x: c.x, y: c.y, p: !c.race ? yardOf(full, px) : c.race === 'goblin' ? lairOf(full, px) : denOf(c.race, full, px), flat: true, f: c.race || home ? () => { fire(g, 0.95, 0.48, t, 1.15, c.id, lit); smoke(g, 0.95, -0.3, t, c.id, 0.7); } : null });
    if (c.race || home) lamps.push([c.x + 0.95, c.y + 0.1, 3.8 + (CALM ? 0 : Math.sin(t * 9) * 0.15), 1, lit], [c.x, c.y - (c.race === 'dragon' ? 0.4 : 1.2), c.race === 'dragon' ? 3.4 : 1.9, 0.7]);
  }
  for (const o of V.relics) if (seen(o, 3) && !o.round.some((i) => w.zone[i] || w.road[i])) { add({ x: o.x, y: o.y, p: relicOf(o.k, px), tall: LOW.has(o.k) ? 0 : o.k === 'shrooms' ? 0.9 : 2, wide: 1.2 }); if (o.k === 'shrooms') lamps.push([o.x, o.y - 0.5, 2.2, 0.8, 'ward']); }
  for (const e of V.edges) for (let n = 0; n < e.posts.length; n++) { const a = e.posts[n], [u, z, q] = runeAt(n); if (seen(a, 2) && !(e.wild && inWalls(w, a)) && (n || e.posts.length < 2 || Math.hypot(a.x - e.posts.at(-1).x, a.y - e.posts.at(-1).y) > 1)) { add({ x: a.x, y: a.y, p: wardOf(n, px, e.wild), f: () => { g.globalAlpha = CALM ? 0.4 : 0.3 + Math.sin(t * 1.3 + n) * 0.3; rune(g, 0, u, z, q, e.wild ? EMBER[1] : '#e4fff8', 0.04); } }); lamps.push([a.x, a.y - 0.4, 1.7, 0.8, e.wild ? 'gold' : 'ward']); } }
  for (const a of w.animals) if (seen(a)) { const p = smoothed(V, a, dt), o = { x: p.x, y: p.y, dir: a.dir, live: true, p: beastOf(a, t, px) }; folk.push(o); add(o); }
  for (const o of w.settlers) if (seen(o)) {
    const p = o === me ? eye : smoothed(V, o, dt), ride = o.moving && riding(w, o), T = o.task, bench = working(w, o) && T.k === 'craft';
    const e = { x: p.x, y: p.y, dir: o.dir, live: true, p: personOf(w, o, o === me, t, p.up > 0.5 && !T?.i, px), f: ride || bench ? () => { if (ride && !CALM) for (let n = 0; n < 4; n++) { const a = (t * 1.6 + n / 4) % 1; ell(g, -0.5 - a * 0.7, -0.05 - a * 0.2, 0.06 + a * 0.12, 0.04 + a * 0.08, `rgba(176,152,112,${0.5 * (1 - a)})`); } if (bench) { g.translate(0.46, 0.06); drawBench(g, /bar|sword|axe|pick|knife|mail|copper|iron/.test(T.id), blow(o.id, t).since); } } : null };
    folk.push(e); add(e); lamps.push([p.x, p.y - 0.4, o === me ? 3.1 : 1.7, o === me ? 0.62 : 0.4]);
    if (fishing(w, o)) { const i = T.i, near = T.t / swingTime(o, NODES[w.kind[i]].gives); add({ x: p.x, y: p.y + 0.01, f: () => drawCast(g, o, (i % SIZE) + 0.5 - p.x, Math.floor(i / SIZE) + 0.5 - p.y, near, w, t) }); }
  }
  all.sort((a, b) => a.y - b.y);

  // shadows, all in one layer so that they never add up
  const c = V.shade.g ??= V.shade.getContext('2d'), k = s / V.soft, cx = ox / V.soft, cy = oy / V.soft;
  if (V.beat % (V.plain ? 3 : 2) === 0 || !V.cast) {   // drawn every other frame, and moved along with the map in between
  V.cast = { ox, oy }; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, V.shade.width, V.shade.height);
  if (S.night < 0.9 && !V.plain) { const p = clouds(c), z = k * 0.3, m = CALM ? 0 : t; p.setTransform(new DOMMatrix([z, 0, 0, z * 0.8, cx + m * k * 0.3, cy + m * k * 0.1])); c.fillStyle = p; c.globalAlpha = 1 - S.night; c.fillRect(0, 0, V.shade.width, V.shade.height); c.globalAlpha = 1; }
  for (const o of all) {
    if (o.flat || !o.p) continue;
    c.setTransform(k, 0, -S.lean * k, 0.44 * k, cx + o.x * k, cy + o.y * k);
    if (o.dir < 0) c.scale(-1, 1);
    c.drawImage(shadeOf(o.p), -o.p.l, -o.p.t, o.p.w, o.p.h);
  }
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = S.depth; g.drawImage(V.shade, ox - V.cast.ox, oy - V.cast.oy, V.canvas.width, V.canvas.height); g.globalAlpha = 1; base();

  if (seen(me)) { const v = CALM ? 0 : Math.sin(t * 3) * 0.02; for (const [c, l] of [['#1b141866', 0.1], ['#ffd97a', 0.045]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.ellipse(eye.x, eye.y + 0.02, 0.42 + v, 0.18 + v * 0.5, 0, 0, 7); g.stroke(); } }
  if (ui.aim) {   // what the action button would go for
    const o = ui.aim.mark ?? V.seen.get(ui.aim.at.id) ?? ui.aim.at, v = CALM ? 0 : Math.sin(t * 4) * 0.03, r = ui.aim.wide ?? 0.56;
    g.lineCap = 'butt'; g.setLineDash([0.2, 0.12]); g.lineDashOffset = CALM ? 0 : -t * 0.25; for (const [c, l] of [['#1b141899', 0.1], ['#ffb27a', 0.05]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.ellipse(o.x, o.y + 0.06, r + v, (r + v) * 0.46, 0, 0, 7); g.stroke(); } g.setLineDash([]);
  }
  for (const o of all) {
    g.setTransform(s, 0, 0, s, ox + Math.round(o.x * s), oy + Math.round(o.y * s)); if (o.dir < 0) g.scale(-1, 1);
    // nobody gets lost behind a tree or a rock, and you are never lost behind a house
    const lost = (q) => q.y < o.y - 0.02 && o.y - q.y < o.tall && Math.abs(q.x - o.x) < (o.wide ?? (o.mine ? 1.2 : 0.85));
    g.globalAlpha = o.tall && (o.mine ? lost(eye) : folk.some(lost)) ? 0.42 : 1;
    if (Math.abs(o.sway ?? 0) > 0.002) g.transform(1, 0, -o.sway, 1, 0, 0);
    if (o.p) lay(g, o.p);
    if (o.f) { g.save(); o.f(); g.restore(); }
  }
  base(); g.globalAlpha = 1;

  // what is in the air
  if (!CALM) {
    if (S.night < 0.4) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * SIZE + x; if (w.kind[i] !== 5 || !w.left[i] || hash(i) % 3) continue; const a = t * 0.7 + i, u = x + 0.5 + Math.sin(a) * 0.7 + Math.sin(a * 2.7) * 0.2, v = y - 0.1 + Math.cos(a * 1.3) * 0.35, f = Math.abs(Math.sin(t * 13 + i)) * 0.06 + 0.012, q = ['#efe8d2', '#e8bf4c', '#d9708f', '#8fb4f0'][i % 4]; ell(g, u - f * 0.7, v, f, 0.05, q, 0.4); ell(g, u + f * 0.7, v, f, 0.05, q, -0.4); line(g, INK, 0.016, u, v - 0.03, u, v + 0.04); }
    if (!V.plain) {   // sunbeams between the trees, and mist that lies in the woods when the sun is low
      const low = clamp(S.gold * 1.2 + S.night * 0.7), day = (1 - S.night) * (0.5 + S.gold * 0.5);
      for (let y = Math.floor(y0 / 5) * 5; y <= y1 + 3; y += 5) for (let x = Math.floor(x0 / 6) * 6; x <= x1 + 3; x += 6) {
        const h = hash(y * 257 + x), u = x + (h % 50) / 10, v = y + (h >> 6) % 4, on = u >= 0 && v >= 0 && u < SIZE && v < SIZE ? w.ground[Math.floor(v) * SIZE + Math.floor(u)] : 0; if (on !== FOREST || !woods(w, Math.floor(u), Math.floor(v))) continue;
        if (day > 0.05 && h % 3 === 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = day * (0.16 + Math.sin(t * 0.35 + h % 9) * 0.07); g.save(); g.translate(u, v); g.transform(1, 0, -S.lean * 0.45, 1, 0, 0); g.drawImage(beamOf(), -0.7, -4.2, 1.4, 4.6); g.drawImage(beamOf(), 0.5, -3.6, 0.7, 4); g.restore(); g.globalCompositeOperation = 'source-over'; }
        if (h % 2) { g.globalAlpha = (0.3 + low * 0.7) * (1 - S.night * 0.45); g.drawImage(fogOf(), u - 4 + Math.sin(t * 0.09 + h % 7) * 1.5, v - 2, 8.4, 3.8); }
      }
      g.globalAlpha = 1;
    }
    const n = Math.floor(t / 50), a = (t % 50) / 13, q = hash(n + 11);   // now and then a few birds cross over
    if (a < 1 && S.night < 0.5) for (let j = 0; j < 5; j++) { const u = V.x - hw - 2 + a * (hw * 2 + 5) - Math.abs(j - 2) * 0.55, v = V.y - hh * 0.6 + (q % 100) / 100 * hh + (j - 2) * 0.5 - a * 1.5, f = Math.sin(t * 9 + j) * 0.1; for (const [dy, tone, z] of [[1.6, '#15102b33', 0.8], [0, '#221a26', 1]]) { line(g, tone, 0.045 * z, u - 0.2 * z, v + dy - 0.07 - f, u - 0.05, v + dy, u, v + dy + 0.02, u + 0.05, v + dy, u + 0.2 * z, v + dy - 0.07 - f); } }
  }
  if (V.wave) for (const o of V.wave.grows) lamps.push([o.m.x, o.m.y, o.to * 1.3, clamp((t - V.wave.t) * 0.8)]);
  daylight(V, S, w, t, lamps, [x0, y0, x1, y1], s, ox, oy);
  base(); blaze(g, V, t, glowOf());

  base();
  if (ui.placing) {
    const p = ui.placing, pile = p.k === 'pile' && market(w, p.m), why = pile ? cannotPile(w, me, pile, p.x, p.y) : cannotBuild(w, me, p.k, p.x, p.y);
    g.globalAlpha = 0.7; lay(g, pile ? heap(treasure(me, pile), me) : p.k === 'market' ? marketOf({ look: 1 }, px) : houseOf({ id: 0, look: 1 }, px), p.x, p.y + (pile ? 0 : 0.3)); g.globalAlpha = 1;
    g.strokeStyle = why ? '#d63a26' : '#ffe9b8'; g.lineWidth = 0.08; g.strokeRect(p.x - 1, p.y - 1, 2, 2);
  }
  drawLabels(V, w, me, ui, t, seen, piles, dt);
}

export const woods = (w, x, y) => { let n = 0; for (let b = Math.max(0, y - 2); b <= Math.min(SIZE - 1, y + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(SIZE - 1, x + 2); a++) { const i = b * SIZE + a; if (w.kind[i] === 1 && w.left[i]) n++; } return n > 3; };
// The stone in the market breathes light, and sparks rise from it.
function ward(g, t, id) {
  const v = CALM ? 0.5 : 0.5 + Math.sin(t * 1.4 + id) * 0.5; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3 + v * 0.25; g.drawImage(glowOf('ward'), -1, -2.6, 2, 2);
  if (!CALM) for (let n = 0; n < 7; n++) { const a = (t * 0.22 + n / 7) % 1; g.globalAlpha = Math.sin(a * 3.14) * 0.9; ell(g, Math.sin(n * 2.4 + a * 4) * (0.5 - a * 0.25), -0.5 - a * 2.3, 0.024, 0.036, '#d8fff4'); }
}

// The colour of the hour is laid over everything, with holes in it for lamps, windows and fires.
function daylight(V, S, w, t, lamps, [x0, y0, x1, y1], s, ox, oy) {
  const { g } = V, tone = S.tone.map(Math.round);
  if (Math.min(...tone) > 251) return;
  const c = V.light.getContext('2d'), k = V.light.width / V.canvas.width, on = clamp(S.night * 1.3);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = `rgb(${tone.join()})`; c.fillRect(0, 0, V.light.width, V.light.height);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (on > 0.02) { c.globalCompositeOperation = 'lighter'; for (const [x, y, r, a, kind] of lamps) { c.globalAlpha = a * on; c.drawImage(glowOf(kind), (ox + (x - r) * s) * k, (oy + (y - r * 0.8) * s) * k, r * 2 * s * k, r * 1.6 * s * k); } }
  g.globalCompositeOperation = 'multiply'; g.drawImage(V.light, 0, 0, V.canvas.width, V.canvas.height);
  if (on > 0.02) {
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, a, kind] of lamps) if (r > 2 || kind) { g.globalAlpha = (kind ? 0.26 : 0.18) * a * on; const q = r * 0.5; g.drawImage(glowOf(kind), ox + (x - q) * s, oy + (y - q * 0.8) * s, q * 2 * s, q * 1.6 * s); }
    if (!CALM) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * SIZE + x, h = hash(i + 41); if (w.ground[i] !== FOREST || h % 13) continue; const a = Math.max(0, Math.sin(t * 1.4 + h % 60)) ** 3; if (a < 0.05) continue; g.globalAlpha = a * on; const u = x + 0.5 + Math.sin(t * 0.4 + h) * 0.6, v = y + Math.cos(t * 0.5 + h) * 0.4; g.drawImage(glowOf(), ox + (u - 0.11) * s, oy + (v - 0.11) * s, 0.22 * s, 0.22 * s); }   // fireflies
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

// The map follows you, except while you choose a spot: then it follows the spot.
const within = (v, a, b) => Math.max(a, Math.min(b, v));
function look(V, eye, spot, dt, cover) {
  const hw = V.w / V.tile / 2, hh = V.h / V.tile / 2;
  const x = spot ? within(V.x, spot.x - hw * 0.4, spot.x + hw * 0.4) : eye.x, y = spot ? within(V.y, spot.y - hh * 0.1, spot.y + hh * 0.4) : eye.y - 0.4 + (V.lift = V.lift ? V.lift + (cover / 2 - V.lift) * (1 - Math.exp(-dt * 9)) : cover ? 0.01 : 0) / V.tile;   // a page over the map moves the middle up
  if (spot) V.away = true;
  if (V.away) {
    const k = 1 - Math.exp(-dt * 7);
    V.x += (x - V.x) * k; V.y += (y - V.y) * k;
    if (spot || Math.hypot(V.x - x, V.y - y) > 0.03) return;
    V.away = false;
  }
  V.x = x; V.y = y;
}

// What floats above the land: gauges, signs and numbers, and no words.
export function drawLabels(V, w, me, ui, t, seen, piles, dt) {
  const { g, at } = V;
  g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  g.textAlign = 'center'; g.lineJoin = 'round';
  const word = (s, x, y, size, c = '#f8ecca', edge = INK) => { g.font = `800 ${size + 1}px 'Alegreya Sans', sans-serif`; g.strokeStyle = edge; g.lineWidth = 3.5; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
  const bar = (x, y, f, c) => { g.fillStyle = INK; g.fillRect(x - 19, y - 3, 38, 6); g.fillStyle = c; g.fillRect(x - 18, y - 2, 36 * Math.max(0, Math.min(1, f)), 4); };
  const sign = (id, x, y, z) => { const c = stamp(id, 64); if (c) g.drawImage(c, x - z / 2, y - z / 2, z, z); };
  // What each building is for, once you are near enough to use it.
  if (!V.show) for (const m of w.markets) if (!m.tower && Math.hypot(m.x - me.x, m.y - me.y) < 8) for (const [k, o] of Object.entries(SQUARE)) if (k !== 'market') sign(o.sign, ...at(m.x + o.x, m.y + o.y + 0.34), 26);
  for (const { s, p, value } of piles) if (s === me || (value >= 1 && Math.hypot(p.x - me.x, p.y - me.y) < 7)) { const [x, y] = at(p.x, p.y + 0.52); word(ui.num(value), x, y + (s === me ? 4 : 1), s === me ? 16 : 13, '#ffd97a'); }
  for (const s of w.settlers) if (seen(s)) {
    const p = V.seen.get(s.id) ?? s, [x, y] = at(p.x, p.y, (s.moving && riding(w, s) ? V.seat : V.foot) + (s.eq.vanity ? 0.24 : 0));
    word(String(level(s)), x, y - (s === me ? 6 : 0), 13, ui.pick?.id === s.id ? '#ffffff' : s.out ? '#ff8f6b' : '#ffd97a');   // the level everyone can see, and who is cast out
    if (s.hp < HP - 1) bar(x, y - (s === me ? 24 : 18), s.hp / HP, '#d6402f');
    if (s.got && w.t - s.got.t < 0.9 && s === me) { const up = y - 26 - (w.t - s.got.t) * 26; word('+1', x - 13, up + 5, 15, '#ffd97a'); sign(baseOf(s.got.id), x + 11, up, 26); }
  }
  for (const a of w.animals) if (!a.dead && a.hp < ANIMALS[a.k].hp && seen(a)) { const [x, y] = at(a.x, a.y, V.tall[a.k] ?? 1.25); bar(x, y, a.hp / ANIMALS[a.k].hp, '#d6402f'); }
  for (const m of w.markets) if (!m.tower && seen(m, 4)) gauges(g, V, m, ...at(m.x, m.y, 2.95), 13, t, dt);
  const T = me.task;
  if (T && T.t > 0 && !me.moving) {
    const full = T.k === 'gather' ? swingTime(me, NODES[w.kind[T.i]]?.gives ?? 'wood') : T.k === 'skin' ? swingTime(me, hideOf(w.animals.find((a) => a.id === T.id))) : T.k === 'craft' ? craftTime(me, T.id) : T.k === 'build' ? BUILDINGS[T.b].time : T.k === 'raise' ? STAGES[towerOf(w, me)?.level + 1]?.time ?? 1 : T.k === 'open' ? 3 : T.k === 'steal' ? THEFT_TIME : 1;
    const [x, y] = at(me.x, me.y + 0.42); bar(x, y, T.t / full, '#ffd97a');
  }
}

// The world on vellum: the land in faded ink, woods and hills as signs, and a castle for each city.
const charts = new WeakMap();
function chart(canvas, V, w, n, big) {
  const k = n / SIZE; let c = charts.get(canvas);
  if (c?.w === w && c.c.width === n) return c.c;
  c = { w, c: sheet(n, n) }; charts.set(canvas, c);
  const g = c.c.getContext('2d'), { map, pad } = V.land, wash = (mode, tone, a = 1) => { g.globalCompositeOperation = mode; g.globalAlpha = a; g.fillStyle = tone; g.fillRect(0, 0, n, n); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  g.imageSmoothingQuality = 'high'; g.drawImage(map, pad, pad, map.width - 2 * pad, map.height - 2 * pad, 0, 0, n, n);
  wash('color', '#a5793a', 0.5); wash('soft-light', '#ffe9b8', 0.7); wash('screen', '#8a6a3a', 0.62); wash('multiply', '#f2dfb0', 0.8);
  g.fillStyle = '#3f2a1acc'; for (let y = 1; y < SIZE; y++) for (let x = 1; x < SIZE; x++) { const wet = (u, v) => w.ground[v * SIZE + u] === WATER; if (wet(x, y) !== wet(x - 1, y)) g.fillRect(x * k - 0.6, y * k, Math.max(1, k * 0.22), k); if (wet(x, y) !== wet(x, y - 1)) g.fillRect(x * k, y * k - 0.6, k, Math.max(1, k * 0.22)); }
  {   // a wash of blue-green for the sea
    const m = sheet(SIZE, SIZE), q = m.getContext('2d'), img = q.createImageData(SIZE, SIZE); w.ground.forEach((on, i) => { if (on === WATER) img.data.set([74, 112, 110, 150], i * 4); }); q.putImageData(img, 0, 0); g.drawImage(m, 0, 0, n, n);
  }
  if (big) for (let y = 1; y < SIZE; y += 3) for (let x = 1 + (y % 2); x < SIZE; x += 3) {
    const on = w.ground[y * SIZE + x], h = hash(y * 311 + x), u = (x + (h % 10) / 10) * k, v = (y + (h >> 5 & 7) / 8) * k, z = k * 1.35;
    if (on === FOREST) { line(g, '#3f2a1a', z * 0.12, u, v, u, v - z * 0.5); poly(g, '#3d5a35', u - z * 0.42, v - z * 0.35, u, v - z * 1.35, u + z * 0.42, v - z * 0.35); poly(g, '#6d8a4a', u - z * 0.42, v - z * 0.35, u, v - z * 1.35, u - z * 0.02, v - z * 0.35); }
    else if (on === HILL && h % 3) { poly(g, '#5c4a3a', u - z * 0.8, v, u - z * 0.1, v - z * 1.2, u + z * 0.75, v); poly(g, '#c9b283', u - z * 0.62, v - z * 0.06, u - z * 0.1, v - z, u + z * 0.04, v - z * 0.06); }
    else if (on === WATER && h % 9 === 0) { g.strokeStyle = '#3f5a5a88'; g.lineWidth = Math.max(0.8, k * 0.18); g.beginPath(); g.arc(u - z * 0.4, v, z * 0.4, 3.4, 6.1); g.arc(u + z * 0.4, v, z * 0.4, 3.4, 6.1); g.stroke(); }
  }
  const f = g.createRadialGradient(n / 2, n / 2, n * 0.35, n / 2, n / 2, n * 0.74); f.addColorStop(0, 'rgba(74,40,14,0)'); f.addColorStop(1, 'rgba(74,40,14,.55)'); g.fillStyle = f; g.fillRect(0, 0, n, n);
  return c.c;
}
// The large one shows all of it. The small one in the corner goes along with you and shows NEAR tiles across.
const NEAR = 120;
export function drawMap(canvas, V, w, me, t = 0) {
  if (!V.land) return;
  const g = canvas.getContext('2d'), wide = canvas.width, big = wide > 300, n = big ? wide : Math.round((wide * SIZE) / NEAR), k = n / SIZE, off = (v) => -Math.round(Math.max(0, Math.min(n - wide, v * k - wide / 2)));
  g.setTransform(1, 0, 0, 1, off(me.x), off(me.y));
  g.imageSmoothingEnabled = true; g.drawImage(chart(canvas, V, w, n, big), 0, 0);
  g.globalAlpha = 0.9; g.drawImage(V.tint, 0, 0, n, n); g.globalAlpha = 1;
  if (!big) { g.fillStyle = '#3d5a35'; w.kind.forEach((q, i) => { if (q === 1 && w.left[i]) g.fillRect((i % SIZE) * k, Math.floor(i / SIZE) * k, k * 0.8, k * 0.8); }); }
  g.fillStyle = '#e8f4ea'; w.kind.forEach((q, i) => { if (NODES[q]?.water && w.left[i]) g.fillRect((i % SIZE) * k, Math.floor(i / SIZE) * k, k * 0.7, k * 0.7); });
  g.fillStyle = '#5d1510'; for (const i of w.roads) if (!big || i % 2) g.fillRect((i % SIZE) * k, Math.floor(i / SIZE) * k, Math.max(1.6, k * 0.8), Math.max(1.6, k * 0.8));
  for (const s of w.settlers) if (s !== me) { ell(g, s.x * k, s.y * k, Math.max(1.6, wide / 210), Math.max(1.6, wide / 210), INK); }
  const sign = (x, y, z, c, ...shapes) => { for (const [tone, wide] of [[INK, z * 0.36], [c, 0]]) for (const p of shapes) { const q = p.map((v, i) => (i % 2 ? y : x) + v * z); g.beginPath(); for (let i = 0; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.closePath(); if (wide) { g.strokeStyle = tone; g.lineWidth = wide; g.lineJoin = 'round'; g.stroke(); } g.fillStyle = tone; g.fill(); } }, z = big ? wide / 38 : wide / 26;
  // Towers, all of them: whoever has been near one knows who holds it, and it bears their colour. Your own is gold.
  for (const c of w.towers) {
    const x = c.x * k, y = c.y * k, mine = c.master === me.id, known = mine || c.seen[me.id], face = known && c.race && stamp(c.race, 64);
    const jag = known && !c.level, castle = known && c.level >= STAGE.walls ? [-1, 1].map((d) => [d * 0.4, 0.8, d * 0.4, -0.5, d * 0.62, -0.5, d * 0.62, -0.75, d * 0.84, -0.75, d * 0.84, -0.5, d * 1.06, -0.5, d * 1.06, 0.8]) : [];
    sign(x, y, z * (mine ? 1 : 0.8), mine ? '#f2c136' : !known ? '#b3a68c' : c.master ? '#c98adf' : c.race ? '#efe0b6' : '#ffffff', ...castle, ...jag ? [[-0.6, 0.8, -0.5, -0.75, -0.3, -0.5, -0.16, -0.85, 0.02, -0.1, 0.24, 0.1, 0.36, -0.12, 0.6, 0.8]] : [[-0.5, 0.8, -0.34, -0.55, 0.34, -0.55, 0.5, 0.8], [-0.62, -0.5, -0.62, -1.15, -0.3, -1.15, -0.3, -0.85, -0.14, -0.85, -0.14, -1.15, 0.14, -1.15, 0.14, -0.85, 0.3, -0.85, 0.3, -1.15, 0.62, -1.15, 0.62, -0.5]]);
    if (face) g.drawImage(face, x - z * 0.62, y - z * 0.3, z * 1.24, z * 1.24);
  }
  for (const m of w.markets) if (!m.tower) sign(m.x * k, m.y * k, z, m.reach === 0 ? '#8a8078' : '#a3231b', [-0.9, 0.7, -0.9, -0.7, -0.55, -0.7, -0.55, -0.4, -0.2, -0.4, -0.2, -1.0, 0.2, -1.0, 0.2, -0.4, 0.55, -0.4, 0.55, -0.7, 0.9, -0.7, 0.9, 0.7, 0.22, 0.7, 0.22, 0.2, 0, 0, -0.22, 0.2, -0.22, 0.7]);
  ping(g, V, k, t);
  if (V.yaw) {   // which way you look, once the world is turned
    const r = Math.max(6, wide / 40), a = -V.yaw - Math.PI / 2, at = (t, d) => [me.x * k + Math.cos(t) * r * d, me.y * k + Math.sin(t) * r * d], tip = [...at(a, 3.7), ...at(a + 0.75, 1.5), ...at(a - 0.75, 1.5)];
    g.strokeStyle = INK; g.lineWidth = r * 0.7; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 6; i += 2) g.lineTo(tip[i], tip[i + 1]); g.closePath(); g.stroke(); poly(g, '#ffdf8f', ...tip);
  }
  for (const [c, l] of [[INK, 5], ['#ffdf8f', 2.4]]) { g.strokeStyle = c; g.lineWidth = l * (big ? 1.3 : 1); g.beginPath(); g.arc(me.x * k, me.y * k, Math.max(6, wide / 40), 0, 7); g.stroke(); }
  if (me.fell && w.t - me.fell.t < 300) { g.strokeStyle = '#c3281b'; g.lineWidth = Math.max(2.5, wide / 110); const x = me.fell.x * k, y = me.fell.y * k, r = Math.max(4, wide / 50); g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); }
  if (big) {   // a wind rose where the sea is
    const x = n * 0.9, y = n * 0.89, a = n * 0.065; ell(g, x, y, a * 0.82, a * 0.82, '#3f2a1a22'); for (let q = 0; q < 8; q++) { const t = q * 0.7854 - 1.5708, l = q % 2 ? a * 0.62 : a, at = (o, d) => [x + Math.cos(t + o) * d, y + Math.sin(t + o) * d]; poly(g, '#3f2a1a', x, y, ...at(-0.39, a * 0.26), ...at(0, l)); poly(g, '#d9a83c', x, y, ...at(0.39, a * 0.26), ...at(0, l)); }
    g.font = `700 ${Math.round(a * 0.62)}px 'Grenze Gotisch', Georgia, serif`; g.textAlign = 'center'; g.fillStyle = '#6b1711'; g.fillText('N', x, y - a * 1.1);
  }
}
