// A tower that is a ruin, and all that is built on to one until it is a castle, for the flat view. Where it all stands
// is for both views to use.
import { STAGES } from '../sim/data.js';
import { settler } from '../sim/sim.js';
import { onFoot, towerOf, walled } from '../sim/towers.js';
import { working } from './folk.js';
import { curve, dark, dice, ell, INK, line, pale, picture, poly, box, rim } from './paint.js';
import { banner, door, ivy, lantern, LIGHT, plane, ROCKS, slates, spire, stall, stones, teeth, tower } from './town.js';

// From the middle of the yard: what stands where, how it is turned (0 looks south, 1 east, 2 north, 3 west) and how long it is.
const WIDE = 4.5, NORTH = -6.1, SOUTH = 3.25, GATE = 1.3;
const row = (from, to, n, put) => Array.from({ length: n }, (_, i) => put(from + ((to - from) * (i + 0.5)) / n, Math.abs(to - from) / n));
const RING = [
  ...row(-WIDE, WIDE, 6, (x, long) => ({ k: 'rampart', x, y: NORTH, side: 2, long })),
  ...[1, 3].flatMap((side) => row(NORTH, SOUTH, 6, (y, long) => ({ k: 'rampart', x: side === 1 ? WIDE : -WIDE, y, side, long }))),
  ...[[-WIDE, -GATE], [GATE, WIDE]].flatMap(([a, b]) => row(a, b, 2, (x, long) => ({ k: 'rampart', x, y: SOUTH, side: 0, long }))),
  ...[-WIDE, WIDE].flatMap((x) => [NORTH, SOUTH].map((y) => ({ k: 'corner', x, y }))), { k: 'gate', x: 0, y: SOUTH },
];
const PARTS = [[], [], [{ k: 'stall', x: 3.3, y: -0.5 }], [{ k: 'barracks', x: -3.3, y: -1.7 }], RING, [{ k: 'keep', x: 0, y: -4.4 }], []];
export const partsOf = (level) => PARTS.slice(0, level + 1).flat();
// The border of a zone does not show where walls stand around the ground.
export const inWalls = (w, p) => w.towers.some((c) => walled(c) && onFoot(c, p.x, p.y, 0.3));
// What is being built on to a tower at the moment, and how much of it stands: `parts` is empty for the tower itself.
export function risingAt(w, c) {
  const s = c.master && settler(w, c.master), next = STAGES[c.level + 1]; if (s?.task?.k !== 'raise' || !next || !working(w, s) || towerOf(w, s) !== c) return null;
  return { f: Math.min(1, s.task.t / next.time), parts: PARTS[c.level + 1] };
}

const part = (f) => rim(0.016, f), WOOD = '#6e4a30';
export const ROOF = { spire: '#454f70', beacon: '#7a3b30', broken: '#3f5a70', horned: '#4a3a5c' };
const Q = (x, y, w, h) => plane([x, y - h], [x + w, y - h], [x + w, y], [x, y]);
const slit = (g, x, y, lit, k = 1) => { poly(g, INK, x - 0.06 * k, y + 0.13 * k, x - 0.06 * k, y - 0.13 * k, x, y - 0.21 * k, x + 0.06 * k, y - 0.13 * k, x + 0.06 * k, y + 0.13 * k); if (lit) poly(g, lit[1], x - 0.036 * k, y + 0.11 * k, x - 0.036 * k, y - 0.12 * k, x, y - 0.17 * k, x + 0.036 * k, y - 0.12 * k, x + 0.036 * k, y + 0.11 * k); };
const boulder = (g, c, x, y, k) => part(() => { poly(g, c, x - 0.2 * k, y + 0.1 * k, x - 0.13 * k, y - 0.13 * k, x + 0.07 * k, y - 0.17 * k, x + 0.2 * k, y + 0.09 * k); });

// What is left of a tower that nobody has looked after: its foot, with one side still standing.
export const ruinOf = (kind, cloth, px) => picture(`ruin ${kind} ${cloth}`, px, [1.9, 3.4, 3.8, 3.9], (g) => {
  const r = dice(kind.length * 17 + 3), s = dark(ROCKS[kind], 0.06), a = kind === 'spire' ? 0.62 : 0.7, w = a + 0.12;
  tower(g, r, dark(s, 0.12), 0, 0.1, a + 0.4, 0.3, 0, 2);
  part(() => poly(g, dark(s, 0.45), -w, -1.1, -w + 0.02, -2.5, -w + 0.12, -2.75, -w + 0.34, -2.52, -w + 0.46, -2.9, -w + 0.62, -2.2, 0.05, -2.05, 0.2, -1.55, w * 0.7, -1.4, w, -1.1));   // the far side, from within
  for (let n = 0; n < 11; n++) line(g, '#120d1855', 0.02, -w + 0.06 + r(0.2), -2.4 + n * 0.12, -w + 0.3 + r(0.45), -2.4 + n * 0.12);
  tower(g, r, s, 0, -0.12, w, 1.0, 0); ell(g, 0, -1.12, w - 0.1, w * 0.2, '#17121a');
  part(() => poly(g, s, -w, -1.0, -w - 0.01, -1.9, -w + 0.1, -2.1, -w + 0.2, -1.62, -w + 0.34, -1.5, -w + 0.4, -1.12, -0.1, -0.98)); part(() => poly(g, pale(s, 0.05), w, -1.0, w, -1.36, w - 0.16, -1.5, w - 0.26, -1.14, w - 0.4, -0.98));
  for (let n = 0; n < 2; n++) part(() => box(g, pale(s, 0.05 + n * 0.07), -0.5 + n * 0.07, 0.2 - n * 0.07, 1 - n * 0.14, 0.08));
  door(g, plane([-0.26, -1.02], [0.26, -1.02], [0.26, 0.08], [-0.26, 0.08]), 0.1, 0.8, 0.98, 1, '#2a1f22');
  for (const [x, y, k] of [[1.15, 0.12, 1.3], [1.5, 0.02, 0.8], [-1.25, 0.1, 1.1], [-1.6, 0.18, 0.7], [0.75, 0.3, 0.7]]) boulder(g, pale(s, 0.08), x, y, k); part(() => { g.save(); g.translate(1.25, 0.28); g.rotate(-0.12); box(g, s, -0.3, -0.16, 0.5, 0.2); g.restore(); });
  ivy(g, r, -0.55, -1.2, 0.26, 0.75, 150); ivy(g, r, 0.5, -0.4, 0.34, 0.4, 90); ivy(g, r, -0.2, -0.1, 0.5, 0.12, 40);
  if (cloth) { part(() => line(g, WOOD, 0.05, 0.92, 0.3, 0.92, -1.75)); part(() => poly(g, cloth, 0.94, -1.72, 1.6, -1.55, 0.94, -1.2)); }   // someone has claimed it
}, { foot: [1.45, 0.42, 0, 0.12] });

const stallOf = (kind, fire, cloth, px) => picture(`base stall ${fire} ${cloth}`, px, [1.3, 2.1, 2.6, 2.6], (g) => { stall(g, dice(5), 0, cloth ?? '#6a5a4a', 1, fire ? 0 : 0.8); }, { foot: [0.95, 0.3, 0, 0.1] });

const barracksOf = (kind, fire, cloth, px) => picture(`barracks ${kind} ${fire} ${cloth}`, px, [1.35, 2.5, 2.7, 2.8], (g) => {
  const r = dice(31), s = ROCKS[kind], lit = LIGHT[fire] ?? null, old = lit ? 0 : 0.7, front = Q(-0.92, 0.04, 1.84, 0.86);
  part(() => poly(g, s, -0.92, 0.04, -0.92, -0.82, 0.92, -0.82, 0.92, 0.04)); stones(g, r, s, front, 6, 8, old); for (const x of [-0.92, 0.82]) part(() => box(g, dark(s, 0.15), x, -0.84, 0.1, 0.9));
  const top = plane([-0.94, -1.82], [0.94, -1.82], [1.12, -0.74], [-1.12, -0.74]); part(() => poly(g, ROOF[kind], -0.94, -1.82, 0.94, -1.82, 1.12, -0.74, -1.12, -0.74)); slates(g, r, ROOF[kind], top, 6, 11, old); line(g, INK, 0.1, -0.98, -1.83, 0.98, -1.83); line(g, dark(ROOF[kind], 0.2), 0.06, -0.98, -1.84, 0.98, -1.84);
  door(g, Q(-0.3, 0.06, 0.6, 1), 0.12, 0.76, 0.66, old, WOOD); for (const x of [-0.66, 0.66]) slit(g, x, -0.42, lit, 1.05);
  part(() => { for (const x of [0.96, 1.06, 1.16]) { line(g, '#5a3823', 0.035, x, 0.12, x - 0.1, -0.86); poly(g, '#b9c4cc', x - 0.14, -0.84, x - 0.11, -1.06, x - 0.06, -0.84); } });   // spears against the wall
  if (cloth) part(() => { ell(g, 0, -1.02, 0.17, 0.19, cloth); ell(g, 0, -1.02, 0.05, 0.055, '#d9a83c'); }); if (lit) lantern(g, 0.42, -0.62); else ivy(g, r, -0.5, -0.4, 0.3, 0.4, 90);
}, { foot: [1.05, 0.34, 0, 0.1] });

const HIGH = 0.95;
const rampartOf = (kind, fire, cloth, px, o) => picture(`rampart ${kind} ${!!fire} ${o.side % 2} ${o.long.toFixed(2)}`, px, o.side % 2 ? [0.5, 2.2, 1, 3.4] : [o.long / 2 + 0.1, 1.5, o.long + 0.2, 1.8], (g) => {
  const r = dice(o.side * 5 + 11), s = ROCKS[kind], l = o.long / 2, old = fire ? 0 : 0.6;
  if (o.side % 2) {   // seen along its top
    poly(g, INK, -0.25, l - HIGH, -0.25, -l - HIGH, 0.25, -l - HIGH, 0.25, l - HIGH); box(g, pale(s, 0.16), -0.23, -l - HIGH, 0.46, o.long); for (let n = 0; n < 6; n++) line(g, '#120d1833', 0.015, -0.2, -l - HIGH + ((n + 0.5) * o.long) / 6, 0.2, -l - HIGH + ((n + 0.5) * o.long) / 6);
    for (let n = 0; n < 3; n++) for (const x of [-0.27, 0.15]) { if (old && r() < 0.4) continue; const y = -l - HIGH + ((n + 0.25) * o.long) / 3; part(() => box(g, s, x, y - 0.18, 0.12, (o.long / 3) * 0.5 + 0.18)); box(g, pale(s, 0.32), x, y - 0.18, 0.12, (o.long / 3) * 0.5); }
    stones(g, r, s, Q(-0.23, l, 0.46, HIGH), 6, 2, old, 0.1);
  } else { part(() => box(g, s, -l, -HIGH, o.long, HIGH + 0.06)); stones(g, r, s, Q(-l, 0.06, o.long, HIGH + 0.06), 7, Math.round(o.long * 4.2), old); box(g, dark(s, 0.2), -l, -0.1, o.long, 0.17); teeth(g, r, s, -l + 0.02, l - 0.02, -HIGH, 0.24, old, 3); if (old) ivy(g, r, 0.1, -0.4, 0.3, 0.3, 50); }
}, { foot: o.side % 2 ? [0.3, 0.16, 0, o.long / 2] : [o.long / 2, 0.16, 0, 0.06] });

const cornerOf = (kind, fire, cloth, px, o, grand) => picture(`corner ${kind} ${fire} ${grand && cloth} ${grand}`, px, grand ? [1.3, 5.6, 2.6, 6.1] : [1, 2.3, 2, 2.7], (g) => {
  const r = dice(7), s = ROCKS[kind], lit = LIGHT[fire] ?? null, a = grand ? 0.74 : 0.5, h = grand ? 2.5 : 1.2;
  tower(g, r, dark(s, 0.12), 0, 0.12, a + 0.14, 0.24, 0, 2); tower(g, r, s, 0, 0, a, h, 0); tower(g, r, dark(s, 0.08), 0, -h, a + 0.12, 0.22, 0, 2); teeth(g, r, s, -a - 0.14, a + 0.14, -h - 0.18, 0.22, lit ? 0 : 0.6, 5);
  if (!grand) return void slit(g, 0, -0.62, lit);
  tower(g, r, pale(s, 0.05), 0, -h - 0.2, a * 0.72, 0.42, 0, 3); spire(g, r, ROOF[kind], 0, -h - 0.58, a + 0.08, 1.5, lit ? 0 : 0.6); for (const [x, y] of [[0.02, -0.95], [-0.26, -1.65], [0.28, -1.75]]) slit(g, x, y, lit);
  if (cloth) { line(g, INK, 0.05, 0, -h - 2.0, 0, -h - 2.72); part(() => curve(g, cloth, 0.02, -h - 2.7, 0.3, -h - 2.78, 0.6, -h - 2.6, 0.36, -h - 2.5, 0.02, -h - 2.44)); } else ivy(g, r, -0.3, -0.7, 0.3, 0.7, 100);
}, { foot: [grand ? 0.95 : 0.68, grand ? 0.3 : 0.2, 0, 0.08] });

const gateOf = (kind, fire, cloth, px, o, grand) => picture(`gate ${kind} ${fire} ${cloth} ${grand}`, px, [1.8, grand ? 4.2 : 2.7, 3.6, grand ? 4.7 : 3.2], (g) => {
  const r = dice(13), s = ROCKS[kind], lit = LIGHT[fire] ?? null, old = lit ? 0 : 0.6, h = grand ? 2.05 : 1.6;
  part(() => box(g, s, -0.7, -1.45, 1.4, 1.5)); stones(g, r, s, Q(-0.7, 0.05, 1.4, 1.5), 9, 7, old, 0.1); teeth(g, r, s, -0.66, 0.66, -1.45, 0.24, old, 4);
  const arch = (e, c) => curve(g, c, -0.4 - e, 0.08, -0.4 - e, -0.45, -0.4 - e, -0.55, -0.4 - e, -0.98 - e, 0, -1.04 - e, 0.4 + e, -0.98 - e, 0.4 + e, -0.55, 0.4 + e, -0.45, 0.4 + e, 0.08); arch(0.09, INK); arch(0.07, pale(s, 0.22)); arch(0, '#1a1318');
  for (let n = 0; n < 5; n++) { line(g, '#6c6470', 0.035, -0.28 + n * 0.14, -0.96 + Math.abs(n - 2) * 0.05, -0.28 + n * 0.14, -0.6); poly(g, '#6c6470', -0.305 + n * 0.14, -0.62, -0.255 + n * 0.14, -0.62, -0.28 + n * 0.14, -0.52); } line(g, '#6c6470', 0.03, -0.36, -0.74, 0.36, -0.74);
  for (const x of [-0.94, 0.94]) { tower(g, r, dark(s, 0.12), x, 0.12, 0.5, 0.24, 0, 2); tower(g, r, s, x, 0, 0.4, h, 0); tower(g, r, dark(s, 0.08), x, -h, 0.5, 0.2, 0, 2); if (grand) spire(g, r, ROOF[kind], x, -h - 0.16, 0.56, 1.2, old); else teeth(g, r, s, x - 0.5, x + 0.5, -h - 0.16, 0.2, old, 4); slit(g, x, -0.95, lit); }
  if (cloth) banner(g, 0, -1.2, 0.3, 0.5, cloth, 'star', 0); if (lit) for (const x of [-0.5, 0.5]) lantern(g, x, -0.62);
}, { foot: [1.4, 0.26, 0, 0.08] });

const keepOf = (kind, fire, cloth, px) => picture(`keep ${kind} ${fire} ${cloth}`, px, [3.5, 5.9, 7, 6.3], (g) => {
  const r = dice(19), s = pale(ROCKS[kind], 0.04), lit = LIGHT[fire] ?? null, old = lit ? 0 : 0.6, wall = (x, y, w, h, n, m) => { part(() => box(g, s, x, y - h, w, h)); stones(g, r, s, Q(x, y, w, h), n, m, old); };
  const roof = plane([-1.7, -4.5], [1.7, -4.5], [2.3, -3.2], [-2.3, -3.2]); part(() => poly(g, ROOF[kind], -1.7, -4.5, 1.7, -4.5, 2.3, -3.2, -2.3, -3.2)); slates(g, r, ROOF[kind], roof, 7, 20, old); line(g, INK, 0.1, -1.74, -4.51, 1.74, -4.51); line(g, dark(ROOF[kind], 0.2), 0.06, -1.74, -4.52, 1.74, -4.52);
  wall(-2.7, 0.06, 5.4, 3.1, 20, 22); box(g, dark(s, 0.2), -2.7, -0.16, 5.4, 0.24); part(() => box(g, dark(s, 0.1), -2.74, -1.62, 5.48, 0.1)); teeth(g, r, s, -2.68, 2.68, -3.04, 0.28, old, 13);
  for (const x of [-1.62, 1.62]) { slit(g, x, -0.85, lit, 1.5); slit(g, x, -2.25, lit, 1.7); part(() => poly(g, dark(s, 0.12), x * 1.28 - 0.12, 0.1, x * 1.28 - 0.06, -1.4, x * 1.28 + 0.06, -1.4, x * 1.28 + 0.12, 0.1)); if (cloth) banner(g, x * 1.28, -1.8, 0.3, 1.0, cloth, 'star', 0); }
  for (const x of [-2.7, 2.7]) { tower(g, r, dark(s, 0.12), x, 0.14, 0.6, 0.26, 0, 2); tower(g, r, s, x, 0, 0.48, 3.7, 0); tower(g, r, dark(s, 0.08), x, -3.7, 0.6, 0.22, 0, 2); spire(g, r, ROOF[kind], x, -3.86, 0.66, 1.4, old); slit(g, x, -1.2, lit, 1.1); slit(g, x, -2.7, lit, 1.1); }
  if (!lit) { ivy(g, r, -1.9, -0.9, 0.6, 0.9, 160); ivy(g, r, 2.2, -0.6, 0.4, 0.6, 90); }
}, { foot: [3.2, 0.4, 0, 0.1] });

// How to paint each part, how far in front of its middle its foot is, and how far over the ground it reaches for whoever walks behind it.
export const PAINT = { stall: { of: stallOf, y: 0.35, tall: 1.8, wide: 1 }, barracks: { of: barracksOf, y: 0.95, tall: 2, wide: 1.1 }, rampart: { of: rampartOf, y: 0, tall: 1.1, wide: 0.9 }, corner: { of: cornerOf, y: 0.15, tall: 2.6, wide: 0.7 }, gate: { of: gateOf, y: 0.15, tall: 2, wide: 1.4 }, keep: { of: keepOf, y: 1.1, tall: 4.4, wide: 3 } };
