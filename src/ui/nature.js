// What grows and lies in the wild: trees, rocks, ore, herbs and fish. One unit is one tile, and
// the origin is where the thing meets the ground.
import { HILL } from '../sim/world.js';
import { bend, box, clamp, curve, dark, dice, ell, fade, hash, line, pale, picture, poly, CALM } from './paint.js';

// ---- trees. The crown is a heap of round clumps, each dark below and light above, broken up by
// a few hundred dabs of leaf that take their colour from where the sun is.
const LEAF = {
  oak: ['#2c5530', '#3f7a38', '#5b9a3f', '#8cbb4c', '#c0d968'],
  lime: ['#35602f', '#4f8a38', '#6faa41', '#a0c654', '#d2e274'],
  birch: ['#4a6f31', '#6a9139', '#8db044', '#b5cb58', '#dde27f'],
  gold: ['#7d4a1f', '#b06a22', '#d58c2c', '#eeb141', '#fbdc79'],
};
const lit = (tones, v) => tones[Math.floor(clamp(v, 0, 0.999) * tones.length)];
function crown(g, tones, clumps, r, dabs, size) {
  for (const [x, y, a] of clumps) ell(g, x + 0.02, y + 0.05, a * 1.04, a * 0.98, dark(tones[0], 0.35));
  for (const [x, y, a] of clumps) { ell(g, x, y, a, a * 0.93, tones[1]); ell(g, x - a * 0.16, y - a * 0.2, a * 0.72, a * 0.64, tones[2]); }
  const all = [];
  for (const [x, y, a] of clumps) for (let n = 0; n < dabs * a; n++) { const t = r(6.283), d = Math.sqrt(r()) * a * 1.02; all.push([x + Math.cos(t) * d, y + Math.sin(t) * d * 0.95, 0.46 - (Math.cos(t) * 0.55 + Math.sin(t) * 0.75) * (d / a) * 0.42 + r(0.14, -0.14)]); }
  all.sort((p, q) => p[2] - q[2]);
  for (const [x, y, v] of all) ell(g, x, y, size, size * 0.62, lit(tones, v - Math.max(0, y + 0.72) * 0.3), r(1.6, -1.6));
}
function trunk(g, a, h, light, shade, lean = 0) {
  curve(g, fade(g, -a, 0, a, 0, light, light, shade), -a * 1.9, 0.03, -a * 0.9, -0.06, -a * 0.8 + lean * 0.4, -h * 0.5, -a * 0.6 + lean, -h * 0.8, -a * 0.6 + lean, -h, 0, -h, a * 0.6 + lean, -h, a * 0.6 + lean, -h * 0.8, a * 0.8 + lean * 0.4, -h * 0.5, a * 0.9, -0.06, a * 1.9, 0.03, 0.3 * a, -0.01, 0, 0.05, -a * 0.6, 0, -a * 1.9, 0.03);
}
const TREES = {
  oak(g, r, tones = LEAF.oak) {
    trunk(g, 0.085, 0.95, '#8a6242', '#4f3526', r(0.04, -0.04));
    line(g, '#5d4030', 0.045, 0, -0.62, -0.2, -0.85); line(g, '#5d4030', 0.04, 0, -0.55, 0.2, -0.8); for (let n = 0; n < 5; n++) line(g, '#3f2a1e66', 0.012, r(0.05, -0.05), -r(0.5, 0.1), r(0.05, -0.05), -r(0.7, 0.3));
    const c = [[-0.4, -0.92, 0.27], [0.4, -0.9, 0.27], [0, -0.84, 0.3], [-0.26, -1.2, 0.3], [0.28, -1.18, 0.3], [0, -1.42, 0.3]].map(([x, y, a]) => [x + r(0.06, -0.06), y + r(0.06, -0.06), a * r(1.1, 0.92)]);
    crown(g, tones, c, r, 210, 0.044);
  },
  lime(g, r) {
    trunk(g, 0.065, 0.95, '#8d7050', '#54402f');
    crown(g, LEAF.lime, [[-0.25, -0.85, 0.24], [0.25, -0.85, 0.24], [0, -0.95, 0.32], [-0.17, -1.22, 0.27], [0.18, -1.24, 0.27], [0, -1.52, 0.23]].map(([x, y, a]) => [x + r(0.04, -0.04), y, a * r(1.08, 0.94)]), r, 220, 0.04);
  },
  gold(g, r) { TREES.oak(g, r, LEAF.gold); },
  birch(g, r) {
    const lean = r(0.08, -0.08);
    trunk(g, 0.05, 1.35, '#f7f1e3', '#b9b3a6', lean);
    for (let n = 0; n < 9; n++) { const y = -0.08 - n * 0.12, x = lean * (-y / 1.35); line(g, '#3b3733', 0.022, x - (n % 2 ? 0.045 : -0.005), y, x + (n % 2 ? 0 : 0.04), y + 0.01); }
    line(g, '#d8d1c2', 0.025, lean * 0.6, -0.8, -0.18, -1.05); line(g, '#b9b3a6', 0.025, lean * 0.6, -0.75, 0.2, -1);
    crown(g, LEAF.birch, [[-0.22, -0.98, 0.19], [0.24, -0.95, 0.19], [0.02, -1.15, 0.24], [-0.16, -1.36, 0.2], [0.17, -1.38, 0.2], [0.02, -1.6, 0.19]].map(([x, y, a]) => [x + lean + r(0.05, -0.05), y, a * r(1.1, 0.92)]), r, 170, 0.036);
  },
  pine(g, r) {
    trunk(g, 0.06, 0.6, '#7d5638', '#46301f');
    const tones = r() < 0.5 ? ['#17382f', '#225040', '#2f6a4d', '#4b8a5c', '#84b478'] : ['#1f3c26', '#2c5633', '#3d713f', '#5b924e', '#99bd6b'], rows = 6;
    for (let n = 0; n < rows; n++) {
      const f = n / (rows - 1), wide = 0.56 - f * 0.4, y = -0.26 - f * 1.28, h = 0.52 - f * 0.12, teeth = 7 - Math.floor(f * 3), edge = [];
      for (let k = 0; k <= teeth * 2; k++) { const u = k / (teeth * 2) * 2 - 1; edge.push(u * wide * (k % 2 ? 1 : 0.96), y + (k % 2 ? 0.075 : 0) - Math.abs(u) ** 2 * 0.09 + r(0.03, -0.03)); }
      poly(g, dark(tones[0], 0.35), ...edge.map((v, k) => (k % 2 ? v + 0.055 : v * 1.02)), 0, y - h);
      poly(g, fade(g, -wide, 0, wide, 0, tones[3], tones[2], tones[1], tones[0]), ...edge, 0, y - h);
      for (let k = 0; k < 26 - f * 12; k++) { const u = r(1, -1), d = r(), x = u * wide * d * 0.92, yy = y - h + h * d + 0.02 - Math.abs(u) * d * 0.06; bend(g, lit(tones, 0.62 - u * 0.36 - d * 0.22 + r(0.22, -0.12)), 0.022, x, yy - 0.05, x + u * 0.02, yy, x + u * 0.06, yy + 0.045); }
    }
    bend(g, tones[4], 0.025, 0, -1.92, -0.02, -1.98, 0, -2.04);
  },
};
export function treeOf(w, i) {
  const h = hash(i), near = hash((i % 120 >> 3) * 31 + (Math.floor(i / 120) >> 3) * 977 + 3) % 10, q = h % 100;
  if (q === 7) return 'gold';
  if (w.ground[i] === HILL) return q < 78 ? 'pine' : 'birch';
  return near < 3 ? (q < 80 ? 'pine' : 'birch') : near < 5 ? (q < 55 ? 'birch' : q < 80 ? 'lime' : 'oak') : q < 58 ? 'oak' : q < 84 ? 'lime' : 'pine';
}
const TREE = [1.05, 2.4, 2.1, 2.55];
const tree = (w, i, px) => { const k = treeOf(w, i), v = (hash(i) >>> 9) % 6; return picture(`tree ${k} ${v}`, px, TREE, (g) => { const z = 0.9 + v * 0.045; g.scale(z, z); TREES[k](g, dice(v * 17 + k.length * 101)); }); };
const stump = (i, px) => picture(`stump ${i % 4}`, px, [0.4, 0.4, 0.8, 0.6], (g) => {
  const r = dice(i % 4 + 60);
  curve(g, fade(g, -0.16, 0, 0.17, 0, '#94694a', '#553a29'), -0.2, 0.04, -0.12, -0.04, -0.13, -0.15, 0, -0.1, 0.13, -0.15, 0.12, -0.04, 0.21, 0.05, 0, 0.09, -0.2, 0.04);
  ell(g, 0, -0.15, 0.135, 0.07, '#7a5437'); ell(g, 0, -0.155, 0.12, 0.06, '#e3bf8b'); ell(g, 0.01, -0.153, 0.075, 0.036, '#cfa36c'); ell(g, 0.015, -0.152, 0.035, 0.016, '#e3bf8b');
  ell(g, -0.13, 0.02, 0.07, 0.035, '#6f9a48'); if (r() < 0.6) { bend(g, '#6a9a3f', 0.02, 0.1, -0.16, 0.13, -0.22, 0.1, -0.29); ell(g, 0.12, -0.28, 0.04, 0.022, '#9cc454', -0.5); ell(g, 0.07, -0.27, 0.035, 0.02, '#86b346', 0.6); }
});

// ---- rocks. A ring of points pulled up into facets: the top and the left are in the sun.
const STONES = { 2: ['#d5cfc2', '#aaa498', '#7d776f', '#5a554f'], 3: ['#cbbfab', '#a1937f', '#76695b', '#54493f'], 4: ['#b9b2ba', '#8b8590', '#625d69', '#46424d'] };
const ORE = { 3: ['#ffd29a', '#ec9147', '#b85f24'], 4: ['#ffb9a0', '#d9573d', '#8d2f28'] };
function boulder(g, k, r, size) {
  const [top, left, right, deep] = STONES[k], p = [[-0.42, 0.05], [-0.4, -0.2], [-0.24, -0.44], [0.02, -0.56], [0.26, -0.44], [0.41, -0.18], [0.43, 0.06]].map(([x, y]) => [(x + r(0.05, -0.05)) * size, (y + (y > 0 ? 0 : r(0.06, -0.06))) * size]);
  const c = [[-0.16 * size, -0.3 * size], [0.13 * size, -0.31 * size], [-0.05 * size, 0.09 * size]], at = (...q) => q.flat();
  poly(g, deep, ...at(...p.map(([x, y]) => [x * 1.03, y * 1.03 + 0.012]), [0.1 * size, 0.12 * size], [-0.2 * size, 0.11 * size]));
  poly(g, fade(g, 0, -0.55 * size, 0, 0.1, left, dark(left, 0.16)), ...at(p[0], p[1], p[2], c[0], c[2], [-0.2 * size, 0.1 * size]));
  poly(g, fade(g, 0, -0.4 * size, 0, 0.1, pale(right, 0.2), dark(right, 0.1)), ...at(c[0], c[1], [0.1 * size, 0.11 * size], c[2]));
  poly(g, fade(g, 0, -0.4 * size, 0, 0.1, right, deep), ...at(c[1], p[4], p[5], p[6], [0.1 * size, 0.11 * size]));
  poly(g, fade(g, -0.2, 0, 0.2, 0, pale(top, 0.4), top), ...at(p[2], p[3], p[4], c[1], c[0]));
  line(g, '#ffffff70', 0.014, ...at(p[2], c[0], c[2])); line(g, '#ffffff45', 0.012, ...at(c[0], c[1], p[4])); line(g, '#2b232044', 0.012, ...at(c[1], [0.1 * size, 0.11 * size]));
  for (let n = 0; n < 9; n++) ell(g, r(0.32, -0.34) * size, -r(0.4, 0) * size, 0.012, 0.009, n % 2 ? '#ffffff55' : '#2b232044');
  line(g, '#2b232055', 0.012, r(-0.1, -0.3) * size, -0.3 * size, -0.2 * size, -0.18 * size, r(-0.12, -0.26) * size, -0.06 * size);
}
const rock = (k, i, left, amount, px) => { const v = i % 5, s = Math.min(3, Math.ceil((left / amount) * 3)); return picture(`rock ${k} ${v} ${s}`, px, [0.62, 0.75, 1.24, 1], (g) => {
  const r = dice(v * 13 + k * 7), size = (0.72 + s * 0.11) * r(1.08, 0.94);
  if (v % 2) { g.save(); g.translate(0.3, 0.05); boulder(g, k, dice(v + 90), 0.42); g.restore(); }
  g.save(); g.scale([1, 1.12, 0.88, 1.05, 0.94][v], [1, 0.84, 1.12, 0.93, 1.05][v]); boulder(g, k, r, size); g.restore();
  if (ORE[k]) for (const [x, y, z] of [[-0.24, -0.2, 1], [0.12, -0.4, 0.8], [0.22, -0.14, 1.1], [-0.03, -0.09, 0.8], [-0.12, -0.42, 0.7], [0.33, -0.02, 0.6]].slice(0, 3 + s)) {
    const a = 0.085 * z, u = (x + r(0.03, -0.03)) * size, y2 = y * size, [hi, mid, lo] = ORE[k];
    poly(g, '#2b232088', u - a * 1.2, y2 + a * 0.2, u, y2 - a * 1.15, u + a * 1.25, y2 + a * 0.1, u + a * 0.2, y2 + a * 1.15);
    poly(g, mid, u - a, y2, u - a * 0.1, y2 - a, u + a, y2 - a * 0.1, u + a * 0.1, y2 + a * 0.9); poly(g, hi, u - a, y2, u - a * 0.1, y2 - a, u + a * 0.05, y2 - a * 0.1); poly(g, lo, u + a, y2 - a * 0.1, u + a * 0.1, y2 + a * 0.9, u + a * 0.05, y2 - a * 0.1);
  } else if (v < 3) for (let n = 0; n < 16; n++) ell(g, (-0.16 + r(0.17, -0.2)) * size, (-0.42 + r(0.12, -0.05)) * size, 0.045, 0.024, ['#75895099', '#8a9c5a99', '#65794699'][n % 3]);
  for (const x of [-0.36, 0.34]) for (let n = 0; n < 3; n++) bend(g, ['#86a552', '#a5bf68', '#6b8b45'][n], 0.022, x * size + n * 0.03, 0.09, x * size + n * 0.03, 0.03, x * size + (n - 1) * 0.06 + n * 0.03, -0.03);
}); };
const rubble = (i, px) => picture(`rubble ${i % 4}`, px, [0.4, 0.3, 0.8, 0.5], (g) => { const r = dice(i % 4 + 30); for (let n = 0; n < 5; n++) { const x = r(0.24, -0.24), y = r(0.07, -0.07), a = r(0.075, 0.035); ell(g, x + 0.012, y + 0.02, a * 1.05, a * 0.6, '#4c464055'); ell(g, x, y, a, a * 0.62, ['#a39c90', '#8d877c', '#b8b1a4'][n % 3]); ell(g, x - a * 0.25, y - a * 0.2, a * 0.5, a * 0.24, '#d8d2c6'); } });

// ---- herbs, as many plants as are left to pick.
const herbs = (i, left, px) => { const kind = hash(i) % 3, v = i % 3; return picture(`herb ${kind} ${v} ${left}`, px, [0.5, 0.65, 1, 0.9], (g) => {
  const r = dice(v + kind * 5 + 11);
  for (const [x, y] of [[0.03, -0.12], [-0.21, -0.02], [0.2, -0.02], [0, 0.12]].slice(0, left)) {
    for (let n = 0; n < 6; n++) { const u = (n - 2.5) * 0.05; bend(g, ['#3f7a3c', '#5b9a48', '#2f6235'][n % 3], 0.035, x + u * 0.3, y, x + u, y - 0.06, x + u * 1.6, y - 0.13 + Math.abs(u) * 0.5); }
    if (kind === 0) for (const u of [-0.07, 0, 0.07]) { bend(g, '#4f8a44', 0.018, x + u * 0.4, y - 0.05, x + u * 0.7, y - 0.15, x + u, y - 0.24); for (let n = 0; n < 5; n++) ell(g, x + u * 1.15 + (n % 2 ? 0.016 : -0.016), y - 0.19 - n * 0.04, 0.034 - n * 0.003, 0.03, ['#7d4cb2', '#a173d4', '#c9a8ee'][n % 3]); }
    else for (const [u, h] of [[-0.07, 0.17], [0.06, 0.26]]) {
      bend(g, '#4f8a44', 0.018, x, y - 0.04, x + u * 0.6, y - h * 0.6, x + u, y - h);
      if (kind === 1) { ell(g, x + u, y - h + 0.012, 0.075, 0.055, '#8f9a8a55'); for (let n = 0; n < 7; n++) ell(g, x + u + Math.cos(n * 0.9) * 0.05, y - h + Math.sin(n * 0.9) * 0.036, 0.034, 0.02, '#fffdf4', n * 0.9); ell(g, x + u, y - h, 0.03, 0.023, '#f0b434'); }
      else { for (const [a, b, c] of [[0, -0.02, '#b52a26'], [-0.038, 0.004, '#d23c30'], [0.038, 0.004, '#c8332b'], [0, 0.022, '#ee6a4c']]) ell(g, x + u + a, y - h + b, 0.05, 0.04, c); ell(g, x + u, y - h, 0.022, 0.018, '#3a2320'); }
    }
  }
}); };

// The picture for a tile, and how far the wind bends it. Fish are always drawn afresh.
export function nodeOf(w, i, amount, px) {
  const k = w.kind[i], left = w.left[i], h = hash(i);
  if (k === 1) return left ? { p: tree(w, i, px), sway: treeOf(w, i) === 'pine' ? 0.022 : 0.034, tall: true } : w.zone[i] && h % 3 ? null : { p: stump(h, px) };
  if (k === 5) return left ? { p: herbs(i, left, px), sway: 0.08 } : null;
  return left ? { p: rock(k, h % 1000, left, amount, px), glint: k > 2 } : w.zone[i] && h % 3 ? null : { p: rubble(h, px) };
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
    g.save(); g.translate(x, y); g.rotate(turn); ell(g, 0.02, 0.05, l, l * 0.32, '#0d324433');
    const c = big ? '#24505a' : '#3c7f8c'; poly(g, c, -l * 0.7, 0, -l * 1.45, -l * 0.42 + wag * l, -l * 1.25, wag * l * 0.6, -l * 1.45, l * 0.42 + wag * l); ell(g, 0, 0, l, l * 0.32, c); ell(g, l * 0.15, -l * 0.08, l * 0.62, l * 0.13, big ? '#6d9a86' : '#a8d6d2'); poly(g, c, -l * 0.1, -l * 0.25, l * 0.1, -l * 0.52, l * 0.28, -l * 0.25);
    g.restore();
  }
}
