// What grows and lies in the wild: trees, rocks, ore, herbs and fish. One unit is one tile, and
// the origin is where the thing meets the ground.
import { SIZE } from '../sim/data.js';
import { HILL } from '../sim/world.js';
import { bend, clamp, curve, dark, dice, ell, fade, hash, INK, line, pale, picture, poly, rim, CALM } from './paint.js';

// ---- trees, old ones: roots that grip the ground, a bent trunk with moss on it, and a crown in
// heaps, each dark below and light above, broken up by dabs of leaf that turn towards the sun.
const LEAF = {
  oak: ['#14251d', '#22402b', '#365c34', '#5a7d3c', '#93a04a'],
  elder: ['#10262a', '#1b423f', '#2c6150', '#4e8560', '#8fb06c'],
  silver: ['#2b3a3a', '#48605a', '#6f8a72', '#a0b088', '#d6d8a8'],
  ember: ['#3d1417', '#6e221b', '#a33d1c', '#d3722a', '#f2b44a'],
};
const lit = (tones, v) => tones[Math.floor(clamp(v, 0, 0.999) * tones.length)], part = (f) => rim(0.014, f);
function crown(g, tones, clumps, r, dabs, size) {
  clumps.sort((p, q) => q[1] - p[1] - (q[2] - p[2]));
  const mid = -1.55;
  const lumps = (x, y, a, k, c, seed) => { const q = dice(seed); g.fillStyle = c; g.beginPath(); for (let n = 0; n < 9; n++) { const t = n * 0.698 + q(0.4), d = a * q(0.66, 0.44), z = a * q(0.52, 0.36) * k, u = x + Math.cos(t) * d * k, v = y + Math.sin(t) * d * 0.8 * k; g.moveTo(u + z, v); g.ellipse(u, v, z, z * 0.85, 0, 0, 7); } g.moveTo(x + a * 0.7 * k, y); g.ellipse(x, y, a * 0.7 * k, a * 0.6 * k, 0, 0, 7); g.fill(); };
  for (const [n, [x, y, a]] of clumps.entries()) lumps(x, y + 0.03, a, 1.08, tones[0], n);
  for (const [n, [x, y, a]] of clumps.entries()) {   // each heap in front of the last, with the dark between them
    lumps(x + 0.02, y + 0.07, a, 1, tones[0], n); lumps(x - a * 0.03, y - a * 0.05, a, 0.92, tones[1], n); lumps(x - a * 0.18, y - a * 0.24, a, 0.6, tones[2], n + 9);
    const all = [];
    for (let n = 0; n < dabs * a * 1.1; n++) { const t = r(6.283), d = Math.sqrt(r()) * a * 1.12, u = Math.cos(t), v = Math.sin(t); all.push([x + u * d, y + v * d * 0.86, 0.5 - (u * 0.5 + v * 0.85) * (d / a) * 0.5 + r(0.13, -0.13) - Math.max(0, y - mid) * 0.22]); }
    all.sort((p, q) => p[2] - q[2]); for (const [u, v, l] of all) ell(g, u, v, size, size * 0.56, lit(tones, l), r(1.6, -1.6));
  }
}
const moss = (g, r, x, y, a, b, n) => { for (let k = 0; k < n; k++) ell(g, x + r(a, -a), y + r(b, -b), 0.034, 0.022, ['#33491f', '#4f6b2c', '#7b9040'][k % 3], r(3)); };
// A trunk along a bent line, thick below, with roots; `bark` runs from light to dark.
function trunk(g, r, bark, a, pts) {
  const n = 14, on = (t) => { const k = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), f = k - i, q = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; return [0, 1].map((j) => 0.5 * (2 * q[1][j] + (q[2][j] - q[0][j]) * f + (2 * q[0][j] - 5 * q[1][j] + 4 * q[2][j] - q[3][j]) * f * f + (3 * q[1][j] - q[0][j] - 3 * q[2][j] + q[3][j]) * f ** 3)); };
  for (const [x, y, w] of [[-3.4, 0.05, 0.62], [3.3, 0.06, 0.6], [-1.7, 0.11, 0.55], [1.5, 0.12, 0.55]]) part(() => poly(g, bark[x < 0 ? 1 : 2], -a * w * (x < 0 ? 1.4 : -0.2), -0.2, a * w * (x < 0 ? 0.2 : 1.4), -0.18, x * a * 0.55 + a * 0.2, y - 0.05, x * a, y + 0.01, x * a * 0.5 - a * 0.3, y));
  const edge = (side) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, [x, y] = on(t); return [x + side * a * (1.12 - t * 0.62 + 0.55 * (1 - t) ** 6), y]; });
  const L = edge(-1), R = edge(1); part(() => poly(g, bark[1], ...L.flat(), ...R.reverse().flat())); R.reverse();
  const strip = (u, v, c) => { const f = (k) => L.map((p, i) => [p[0] + (R[i][0] - p[0]) * k, p[1]]); poly(g, c, ...f(u).flat(), ...f(v).reverse().flat()); }; strip(0.03, 0.3, bark[0]); strip(0.66, 1, bark[2]); strip(0.86, 1, bark[3]);
  for (let k = 0; k < 11; k++) { const u = r(0.92, 0.08), i = Math.floor(r(n - 3)), q = (j) => [L[j][0] + (R[j][0] - L[j][0]) * (u + r(0.08, -0.08)), L[j][1]]; line(g, bark[3] + '99', 0.012, ...q(i), ...q(i + 1), ...q(i + 3)); }
  return on;
}
const BARK = { brown: ['#8a6848', '#644733', '#43302a', '#2a1e20'], grey: ['#8d8478', '#686059', '#474147', '#2c2932'], white: ['#ece6d4', '#c9c2b2', '#8f8a8c', '#5a5663'] };
const bough = (g, c, w, ...p) => part(() => { line(g, c, w, ...p.slice(0, 4)); line(g, c, w * 0.66, ...p.slice(2)); });
const TREES = {
  oak(g, r, tones = LEAF.oak) {
    const s = r() < 0.5 ? -1 : 1, on = trunk(g, r, BARK.brown, 0.15, [[0, 0.03], [s * 0.05, -0.4], [-s * 0.05, -0.8], [s * 0.03, -1.25]]), [x, y] = on(0.62);
    bough(g, '#4f392c', 0.1, x, y, x - 0.32, y - 0.3, x - 0.56, y - 0.38); bough(g, '#43302a', 0.09, x, y - 0.08, x + 0.32, y - 0.32, x + 0.52, y - 0.5);
    part(() => ell(g, on(0.4)[0] + 0.02, on(0.4)[1], 0.05, 0.075, '#1a1216')); moss(g, r, on(0.12)[0] - 0.08, -0.1, 0.12, 0.1, 22); moss(g, r, x - 0.06, y + 0.04, 0.05, 0.14, 10);
    crown(g, tones, [[-0.58, -1.2, 0.32], [0.58, -1.18, 0.31], [0.04, -1.24, 0.34], [-0.38, -1.58, 0.36], [0.4, -1.56, 0.36], [0.02, -1.92, 0.36]].map(([u, v, a]) => [u + r(0.07, -0.07), v + r(0.06, -0.06), a * r(1.1, 0.94)]), r, 210, 0.052);
  },
  elder(g, r) {   // tall and dark, with beards of moss
    const on = trunk(g, r, BARK.grey, 0.13, [[0, 0.03], [r(0.05, -0.05), -0.5], [r(0.04, -0.04), -1], [0, -1.6]]); moss(g, r, -0.08, -0.12, 0.1, 0.12, 20); const [x, y] = on(0.5); bough(g, '#474147', 0.075, x, y, x + 0.26, y - 0.26, x + 0.42, y - 0.32); bough(g, '#57504e', 0.075, x, y + 0.1, x - 0.28, y - 0.18, x - 0.42, y - 0.28);
    const c = [[-0.4, -1.12, 0.27], [0.42, -1.14, 0.27], [0, -1.3, 0.36], [-0.28, -1.62, 0.33], [0.29, -1.66, 0.32], [0.01, -2.06, 0.32]].map(([u, v, a]) => [u + r(0.05, -0.05), v, a * r(1.08, 0.94)]);
    crown(g, LEAF.elder, c, r, 215, 0.048);
    for (let n = 0; n < 9; n++) { const u = r(0.58, -0.58), v = -1.0 + Math.abs(u) * 0.06, l = r(0.3, 0.12); bend(g, n % 2 ? '#7f9a72' : '#4d7060', 0.026, u, v, u + 0.02, v + l * 0.6, u - 0.01, v + l); }
  },
  ember(g, r) { TREES.oak(g, r, LEAF.ember); },
  silver(g, r) {
    const lean = r(0.12, -0.12), on = trunk(g, r, BARK.white, 0.085, [[0, 0.03], [lean * 0.3, -0.6], [lean, -1.2], [lean * 1.1, -1.8]]);
    for (let n = 0; n < 10; n++) { const [x, y] = on(0.05 + n * 0.075), k = n % 2 ? -1 : 1; line(g, '#3b3742', 0.026, x + k * 0.06, y, x + k * 0.005, y + 0.012); }
    const [x, y] = on(0.52); bough(g, '#a8a29c', 0.05, x, y, x - 0.24, y - 0.24, x - 0.36, y - 0.34); bough(g, '#8f8a8c', 0.05, x, y + 0.08, x + 0.26, y - 0.18, x + 0.38, y - 0.24);
    crown(g, LEAF.silver, [[-0.34, -1.22, 0.23], [0.37, -1.18, 0.23], [0.02, -1.4, 0.29], [-0.24, -1.66, 0.26], [0.26, -1.7, 0.25], [0.02, -2.02, 0.26]].map(([u, v, a]) => [u + lean + r(0.05, -0.05), v, a * r(1.1, 0.94)]), r, 215, 0.042);
  },
  pine(g, r) {
    trunk(g, r, BARK.brown, 0.1, [[0, 0.03], [0.01, -0.4], [0, -0.8], [0, -1.6]]); moss(g, r, -0.06, -0.08, 0.1, 0.08, 14);
    const tones = r() < 0.5 ? ['#0e2025', '#173536', '#235044', '#3f7355', '#86a066'] : ['#13231c', '#20392a', '#315435', '#547841', '#96a24e'], rows = 7;
    for (let n = 0; n < rows; n++) {   // heavy boughs that hang, one skirt over the other
      const f = n / (rows - 1), wide = 0.72 - f * 0.54, y = -0.42 - f * 1.62, h = 0.6 - f * 0.12, teeth = 8 - Math.floor(f * 4), low = [];
      for (let k = 0; k <= teeth * 2; k++) { const u = k / (teeth * 2) * 2 - 1; low.push([u * wide * (k % 2 ? 0.94 : 1.03), y + (k % 2 ? -0.045 : 0.09) + Math.abs(u) * 0.03 + r(0.035, -0.035)]); }
      const all = low.flat(); poly(g, tones[0], ...low.map(([u, v]) => [u * 1.04, v + 0.07]).flat(), 0, y - h); poly(g, fade(g, -wide, 0, wide, 0, tones[2], tones[2], tones[1], tones[0]), ...all, wide * 0.3, y - h * 0.42, 0, y - h, -wide * 0.3, y - h * 0.42);
      for (let k = 0; k < 46 - f * 24; k++) { const u = r(1, -1), d = Math.sqrt(r()), x = u * wide * d * 0.94, v = y - h * (1 - d) + 0.02; bend(g, lit(tones, 0.66 - u * 0.4 - d * 0.16 + r(0.2, -0.18)), 0.026, x, v - 0.07, x + u * 0.03, v, x + u * 0.09, v + 0.05); }
    }
    bend(g, tones[3], 0.035, 0, -2.44, -0.01, -2.54, 0, -2.62);
  },
};
export function treeOf(w, i) {
  const h = hash(i), near = hash((i % SIZE >> 3) * 31 + (Math.floor(i / SIZE) >> 3) * 977 + 3) % 10, q = h % 100;
  if (q === 7) return 'ember';
  if (w.ground[i] === HILL) return q < 78 ? 'pine' : 'silver';
  return near < 3 ? (q < 80 ? 'pine' : 'silver') : near < 5 ? (q < 55 ? 'silver' : q < 80 ? 'elder' : 'oak') : q < 58 ? 'oak' : q < 84 ? 'elder' : 'pine';
}
const TREE = [1.2, 2.95, 2.4, 3.3];
const tree = (w, i, px) => { const k = treeOf(w, i), v = (hash(i) >>> 9) % 6; return picture(`tree ${k} ${v}`, px, TREE, (g) => { const z = 0.88 + v * 0.045; g.scale(z, z); TREES[k](g, dice(v * 17 + k.length * 101)); }, { foot: [0.62, 0.2], edge: 0.018 }); };
const stump = (i, px) => picture(`stump ${i % 4}`, px, [0.5, 0.6, 1, 0.85], (g) => {
  const r = dice(i % 4 + 60);
  for (const [x, y] of [[-0.36, 0.05], [0.34, 0.06], [0.1, 0.12]]) part(() => poly(g, '#4a352b', -0.1 + x * 0.3, -0.14, 0.1 + x * 0.3, -0.12, x, y, x * 0.5 - 0.05, y));
  part(() => curve(g, fade(g, -0.18, 0, 0.19, 0, '#8a6848', '#543b2d', '#2a1e20'), -0.21, 0.04, -0.13, -0.05, -0.16, -0.22, 0, -0.17, 0.16, -0.22, 0.13, -0.05, 0.22, 0.05, 0, 0.1, -0.21, 0.04));
  part(() => ell(g, 0, -0.22, 0.165, 0.075, '#6b4a33')); ell(g, 0, -0.225, 0.14, 0.06, '#b99264'); ell(g, 0.01, -0.223, 0.09, 0.038, '#97714a'); ell(g, 0.015, -0.222, 0.045, 0.018, '#b99264'); poly(g, '#d3ad7a', 0.08, -0.22, 0.12, -0.36, 0.155, -0.21);
  moss(g, r, -0.12, -0.02, 0.1, 0.06, 18); if (r() < 0.6) for (const [x, y, z] of [[0.17, -0.02, 1], [0.24, 0.02, 0.7]]) { part(() => ell(g, x, y, 0.07 * z, 0.035 * z, '#b5702f')); ell(g, x, y - 0.01, 0.045 * z, 0.016 * z, '#e8b56a'); }
}, { foot: [0.42, 0.15] });

// ---- rocks. A ring of points pulled up into facets, moss on the shoulders, and ore that grows
// out of them as crystals.
const STONES = { 2: ['#aaa59d', '#87827d', '#5f5b60', '#403c47'], 3: ['#a3978a', '#7f7469', '#5a5051', '#3d363d'], 4: ['#8f8c9a', '#6b6878', '#4a4757', '#332f40'], 8: ['#a89b82', '#7d705a', '#584c40', '#3c332f'], 9: ['#94a0b2', '#6a7588', '#485064', '#30354a'], 10: ['#a08670', '#77594a', '#523b36', '#38282b'], 11: ['#8580a8', '#5b5682', '#3f3a62', '#2a2648'] };
const ORE = { 3: ['#ffe2ad', '#f39a45', '#b5501d', '#6b2817'], 4: ['#cfe6f6', '#5f93bd', '#2f5880', '#1b2f50'], 8: ['#fdfbc4', '#cfcb62', '#86853a', '#4a4a22'], 9: ['#ffffff', '#e2ebf5', '#96a9c2', '#56657f'], 10: ['#fffbd0', '#ffd02e', '#c98a10', '#7a4a08'], 11: ['#f0ffff', '#5fe6ea', '#2193b4', '#155070'] };
function boulder(g, k, r, size) {
  const [top, left, right, deep] = STONES[k], p = [[-0.46, 0.06], [-0.44, -0.24], [-0.27, -0.52], [0.02, -0.68], [0.29, -0.54], [0.45, -0.22], [0.47, 0.07]].map(([x, y]) => [(x + r(0.06, -0.06)) * size, (y + (y > 0 ? 0 : r(0.07, -0.07))) * size]);
  const c = [[-0.18 * size, -0.34 * size], [0.14 * size, -0.37 * size], [-0.05 * size, 0.11 * size]], at = (...q) => q.flat(), foot = [0.12 * size, 0.13 * size];
  part(() => poly(g, deep, ...at(...p, foot, [-0.2 * size, 0.12 * size])));
  poly(g, fade(g, 0, -0.55 * size, 0, 0.1, left, dark(left, 0.3)), ...at(p[0], p[1], p[2], c[0], c[2], [-0.2 * size, 0.12 * size])); poly(g, fade(g, 0, -0.4 * size, 0, 0.1, pale(right, 0.14), dark(right, 0.2)), ...at(c[0], c[1], foot, c[2])); poly(g, fade(g, 0, -0.4 * size, 0, 0.1, right, deep), ...at(c[1], p[4], p[5], p[6], foot)); poly(g, fade(g, -0.2, 0, 0.2, 0, pale(top, 0.45), top), ...at(p[2], p[3], p[4], c[1], c[0]));
  line(g, '#ffe9b888', 0.016, ...at(p[2], c[0], c[2])); line(g, '#ffe9b855', 0.013, ...at(c[0], c[1], p[4])); line(g, '#0e082666', 0.014, ...at(c[1], foot));
  line(g, INK + '88', 0.015, r(-0.12, -0.34) * size, -0.34 * size, -0.22 * size, -0.2 * size, r(-0.14, -0.3) * size, -0.05 * size); line(g, INK + '66', 0.013, 0.02 * size, -0.3 * size, 0.06 * size, -0.16 * size, 0.0, -0.06 * size);
}
function shard(g, [hi, mid, lo, deep], x, y, h, lean) {
  const w = h * 0.24, X = x + lean * h, Y = y - h; part(() => poly(g, mid, x - w, y, x - w + lean * h * 0.72, y - h * 0.72, X, Y, x + w + lean * h * 0.68, y - h * 0.66, x + w, y + 0.01, x, y + w * 0.5));
  poly(g, hi, x - w, y, x - w + lean * h * 0.72, y - h * 0.72, X, Y, x - w * 0.1 + lean * h * 0.6, y - h * 0.6, x - w * 0.15, y + w * 0.4); poly(g, lo, x + w * 0.35 + lean * h * 0.62, y - h * 0.62, X, Y, x + w + lean * h * 0.68, y - h * 0.66, x + w, y + 0.01, x + w * 0.4, y + w * 0.3); poly(g, deep + '88', x - w, y, x + w, y + 0.01, x, y + w * 0.5, x - w * 0.9, y - h * 0.12); line(g, '#ffffffcc', 0.01, x - w * 0.6 + lean * h * 0.3, y - h * 0.3, x - w * 0.6 + lean * h * 0.66, y - h * 0.66);
}
const rock = (k, i, left, amount, px) => { const v = i % 5, s = Math.min(3, Math.ceil((left / amount) * 3)); return picture(`rock ${k} ${v} ${s}`, px, [0.8, 1.1, 1.6, 1.4], (g) => {
  const r = dice(v * 13 + k * 7), size = (0.66 + s * 0.11) * r(1.1, 0.92);
  if (v % 2 || k === 2) { g.save(); g.translate(v % 2 ? 0.38 : -0.4, 0.05); boulder(g, k, dice(v + 90), 0.46); g.restore(); }
  const side = v % 2 ? 1 : -1; if (ORE[k]) for (const [x, y, h, l] of [[0.14, -0.3, 0.72, 0.1], [-0.06, -0.4, 0.4, -0.3], [0.36, -0.14, 0.46, 0.5]].slice(0, s)) shard(g, ORE[k], x * size * side, y * size, h, l * side);
  g.save(); g.scale([1, 1.12, 0.9, 1.05, 0.96][v], [1, 0.86, 1.12, 0.95, 1.05][v]); boulder(g, k, r, size); g.restore();
  if (ORE[k]) for (const [x, y, h, l] of [[-0.2, 0.0, 0.46, -0.16], [-0.34, 0.07, 0.3, -0.5], [-0.04, 0.09, 0.3, 0.24], [-0.2, 0.12, 0.18, -0.1], [0.34, 0.1, 0.2, 0.4]].slice(0, 2 + s)) shard(g, ORE[k], (x + r(0.03, -0.03)) * size * side, y * size, h * r(1.1, 0.9), l * side);
  else if (v !== 3) { const x = r(0.2, -0.26); moss(g, r, x * size, (-0.62 + Math.abs(x) * 0.62) * size, r(0.2, 0.11) * size, 0.07 * size, 32); } else moss(g, r, -0.32 * size, -0.12 * size, 0.09 * size, 0.13 * size, 30);
  moss(g, r, -0.1, 0.09, 0.4 * size, 0.035, 20);
  for (const x of [-0.4, 0.38]) for (let n = 0; n < 3; n++) bend(g, ['#5f7a38', '#8a9a4c', '#435b2c'][n], 0.024, x * size + n * 0.03, 0.11, x * size + n * 0.03, 0.03, x * size + (n - 1) * 0.07 + n * 0.03, -0.05);
}, { foot: [0.62, 0.2, 0, 0.03] }); };
const rubble = (i, px) => picture(`rubble ${i % 4}`, px, [0.45, 0.4, 0.9, 0.65], (g) => { const r = dice(i % 4 + 30); for (let n = 0; n < 6; n++) { const x = r(0.26, -0.26), y = r(0.08, -0.08), a = r(0.09, 0.04); part(() => poly(g, '#6b6670', x - a, y + a * 0.4, x - a * 0.8, y - a * 0.5, x + a * 0.1, y - a * 0.9, x + a * 0.9, y - a * 0.3, x + a, y + a * 0.45)); poly(g, '#a39d9a', x - a * 0.8, y - a * 0.5, x + a * 0.1, y - a * 0.9, x + a * 0.9, y - a * 0.3, x - a * 0.05, y - a * 0.1); } }, { foot: [0.4, 0.14] });

// ---- herbs, as many plants as are left to pick.
const herbs = (i, left, px) => { const kind = hash(i) % 3, v = i % 3; return picture(`herb ${kind} ${v} ${left}`, px, [0.55, 0.7, 1.1, 1], (g) => {
  const r = dice(v + kind * 5 + 11);
  for (const [x, y] of [[0.03, -0.12], [-0.21, -0.02], [0.2, -0.02], [0, 0.12]].slice(0, left)) {
    for (let n = 0; n < 6; n++) { const u = (n - 2.5) * 0.05; bend(g, ['#2c5636', '#4d7d42', '#1d3d2c'][n % 3], 0.035, x + u * 0.3, y, x + u, y - 0.06, x + u * 1.6, y - 0.13 + Math.abs(u) * 0.5); }
    if (kind === 0) for (const u of [-0.07, 0, 0.07]) { bend(g, '#4f8a44', 0.018, x + u * 0.4, y - 0.05, x + u * 0.7, y - 0.15, x + u, y - 0.24); for (let n = 0; n < 5; n++) ell(g, x + u * 1.15 + (n % 2 ? 0.016 : -0.016), y - 0.19 - n * 0.04, 0.034 - n * 0.003, 0.03, ['#6a3fb0', '#9a6fe0', '#d9c2ff'][n % 3]); }
    else for (const [u, h] of [[-0.07, 0.17], [0.06, 0.26]]) {
      bend(g, '#4f8a44', 0.018, x, y - 0.04, x + u * 0.6, y - h * 0.6, x + u, y - h);
      if (kind === 1) { ell(g, x + u, y - h + 0.012, 0.075, 0.055, '#8f9a8a55'); for (let n = 0; n < 7; n++) ell(g, x + u + Math.cos(n * 0.9) * 0.05, y - h + Math.sin(n * 0.9) * 0.036, 0.034, 0.02, '#fffdf4', n * 0.9); ell(g, x + u, y - h, 0.03, 0.023, '#f0b434'); }
      else { for (const [a, b, c] of [[0, -0.02, '#b52a26'], [-0.038, 0.004, '#d23c30'], [0.038, 0.004, '#c8332b'], [0, 0.022, '#ee6a4c']]) ell(g, x + u + a, y - h + b, 0.05, 0.04, c); ell(g, x + u, y - h, 0.022, 0.018, '#3a2320'); }
    }
  }
}, { foot: [0.42, 0.18], edge: 0.016 }); };

// The picture for a tile, and how far the wind bends it. Fish are always drawn afresh.
export function nodeOf(w, i, amount, px) {
  const k = w.kind[i], left = w.left[i], h = hash(i);
  if (k === 1) return left ? { p: tree(w, i, px), sway: treeOf(w, i) === 'pine' ? 0.016 : 0.024, tall: 2.35 } : w.zone[i] && h % 3 ? null : { p: stump(h, px) };
  if (k === 5) return left ? { p: herbs(i, left, px), sway: 0.08 } : null;
  return left ? { p: rock(k, h % 1000, left, amount, px), glint: k > 2, tall: 0.75 } : w.zone[i] && h % 3 ? null : { p: rubble(h, px) };
}
// Ore catches the light now and then.
export function glint(g, i, t) {
  const a = (t * 0.35 + (hash(i + 3) % 1000) / 1000) % 1;
  if (CALM || a > 0.12) return;
  const s = Math.sin((a / 0.12) * Math.PI) * 0.11, x = -0.2 + (hash(i) % 40) / 100, y = -0.22 - (hash(i + 9) % 20) / 100;
  poly(g, '#fffbe6', x - s, y, x - s * 0.15, y - s * 0.15, x, y - s, x + s * 0.15, y - s * 0.15, x + s, y, x + s * 0.15, y + s * 0.15, x, y + s, x - s * 0.15, y + s * 0.15);
}

// Fish circle under the surface: more of them while there are more to catch, pike long and dark.
export function drawShoal(g, k, left, i, t) {
  const r = hash(i), big = k === 7, n = Math.min(big ? 3 : 4, Math.ceil(left / 2)), way = r & 1 ? 1 : -1;
  for (let j = 0; j < 2; j++) { const ring = (t * 0.4 + (r % 100) / 100 + j * 0.5) % 1; g.strokeStyle = `rgba(255,255,255,${0.55 * (1 - ring) * Math.min(1, ring * 6)})`; g.lineWidth = 0.03; g.beginPath(); g.ellipse(0, -0.2, 0.08 + ring * 0.42, 0.04 + ring * 0.22, 0, 0, 7); g.stroke(); }
  for (let j = 0; j < n; j++) {
    const a = way * t * (big ? 0.45 : 0.85) + (j * 6.283) / n + r, l = big ? 0.23 : 0.14, x = Math.cos(a) * 0.3, y = -0.2 + Math.sin(a) * 0.17, turn = Math.atan2(Math.cos(a) * 0.17 * way, -Math.sin(a) * 0.3 * way), wag = Math.sin(t * (big ? 5 : 9) + j * 2) * 0.35;
    g.save(); g.translate(x, y); g.rotate(turn); ell(g, 0.02, 0.05, l, l * 0.32, '#06142488');
    const c = big ? '#7d7a3e' : '#7fa9b0'; poly(g, c, -l * 0.7, 0, -l * 1.45, -l * 0.42 + wag * l, -l * 1.25, wag * l * 0.6, -l * 1.45, l * 0.42 + wag * l); ell(g, 0, 0, l, l * 0.32, c); ell(g, l * 0.15, -l * 0.08, l * 0.62, l * 0.13, big ? '#d8cf8e' : '#e4f4ee'); poly(g, c, -l * 0.1, -l * 0.25, l * 0.1, -l * 0.52, l * 0.28, -l * 0.25);
    g.restore();
  }
}
