// Everything on the map is drawn here, with no image files.
import { SIZE, NODES, BUILDINGS, ANIMALS, SQUARE, HP } from '../sim/data.js';
import { WATER, SAND, GRASS, FOREST, HILL, zoneAt } from '../sim/world.js';
import { power, load, room, riding, treasure, level, market, cannotBuild, cannotPile, swingTime, craftTime } from '../sim/sim.js';

const GROUND = { [WATER]: [62, 150, 166], [SAND]: [232, 208, 148], [GRASS]: [158, 190, 98], [FOREST]: [112, 156, 78], [HILL]: [177, 167, 148] };
const TUNICS = ['#2f6f8f', '#8a4f9e', '#c77d2b', '#3d7d57', '#a8475a', '#5a62a8', '#8b6a3e', '#2f8a84', '#b0563a', '#6a7a35'];
const SKIN = ['#f0c9a4', '#d9a273', '#a86f47', '#7a4b30', '#e8b88f'];
const INK = '#23302b';
const hash = (n) => { const h = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 0; };

export function makeView(canvas) {
  const g = canvas.getContext('2d');
  const V = { canvas, g, zoom: 1, x: 0, y: 0, w: 1, h: 1, tile: 40, seen: new Map(), land: null, tint: null, tintAt: -1, seed: null };
  V.toWorld = (px, py) => ({ x: V.x + (px - V.w / 2) / V.tile, y: V.y + (py - V.h / 2) / V.tile });
  return V;
}

export function fit(V) {
  const r = V.canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  V.w = r.width; V.h = r.height; V.dpr = d;
  V.canvas.width = Math.max(1, Math.round(r.width * d)); V.canvas.height = Math.max(1, Math.round(r.height * d));
}

// The ground is painted small and stretched, which melts one kind of land into the next.
function paintLand(w) {
  const q = 6, c = document.createElement('canvas');
  c.width = c.height = SIZE * q;
  const g = c.getContext('2d'), img = g.createImageData(c.width, c.height);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const h = hash(y * 7919 + x), jx = ((h & 7) - 3.5) / 5, jy = (((h >> 3) & 7) - 3.5) / 5;
    const tx = Math.max(0, Math.min(SIZE - 1, Math.floor(x / q + jx * 0.6))), ty = Math.max(0, Math.min(SIZE - 1, Math.floor(y / q + jy * 0.6)));
    const k = GROUND[w.ground[ty * SIZE + tx]], n = ((h >> 8) & 15) - 7, o = (y * c.width + x) * 4;
    img.data[o] = k[0] + n; img.data[o + 1] = k[1] + n; img.data[o + 2] = k[2] + n; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
function paintTint(w, c) {
  c ??= Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const g = c.getContext('2d'), img = g.createImageData(SIZE, SIZE);
  for (let i = 0; i < w.zone.length; i++) if (w.zone[i]) { img.data[i * 4] = 255; img.data[i * 4 + 1] = 236; img.data[i * 4 + 2] = 178; img.data[i * 4 + 3] = 92; }
  g.putImageData(img, 0, 0);
  return c;
}

const ell = (g, x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const mix = (a, b, t) => { const p = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join()})`; };

// ---------------------------------------------------------------- things that stand on the land (1 unit = 1 tile, origin at the foot)

// Fish circle under the surface: more of them while there are more to catch, pike long and dark.
function drawShoal(g, k, left, i, t) {
  if (!left) return;
  const r = hash(i), big = k === 7, n = Math.min(3, Math.ceil(left / (big ? 2 : 3))), ring = (t * 0.5 + (r % 100) / 100) % 1;
  g.strokeStyle = `rgba(255,255,255,${0.5 * (1 - ring)})`; g.lineWidth = 0.035; g.beginPath(); g.ellipse(0, -0.2, 0.12 + ring * 0.36, 0.06 + ring * 0.18, 0, 0, 7); g.stroke();
  for (let j = 0; j < n; j++) {
    const a = (r & 1 ? 1 : -1) * t * (big ? 0.5 : 0.9) + (j * 6.28) / n + r, l = big ? 0.2 : 0.12, x = Math.cos(a) * 0.27, y = -0.2 + Math.sin(a) * 0.15, d = (r & 1 ? 1 : -1) * -Math.sign(Math.sin(a)) || 1, c = big ? '#173f4c' : '#2b6877';
    ell(g, x, y, l, l * 0.36, c); poly(g, c, x - d * l * 0.7, y, x - d * l * 1.5, y - l * 0.45, x - d * l * 1.5, y + l * 0.45);
  }
}
// From the tip of the rod to a float on the water. It dips just before a catch, and splashes after.
const TIP = { x: 0.8, y: -1.06 };
function drawCast(g, s, dx, dy, near, w, t) {
  const got = s.got && w.t - s.got.t < 0.5, bob = Math.sin(t * 3 + s.id) * 0.025 + (near > 0.88 ? 0.07 : 0), x0 = (s.dir < 0 ? -1 : 1) * TIP.x, y1 = dy + bob;
  g.strokeStyle = '#ffffffcc'; g.lineWidth = 0.022; g.beginPath(); g.moveTo(x0, TIP.y); g.quadraticCurveTo((x0 + dx) / 2, (TIP.y + y1) / 2 + 0.28, dx, y1 - 0.06); g.stroke();
  if (near <= 0.94) { ell(g, dx, y1, 0.065, 0.06, '#ffffff'); ell(g, dx, y1 - 0.03, 0.065, 0.045, '#d6402f'); }
  if (got) for (const [x, y] of [[-0.16, -0.12], [0, -0.22], [0.16, -0.12]]) ell(g, dx + x, dy + y, 0.045, 0.06, '#ffffffcc');
}

function drawNode(g, k, left, i, t) {
  if (k > 5) return drawShoal(g, k, left, i, t);
  const r = hash(i), s = 0.85 + (r & 15) / 50;
  if (k === 1) {
    ell(g, 0.12, 0.02, 0.42 * s, 0.14, '#23302b33');
    if (!left) { box(g, '#8a6240', -0.13, -0.16, 0.26, 0.2); ell(g, 0, -0.16, 0.13, 0.06, '#d8b483'); return; }
    box(g, '#6d4a2f', -0.07, -0.5, 0.14, 0.52);
    if (r & 16) { for (const [y, a] of [[-0.35, 0.46], [-0.7, 0.36], [-1.02, 0.25]]) { poly(g, '#2f6340', -a * s, y, 0, y - 0.6 * s, a * s, y); poly(g, '#448055', -a * s, y, 0, y - 0.6 * s, -a * 0.1, y); } }
    else { ell(g, 0, -0.85 * s, 0.46 * s, 0.44 * s, '#4d8040'); ell(g, -0.1, -0.95 * s, 0.33 * s, 0.3 * s, '#6aa04e'); }
    return;
  }
  if (k === 5) {
    if (!left) return ell(g, 0, 0, 0.1, 0.04, '#23302b22');
    for (const [x, y] of [[-0.18, 0], [0.16, -0.04], [0, 0.1], [0.02, -0.14]].slice(0, left)) { poly(g, '#3d7d4a', x - 0.1, y, x, y - 0.24, x + 0.1, y); ell(g, x, y - 0.26, 0.07, 0.07, r & 32 ? '#f4f1ff' : '#b65fc4'); }
    return;
  }
  ell(g, 0.1, 0.05, 0.42, 0.13, '#23302b33');
  if (!left) { for (const [x, y] of [[-0.2, 0], [0.12, 0.05], [0.02, -0.06]]) ell(g, x, y, 0.1, 0.06, '#8d887c'); return; }
  const base = k === 4 ? '#6f6a72' : '#8f8b84';
  poly(g, base, -0.42 * s, 0.05, -0.34 * s, -0.32, -0.05, -0.58 * s, 0.3 * s, -0.36, 0.42 * s, 0.05);
  poly(g, k === 4 ? '#8d8792' : '#b3afa6', -0.42 * s, 0.05, -0.34 * s, -0.32, -0.05, -0.58 * s, -0.02, -0.2, -0.16, 0.05);
  const ore = { 3: '#e0853c', 4: '#d3553f' }[k];
  if (ore) for (const [x, y] of [[-0.2, -0.22], [0.1, -0.34], [0.2, -0.1], [-0.04, -0.06]]) poly(g, ore, x - 0.07, y, x, y - 0.08, x + 0.07, y, x, y + 0.07);
}

function ivy(g, spots) { for (const [x, y, a] of spots) { ell(g, x, y, a, a * 0.8, '#4a7a3f'); ell(g, x - a * 0.2, y - a * 0.25, a * 0.6, a * 0.5, '#6c9b52'); } }

function drawBuilding(g, b) {
  const old = 1 - b.look, roof = mix({ house: ['#c2563c', '#b7722f', '#8a5a8f', '#3f7f86'][b.id % 4], forge: '#5b6068', tannery: '#9b6b3a' }[b.k], '#8f8d80', Math.min(1, old * 1.1)), wall = mix('#f3e6c8', '#aaa593', old);
  ell(g, 0.15, 0.1, 0.92, 0.24, '#23302b33');
  box(g, wall, -0.7, -0.75, 1.4, 0.85);
  box(g, '#23302b1f', 0.1, -0.75, 0.6, 0.85);
  poly(g, roof, -0.88, -0.68, -0.5, -1.4, 0.5, -1.4, 0.88, -0.68);
  poly(g, '#ffffff26', -0.88, -0.68, -0.5, -1.4, -0.1, -1.4, -0.3, -0.68);
  box(g, old > 0.55 ? INK : '#7a4d31', -0.14, -0.42, 0.28, 0.52);
  box(g, old > 0.55 ? INK : '#ffd97a', -0.52, -0.48, 0.2, 0.2); box(g, old > 0.55 ? INK : '#ffd97a', 0.32, -0.48, 0.2, 0.2);
  if (b.k === 'forge') { box(g, '#7a7f86', 0.34, -1.75, 0.24, 0.6); if (old < 0.5) { ell(g, 0.5, -1.95, 0.14, 0.12, '#ffffff88'); ell(g, 0.64, -2.15, 0.18, 0.14, '#ffffff55'); } }
  if (b.k === 'tannery') { box(g, '#7a4d31', 0.85, -0.7, 0.06, 0.8); box(g, '#7a4d31', 1.3, -0.7, 0.06, 0.8); box(g, '#c98d55', 0.9, -0.66, 0.4, 0.46); }
  if (old > 0.45) { poly(g, INK, 0.05, -1.25, 0.34, -1.2, 0.4, -0.92, 0.12, -0.88); ivy(g, [[-0.62, -0.3, 0.22], [-0.7, -0.62, 0.16], [0.6, -0.12, 0.2]]); }
  if (old > 0.8) ivy(g, [[-0.35, -1.2, 0.24], [0.62, -0.8, 0.18], [0.1, 0.02, 0.14]]);
}

function drawMarket(g, m, t) {
  const old = 1 - m.look, red = mix('#d6402f', '#94897c', old), pale = mix('#ffffff', '#c3bcab', old), stone = mix('#d9d4c7', '#9b9a8c', old);
  ell(g, 0, 0.1, 2.3, 0.75, '#d8c79a'); ell(g, 0, 0.1, 2, 0.6, '#e4d6ae');
  for (const side of [-1, 1]) {   // a stall on each side
    const x = side * 1.35;
    ell(g, x + 0.1, 0.12, 0.72, 0.16, '#23302b33');
    box(g, '#7a4d31', x - 0.56, -0.85, 0.07, 0.95); box(g, '#7a4d31', x + 0.49, -0.85, 0.07, 0.95);
    box(g, mix('#b98350', '#8b8272', old), x - 0.58, -0.32, 1.16, 0.38);
    if (old < 0.6) for (let n = 0; n < 5; n++) ell(g, x - 0.42 + n * 0.21, -0.36, 0.09, 0.09, ['#e0853c', '#7fa650', '#d6402f', '#f0c65a', '#8d8792'][(n + (side > 0 ? 2 : 0)) % 5]);
    const torn = old > 0.6 ? 2 : 0;
    for (let n = 0; n < 6 - torn; n++) { const a = x - 0.69 + n * 0.23; poly(g, n % 2 ? pale : red, a + 0.08 * (n < 3 ? 1 : 0), -1.2, a + 0.23, -1.2, a + 0.23, -0.82, a, -0.82); ell(g, a + 0.115, -0.82, 0.115, 0.09, n % 2 ? pale : red); }
  }
  // the cross that gives the place its right to trade
  ell(g, 0.12, 0.08, 0.7, 0.2, '#23302b33');
  poly(g, stone, -0.6, 0.1, -0.5, -0.12, 0.5, -0.12, 0.6, 0.1); poly(g, mix('#ece8dd', '#aeac9d', old), -0.42, -0.12, -0.34, -0.34, 0.34, -0.34, 0.42, -0.12);
  box(g, stone, -0.11, -1.9, 0.22, 1.58); box(g, '#ffffff55', -0.11, -1.9, 0.08, 1.58);
  box(g, stone, -0.4, -1.72, 0.8, 0.2); ell(g, 0, -1.62, 0.24, 0.24, stone); ell(g, 0, -1.62, 0.12, 0.12, red);
  if (old < 0.6) { const f = Math.sin(t * 2) * 0.06; box(g, '#7a4d31', -0.03, -2.6, 0.06, 0.72); poly(g, red, 0.03, -2.6, 0.62, -2.48 + f, 0.03, -2.3); }
  else ivy(g, [[-0.1, -1.1, 0.2], [0.08, -0.62, 0.22], [-1.6, -0.2, 0.2], [1.5, -0.6, 0.22]]);
}

// The other buildings on a square. Each opens a page, so each has a shape of its own.
function drawStation(g, k, m, t) {
  const old = 1 - m.look, c = (fresh, grey = '#94907f') => mix(fresh, grey, old);
  const post = (x, y, h, w = 0.08) => box(g, c('#7a4d31', '#7b7466'), x - w / 2, y - h, w, h);
  if (k === 'city') {
    ell(g, 0.12, 0.1, 1.25, 0.28, '#23302b33');
    box(g, c('#f3e6c8'), -1, -1, 2, 1.1); box(g, '#23302b1a', 0.2, -1, 0.8, 1.1);
    poly(g, c('#1d6f7c'), -1.18, -0.95, -0.8, -1.65, 0.8, -1.65, 1.18, -0.95); poly(g, '#ffffff22', -1.18, -0.95, -0.8, -1.65, -0.2, -1.65, -0.4, -0.95);
    box(g, c('#f3e6c8'), -0.24, -2.25, 0.48, 0.75); poly(g, c('#1d6f7c'), -0.36, -2.2, 0, -2.75, 0.36, -2.2); ell(g, 0, -1.95, 0.13, 0.13, c('#ffd97a')); 
    for (const x of [-0.78, -0.42, 0.24, 0.6]) box(g, old > 0.55 ? INK : '#ffd97a', x, -0.68, 0.18, 0.3);
    box(g, old > 0.55 ? INK : '#7a4d31', -0.16, -0.5, 0.32, 0.6);
  } else if (k === 'craft') {
    ell(g, 0.05, 0.12, 1.05, 0.24, '#23302b33');
    post(-0.8, 0, 1.15); post(0.8, 0, 1.15);
    box(g, c('#8b6a4a'), -0.78, -0.85, 1.56, 0.5);
    poly(g, c('#c77d2b'), -1.02, -0.98, -0.72, -1.55, 0.72, -1.55, 1.02, -0.98); for (const x of [-0.5, 0, 0.5]) box(g, '#23302b1f', x, -1.5, 0.05, 0.5);
    box(g, c('#b98350'), -0.72, -0.34, 0.72, 0.1); post(-0.66, 0.08, 0.36, 0.07); post(-0.08, 0.08, 0.36, 0.07);
    box(g, '#cfd6de', -0.6, -0.4, 0.34, 0.06); box(g, '#7a4d31', -0.28, -0.44, 0.1, 0.12);
    box(g, '#7a4d31', 0.28, -0.12, 0.3, 0.22); poly(g, '#5b6068', 0.14, -0.3, 0.72, -0.3, 0.58, -0.18, 0.54, -0.1, 0.32, -0.1, 0.28, -0.18);
  } else if (k === 'build') {
    ell(g, 0.05, 0.14, 1.05, 0.24, '#23302b33');
    for (const [y, n] of [[0.1, 3], [-0.1, 3], [-0.3, 2]]) for (let j = 0; j < n; j++) { box(g, c(j % 2 ? '#c6935c' : '#b98350'), -0.95 + (3 - n) * 0.13 + j * 0.3, y - 0.16, 0.27, 0.16); ell(g, -0.95 + (3 - n) * 0.13 + j * 0.3 + 0.135, y - 0.08, 0.05, 0.05, '#7a4d3188'); }
    post(0.12, 0.08, 1.75); post(0.86, 0.08, 1.75); for (const y of [-0.45, -1.05, -1.6]) box(g, c('#b98350'), 0.02, y, 0.95, 0.09);
    box(g, c('#d9d4c7'), 0.2, -0.36, 0.56, 0.4); for (const [x, y] of [[0.2, -0.22], [0.2, -0.09]]) box(g, '#23302b22', x, y, 0.56, 0.025);
    g.strokeStyle = c('#7a4d31'); g.lineWidth = 0.05; g.beginPath(); g.moveTo(0.12, -0.45); g.lineTo(0.86, -1.05); g.moveTo(0.86, -1.05); g.lineTo(0.12, -1.6); g.stroke();
    if (old < 0.6) { poly(g, '#d6402f', 0.86, -1.95, 1.26, -1.84, 0.86, -1.7); post(0.88, -1.6, 0.36, 0.05); }
  } else if (k === 'quests') {
    ell(g, 0.05, 0.08, 0.75, 0.16, '#23302b33');
    post(-0.5, 0.06, 1.1, 0.1); post(0.5, 0.06, 1.1, 0.1);
    box(g, c('#8a5a34'), -0.66, -1.08, 1.32, 0.72); box(g, c('#a56a3a'), -0.6, -1.02, 1.2, 0.6);
    poly(g, c('#d6402f'), -0.8, -1.06, 0, -1.4, 0.8, -1.06);
    if (old < 0.7) for (const [x, y, a, p] of [[-0.5, -0.96, 0.06, '#fff3d0'], [-0.12, -0.93, -0.05, '#ffffff'], [0.24, -0.97, 0.04, '#ffe9a8'], [-0.34, -0.68, -0.04, '#ffffff'], [0.1, -0.67, 0.05, '#fff3d0']]) { g.save(); g.translate(x, y); g.rotate(a); box(g, p, 0, 0, 0.26, 0.24); box(g, '#23302b66', 0.04, 0.07, 0.17, 0.02); box(g, '#23302b66', 0.04, 0.13, 0.12, 0.02); g.restore(); }
  } else if (k === 'world') {
    ell(g, 0.08, 0.1, 0.72, 0.2, '#23302b33');
    for (const x of [-0.42, 0.42]) { g.strokeStyle = c('#7a4d31', '#7b7466'); g.lineWidth = 0.1; g.beginPath(); g.moveTo(x * 1.25, 0.08); g.lineTo(x * 0.8, -1.7); g.stroke(); }
    g.lineWidth = 0.05; g.beginPath(); for (const [a, b] of [[-0.05, -0.85], [-0.85, -1.6]]) { g.moveTo(-0.48, a); g.lineTo(0.4, b); g.moveTo(0.48, a); g.lineTo(-0.4, b); } g.stroke();
    box(g, c('#b98350'), -0.58, -1.78, 1.16, 0.14); post(-0.48, -1.75, 0.55, 0.06); post(0.48, -1.75, 0.55, 0.06); box(g, c('#a56a3a'), -0.54, -2.02, 1.08, 0.08);
    poly(g, c('#3d7d57'), -0.74, -2.28, 0, -2.75, 0.74, -2.28);
    if (old < 0.6) { const f = Math.sin(t * 2 + 1) * 0.05; box(g, '#7a4d31', -0.025, -3.1, 0.05, 0.4); poly(g, '#ffd97a', 0.025, -3.1, 0.5, -3 + f, 0.025, -2.88); }
  }
  if (old > 0.55) ivy(g, [[-0.45, -0.2, 0.2], [0.5, -0.5, 0.18], [0.1, 0, 0.14]]);
}

// A treasure: the more it is worth, the bigger the pile. It lies on a cloth of its owner's colour.
const heap = (value) => (value < 1 ? 0 : Math.min(1, (value / 60000) ** 0.3));
const PILE = { l: 1.5, t: 1.75, w: 3, h: 2.4 }, sprites = new Map();
function pileSprite(V, value, cloth) {   // hundreds of coins, so each kind of pile is drawn once and kept
  const scale = V.tile * V.dpr, step = Math.ceil(heap(value) * 40), key = `${step} ${value >= 20000 ? 2 : value >= 5000 ? 1 : 0} ${cloth}`;
  if (sprites.scale !== scale || sprites.size > 200) { sprites.clear(); sprites.scale = scale; }
  if (!sprites.has(key)) {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.ceil(PILE.w * scale); c.height = Math.ceil(PILE.h * scale);
    g.scale(scale, scale); g.translate(PILE.l, PILE.t); drawPile(g, value, step / 40, cloth); sprites.set(key, c);
  }
  return sprites.get(key);
}
function drawPile(g, value, size, cloth) {
  const a = 0.24 + size * 0.75, h = size ** 1.3 * 1.15;
  ell(g, 0.04, 0.06, a + 0.22, 0.2 + size * 0.1, '#23302b33'); ell(g, 0, 0.03, a + 0.16, 0.17 + size * 0.1, mix(cloth, '#23302b', 0.35)); ell(g, 0, 0.02, a + 0.1, 0.14 + size * 0.09, cloth);
  if (!size) return;
  g.fillStyle = '#c9862b'; g.beginPath(); g.moveTo(-a, 0.05); g.quadraticCurveTo(-a * 0.55, -h * 0.55, -a * 0.14, -h); g.quadraticCurveTo(0, -h * 1.08, a * 0.14, -h); g.quadraticCurveTo(a * 0.55, -h * 0.55, a, 0.05); g.quadraticCurveTo(0, 0.05 + 0.16 + size * 0.12, -a, 0.05); g.fill();
  const n = Math.round(6 + size * 70);
  for (let k = 0; k < n; k++) {   // from the back and top down to the front
    const q = hash(k * 131 + 7), up = 1 - (k + 0.5) / n, wide = a * (1 - up * 0.86), x = ((q % 1000) / 500 - 1) * wide * 0.92, y = 0.1 + size * 0.06 - up * h - (1 - Math.abs(x) / (wide + 0.01)) * 0.04;
    ell(g, x, y + 0.022, 0.085, 0.045, '#a8691c'); ell(g, x, y, 0.085, 0.045, q & 2048 ? '#ffd23f' : '#f3b832'); ell(g, x - 0.02, y - 0.01, 0.03, 0.014, '#fff3d0');
  }
  if (value >= 5000) for (const [x, y, c] of [[-0.3, 0.45, '#d6402f'], [0.34, 0.3, '#1d9aa8'], [0.05, 0.7, '#8a4f9e']]) poly(g, c, x * a - 0.07, -y * h, x * a, -y * h - 0.1, x * a + 0.07, -y * h, x * a, -y * h + 0.08);
  if (value >= 20000) { g.save(); g.translate(0, -h + 0.02); g.scale(0.9, 0.9); drawHat(g, 'copper_crown'); g.restore(); }
}

// The chest in a goblin lair.
function drawChest(g, level) {
  const wood = ['#c9a574', '#a56a3a', '#a56a3a', '#8a4f2b', '#6d6f78', '#7a4326', '#5b6270', '#8f2f22'][level], band = [null, '#7a4d31', '#d98a45', '#d98a45', '#cfd6de', '#cfd6de', '#ffd97a', '#ffd97a'][level], a = 0.34 + level * 0.025, h = 0.3 + level * 0.02;
  ell(g, 0.08, 0.05, a + 0.12, 0.13, '#23302b33');
  box(g, wood, -a, -h, a * 2, h + 0.06); box(g, '#23302b26', a * 0.2, -h, a * 0.8, h + 0.06);
  if (!level) { box(g, '#8a6a42', -a, -h * 0.55, a * 2, 0.05); box(g, '#5f4527', -a + 0.05, -h - 0.02, a * 2 - 0.1, 0.07); return; }
  g.fillStyle = wood; g.beginPath(); g.moveTo(-a - 0.03, -h); g.quadraticCurveTo(-a, -h - 0.26, 0, -h - 0.27); g.quadraticCurveTo(a, -h - 0.26, a + 0.03, -h); g.fill();
  ell(g, -a * 0.35, -h - 0.15, a * 0.45, 0.05, '#ffffff33');
  box(g, band, -a - 0.03, -h - 0.03, a * 2 + 0.06, 0.06);
  if (level > 1) for (const x of [-a * 0.72, a * 0.58]) box(g, band, x, -h - 0.2, 0.07, h + 0.26);
  box(g, level > 5 ? '#fff3d0' : '#ffd97a', -0.06, -h - 0.05, 0.12, 0.14); box(g, INK, -0.015, -h, 0.03, 0.05);
}

// Finery, drawn around a head of radius 0.18 at the origin and facing right.
function drawHat(g, id) {
  if (id === 'flower_crown') { ell(g, 0, -0.1, 0.19, 0.05, '#4a7a3f'); for (const [x, c] of [[-0.16, '#f08bb4'], [-0.08, '#fff3d0'], [0.01, '#b86bd6'], [0.1, '#ffd23f'], [0.17, '#f08bb4']]) { ell(g, x, -0.12, 0.055, 0.055, c); ell(g, x, -0.12, 0.02, 0.02, '#c9862b'); } }
  else if (id === 'feathered_cap') { ell(g, 0, -0.09, 0.24, 0.05, '#2f6b52'); g.fillStyle = '#3c8264'; g.beginPath(); g.moveTo(-0.19, -0.1); g.quadraticCurveTo(-0.14, -0.3, 0.02, -0.28); g.quadraticCurveTo(0.17, -0.25, 0.19, -0.1); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 0.05; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.06, -0.16); g.quadraticCurveTo(-0.16, -0.38, -0.34, -0.42); g.stroke(); g.strokeStyle = '#d6402f'; g.lineWidth = 0.025; g.stroke(); }
  else if (id === 'carved_mask') { g.fillStyle = '#b57a45'; g.beginPath(); g.moveTo(-0.04, -0.2); g.lineTo(0.2, -0.18); g.quadraticCurveTo(0.26, 0.05, 0.12, 0.22); g.quadraticCurveTo(-0.04, 0.12, -0.04, -0.2); g.fill(); ell(g, 0.05, -0.04, 0.035, 0.05, INK); ell(g, 0.16, -0.04, 0.03, 0.05, INK); box(g, '#d6402f', 0.03, 0.08, 0.13, 0.035); box(g, '#fff3d0', 0.02, -0.15, 0.16, 0.03); }
  else if (id === 'copper_crown') { poly(g, '#d98a45', -0.18, -0.08, -0.21, -0.32, -0.1, -0.2, 0, -0.36, 0.1, -0.2, 0.21, -0.32, 0.18, -0.08); box(g, '#f0b070', -0.18, -0.13, 0.36, 0.05); ell(g, 0, -0.19, 0.035, 0.04, '#3e96a6'); }
  else { g.fillStyle = '#6a4b3a'; g.beginPath(); g.moveTo(-0.2, 0.12); g.quadraticCurveTo(-0.27, -0.26, 0.02, -0.25); g.quadraticCurveTo(0.2, -0.24, 0.17, -0.08); g.quadraticCurveTo(-0.02, -0.14, -0.06, 0.14); g.fill(); g.strokeStyle = '#e8d6b0'; g.lineWidth = 0.04; g.lineCap = 'round'; g.beginPath(); for (const k of [-1, 1]) { g.moveTo(k * 0.07 - 0.02, -0.23); g.lineTo(k * 0.17 - 0.02, -0.48); g.moveTo(k * 0.12 - 0.02, -0.35); g.lineTo(k * 0.25 - 0.02, -0.4); } g.stroke(); }
}

const fishing = (w, s) => s.task?.k === 'gather' && !s.moving && w.kind[s.task.i] > 5 && !!s.eq.rod;
const tunicOf = (s, me) => (me ? '#d6402f' : TUNICS[hash(s.id * 97) % TUNICS.length]);
function drawPerson(g, w, s, me, t) {
  const h = hash(s.id * 97), step = s.moving ? Math.sin(t * 12 + s.id) : 0, T = s.task, angling = fishing(w, s), work = T && !s.moving && !angling && ['gather', 'fight', 'skin', 'craft', 'build'].includes(T.k);
  ell(g, 0.03, 0.02, 0.26, 0.09, '#23302b44');
  if (me) { g.strokeStyle = '#ffffff'; g.lineWidth = 0.06; g.beginPath(); g.ellipse(0, 0.02, 0.38, 0.15, 0, 0, 7); g.stroke(); }
  g.save(); g.scale(s.dir < 0 ? -1 : 1, 1); g.translate(0, -Math.abs(step) * 0.05);
  if (s.moving && riding(w, s)) { drawHorse(g, s.mount, t, s.id); g.translate(-0.02, -0.5); }
  box(g, '#4a3a2e', -0.13, -0.2, 0.1, 0.2 + step * 0.05); box(g, '#4a3a2e', 0.03, -0.2, 0.1, 0.2 - step * 0.05);
  const full = load(s) / room(s);
  if (full > 0.08 || s.eq.bag) ell(g, -0.24, -0.42, 0.1 + full * 0.14, 0.13 + full * 0.14, s.eq.bag ? '#9b6b3a' : '#c9b68a');
  const tunic = tunicOf(s, me), mail = s.eq.armor;
  poly(g, tunic, -0.2, -0.16, -0.17, -0.56, 0.17, -0.56, 0.2, -0.16);
  if (mail) box(g, mail === 'mail_armor' ? '#a7adb5' : '#7d5732', -0.17, -0.52, 0.34, 0.22);
  ell(g, 0, -0.72, 0.18, 0.18, SKIN[(h >> 5) % SKIN.length]);
  if (h & 1024) { ell(g, 0, -0.82, 0.26, 0.07, '#d9b65c'); ell(g, 0, -0.88, 0.14, 0.1, '#d9b65c'); } else { g.fillStyle = ['#3a2a20', '#7a4a26', '#1f1a1a', '#b9803f'][(h >> 8) % 4]; g.beginPath(); g.arc(0, -0.75, 0.19, 3.1, 6.4); g.fill(); }
  ell(g, 0.09, -0.71, 0.025, 0.035, INK);
  if (s.eq.vanity) { g.save(); g.translate(0, -0.74); drawHat(g, s.eq.vanity); g.restore(); }
  // the arm and whatever is in it
  g.translate(0.13, -0.46); g.rotate(work ? Math.sin(t * 7) * 0.8 - 0.3 : step * 0.3);
  const metal = (slot) => (s.eq[slot]?.startsWith('iron') ? '#cfd6de' : s.eq[slot] ? '#d98a45' : '#a09c92');
  if (angling) {   // the arm is at 0.13, -0.46, so the rod ends at TIP
    g.lineCap = 'round'; g.strokeStyle = '#7a4d31'; g.lineWidth = 0.055; g.beginPath(); g.moveTo(-0.04, 0.12); g.quadraticCurveTo(0.34, -0.26, TIP.x - 0.13, TIP.y + 0.46); g.stroke();
    if (s.eq.rod !== 'rod') for (const [x, y] of [[0.2, -0.11], [0.42, -0.33]]) ell(g, x, y, 0.045, 0.045, metal('rod'));
  }
  if (work) {
    box(g, '#7a4d31', 0.1, -0.42, 0.05, 0.5);
    if (T.k === 'fight') box(g, metal('weapon'), 0.09, -0.62, 0.07, 0.46);
    else if (T.k === 'gather' && w.kind[T.i] > 1 && w.kind[T.i] < 5) { g.strokeStyle = metal('pick'); g.lineWidth = 0.07; g.beginPath(); g.arc(0.12, -0.24, 0.24, 3.7, 5.7); g.stroke(); }
    else poly(g, metal('axe'), 0.13, -0.46, 0.32, -0.5, 0.32, -0.24, 0.13, -0.3);
  }
  ell(g, 0.08, 0.02, 0.07, 0.07, SKIN[(h >> 5) % SKIN.length]);
  g.restore();
}

function drawHorse(g, k, t, n) {
  const c = k === 'courser' ? '#f1ece1' : '#8b5a35', dark = k === 'courser' ? '#c9bfa9' : '#3d2616', gait = Math.sin(t * 18 + n) * 0.1;
  ell(g, 0, 0.02, 0.56, 0.14, '#23302b33');
  for (const [x, m] of [[-0.34, 1], [-0.24, -1], [0.22, 1], [0.32, -1]]) poly(g, dark, x - 0.04, -0.4, x + 0.05, -0.4, x + 0.04 + gait * m, 0, x - 0.03 + gait * m, 0);
  ell(g, 0, -0.5, 0.5, 0.22, c); poly(g, dark, -0.46, -0.6, -0.72, -0.24, -0.58, -0.2, -0.4, -0.46);
  poly(g, c, 0.26, -0.56, 0.44, -1.04, 0.62, -0.96, 0.5, -0.42); ell(g, 0.66, -0.98, 0.19, 0.1, c); poly(g, dark, 0.24, -0.62, 0.4, -1.12, 0.5, -1.06, 0.36, -0.58);
  ell(g, 0.66, -1.02, 0.025, 0.03, INK); box(g, k === 'courser' ? '#d6402f' : '#5a62a8', -0.2, -0.72, 0.36, 0.26);
}

function drawAnimal(g, a, t) {
  const c = { deer: '#b57a45', boar: '#6a4b3a', wolf: '#7d838c' }[a.k], step = a.dead ? 0 : Math.sin(t * (a.run || a.foe ? 16 : 5) + a.id) * 0.06;
  ell(g, 0, 0.02, 0.38, 0.1, '#23302b33');
  g.save(); g.scale(a.dir < 0 ? -1 : 1, 1);
  if (a.dead) { g.translate(0, -0.05); g.scale(1, 0.55); }
  const tall = a.k === 'deer' ? 0.34 : 0.2;
  for (const x of [-0.24, -0.14, 0.14, 0.24]) box(g, '#3d2f26', x - 0.03, -tall, 0.06, tall + (x > 0 ? step : -step));
  ell(g, 0, -tall - 0.14, 0.36, 0.19, c); ell(g, -0.05, -tall - 0.2, 0.26, 0.1, '#ffffff2b');
  if (a.k === 'deer') { poly(g, c, 0.2, -0.5, 0.32, -0.86, 0.44, -0.84, 0.36, -0.4); ell(g, 0.44, -0.86, 0.13, 0.09, c); g.strokeStyle = '#e8d6b0'; g.lineWidth = 0.035; g.beginPath(); g.moveTo(0.38, -0.92); g.lineTo(0.3, -1.16); g.moveTo(0.34, -1.04); g.lineTo(0.44, -1.14); g.stroke(); }
  else { ell(g, 0.4, -tall - 0.18, 0.18, 0.14, c); poly(g, c, 0.3, -tall - 0.26, 0.34, -tall - 0.44, 0.42, -tall - 0.28); ell(g, 0.55, -tall - 0.14, 0.05, 0.04, INK); if (a.k === 'boar') poly(g, '#fff', 0.48, -tall - 0.1, 0.56, -tall - 0.24, 0.53, -tall - 0.08); else poly(g, c, -0.32, -tall - 0.2, -0.62, -tall - 0.02, -0.34, -tall - 0.08); }
  ell(g, a.k === 'deer' ? 0.46 : 0.42, -tall - (a.k === 'deer' ? 0.54 : 0.22), 0.025, 0.03, a.k === 'wolf' ? '#ffd23f' : INK);
  g.restore();
}

// Bent, big-eared and hooded. With something stolen on its back, it is running home.
function drawGoblin(g, a, t) {
  const run = a.foe || a.job !== 'guard', step = Math.sin(t * (run ? 14 : 5) + a.id) * 0.07, skin = '#6fa08a', hood = '#4b3a5c';
  ell(g, 0, 0.02, 0.26, 0.09, '#23302b44');
  g.save(); g.scale(a.dir < 0 ? -1 : 1, 1);
  if (a.sack) { ell(g, -0.27, -0.42, 0.22, 0.25, '#9b6b3a'); ell(g, -0.31, -0.48, 0.1, 0.12, '#ffffff22'); box(g, '#5b3b22', -0.2, -0.68, 0.09, 0.07); }
  box(g, '#33283f', -0.13, -0.2 + step, 0.09, 0.2 - step); box(g, '#33283f', 0.04, -0.2 - step, 0.09, 0.2 + step);
  poly(g, hood, -0.2, -0.16, -0.13, -0.52, 0.13, -0.52, 0.2, -0.16);
  ell(g, 0.04, -0.58, 0.17, 0.15, skin);
  poly(g, skin, -0.08, -0.62, -0.32, -0.74, -0.06, -0.52); poly(g, skin, 0.14, -0.64, 0.34, -0.78, 0.18, -0.54);
  g.fillStyle = hood; g.beginPath(); g.moveTo(-0.15, -0.58); g.quadraticCurveTo(-0.12, -0.84, 0.06, -0.8); g.quadraticCurveTo(0.2, -0.77, 0.2, -0.64); g.quadraticCurveTo(0.04, -0.72, -0.15, -0.58); g.fill();
  ell(g, 0.09, -0.59, 0.03, 0.035, '#ffd23f'); poly(g, skin, 0.18, -0.58, 0.29, -0.54, 0.18, -0.52);
  if (a.hat) { g.save(); g.translate(0.04, -0.64); drawHat(g, a.hat); g.restore(); }
  g.strokeStyle = '#cfd6de'; g.lineWidth = 0.06; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.19, -0.33); g.lineTo(0.38, -0.5 + (a.foe ? step * 2 : 0)); g.stroke();
  g.restore();
}

// Hide tents round a fire, a fence of stakes, and the chest.
function drawLair(g, c, t) {
  ell(g, 0, 0.1, 2.5, 1.15, '#5a4a3d66');
  for (const [x, y] of [[-2.35, -0.1], [-2.15, -0.5], [-1.75, -0.85], [1.75, -0.85], [2.15, -0.5], [2.35, -0.1]]) poly(g, '#6b4a2f', x - 0.07, y, x + 0.03, y - 0.75, x + 0.1, y);
  for (const [x, y, k] of [[-1.25, -0.3, 1], [1.3, -0.35, 0.9]]) {
    ell(g, x, y + 0.04, 0.8 * k, 0.16, '#23302b33');
    poly(g, '#8a6748', x - 0.72 * k, y, x, y - 1.15 * k, x + 0.72 * k, y); poly(g, '#23302b2b', x, y - 1.15 * k, x + 0.72 * k, y, x + 0.2 * k, y);
    poly(g, '#33283f', x - 0.2 * k, y, x, y - 0.6 * k, x + 0.2 * k, y);
    g.strokeStyle = '#4b3322'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(x - 0.1, y - 1.32 * k); g.lineTo(x + 0.06, y - 1.05 * k); g.moveTo(x + 0.1, y - 1.32 * k); g.lineTo(x - 0.06, y - 1.05 * k); g.stroke();
  }
  const f = Math.sin(t * 9 + c.id) * 0.05;
  ell(g, 0.95, 0.42, 0.28, 0.1, '#23302b55'); poly(g, '#e8622c', 0.76, 0.42, 0.95 + f, -0.12 + f, 1.14, 0.42); poly(g, '#ffd23f', 0.85, 0.42, 0.95 - f, 0.12, 1.05, 0.42);
  g.save(); g.translate(0, 0.12); drawChest(g, Object.keys(c.hoard).length || c.coins ? 4 : 1); g.restore();
}

// Each road tile reaches out to the road tiles beside it. Over water it is a plank bridge.
function drawRoads(g, w, x0, y0, x1, y1) {
  const has = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && w.road[y * SIZE + x];
  const land = new Path2D(), wet = new Path2D();
  let any = false;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!has(x, y)) continue;
    any = true;
    const p = w.ground[y * SIZE + x] === WATER ? wet : land, cx = x + 0.5, cy = y + 0.5;
    p.moveTo(cx, cy); p.lineTo(cx + 0.001, cy);
    if (has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1)) { p.moveTo(x + 1, y + 1); p.lineTo(x + 1.001, y + 1); }   // the middle of a wide road
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      if (!has(x + dx, y + dy) || (dx && dy && (has(x + dx, y) || has(x, y + dy)))) continue;
      p.moveTo(cx, cy); p.lineTo(cx + dx / 2, cy + dy / 2);
    }
  }
  if (!any) return;
  g.lineCap = g.lineJoin = 'round';
  for (const [p, c, l] of [[land, '#9f8a63', 0.86], [wet, '#5b3b22', 0.86], [land, '#dcc89c', 0.7], [wet, '#b07b47', 0.7]]) { g.strokeStyle = c; g.lineWidth = l; g.stroke(p); }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (has(x, y)) {
    const h = hash(y * SIZE + x);
    if (w.ground[y * SIZE + x] === WATER) { g.strokeStyle = '#7a5230'; g.lineWidth = 0.05; g.beginPath(); for (const o of [0.3, 0.5, 0.7]) { g.moveTo(x + o, y + 0.24); g.lineTo(x + o, y + 0.76); } g.stroke(); }
    else { ell(g, x + 0.3 + (h & 7) / 20, y + 0.35 + ((h >> 3) & 7) / 25, 0.08, 0.05, '#b9a274'); ell(g, x + 0.6 - (h & 3) / 12, y + 0.6, 0.06, 0.04, '#efdfb9'); }
  }
}

// ---------------------------------------------------------------- a frame

function smoothed(V, o, dt) {
  const p = V.seen.get(o.id);
  if (!p || Math.hypot(p.x - o.x, p.y - o.y) > 3) { const n = { x: o.x, y: o.y }; V.seen.set(o.id, n); return n; }
  const k = 1 - Math.exp(-dt * 16);
  p.x += (o.x - p.x) * k; p.y += (o.y - p.y) * k;
  return p;
}

export function drawFrame(V, w, me, ui, t, dt) {
  const { g } = V;
  if (V.world !== w) { V.world = w; V.land = paintLand(w); V.seen.clear(); V.tintAt = -1; V.away = false; }
  if (Math.abs(w.t - V.tintAt) > 0.9 || V.tintAt < 0) { V.tint = paintTint(w, V.tint); V.tintAt = w.t; if (V.seen.size > 800) V.seen.clear(); }
  V.tile = (V.w < 520 ? 34 : 42) * V.zoom;
  const eye = smoothed(V, me, dt);
  look(V, eye, ui.placing, dt);
  g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  g.fillStyle = 'rgb(62,150,166)'; g.fillRect(0, 0, V.w, V.h);
  g.setTransform(V.dpr * V.tile, 0, 0, V.dpr * V.tile, V.dpr * (V.w / 2 - V.x * V.tile), V.dpr * (V.h / 2 - V.y * V.tile));
  g.imageSmoothingEnabled = true;
  g.drawImage(V.land, 0, 0, SIZE, SIZE); g.drawImage(V.tint, 0, 0, SIZE, SIZE);

  const hw = V.w / V.tile / 2, hh = V.h / V.tile / 2;
  const x0 = Math.max(0, Math.floor(V.x - hw - 1)), x1 = Math.min(SIZE - 1, Math.ceil(V.x + hw + 1)), y0 = Math.max(0, Math.floor(V.y - hh - 1)), y1 = Math.min(SIZE - 1, Math.ceil(V.y + hh + 2.5));
  const seen = (o, pad = 2) => o.x > x0 - pad && o.x < x1 + pad && o.y > y0 - pad && o.y < y1 + pad;

  drawRoads(g, w, x0, y0, x1, y1);

  // borders between zones, and between a zone and the wild
  g.beginPath();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const z = w.zone[y * SIZE + x];
    if (z !== (x + 1 < SIZE ? w.zone[y * SIZE + x + 1] : 0)) { g.moveTo(x + 1, y); g.lineTo(x + 1, y + 1); }
    if (z !== (y + 1 < SIZE ? w.zone[(y + 1) * SIZE + x] : 0)) { g.moveTo(x, y + 1); g.lineTo(x + 1, y + 1); }
  }
  g.lineCap = 'round'; g.strokeStyle = '#d6402f'; g.lineWidth = 0.09; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 0.09; g.setLineDash([0.25, 0.25]); g.stroke(); g.setLineDash([]);

  const all = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * SIZE + x, k = w.kind[i], h = hash(i + 5);
    if (!k && w.ground[i] === GRASS && h % 7 === 0) { g.strokeStyle = '#7fa650'; g.lineWidth = 0.04; g.beginPath(); g.moveTo(x + 0.3, y + 0.6); g.lineTo(x + 0.25, y + 0.42); g.moveTo(x + 0.38, y + 0.6); g.lineTo(x + 0.4, y + 0.38); g.moveTo(x + 0.46, y + 0.6); g.lineTo(x + 0.54, y + 0.44); g.stroke(); }
    if (k) all.push({ x: x + 0.5, y: y + 0.7, f: () => drawNode(g, k, w.left[i], i, t) });
  }
  for (const m of w.markets) if (seen(m, 6)) {
    all.push({ x: m.x, y: m.y, f: () => drawMarket(g, m, t) });
    for (const [k, o] of Object.entries(SQUARE)) if (k !== 'market') all.push({ x: m.x + o.x, y: m.y + o.y, f: () => drawStation(g, k, m, t) });
  }
  const piles = [];
  for (const s of w.settlers) for (const id in s.piles) if (seen(s.piles[id])) { const m = market(w, +id), p = s.piles[id]; piles.push({ s, m, p, value: treasure(s, m) }); }
  const lay = (x, y, value, s) => { const c = pileSprite(V, value, tunicOf(s, s === me)); g.drawImage(c, x - PILE.l, y - PILE.t, c.width / (V.tile * V.dpr), c.height / (V.tile * V.dpr)); };
  for (const o of piles) all.push({ x: o.p.x, y: o.p.y, f: () => lay(0, 0, o.value, o.s) });
  for (const b of w.buildings) if (seen(b)) all.push({ x: b.x, y: b.y + 0.3, f: () => drawBuilding(g, b) });
  for (const d of w.drops) if (seen(d)) all.push({ x: d.x, y: d.y, f: () => { ell(g, 0.04, 0, 0.3, 0.1, '#23302b44'); ell(g, 0, -0.15, 0.26, 0.2, '#9b6b3a'); box(g, '#d6402f', -0.1, -0.37, 0.2, 0.08); } });
  for (const a of w.animals) if (seen(a)) { const p = smoothed(V, a, dt); all.push({ x: p.x, y: p.y, f: () => (a.camp ? drawGoblin(g, a, t) : drawAnimal(g, a, t)) }); }
  for (const c of w.camps) if (seen(c, 3)) all.push({ x: c.x, y: c.y, f: () => drawLair(g, c, t) });
  for (const s of w.settlers) if (seen(s)) { const p = s === me ? eye : smoothed(V, s, dt); all.push({ x: p.x, y: p.y, f: () => drawPerson(g, w, s, s === me, t) }); }
  for (const s of w.settlers) if (seen(s) && fishing(w, s)) { const p = V.seen.get(s.id) ?? s, i = s.task.i, near = s.task.t / swingTime(s, NODES[w.kind[i]].gives); all.push({ x: p.x, y: p.y + 0.01, f: () => drawCast(g, s, (i % SIZE) + 0.5 - p.x, Math.floor(i / SIZE) + 0.5 - p.y, near, w, t) }); }
  all.sort((a, b) => a.y - b.y);
  for (const o of all) { g.save(); g.translate(o.x, o.y); o.f(); g.restore(); }

  if (ui.placing) {
    const p = ui.placing, pile = p.k === 'pile' && market(w, p.m), why = pile ? cannotPile(w, me, pile, p.x, p.y) : cannotBuild(w, me, p.k, p.x, p.y);
    g.globalAlpha = 0.65; g.save(); g.translate(p.x, p.y + (pile ? 0 : 0.3));
    if (pile) lay(0, 0, treasure(me, pile), me);
    else if (p.k === 'market') drawMarket(g, { look: 1 }, t); else drawBuilding(g, { k: p.k, id: 0, look: 1 });
    g.restore(); g.globalAlpha = 1;
    g.strokeStyle = why ? '#d6402f' : '#ffffff'; g.lineWidth = 0.08; g.strokeRect(p.x - 1, p.y - 1, 2, 2);
  }
  drawLabels(V, w, me, ui, t, seen, piles);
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
  for (const m of w.markets) if (seen(m, 4)) { const [x, y] = at(m.x, m.y - 2.75); g.font = '20px Caprasimo, serif'; g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeText(m.name, x, y); g.fillStyle = m.reach === 0 ? '#6d6a60' : '#b52f20'; g.fillText(m.name, x, y); }
  for (const c of w.camps) if (seen(c, 4)) { const [x, y] = at(c.x, c.y - 1.75); g.font = '17px Caprasimo, serif'; g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeText(c.name, x, y); g.fillStyle = '#4b3a5c'; g.fillText(c.name, x, y); }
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
    const p = V.seen.get(s.id) ?? s, [x, y] = at(p.x, p.y - (s.moving && riding(w, s) ? 1.6 : 1.05));
    // The level everyone can see, then the name.
    const lv = String(level(s)), name = s === me ? '' : s.name; g.font = '600 13px Figtree, sans-serif';
    const a = g.measureText(lv).width, b = name ? g.measureText(name).width + 5 : 0;
    word(lv, x - b / 2, y - (s === me ? 6 : 0), 13, '#ffd97a'); if (name) word(name, x + (a + 5) / 2, y, 13, ui.pick?.id === s.id ? '#ffd97a' : '#ffffff');
    if (s.hp < HP - 1) bar(x, y - (s === me ? 24 : 18), s.hp / HP, '#d6402f');
    if (s.got && w.t - s.got.t < 0.9 && s === me) word(`+1 ${ui.nameOf(s.got.id)}`, x, y - 14 - (w.t - s.got.t) * 22, 14, '#ffd97a');
  }
  for (const a of w.animals) if (!a.dead && a.hp < ANIMALS[a.k].hp && seen(a)) { const [x, y] = at(a.x, a.y - 1); bar(x, y, a.hp / ANIMALS[a.k].hp, '#d6402f'); }
  const T = me.task;
  if (T && T.t > 0 && !me.moving) {
    const full = T.k === 'gather' ? swingTime(me, NODES[w.kind[T.i]]?.gives ?? 'wood') : T.k === 'skin' ? swingTime(me, 'hide') : T.k === 'craft' ? craftTime(me, T.id) : T.k === 'build' ? BUILDINGS[T.b].time : T.k === 'open' ? 3 : 1;
    const [x, y] = at(me.x, me.y + 0.42); bar(x, y, T.t / full, '#ffd97a');
  }
}

export function drawMap(canvas, V, w, me, quests = true) {
  const g = canvas.getContext('2d'), n = canvas.width, k = n / SIZE;
  if (!V.land) return;
  g.imageSmoothingEnabled = true;
  g.drawImage(V.land, 0, 0, n, n); g.drawImage(V.tint, 0, 0, n, n); g.drawImage(V.tint, 0, 0, n, n);
  g.fillStyle = '#3b6a3c'; w.kind.forEach((q, i) => { if (q === 1 && w.left[i]) g.fillRect((i % SIZE) * k, Math.floor(i / SIZE) * k, k * 0.8, k * 0.8); });
  g.fillStyle = '#a5d8e2'; w.kind.forEach((q, i) => { if (q > 5 && w.left[i]) g.fillRect((i % SIZE) * k, Math.floor(i / SIZE) * k, k * 0.7, k * 0.7); });
  g.fillStyle = '#fff3d0'; for (const i of w.roads) g.fillRect((i % SIZE) * k, Math.floor(i / SIZE) * k, Math.max(1.5, k), Math.max(1.5, k));
  for (const c of w.camps) if (c.seen[me.id]) { const x = c.x * k, y = c.y * k, r = Math.max(5, n / 42); poly(g, '#ffffff', x - r - 2, y + r, x, y - r - 2, x + r + 2, y + r); poly(g, '#4b3a5c', x - r + 1, y + r - 1.5, x, y - r + 1, x + r - 1, y + r - 1.5); }
  for (const s of w.settlers) { g.fillStyle = INK; g.fillRect(s.x * k - 1, s.y * k - 1, Math.max(2, n / 130), Math.max(2, n / 130)); }
  for (const m of w.markets) { const r = Math.max(3, n / 60); g.fillStyle = '#fff'; g.beginPath(); g.arc(m.x * k, m.y * k, r + 1.5, 0, 7); g.fill(); g.fillStyle = m.reach === 0 ? '#8f8d80' : '#d6402f'; g.beginPath(); g.arc(m.x * k, m.y * k, r, 0, 7); g.fill(); }
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, n / 110); g.beginPath(); g.arc(me.x * k, me.y * k, Math.max(5, n / 36), 0, 7); g.stroke();
  if (me.fell && w.t - me.fell.t < 300) { g.strokeStyle = '#d6402f'; const x = me.fell.x * k, y = me.fell.y * k, r = Math.max(4, n / 50); g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); }
}
