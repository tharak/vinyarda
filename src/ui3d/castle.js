// The same for the view in depth: a tower that is a ruin, and the parts that are built on to one until it is a castle.
import { ROOF } from '../ui/castle.js';
import { dark, pale } from '../ui/paint.js';
import { banner, barrel, clay, crate, ends, gable, ivy, lantern, LIGHT, pane, pointed, STONE, teeth, wall } from './town.js';

const WOOD = '#7a5233', TIMBER = '#46301f', IRON = '#4a4650', HIGH = 1.25;
const slit = (c, x, y, z, lit, k = 1, turn = 0) => c.with(x, y, z, turn, () => { c.box('#17121a', 0, 0, 0, 0.13 * k, 0.4 * k, 0.06); if (lit) c.shine(1.3, () => c.box(lit, 0, 0.02, 0.008, 0.1 * k, 0.35 * k, 0.06)); });
const crown = (c, s, x, y, z, r, n, old) => { for (let i = 0; i < n; i++) { if (old && c.r() < 0.35) continue; const a = (i / n) * 6.2832; c.with(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 1.5708 - a, () => c.box(s, 0, 0, 0, (3.4 * r) / n, 0.26, 0.15)); } };
const round = (c, s, x, z, r, h, n = 10) => { c.tube(dark(s, 0.16), x, -0.6, z, r + 0.16, r + 0.12, 0.72, n, { low: 0.6 }); c.tube(s, x, 0.1, z, r + 0.04, r - 0.03, h - 0.1, n, { low: 0.65 }); c.tube(dark(s, 0.1), x, h - 0.16, z, r - 0.03, r + 0.14, 0.2, n); c.tube(pale(s, 0.08), x, h + 0.03, z, r + 0.14, r + 0.14, 0.1, n); for (let i = 0; i < h * 4; i++) { const a = c.r(6.28), y = c.r(h - 0.4, 0.2); c.with(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 1.5708 - a, () => c.box(i % 2 ? pale(s, 0.13) : dark(s, 0.15), 0, 0, -0.01, 0.22, 0.12, 0.06)); } };
const flag = (c, cloth, x, y, z) => { c.limb(TIMBER, [x, y, z], [x, y + 0.95, z], 0.025, 0.02, 4); c.sheet(cloth, [x, y + 0.5, z], [x + 0.62, y + 0.42, z + 0.1], [x + 0.62, y + 0.76, z + 0.1], [x, y + 0.92, z], 0.85, 1.05); };

// What is left of a tower that nobody has looked after: its foot, with one side still standing.
export const ruinOf = (kind, cloth) => () => {
  const c = clay(kind.length * 17 + 3, 0.35, { rough: 0.1, low: 0.55 }), s = STONE[kind], r = kind === 'spire' ? 0.95 : 1.08;
  c.tube(dark(s, 0.2), 0, -0.9, 0, 1.75, 1.55, 1.15, 12); c.tube(s, 0, 0.22, 0, 1.42, 1.3, 0.24, 12); c.tube('#2a2228', 0, 0.44, 0, r, r, 0.05, 12);
  for (let n = 0; n < 14; n++) { const a = (n / 14) * 6.2832, up = Math.sin(a + 0.55), h = n % 14 === 3 || n % 14 === 4 ? 0.16 : 0.75 + Math.max(0, -up) * 1.75 + c.r(0.35), half = h * c.r(0.62, 0.5); c.with(Math.cos(a) * r, 0.42, Math.sin(a) * r, 1.5708 - a, () => { c.box(n % 3 ? s : dark(s, 0.09), 0, 0, 0, 0.53, half, 0.3, { low: 0.6 }); c.box(n % 2 ? s : pale(s, 0.07), 0, half - 0.02, 0, 0.51, h - half, 0.27, { top: [c.r(0.9, 0.35), 0.85], low: 0.85 }); if (h > 0.5) for (let k = 0; k < 3; k++) c.box(k % 2 ? pale(s, 0.13) : dark(s, 0.16), c.r(0.14, -0.14), c.r(h * 0.7, 0.1), 0.14, 0.2, 0.11, 0.06); }); }
  for (let n = 0; n < 2; n++) c.box(pale(s, 0.04 + n * 0.04), 0, -0.25, 1.62 - n * 0.2, 1.2 - n * 0.18, 0.4 + n * 0.14, 0.34);
  for (const [x, z, k] of [[1.75, 0.65, 0.34], [2.1, -0.1, 0.24], [-1.85, 0.75, 0.28], [1.35, 1.35, 0.2], [-1.5, 1.3, 0.17], [0.35, 0.2, 0.3], [-0.3, -0.2, 0.36]]) c.ball(pale(s, 0.05), x, x * x < 0.2 ? 0.45 : 0, z, k * 1.25, k, k, { n: 6, m: 4, lump: 0.22, low: 0.5 });
  c.with(1.9, 0.05, 1.25, 0.5, () => { c.turn(0, 0, 1.45); c.tube(s, 0, -0.4, 0, 0.3, 0.27, 0.8, 8); }); c.limb(TIMBER, [-0.5, 0.5, 0.3], [0.5, 1.5, -0.7], 0.06, 0.05, 5, { round: false }); c.limb(TIMBER, [0.5, 0.5, 0.4], [-0.3, 1.1, -0.8], 0.05, 0.045, 5, { round: false });
  ivy(c, -0.72, 0.3, 0.92, 0.7, 1.3); ivy(c, 0.8, 0.2, 0.95, 0.6, 0.7); ivy(c, -0.5, 1.3, -0.6, 0.8, 1.2); if (cloth) { c.limb(TIMBER, [1.5, -0.3, 1.5], [1.5, 1.4, 1.5], 0.04, 0.03, 5); flag(c, cloth, 1.5, 1.2, 1.5); }   // someone has claimed it
  return c.build();
};

const stall = (kind, fire, cloth) => () => {
  const c = clay(61, fire ? 0 : 0.6), tone = cloth ?? '#6a5a4a'; c.box(WOOD, 0, 0, 0.12, 1.3, 0.42, 0.55, { low: 0.55 }); c.box('#8d6238', 0, 0.42, 0.12, 1.42, 0.06, 0.68); for (const u of [-0.64, 0.64]) { c.box(TIMBER, u, 0, 0.42, 0.07, 1.12, 0.07); c.box(TIMBER, u, 0, -0.42, 0.07, 1.42, 0.07); }
  for (let n = 0; n < 7; n++) { const a = -0.74 + n * 0.2115, b = a + 0.2115, t = n % 2 ? '#efe3c4' : tone; if (!fire && n % 3 === 1) continue; c.sheet(t, [a, 1.05, 0.66], [b, 1.05, 0.66], [b, 1.5, -0.5], [a, 1.5, -0.5], 0.9, 1.08); c.tri(t, [a, 1.05, 0.66], [(a + b) / 2, 0.9, 0.66], [b, 1.05, 0.66], 0.85); }
  if (fire) { for (const [u, t] of [[-0.45, '#c23b33'], [-0.15, '#e0a83a'], [0.18, '#7f9f45'], [0.46, '#b98350']]) { c.box('#5c3d26', u, 0.47, 0.18, 0.26, 0.07, 0.3); for (let n = 0; n < 5; n++) c.ball(t, u + ((n % 3) - 1) * 0.07, 0.56, 0.12 + (n % 2) * 0.12, 0.05, 0.05, 0.05, { n: 5, m: 3 }); } lantern(c, 0.55, 0.86, 0.5); }
  barrel(c, 0.95, 0.4, 1); crate(c, -0.95, 0.45, 1, 0.4); crate(c, -0.92, 0.42, 0.75, 0.9, 0.3); return c.build();
};
const barracks = (kind, fire, cloth) => () => {
  const c = clay(67, fire ? 0 : 0.5, { rough: 0.08 }), s = STONE[kind], lit = LIGHT[fire]; c.box(dark(s, 0.2), 0, -0.6, 0, 2.0, 0.7, 1.5, { low: 0.5 }); wall(c, 0, 0.05, 0, 1.84, 0.95, 1.34, s, 12); for (const x of [-0.92, 0.92]) for (const z of [-0.67, 0.67]) c.box(dark(s, 0.14), x, 0, z, 0.2, 1.02, 0.2);
  ends(c, dark(s, 0.05), 0, 1.0, 0, 1.84, 1.34, 0.8); gable(c, 0, 1.0, 0, 1.86, 1.34, 0.84, ROOF[kind], { old: fire ? 0 : 0.8 }); c.box(TIMBER, 0, 0.02, 0.68, 0.6, 0.78, 0.06); c.box(WOOD, 0, 0.02, 0.7, 0.48, 0.7, 0.06); for (const v of [0.18, 0.5]) c.box(IRON, 0, v, 0.735, 0.46, 0.05, 0.02); for (const x of [-0.6, 0.6]) slit(c, x, 0.42, 0.68, lit);
  for (const x of [1.0, 1.12, 1.24]) { c.limb('#6b4a2e', [x, 0, 0.9], [x - 0.06, 1.3, 0.62], 0.022, 0.02, 4); c.box('#b9c4cc', x - 0.065, 1.28, 0.61, 0.08, 0.2, 0.03, { top: [0.1, 1] }); } if (cloth) { c.with(0, 1.12, 0.76, 0, () => { c.turn(1.5708, 0, 0); c.tube(cloth, 0, -0.03, 0, 0.2, 0.2, 0.05, 9); c.tube('#e0ae3e', 0, 0.01, 0, 0.07, 0.05, 0.05, 7); }); } if (fire) lantern(c, 0.42, 0.62, 0.78); else ivy(c, -0.5, 0.1, 0.72, 0.7, 0.7);
  barrel(c, -1.15, 0.5, 0.95); return c.build();
};
const rampart = (kind, fire, cloth, o) => () => {
  const c = clay(71 + o.side, fire ? 0 : 0.5, { rough: 0.08 }), s = STONE[kind], l = o.long; c.box(dark(s, 0.16), 0, -0.9, 0, l + 0.06, 1.05, 0.72, { low: 0.5 }); wall(c, 0, 0.1, 0, l, HIGH - 0.1, 0.5, s, 11); c.box(pale(s, 0.1), 0, HIGH, 0, l, 0.08, 0.62);
  for (let n = 0; n < 3; n++) { if (!fire && c.r() < 0.4) continue; c.box(s, (n - 1) * (l / 3), HIGH + 0.07, 0.23, l / 5.4, 0.26, 0.14); } c.box(s, 0, HIGH + 0.07, -0.25, l, 0.08, 0.1); if (!fire) ivy(c, 0.2, 0.1, 0.28, 0.7, 0.8); return c.build();
};
const corner = (kind, fire, cloth, o, grand) => () => {
  const c = clay(79, fire ? 0 : 0.5, { rough: 0.08 }), s = STONE[kind], lit = LIGHT[fire], r = grand ? 0.86 : 0.62, h = grand ? 3.2 : 1.75; round(c, s, 0, 0, r, h, 11); crown(c, s, 0, h + 0.12, 0, r + 0.06, 8, !fire); for (let n = 0; n < 4; n++) slit(c, Math.sin(n * 1.5708) * (r + 0.01), grand ? 1.9 : 0.85, Math.cos(n * 1.5708) * (r + 0.01), lit, 1, n * 1.5708);
  if (grand) { c.tube(s, 0, h + 0.1, 0, r * 0.74, r * 0.72, 0.6, 10); pointed(c, ROOF[kind], 0, h + 0.66, 0, r + 0.06, 1.5, 10, fire ? 0 : 0.7); if (cloth) flag(c, cloth, 0, h + 2.1, 0); } return c.build();
};
const gate = (kind, fire, cloth, o, grand) => () => {
  const c = clay(83, fire ? 0 : 0.5, { rough: 0.08 }), s = STONE[kind], lit = LIGHT[fire], h = grand ? 2.7 : 2.0;
  for (const x of [-0.62, 0.62]) c.box(s, x, -0.6, 0, 0.42, 1.9, 0.86, { low: 0.55 }); c.box(s, 0, 1.2, 0, 1.66, 0.7, 0.86); for (const x of [-0.34, 0.34]) c.box(dark(s, 0.12), x, 1.0, 0, 0.2, 0.24, 0.84, { top: [1.9, 1] }); c.box(pale(s, 0.1), 0, 1.88, 0, 1.76, 0.08, 0.98); teeth(c, 0, 1.94, 0, 1.6, 0.8, s, 4);
  for (const u of [-0.28, -0.09, 0.09, 0.28]) { c.box(IRON, u, 0.9, 0.3, 0.04, 0.4, 0.04); c.box(IRON, u, 0.8, 0.3, 0.04, 0.1, 0.04, { low: 1 }); } c.box(IRON, 0, 1.02, 0.3, 0.8, 0.04, 0.05); c.box('#8d8378', 0, -0.08, 0, 0.86, 0.12, 1.3);
  for (const x of [-1.02, 1.02]) { round(c, s, x, 0.12, 0.44, h, 9); crown(c, s, x, h + 0.12, 0.12, 0.48, 7, !fire); slit(c, x, 1.0, 0.57, lit); if (grand) { slit(c, x, 1.9, 0.55, lit); pointed(c, ROOF[kind], x, h + 0.14, 0.12, 0.54, 1.2, 9, fire ? 0 : 0.7); } }
  if (cloth) banner(c, cloth, 0, 1.8, 0.46, 0.4, 0.62); if (fire) for (const x of [-0.5, 0.5]) lantern(c, x, 0.75, 0.5); return c.build();
};
const keep = (kind, fire, cloth) => () => {
  const c = clay(89, fire ? 0 : 0.5, { rough: 0.08 }), s = pale(STONE[kind], 0.04), lit = LIGHT[fire]; c.box(dark(s, 0.18), 0, -0.9, 0, 5.6, 1.1, 2.3, { low: 0.5 }); wall(c, 0, 0.1, 0, 5.3, 3.0, 2.0, s, 60); c.box(dark(s, 0.08), 0, 1.6, 0, 5.4, 0.1, 2.1); c.box(pale(s, 0.1), 0, 3.06, 0, 5.46, 0.1, 2.16); teeth(c, 0, 3.14, 0, 5.3, 2.0, s, 11);
  ends(c, dark(s, 0.05), 0, 3.1, 0, 4.4, 1.5, 1.2); gable(c, 0, 3.1, 0, 4.42, 1.5, 1.24, ROOF[kind], { old: fire ? 0 : 0.8, cols: 9, over: 0.08 });
  for (const x of [-2.7, 2.7]) for (const z of [-1.0, 1.0]) { round(c, s, x, z, 0.46, 3.7, 9); pointed(c, ROOF[kind], x, 3.78, z, 0.64, 1.25, 9, fire ? 0 : 0.7); if (z > 0) for (const y of [1.0, 2.5]) slit(c, x, y, z + 0.45, lit); }
  for (const x of [-1.75, 1.75]) { for (const y of [0.75, 2.05]) { c.box(dark(s, 0.22), x, y - 0.08, 1.0, 0.42, 0.78, 0.07); slit(c, x, y, 1.03, lit, 1.6); } if (cloth) banner(c, cloth, x * 1.27, 2.95, 1.05, 0.34, 1.25); } for (const x of [-1.2, 0, 1.2]) slit(c, x, 2.0, -1.02, lit, 1.4, 3.1416); if (fire) pane(c, 0, 3.4, 0.8, 0.3, 0.3); else { ivy(c, -1.9, 0.2, 1.05, 1.1, 1.8); ivy(c, 2.1, 0.2, 1.05, 0.8, 1.0); }
  return c.build();
};
export const DEEP = { stall, barracks, rampart, corner, gate, keep };
