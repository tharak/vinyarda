// A zone that grows or shrinks. What the city has gathered rushes into the stone at its heart, light
// shoots up, and a wave runs out and pushes the border before it. Losing a ring is a quieter affair.
import { SIZE, SUPPLIES } from '../sim/data.js';
import { goalOf, ruined } from '../sim/world.js';
import { CALM, clamp, ease, ell, hash, INK, sheet } from './paint.js';
import { stamp } from './icons.js';

export const SUPPLY_SIGN = { timber: 'wood', stone: 'stone', food: 'meat', goods: 'goods' };
const kinds = Object.keys(SUPPLIES), TONE = ['#e0a35a', '#d9d4c8', '#ef8a6a', '#e8a04a'];
export const GATHER = 1, PUSH = [1.55, 2.75], LONG = 4.3, QUIET = 1.1;   // seconds
const back = (v) => { const t = clamp(v) - 1; return 1 + 2.4 * t ** 3 + 1.4 * t ** 2; };   // a little too far, then settles

// ---- the ground a zone covers, one dot a tile
const GOLD = [255, 226, 150];
export function paintTint(w, V) {
  V.tint ??= sheet(SIZE, SIZE); V.dots = V.tint.getContext('2d').createImageData(SIZE, SIZE);
  for (let i = 0; i < w.zone.length; i++) if (w.zone[i]) V.dots.data.set([...GOLD, 80], i * 4);
  V.tint.getContext('2d').putImageData(V.dots, 0, 0); V.tinted = (V.tinted ?? 0) + 1;
}

// How far the zone of the market n reaches from it in one direction.
function ray(zone, m, n, dx, dy) { let r = 0; for (; r < 60; r += 0.2) { const x = Math.floor(m.x + dx * r), y = Math.floor(m.y + dy * r); if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || zone[y * SIZE + x] !== n + 1) break; } return r; }

// old: the zones as they were drawn so far. was: how far each market reached then.
export function begin(V, w, old, was, t) {
  const moved = w.markets.map((m, n) => ({ m, n, from: was.get(m.id) ?? 0, to: m.reach })).filter((o) => o.from !== o.to), grows = moved.filter((o) => o.to > o.from);
  if (!moved.length) return paintTint(w, V);
  const tiles = [];
  for (let i = 0; i < old.length; i++) if (!!old[i] !== !!w.zone[i]) { const x = (i % SIZE) + 0.5, y = Math.floor(i / SIZE) + 0.5, o = moved.find((o) => o.n + 1 === (w.zone[i] || old[i])) ?? moved[0]; tiles.push({ i, x, y, o, gain: !!w.zone[i], d: Math.hypot(x - o.m.x, y - o.m.y) }); }
  // Each point of the new border knows where it stood before, seen from the market it belongs to.
  for (const e of V.edges) {
    const near = (p) => { for (const o of moved) { const dx = p.x - o.m.x, dy = p.y - o.m.y, d = Math.hypot(dx, dy) || 1, x = Math.floor(p.x - (dx / d) * 0.8), y = Math.floor(p.y - (dy / d) * 0.8); if (w.zone[y * SIZE + x] === o.n + 1) return { o, k: Math.min(3, ray(old, o.m, o.n, dx / d, dy / d) / d) }; } return null; };
    const at = e.line.map(near); if (!at.some(Boolean)) continue;
    const n = at.length; e.moves = at.map((a, i) => { if (!a) return null; let sum = 0, all = 0; for (let j = i - 4; j <= i + 4; j++) { const b = at[(j + n) % n]; if (b?.o === a.o) { sum += b.k; all++; } } return { o: a.o, k: sum / all }; });
  }
  V.wave = { t, moved, grows, tiles, long: grows.length ? LONG : QUIET, seed: Math.floor(t * 7) };
}

const pushed = (o, T) => (o.to > o.from ? (CALM ? 1 : back((T - PUSH[0]) / (PUSH[1] - PUSH[0]))) : CALM ? 1 : ease(0, QUIET, T));
const spotOf = (p, a, T) => { if (!a) return p; const f = a.k + (1 - a.k) * pushed(a.o, T); return { x: a.o.m.x + (p.x - a.o.m.x) * f, y: a.o.m.y + (p.y - a.o.m.y) * f }; };

// Once a frame, before anything is drawn. Moves the border and lights up the tiles it passes.
export function advance(V, w, me, t) {
  const W = V.wave; if (!W) return;
  const T = t - W.t, over = T >= W.long;
  for (const e of V.edges) if (e.moves) {
    e.now = over ? e.line : e.line.map((p, i) => spotOf(p, e.moves[i], T)); const path = e.path = new Path2D(); for (const q of e.now) path.lineTo(q.x, q.y);
    for (const q of e.posts) Object.assign(q, over ? e.home[e.posts.indexOf(q)] : spotOf(e.home[e.posts.indexOf(q)], e.moves[q.i], T));
    if (over) e.moves = null;
  }
  if (over) { V.wave = null; return paintTint(w, V); }
  for (const q of W.tiles) {
    const p = pushed(q.o, T), front = q.o.from + (q.o.to - q.o.from) * p, on = clamp(front - q.d + 0.9), lit = q.gain ? on * (1 - ease(PUSH[0] + 0.5, LONG - 0.3, T)) : 0;
    V.dots.data.set([255, 226 + 24 * lit, 150 + 60 * lit, 80 * on + 175 * lit], q.i * 4);
  }
  V.tint.getContext('2d').putImageData(V.dots, 0, 0); V.tinted = (V.tinted ?? 0) + 1;
}

// Which city to look at while it grows, how firmly, and how much further away. Only for those who are there.
export function gaze(V, me, t) {
  const W = V.wave; if (CALM || !W) return null;
  const o = W.grows.find((q) => Math.hypot(q.m.x - me.x, q.m.y - me.y) < q.to + 4); if (!o) return null;
  const T = t - W.t, on = ease(0, 0.85, T) * (1 - ease(LONG - 1, LONG, T));
  return { m: o.m, reach: o.to, on, busy: T < LONG - 0.8 };
}

// On the ground: the wave, out to the border.
export function ripple(g, V, t) {
  const W = V.wave; if (!W || CALM) return;
  const T = t - W.t;
  for (const o of W.grows) for (const lag of [0, 0.16, 0.34]) {
    const f = (T - GATHER - lag) / 1.35; if (f <= 0 || f >= 1) continue;
    const r = Math.max(0.1, (o.to + 1.5) * (1 - (1 - f) ** 2)); g.globalCompositeOperation = 'lighter';
    for (const [c, l, a] of [['#e0a83a', 1.3, 0.16], ['#fff0b8', 0.3, 0.55]]) { g.globalAlpha = a * (1 - f) * (1 - lag); g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(o.m.x, o.m.y, r, 0, 7); g.stroke(); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
}

let shaft = null;
function shaftOf() {   // the light that shoots up, soft at its sides and at its top
  if (!shaft) { shaft = sheet(64, 160); const g = shaft.getContext('2d'), a = g.createLinearGradient(0, 0, 64, 0); for (const [i, c] of ['255,214,120,0', '255,224,140,.35', '255,250,224,1', '255,224,140,.35', '255,214,120,0'].entries()) a.addColorStop(i / 4, `rgba(${c})`); g.fillStyle = a; g.fillRect(0, 0, 64, 160); g.globalCompositeOperation = 'destination-in'; const b = g.createLinearGradient(0, 0, 0, 160); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(0.55, 'rgba(0,0,0,.7)'); b.addColorStop(1, '#000'); g.fillStyle = b; g.fillRect(0, 0, 64, 160); }
  return shaft;
}
// Above everything, in the light of its own: what was gathered goes in, light comes out, sparks rise from new land.
export function blaze(g, V, t, glow) {
  const W = V.wave; if (!W || CALM) return;
  const T = t - W.t;
  for (const o of W.grows) {
    const { x, y } = o.m, on = ease(GATHER - 0.1, GATHER + 0.12, T) * (1 - ease(2.2, 3.3, T)), rise = ease(GATHER - 0.05, GATHER + 0.4, T);
    g.globalCompositeOperation = 'lighter';
    const warm = ease(0, GATHER, T) * (1 - ease(2.4, 3.8, T)), z = 1.6 + warm * 1.8 + on * 2.4; g.globalAlpha = warm * 0.7; g.drawImage(glow, x - z, y - 1.3 - z, z * 2, z * 2);
    if (on > 0) { const wide = 1.5 + Math.sin(t * 30) * 0.08, high = 11 * rise; g.globalAlpha = on * 0.95; g.drawImage(shaftOf(), x - wide, y - 0.9 - high, wide * 2, high); }
    for (let n = 0; n < 60; n++) {   // sparks on the new land, in the wake of the border
      const h = hash(n * 31 + W.seed), a = (h % 628) / 100, r = o.from + (o.to - o.from) * (((h >> 9) % 100) / 100), at = PUSH[0] + 0.25 + ((h >> 4) % 100) / 100, f = (T - at) / 1.5; if (f <= 0 || f >= 1) continue;
      const u = x + Math.cos(a) * r + Math.sin(f * 6 + n) * 0.12, v = y + Math.sin(a) * r - f * 1.7, i = Math.floor(y + Math.sin(a) * r) * SIZE + Math.floor(u); if (!V.zones[i]) continue;
      g.globalAlpha = Math.sin(f * 3.1416); ell(g, u, v, 0.05, 0.075, n % 3 ? '#ffe9a0' : '#a8ffe6');
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    swarm(g, T, x, y - 1.4, 1);
  }
}
// Timber, stone, food and goods, each in a little swarm. one: how large a tile is.
export function swarm(g, T, x, y, one) {
  if (T < GATHER + 0.1) for (let k = 0; k < 4; k++) for (let n = 0; n < 5; n++) {
    const f = clamp((T - 0.12 * n * 0.6 - k * 0.05) / (GATHER * 0.66)); if (f <= 0 || f >= 1) continue;
    const e = f * f, a = -1.5708 + (k - 1.5) * 0.9 + e * 4 + n * 0.16, r = (2.5 * (1 - e) + 0.05) * one, c = stamp(SUPPLY_SIGN[kinds[k]], 48), s = 0.62 * (1 - e * 0.55) * one; if (c) g.drawImage(c, x + Math.cos(a) * r - s / 2, y + Math.sin(a) * r * 0.8 - s / 2, s, s);
  }
}

// What the city has gathered for its next ring: four pictures above the market, each in a gauge.
export function gauges(g, V, m, x, y, r, t, dt) {
  const goal = goalOf(m), W = V.wave?.grows.find((o) => o.m === m), T = W ? t - V.wave.t : 9, now = ((V.fills ??= new Map()).get(m.id) ?? V.fills.set(m.id, kinds.map((k) => Math.min(1, m.supplies[k] / goal))).get(m.id));
  kinds.forEach((k, n) => {
    const want = W && T < GATHER ? 1 : Math.min(1, m.supplies[k] / goal), up = want - now[n]; now[n] += up * Math.min(1, dt * (W ? 9 : 4));
    const f = now[n], z = r * (CALM ? 1 : 1 + clamp(up * 5) * 0.25 + (W && T < GATHER ? Math.sin(T * 18) * 0.06 + T * 0.14 : 0)), u = x + (n - 1.5) * r * 2.35, full = f > 0.995;
    g.globalAlpha = W && T > GATHER - 0.1 ? ease(2.6, 3.4, T) : ruined(m) ? 0.75 : 1;
    if (full) { g.shadowColor = '#ffd76a'; g.shadowBlur = 12; }
    g.fillStyle = INK; g.beginPath(); g.arc(u, y, z + 3.4, 0, 7); g.fill(); g.shadowBlur = 0;
    g.fillStyle = '#3b2b22'; g.beginPath(); g.arc(u, y, z - 1.4, 0, 7); g.fill();
    g.lineWidth = 3.4; g.strokeStyle = '#5b463a'; g.beginPath(); g.arc(u, y, z + 0.6, 0, 7); g.stroke();
    if (f > 0.01) { g.strokeStyle = full ? '#ffe08a' : f > 0.66 ? '#7fe0cf' : f > 0.33 ? '#46b3a4' : TONE[2]; g.lineCap = 'butt'; g.beginPath(); g.arc(u, y, z + 0.6, -1.5708, -1.5708 + 6.2832 * f); g.stroke(); }
    const c = stamp(SUPPLY_SIGN[k], 48), s = z * 1.45; if (c) g.drawImage(c, u - s / 2, y - s / 2, s, s);
    g.globalAlpha = 1;
  });
}

// On the small map a city that grows sends out rings.
export function ping(g, V, k, t) {
  if (V.wave) for (const o of V.wave.grows) for (const lag of [0, 0.5]) { const f = (Math.max(0, t - V.wave.t) / 1.4 + lag) % 1; g.globalAlpha = 1 - f; g.strokeStyle = '#fff0b8'; g.lineWidth = 3; g.beginPath(); g.arc(o.m.x * k, o.m.y * k, (3 + f * o.to * 1.6) * k, 0, 7); g.stroke(); g.globalAlpha = 1; }
}
