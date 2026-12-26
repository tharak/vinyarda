// Puts a frame together: ground, roads, shadows, then everything that stands on the land from the
// back to the front, then clouds and the light of the hour, and last the words.
import { SIZE, NODES, BUILDINGS, ANIMALS, SQUARE, HP, DAY, THEFT_TIME } from '../sim/data.js';
import { FOREST } from '../sim/world.js';
import { load, riding, room, treasure, level, market, cannotBuild, cannotPile, swingTime, craftTime, recycleTime } from '../sim/sim.js';
import { box, CALM, clamp, ease, ell, hash, INK, lay, line, poly, shadeOf, sharp, sheet, SHADE } from './paint.js';
import { drawLand, drawRoads, makeLand } from './land.js';
import { drawShoal, glint, nodeOf } from './nature.js';
import { bunting, chimneyOf, fire, flag, hallOf, houseOf, lairOf, marketOf, paving, pileOf, postOf, sackOf, smoke } from './town.js';
import { blow, castPerson, beastOf, chips, drawBench, drawCast, drawHat, drawPerson, fishing, tunicOf, working } from './folk.js';

export function makeView(canvas) {
  const V = { canvas, g: canvas.getContext('2d'), zoom: 1, x: 0, y: 0, w: 1, h: 1, tile: 40, px: 45, seen: new Map(), land: null, tint: null, tintAt: -1, edges: [], shade: null, light: null };
  V.toWorld = (px, py) => ({ x: V.x + (px - V.w / 2) / V.tile, y: V.y + (py - V.h / 2) / V.tile });
  return V;
}

export function fit(V) {
  const r = V.canvas.getBoundingClientRect(), d = Math.min(V.most ??= 2, devicePixelRatio || 1);
  V.w = r.width; V.h = r.height; V.dpr = d;
  V.canvas.width = Math.max(1, Math.round(r.width * d)); V.canvas.height = Math.max(1, Math.round(r.height * d));
  V.soft = d > 1 ? 4 : 3; V.shade = sheet(V.canvas.width / V.soft, V.canvas.height / V.soft); V.light = sheet(V.canvas.width / 8, V.canvas.height / 8);
}

// ---------------------------------------------------------------- zones

function paintTint(w, c) {
  c ??= sheet(SIZE, SIZE);
  const g = c.getContext('2d'), img = g.createImageData(SIZE, SIZE);
  for (let i = 0; i < w.zone.length; i++) if (w.zone[i]) img.data.set([255, 238, 184, 92], i * 4);
  g.putImageData(img, 0, 0);
  return c;
}
// The edge of the zones follows the tiles. Here it becomes smooth lines, with posts along them.
function edgesOf(w) {
  const W = SIZE + 1, at = new Map(), edges = [], add = (a, b) => { const e = { a, b, used: false }; edges.push(e); for (const v of [a, b]) { if (!at.has(v)) at.set(v, []); at.get(v).push(e); } };
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const z = w.zone[y * SIZE + x];
    if (z !== (x + 1 < SIZE ? w.zone[y * SIZE + x + 1] : 0)) add(y * W + x + 1, (y + 1) * W + x + 1);
    if (z !== (y + 1 < SIZE ? w.zone[(y + 1) * SIZE + x] : 0)) add((y + 1) * W + x, (y + 1) * W + x + 1);
  }
  const lines = [];
  for (const e of edges) if (!e.used) {
    e.used = true;
    const run = [e.a, e.b];
    for (const way of [1, -1]) for (;;) { const v = way > 0 ? run[run.length - 1] : run[0], next = at.get(v).find((o) => !o.used); if (!next) break; next.used = true; const to = next.a === v ? next.b : next.a; if (way > 0) run.push(to); else run.unshift(to); }
    const ring = run[0] === run[run.length - 1] && run.length > 3; if (ring) run.pop();
    let p = run.map((v) => ({ x: v % W, y: Math.floor(v / W) }));
    const n = p.length;
    for (let k = 0; k < 4; k++) p = p.map((o, i) => { if (!ring && (!i || i === n - 1)) return o; const a = p[(i + n - 1) % n], b = p[(i + 1) % n]; return { x: (a.x + 2 * o.x + b.x) / 4, y: (a.y + 2 * o.y + b.y) / 4 }; });
    if (ring) p.push(p[0]);
    let all = 0; for (let i = 1; i < p.length; i++) all += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    const step = all / Math.max(1, Math.round(all / 2.3)), posts = [p[0]]; let gone = 0;
    for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y); while (gone + l >= step * posts.length - 1e-6 && l > 0) { const f = (step * posts.length - gone) / l; posts.push({ x: p[i - 1].x + (p[i].x - p[i - 1].x) * f, y: p[i - 1].y + (p[i].y - p[i - 1].y) * f }); } gone += l; }
    const path = new Path2D(); p.forEach((o) => path.lineTo(o.x, o.y));
    lines.push({ path, posts });
  }
  return lines;
}

// ---------------------------------------------------------------- the hour of the day

// A day begins in the morning and ends with a night. The sun goes from one side to the other.
function sky(w) {
  const f = (w.t % DAY) / DAY, night = ease(0.68, 0.79, f) * (1 - ease(0.9, 0.985, f)), gold = clamp(ease(0.54, 0.66, f) * (1 - ease(0.7, 0.8, f)) + ease(0.9, 0.96, f) + (f < 0.1 ? 1 - ease(0, 0.1, f) : 0));
  const to = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  return { night, lean: night > 0.5 ? 0.5 : -0.85 + 1.85 * clamp((f + 0.04) / 0.72), depth: 0.34 - 0.18 * night, tone: to(to([255, 255, 255], [255, 214, 168], gold * 0.7), [92, 108, 178], night * 0.92) };
}
let glow = null, haze = null;
function glowOf() { if (!glow) { glow = sheet(64, 64); const g = glow.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(255,206,132,1)'); f.addColorStop(0.35, 'rgba(255,184,104,.55)'); f.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); } return glow; }
function clouds(g) {   // soft shapes that repeat, thrown on the land as shade
  if (!haze) {
    const n = 128, c = sheet(n, n), h = c.getContext('2d');
    for (let k = 0; k < 26; k++) { const q = hash(k * 7 + 3), x = (q % 40) + 20 + (k % 3) * 22, y = ((q >> 8) % 26) + 26 + (k % 2) * 30, r = 9 + ((q >> 14) % 12); for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { const f = h.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); f.addColorStop(0, 'rgba(29,22,56,.3)'); f.addColorStop(1, 'rgba(29,22,56,0)'); h.fillStyle = f; h.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
    haze = g.createPattern(c, 'repeat');
  }
  return haze;
}

// ---------------------------------------------------------------- a frame

function smoothed(V, o, dt) {
  const p = V.seen.get(o.id);
  if (!p || Math.hypot(p.x - o.x, p.y - o.y) > 3) { const n = { x: o.x, y: o.y, up: 0 }; V.seen.set(o.id, n); return n; }
  const k = 1 - Math.exp(-dt * 16), dx = o.x - p.x, dy = o.y - p.y;
  if (Math.hypot(dx, dy) > 0.02) p.up += ((dy < 0 && -dy > Math.abs(dx) * 1.3 ? 1 : 0) - p.up) * Math.min(1, dt * 12); else if (!o.moving) p.up *= 1 - Math.min(1, dt * 1.5);
  p.x += dx * k; p.y += dy * k;
  return p;
}
const SPLINTERS = { 1: ['#e0bd88', '#b98350', '#7da24c'], 2: ['#d5cfc2', '#8f887c', '#fff6dd'], 3: ['#ffd29a', '#ec9147', '#a1937f'], 4: ['#ffb9a0', '#d9573d', '#8b8590'], 5: ['#8cbb4c', '#fffdf4', '#4f8a44'] };

export function drawFrame(V, w, me, ui, t, dt) {
  const { g } = V;
  if (V.world !== w) { V.world = w; V.land = makeLand(w); V.seen.clear(); V.tintAt = -1; V.zones = null; V.away = false; }
  if (Math.abs(w.t - V.tintAt) > 0.9 || V.tintAt < 0) {
    V.tintAt = w.t; if (V.seen.size > 800) V.seen.clear();
    if (!V.zones || w.zone.some((z, i) => z !== V.zones[i])) { V.zones = w.zone.slice(); V.tint = paintTint(w, V.tint); V.edges = edgesOf(w); }
  }
  V.tile = (V.w < 520 ? 34 : 42) * V.zoom; V.px = sharp(V.tile * V.dpr, V.zoom !== 1);
  // A device that cannot keep up gets a world with less going on in the air, and then a coarser picture.
  V.slow = (V.slow ?? 0) + (clamp(dt, 0, 0.1) - (V.slow ?? 0)) * 0.02; if (V.slow > 0.03) V.plain = true; else if (V.slow < 0.019) V.plain = false;
  V.lag = V.slow > 0.034 ? (V.lag ?? 0) + Math.min(dt, 0.1) : 0; if (V.lag > 2.5 && V.dpr > 1.2) { V.most = V.dpr > 1.5 ? 1.5 : 1.2; V.lag = 0; V.slow = 0.02; fit(V); V.px = sharp(V.tile * V.dpr, V.zoom !== 1); }
  V.beat = (V.beat ?? 0) + 1;
  const eye = smoothed(V, me, dt), S = sky(w), px = V.px, s = V.tile * V.dpr;
  look(V, eye, ui.placing, dt);
  const ox = V.ox = Math.round(V.dpr * (V.w / 2 - V.x * V.tile)), oy = V.oy = Math.round(V.dpr * (V.h / 2 - V.y * V.tile)), base = () => g.setTransform(s, 0, 0, s, ox, oy);
  g.imageSmoothingEnabled = true; g.globalAlpha = 1;
  drawLand(V.land, g, V, t);
  base();
  const hw = V.w / V.tile / 2, hh = V.h / V.tile / 2;
  const x0 = Math.max(0, Math.floor(V.x - hw - 1)), x1 = Math.min(SIZE - 1, Math.ceil(V.x + hw + 1)), y0 = Math.max(0, Math.floor(V.y - hh - 1)), y1 = Math.min(SIZE - 1, Math.ceil(V.y + hh + 2.5));
  const seen = (o, pad = 2) => o.x > x0 - pad && o.x < x1 + pad && o.y > y0 - pad && o.y < y1 + pad;
  let l = SIZE, r = -1, u = SIZE, d = -1;   // only where a zone is in view
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.zone[y * SIZE + x]) { l = Math.min(l, x); r = Math.max(r, x); u = Math.min(u, y); d = Math.max(d, y); }
  if (r >= 0) { l = Math.max(0, l - 1); u = Math.max(0, u - 1); r = Math.min(SIZE, r + 2); d = Math.min(SIZE, d + 2); g.globalAlpha = 0.42; g.drawImage(V.tint, l, u, r - l, d - u, l, u, r - l, d - u); g.globalAlpha = 1; }
  drawRoads(g, w, x0, y0, x1, y1);
  for (const m of w.markets) if (seen(m, 7)) lay(g, paving(m, SQUARE, px), m.x, m.y);
  g.lineCap = 'round'; for (const e of V.edges) { g.strokeStyle = '#fff6dd55'; g.lineWidth = 0.2; g.stroke(e.path); }

  // Whatever stands on the land: `p` is a kept picture, `f` draws the rest, `cast` a shadow.
  const all = [], lamps = [], add = (o) => all.push(o), folk = [];
  const gust = (x, y) => (CALM || V.plain ? 0 : ease(0.45, 0.95, Math.sin(x * 0.16 + y * 0.09 - t * 0.55)));   // wind crosses the land in gusts
  const hits = new Map(); for (const o of w.settlers) if (o.task?.k === 'gather' && working(w, o) && seen(o)) hits.set(o.task.i, o);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * SIZE + x, k = w.kind[i]; if (!k) continue;
    if (k > 5) { if (w.left[i]) { g.save(); g.translate(x + 0.5, y + 0.7); drawShoal(g, k, w.left[i], i, CALM ? 0 : t); g.restore(); } continue; }
    const n = nodeOf(w, i, NODES[k].amount, px); if (!n) continue;
    const h = hash(i + 5), by = hits.get(i), since = by ? blow(by.id, t).since : 9;
    add({ x: x + 0.5 + ((h & 31) - 15.5) / 110, y: y + 0.7 + ((h >> 5 & 31) - 15.5) / 160, p: n.p, tall: n.tall, sway: gust(x, y) * (n.sway ?? 0) * Math.sin(t * 2.6 + x * 0.9 + y * 0.5) + (since < 0.35 ? Math.sin(since * 40) * 0.03 * (1 - since / 0.35) : 0), f: by || n.glint ? () => { if (n.glint) glint(g, i, t); if (by) chips(g, 0, k === 1 ? -0.4 : -0.25, since, SPLINTERS[k], i); } : null });
  }
  for (const m of w.markets) if (seen(m, 6)) {
    add({ x: m.x, y: m.y, p: marketOf(m, px) }); if (m.look > 0.5) lamps.push([m.x, m.y - 0.6, 4.2, 0.95]);
    for (const [k, o] of Object.entries(SQUARE)) if (k !== 'market') { const x = m.x + o.x, y = m.y + o.y; if (m.look > 0.5) lamps.push([x, y - 0.5, 2.4, 0.75]); add({ x, y, p: hallOf(k, m, px), f: m.look > 0.45 && (k === 'city' || k === 'world') ? () => flag(g, 0, k === 'city' ? -3.5 : -3.42, k === 'city' ? '#d6402f' : '#ffd97a', t, 0.75, m.id + k.length) : null }); }
  }
  const piles = [];
  for (const o of w.settlers) for (const id in o.piles) if (seen(o.piles[id])) { const m = market(w, +id), p = o.piles[id]; piles.push({ s: o, m, p, value: treasure(o, m) }); }
  const heap = (value, o) => pileOf(value, tunicOf(o, o === me), px, (c) => drawHat(c, 'copper_crown'));
  for (const o of piles) add({ x: o.p.x, y: o.p.y, p: heap(o.value, o.s), f: o.value > 40 ? () => glint(g, o.s.id * 31 + o.m.id, t * 1.6) : null });
  for (const b of w.buildings) if (seen(b)) { add({ x: b.x, y: b.y + 0.3, p: houseOf(b, px), f: b.look > 0.6 ? () => smoke(g, chimneyOf(b), chimneyOf(b) > 0 ? -1.85 : -1.86, t, b.id) : null }); if (b.look > 0.45) lamps.push([b.x, b.y - 0.1, 2.3, 0.8]); }
  for (const d of w.drops) if (seen(d)) add({ x: d.x, y: d.y, p: sackOf(px), f: () => glint(g, Math.round(d.x * 9), t * 2) });
  for (const c of w.camps) if (seen(c, 4)) { const p = lairOf(Object.keys(c.hoard).length > 0 || c.coins > 0, px); add({ x: c.x, y: c.y, p, flat: true, f: () => { fire(g, 0.95, 0.42, t, 1, c.id); smoke(g, 0.95, -0.2, t, c.id, 0.7); } }); lamps.push([c.x + 0.95, c.y + 0.2, 3.6 + (CALM ? 0 : Math.sin(t * 9) * 0.15), 1]); }
  for (const e of V.edges) for (let n = 0; n < e.posts.length; n++) { const a = e.posts[n], b = e.posts[n + 1]; if (seen(a, 3)) add({ x: a.x, y: a.y, p: postOf(px), f: b ? () => bunting(g, { x: 0, y: 0 }, { x: b.x - a.x, y: b.y - a.y }) : null }); }
  for (const a of w.animals) if (seen(a)) { const p = smoothed(V, a, dt), o = { x: p.x, y: p.y, dir: a.dir, live: true, p: beastOf(a, t, px) }; folk.push(o); add(o); }
  for (const o of w.settlers) if (seen(o)) {
    const p = o === me ? eye : smoothed(V, o, dt), ride = o.moving && riding(w, o), T = o.task, bench = working(w, o) && (T.k === 'craft' || T.k === 'recycle');
    const e = { x: p.x, y: p.y, dir: o.dir, live: true, cast: () => castPerson(V.shade.g, ride), f: () => { if (ride && !CALM) for (let n = 0; n < 4; n++) { const a = (t * 1.6 + n / 4) % 1; ell(g, -0.5 - a * 0.7, -0.05 - a * 0.2, 0.06 + a * 0.12, 0.04 + a * 0.08, `rgba(206,184,142,${0.5 * (1 - a)})`); } drawPerson(g, w, o, o === me, t, p.up > 0.5 && !T?.i); if (bench) { g.translate(0.42, 0.08); drawBench(g, /bar|sword|axe|pick|knife|mail|copper|iron/.test(T.id), blow(o.id, t).since); } } };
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
    if (o.flat || !(o.p || o.cast)) continue;
    c.setTransform(k, 0, -S.lean * k, 0.44 * k, cx + o.x * k, cy + o.y * k);
    if (o.live) ell(c, 0, 0.02, 0.3, 0.26, SHADE); if (o.dir < 0) c.scale(-1, 1);
    if (o.cast) o.cast(); else c.drawImage(shadeOf(o.p), -o.p.l, -o.p.t, o.p.w, o.p.h);
  }
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = S.depth; g.drawImage(V.shade, ox - V.cast.ox, oy - V.cast.oy, V.canvas.width, V.canvas.height); g.globalAlpha = 1; base();

  if (seen(me)) { const v = CALM ? 0 : Math.sin(t * 3) * 0.02; g.strokeStyle = '#ffffffdd'; g.lineWidth = 0.055; g.beginPath(); g.ellipse(eye.x, eye.y + 0.01, 0.37 + v, 0.16 + v * 0.5, 0, 0, 7); g.stroke(); }
  for (const o of all) {
    g.setTransform(s, 0, 0, s, ox + Math.round(o.x * s), oy + Math.round(o.y * s)); if (o.dir < 0) g.scale(-1, 1);
    if (o.tall && folk.some((q) => q.y < o.y && o.y - q.y < 1.75 && Math.abs(q.x - o.x) < 0.8)) g.globalAlpha = 0.42; else g.globalAlpha = 1;   // nobody gets lost behind a tree
    if (Math.abs(o.sway ?? 0) > 0.002) g.transform(1, 0, -o.sway, 1, 0, 0);
    if (o.p) lay(g, o.p);
    if (o.f) { g.save(); o.f(); g.restore(); }
  }
  base(); g.globalAlpha = 1;

  // what is in the air
  if (!CALM) {
    if (S.night < 0.4) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * SIZE + x; if (w.kind[i] !== 5 || !w.left[i] || hash(i) % 3) continue; const a = t * 0.7 + i, u = x + 0.5 + Math.sin(a) * 0.7 + Math.sin(a * 2.7) * 0.2, v = y - 0.1 + Math.cos(a * 1.3) * 0.35, f = Math.abs(Math.sin(t * 13 + i)) * 0.06 + 0.012, q = ['#ffffff', '#ffd23f', '#f3a6c0', '#a8c8ff'][i % 4]; ell(g, u - f * 0.7, v, f, 0.05, q, 0.4); ell(g, u + f * 0.7, v, f, 0.05, q, -0.4); line(g, INK, 0.016, u, v - 0.03, u, v + 0.04); }
    const n = Math.floor(t / 50), a = (t % 50) / 13, q = hash(n + 11);   // now and then a few birds cross over
    if (a < 1 && S.night < 0.5) for (let j = 0; j < 5; j++) { const u = V.x - hw - 2 + a * (hw * 2 + 5) - Math.abs(j - 2) * 0.55, v = V.y - hh * 0.6 + (q % 100) / 100 * hh + (j - 2) * 0.5 - a * 1.5, f = Math.sin(t * 9 + j) * 0.1; for (const [dy, tone, z] of [[1.6, '#1d163833', 0.8], [0, '#33404a', 1]]) { line(g, tone, 0.045 * z, u - 0.2 * z, v + dy - 0.07 - f, u - 0.05, v + dy, u, v + dy + 0.02, u + 0.05, v + dy, u + 0.2 * z, v + dy - 0.07 - f); } }
  }
  daylight(V, S, w, t, lamps, [x0, y0, x1, y1], s, ox, oy);

  base();
  if (ui.placing) {
    const p = ui.placing, pile = p.k === 'pile' && market(w, p.m), why = pile ? cannotPile(w, me, pile, p.x, p.y) : cannotBuild(w, me, p.k, p.x, p.y);
    g.globalAlpha = 0.7; lay(g, pile ? heap(treasure(me, pile), me) : p.k === 'market' ? marketOf({ look: 1 }, px) : houseOf({ id: 0, look: 1 }, px), p.x, p.y + (pile ? 0 : 0.3)); g.globalAlpha = 1;
    g.strokeStyle = why ? '#d6402f' : '#ffffff'; g.lineWidth = 0.08; g.strokeRect(p.x - 1, p.y - 1, 2, 2);
  }
  drawLabels(V, w, me, ui, t, seen, piles);
}

// The colour of the hour is laid over everything, with holes in it for lamps, windows and fires.
function daylight(V, S, w, t, lamps, [x0, y0, x1, y1], s, ox, oy) {
  const { g } = V, tone = S.tone.map(Math.round);
  if (Math.min(...tone) > 251) return;
  const c = V.light.getContext('2d'), k = V.light.width / V.canvas.width, on = clamp(S.night * 1.3);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = `rgb(${tone.join()})`; c.fillRect(0, 0, V.light.width, V.light.height);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (on > 0.02) { c.globalCompositeOperation = 'lighter'; for (const [x, y, r, a] of lamps) { c.globalAlpha = a * on; c.drawImage(glowOf(), (ox + (x - r) * s) * k, (oy + (y - r * 0.8) * s) * k, r * 2 * s * k, r * 1.6 * s * k); } }
  g.globalCompositeOperation = 'multiply'; g.drawImage(V.light, 0, 0, V.canvas.width, V.canvas.height);
  if (on > 0.02) {
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, a] of lamps) if (r > 2) { g.globalAlpha = 0.16 * a * on; const q = r * 0.5; g.drawImage(glowOf(), ox + (x - q) * s, oy + (y - q * 0.8) * s, q * 2 * s, q * 1.6 * s); }
    if (!CALM) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * SIZE + x, h = hash(i + 41); if (w.ground[i] !== FOREST || h % 13) continue; const a = Math.max(0, Math.sin(t * 1.4 + h % 60)) ** 3; if (a < 0.05) continue; g.globalAlpha = a * on; const u = x + 0.5 + Math.sin(t * 0.4 + h) * 0.6, v = y + Math.cos(t * 0.5 + h) * 0.4; g.drawImage(glowOf(), ox + (u - 0.11) * s, oy + (v - 0.11) * s, 0.22 * s, 0.22 * s); }   // fireflies
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

// The map follows you, except while you choose a spot: then it follows the spot.
const within = (v, a, b) => Math.max(a, Math.min(b, v));
function look(V, eye, spot, dt) {
  const hw = V.w / V.tile / 2, hh = V.h / V.tile / 2;
  const x = spot ? within(V.x, spot.x - hw * 0.4, spot.x + hw * 0.4) : eye.x, y = spot ? within(V.y, spot.y - hh * 0.1, spot.y + hh * 0.4) : eye.y - 0.4;
  if (spot) V.away = true;
  if (V.away) {
    const k = 1 - Math.exp(-dt * 7);
    V.x += (x - V.x) * k; V.y += (y - V.y) * k;
    if (spot || Math.hypot(V.x - x, V.y - y) > 0.03) return;
    V.away = false;
  }
  V.x = x; V.y = y;
}

function drawLabels(V, w, me, ui, t, seen, piles) {
  const { g } = V, at = (x, y) => [V.w / 2 + (x - V.x) * V.tile, V.h / 2 + (y - V.y) * V.tile];
  g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  g.textAlign = 'center'; g.lineJoin = 'round';
  const word = (s, x, y, size, c = '#ffffff', edge = INK) => { g.font = `600 ${size}px Figtree, sans-serif`; g.strokeStyle = edge; g.lineWidth = 3.5; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
  const bar = (x, y, f, c) => { g.fillStyle = INK; g.fillRect(x - 19, y - 3, 38, 6); g.fillStyle = c; g.fillRect(x - 18, y - 2, 36 * Math.max(0, Math.min(1, f)), 4); };
  for (const m of w.markets) if (seen(m, 4)) { const [x, y] = at(m.x, m.y - 2.4); g.font = '20px Caprasimo, serif'; g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeText(m.name, x, y); g.fillStyle = m.reach === 0 ? '#6d6a60' : '#b52f20'; g.fillText(m.name, x, y); }
  for (const c of w.camps) if (seen(c, 4)) { const [x, y] = at(c.x, c.y - 1.8); g.font = '17px Caprasimo, serif'; g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeText(c.name, x, y); g.fillStyle = '#4b3a5c'; g.fillText(c.name, x, y); }
  // What each building is, once you are near enough to use it, and what each treasure is worth.
  for (const m of w.markets) if (Math.hypot(m.x - me.x, m.y - me.y) < 8) for (const [k, o] of Object.entries(SQUARE)) {
    if (k === 'market') continue;
    const [x, y] = at(m.x + o.x, m.y + o.y + 0.52);
    word(o.name, x, y, 13);
  }
  for (const { s, p, value } of piles) if (s === me || (value >= 1 && Math.hypot(p.x - me.x, p.y - me.y) < 7)) {
    const [x, y] = at(p.x, p.y + 0.52);
    word(ui.num(value), x, y + (s === me ? 4 : 1), s === me ? 16 : 13, '#ffd97a');
    if (s !== me) word(s.name, x, y + 14, 12);
  }
  for (const s of w.settlers) if (seen(s)) {
    const p = V.seen.get(s.id) ?? s, [x, y] = at(p.x, p.y - (s.moving && riding(w, s) ? 1.62 : 1.16) - (s.eq.vanity ? 0.2 : 0));
    // The level everyone can see, then the name.
    const lv = String(level(s)), name = s === me ? '' : s.name; g.font = '600 13px Figtree, sans-serif';
    const a = g.measureText(lv).width, b = name ? g.measureText(name).width + 5 : 0;
    word(lv, x - b / 2, y - (s === me ? 6 : 0), 13, '#ffd97a'); if (name) word(name, x + (a + 5) / 2, y, 13, ui.pick?.id === s.id ? '#ffd97a' : '#ffffff');
    if (s.hp < HP - 1) bar(x, y - (s === me ? 24 : 18), s.hp / HP, '#d6402f');
    if (s.got && w.t - s.got.t < 0.9 && s === me) word(`+1 ${ui.nameOf(s.got.id)}`, x, y - 14 - (w.t - s.got.t) * 22, 14, '#ffd97a');
  }
  for (const a of w.animals) if (!a.dead && a.hp < ANIMALS[a.k].hp && seen(a)) { const [x, y] = at(a.x, a.y - (a.k === 'deer' ? 1.45 : 1.05)); bar(x, y, a.hp / ANIMALS[a.k].hp, '#d6402f'); }
  const T = me.task;
  if (T && T.t > 0 && !me.moving) {
    const full = T.k === 'gather' ? swingTime(me, NODES[w.kind[T.i]]?.gives ?? 'wood') : T.k === 'skin' ? swingTime(me, 'hide') : T.k === 'craft' ? craftTime(me, T.id) : T.k === 'recycle' ? recycleTime(me, T.id) : T.k === 'build' ? BUILDINGS[T.b].time : T.k === 'open' ? 3 : T.k === 'steal' ? THEFT_TIME : 1;
    const [x, y] = at(me.x, me.y + 0.42); bar(x, y, T.t / full, '#ffd97a');
  }
}

export function drawMap(canvas, V, w, me, quests = true) {
  const g = canvas.getContext('2d'), n = canvas.width, k = n / SIZE;
  if (!V.land) return;
  g.imageSmoothingEnabled = true;
  { const { map, pad } = V.land; g.drawImage(map, pad, pad, map.width - 2 * pad, map.height - 2 * pad, 0, 0, n, n); } g.drawImage(V.tint, 0, 0, n, n); g.drawImage(V.tint, 0, 0, n, n);
  g.fillStyle = '#2f5a34'; w.kind.forEach((q, i) => { if (q === 1 && w.left[i]) g.fillRect((i % SIZE) * k, Math.floor(i / SIZE) * k, k * 0.8, k * 0.8); });
  g.fillStyle = '#a5d8e2'; w.kind.forEach((q, i) => { if (q > 5 && w.left[i]) g.fillRect((i % SIZE) * k, Math.floor(i / SIZE) * k, k * 0.7, k * 0.7); });
  g.fillStyle = '#fff3d0'; for (const i of w.roads) g.fillRect((i % SIZE) * k, Math.floor(i / SIZE) * k, Math.max(1.5, k), Math.max(1.5, k));
  for (const c of w.camps) if (c.seen[me.id]) { const x = c.x * k, y = c.y * k, r = Math.max(5, n / 42); poly(g, '#ffffff', x - r - 2, y + r, x, y - r - 2, x + r + 2, y + r); poly(g, '#4b3a5c', x - r + 1, y + r - 1.5, x, y - r + 1, x + r - 1, y + r - 1.5); }
  for (const s of w.settlers) { g.fillStyle = INK; g.fillRect(s.x * k - 1, s.y * k - 1, Math.max(2, n / 130), Math.max(2, n / 130)); }
  for (const m of w.markets) { const r = Math.max(3, n / 60); g.fillStyle = '#fff'; g.beginPath(); g.arc(m.x * k, m.y * k, r + 1.5, 0, 7); g.fill(); g.fillStyle = m.reach === 0 ? '#8f8d80' : '#d6402f'; g.beginPath(); g.arc(m.x * k, m.y * k, r, 0, 7); g.fill(); }
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, n / 110); g.beginPath(); g.arc(me.x * k, me.y * k, Math.max(5, n / 36), 0, 7); g.stroke();
  if (me.fell && w.t - me.fell.t < 300) { g.strokeStyle = '#d6402f'; const x = me.fell.x * k, y = me.fell.y * k, r = Math.max(4, n / 50); g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); }
}
