// The ground, the water and the roads. The land is painted in squares of a few tiles as they come
// into view: colour and relief from noise, coarse, then grass, leaves and pebbles on top, fine.
// Where there is water the squares are clear, and the sea moves underneath.
import { SIZE } from '../sim/data.js';
import { WATER, SAND, GRASS, FOREST, HILL } from '../sim/world.js';
import { bend, box, clamp, dice, ease, ell, hash, line, sheet, CALM } from './paint.js';

const CELL = 8, COARSE = 20;   // tiles in a square, and how many points of colour a tile has
const PAD = 8, WIDE = SIZE + 2 * PAD;   // the sea goes on past the edge of the map
const M = 255, GRAIN = Float32Array.from({ length: 65536 }, (_, i) => hash(i * 31 + 5) / 2147483648);
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), r = (yi & M) << 8, s = ((yi + 1) & M) << 8, l = xi & M, k = (xi + 1) & M;
  const a = GRAIN[r | l], b = GRAIN[r | k], c = GRAIN[s | l], d = GRAIN[s | k];
  return a + (b - a) * p + (c - a + (a - b - c + d) * p) * q;
}

const TONES = {   // each kind of ground runs between three colours
  [SAND]: [[193, 170, 124], [168, 145, 106], [208, 188, 144]],
  [GRASS]: [[103, 119, 61], [77, 98, 54], [135, 132, 72]],
  [FOREST]: [[62, 82, 47], [44, 64, 43], [88, 79, 50]],
  [HILL]: [[120, 115, 109], [93, 90, 94], [106, 111, 81]],
};
const DEEP = [16, 46, 70], SEA = [[86, 160, 146], [42, 114, 122], [25, 78, 100], DEEP];

const grounds = (w) => { const g = new Uint8Array(WIDE * WIDE).fill(WATER); for (let y = 0; y < SIZE; y++) g.set(w.ground.subarray(y * SIZE, (y + 1) * SIZE), (y + PAD) * WIDE + PAD); return g; };
// How far every water tile is from land.
function depths(w) {
  const SIZE = WIDE, d = new Float32Array(SIZE * SIZE).fill(9), g = grounds(w);
  for (let i = 0; i < d.length; i++) if (g[i] !== WATER) d[i] = 0;
  const pull = (x, y, dx, dy, c) => { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < SIZE && b < SIZE) d[y * SIZE + x] = Math.min(d[y * SIZE + x], d[b * SIZE + a] + c); };
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { pull(x, y, -1, 0, 1); pull(x, y, 0, -1, 1); pull(x, y, -1, -1, 1.41); pull(x, y, 1, -1, 1.41); }
  for (let y = SIZE - 1; y >= 0; y--) for (let x = SIZE - 1; x >= 0; x--) { pull(x, y, 1, 0, 1); pull(x, y, 0, 1, 1); pull(x, y, 1, 1, 1.41); pull(x, y, -1, 1, 1.41); }
  return d;
}

// What the ground is at any point. The edges of the tiles are bent and rounded on the way.
const at = { wet: 0, deep: 0, hill: 0, r: 0, g: 0, b: 0, k: 0, rough: 0 }, share = new Float32Array(5);
function sample(L, X, Y, colour = true) {
  const x = X - 0.5 + (noise(X * 0.55 + 9, Y * 0.55) - 0.5) * 1.05 + (noise(X * 2.1, Y * 2.1 + 40) - 0.5) * 0.45, y = Y - 0.5 + (noise(X * 0.55, Y * 0.55 + 90) - 0.5) * 1.05 + (noise(X * 2.1 + 70, Y * 2.1) - 0.5) * 0.45;
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, { ground } = L;
  share.fill(0); at.deep = 0;
  for (let n = 0; n < 4; n++) {
    const a = clamp(xi + (n & 1) + PAD, 0, WIDE - 1), b = clamp(yi + (n >> 1) + PAD, 0, WIDE - 1), f = (n & 1 ? u : 1 - u) * (n >> 1 ? v : 1 - v), i = b * WIDE + a;
    share[ground[i]] += f; at.deep += L.deep[i] * f;
  }
  at.wet = share[WATER]; at.hill = share[HILL]; at.k = WATER;
  let top = 0;
  for (let k = SAND; k <= HILL; k++) if (share[k] > top) { top = share[k]; at.k = k; }
  if (!colour) return at;
  // each layer of noise is turned another way, so that its grid cannot be seen
  const p1 = X * 0.8 - Y * 0.6, q1 = X * 0.6 + Y * 0.8, p2 = X * 0.39 + Y * 0.92, q2 = Y * 0.39 - X * 0.92;
  const wide = noise(p1 * 0.19 + 3, q1 * 0.19), mid = noise(p2 * 0.8 + 50, q2 * 0.8), fine = noise(p1 * 3.3, q1 * 3.3 + 20);
  at.rough = mid * 0.26 + wide * 0.5 + (at.hill > 0.2 ? ease(0.2, 0.75, at.hill) * ((1 - Math.abs(noise(p2 * 0.95 + fine * 0.5, q2 * 0.95 + mid) * 2 - 1)) * 0.26 + fine * 0.05) + fine * 0.03 : fine * 0.03); at.r = at.g = at.b = 0;
  let sum = 0;
  for (let k = SAND; k <= HILL; k++) if (share[k] > 0) {
    const s = Math.max(0, share[k] + (k & 1 ? 1 : -1) * (fine - 0.5) * 0.34) ** 3 + 1e-5, [a, b, c] = TONES[k], p = ease(0.35, 0.75, mid * 0.6 + wide * 0.4), q = ease(0.55, 0.85, wide * 0.65 + fine * 0.35) * 0.85;
    for (let j = 0; j < 3; j++) { const base = a[j] + (b[j] - a[j]) * p, v2 = base + (c[j] - base) * q; if (!j) at.r += v2 * s; else if (j === 1) at.g += v2 * s; else at.b += v2 * s; }
    sum += s;
  }
  at.r /= sum || 1; at.g /= sum || 1; at.b /= sum || 1;
  return at;
}
// The same for the 3D ground: how wet it is, how far out at sea, and how much of each kind of land is in it.
export function probe(L, x, y) { sample(L, x, y, false); return { wet: at.wet, deep: at.deep, hill: at.hill, share }; }
export { noise, PAD, WIDE, WATER };
const tint = (c, t) => { at.r += (c[0] - at.r) * t; at.g += (c[1] - at.g) * t; at.b += (c[2] - at.b) * t; };

// Colour, light and shade for a piece of the map. Sunlight comes from the upper left.
function paint(L, x0, y0, tiles, res, sea) {
  const n = Math.round(tiles * res), c = sheet(n, n), g = c.getContext('2d'), img = g.createImageData(n, n), px = img.data, W = n + 2, high = new Float32Array(W * W);
  let foam = null, wet = 0;
  for (let y = -2; y < n; y++) for (let x = -2; x < n; x++) {
    const X = x0 + (x + 0.5) / res, Y = y0 + (y + 0.5) / res, s = sample(L, X, Y), h = ease(0.3, 0.7, s.hill) * 0.9 + s.rough + ease(0.62, 0.38, s.wet) * 0.25;
    high[(y + 2) * W + x + 2] = h;
    if (x < 0 || y < 0) continue;
    const o = (y * n + x) * 4, grit = (hash((Y * res | 0) * 7919 + (X * res | 0)) & 15) - 7.5;
    if (s.wet > 0.24) tint(s.hill > 0.2 ? [74, 70, 76] : [150, 124, 88], ease(0.24, 0.48, s.wet) * 0.85);
    let light = clamp((h - high[y * W + x]) * (3.1 * Math.min(1, res / 20)), -0.4, 0.24), a = 255;
    if (s.wet > 0.46) {
      wet++;
      if (sea) {   // for the map, land and water in one picture
        const d = clamp(s.deep / 2.2, 0, 2.999), k = Math.floor(d), f = ease(0.46, 0.54, s.wet); light *= 1 - f;
        tint(SEA[k].map((v, j) => v + (SEA[k + 1][j] - v) * (d - k)), f);
      } else {
        a = 255 * (1 - ease(0.47, 0.54, s.wet)); light = 0;
        const edge = ease(0.48, 0.53, s.wet) * (1 - ease(0.55, 0.72 + (noise(X * 2.4, Y * 2.4) - 0.5) * 0.3, s.wet));
        if (edge > 0.02) { const t = Math.max(a / 255, edge * 0.85); tint([222, 240, 230], edge); a = 255 * t; }
        if (s.deep > 0.6 && s.deep < 1.9) {   // two lines of foam further out, which come and go
          foam ??= [0, 1].map(() => { const f = sheet(n, n); f.g = f.getContext('2d'); f.img = f.g.createImageData(n, n); f.img.data.fill(255); for (let i = 3; i < f.img.data.length; i += 4) f.img.data[i] = 0; return f; });
          const broken = ease(0.35, 0.6, noise(X * 1.3 + 30, Y * 1.3)); foam.forEach((f, j) => { const m = 0.95 + j * 0.45; f.img.data[o + 3] = 200 * broken * Math.max(0, 1 - Math.abs(s.deep - m) / 0.13); });
        }
      }
    }
    const k = 1 + light;
    px[o] = s.r * k + grit * 0.6; px[o + 1] = s.g * k + grit * 0.6; px[o + 2] = s.b * k + grit * 0.4; px[o + 3] = a;
  }
  g.putImageData(img, 0, 0);
  foam?.forEach((f) => { f.g.putImageData(f.img, 0, 0); });
  return { c, foam, wet };
}

const fern = (g, x, y, k) => { for (let n = 0; n < 6; n++) { const a = -2.75 + n * 0.47, u = Math.cos(a) * 0.2 * k, v = Math.sin(a) * 0.15 * k, c = n < 3 ? '#6d8a40' : '#3a5a30'; bend(g, '#1c2f1c', 0.03, x, y, x + u * 0.6, y + v * 1.3, x + u * 1.1, y + v * 0.75); for (let j = 1; j < 5; j++) { const f = j / 5, p = x + u * 1.05 * f, q = y + v * 1.5 * f - v * 0.7 * f * f, l = 0.05 * k * (1.15 - f); line(g, c, 0.02, p - l * 0.5, q + l * 0.8, p, q, p + l * 0.8, q + l * 0.5); } } };

// Grass, leaves, pebbles and shells, many at a time in a few colours.
const BLADES = { [GRASS]: ['#869a4a', '#5a7a37', '#3f5f2e', '#a8a857'], [FOREST]: ['#55713a', '#35522d', '#283f28', '#75803f'], [HILL]: ['#8a8c5c', '#686c4b', '#4f5340', '#a39d6c'] };
function strew(L, g, x0, y0) {
  const blades = new Map(), blade = (c, x, y, h, lean) => { if (!blades.has(c)) blades.set(c, new Path2D()); const p = blades.get(c); p.moveTo(x, y); p.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h); };
  const after = [];
  for (let ty = y0 - 1; ty <= y0 + CELL; ty++) for (let tx = x0 - 1; tx <= x0 + CELL; tx++) {
    const r = dice(ty * 4099 + tx * 7);
    for (let n = 0; n < 9; n++) {
      const x = tx + r(), y = ty + r(), s = sample(L, x, y, false), q = r();
      if (s.wet > 0.3) continue;
      if (s.k === GRASS || s.k === FOREST) {
        const tones = BLADES[s.k], tall = s.k === GRASS ? 0.13 : 0.11;
        if (q < 0.72) for (let j = 0; j < 4; j++) blade(tones[(n + (j > 2 ? 3 : 0)) % 4], x + (j - 1.5) * 0.035, y, tall * r(1.25, 0.6), (j - 1.5) * 0.045);
        else if (s.k === FOREST && q > 0.955) after.push(() => fern(g, x, y, r(1.15, 0.75)));
        else if (s.k === FOREST) { const c = ['#7d5427', '#5c3a20', '#a3702f', '#4d6330'][Math.floor(r(4))], turn = r(3); after.push(() => ell(g, x, y, 0.045, 0.022, c, turn)); }
        else if (q > 0.93) { const c = ['#efe8d2', '#e8bf4c', '#c9546a', '#9478d0'][Math.floor(noise(tx * 0.3, ty * 0.3) * 3.99)]; after.push(() => { for (const [a, b] of [[-0.024, 0], [0.024, 0], [0, -0.022], [0, 0.022]]) ell(g, x + a, y - 0.05 + b, 0.021, 0.021, c); ell(g, x, y - 0.05, 0.015, 0.015, '#e2a52e'); }); }
      } else if (s.k === HILL) {
        if (q < 0.3) for (let j = 0; j < 3; j++) blade(BLADES[HILL][(n + j) % 4], x + (j - 1) * 0.03, y, 0.1 * r(1.2, 0.6), (j - 1) * 0.05);
        else if (q < 0.55) { const a = r(0.07, 0.025); after.push(() => { ell(g, x + 0.015, y + 0.018, a * 1.12, a * 0.74, '#1a142499'); ell(g, x, y, a, a * 0.62, q < 0.42 ? '#8d8885' : '#6a6569'); ell(g, x - a * 0.25, y - a * 0.2, a * 0.5, a * 0.24, '#b5aea4'); }); }
        else if (q > 0.93) { const a = r(0.2, -0.2), b = r(0.12, 0.04); after.push(() => { line(g, '#2a2430aa', 0.018, x, y, x + 0.12, y + b, x + 0.2 + a, y + b * 1.6, x + 0.36, y + b); line(g, '#c9c0ad55', 0.014, x, y + 0.02, x + 0.12, y + b + 0.02, x + 0.2 + a, y + b * 1.6 + 0.02); }); }
      } else if (q < 0.3) after.push(() => bend(g, '#8f744a55', 0.022, x, y, x + 0.14, y - 0.05, x + 0.3, y));
      else if (q < 0.4) after.push(() => { ell(g, x, y, 0.035, 0.025, '#b9a98c'); ell(g, x - 0.01, y - 0.008, 0.016, 0.01, '#fdf6e2'); });
      else if (q > 0.985) after.push(() => { ell(g, x, y, 0.055, 0.045, '#f6d9cf'); line(g, '#cf9d8d', 0.012, x, y + 0.03, x - 0.03, y - 0.03); line(g, '#cf9d8d', 0.012, x, y + 0.03, x + 0.03, y - 0.03); });
    }
    if (hash(ty * 977 + tx) % 53 === 0) { const x = tx + 0.4, y = ty + 0.4, s = sample(L, x, y, false); if (s.k === FOREST && s.wet < 0.1) after.push(() => { for (const [a, b, z] of [[0, 0, 1], [0.12, 0.04, 0.7]]) { box(g, '#f3ead6', x + a - 0.02 * z, y + b - 0.09 * z, 0.04 * z, 0.09 * z); ell(g, x + a, y + b - 0.1 * z, 0.07 * z, 0.045 * z, '#a92a20'); ell(g, x + a - 0.02 * z, y + b - 0.115 * z, 0.014 * z, 0.01 * z, '#fff4d6'); } }); }
  }
  g.lineCap = 'round'; g.lineWidth = 0.026;
  for (const [c, p] of blades) { g.strokeStyle = c; g.stroke(p); }
  for (const f of after) f();
}

// Waves, as a cloth that repeats: rows of crests, each a bent stroke that swells and dies away,
// light above and dark below.
function ripples() {
  const n = 256, c = sheet(n, n), g = c.getContext('2d'), r = dice(33); g.lineCap = 'round';
  for (let k = 0; k < 58; k++) {
    const x = r(n), y = ((k + r(0.8)) / 58) * n, l = r(30, 11), h = r(5.5, 2), a = r(0.3, 0.1);
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx < -40 || x + dx > n + 40 || y + dy < -10 || y + dy > n + 10) continue;
      for (const [tone, off, m] of [['4,18,40', 2.4, 0.8], ['206,240,228', 0, 1]]) for (let q = -5; q < 5; q++) { const u = q / 5, v = (q + 1) / 5, up = (t) => y + dy + off - h * (1 - t * t) + Math.sin(t * 5 + k) * 0.8; g.strokeStyle = `rgba(${tone},${a * m * (1 - Math.abs(u + 0.1) ** 2)})`; g.lineWidth = 2.6 * (1 - Math.abs(u + 0.1)) + 0.5; g.beginPath(); g.moveTo(x + dx + u * l, up(u)); g.lineTo(x + dx + v * l, up(v)); g.stroke(); }
    }
  }
  return c;
}

// Stones laid close, for roads and squares, repeating every two tiles.
export function stone(g, x, y, a, b, turn, r, old = 0) {
  const c = ['#8f877b', '#7d766e', '#a1988a', '#6d6768', '#93877c'][Math.floor(r(5))];
  g.save(); g.translate(x, y); g.rotate(turn); ell(g, 0.012, 0.018, a * 1.04, b * 1.04, '#1f1720aa'); ell(g, 0, 0, a, b, old > 0.4 && r() < old ? '#6d7658' : r() > 0.9 ? '#737a5a' : c); ell(g, -a * 0.2, -b * 0.28, a * 0.6, b * 0.42, '#ffe9b830'); g.restore();
}
function cobbles() {
  const n = 160, c = sheet(n, n), g = c.getContext('2d'), r = dice(41);
  g.scale(n / 2, n / 2); g.fillStyle = '#463b34'; g.fillRect(0, 0, 2, 2);
  for (let j = 0; j < 10; j++) for (let i = 0; i < 8; i++) {
    const x = i * 0.25 + (j % 2) * 0.125 + r(0.03, -0.03), y = j * 0.2 + r(0.02, -0.02), a = r(0.118, 0.098), b = r(0.093, 0.078), turn = r(0.2, -0.2), seed = Math.floor(r(9999));
    for (const dx of [-2, 0, 2]) for (const dy of [-2, 0, 2]) if (x + dx > -0.3 && x + dx < 2.3 && y + dy > -0.3 && y + dy < 2.3) stone(g, x + dx, y + dy, a, b, turn, dice(seed));
  }
  return c;
}
function planks() {
  const n = 96, c = sheet(n, n), g = c.getContext('2d'), r = dice(8);
  g.scale(n, n); for (let i = 0; i < 4; i++) { box(g, ['#7a563a', '#6a4930', '#875f40', '#704e35'][i], i / 4, 0, 0.25, 1); box(g, '#20151499', i / 4, 0, 0.025, 1); box(g, '#ffffff1c', i / 4 + 0.03, 0, 0.03, 1); for (let k = 0; k < 3; k++) line(g, '#2a1a1666', 0.01, i / 4 + r(0.2, 0.06), r(0.5), i / 4 + r(0.2, 0.06), r(1, 0.5)); }
  return c;
}

const patterns = new Map();
const cloth = (g, name, make, tiles) => { if (!patterns.has(name)) { const c = make(); patterns.set(name, { p: g.createPattern(c, 'repeat'), k: tiles / c.width }); } return patterns.get(name); };

let nets = null;
function netsOf(g, s) {   // two layers of it, at the size they are used
  if (nets?.s !== s) { nets = [4, 5.5].map((k) => { const c = sheet(Math.round(k * s), Math.round(k * s)); c.getContext('2d').drawImage(water ??= ripples(), 0, 0, c.width, c.height); return g.createPattern(c, 'repeat'); }); nets.s = s; }
  return nets;
}
let water = null;

export function makeLand(w) {
  const L = { w, ground: grounds(w), deep: depths(w), cells: new Map(), under: new Map(), tick: 0, px: 0 };
  L.map = paint(L, -PAD, -PAD, WIDE, 5, true).c; L.pad = PAD * 5;
  L.deepest = `rgb(${DEEP.join()})`;
  return L;
}

const colours = (L, cx, cy) => { const e = 1 / COARSE; return paint(L, cx * CELL - e, cy * CELL - e, CELL + 2 * e, COARSE, false); };
function cell(L, cx, cy, px, under = colours(L, cx, cy)) {
  const x0 = cx * CELL, y0 = cy * CELL, e = 1 / COARSE, { c: base, foam, wet } = under, c = sheet(CELL * px, CELL * px), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(base, -e * px, -e * px, c.width + 2 * e * px, c.height + 2 * e * px);   // a little over the edge, so that no joints show
  g.scale(px, px); g.translate(-x0, -y0); strew(L, g, x0, y0);
  return { c, foam, wet, at: 0 };
}

// Lays the ground under a view. x and y give the tile in the middle, one tile being `tile` wide.
// Squares that are not ready yet show the coarse map for a moment.
export function drawLand(L, g, V, t) {
  const px = Math.min(96, V.px), s = V.tile * V.dpr, { ox, oy } = V, start = performance.now(), most = Math.ceil(SIZE / CELL);
  if (L.px !== px) { L.cells.clear(); L.px = px; }
  L.tick++;
  const side = (o, n) => [Math.floor(-o / s / CELL), Math.floor((n - o) / s / CELL)], [x0, x1] = side(ox, V.w * V.dpr), [y0, y1] = side(oy, V.h * V.dpr), snap = (o, n) => Math.round(o + n * CELL * s);
  const spots = [];
  for (let cy = y0 - 1; cy <= y1 + 1; cy++) for (let cx = x0 - 1; cx <= x1 + 1; cx++) if (cx >= -1 && cy >= -1 && cx <= most && cy <= most) spots.push({ cx, cy, near: cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1 });
  spots.sort((a, b) => b.near - a.near);
  for (const o of spots) {   // a few new ones each frame, what is in view first
    const key = o.cy * 64 + o.cx + 65;
    o.cell = L.cells.get(key);
    if (!o.cell && performance.now() - start < (o.near ? 9 : 3)) {   // first its colours, then what grows on it
      const under = L.under.get(key); if (under) L.cells.set(key, o.cell = cell(L, o.cx, o.cy, px, under)); else L.under.set(key, colours(L, o.cx, o.cy));
    }
    if (o.cell) o.cell.at = L.tick;
  }
  if (L.cells.size > spots.length + 10) for (const [k, c] of L.cells) if (L.tick - c.at > 240) { L.cells.delete(k); L.under.delete(k); }

  g.setTransform(1, 0, 0, 1, 0, 0);
  const near = spots.filter((o) => o.near), sea = near.filter((o) => !o.cell || o.cell.wet), out = x0 < -1 || y0 < -1 || x1 > most || y1 > most;
  if (sea.length || out) {
    if (out) { g.fillStyle = L.deepest; g.fillRect(0, 0, V.canvas.width, V.canvas.height); }
    g.drawImage(L.map, ox - PAD * s, oy - PAD * s, WIDE * s, WIDE * s);
    const move = CALM ? 0 : t;
    for (const [j, p] of netsOf(g, s).entries()) {
      p.setTransform(new DOMMatrix([1, 0, 0, 1, Math.round(ox + [0.11, -0.08][j] * move * s), Math.round(oy + [0.05, 0.07][j] * move * s)])); g.fillStyle = p;
      if (V.plain && j) break;
      if (out) g.fillRect(0, 0, V.canvas.width, V.canvas.height); else for (const o of sea) { const a = snap(ox, o.cx), b = snap(oy, o.cy); g.fillRect(a, b, snap(ox, o.cx + 1) - a, snap(oy, o.cy + 1) - b); }
    }
  }
  for (const o of near) if (o.cell) {
    const a = snap(ox, o.cx), b = snap(oy, o.cy), wide = snap(ox, o.cx + 1) - a, tall = snap(oy, o.cy + 1) - b;
    o.cell.foam?.forEach((f, j) => { const v = CALM ? 0.5 : Math.sin(t * 0.9 + j * 2.1); if (v > 0) { g.globalAlpha = v * 0.75; g.drawImage(f, 1, 1, f.width - 2, f.height - 2, a, b, wide, tall); } });
    g.globalAlpha = 1; g.drawImage(o.cell.c, a, b, wide, tall);
  }
}

// ---- roads. A tile with two neighbours takes the bend between them; others meet in the middle.
// Over water a road is a plank bridge.
export function drawRoads(g, w, x0, y0, x1, y1) {
  const has = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && w.road[y * SIZE + x], land = new Path2D(), wet = new Path2D();
  let any = false;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!has(x, y)) continue;
    any = true;
    const p = w.ground[y * SIZE + x] === WATER ? wet : land, cx = x + 0.5, cy = y + 0.5, ends = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (has(x + dx, y + dy) && !(dx && dy && (has(x + dx, y) || has(x, y + dy)))) ends.push([cx + dx / 2, cy + dy / 2]);
    if (ends.length === 2) { p.moveTo(...ends[0]); p.quadraticCurveTo(cx, cy, ...ends[1]); }
    else { p.moveTo(cx, cy); p.lineTo(cx + 0.001, cy); for (const e of ends) { p.moveTo(cx, cy); p.lineTo(...e); } }
    if (has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1)) { p.moveTo(x + 1, y + 1); p.lineTo(x + 1.001, y + 1); }   // the middle of a wide road
  }
  if (!any) return;
  g.lineCap = g.lineJoin = 'round';
  const draw = (p, c, l) => { g.strokeStyle = c; g.lineWidth = l; g.stroke(p); }, use = (name, make, tiles) => { const { p, k } = cloth(g, name, make, tiles); p.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0])); return p; };
  draw(land, '#4a3d2e55', 1.04); draw(land, '#4f4336', 0.88); draw(land, use('cobbles', cobbles, 2), 0.76);
  draw(wet, '#0a1c2a77', 1.08); draw(wet, '#2f1f18', 0.96); draw(wet, use('planks', planks, 1), 0.8);
}
