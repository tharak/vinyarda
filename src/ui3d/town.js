// What people build: houses, the five places of the square, treasure, and the lairs of those who raid them.
// The front of everything looks along z. `old` runs from 0, well kept, to 1, a ruin.
import { SQUARE } from '../sim/data.js';
import { clamp, dark, dice, hash, mix, pale } from '../ui/paint.js';
import { EMBER } from '../ui/town.js';
import { Clay } from './clay.js';

const WOOD = '#7a5233', TIMBER = '#46301f', PLASTER = '#dcc9a0', ROCK = '#98918a', GOLD = '#e0ae3e', RED = '#a02a22', WARD = '#7ff0dc', GLASS = '#c08f45';
const ROOFS = ['#4f5f7e', '#8a3f2d', '#40706a', '#6c4a78', '#665a4e', '#b08c46', '#9c7a3e'];
export const worn = (look) => Math.round((1 - look) * 3) / 3;
export const clay = (seed, old, more) => { const c = new Clay(seed, more); if (old) c.dye = (t) => mix(t, '#565c4b', old * 0.55); return c; };

// ---- parts of buildings
export function wall(c, x, y, z, w, h, d, tone = ROCK, bits = 9) {   // stone, with some blocks standing out
  c.box(tone, x, y, z, w, h, d, { low: 0.62 });
  for (let n = 0; n < bits; n++) { const u = c.r(w / 2 - 0.1, 0.1 - w / 2), v = y + c.r(h - 0.16, 0.05), t = n % 3 ? dark(tone, 0.12) : pale(tone, 0.14); if (n % 4 < 3) c.box(t, x + u, v, z + d / 2, 0.17, 0.09, 0.05); else c.box(t, x + (n % 8 < 4 ? 1 : -1) * w / 2, v, z + c.r(d / 2 - 0.1, 0.1 - d / 2), 0.05, 0.09, 0.17); }
}
// A roof of shingles with its ridge along x: rows that lie over each other, with gaps in a ruin.
export function gable(c, x, y, z, w, d, h, tone, { over = 0.16, rows = 4, cols = 5, old = 0, thatch = false } = {}) {
  const half = d / 2 + over, long = w / 2 + over, thick = thatch ? 0.13 : 0.055, low = -over * (h / (d / 2));
  for (const s of [1, -1]) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (old > 0.5 && c.r() < (old - 0.4) * 0.55) continue;
    const a = j / rows, b = Math.min(1.02, (j + 1.18) / rows), p = (f, u, up) => [x + u, y + low + (h - low) * f + up, z + s * half * (1 - f)], l = -long + (i / cols) * long * 2, r = l + (long * 2) / cols + 0.004, t = mix(tone, (i * 7 + j * 5) % 3 ? '#1a1228' : '#ffe9b8', ((i * 3 + j * 7) % 5) * 0.035), k = thick * (thatch ? 1 : 1.1);
    const q = s > 0 ? [p(a, l, k), p(a, r, k), p(b, r, k * 0.35), p(b, l, k * 0.35)] : [p(a, r, k), p(a, l, k), p(b, l, k * 0.35), p(b, r, k * 0.35)]; c.quad(t, ...q, 0.82, 1.06);
    const u = q.slice(0, 2).map((v) => [v[0], v[1] - thick * 1.5, v[2]]); c.quad(dark(t, 0.3), u[0], u[1], q[1], q[0], 0.8);
    if (i === 0 || i === cols - 1) { const e = i ? r : l, m = [p(a, e, k), p(b, e, k * 0.35), p(b, e, -thick), p(a, e, -thick)]; if ((i === 0) === s > 0) c.quad(dark(t, 0.25), m[3], m[0], m[1], m[2], 0.9); else c.quad(dark(t, 0.25), m[0], m[3], m[2], m[1], 0.9); }
  }
  if (old < 0.7) c.box(thatch ? pale(tone, 0.15) : dark(tone, 0.2), x, y + h - 0.03, z, long * 2 + 0.03, thatch ? 0.12 : 0.07, 0.12);
}
export const ends = (c, tone, x, y, z, w, d, h) => { for (const s of [1, -1]) { const a = [x + s * w / 2, y, z + s * d / 2], b = [x + s * w / 2, y, z - s * d / 2], t = [x + s * w / 2, y + h, z]; c.tri(tone, a, b, t, 0.9, 0.9, 1); } };
export const pointed = (c, tone, x, y, z, r, h, n = 9, old = 0) => { const rows = 4; for (let j = 0; j < rows; j++) { if (old > 0.6 && j > 1) return; const a = j / rows, b = (j + 1) / rows; c.tube(mix(tone, '#ffe9b8', j * 0.05), x, y + h * a, z, r * (1 - a) + 0.05 * (j ? 1 : 1.6), r * (1 - b) + 0.004, h / rows + 0.01, n, { low: 0.72, turn: j * 0.2 }); } c.ball(GOLD, x, y + h + 0.04, z, 0.05); };
export function pane(c, x, y, z, w, h, turn = 0, old = 0) { c.with(x, y, z, turn, () => { c.box(TIMBER, 0, 0, 0, w + 0.09, h + 0.09, 0.05); if (old > 0.6) c.box('#17121a', 0, 0.045, 0.012, w, h, 0.05); else c.shine(old > 0.3 ? 0 : 1, () => c.box(GLASS, 0, 0.045, 0.012, w, h, 0.05)); c.box(TIMBER, 0, 0.045, 0.02, 0.022, h, 0.055); c.box(TIMBER, 0, 0.045 + h / 2, 0.02, w, 0.022, 0.055); }); }
const door = (c, x, y, z, w, h, tone = WOOD) => { c.box(TIMBER, x, y, z, w + 0.12, h + 0.08, 0.06); c.box(tone, x, y, z + 0.018, w, h, 0.06); for (const u of [-0.25, 0.05, 0.3]) c.box(dark(tone, 0.3), x + u * w, y, z + 0.02, 0.012, h, 0.062); c.ball(GOLD, x + w * 0.33, y + h * 0.5, z + 0.06, 0.022); };
const beam = (c, x0, y0, x1, y1, z, t = 0.075) => { const l = Math.hypot(x1 - x0, y1 - y0); c.with(x0, y0, z, 0, () => { c.turn(0, 0, Math.atan2(y1 - y0, x1 - x0)); c.box(TIMBER, l / 2, -t / 2, 0, l + t * 0.4, t, 0.05); }); };
export const lantern = (c, x, y, z) => { c.box('#2d2a30', x, y + 0.13, z, 0.1, 0.03, 0.1); c.shine(1, () => c.box('#ffc24d', x, y, z, 0.075, 0.13, 0.075)); c.box('#2d2a30', x, y - 0.02, z, 0.095, 0.025, 0.095); };
export const barrel = (c, x, z, k = 1, y = 0) => c.with(x, y, z, 0, () => { c.size(k); c.lathe(WOOD, 0, 0, [[0.11, -0.02], [0.15, 0.14], [0.11, 0.32]], 8, { round: false }); for (const h of [0.06, 0.21]) c.tube('#3b3a40', 0, h, 0, 0.148, 0.148, 0.03, 8, { ends: [false, false] }); c.tube('#2a1c15', 0, 0.3, 0, 0.09, 0.09, 0.025, 8); });
export const crate = (c, x, z, k, turn, y = 0) => c.with(x, y, z, turn, () => { c.size(k); c.box('#8d6238', 0, -0.02, 0, 0.3, 0.3, 0.3); for (const v of [0, 0.24]) c.box('#5c3d26', 0, v - 0.01, 0, 0.33, 0.045, 0.33); });
const bush = (c, x, z, k, bloom) => { c.ball('#4a7038', x, 0.08, z, 0.2 * k, 0.17 * k, 0.17 * k, { n: 6, m: 3, lump: 0.16, low: 0.5 }); if (bloom) for (let n = 0; n < 5; n++) c.ball(bloom, x + c.r(0.15, -0.15) * k, 0.18 * k + c.r(0.05), z + c.r(0.13, -0.05) * k, 0.032, 0.028, 0.032, { n: 5, m: 3 }); };
export const ivy = (c, x, y, z, w, h) => { for (let n = 0; n < 7; n++) c.ball(n % 2 ? '#54753a' : '#3f5f30', x + c.r(w / 2, -w / 2), y + c.r(h), z, 0.13, 0.12, 0.06, { n: 5, m: 3, lump: 0.25 }); };
export const teeth = (c, x, y, z, w, d, tone = ROCK, n = 4) => { for (let i = 0; i <= n; i++) for (const s of [1, -1]) { c.box(tone, x - w / 2 + (i / n) * w, y, z + s * d / 2, (w / n) * 0.52, 0.2, 0.14); if (i && i < n) c.box(tone, x + s * w / 2, y, z - d / 2 + (i / n) * d, 0.14, 0.2, (d / n) * 0.52); } };
export const banner = (c, tone, x, y, z, w, h, mark = GOLD) => { c.slice(tone, [-w / 2, 0, w / 2, 0, w / 2, -h, 0, -h + w * 0.4, -w / 2, -h].map((v, i) => v + (i % 2 ? y : x)), 0.02, z, { low: 0.8 }); c.box(GOLD, x, y - 0.02, z, w + 0.06, 0.035, 0.05); c.ball(mark, x, y - h * 0.42, z + 0.012, w * 0.2, w * 0.24, 0.02, { n: 6, m: 3, round: false }); };

// ---- houses
export const styleOf = (b) => { const h = hash(b.id * 7919 + 13), kind = (h >> 3) % 3, hay = kind === 1 || (h >> 4) % 9 === 0; return { kind, tone: hay ? 5 + ((h >> 6) % 2) : (h >> 6) % 5, side: (h >> 9) & 1 }; };
export const chimneyOf = (b) => { const { kind, side } = styleOf(b); return [side ? -0.78 : 0.78, [2.72, 1.98, 2.95][kind], -0.32]; };
export const house = (kind, tone, side, old) => () => {
  const c = clay(kind * 7 + tone + 1, old), roof = ROOFS[tone], s = side ? -1 : 1, chimney = (top) => { c.box(dark(ROCK, 0.1), 0.78 * s, 0, -0.32, 0.32, top, 0.32, { top: [0.8, 0.8], low: 0.6 }); c.box(ROCK, 0.78 * s, top - 0.02, -0.32, 0.34, 0.09, 0.34); };
  c.box(dark(ROCK, 0.18), 0, -0.6, 0, kind === 1 ? 2.2 : 2.0, 0.72, kind === 1 ? 1.75 : 1.7, { low: 0.5 });
  if (kind === 0) {   // a floor of stone and one of timber above it
    wall(c, 0, 0.1, 0, 1.84, 0.82, 1.5); c.box(PLASTER, 0, 0.98, 0.03, 2.02, 0.74, 1.66, { low: 0.78 }); c.box(TIMBER, 0, 0.9, 0.03, 2.1, 0.1, 1.74);
    for (const x of [-0.98, -0.5, 0, 0.5, 0.98]) for (const f of [1, -1]) c.box(TIMBER, x, 0.98, 0.03 + f * 0.83, 0.075, 0.74, 0.05); for (const f of [1, -1]) c.box(TIMBER, 0, 1.64, 0.03 + f * 0.83, 2.06, 0.08, 0.05); beam(c, -0.94, 1.02, -0.54, 1.6, 0.865); beam(c, 0.94, 1.02, 0.54, 1.6, 0.865); for (const f of [1, -1]) for (const z of [-0.72, 0.03, 0.78]) c.box(TIMBER, f * 1.01, 0.98, z, 0.05, 0.74, 0.075);
    ends(c, PLASTER, 0, 1.72, 0.03, 2.0, 1.66, 0.96); gable(c, 0, 1.72, 0.03, 2.02, 1.66, 0.98, roof, { old }); chimney(2.72);
    door(c, -0.42 * s, 0.1, 0.75, 0.38, 0.64); pane(c, 0.36 * s, 0.38, 0.75, 0.3, 0.28, 0, old); for (const x of [-0.25, 0.25]) pane(c, x, 1.2, 0.87, 0.26, 0.28, 0, old); pane(c, -1.02 * s, 1.2, 0, 0.28, 0.28, -s * 1.5708, old); if (old < 0.3) lantern(c, -0.12 * s, 0.62, 0.84);
  } else if (kind === 1) {   // low, under a deep roof of straw
    wall(c, 0, 0.1, 0, 2.0, 0.3, 1.5, ROCK, 6); c.box(PLASTER, 0, 0.38, 0, 1.94, 0.5, 1.46, { low: 0.78 }); for (const x of [-0.97, -0.32, 0.32, 0.97]) for (const f of [1, -1]) c.box(TIMBER, x, 0.38, f * 0.73, 0.08, 0.5, 0.05); beam(c, -0.92, 0.42, -0.38, 0.84, 0.745); beam(c, 0.92, 0.42, 0.38, 0.84, 0.745);
    ends(c, PLASTER, 0, 0.86, 0, 1.94, 1.46, 1.0); gable(c, 0, 0.86, 0, 1.96, 1.46, 1.06, roof, { old, thatch: true, over: 0.26, rows: 3 }); chimney(1.98);
    door(c, 0, 0.1, 0.74, 0.4, 0.62, '#8a5a36'); for (const x of [-0.64, 0.64]) pane(c, x, 0.46, 0.74, 0.26, 0.24, 0, old); if (old < 0.3) lantern(c, 0.3, 0.6, 0.82);
  } else {   // tall, its gable to the street
    wall(c, 0, 0.1, 0, 1.6, 1.5, 1.56, '#a39a8c', 15); for (const x of [-0.8, 0.8]) for (const z of [-0.78, 0.78]) c.box(dark(ROCK, 0.12), x, 0.05, z, 0.18, 1.58, 0.18, { low: 0.6 });
    c.push().turn(0, 1.5708, 0); ends(c, PLASTER, 0, 1.6, 0, 1.54, 1.6, 1.25); gable(c, 0, 1.6, 0, 1.56, 1.6, 1.28, roof, { old, cols: 4, rows: 5 }); c.pop();
    beam(c, -0.62, 1.66, 0.62, 1.66, 0.8); beam(c, -0.4, 2.0, 0.4, 2.0, 0.8, 0.06); beam(c, 0, 1.66, 0, 2.75, 0.8); chimney(2.95);
    door(c, 0.3 * s, 0.1, 0.78, 0.4, 0.7, '#5f3c28'); for (const [x, y] of [[-0.36 * s, 0.5], [-0.38, 1.1], [0.38, 1.1]]) pane(c, x, y, 0.79, 0.24, 0.32, 0, old); pane(c, 0.16, 2.08, 0.81, 0.16, 0.2, 0, old); c.box(roof, 0.3 * s, 0.92, 0.94, 0.66, 0.05, 0.4); if (old < 0.3) lantern(c, 0.62 * s, 0.66, 0.88);
  }
  if (old < 0.6) { bush(c, -0.92 * s, 0.98, 1, kind ? '#e0a83a' : '#d2607a'); bush(c, 0.7 * s, 0.98, 0.8, '#c23b33'); barrel(c, 1.12 * s, 0.62, 1); } else { ivy(c, -0.5, 0.2, 0.86, 0.8, 1.0); ivy(c, 0.6, 0.1, 0.86, 0.5, 0.6); }
  return c.build();
};

// ---- the square
export const paving = (old) => () => {
  const c = clay(5, old, { rough: 0.05, low: 0.6 }), r = dice(5), arms = Object.values(SQUARE).filter((o) => o.x), hit = (x, y) => { let d = Math.hypot(x / 2.9, (y - 0.25) / 2.3) - 1; for (const o of arms) { const f = clamp((x * o.x + y * (o.y + 0.25)) / (o.x * o.x + (o.y + 0.25) ** 2)); d = Math.min(d, (Math.hypot(x - o.x * f, y - (o.y + 0.25) * f) - 0.62) / 1.2, Math.hypot((x - o.x) / 1.6, (y - o.y - 0.3) / 1.25) - 1); } return d; };
  let odd = 0; for (let y = -5; y < 3.4; y += 0.25) { odd ^= 1; for (let x = -6 + odd * 0.14; x < 4.8; x += 0.29) { const ring = Math.abs(Math.hypot(x, y) - 1.75); if (hit(x, y) + r(0.1, -0.1) > 0 || (old > 0.3 && r() < old * 0.5) || ring < 0.2) continue; const t = ['#8f877b', '#7d766e', '#a1988a', '#6d6768', '#93877c'][Math.floor(r(5))]; c.tube(t, x + r(0.03, -0.03), -0.05, y + r(0.02, -0.02), 0.158, 0.13, 0.085 + r(0.018), 5, { turn: r(1), flat: 0.86, ends: [false, true] }); } }
  for (let n = 0; n < 20; n++) { const a = (n / 20) * 6.2832; c.with(Math.cos(a) * 1.75, 0, Math.sin(a) * 1.75, -a, () => { c.box('#77748a', 0, -0.06, 0, 0.3, 0.12, 0.46, { top: [0.9, 0.92] }); if (old < 0.5) c.shine(1.5, () => { c.box(WARD, 0, 0.055, 0, 0.04, 0.012, 0.24); c.box(WARD, 0.05 * (n % 2 ? 1 : -1), 0.055, 0.05, 0.09, 0.012, 0.035); }); }); }
  return c.build();
};
export const market = (old) => () => {
  const c = clay(3, old), s = '#8d8894';
  for (const [r, y] of [[1.0, 0], [0.78, 0.16], [0.56, 0.32]]) c.tube(s, 0, y - (y ? 0 : 0.2), 0, r + 0.04, r, y ? 0.17 : 0.36, 10, { low: 0.6 });
  c.tube(s, 0, 0.48, 0, 0.26, 0.2, 0.5, 8, { low: 0.6 }); c.tube(pale(s, 0.12), 0, 0.96, 0, 0.2, 0.34, 0.14, 8);
  for (let n = 0; n < 4; n++) c.with(0, 1.08, 0, n * 1.5708 + 0.785, () => { c.limb(dark(s, 0.08), [0.26, 0, 0], [0.42, 0.42, 0], 0.075, 0.06, 5, { round: false }); c.limb(dark(s, 0.08), [0.42, 0.42, 0], [0.24, 0.92, 0], 0.06, 0.012, 5, { round: false }); });
  if (old < 0.5) for (let n = 0; n < 10; n++) c.with(0, 0, 0, n * 0.6283, () => c.shine(1.45, () => c.box(WARD, 0, 0.03, 1.0, 0.09, 0.1, 0.05)));
  for (const [x, tone, turn] of [[-1.95, RED, 0.25], [1.95, '#34558f', -0.25]]) c.with(x, 0, 0.05, turn, () => {   // stalls, with awnings of two colours
    c.box(WOOD, 0, 0, 0.12, 1.3, 0.42, 0.55, { low: 0.55 }); c.box('#8d6238', 0, 0.42, 0.12, 1.42, 0.06, 0.68);
    for (const u of [-0.64, 0.64]) { c.box(TIMBER, u, 0, 0.42, 0.07, 1.12, 0.07); c.box(TIMBER, u, 0, -0.42, 0.07, 1.42, 0.07); }
    if (old < 0.7) for (let n = 0; n < 7; n++) { const a = -0.74 + n * 0.2115, b = a + 0.2115, t = n % 2 ? '#efe3c4' : tone; c.sheet(t, [a, 1.05, 0.66], [b, 1.05, 0.66], [b, 1.5, -0.5], [a, 1.5, -0.5], 0.9, 1.08); c.tri(t, [a, 1.05, 0.66], [(a + b) / 2, 0.9, 0.66], [b, 1.05, 0.66], 0.85); }
    if (old < 0.4) { for (const [u, t] of [[-0.45, '#c23b33'], [-0.15, '#e0a83a'], [0.18, '#7f9f45'], [0.46, '#b98350']]) { c.box('#5c3d26', u, 0.47, 0.18, 0.26, 0.07, 0.3); for (let n = 0; n < 5; n++) c.ball(t, u + ((n % 3) - 1) * 0.07, 0.56, 0.12 + (n % 2) * 0.12, 0.05, 0.05, 0.05, { n: 5, m: 3 }); } barrel(c, 0.85, 0.5, 1); crate(c, -0.9, 0.55, 1, 0.4); }
  });
  if (old > 0.6) { ivy(c, 0, 0.3, 0.55, 0.8, 0.5); ivy(c, -0.5, 0, 0.9, 0.7, 0.2); }
  return c.build();
};
export const crystal = () => { const c = new Clay(2, { low: 0.8 }); c.shine(1.5, () => c.loft('#7fe8d8', [[0.004, -0.42], [0.2, 0], [0.17, 0.12], [0.004, 0.5]].map(([r, y]) => Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.0472) * r, y, -Math.sin(i * 1.0472) * r])), { low: 0.7 })); return c.build(); };
const tower = (c, x, z, r, h, tone, roof, old, up = 1.15) => { c.tube(tone, x, -0.4, z, r * 1.1, r, h + 0.4, 9, { low: 0.6 }); c.tube(pale(tone, 0.08), x, h, z, r * 1.2, r * 1.22, 0.16, 9); if (roof) pointed(c, roof, x, h + 0.14, z, r * 1.32, up, 9, old); };
export const HALLS = {
  city(c, old) {   // the keep
    const s = '#9b948e'; wall(c, 0, -0.4, -0.1, 2.3, 2.3, 1.7, s, 22); c.box(pale(s, 0.1), 0, 1.86, -0.1, 2.44, 0.1, 1.84); teeth(c, 0, 1.94, -0.1, 2.3, 1.7, s, 5);
    wall(c, 0, 1.9, -0.25, 1.15, 1.15, 0.95, s, 7); c.box(pale(s, 0.1), 0, 3.0, -0.25, 1.28, 0.09, 1.08); if (old < 0.9) { c.push().turn(0, 0, 0); pointed(c, '#4a5c88', 0, 3.06, -0.25, 0.86, 1.05, 4, old); c.pop(); }
    for (const x of [-1.22, 1.22]) { tower(c, x, 0.72, 0.42, 2.35, s, '#8a3530', old); for (const [y, a] of [[0.9, 0], [1.6, 0]]) pane(c, x, y, 1.16, 0.12, 0.28, a, old); } for (const x of [-1.2, 1.2]) tower(c, x, -0.9, 0.36, 2.55, s, '#4a5c88', old, 1.0);
    c.box(dark(s, 0.25), 0, -0.1, 0.78, 0.92, 1.18, 0.14, { top: [0.86, 1] }); c.box('#1a1114', 0, 0, 0.83, 0.66, 0.95, 0.08, { top: [0.86, 1] }); if (old < 0.6) { for (const u of [-0.24, -0.08, 0.08, 0.24]) c.box('#4a4650', u, 0.45, 0.88, 0.035, 0.5, 0.03); for (const v of [0.55, 0.75]) c.box('#4a4650', 0, v, 0.88, 0.6, 0.03, 0.03); }
    if (old < 0.6) { banner(c, RED, -0.68, 1.72, 0.79, 0.34, 0.95); banner(c, RED, 0.68, 1.72, 0.79, 0.34, 0.95); lantern(c, -0.55, 0.72, 0.9); lantern(c, 0.55, 0.72, 0.9); } pane(c, 0, 1.42, 0.76, 0.34, 0.3, 0, old); pane(c, 0, 2.3, 0.24, 0.24, 0.36, 0, old);
    if (old > 0.6) { ivy(c, -0.6, 0.2, 0.84, 0.8, 1.2); ivy(c, 1.2, 0.2, 1.1, 0.5, 1.4); }
  },
  world(c, old) {   // a watchtower
    const s = '#948f96'; c.tube(s, 0, -0.4, 0, 0.78, 0.56, 3.1, 9, { low: 0.55 }); for (let n = 0; n < 12; n++) { const a = c.r(6.28), y = c.r(2.4, 0.2), r = 0.75 - y * 0.075; c.with(Math.cos(a) * r, y, Math.sin(a) * r, 1.57 - a, () => c.box(n % 2 ? dark(s, 0.15) : pale(s, 0.15), 0, 0, 0, 0.2, 0.1, 0.06)); }
    c.tube(WOOD, 0, 2.68, 0, 0.6, 0.98, 0.16, 9, { low: 0.6 }); c.tube('#8d6238', 0, 2.83, 0, 1.0, 1.0, 0.06, 9); for (let n = 0; n < 9; n++) { const a = n * 0.698; c.box(TIMBER, Math.cos(a) * 0.9, 2.88, Math.sin(a) * 0.9, 0.06, n % 3 ? 0.34 : 1.02, 0.06); c.limb(TIMBER, [Math.cos(a) * 0.9, 3.2, Math.sin(a) * 0.9], [Math.cos(a + 0.698) * 0.9, 3.2, Math.sin(a + 0.698) * 0.9], 0.03, 0.03, 4, { round: false }); }
    if (old < 0.9) pointed(c, '#6c4a86', 0, 3.86, 0, 1.06, 1.1, 9, old); if (old < 0.5) { c.shine(1, () => c.ball('#ffc24d', 0, 3.25, 0, 0.14, 0.18, 0.14)); c.limb(GOLD, [0.35, 3.15, 0.55], [0.6, 3.35, 1.05], 0.05, 0.075, 6); }
    door(c, 0, 0, 0.72, 0.42, 0.74); for (const y of [1.3, 2.0]) pane(c, 0, y, 0.72 - y * 0.045, 0.14, 0.3, 0, old); if (old < 0.6) banner(c, '#5a3f7e', 0.0, 2.66, 0.95, 0.34, 0.6); else ivy(c, 0.2, 0.2, 0.68, 0.7, 1.4);
  },
  build(c, old) {   // an open shed with timber and stone about it
    for (const x of [-1.0, 1.0]) for (const z of [-0.6, 0.5]) c.box(TIMBER, x, -0.3, z, 0.14, z < 0 ? 1.95 : 1.65, 0.14); c.box(WOOD, 0, -0.2, -0.62, 2.05, 1.25, 0.07, { low: 0.55 }); for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) c.box(dark(WOOD, 0.3), x, -0.2, -0.575, 0.02, 1.25, 0.02);
    gable(c, 0, 1.36, -0.05, 2.2, 1.35, 0.62, '#7a5a3a', { old, cols: 5, rows: 3 }); ends(c, WOOD, 0, 1.36, -0.05, 2.14, 1.3, 0.6);
    c.box('#6a4930', 0.35, 0, -0.25, 1.0, 0.4, 0.42, { low: 0.6 }); c.box('#8d6238', 0.35, 0.4, -0.25, 1.1, 0.06, 0.5); c.box('#aab6c0', 0.55, 0.46, -0.2, 0.3, 0.03, 0.09); c.box('#5c3d26', 0.2, 0.46, -0.3, 0.05, 0.05, 0.28);
    for (const [x, y] of [[-0.75, 0.09], [-0.53, 0.09], [-0.31, 0.09], [-0.64, 0.27], [-0.42, 0.27], [-0.53, 0.45]]) c.with(x, y, 0.62, 0, () => { c.turn(1.5708, 0, 0); c.tube(BARK, 0, -0.55, 0, 0.105, 0.105, 1.1, 7, { ends: [false, false] }); for (const v of [-0.56, 0.54]) c.tube('#c89b64', 0, v, 0, 0.1, 0.1, 0.02, 7); });
    for (const [x, y, z] of [[1.35, 0, 0.7], [1.62, 0, 0.72], [1.5, 0.2, 0.7], [1.42, 0, 0.42]]) c.box(ROCK, x, y - 0.03, z, 0.26, 0.21, 0.22, { low: 0.7 }); c.limb(TIMBER, [-1.45, -0.2, -0.3], [-1.45, 2.3, -0.3], 0.08, 0.06, 5, { round: false }); c.limb(TIMBER, [-1.45, 2.15, -0.3], [-1.45, 2.45, 0.75], 0.055, 0.045, 5, { round: false }); c.limb('#c9b27a', [-1.45, 2.42, 0.7], [-1.45, 0.95, 0.7], 0.012, 0.012, 3); c.box(ROCK, -1.45, 0.72, 0.7, 0.3, 0.24, 0.26); if (old < 0.4) lantern(c, 1.0, 1.0, 0.62); if (old > 0.6) ivy(c, 0.6, 0, 0.5, 0.8, 0.8);
  },
  quests(c, old) {   // the board with everyone's wishes
    for (const x of [-0.72, 0.72]) { c.box(TIMBER, x, -0.3, 0, 0.13, 1.75, 0.13); c.ball(ROCK, x, 0.0, 0, 0.17, 0.1, 0.17, { n: 6, m: 3, lump: 0.15 }); } c.box(WOOD, 0, 0.46, 0, 1.36, 0.82, 0.08, { low: 0.7 }); for (const y of [0.42, 1.26]) c.box(TIMBER, 0, y, 0.01, 1.5, 0.08, 0.12);
    gable(c, 0, 1.4, 0, 1.6, 0.42, 0.26, '#8a3f2d', { rows: 2, cols: 5, over: 0.08, old }); if (old < 0.7) for (const [x, y, w, h, t] of [[-0.45, 0.8, 0.26, 0.32, 0.06], [-0.12, 0.88, 0.24, 0.28, -0.08], [0.2, 0.8, 0.28, 0.34, 0.04], [0.5, 0.92, 0.2, 0.24, -0.05], [-0.38, 0.52, 0.22, 0.22, -0.1], [0.02, 0.52, 0.3, 0.24, 0.07], [0.42, 0.53, 0.26, 0.26, 0.02]]) c.with(x, y, 0.055, 0, () => { c.turn(0, 0, t); c.box('#f0e2ba', 0, 0, 0, w, h, 0.02); for (let n = 1; n < 4; n++) c.box('#7a6248', 0, (h * n) / 4.4, 0.012, w * 0.7, 0.014, 0.01); c.ball('#b8281f', 0, h * 0.92, 0.015, 0.024, 0.024, 0.02, { n: 5, m: 3 }); }); if (old < 0.4) lantern(c, 0.92, 0.95, 0.05); else ivy(c, -0.5, 0.1, 0.08, 0.4, 0.8);
  },
};
const BARK = '#5f4330';
export const hall = (k, old) => () => { const c = clay(k.length * 9, old); HALLS[k](c, old); return c.build(); };

// ---- treasure
const coinTone = (n) => ['#f7c948', '#e5a92c', '#ffdc72', '#c98a1e'][n % 4];
export function chest(c, full, tone = '#7a4d2c') {
  c.box(tone, 0, 0, 0, 0.62, 0.3, 0.4, { low: 0.65 }); for (const x of [-0.24, 0.24]) c.box('#c9a24a', x, -0.005, 0, 0.06, 0.32, 0.425); c.box('#c9a24a', 0, 0.26, 0, 0.64, 0.05, 0.42);
  c.with(0, 0.3, -0.19, 0, () => { c.turn(full ? -1.1 : 0, 0, 0); c.push().turn(0, 0, 1.5708); c.loft(tone, [-0.31, 0.31].map((x) => [0, 0.55, 1.1, 1.65, 2.2, 2.75, 3.1416].map((a) => [Math.sin(a) * 0.15, x, 0.2 - Math.cos(a) * 0.2]).reverse()), { low: 0.85 }); c.pop(); for (const x of [-0.24, 0.24]) c.box('#c9a24a', x, 0.02, 0.2, 0.06, 0.145, 0.3); });
  if (full) c.shine(1.08, () => c.ball('#f0b429', 0, 0.3, 0, 0.28, 0.12, 0.17, { n: 9, m: 4, lump: 0.08 })); else c.box(GOLD, 0, 0.18, 0.2, 0.1, 0.12, 0.04);
}
export const heapOf = (value) => (value < 1 ? 0 : Math.min(1, (value / 60000) ** 0.3));
export const pile = (step, rich, cloth) => () => {
  const c = new Clay(9, { rough: 0.1 }), z = step / 12, a = 0.3 + z * 0.78, h = z ** 1.25 * 1.1, w = a + 0.22, d = a * 0.72 + 0.2, r = dice(9);
  c.box(GOLD, 0, -0.03, 0, w * 2, 0.045, d * 2); c.box(cloth, 0, -0.02, 0, w * 1.88, 0.045, d * 1.86); if (!step) return c.build();
  c.shine(1.06, () => {
    c.lathe('#d9982a', 0, 0, [[a, 0.01], [a * 0.72, h * 0.42], [a * 0.36, h * 0.82], [0.02, h]], 10, { round: false, low: 0.6 });
    for (let n = 0, all = Math.round(12 + z * 70); n < all; n++) { const f = Math.sqrt(r()), t = r(6.283), q = a * f * 1.04, y = h * (1 - f) ** 0.8; c.with(Math.cos(t) * q, y + 0.012, Math.sin(t) * q * 0.96, r(3), () => { c.turn(r(0.7, -0.7) * (0.3 + f), 0, r(0.7, -0.7) * (0.3 + f)); c.tube(coinTone(n), 0, 0, 0, 0.075, 0.075, 0.022, 7, { low: 0.75 }); }); }
  });
  if (step > 3) c.with(-a * 0.62, h * 0.1, -a * 0.35, 0.35, () => { c.size(0.6 + z * 0.55); chest(c, true); });
  if (step > 4) c.with(a * 0.42, h * 0.55, 0, 0.3, () => { c.turn(0, 0, -0.35); c.box('#dfe8ee', 0, -0.1, 0, 0.09, 0.5, 0.025); c.box(GOLD, 0, 0.4, 0, 0.3, 0.05, 0.06); c.box('#3a2418', 0, 0.45, 0, 0.05, 0.16, 0.05); c.ball(GOLD, 0, 0.64, 0, 0.045); });
  if (step > 2) c.with(a * 0.78, 0.02, a * 0.42, 0, () => c.lathe('#ecbc50', 0, 0, [[0.07, 0], [0.02, 0.03], [0.02, 0.12], [0.08, 0.18], [0.09, 0.29]], 8));
  if (rich) for (const [x, y, t] of [[-0.35, 0.45, '#d0261f'], [0.3, 0.3, '#2394b0'], [0.05, 0.66, '#8a4fc0'], [-0.05, 0.2, '#36a35a']]) c.shine(1.2, () => c.ball(t, x * a, y * h, a * (1 - y) * 0.92, 0.085, 0.085, 0.085, { n: 5, m: 3, round: false }));
  if (rich > 1) c.with(0, h - 0.02, 0, 0, () => c.shine(1.15, () => crownOn(c, '#ffd34a', '#c4213c', 0.2)));
  return c.build();
};
export function crownOn(c, tone, gem, r = 0.17) { const n = 5; c.tube(tone, 0, 0, 0, r, r * 1.04, 0.07, 10, { ends: [false, false] }); c.tube(dark(tone, 0.35), 0, 0, 0, r * 0.9, r * 0.92, 0.075, 10); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + 0.3; c.with(Math.cos(a) * r, 0.05, Math.sin(a) * r, 1.5708 - a, () => { c.slice(tone, [-r * 0.5, 0, r * 0.5, 0, 0, 0.19], 0.03); c.ball(tone, 0, 0.19, 0, 0.026); c.ball(gem, 0, 0.0, 0.02, 0.028, 0.028, 0.02, { n: 5, m: 3 }); }); } }
export const sack = () => { const c = new Clay(11); c.lathe('#9a6d42', 0, 0, [[0.14, -0.02], [0.24, 0.1], [0.2, 0.26], [0.07, 0.36], [0.12, 0.44]], 8, { round: false, low: 0.6 }); c.tube('#c9a24a', 0, 0.335, 0, 0.09, 0.09, 0.035, 8); c.box('#6b4526', 0.08, 0.08, 0.17, 0.12, 0.11, 0.08); return c.build(); };
export const wardStone = (n, wild) => () => { const light = wild ? EMBER[0] : WARD; const c = new Clay(n + 70, { rough: 0.08 }); c.turn(0, n * 0.8, (n - 2) * 0.03); c.loft('#7d7a88', [[-0.3, 0.27], [0.1, 0.24], [0.62, 0.18], [0.86 + n * 0.03, 0.06]].map(([y, r]) => Array.from({ length: 6 }, (_, i) => { const a = i * 1.0472; return [Math.cos(a) * r, y, -Math.sin(a) * r * 0.72]; })), { low: 0.5 }); for (const s of [0.155, -0.155]) c.shine(1.55, () => { c.box(light, 0, 0.24, s, 0.035, 0.34, 0.03); c.box(light, 0.05 * (n % 2 ? 1 : -1), 0.4 + (n % 3) * 0.04, s, 0.1, 0.035, 0.03); if (n > 2) c.box(light, -0.04, 0.28, s, 0.09, 0.035, 0.03); }); c.ball('#7d7a88', 0.24, -0.02, 0.12, 0.12, 0.09, 0.1, { n: 5, m: 3, lump: 0.2 }); return c.build(); };

// ---- lairs. The chest stands in front, with a fire to the right of it.
const BONE = '#e2d6b6', skull = (c, x, y, z, k = 1, turn = 0) => c.with(x, y, z, turn, () => { c.size(k); c.ball(BONE, 0, 0.1, 0, 0.12, 0.11, 0.12, { n: 7, m: 4, round: false }); c.box(BONE, 0, -0.02, 0.05, 0.12, 0.08, 0.1); for (const q of [-1, 1]) c.ball('#1b1014', q * 0.045, 0.09, 0.1, 0.03, 0.034, 0.02, { n: 5, m: 3 }); });
const bone = (c, x, z, turn) => c.with(x, 0.03, z, turn, () => { c.limb(BONE, [-0.14, 0, 0], [0.14, 0, 0], 0.024, 0.024, 4); for (const u of [-0.16, 0.16]) for (const v of [-0.025, 0.025]) c.ball(BONE, u, 0, v, 0.032, 0.028, 0.032, { n: 5, m: 3 }); });
const hearth = (c) => { for (let n = 0; n < 9; n++) { const t = n * 0.7; c.ball(n % 2 ? '#6d6772' : '#524d58', 0.95 + Math.cos(t) * 0.33, 0.03, 0.55 + Math.sin(t) * 0.33, 0.1, 0.09, 0.1, { n: 5, m: 3, lump: 0.2 }); } for (const a of [0.4, 1.5, 2.6]) c.limb('#3a2418', [0.95 - Math.cos(a) * 0.25, 0.05, 0.55 - Math.sin(a) * 0.25], [0.95 + Math.cos(a) * 0.22, 0.12, 0.55 + Math.sin(a) * 0.22], 0.05, 0.045, 5, { round: false }); };
const cave = (c, tone, h, w) => { const l = { n: 8, m: 5, lump: 0.16, low: 0.5 }; c.ball(tone, 0, 0, -0.9, w, h, 0.95, l); c.ball(dark(tone, 0.1), -w * 0.72, 0, -0.55, w * 0.5, h * 0.72, 0.62, l); c.ball(pale(tone, 0.08), w * 0.72, 0, -0.6, w * 0.5, h * 0.8, 0.6, l); c.ball('#0b080f', 0, 0, -0.32, w * 0.44, h * 0.62, 0.42, { n: 10, m: 5 }); };
const spike = (c, x, z, h, lean = 0) => c.limb('#6b4a2e', [x, -0.2, z], [x + lean, h, z], 0.065, 0.012, 5, { round: false });
const totem = (c, x, z, h, tone, k = 1) => { c.limb(TIMBER, [x, -0.3, z], [x, h, z], 0.05, 0.04, 5, { round: false }); skull(c, x, h, z + 0.02, k); if (tone) c.sheet(tone, [x - 0.16, h - 0.75, z + 0.06], [x + 0.16, h - 0.68, z + 0.06], [x + 0.16, h - 0.12, z + 0.05], [x - 0.16, h - 0.12, z + 0.05]); };
const DENS = {
  goblin(c) { for (const [x, z, k, t] of [[-0.95, -0.5, 1, 0.4], [0.55, -0.95, 1.15, -0.2], [1.55, -0.35, 0.8, -0.8]]) c.with(x, 0, z, t, () => { c.size(k); c.loft('#7d5a3a', [[0.85, -0.05], [0.7, 0.4], [0.34, 1.0], [0.05, 1.42]].map(([r, y]) => Array.from({ length: 7 }, (_, i) => { const a = i * 0.8976; return [Math.cos(a) * r, y, -Math.sin(a) * r]; })), { low: 0.55 }); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3; c.limb(TIMBER, [Math.cos(a) * 0.2, 1.05, Math.sin(a) * 0.2], [-Math.cos(a) * 0.16, 1.75, -Math.sin(a) * 0.16], 0.03, 0.02, 4, { round: false }); } c.box('#1a1012', 0, 0, 0.62, 0.42, 0.62, 0.2, { top: [0.4, 0.6] }); c.box('#56703a', 0.36, 0.35, 0.5, 0.3, 0.26, 0.05, { lean: -0.12 }); }); totem(c, -1.75, 0.45, 1.5, '#56703a'); for (const x of [-2.1, -1.5, 1.9, 2.25]) spike(c, x, 0.2 - Math.abs(x) * 0.3, 0.8, x * 0.08); },
  kobold(c) { cave(c, '#7a6a5e', 1.25, 1.25); c.box(TIMBER, -0.52, -0.1, 0.12, 0.13, 1.0, 0.13); c.box(TIMBER, 0.52, -0.1, 0.12, 0.13, 1.0, 0.13); c.box(WOOD, 0, 0.86, 0.12, 1.4, 0.15, 0.17); for (const z of [0.1, 0.4, 0.7, 1.0]) c.box('#5c3d26', -0.05, -0.02, z, 0.75, 0.05, 0.1); for (const x of [-0.27, 0.17]) c.box('#8593a1', x, 0.03, 0.6, 0.04, 0.05, 1.1); c.with(-1.5, 0, 0.35, 0.5, () => { c.box(WOOD, 0, 0.12, 0, 0.6, 0.32, 0.42, { top: [1.2, 1.15] }); c.ball('#cf7f3c', 0, 0.42, 0, 0.27, 0.15, 0.2, { n: 7, m: 3, lump: 0.2 }); for (const x of [-0.2, 0.2]) c.with(x, 0.1, 0.24, 0, () => { c.turn(1.5708, 0, 0); c.tube('#3b3a40', 0, -0.03, 0, 0.12, 0.12, 0.05, 8); }); }); for (const [x, y, z] of [[-0.55, 0.95, 0.22], [0.55, 0.95, 0.22], [1.45, 0.02, 0.2]]) { c.tube('#efe3c4', x, y, z, 0.05, 0.045, 0.16, 6); c.shine(1.8, () => c.ball('#ffb347', x, y + 0.22, z, 0.04, 0.07, 0.04)); } },
  skeleton(c) { c.ball('#5a6048', 0, -0.2, -0.75, 1.75, 1.15, 1.1, { n: 10, m: 5, lump: 0.08, low: 0.5 }); const s = '#7a7884'; c.box(s, -0.5, -0.1, 0.28, 0.3, 1.1, 0.42, { top: [0.86, 0.9] }); c.box(s, 0.5, -0.1, 0.28, 0.3, 1.1, 0.42, { top: [0.86, 0.9] }); c.box(pale(s, 0.08), 0, 0.98, 0.28, 1.6, 0.26, 0.55, { top: [0.92, 0.9] }); c.box('#0b080f', 0, -0.05, 0.3, 0.72, 1.04, 0.3); c.shine(1.6, () => { for (const x of [-0.5, 0.5]) c.box('#7fe8d8', x, 0.35, 0.5, 0.05, 0.3, 0.02); c.box('#7fe8d8', 0, 1.06, 0.55, 0.4, 0.05, 0.02); }); skull(c, 0, 1.24, 0.3, 1.2); for (const [x, z, l] of [[-1.55, 0.4, 0.08], [-2.0, -0.1, -0.1], [1.75, 0.1, 0.06], [2.15, -0.5, -0.06]]) { c.with(x, -0.1, z, l * 3, () => { c.turn(l, 0, l); c.box(s, 0, 0, 0, 0.4, 0.7, 0.13, { top: [0.8, 1] }); }); } },
  orc(c) { for (const [x, z, t, w] of [[-1.05, -0.65, 0.35, 1], [0.75, -1.0, -0.15, 1.25]]) c.with(x, 0, z, t, () => { c.box('#5c3b28', 0, -0.1, 0, 1.3 * w, 0.75, 1.1, { low: 0.55 }); gable(c, 0, 0.65, 0, 1.3 * w, 1.1, 0.75, '#74452f', { rows: 3, cols: 4, over: 0.2 }); ends(c, '#5c3b28', 0, 0.65, 0, 1.3 * w, 1.1, 0.72); c.box('#140c0e', 0, -0.05, 0.53, 0.46, 0.66, 0.08); for (const s of [-1, 1]) c.limb(BONE, [s * 0.35, 0.72, 0.62], [s * 0.6, 1.2, 0.72], 0.06, 0.01, 5); }); for (let n = 0; n < 11; n++) { const a = 2.7 + n * 0.37; if (n > 1) spike(c, Math.cos(a) * 2.35, Math.sin(a) * 1.75 + 0.1, 1.05 + (n % 3) * 0.14, Math.cos(a) * 0.14); } totem(c, -1.9, 0.5, 1.9, '#a8221b', 1.2); totem(c, 1.85, 0.25, 1.7, '#a8221b', 1.1); },
  troll(c) { cave(c, '#69705f', 1.95, 1.65); for (const x of [-0.95, 1.05]) c.ball('#5f7a38', x, 1.25, -0.4, 0.5, 0.14, 0.35, { n: 6, m: 3, lump: 0.2 }); c.with(-1.55, 0, 0.55, 0, () => { c.lathe('#33323a', 0, 0, [[0.2, 0.12], [0.36, 0.28], [0.33, 0.5], [0.38, 0.56]], 9); c.shine(1.2, () => c.tube('#7fae3c', 0, 0.48, 0, 0.3, 0.3, 0.03, 9)); for (const a of [0, 2.1, 4.2]) c.limb('#33323a', [Math.cos(a) * 0.25, 0.2, Math.sin(a) * 0.25], [Math.cos(a) * 0.36, -0.05, Math.sin(a) * 0.36], 0.03, 0.03, 4); }); for (const [x, z, t] of [[-0.6, 0.8, 0.4], [0.45, 1.05, 1.9], [1.6, 0.9, 2.6], [-2.1, 0.1, 1.0]]) bone(c, x, z, t); skull(c, 1.75, 0, 0.2, 1.4, -0.4); },
  dragon(c) { const s = '#584a4c'; cave(c, s, 2.3, 2.1); for (const [x, z, h, l] of [[-2.3, -0.6, 2.2, 0.4], [-1.7, -1.3, 2.9, 0.3], [2.2, -0.8, 2.4, -0.4], [1.5, -1.5, 3.1, -0.2], [2.7, -0.1, 1.3, -0.3]]) c.loft(s, [[0.5, -0.3], [0.36, h * 0.45], [0.05, h]].map(([r, y]) => Array.from({ length: 5 }, (_, i) => [x + l * (y / h) + Math.cos(i * 1.2566) * r, y, z - Math.sin(i * 1.2566) * r])), { low: 0.45 }); c.shine(1.12, () => { c.lathe('#d9982a', 0, 0.35, [[1.35, 0], [0.9, 0.16], [0.4, 0.3], [0.02, 0.36]], 12, { round: false }); for (let n = 0; n < 60; n++) { const f = Math.sqrt(c.r()), t = c.r(6.28); c.with(Math.cos(t) * f * 1.5, 0.35 * (1 - f) + 0.02, 0.35 + Math.sin(t) * f * 1.4, t, () => { c.turn(c.r(0.6, -0.6), 0, 0); c.tube(coinTone(n), 0, 0, 0, 0.085, 0.085, 0.025, 7); }); } }); skull(c, -1.5, 0, 0.95, 1.3, 0.5); bone(c, 1.7, 1.2, 0.6); bone(c, -1.9, 0.6, 1.8); },
};
// ---- the towers. Nobody knows who raised them. Each kind has a crown of its own, and whoever holds one lights it and
// hangs out their colours. `fire` is the light of those who live there, or null while it stands empty. What is built on
// to them is in castle.js.
export const STONE = { spire: '#8f8a95', beacon: '#9a9184', broken: '#857f86', horned: '#6d6776' };
export const LIGHT = { fell: '#b6f04e', gold: '#ffc24d', cold: '#7fe8d8' };
const CROWN = {
  spire(c, s, lit) { c.tube(s, 0, 6.0, 0, 0.7, 0.66, 0.95, 10, { low: 0.7 }); for (let n = 0; n < 5; n++) c.with(0, 6.2, 0, n * 1.257, () => { c.box('#17121a', 0, 0, 0.64, 0.2, 0.5, 0.09); if (lit) c.shine(1.2, () => c.box(lit, 0, 0.04, 0.665, 0.13, 0.4, 0.07)); }); c.tube(dark(s, 0.1), 0, 6.92, 0, 0.72, 0.9, 0.12, 10); pointed(c, '#454f70', 0, 7.02, 0, 0.98, 1.7, 10); },
  beacon(c, s, lit) {   // a great bowl of fire under a roof on pillars
    c.lathe('#3b3640', 0, 0, [[0.2, 6.0], [0.3, 6.25], [0.62, 6.5], [0.7, 6.66], [0.6, 6.66]], 10, { round: false }); for (let n = 0; n < 5; n++) { const a = n * 1.257 + 0.3; c.limb(s, [Math.cos(a) * 0.86, 5.9, Math.sin(a) * 0.86], [Math.cos(a) * 0.8, 7.45, Math.sin(a) * 0.8], 0.085, 0.07, 6, { round: false }); } c.tube(dark(s, 0.12), 0, 7.4, 0, 0.98, 1.0, 0.14, 10); pointed(c, '#7a3b30', 0, 7.52, 0, 1.08, 1.0, 10);
    if (lit) c.shine(1.9, () => { c.ball(lit, 0, 6.72, 0, 0.5, 0.2, 0.5, { n: 8, m: 4, lump: 0.2 }); for (let n = 0; n < 6; n++) { const a = n * 1.05; c.limb(lit, [Math.cos(a) * 0.24, 6.72, Math.sin(a) * 0.24], [Math.cos(a) * 0.1, 7.05 + (n % 3) * 0.12, Math.sin(a) * 0.1], 0.13, 0.01, 5, { round: false }); } }); else c.ball('#2a2228', 0, 6.6, 0, 0.5, 0.14, 0.5, { n: 8, m: 3, lump: 0.25 });
  },
  broken(c, s, lit) {   // half of it fell long ago
    for (const [a, h, w] of [[2.3, 1.5, 0.5], [3.0, 1.9, 0.55], [3.75, 1.2, 0.5], [4.4, 0.7, 0.45], [1.7, 0.6, 0.45]]) c.with(Math.cos(a) * 0.72, 5.85, Math.sin(a) * 0.72 * 0.9, 1.5708 - a, () => c.box(s, 0, 0, 0, w, h, 0.26, { top: [0.45, 0.9], lean: 0.03 })); for (const [x, z, k] of [[1.7, 0.5, 0.42], [1.95, -0.3, 0.3], [1.45, 1.05, 0.26], [-1.75, 0.55, 0.3]]) c.ball(pale(s, 0.06), x, 0, z, k * 1.2, k, k, { n: 6, m: 4, lump: 0.2, low: 0.5 });
    if (lit) c.shine(1.7, () => c.ball(lit, 0.1, 5.98, 0.2, 0.34, 0.24, 0.3, { n: 7, m: 4, lump: 0.25 }));
  },
  horned(c, s, lit) {   // tall prongs that lean towards each other, and something that hangs between them
    for (let n = 0; n < 5; n++) { const a = n * 1.257 - 0.31, p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; c.limb(dark(s, 0.12), p(0.85, 5.8), p(1.16, 6.7), 0.2, 0.17, 6, { round: false }); c.limb(dark(s, 0.12), p(1.16, 6.65), p(0.78, 8.0), 0.17, 0.015, 6, { round: false }); }
    if (lit) c.shine(1.8, () => c.ball(lit, 0, 6.75, 0, 0.34, 0.46, 0.34, { n: 8, m: 6 })); else c.ball('#2c2833', 0, 6.35, 0, 0.32, 0.4, 0.32, { n: 8, m: 6 });
  },
};
export const spireOf = (kind, fire, cloth) => () => {
  const c = new Clay(kind.length * 13 + 2, { rough: 0.09, low: 0.6 }), s = STONE[kind], lit = LIGHT[fire], thin = kind === 'spire' ? 0.86 : 1, wide = (y) => (y < 2.1 ? 1.18 - (y - 0.45) * 0.14 : 0.93 - (y - 2.15) * 0.08) * thin;
  c.tube(dark(s, 0.2), 0, -0.9, 0, 1.75, 1.55, 1.15, 12); c.tube(s, 0, 0.22, 0, 1.42, 1.3, 0.3, 12);
  c.tube(s, 0, 0.45, 0, wide(0.45), wide(2.09), 1.65, 12, { low: 0.62 }); c.tube(pale(s, 0.1), 0, 2.06, 0, 1.03 * thin, 1.03 * thin, 0.12, 12); c.tube(s, 0, 2.13, 0, wide(2.15), wide(3.65), 1.5, 12, { low: 0.75 });
  for (let n = 0; n < 28; n++) { const a = c.r(6.28), y = c.r(3.3, 0.55), r = wide(y); c.with(Math.cos(a) * r, y, Math.sin(a) * r, 1.5708 - a, () => c.box(n % 3 ? pale(s, 0.12) : dark(s, 0.16), 0, 0, -0.02, 0.26, 0.13, 0.07)); }
  for (const a of [0.55, 2.59, 3.7, 5.73]) c.with(Math.cos(a) * 1.12, -0.3, Math.sin(a) * 1.12, 1.5708 - a, () => c.box(dark(s, 0.1), 0, 0, 0, 0.34, 1.9, 0.6, { top: [0.7, 0.25], lean: -0.16, low: 0.55 }));   // props against its foot
  c.tube(dark(s, 0.12), 0, 3.5, 0, 0.82 * thin, 1.12, 0.34, 12); c.tube(pale(s, 0.06), 0, 3.82, 0, 1.12, 1.12, 0.14, 12); if (kind !== 'broken') for (let n = 0; n < 9; n++) c.with(Math.cos(n * 0.698) * 1.02, 3.94, Math.sin(n * 0.698) * 1.02, 1.5708 - n * 0.698, () => c.box(s, 0, 0, 0, 0.34, 0.3, 0.18));
  // the door, up three steps
  for (let n = 0; n < 3; n++) c.box(pale(s, 0.05 + n * 0.04), 0, -0.25, 1.62 - n * 0.2, 1.2 - n * 0.18, 0.4 + n * 0.14, 0.34); c.box(dark(s, 0.22), 0, 0.35, 1.13, 0.86, 1.2, 0.3, { top: [0.8, 1] }); c.box('#120d14', 0, 0.42, 1.22, 0.56, 0.94, 0.16, { top: [0.72, 1] }); if (lit) c.shine(0.9, () => c.box(lit, 0, 0.42, 1.225, 0.5, 0.4, 0.17, { top: [0.4, 1] }));
  for (const [y, a] of [[1.72, 0.1], [2.75, -0.3], [2.95, 0.42], [1.5, 2.2], [2.6, -2.0]]) c.with(Math.sin(a) * wide(y), y, Math.cos(a) * wide(y), a, () => { c.box(dark(s, 0.3), 0, -0.05, -0.02, 0.25, 0.46, 0.09); c.box('#17121a', 0, 0, 0, 0.13, 0.35, 0.09); if (lit) c.shine(1.3, () => c.box(lit, 0, 0, 0.005, 0.11, 0.33, 0.09)); });
  c.with(0, -1.92, 0, 0, () => CROWN[kind](c, s, lit));
  if (cloth) { for (const x of [-0.56, 0.56]) banner(c, cloth, x, 3.45, 0.95, 0.42, 1.4); } else { ivy(c, -0.7, 0.1, 1.15, 0.8, 2.0); ivy(c, 0.75, 0.1, 1.05, 0.6, 1.4); }
  return c.build();
};
// The yard of a tower that nobody lives at: a cold hearth, and an old chest.
export const yard = (full) => () => { const c = new Clay(41, { rough: 0.09 }); hearth(c); c.with(-0.1, 0, 0.75, 0.1, () => { c.size(1.05); chest(c, full); }); for (const [x, z, k] of [[-1.6, 0.3, 0.2], [1.9, 0.9, 0.16], [-2.1, 1.0, 0.13]]) c.ball('#87827c', x, 0, z, k * 1.3, k, k, { n: 6, m: 4, lump: 0.2 }); return c.build(); };
export const den = (race, full) => () => { const c = new Clay(race.length * 7, { rough: 0.09 }); DENS[race](c); hearth(c); c.with(-0.1, 0, race === 'dragon' ? 1.25 : 0.75, 0.1, () => { c.size(1.05); chest(c, full); }); return c.build(); };
export const HEARTH = [0.95, 0.55];
// What a craftsman works at: a block, with an anvil on it for metal.
export const bench = (hot) => () => { const c = new Clay(23); c.tube(BARK, 0, -0.1, 0, 0.24, 0.21, 0.5, 8, { round: false, ends: [false, false] }); c.tube('#c89b64', 0, 0.39, 0, 0.21, 0.205, 0.03, 8); if (hot) { c.box('#59636f', 0, 0.42, 0, 0.2, 0.08, 0.14); c.box('#7d8995', 0, 0.5, 0, 0.36, 0.1, 0.15); c.limb('#7d8995', [0.16, 0.55, 0], [0.34, 0.58, 0], 0.06, 0.012, 5, { round: false }); c.shine(1.6, () => c.box('#ff8a2c', -0.03, 0.6, 0, 0.24, 0.025, 0.05)); } else c.box('#a87545', 0, 0.42, 0, 0.36, 0.05, 0.12); return c.build(); };
