// The folk of the lairs besides the goblins, the beasts that live far out, and the lairs themselves.
// Origin at the feet, facing right, like everyone in folk.js.
import { baseOf } from '../sim/data.js';
import { bend, box, curve, dark, dice, ell, fade, INK, line, pale, picture, poly, rim } from './paint.js';
import { drawHat, leg, sackOn } from './folk.js';
import { chest } from './town.js';

const part = (f) => rim(0.017, f), GOLD = '#d9a83c', BONE = '#e4d8b2', IRON = ['#c9d2da', '#77838f', '#3e4751'];
// A limb that hangs from a joint and turns with it. What the hand holds points away from it.
const limb = (g, x, y, turn, c, wide, len, held, bare = c) => part(() => { g.save(); g.translate(x, y); g.rotate(turn); line(g, c, wide, 0, 0, len * 0.5, 0.03); line(g, bare, wide * 0.9, len * 0.5, 0.03, len, 0); if (held) { g.save(); g.translate(len, 0); held(); g.restore(); } ell(g, len + 0.02, 0, wide * 0.7, wide * 0.66, bare); g.restore(); });
// A line of circles that grow smaller: tails and necks.
const taper = (g, c, from, to, at, n = 16) => { for (let k = 0; k <= n; k++) { const t = k / n, [x, y] = at(t); ell(g, x, y, from + (to - from) * t, (from + (to - from) * t) * 0.95, c); } };
const hatOn = (g, a, x, y, k) => { if (!a.hat) return false; g.save(); g.translate(x, y); part(() => { g.scale(k, k); drawHat(g, baseOf(a.hat)); }); g.restore(); return true; };

export const WILD = {
  bear(g, a, still, nod) {
    const c = '#5b3d28', d = dark(c, 0.4), l = '#8a6242';
    for (const [x, o] of [[-0.34, 2.4], [0.3, 0.7]]) part(() => { leg(g, dark(c, 0.55), x, -0.42, still(o) * 0.8, 0.16, '#120c0b'); });
    for (const [x, o] of [[-0.48, 0], [0.42, 3.4]]) part(() => { leg(g, dark(c, 0.15), x, -0.45, still(o) * 0.8, 0.18, '#120c0b'); });
    part(() => {
      curve(g, c, -0.7, -0.5, -0.76, -0.9, -0.4, -1.0, -0.1, -1.02, 0.12, -1.12, 0.36, -1.26, 0.56, -1.0, 0.72, -0.8, 0.62, -0.46, 0.4, -0.2, 0, -0.26, -0.46, -0.18, -0.7, -0.5);
      curve(g, d, -0.66, -0.4, -0.3, -0.3, 0.1, -0.34, 0.4, -0.3, 0.6, -0.46, 0.5, -0.22, 0, -0.26, -0.46, -0.2, -0.66, -0.4);
      curve(g, l, -0.6, -0.86, -0.3, -1.0, 0.1, -1.08, 0.34, -1.2, 0.5, -1.02, 0.1, -0.94, -0.6, -0.86);
    });
    for (let n = 0; n < 30; n++) { const x = -0.6 + (n % 10) * 0.12, y = -0.84 + Math.floor(n / 10) * 0.17 - (n % 3) * 0.03; line(g, n % 2 ? '#7d5638aa' : '#2a1a12aa', 0.028, x, y, x - 0.05, y + 0.09); }
    part(() => {
      for (const [x, y] of [[0.52, -1.24], [0.72, -1.26]]) { ell(g, x, y + nod, 0.085, 0.085, d); ell(g, x + 0.01, y + 0.01 + nod, 0.045, 0.045, l); }
      ell(g, 0.68, -1.02 + nod, 0.24, 0.225, c); curve(g, l, 0.72, -1.04 + nod, 0.9, -1.1 + nod, 1.0, -0.98 + nod, 1.02, -0.84 + nod, 0.86, -0.84 + nod, 0.72, -0.84 + nod, 0.72, -1.04 + nod);
      ell(g, 0.98, -0.99 + nod, 0.055, 0.045, INK);
      if (a.foe && !a.dead) { poly(g, '#5e1512', 0.76, -0.87 + nod, 0.98, -0.88 + nod, 0.92, -0.72 + nod, 0.8, -0.74 + nod); for (const x of [0.8, 0.88, 0.94]) poly(g, '#f6ecd0', x - 0.018, -0.87 + nod, x + 0.02, -0.87 + nod, x, -0.8 + nod); } else line(g, INK, 0.018, 0.8, -0.88 + nod, 0.95, -0.88 + nod);
    });
    ell(g, 0.76, -1.09 + nod, 0.026, 0.026, a.foe ? '#e0561f' : INK); ell(g, 0.767, -1.097 + nod, 0.009, 0.009, '#ffe9b8');
    for (const x of [-0.46, 0.44]) for (const k of [0.04, 0.09, 0.14]) line(g, '#d8ccb0', 0.016, x + k, -0.045, x + k + 0.03, -0.01);
  },
  warg(g, a, still, nod, walk) {
    const c = '#38302f', l = '#806250', d = dark(c, 0.5); g.scale(1.22, 1.22);
    for (const [x, o] of [[-0.26, 2.4], [0.24, 0.7]]) part(() => leg(g, d, x, -0.42, still(o), 0.09, '#0f0c10'));
    for (const [x, o] of [[-0.36, 0], [0.34, 3.4]]) part(() => leg(g, dark(c, 0.15), x, -0.44, still(o), 0.105, '#0f0c10'));
    part(() => { bend(g, c, 0.13, -0.44, -0.62, -0.7, -0.6 + walk * 0.4, -0.76, -0.26 + walk * 0.4); bend(g, d, 0.05, -0.52, -0.54 + walk * 0.3, -0.72, -0.42 + walk * 0.4, -0.76, -0.2 + walk * 0.4); });
    part(() => {   // high shoulders, falling off to the back
      curve(g, c, -0.5, -0.52, -0.48, -0.74, -0.2, -0.74, 0.04, -0.78, 0.18, -1.06, 0.44, -1.02, 0.56, -0.66, 0.46, -0.34, 0.24, -0.33, 0.02, -0.4, -0.22, -0.4, -0.48, -0.34, -0.5, -0.52);
      curve(g, l, 0.2, -0.42, 0.3, -0.66, 0.48, -0.66, 0.52, -0.42, 0.38, -0.3, 0.26, -0.32, 0.2, -0.42);
    });
    for (let n = 0; n < 11; n++) { const x = -0.3 + n * 0.065, y = -0.76 - Math.max(0, n - 4) * 0.045; part(() => poly(g, n % 2 ? '#1c171c' : '#4b3f3d', x - 0.04, y + 0.06, x - 0.1, y - 0.12, x + 0.05, y + 0.03)); }
    part(() => {
      curve(g, c, 0.3, -0.92, 0.36, -1.12, 0.54, -1.06, 0.72, -0.96, 0.88, -0.86, 0.92, -0.72, 0.78, -0.7, 0.56, -0.64, 0.42, -0.66, 0.3, -0.72, 0.3, -0.92); poly(g, d, 0.32, -0.98, 0.24, -1.26, 0.45, -1.06); poly(g, c, 0.43, -1.02, 0.46, -1.3, 0.57, -1.02); poly(g, '#6b3a34', 0.46, -1.05, 0.475, -1.2, 0.53, -1.04);
      curve(g, l, 0.54, -0.76, 0.68, -0.84, 0.86, -0.8, 0.76, -0.68, 0.54, -0.72); ell(g, 0.9, -0.82, 0.036, 0.03, INK);
      poly(g, '#5e1512', 0.6, -0.73, 0.88, -0.74, 0.76, a.dead ? -0.7 : -0.6, 0.62, -0.66); for (const x of [0.64, 0.7, 0.76, 0.82]) poly(g, '#f6ecd0', x, -0.74, x + 0.034, -0.74, x + 0.018, -0.665);
    });
    line(g, '#a8483a', 0.022, 0.38, -0.72, 0.5, -0.9); ell(g, 0.6, -0.92, 0.05, 0.042, '#ff3d1f55'); ell(g, 0.605, -0.92, 0.028, 0.022, '#ff5a2c'); ell(g, 0.612, -0.92, 0.009, 0.019, INK); line(g, INK, 0.026, 0.55, -0.96, 0.66, -0.93);
  },
};

// Everyone who walks on two legs, and the dragon. `step` swings with the walk, `turn` is the arm that strikes.
const FOLK = {
  // Small, scaled and quick, with a candle on the head for the dark down there.
  kobold(g, a, step, turn) {
    const c = ['#a8542f', '#96702f', '#9c3f3c'][a.id % 3], d = dark(c, 0.45), b = '#e6c793', rag = '#46566a';
    g.translate(0, -Math.abs(step) * 0.03); g.rotate(0.08);
    limb(g, -0.02, -0.5, a.sack ? -1.1 : 1.2 - step * 0.4, d, 0.06, 0.25);
    if (a.sack) { g.save(); g.scale(0.82, 0.82); sackOn(g); g.restore(); }
    part(() => { bend(g, c, 0.1, -0.1, -0.24, -0.34, -0.06, -0.56, -0.2 + step * 0.04); bend(g, c, 0.05, -0.52, -0.17 + step * 0.03, -0.68, -0.28, -0.72, -0.42 + step * 0.06); });
    for (const k of [-1, 1]) part(() => { const f = step * k * 0.12, q = k < 0 ? d : dark(c, 0.1); line(g, q, 0.075, k * 0.05 - 0.03, -0.27, k * 0.06 + 0.06 + f * 0.5, -0.17, k * 0.05 + f - 0.03, -0.05); poly(g, q, k * 0.05 + f - 0.06, -0.05, k * 0.05 + f + 0.04, -0.06, k * 0.05 + f + 0.13, 0, k * 0.05 + f - 0.05, 0.005); });
    part(() => { curve(g, c, -0.16, -0.24, -0.18, -0.6, 0.02, -0.6, 0.18, -0.56, 0.15, -0.26, 0, -0.16, -0.16, -0.24); curve(g, b, 0.02, -0.22, 0.02, -0.52, 0.1, -0.52, 0.18, -0.4, 0.13, -0.24, 0.08, -0.2, 0.02, -0.22); for (const y of [-0.45, -0.38, -0.31]) line(g, dark(b, 0.35), 0.013, 0.05, y, 0.14, y + 0.005); curve(g, rag, -0.18, -0.3, 0, -0.24, 0.17, -0.3, 0.16, -0.14, 0.02, -0.17, -0.12, -0.12, -0.18, -0.3); line(g, '#2f2019', 0.035, -0.17, -0.3, 0, -0.26, 0.16, -0.3); });
    part(() => { for (const k of [0, 1]) bend(g, k ? BONE : dark(BONE, 0.3), 0.045, -0.03 + k * 0.05, -0.74, -0.18 + k * 0.05, -0.78, -0.24 + k * 0.06, -0.92); });
    part(() => { ell(g, 0.05, -0.66, 0.15, 0.13, c); curve(g, c, 0.06, -0.76, 0.26, -0.74, 0.38, -0.66, 0.4, -0.58, 0.3, -0.56, 0.16, -0.54, 0.04, -0.56, 0, -0.66, 0.06, -0.76); poly(g, d, -0.1, -0.66, -0.26, -0.7, -0.1, -0.56); });
    ell(g, 0.36, -0.645, 0.012, 0.01, INK); line(g, '#3a1512', 0.018, 0.14, -0.585, 0.36, -0.59); for (const x of [0.2, 0.26, 0.32]) poly(g, BONE, x - 0.012, -0.588, x + 0.012, -0.588, x, -0.555);
    ell(g, 0.13, -0.695, 0.042, 0.036, '#2a120e'); ell(g, 0.13, -0.695, 0.03, 0.027, '#ffd94a'); ell(g, 0.137, -0.695, 0.009, 0.025, INK);
    if (!hatOn(g, a, 0.04, -0.72, 0.72)) { part(() => { box(g, '#efe3c4', 0.0, -0.94, 0.06, 0.16); ell(g, 0.03, -0.79, 0.07, 0.025, '#efe3c4'); }); curve(g, '#ff9a1f', -0.01, -0.96, 0, -1.06, 0.035, -1.12, 0.08, -1.04, 0.07, -0.96, 0.03, -0.93, -0.01, -0.96); ell(g, 0.032, -0.975, 0.018, 0.03, '#fff3c0'); }
    limb(g, 0.1, -0.48, turn ?? (a.sack ? 0.6 : 0.7 + step * 0.35), c, 0.062, 0.26, () => { line(g, '#5c3d26', 0.04, -0.12, 0, 0.3, 0); curve(g, IRON[1], 0.24, -0.17, 0.4, 0, 0.24, 0.16, 0.32, 0, 0.24, -0.17); });
  },
  // Bones, rust and what is left of a cloak.
  skeleton(g, a, step, turn) {
    const b = BONE, d = '#a8997a', glow = '#7fe8d8', S = -0.98, cloak = ['#37475a', '#4a3a52', '#3d4a3a'][a.id % 3];
    g.translate(0, -Math.abs(step) * 0.02);
    part(() => curve(g, dark(cloak, 0.3), -0.1, S - 0.02, -0.26, -0.6, -0.3 - step * 0.05, -0.2, -0.2, -0.3, -0.16, -0.14, -0.08, -0.3, 0, -0.2, 0.04, -0.6, 0.08, S));
    const bone = (x, y, turn2, len, held, c) => part(() => { g.save(); g.translate(x, y); g.rotate(turn2); line(g, c, 0.036, 0, 0, len * 0.48, 0.02); line(g, c, 0.032, len * 0.52, 0.02, len, 0); for (const u of [0, 0.5, 1]) ell(g, u * len, u === 0.5 ? 0.02 : 0, 0.03, 0.028, c); if (held) { g.save(); g.translate(len, 0); held(); g.restore(); } for (const k of [-0.02, 0.01, 0.04]) line(g, c, 0.013, len, k, len + 0.055, k); g.restore(); });
    bone(-0.1, S + 0.06, 1.25 - step * 0.35, 0.36, () => { g.rotate(-1.3); ell(g, 0.05, 0.02, 0.17, 0.19, '#4b3222'); ell(g, 0.05, 0.02, 0.14, 0.16, '#6d4a2e'); poly(g, '#17131a', 0.13, -0.16, 0.24, -0.08, 0.1, -0.02); ell(g, 0.04, 0.03, 0.045, 0.045, IRON[1]); }, d);
    for (const k of [-1, 1]) part(() => { const f = step * k * 0.18, c = k < 0 ? d : b, x = k * 0.055; line(g, c, 0.04, x, -0.48, x + f * 0.5 + 0.02, -0.26); line(g, c, 0.034, x + f * 0.5 + 0.02, -0.24, x + f, -0.04); ell(g, x + f * 0.5 + 0.02, -0.25, 0.034, 0.032, c); line(g, c, 0.034, x + f, -0.03, x + f + 0.09, -0.015); });
    part(() => { line(g, d, 0.042, 0, -0.5, -0.015, S); curve(g, b, -0.1, -0.54, 0, -0.5, 0.1, -0.54, 0.08, -0.42, 0, -0.44, -0.08, -0.42, -0.1, -0.54); line(g, b, 0.036, -0.14, S + 0.03, 0.13, S + 0.03); });
    for (let n = 0; n < 4; n++) part(() => { const y = S + 0.1 + n * 0.075, z = 0.13 - n * 0.014; bend(g, b, 0.026, -z, y, -0.02, y + 0.07, z, y); });
    part(() => { poly(g, cloak, -0.17, S + 0.05, -0.05, S - 0.06, 0.12, S - 0.02, 0.15, S + 0.07, 0.02, S + 0.09, -0.06, S + 0.22, -0.11, S + 0.1); ell(g, 0.08, S + 0.03, 0.028, 0.028, '#7a6a3a'); });
    part(() => { ell(g, 0.02, S - 0.2, 0.132, 0.13, b); curve(g, b, 0, S - 0.14, 0.14, S - 0.16, 0.15, S - 0.06, 0.08, S - 0.02, 0.01, S - 0.05); });
    curve(g, d, -0.1, S - 0.17, -0.08, S - 0.06, 0.02, S - 0.08, -0.02, S - 0.16, -0.1, S - 0.17); for (const [x, z] of [[0.035, 1], [0.115, 0.85]]) { ell(g, x, S - 0.195, 0.034 * z, 0.038, INK); ell(g, x + 0.005, S - 0.193, 0.015, 0.016, glow); } poly(g, INK, 0.08, S - 0.15, 0.07, S - 0.115, 0.095, S - 0.115); for (const x of [0.04, 0.07, 0.1]) line(g, INK, 0.012, x, S - 0.085, x, S - 0.05);
    if (!hatOn(g, a, 0.02, S - 0.22, 0.76) && a.id % 2) part(() => { curve(g, '#6d5a48', -0.13, S - 0.2, -0.15, S - 0.38, 0.02, S - 0.38, 0.18, S - 0.36, 0.17, S - 0.22, 0.02, S - 0.27, -0.13, S - 0.2); line(g, '#a8714a', 0.022, -0.12, S - 0.22, 0.02, S - 0.26, 0.16, S - 0.23); });
    bone(0.11, S + 0.06, turn ?? 0.75 + step * 0.3, 0.37, () => { line(g, '#33231b', 0.045, -0.08, 0, 0.05, 0); line(g, '#8a5a34', 0.04, 0.05, -0.09, 0.05, 0.09); poly(g, '#8d8274', 0.07, -0.035, 0.34, -0.035, 0.37, -0.005, 0.43, -0.03, 0.6, 0.005, 0.4, 0.04, 0.07, 0.035); line(g, '#b4683a', 0.014, 0.1, 0.012, 0.22, 0.01, 0.42, 0.014); }, b);
  },
  // Broad, tusked, and in whatever iron fits.
  orc(g, a, step, turn) {
    const c = ['#6f8052', '#7d7a55', '#5f7460'][a.id % 3], d = dark(c, 0.42), S = -1.12, chief = a.id % 4 === 0, red = '#7d1f1a'; g.scale(1.06, 1.06);
    g.translate(0, -Math.abs(step) * 0.035); g.rotate(0.06);
    if (chief) part(() => { line(g, '#4a2f1e', 0.045, -0.16, -0.7, -0.24, -1.85); poly(g, red, -0.24, -1.82, -0.66, -1.72, -0.5, -1.55, -0.64, -1.32, -0.22, -1.4); });
    if (chief) { ell(g, -0.38, -1.6, 0.06, 0.055, BONE); for (const k of [-1, 1]) ell(g, -0.38 + k * 0.022, -1.6, 0.013, 0.016, INK); }
    limb(g, -0.17, S + 0.1, a.sack ? -1 : 1.25 - step * 0.4, d, 0.13, 0.42, null, '#3d2a1e');
    if (a.sack) { g.save(); g.translate(-0.04, -0.28); g.scale(1.05, 1.05); sackOn(g); g.restore(); }
    for (const k of [-1, 1]) part(() => { const f = step * k * 0.18, x = k * 0.1, q = k < 0 ? dark('#5b4632', 0.4) : '#5b4632'; line(g, q, 0.16, x, -0.5, x + f * 0.5 + 0.02, -0.28); line(g, k < 0 ? '#221813' : '#3d2a1e', 0.15, x + f * 0.6 + 0.01, -0.24, x + f, -0.08); line(g, IRON[k < 0 ? 2 : 1], 0.05, x + f * 0.7 - 0.05, -0.2, x + f * 0.7 + 0.07, -0.2); line(g, '#221813', 0.1, x + f, -0.05, x + f + 0.1, -0.045); });
    part(() => {
      curve(g, c, -0.24, S + 0.04, 0, S - 0.1, 0.22, S + 0.02, 0.3, -0.8, 0.2, -0.52, 0, -0.44, -0.2, -0.52, -0.32, -0.8, -0.24, S + 0.04);
      curve(g, '#4b3425', -0.22, S + 0.06, 0, S, 0.2, S + 0.05, 0.27, -0.8, 0.19, -0.56, 0, -0.5, -0.19, -0.56, -0.29, -0.8, -0.22, S + 0.06); for (const [x, y] of [[-0.12, -0.92], [0.02, -0.9], [0.14, -0.92], [-0.08, -0.76], [0.08, -0.75]]) { ell(g, x, y, 0.06, 0.055, IRON[2]); ell(g, x - 0.01, y - 0.01, 0.043, 0.04, IRON[1]); }
      curve(g, red, -0.17, -0.55, 0, -0.5, 0.17, -0.55, 0.2, -0.3, 0.1, -0.24, 0.02, -0.34, -0.04, -0.2, -0.14, -0.3, -0.2, -0.26, -0.2, -0.4, -0.17, -0.55); line(g, '#2f2019', 0.07, -0.2, -0.56, 0, -0.52, 0.19, -0.56); ell(g, 0.02, -0.53, 0.05, 0.05, BONE); for (const k of [-1, 1]) ell(g, 0.02 + k * 0.018, -0.535, 0.011, 0.014, INK);
    });
    part(() => { for (const [x, z] of [[-0.24, 0], [0.22, 1]]) { ell(g, x, S + 0.07, 0.14, 0.11, z ? IRON[1] : IRON[2]); poly(g, BONE, x - 0.05, S - 0.01, x + (z ? 0.06 : -0.08), S - 0.18, x + 0.05, S); } });
    part(() => { ell(g, 0.07, S - 0.15, 0.165, 0.165, c); curve(g, c, -0.03, S - 0.1, 0.02, S + 0.07, 0.16, S + 0.06, 0.29, S + 0.02, 0.25, S - 0.12); poly(g, d, -0.05, S - 0.16, -0.22, S - 0.22, -0.06, S - 0.06); poly(g, pale(c, 0.1), 0.18, S - 0.18, 0.28, S - 0.1, 0.19, S - 0.08); });
    for (const x of [0.1, 0.2]) { ell(g, x, S - 0.175, 0.03, 0.022, '#2a1410'); ell(g, x + 0.003, S - 0.175, 0.02, 0.014, '#ff8a3c'); } line(g, dark(c, 0.6), 0.035, 0.04, S - 0.225, 0.15, S - 0.195, 0.26, S - 0.225); line(g, '#2a1410', 0.028, 0.08, S - 0.035, 0.25, S - 0.035); for (const x of [0.1, 0.23]) part(() => poly(g, '#f3e6c3', x - 0.02, S - 0.03, x + 0.02, S - 0.03, x + (x < 0.2 ? -0.01 : 0.012), S - 0.12));
    if (!hatOn(g, a, 0.07, S - 0.2, 0.95)) part(() => { curve(g, IRON[1], -0.11, S - 0.16, -0.13, S - 0.4, 0.07, S - 0.39, 0.27, S - 0.38, 0.25, S - 0.2, 0.07, S - 0.25, -0.11, S - 0.16); line(g, IRON[0], 0.018, -0.02, S - 0.33, 0.07, S - 0.36, 0.17, S - 0.33); for (const k of [-1, 1]) bend(g, BONE, 0.045, 0.07 + k * 0.15, S - 0.29, 0.07 + k * 0.3, S - 0.32, 0.07 + k * 0.28, S - 0.5); });
    limb(g, 0.18, S + 0.1, turn ?? (a.sack ? 0.7 : 0.85 + step * 0.3), c, 0.135, 0.44, () => { line(g, '#4a2f1e', 0.06, -0.24, 0, 0.5, 0); for (const k of [-1, 1]) { curve(g, IRON[k < 0 ? 1 : 2], 0.3, 0, 0.26, k * 0.12, 0.2, k * 0.26, 0.4, k * 0.34, 0.6, k * 0.24, 0.5, k * 0.12, 0.47, 0); bend(g, IRON[0], 0.022, 0.21, k * 0.26, 0.4, k * 0.33, 0.59, k * 0.24); } line(g, '#2f2019', 0.07, 0.34, 0, 0.44, 0); }, '#4b3425');
  },
  // As big as a house, bent under its own weight, with a tree for a club.
  troll(g, a, step, turn) {
    const c = ['#76806c', '#7c7565'][a.id % 2], d = dark(c, 0.42), moss = '#5f7a38'; g.translate(0, -Math.abs(step) * 0.04);
    limb(g, -0.34, -1.5, 1.35 - step * 0.25, d, 0.26, 0.98);
    for (const k of [-1, 1]) part(() => { const f = step * k * 0.2, x = k * 0.24 - 0.04, q = k < 0 ? d : dark(c, 0.12); line(g, q, 0.32, x, -0.72, x + f * 0.5 + 0.04, -0.42); line(g, q, 0.28, x + f * 0.6 + 0.02, -0.36, x + f, -0.14); curve(g, q, x + f - 0.17, 0.01, x + f - 0.18, -0.2, x + f + 0.05, -0.2, x + f + 0.3, -0.14, x + f + 0.27, 0.01); for (const u of [0.12, 0.19, 0.25]) ell(g, x + f + u, -0.03, 0.03, 0.03, '#c9bd98'); });
    part(() => {
      curve(g, c, -0.5, -1.3, -0.52, -1.9, 0, -1.96, 0.44, -1.94, 0.5, -1.4, 0.56, -0.9, 0.3, -0.66, 0, -0.52, -0.36, -0.66, -0.58, -0.9, -0.5, -1.3);
      curve(g, pale(c, 0.22), 0.02, -0.72, -0.02, -1.4, 0.26, -1.46, 0.48, -1.36, 0.44, -0.94, 0.3, -0.7, 0.02, -0.72); curve(g, d, -0.48, -1.0, -0.4, -0.7, -0.1, -0.64, -0.36, -0.62, -0.5, -0.86); for (const [x, y, z] of [[-0.3, -1.66, 0.13], [-0.4, -1.4, 0.1], [-0.12, -1.84, 0.14], [-0.34, -1.16, 0.07]]) ell(g, x, y, z, z * 0.6, moss, -0.5);
      curve(g, '#5b4632', -0.42, -0.84, 0, -0.68, 0.42, -0.84, 0.44, -0.6, 0.36, -0.46, 0.2, -0.56, 0.12, -0.38, -0.02, -0.52, -0.16, -0.4, -0.26, -0.54, -0.4, -0.46, -0.44, -0.66, -0.42, -0.84); line(g, '#2f2019', 0.06, -0.42, -0.84, 0, -0.71, 0.42, -0.84); for (const x of [-0.18, 0.1]) { ell(g, x, -0.7, 0.065, 0.065, BONE); for (const k of [-1, 1]) ell(g, x + k * 0.024, -0.71, 0.014, 0.018, INK); }
    });
    for (let n = 0; n < 12; n++) { const x = -0.4 + (n % 4) * 0.13, y = -1.6 + Math.floor(n / 4) * 0.22; ell(g, x, y, 0.03, 0.022, n % 2 ? '#4a5244' : '#929a84'); }
    part(() => {   // the head hangs forward, below the shoulders
      poly(g, d, 0.1, -1.72, -0.16, -1.94, 0.12, -1.56); ell(g, 0.36, -1.66, 0.29, 0.26, c); curve(g, c, 0.14, -1.6, 0.16, -1.32, 0.42, -1.32, 0.72, -1.34, 0.66, -1.62);
      curve(g, dark(c, 0.15), 0.42, -1.76, 0.72, -1.78, 0.78, -1.58, 0.72, -1.44, 0.54, -1.5, 0.46, -1.54, 0.42, -1.76); ell(g, 0.68, -1.53, 0.026, 0.018, INK); curve(g, moss, 0.08, -1.76, 0.12, -1.98, 0.34, -1.96, 0.56, -1.96, 0.6, -1.8, 0.44, -1.88, 0.36, -1.82, 0.24, -1.88, 0.18, -1.72, 0.12, -1.74, 0.08, -1.76);
    });
    for (const x of [0.34, 0.54]) { ell(g, x, -1.7, 0.052, 0.04, INK); ell(g, x + 0.005, -1.7, 0.032, 0.026, '#ffd24a'); ell(g, x + 0.012, -1.7, 0.011, 0.018, INK); } line(g, dark(c, 0.6), 0.05, 0.24, -1.76, 0.42, -1.74, 0.64, -1.77); line(g, '#2a1512', 0.035, 0.26, -1.42, 0.46, -1.39, 0.64, -1.44); for (const [x, h] of [[0.32, 0.12], [0.44, 0.07], [0.56, 0.13]]) part(() => poly(g, '#efe2bb', x - 0.03, -1.4, x + 0.03, -1.4, x, -1.4 - h));
    if (a.hat) hatOn(g, a, 0.34, -1.74, 1.3);
    limb(g, 0.34, -1.42, turn ?? 0.95 + step * 0.2, c, 0.27, 0.86, () => { line(g, '#4a3222', 0.11, -0.3, 0, 0.3, 0); curve(g, '#5f422a', 0.16, -0.07, 0.6, -0.2, 0.98, -0.2, 1.12, 0, 0.98, 0.2, 0.6, 0.2, 0.16, 0.07); for (const [x, y] of [[0.5, -0.05], [0.78, 0.07]]) { ell(g, x, y, 0.05, 0.035, '#3a2618'); } line(g, '#8d6238', 0.03, 0.3, -0.08, 0.9, -0.14); for (const [x, y] of [[0.62, -0.17], [0.86, -0.19], [0.74, 0.18], [0.96, 0.17]]) poly(g, IRON[1], x - 0.04, y, x + 0.02, y * 1.8, x + 0.05, y); });
  },
  dragon(g, a, step, turn, t) {
    const c = '#a8291d', d = '#5f1216', b = '#e2b25a', skin = '#7d1c20', flap = a.dead ? 0.5 : Math.sin(t) * (a.foe ? 0.22 : 0.07), breath = a.foe && turn !== null && turn > -0.6;
    const wing = (x, y, k, web, arm) => part(() => { const u = flap; curve(g, web, x, y, x - 0.1 * k, y - 0.9 * k, x - 0.35 * k, y - (1.5 + u) * k, x - 0.62 * k, y - (1.2 + u) * k, x - 1.15 * k, y - (1.35 + u * 0.8) * k, x - 1.15 * k, y - (0.95 + u * 0.7) * k, x - 1.68 * k, y - (0.8 + u * 0.5) * k, x - 1.35 * k, y - (0.55 + u * 0.3) * k, x - 1.62 * k, y - 0.18 * k, x - 0.9 * k, y - 0.3 * k, x - 0.3 * k, y + 0.12, x - 0.1 * k, y + 0.1, x, y); for (const [p, q] of [[-0.35, -1.5 - u], [-1.15, -1.35 - u * 0.8], [-1.68, -0.8 - u * 0.5], [-1.62, -0.18]]) bend(g, arm, 0.045 * k, x - 0.05, y - 0.05, x + p * k * 0.55, y + q * k * 0.75, x + p * k, y + q * k); poly(g, BONE, x - 0.4 * k, y - (1.46 + u) * k, x - 0.33 * k, y - (1.68 + u) * k, x - 0.28 * k, y - (1.46 + u) * k); });
    wing(0.32, -1.2, 1.05, dark(skin, 0.35), d);
    part(() => { taper(g, c, 0.3, 0.05, (q) => [-0.75 - 1.5 * q, -0.68 + 0.72 * q - Math.sin(q * 3.1) * 0.28 + Math.sin(t + q * 3) * 0.04 * q - q * q * 0.18], 22); poly(g, d, -2.2, -0.16, -2.5, -0.38, -2.46, -0.02, -2.24, -0.06); });
    for (const [x, o] of [[-0.42, 1], [0.52, -1]]) part(() => { const f = step * o * 0.12; line(g, d, 0.24, x, -0.6, x + f * 0.5 + 0.06, -0.32, x + f, -0.1); line(g, d, 0.14, x + f, -0.06, x + f + 0.16, -0.04); });
    part(() => { taper(g, c, 0.34, 0.17, (q) => [0.52 + 0.75 * q + Math.sin(q * 3.1) * 0.16, -1.0 - 1.02 * q], 16); });
    part(() => { ell(g, -0.08, -0.84, 0.92, 0.5, c, -0.08); }); part(() => { curve(g, b, -0.6, -0.5, 0, -0.32, 0.5, -0.5, 0.86, -0.7, 0.98, -1.2, 1.16, -1.4, 1.26, -1.78, 1.5, -1.5, 1.14, -1.02, 0.92, -0.52, 0.5, -0.36, 0, -0.24, -0.6, -0.5); });
    for (let n = 0; n < 9; n++) { const q = n / 8, x = -0.42 + q * 1.2 + (q > 0.7 ? (q - 0.7) * 1.4 : 0), y = -0.36 - (q > 0.55 ? (q - 0.55) * 1.5 : 0); line(g, '#a87a34', 0.016, x, y, x + 0.09, y - 0.1 - q * 0.05); }
    for (let n = 0; n < 26; n++) { const x = -0.76 + (n % 9) * 0.15, y = -1.06 + Math.floor(n / 9) * 0.17; g.strokeStyle = n % 2 ? '#d8573a99' : '#5f121699'; g.lineWidth = 0.022; g.beginPath(); g.arc(x, y, 0.06, 0.3, 2.8); g.stroke(); }
    for (let n = 0; n < 9; n++) { const x = -1.1 + n * 0.2, y = n < 2 ? -0.98 - n * 0.14 : -1.24 - Math.sin((n - 2) * 0.5) * 0.08; if (n < 7) part(() => poly(g, d, x - 0.07, y + 0.08, x - 0.07, y - 0.13, x + 0.08, y + 0.05)); } for (let n = 0; n < 5; n++) { const q = 0.25 + n * 0.17, x = 0.52 + 0.75 * q + Math.sin(q * 3.1) * 0.16 - 0.26, y = -1.0 - 1.02 * q; part(() => poly(g, d, x + 0.07, y + 0.1, x - 0.12, y - 0.02, x + 0.08, y - 0.06)); }
    for (const [x, o] of [[-0.62, -1], [0.34, 1]]) part(() => { const f = step * o * 0.12; ell(g, x + 0.04, -0.62, 0.27, 0.3, dark(c, 0.08)); line(g, dark(c, 0.08), 0.25, x + 0.02, -0.52, x + f * 0.5 + 0.1, -0.3, x + f + 0.02, -0.1); line(g, dark(c, 0.08), 0.16, x + f + 0.02, -0.06, x + f + 0.2, -0.04); for (const u of [0.14, 0.22, 0.29]) poly(g, BONE, x + f + u - 0.03, -0.08, x + f + u + 0.06, 0.01, x + f + u - 0.03, 0.02); });
    if (breath) { for (const [k, q] of [[1, '#c4371a'], [0.74, '#f07a1c'], [0.48, '#ffc93c'], [0.24, '#fff3c0']]) curve(g, q, 1.72, -1.96, 2.1 + 0.2 * k, -1.94 - 0.34 * k, 2.2 + 0.7 * k, -1.62 - 0.1 * k, 2.36 + 0.5 * k, -1.42 + 0.2 * k, 2.1 + 0.34 * k, -1.36 + 0.24 * k, 1.9, -1.6 + 0.12 * k, 1.72, -1.96); }
    part(() => { for (const k of [0, 1]) bend(g, k ? BONE : dark(BONE, 0.3), 0.075, 1.18 + k * 0.1, -2.18, 0.98 + k * 0.1, -2.3, 0.74 + k * 0.16, -2.56); });
    part(() => { if (a.foe && !a.dead) curve(g, dark(c, 0.2), 1.24, -1.92, 1.4, -1.72, 1.76, -1.72, 1.6, -1.86, 1.3, -1.98); curve(g, c, 1.02, -2.02, 1.06, -2.3, 1.34, -2.26, 1.56, -2.26, 1.72, -2.12, 1.96, -2.08, 1.94, -1.94, 1.7, -1.88, 1.44, -1.9, 1.2, -1.82, 1.02, -2.02); poly(g, d, 1.1, -1.98, 0.88, -1.92, 1.12, -1.84); poly(g, d, 1.14, -2.14, 0.9, -2.14, 1.12, -2.02); });
    for (const x of [1.54, 1.66, 1.78, 1.88]) poly(g, '#f6ecd0', x - 0.025, -1.92, x + 0.025, -1.93, x, -1.83); ell(g, 1.88, -2.03, 0.024, 0.018, INK); if (a.dead) line(g, INK, 0.026, 1.36, -2.12, 1.48, -2.1); else { ell(g, 1.42, -2.12, 0.075, 0.055, '#ff9a1f55'); ell(g, 1.42, -2.12, 0.048, 0.038, '#ffd23f'); ell(g, 1.43, -2.12, 0.012, 0.034, INK); line(g, d, 0.04, 1.3, -2.2, 1.52, -2.15); }
    wing(0.14, -1.14, 1.12, skin, d);
  },
};
// How much room each needs around its feet, how wide it stands, and how high up its health is shown.
const ROOM = { kobold: [0.95, 1.6, 1.9, 1.75], skeleton: [1.1, 2.15, 2.3, 2.35], orc: [1.35, 2.6, 2.8, 2.8], troll: [2.2, 4, 4.4, 4.3], dragon: [2.8, 3.25, 5.9, 3.6] };
const STANDS = { kobold: 0.34, skeleton: 0.36, orc: 0.5, troll: 0.8, dragon: 1.5 };
export const TALL = { deer: 1.95, boar: 1.25, wolf: 1.35, bear: 1.55, warg: 1.75, goblin: 1.35, kobold: 1.3, skeleton: 1.55, orc: 1.85, troll: 2.3, dragon: 2.9 };
export const toils = (a) => a.job === 'farm' && a.t > 0;   // at a tree or a rock, for the larder
export function folkOf(a, run, beat, angle, strike, turn, px) {
  return picture(`${a.k} ${run} ${!!a.sack} ${a.k === 'dragon' ? 0 : a.id % 12} ${a.hat} ${!!a.dead} ${beat} ${a.foe || toils(a) ? strike : ''} ${!!a.foe}`, px, ROOM[a.k], (g) => {
    if (a.dead) { if (a.k === 'dragon') g.scale(1, 0.62); else { g.translate(0.95, -0.3); g.rotate(-1.5); g.scale(0.92, 0.92); } }
    FOLK[a.k](g, a, a.dead ? 0 : Math.sin(angle) * (run ? 1 : 0.25), a.dead ? null : turn, angle);
  }, { foot: a.dead ? [STANDS[a.k] * 1.4, 0.2] : [STANDS[a.k], Math.min(0.28, STANDS[a.k] * 0.3)] });
}

// ---- where they live. The chest stands in front, and a fire to the right of it, which draw.js lights.
const bones = (g, list) => { for (const [x, y, a] of list) { g.save(); g.translate(x, y); g.rotate(a); part(() => { line(g, BONE, 0.036, -0.13, 0, 0.13, 0); for (const u of [-0.14, 0.14]) { ell(g, u, -0.022, 0.03, 0.03, BONE); ell(g, u, 0.022, 0.03, 0.03, BONE); } }); g.restore(); } };
const skull = (g, x, y, k = 1) => { part(() => { ell(g, x, y, 0.11 * k, 0.1 * k, BONE); box(g, BONE, x - 0.055 * k, y + 0.04 * k, 0.11 * k, 0.08 * k); }); for (const q of [-1, 1]) ell(g, x + q * 0.04 * k, y + 0.01 * k, 0.026 * k, 0.032 * k, INK); };
const hearth = (g) => { for (let n = 0; n < 9; n++) { const t = n * 0.7, x = 0.95 + Math.cos(t) * 0.32, y = 0.5 + Math.sin(t) * 0.15; ell(g, x, y, 0.09, 0.065, INK); ell(g, x, y, 0.075, 0.05, n % 2 ? '#6d6772' : '#524d58'); } ell(g, 0.95, 0.49, 0.22, 0.09, '#150c0e'); line(g, '#4a2f1e', 0.07, 0.8, 0.54, 1.08, 0.44); line(g, '#3a2418', 0.07, 0.82, 0.44, 1.1, 0.53); };
const facets = (g, list) => { for (const [c, ...p] of list) poly(g, c, ...p); };
const mouth = (g, x, y, a, b) => curve(g, '#0b080f', x - a, y, x - a * 1.08, y - b * 0.95, x, y - b, x + a * 1.08, y - b * 0.95, x + a, y);

const DENS = {
  // A mine dug by small hands: props, planks, lanterns, and a cart of ore.
  kobold(g, r) {
    part(() => curve(g, '#6b5138', -2.3, 0, -1.9, -1.1, -0.9, -1.45, 0.1, -1.95, 1.0, -1.4, 2.0, -1.0, 2.3, 0)); curve(g, '#8a6a48', -1.9, -0.5, -1.4, -1.15, -0.6, -1.35, -0.1, -1.6, 0.5, -1.5, -0.4, -1.1, -1.9, -0.5); curve(g, '#5d7038', -1.5, -0.98, -0.8, -1.5, 0, -1.66, 0.8, -1.6, 1.5, -1.08, 0.8, -1.3, 0, -1.42, -0.8, -1.3, -1.5, -0.98);
    for (let n = 0; n < 34; n++) { const a = r(-0.25, -2.9), d = r(2, 0.9); ell(g, Math.cos(a) * d, -0.15 + Math.sin(a) * d * 0.7, r(0.1, 0.04), 0.035, n % 2 ? '#3a2a1c66' : '#a8875a66', r(3)); }
    mouth(g, 0, 0.06, 0.56, 0.92); for (const x of [-0.6, 0.6]) part(() => { poly(g, '#7d583a', x - 0.09, 0.08, x - 0.07, -0.92, x + 0.07, -0.92, x + 0.09, 0.08); line(g, '#a87e50', 0.02, x - 0.04, 0, x - 0.03, -0.86); }); part(() => { poly(g, '#8d6540', -0.84, -0.9, -0.8, -1.08, 0.82, -1.1, 0.84, -0.9); line(g, '#c29a64', 0.022, -0.76, -1.03, 0.76, -1.05); });
    skull(g, 0, -1.12, 0.9); for (const x of [-0.62, 0.62]) { part(() => { line(g, IRON[2], 0.022, x, -0.86, x, -0.72); box(g, '#ffc93c', x - 0.055, -0.72, 0.11, 0.14); line(g, IRON[2], 0.025, x - 0.07, -0.72, x + 0.07, -0.72); line(g, IRON[2], 0.025, x - 0.07, -0.57, x + 0.07, -0.57); }); }
    for (const x of [-0.3, 0.3]) line(g, IRON[2], 0.035, x * 0.7, -0.1, x * 1.6, 0.86); for (const y of [0.1, 0.36, 0.64]) line(g, '#5c3d28', 0.055, -0.42 - y * 0.2, y, 0.42 + y * 0.2, y);
    part(() => { poly(g, '#6d472d', -2.05, 0.1, -1.95, 0.5, -1.25, 0.5, -1.15, 0.1); for (const x of [-1.85, -1.35]) { ell(g, x, 0.55, 0.12, 0.12, IRON[2]); ell(g, x, 0.55, 0.045, 0.045, IRON[0]); } line(g, IRON[1], 0.035, -2.03, 0.18, -1.17, 0.18); }); for (const [x, y, c] of [[-1.9, 0.06, '#d98a4a'], [-1.68, 0, '#8f8b84'], [-1.44, 0.04, '#e8c56a'], [-1.28, 0.08, '#8f8b84'], [-1.56, 0.1, '#d98a4a']]) part(() => poly(g, c, x - 0.13, y + 0.06, x - 0.08, y - 0.09, x + 0.04, y - 0.12, x + 0.13, y, x + 0.09, y + 0.08));
    for (const [x, y] of [[1.7, 0.3], [1.95, 0.42], [1.5, 0.12], [1.82, 0.14]]) part(() => { poly(g, '#6d6772', x - 0.14, y + 0.08, x - 0.09, y - 0.09, x + 0.05, y - 0.12, x + 0.14, y + 0.06); }); for (const [x, y] of [[-0.95, 0.44], [2.2, 0.2], [-2.35, 0.2]]) { part(() => box(g, '#efe3c4', x - 0.03, y - 0.14, 0.06, 0.16)); ell(g, x, y - 0.2, 0.05, 0.08, '#ff9a1f'); ell(g, x, y - 0.18, 0.024, 0.04, '#fff3c0'); }
  },
  // An old king under a green mound, and nobody who came to rob him left again.
  skeleton(g, r) {
    part(() => curve(g, '#4c5f3f', -2.6, 0, -2.2, -1.5, 0, -1.9, 2.2, -1.5, 2.6, 0)); curve(g, '#66794e', -2.2, -0.5, -1.7, -1.3, -0.4, -1.6, 0.4, -1.7, 1, -1.5, -0.6, -1.25, -2.2, -0.5); curve(g, '#34452f', 0.9, -1.42, 2.1, -1.1, 2.45, -0.05, 1.6, 0, 1.7, -0.8, 0.9, -1.42);
    for (let n = 0; n < 46; n++) { const a = r(-0.2, -2.95), d = r(2.3, 1); const x = Math.cos(a) * d, y = -0.05 + Math.sin(a) * d * 0.72; line(g, n % 2 ? '#8da05e99' : '#28382699', 0.02, x, y, x + 0.03, y - 0.09); }
    mouth(g, 0, 0.08, 0.5, 1.02); ell(g, 0, -0.32, 0.34, 0.4, '#1d5a5633'); ell(g, 0, -0.2, 0.2, 0.26, '#4fc4b444');
    const slab = (c, ...p) => part(() => poly(g, c, ...p)); slab('#8a8a8c', -0.92, 0.1, -0.86, -1.02, -0.56, -1.06, -0.5, 0.1); slab('#6d6d74', 0.5, 0.1, 0.55, -1.04, 0.86, -1.0, 0.94, 0.1); slab('#a2a19c', -1.12, -1.0, -1.02, -1.34, 0.4, -1.42, 1.1, -1.32, 1.14, -1.0); facets(g, [['#7b7a7c', -1.1, -1.02, 1.12, -1.02, 1.1, -1.12, -1.08, -1.12]]);
    g.strokeStyle = '#7fe8d8aa'; g.lineWidth = 0.025; for (const x of [-0.6, -0.2, 0.2, 0.6]) { g.beginPath(); g.moveTo(x, -1.16); g.lineTo(x, -1.3); g.lineTo(x + 0.08, -1.24); g.moveTo(x, -1.22); g.lineTo(x + 0.07, -1.18); g.stroke(); }
    const stone = (x, y, h, k) => part(() => { poly(g, '#77777e', x - 0.17, y + 0.04, x - 0.15 + k, y - h * 0.9, x + 0.02 + k, y - h, x + 0.15 + k, y - h * 0.82, x + 0.18, y + 0.04); poly(g, '#98979a', x - 0.15, y + 0.02, x - 0.13 + k, y - h * 0.88, x + 0.02 + k, y - h * 0.96, x, y); }); for (const [x, y, h, k] of [[-2.6, 0.2, 0.95, -0.05], [-2.05, 0.42, 0.7, 0.05], [2.65, 0.18, 1.0, 0.06], [2.2, 0.4, 0.6, -0.08]]) stone(x, y, h, k);
    for (const [x, y, k] of [[-1.35, 0.42, 0.08], [1.72, 0.24, -0.1]]) part(() => { g.save(); g.translate(x, y); g.rotate(k); line(g, '#5c4a38', 0.07, 0, 0, 0, -0.62); line(g, '#5c4a38', 0.07, -0.2, -0.42, 0.2, -0.42); g.restore(); }); skull(g, -0.78, 0.36, 1.05); bones(g, [[-0.5, 0.52, 0.3], [1.5, 0.66, -0.4], [-1.75, 0.72, 0.8], [0.5, 0.86, 0.2]]);
  },
  // Sharpened trunks, iron, and red cloth: a camp that is meant to be seen.
  orc(g, r) {
    const trunk = (x, y, h, c = '#6b4a30') => part(() => { poly(g, c, x - 0.12, y + 0.04, x - 0.12, y - h, x, y - h - 0.28, x + 0.12, y - h, x + 0.12, y + 0.04); poly(g, pale(c, 0.2), x - 0.1, y + 0.02, x - 0.1, y - h, x, y - h - 0.24, x - 0.02, y); });
    const tent = (x, y, k, c) => { part(() => curve(g, fade(g, x - 0.9 * k, 0, x + 0.9 * k, 0, pale(c, 0.25), c, dark(c, 0.55)), x - 0.95 * k, y, x - 0.4 * k, y - 0.6 * k, x, y - 1.5 * k, x + 0.4 * k, y - 0.6 * k, x + 0.95 * k, y, x, y + 0.14, x - 0.95 * k, y)); for (const s of [-1, 1]) line(g, '#4a2f1e', 0.05, x, y - 1.42 * k, x + s * 0.16, y - 1.72 * k); curve(g, '#0b080f', x - 0.24 * k, y + 0.05, x - 0.1 * k, y - 0.5 * k, x, y - 0.85 * k, x + 0.12 * k, y - 0.5 * k, x + 0.28 * k, y + 0.05); for (const u of [0.4, 0.62]) bend(g, dark(c, 0.5), 0.03, x - 0.86 * k * u - 0.1, y - 0.75 * k * (1 - u), x, y - 0.5 * k, x + 0.86 * k * u + 0.1, y - 0.75 * k * (1 - u)); };
    for (let n = 0; n < 15; n++) { const q = n / 14, x = -2.5 + q * 5; if (Math.abs(x) > 0.6) trunk(x, -0.75 - Math.sin(q * 3.14) * 0.42, 0.95 + r(0.18), n % 2 ? '#6b4a30' : '#5c3f29'); } for (const s of [-1, 1]) line(g, '#8a6a3a', 0.05, s * 2.5, -1.35, s * 0.8, -1.72);
    for (const x of [-0.7, 0.7]) { trunk(x, -0.92, 1.45, '#54371f'); } part(() => { poly(g, '#5c3f29', -0.95, -2.12, -0.92, -2.32, 0.92, -2.32, 0.95, -2.12); }); skull(g, 0, -2.28, 1.9); for (const k of [-1, 1]) part(() => bend(g, BONE, 0.1, k * 0.22, -2.32, k * 0.62, -2.34, k * 0.66, -2.82));
    tent(-1.6, 0.12, 1.02, '#7a5638'); tent(1.78, 0.06, 0.92, '#6b3f2c');
    for (const x of [-0.72, 0.72]) part(() => { poly(g, '#8c1f19', x - 0.2, -2.05, x + 0.2, -2.05, x + 0.18, -1.02, x + 0.06, -1.16, x - 0.04, -0.98, x - 0.18, -1.14); }); for (const x of [-0.72, 0.72]) { line(g, '#1b1418', 0.05, x - 0.1, -1.78, x, -1.5, x + 0.1, -1.78); line(g, '#1b1418', 0.04, x, -1.86, x, -1.36); }
    part(() => { line(g, '#4a2f1e', 0.06, -0.86, 0.52, -0.62, -0.42); line(g, '#4a2f1e', 0.06, -0.52, 0.52, -0.78, -0.42); line(g, '#4a2f1e', 0.05, -0.9, 0.1, -0.5, 0.1); }); for (const [x, k] of [[-0.8, -0.16], [-0.6, 0.12]]) part(() => { line(g, IRON[1], 0.05, x, -0.34, x + k, 0.4); poly(g, IRON[0], x - 0.09, -0.28, x + 0.01, -0.56, x + 0.09, -0.28); }); bones(g, [[-1.5, 0.66, 0.4], [1.95, 0.6, -0.3], [0.45, 0.9, -0.5]]);
  },
  // Boulders leaned together, and a pot that is large enough for a settler.
  troll(g, r) {
    const rock = (x, y, a, b, c) => { part(() => curve(g, c, x - a, y, x - a * 1.05, y - b * 0.9, x - a * 0.2, y - b, x + a * 0.9, y - b, x + a, y, x, y + 0.12, x - a, y)); curve(g, pale(c, 0.2), x - a * 0.82, y - b * 0.35, x - a * 0.7, y - b * 0.88, x - a * 0.1, y - b * 0.88, x - a * 0.2, y - b * 0.5, x - a * 0.82, y - b * 0.35); for (let n = 0; n < 7; n++) ell(g, x + r(a * 0.6, -a * 0.6), y - r(b * 0.85, b * 0.3), r(0.12, 0.05), 0.035, n % 2 ? '#6d8a4099' : '#2a262f55'); curve(g, '#5f7a38', x - a * 0.62, y - b * 0.86, x - a * 0.2, y - b * 1.1, x + a * 0.5, y - b * 0.93, x + a * 0.1, y - b * 0.82, x - a * 0.62, y - b * 0.86); };
    rock(-0.2, -0.5, 1.7, 2.1, '#5c5a60'); rock(-1.75, 0.02, 0.85, 1.5, '#6b686c'); rock(1.6, 0, 0.95, 1.75, '#625f66'); mouth(g, 0, 0.06, 0.82, 1.4); curve(g, '#1d1720', -0.62, 0, -0.62, -0.95, 0, -1.02, 0.62, -0.95, 0.62, 0); part(() => { curve(g, '#7a777c', -1.35, -1.25, -0.8, -1.8, 0, -1.86, 0.9, -1.8, 1.35, -1.2, 0.7, -1.42, 0, -1.4, -0.7, -1.42, -1.35, -1.25); }); curve(g, '#5f7a38', -1.0, -1.55, -0.3, -1.95, 0.5, -1.84, 0, -1.68, -1.0, -1.55);
    for (let n = 0; n < 9; n++) { const x = -0.95 + n * 0.24; bend(g, n % 2 ? '#4f6a30' : '#6d8a40', 0.03, x, -1.42 + (n % 3) * 0.04, x + 0.03, -1.2, x - 0.02, -1.0 + (n % 4) * 0.08); }
    part(() => { for (const x of [-1.8, -1.0]) line(g, '#4a2f1e', 0.06, x, 0.62, -1.4, -0.62); line(g, IRON[2], 0.03, -1.4, -0.6, -1.4, -0.1); }); part(() => { curve(g, '#2c2a31', -1.82, 0.02, -1.9, 0.56, -1.4, 0.56, -0.9, 0.56, -0.98, 0.02); ell(g, -1.4, 0.02, 0.43, 0.12, '#45424c'); ell(g, -1.4, 0.03, 0.36, 0.085, '#5f7a2c'); }); for (const [x, y] of [[-1.55, 0.02], [-1.3, 0.04], [-1.42, 0]]) ell(g, x, y, 0.045, 0.03, '#a8bf5a'); part(() => line(g, BONE, 0.05, -1.24, 0.02, -1.06, -0.32));
    for (const [x, y] of [[-1.7, 0.62], [-1.4, 0.68], [-1.1, 0.62]]) ell(g, x, y, 0.09, 0.05, '#c4491f'); skull(g, 1.55, 0.5, 1.1); skull(g, 1.84, 0.62, 0.9); bones(g, [[-0.62, 0.82, 0.5], [2.1, 0.4, 0.2], [0.45, 0.92, -0.4], [1.35, 0.8, -0.2]]);
  },
  // Black rock, burnt trees, and gold that runs out of the door.
  dragon(g, r) {
    const lump = (c, ...p) => part(() => poly(g, c, ...p)); g.scale(1.18, 1.18);
    lump('#2f2a33', -2.5, 0, -2.3, -1.1, -1.7, -1.9, -1.1, -2.1, -0.7, -2.95, 0, -2.6, 0.5, -3.1, 1.1, -2.2, 1.8, -1.8, 2.3, -0.9, 2.5, 0);
    facets(g, [['#4b444f', -2.3, -1.1, -1.7, -1.9, -1.3, -1.2, -1.9, -0.5], ['#5b535c', -1.7, -1.9, -1.1, -2.1, -0.7, -2.95, -0.5, -2.0, -1.3, -1.2], ['#443d48', -0.5, -2.0, 0, -2.6, 0.4, -2.0, 0, -1.7], ['#3a343e', 0.5, -3.1, 1.1, -2.2, 0.8, -1.7, 0.4, -2.0], ['#262129', 1.1, -2.2, 1.8, -1.8, 2.3, -0.9, 1.6, -0.9, 0.8, -1.7], ['#1f1b22', 1.6, -0.9, 2.3, -0.9, 2.5, 0, 1.5, 0]]);
    for (const [x, y, u, v, p, q] of [[-1.5, -0.5, -1.7, -1.0, -1.35, -1.5], [1.4, -0.4, 1.7, -0.9, 1.4, -1.5], [-0.3, -1.9, -0.1, -2.2, -0.25, -2.5]]) { bend(g, '#c4371a', 0.06, x, y, u, v, p, q); bend(g, '#ffb03c', 0.022, x, y, u, v, p, q); }
    mouth(g, 0, 0.08, 1.05, 1.7); ell(g, 0, -0.42, 0.82, 0.86, '#8c2a1444'); ell(g, 0, -0.25, 0.6, 0.62, '#e0641f55'); ell(g, 0, -0.1, 0.4, 0.36, '#ffc04d55'); for (let n = 0; n < 9; n++) { const x = -0.86 + n * 0.215; part(() => poly(g, '#443d48', x - 0.1, -1.4 + Math.abs(x) * 0.42, x + 0.1, -1.4 + Math.abs(x) * 0.42, x, -1.08 + Math.abs(x) * 0.42 + (n % 2) * 0.1)); }
    part(() => { curve(g, '#8a5a14', -1.0, 0.16, -0.7, -0.42, -0.1, -0.36, 0.5, -0.44, 0.95, 0.16, 0, 0.42, -1.0, 0.16); }); for (let n = 0; n < 60; n++) { const x = r(0.85, -0.9), y = 0.2 - r(0.5) * (1 - Math.abs(x) * 0.8); ell(g, x, y, 0.065, 0.036, '#6b3d10'); ell(g, x, y - 0.008, 0.056, 0.029, n % 3 ? '#f0b02c' : '#ffe07a'); } for (const [x, y, c] of [[-0.5, -0.12, '#c3281b'], [0.42, -0.14, '#2f8c5a'], [-0.1, -0.22, '#2f58b8']]) part(() => poly(g, c, x - 0.05, y, x, y - 0.07, x + 0.05, y, x, y + 0.06));
    for (const [x, y, k] of [[-2.35, 0.2, 1], [2.4, 0.16, -1]]) part(() => { line(g, '#1f181a', 0.11, x, y, x + k * 0.06, y - 0.7, x - k * 0.02, y - 1.35); line(g, '#1f181a', 0.06, x + k * 0.05, y - 0.7, x + k * 0.36, y - 1.1); line(g, '#1f181a', 0.05, x + k * 0.03, y - 0.95, x - k * 0.26, y - 1.3); }); skull(g, -1.5, 0.42, 1.25); skull(g, 1.72, 0.4, 1.05); bones(g, [[-1.2, 0.62, 0.3], [1.45, 0.62, -0.5], [-1.85, 0.55, 0.9]]);
  },
};
const SPAN = { dragon: [3.4, 3.9, 6.8, 5.2] };
export const denOf = (race, full, px) => picture(`den ${race} ${full}`, px, SPAN[race] ?? [3, 3.2, 6, 4.7], (g) => { g.save(); DENS[race](g, dice(race.length * 7)); g.restore(); hearth(g); g.save(); g.translate(0, 0.3); g.scale(1.05, 1.05); chest(g, full); g.restore(); }, { foot: [2.7, 0.85, 0, 0.05] });
// The yard of a tower that nobody lives at: a cold hearth, and an old chest.
export const yardOf = (full, px) => picture(`yard ${full}`, px, [2.4, 1.4, 4.8, 2.6], (g) => { hearth(g); for (const [x, y, k] of [[-1.5, 0.3, 1], [1.8, 0.5, 0.8], [-1.9, 0.7, 0.6]]) part(() => poly(g, '#7d7a80', x - 0.17 * k, y + 0.1 * k, x - 0.1 * k, y - 0.1 * k, x + 0.06 * k, y - 0.13 * k, x + 0.17 * k, y + 0.07 * k)); g.save(); g.translate(0, 0.3); g.scale(1.05, 1.05); chest(g, full); g.restore(); }, { foot: [0.9, 0.3, 0, 0.3] });
// The colour of the fire in front of each, and of the light it gives.
export const colours = { goblin: '#56703a', kobold: '#a3542f', skeleton: '#3c5a66', orc: '#a8221b', troll: '#4f6640', dragon: '#6f1420' };   // and what they hang from their tower
// The towers themselves: what crowns each, and how far behind the yard it stands.
export const kindOfTower = (c) => (/Needle|Spire|Watch|watch/.test(c.name) ? 'spire' : /Lantern|Beacon|candle|Tower/.test(c.name) ? 'beacon' : /Broken|Owl|Blind/.test(c.name) ? 'broken' : 'horned');
export const TOWER_AT = -2.75;
export const GLOW = { goblin: 'fell', kobold: 'gold', skeleton: 'cold', orc: 'gold', troll: 'fell', dragon: 'gold' };
