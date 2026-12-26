// What settlers and goblins build. `look` runs from 1, well kept, down to 0, long abandoned.
import { bend, box, curve, dark, dice, ell, fade, hash, INK, line, mix, pale, picture, poly, clamp, CALM } from './paint.js';
import { stone } from './land.js';

const WOOD = '#8a5c3a', TIMBER = '#6b4630', PLASTER = '#f4e6c6', ROCK = '#c9c1b1';
const grey = (c, old) => mix(c, '#8f8b7f', old * 0.85);

function ivy(g, r, x, y, a, b, n = 40) { for (let k = 0; k < n; k++) { const t = r(6.28), d = Math.sqrt(r()); ell(g, x + Math.cos(t) * d * a, y + Math.sin(t) * d * b, 0.045, 0.032, ['#3f6b38', '#55853f', '#79a04a', '#2f5530'][k % 4], r(3)); } }
// Rows of tiles from the eaves up to the ridge, each row over the one below. Old roofs have holes.
function tiles(g, r, c, old, [l, w], y0, [a, b], y1, rows = 6) {
  poly(g, dark(c, 0.62), l, y0, w, y0, b, y1, a, y1);
  for (let j = 0; j < rows; j++) {
    const f = j / rows, y = y0 + (y1 - y0) * f, up = (y1 - y0) / rows, x0 = l + (a - l) * f, x1 = w + (b - w) * f, n = Math.round((x1 - x0) / 0.145), each = (x1 - x0) / n;
    for (let i = -(j % 2) * 0.5; i < n; i++) {
      const s = Math.max(x0, x0 + i * each), e = Math.min(x1, x0 + (i + 1) * each), q = r();
      if (e - s < 0.02 || (old > 0.3 && q < (old - 0.25) * 0.75)) continue;
      const lit = 0.5 - (s + e) / 2 / (w - l), tone = mix(lit > 0 ? pale(c, lit * 0.34) : dark(c, -lit * 0.42), q < 0.5 ? '#ffffff' : '#2a1f33', Math.abs(q - 0.5) * 0.2);
      curve(g, tone, s, y + up * 1.15, s, y + up * 1.15, e, y + up * 1.15, e, y + up * 0.2, e, y + 0.005, (s + e) / 2, y + 0.05, s, y + 0.005, s, y + up * 0.2, s, y + up * 1.15);
      bend(g, '#2a1f3340', 0.012, s, y + 0.005, (s + e) / 2, y + 0.05, e, y + 0.005);
    }
  }
}
function masonry(g, r, c, x, y, w, h, row = 0.13) {
  box(g, dark(c, 0.42), x, y, w, h);
  for (let j = 0; j * row < h - 0.01; j++) for (let u = -(j % 2) * 0.1 - r(0.05); u < w;) { const l = r(0.27, 0.17), a = Math.max(0, u), b = Math.min(w, u + l); if (b - a > 0.04) { const t = r(); box(g, mix(t < 0.5 ? pale(c, 0.25) : c, '#2a1f33', t * 0.16), x + a + 0.01, y + j * row + 0.01, b - a - 0.02, Math.min(row, h - j * row) - 0.02); box(g, '#ffffff33', x + a + 0.01, y + j * row + 0.01, b - a - 0.02, 0.018); } u += l; }
}
const beam = (g, c, x, y, w, h) => { box(g, dark(c, 0.35), x, y, w, h); box(g, c, x, y, w - Math.min(w, h) * 0.22, h - Math.min(w, h) * 0.22); };
function pane(g, x, y, w, h, old, shutter) {
  if (shutter && old < 0.75) for (const s of [-1, 1]) { const u = s < 0 ? x - w * 0.52 : x + w * 1.04; box(g, dark(shutter, 0.35), u, y - 0.01, w * 0.48, h + 0.02); box(g, grey(shutter, old), u + 0.012, y, w * 0.48 - 0.024, h); for (let k = 1; k < 4; k++) box(g, '#2a1f3333', u + 0.02, y + (h * k) / 4, w * 0.48 - 0.04, 0.012); }
  box(g, dark(TIMBER, 0.2), x - 0.025, y - 0.025, w + 0.05, h + 0.05);
  g.fillStyle = old > 0.55 ? '#231c22' : fade(g, x, y, x + w, y + h, '#ffe9a6', '#ffc861', '#f0a640'); g.fillRect(x, y, w, h);
  if (old <= 0.55) poly(g, '#ffffff66', x, y + h * 0.55, x + w * 0.55, y, x + w * 0.8, y, x, y + h * 0.8);
  box(g, dark(TIMBER, 0.1), x + w / 2 - 0.011, y, 0.022, h); box(g, dark(TIMBER, 0.1), x, y + h / 2 - 0.011, w, 0.022); box(g, '#e8d6ae', x - 0.04, y + h + 0.02, w + 0.08, 0.03);
}
function door(g, x, w, h, old, c = '#7b4a2c') {
  curve(g, dark(TIMBER, 0.3), x - w / 2 - 0.035, 0, x - w / 2 - 0.035, -h * 0.8, x - w / 2 - 0.03, -h * 0.8, x - w * 0.4, -h - 0.05, x, -h - 0.05, x + w * 0.4, -h - 0.05, x + w / 2 + 0.03, -h * 0.8, x + w / 2 + 0.035, -h * 0.8, x + w / 2 + 0.035, 0);
  curve(g, old > 0.6 ? '#1e171b' : fade(g, x - w / 2, 0, x + w / 2, 0, pale(c, 0.12), c, dark(c, 0.2)), x - w / 2, 0, x - w / 2, -h * 0.75, x - w / 2, -h * 0.75, x - w * 0.42, -h, x, -h, x + w * 0.42, -h, x + w / 2, -h * 0.75, x + w / 2, -h * 0.75, x + w / 2, 0);
  if (old > 0.6) return;
  for (let k = 1; k < 4; k++) line(g, '#2a1f3355', 0.012, x - w / 2 + (w * k) / 4, -0.01, x - w / 2 + (w * k) / 4, -h * 0.86);
  ell(g, x + w * 0.3, -h * 0.42, 0.02, 0.02, '#f2c14e');
}
function lamp(g, x, y) { line(g, INK, 0.02, x, y - 0.09, x, y - 0.05); box(g, INK, x - 0.035, y - 0.055, 0.07, 0.02); box(g, '#ffd76a', x - 0.026, y - 0.036, 0.052, 0.06); box(g, INK, x - 0.032, y + 0.024, 0.064, 0.015); }

const ROOFS = ['#c2523a', '#b9742f', '#8c5a8e', '#3f7d86', '#a8433f', '#5e7a4a'], SHUTTERS = ['#3f7d86', '#a8433f', '#5e7a4a', '#3b5a86', '#d9a441'];
function house(g, kind, roof, shut, old) {
  const r = dice(kind * 31 + 7), wall = grey(PLASTER, old), wood = grey(TIMBER, old), top = grey(ROOFS[roof], old), gable = kind % 2;
  ell(g, 0, 0.09, 1.02, 0.14, '#7c6a4a55');
  // chimney, behind the roof
  if (old < 0.85) { const x = gable ? 0.5 : -0.52, h = old > 0.5 ? 1.55 : 1.82; masonry(g, r, grey('#b9a08a', old), x - 0.1, -h, 0.2, 0.75, 0.1); box(g, dark('#b9a08a', 0.25), x - 0.13, -h - 0.02, 0.26, 0.06); }
  g.fillStyle = fade(g, -0.8, 0, 0.8, 0, pale(wall, 0.2), wall, dark(wall, 0.16)); g.fillRect(-0.8, -0.95, 1.6, 0.98);
  if (gable) {   // the pointed side faces the square
    poly(g, pale(wall, 0.1), -0.8, -0.86, 0, -1.72, 0.8, -0.86); poly(g, dark(wall, 0.1), 0, -1.72, 0.8, -0.86, 0, -0.86);
    beam(g, wood, -0.82, -0.93, 1.64, 0.085); beam(g, wood, -0.035, -1.6, 0.07, 0.7); line(g, wood, 0.055, -0.45, -0.92, -0.2, -1.4); line(g, wood, 0.055, 0.45, -0.92, 0.2, -1.4);
    pane(g, -0.32, -1.24, 0.17, 0.2, old); pane(g, 0.15, -1.24, 0.17, 0.2, old);
    for (const s of [-1, 1]) {
      const a = [0, -1.98], b = [s * 1.0, -0.8], c = [s * 0.84, -0.66], d = [0, -1.68];
      poly(g, dark(top, 0.35), ...a, ...b, ...c, ...d); poly(g, s < 0 ? pale(top, 0.22) : dark(top, 0.08), ...a, ...b, b[0] - s * 0.06, b[1] + 0.055, 0, -1.8);
      for (let k = 1; k < 9; k++) { const f = k / 9; if (old > 0.4 && r() < old * 0.4) continue; line(g, '#2a1f3355', 0.014, b[0] * f, -1.98 + 1.18 * f, b[0] * f - s * 0.09, -1.98 + 1.18 * f + 0.09); }
    }
    ell(g, 0, -1.98, 0.05, 0.05, dark(top, 0.2));
  }
  masonry(g, r, grey(ROCK, old), -0.82, -0.15, 1.64, 0.19, 0.095);
  for (const x of [-0.82, 0.74]) beam(g, wood, x, -0.92, 0.08, 0.78);
  beam(g, wood, -0.3, -0.92, 0.06, 0.78); beam(g, wood, 0.22, -0.92, 0.06, 0.78); if (!gable) beam(g, wood, -0.82, -0.95, 1.64, 0.07);
  line(g, wood, 0.045, -0.74, -0.18, -0.68, -0.28); line(g, wood, 0.045, 0.74, -0.18, 0.68, -0.28);
  const sh = SHUTTERS[shut]; pane(g, -0.65, -0.68, 0.21, 0.27, old, sh); pane(g, 0.44, -0.68, 0.21, 0.27, old, sh);
  if (old < 0.4) for (const x of [-0.545, 0.545]) { box(g, WOOD, x - 0.17, -0.365, 0.34, 0.06); for (let n = 0; n < 9; n++) ell(g, x - 0.15 + n * 0.0375, -0.385 - (n % 2) * 0.02, 0.026, 0.024, n % 3 ? ['#e2574c', '#ffd23f', '#f3a6c0'][(shut + n) % 3] : '#5b8f45'); }
  door(g, -0.01, 0.3, 0.6, old); box(g, '#a79e8e', -0.21, -0.03, 0.4, 0.07); box(g, '#cfc7b7', -0.21, -0.035, 0.4, 0.03);
  if (old < 0.5) lamp(g, 0.2, -0.55);
  if (!gable) {
    tiles(g, r, top, old, [-0.98, 0.98], -0.84, [-0.72, 0.72], -1.74, 6);
    line(g, dark(top, 0.25), 0.07, -0.72, -1.74, 0.72, -1.74); line(g, pale(top, 0.2), 0.03, -0.71, -1.76, 0.6, -1.76); box(g, '#2a1f3340', -0.8, -0.85, 1.6, 0.07);
    if (kind === 2 && old < 0.7) { poly(g, wall, 0.12, -1.02, 0.12, -1.32, 0.3, -1.5, 0.48, -1.32, 0.48, -1.02); pane(g, 0.22, -1.27, 0.16, 0.18, old); line(g, dark(top, 0.15), 0.07, 0.05, -1.26, 0.3, -1.53, 0.55, -1.26); }
  }
  if (old < 0.4) { ell(g, -0.7, 0.03, 0.14, 0.1, '#3f7a38'); bush(g, r, -0.7, 0); ell(g, 0.66, 0.04, 0.12, 0.09, '#3f7a38'); bush(g, r, 0.66, 0.01); }
  if (old > 0.4) ivy(g, r, -0.66, -0.4, 0.2, 0.4, 50); if (old > 0.65) { ivy(g, r, 0.5, -1.2, 0.35, 0.3, 60); ivy(g, r, 0.5, -0.1, 0.4, 0.14, 40); ivy(g, r, -0.2, -1.5, 0.3, 0.2, 30); }
}
const bush = (g, r, x, y) => { for (let n = 0; n < 22; n++) { const t = r(6.28), d = Math.sqrt(r()); ell(g, x + Math.cos(t) * d * 0.14, y + Math.sin(t) * d * 0.1, 0.035, 0.024, ['#4f8a38', '#6faa41', '#8cbb4c', '#e98aa6'][n % 7 === 6 ? 3 : n % 3], r(3)); } };
const worn = (look) => Math.round((1 - look) * 8) / 8;
export function houseOf(b, px) {
  const h = hash(b.id * 7 + 1), kind = h % 4, roof = (h >> 4) % 6, shut = (h >> 8) % 5, old = worn(b.look);
  return picture(`house ${kind} ${roof} ${shut} ${old}`, px, [1.15, 2.1, 2.3, 2.4], (g) => house(g, kind, roof, shut, old));
}
export const chimneyOf = (b) => (hash(b.id * 7 + 1) % 2 ? 0.5 : -0.52);

// ---- the square. Its paving reaches every building on it.
export function paving(m, spots, px) {
  const old = worn(m.look);
  return picture(`paving ${old}`, px, [6.2, 5, 11, 8], (g) => {
    const r = dice(5), arms = Object.values(spots).filter((o) => o.x), inside = (x, y) => {
      let d = Math.hypot(x / 2.75, (y - 0.25) / 1.75) - 1;
      for (const o of arms) { const ex = o.x * 0.96, ey = o.y + 0.25, l2 = ex * ex + ey * ey, f = clamp((x * ex + y * ey) / l2); d = Math.min(d, (Math.hypot(x - ex * f, y - ey * f) - 0.55) / 1.2, Math.hypot((x - o.x) / 1.35, (y - o.y - 0.15) / 0.62) - 1); }
      return d;
    };
    for (let y = -4; y < 2.9; y += 0.21) for (let x = -6; x < 4.6; x += 0.27) { const d = inside(x, y); if (d < 0.05 && old < 0.8) ell(g, x, y, 0.24, 0.17, '#a08c68'); }
    let odd = 0;
    for (let y = -4; y < 2.9; y += 0.185) { odd ^= 1; for (let x = -6 + odd * 0.12; x < 4.6; x += 0.245) { const d = inside(x, y) + r(0.1, -0.1); if (d < 0 && !(old > 0.2 && r() < old * 0.55)) stone(g, x + r(0.02, -0.02), y + r(0.015, -0.015), r(0.122, 0.1), r(0.088, 0.074), r(0.25, -0.25), r, old); } }
    if (old > 0.2) for (let n = 0; n < 160 * old; n++) { const x = r(4, -5.5), y = r(2, -3.5); if (inside(x, y) < 0) for (let k = -1; k < 2; k++) bend(g, ['#7fa34f', '#5f8a3f', '#9ab85e'][k + 1], 0.025, x + k * 0.03, y, x + k * 0.04, y - 0.08, x + k * 0.09, y - 0.15); }
  });
}

function stall(g, r, x, c, goods, old) {
  const wood = grey(WOOD, old), white = grey('#fff6e4', old), col = grey(c, old), L = x - 0.62, R = x + 0.62;
  for (const u of [L + 0.02, R - 0.08]) beam(g, grey(TIMBER, old), u, -1.0, 0.065, 1.06);
  box(g, dark(wood, 0.55), L + 0.08, -0.85, 1.08, 0.5);
  if (old < 0.6) { for (let n = 0; n < 4; n++) { const u = L + 0.24 + n * 0.25; line(g, INK, 0.012, u, -0.82, u, -0.7); if (goods) { ell(g, u, -0.62, 0.035, 0.085, ['#c9d6d4', '#e0a08a'][n % 2]); } else { ell(g, u, -0.63, 0.06, 0.07, ['#d6a24a', '#a8433f', '#8c5a8e', '#5e7a4a'][n]); } } }
  beam(g, wood, L - 0.03, -0.42, 1.3, 0.09); box(g, dark(wood, 0.18), L + 0.02, -0.33, 1.2, 0.38); for (let n = 0; n < 6; n++) box(g, n % 2 ? wood : pale(wood, 0.12), L + 0.03 + n * 0.198, -0.32, 0.18, 0.36);
  if (old < 0.6) for (let n = 0; n < 3; n++) {   // crates of what the land gives
    const u = L + 0.08 + n * 0.4, kinds = goods ? [['#d6402f', '#e8674f'], ['#f0c65a', '#ffe08a'], ['#7fa650', '#a3c76c']] : [['#e0853c', '#f4ab66'], ['#8d6bb0', '#b094d1'], ['#c9c1b1', '#e9e3d6']];
    box(g, dark(WOOD, 0.3), u, -0.55, 0.36, 0.15); box(g, pale(WOOD, 0.25), u + 0.015, -0.5, 0.33, 0.09); for (let k = 0; k < 9; k++) { const a = u + 0.05 + (k % 5) * 0.065 + (k > 4 ? 0.03 : 0), b = k > 4 ? -0.61 : -0.555; ell(g, a, b, 0.042, 0.04, kinds[n][0]); ell(g, a - 0.012, b - 0.014, 0.018, 0.014, kinds[n][1]); }
  }
  for (let n = 0; n < 8; n++) {   // the awning
    if (old > 0.5 && r() < old * 0.55) continue;
    const a = L - 0.08 + n * 0.175, b = a + 0.175, k = (v) => x + (v - x) * 0.84, tone = n % 2 ? white : col;
    poly(g, fade(g, 0, -1.42, 0, -0.95, pale(tone, 0.25), tone), k(a), -1.4, k(b), -1.4, b, -0.98, a, -0.98); curve(g, dark(tone, 0.12), a, -0.985, (a + b) / 2, -0.985, b, -0.985, b, -0.86, (a + b) / 2, -0.855, a, -0.86, a, -0.985);
  }
  line(g, dark(col, 0.25), 0.035, x - 0.6, -1.41, x + 0.6, -1.41);
  if (old < 0.6) { const u = x < 0 ? L - 0.18 : R + 0.16; ell(g, u, 0.02, 0.15, 0.06, dark(WOOD, 0.4)); curve(g, fade(g, u - 0.15, 0, u + 0.15, 0, pale(WOOD, 0.2), WOOD, dark(WOOD, 0.35)), u - 0.12, 0.03, u - 0.19, -0.16, u - 0.12, -0.34, u, -0.38, u + 0.12, -0.34, u + 0.19, -0.16, u + 0.12, 0.03, u, 0.08, u - 0.12, 0.03); for (const y of [-0.25, -0.06]) line(g, '#4a4a50', 0.025, u - 0.15, y, u, y + 0.025, u + 0.15, y); ell(g, u, -0.34, 0.115, 0.04, dark(WOOD, 0.45)); }
  if (old > 0.5) ivy(g, r, x - 0.3, -0.2, 0.3, 0.25, 40);
}
export const marketOf = (m, px) => { const old = worn(m.look); return picture(`market ${old}`, px, [2.4, 2.5, 4.8, 3], (g) => {
  const r = dice(3), s = grey(ROCK, old);
  stall(g, r, -1.42, '#d6402f', 0, old); stall(g, r, 1.42, '#d6402f', 1, old);
  // the cross that gives the place its right to trade
  for (const [a, y, h] of [[0.72, 0.1, 0.15], [0.54, -0.05, 0.15], [0.37, -0.2, 0.14]]) { ell(g, 0, y + 0.03, a, a * 0.24, dark(s, 0.45)); box(g, dark(s, 0.25), -a, y - h * 0.5, a * 2, h * 0.5 + 0.02); g.fillStyle = fade(g, -a, 0, a, 0, pale(s, 0.3), s, dark(s, 0.3)); g.beginPath(); g.ellipse(0, y, a, a * 0.24, 0, 0, 3.1416); g.lineTo(-a, y - h * 0.6); g.lineTo(a, y - h * 0.6); g.fill(); ell(g, 0, y - h * 0.6, a, a * 0.24, pale(s, 0.35)); ell(g, 0.03, y - h * 0.6 + 0.015, a * 0.86, a * 0.19, s); }
  poly(g, fade(g, -0.12, 0, 0.12, 0, pale(s, 0.45), s, dark(s, 0.35)), -0.12, -0.28, -0.085, -1.72, 0.085, -1.72, 0.12, -0.28); box(g, dark(s, 0.15), -0.15, -0.42, 0.3, 0.07); box(g, pale(s, 0.2), -0.15, -0.43, 0.3, 0.03);
  box(g, dark(s, 0.3), -0.4, -1.76, 0.8, 0.19); g.fillStyle = fade(g, -0.4, 0, 0.4, 0, pale(s, 0.45), s, dark(s, 0.2)); g.fillRect(-0.4, -1.78, 0.8, 0.17); poly(g, pale(s, 0.3), -0.11, -1.76, 0, -2.1, 0.11, -1.76);
  ell(g, 0, -1.69, 0.21, 0.21, dark(s, 0.3)); ell(g, -0.008, -1.7, 0.19, 0.19, pale(s, 0.25)); ell(g, 0, -1.69, 0.115, 0.115, dark('#d6402f', old * 0.5)); ell(g, -0.03, -1.725, 0.04, 0.03, '#ffffff88');
  if (old < 0.5) for (const x of [-0.33, 0.33]) lamp(g, x, -1.48);
  if (old > 0.4) { ivy(g, r, 0, -0.9, 0.12, 0.7, 60); ivy(g, r, -0.3, 0, 0.4, 0.15, 40); }
}); };
export function flag(g, x, y, c, t, size = 1, id = 0) {
  const f = (u) => (CALM ? Math.sin(u * 6) * 0.03 : Math.sin(u * 7 - t * 5 + id) * 0.05 * u * 2) * size;
  line(g, TIMBER, 0.045, x, y + 0.62 * size, x, y - 0.05); ell(g, x, y - 0.06, 0.035, 0.035, '#f2c14e');
  g.beginPath(); g.moveTo(x, y); for (let u = 0; u <= 1; u += 0.2) g.lineTo(x + u * 0.62 * size, y + f(u) + u * 0.02); for (let u = 1; u >= -0.01; u -= 0.2) g.lineTo(x + u * 0.62 * size - (u === 1 ? 0.12 * size : 0), y + 0.3 * size + f(u)); g.closePath(); g.fillStyle = c; g.fill();
  g.fillStyle = '#ffffff30'; g.beginPath(); g.moveTo(x, y); for (let u = 0; u <= 1; u += 0.2) g.lineTo(x + u * 0.62 * size, y + f(u)); for (let u = 1; u >= -0.01; u -= 0.2) g.lineTo(x + u * 0.62 * size, y + 0.08 * size + f(u)); g.fill();
}

const HALLS = {
  city(g, r, old) {
    const wall = grey(PLASTER, old), wood = grey(TIMBER, old), top = grey('#2b7683', old), s = grey(ROCK, old);
    ell(g, 0, 0.1, 1.35, 0.17, '#7c6a4a55');
    masonry(g, r, s, -1.08, -0.78, 2.16, 0.86); g.fillStyle = fade(g, -1.1, 0, 1.1, 0, pale(wall, 0.2), wall, dark(wall, 0.18)); g.fillRect(-1.1, -1.28, 2.2, 0.52);
    beam(g, wood, -1.14, -0.82, 2.28, 0.09); for (const x of [-1.12, -0.72, -0.34, 0.27, 0.65, 1.04]) beam(g, wood, x, -1.28, 0.07, 0.5); for (const [a, b] of [[-1.04, -0.74], [0.74, 1.04]]) { line(g, wood, 0.04, a, -0.84, b, -1.2); }
    tiles(g, r, top, old, [-1.3, 1.3], -1.2, [-0.92, 0.92], -1.95, 5); line(g, dark(top, 0.25), 0.07, -0.92, -1.95, 0.92, -1.95); box(g, '#2a1f3340', -1.1, -1.21, 2.2, 0.07);
    masonry(g, r, pale(s, 0.15), -0.3, -2.5, 0.6, 1.24); beam(g, wood, -0.34, -2.5, 0.68, 0.08); beam(g, wood, -0.34, -1.78, 0.68, 0.06);
    ell(g, 0, -2.12, 0.21, 0.21, dark(wood, 0.2)); ell(g, 0, -2.12, 0.175, 0.175, old > 0.6 ? '#8f8b7f' : '#fff6e0'); if (old < 0.6) { for (let n = 0; n < 12; n++) ell(g, Math.cos(n * 0.5236) * 0.14, -2.12 + Math.sin(n * 0.5236) * 0.14, 0.01, 0.01, INK); line(g, INK, 0.022, 0, -2.12, 0.05, -2.2); line(g, INK, 0.016, 0, -2.12, -0.02, -2.24); }
    tiles(g, r, top, old, [-0.42, 0.42], -2.46, [-0.03, 0.03], -3.05, 5);
    for (const x of [-0.92, -0.58, 0.44, 0.78]) pane(g, x, -0.58, 0.19, 0.32, old); for (const x of [-0.56, 0.42]) pane(g, x, -1.14, 0.15, 0.2, old);
    if (old < 0.6) for (const x of [-0.33, 0.33]) { poly(g, '#d6402f', x - 0.08, -0.74, x + 0.08, -0.74, x + 0.08, -0.32, x, -0.24, x - 0.08, -0.32); ell(g, x, -0.55, 0.045, 0.045, '#ffd76a'); }
    door(g, 0, 0.38, 0.66, old, '#7a3f2a'); for (let n = 0; n < 2; n++) { box(g, dark(s, 0.25), -0.34 + n * 0.05, 0.02 - n * 0.05, 0.68 - n * 0.1, 0.07); box(g, pale(s, 0.25), -0.34 + n * 0.05, 0.015 - n * 0.05, 0.68 - n * 0.1, 0.03); }
    if (old > 0.4) { ivy(g, r, -0.85, -0.5, 0.25, 0.5, 60); ivy(g, r, 0.8, -1.4, 0.4, 0.25, 50); }
  },
  build(g, r, old) {
    const w = grey(WOOD, old), t = grey(TIMBER, old), s = grey(ROCK, old);
    ell(g, 0, 0.12, 1.15, 0.2, '#7c6a4a66');
    for (const [y, n] of [[0.1, 4], [-0.08, 3], [-0.26, 2]]) for (let j = 0; j < n; j++) { const x = -1.02 + (4 - n) * 0.12 + j * 0.235; ell(g, x + 0.12, y - 0.085, 0.118, 0.095, dark(w, 0.45)); ell(g, x + 0.115, y - 0.09, 0.105, 0.085, '#e0bd88'); ell(g, x + 0.12, y - 0.088, 0.062, 0.05, '#cba06a'); ell(g, x + 0.12, y - 0.088, 0.024, 0.02, '#e0bd88'); }
    for (const x of [0.02, 0.92]) beam(g, t, x, -1.9, 0.09, 1.98); for (const y of [-0.55, -1.2]) { beam(g, w, -0.06, y, 1.2, 0.09); }
    line(g, t, 0.05, 0.07, -0.55, 0.96, -1.18); line(g, t, 0.05, 0.96, -1.2, 0.07, -1.85); beam(g, w, -0.28, -1.92, 1.42, 0.1);
    for (const x of [0.16, 0.36, 0.56]) { box(g, dark(s, 0.4), x, -0.68, 0.18, 0.13); box(g, x > 0.3 ? s : pale(s, 0.2), x + 0.01, -0.67, 0.15, 0.1); }
    line(g, '#d9c08c', 0.025, -0.2, -1.84, -0.2, -0.95); bend(g, '#4a4a50', 0.03, -0.2, -0.95, -0.12, -0.87, -0.21, -0.84); ell(g, -0.2, -1.85, 0.07, 0.07, '#4a4a50'); ell(g, -0.2, -1.85, 0.03, 0.03, '#a8a8ae');
    masonry(g, r, s, 0.18, -0.36, 0.6, 0.42, 0.14); beam(g, w, 0.6, -0.02, 0.62, 0.08); line(g, t, 0.05, 0.68, 0.14, 0.76, 0.02); line(g, t, 0.05, 1.16, 0.14, 1.08, 0.02); poly(g, '#c9d1d6', 0.76, -0.04, 1.12, -0.12, 1.12, -0.04); line(g, WOOD, 0.05, 1.12, -0.09, 1.2, -0.12);
    if (old > 0.4) ivy(g, r, 0.2, -0.3, 0.5, 0.3, 70);
  },
  quests(g, r, old) {
    const w = grey('#9a633c', old), t = grey(TIMBER, old);
    ell(g, 0, 0.07, 0.8, 0.11, '#7c6a4a55');
    for (const x of [-0.6, 0.52]) beam(g, t, x, -1.2, 0.09, 1.27); box(g, dark(w, 0.45), -0.62, -1.12, 1.24, 0.76); for (let n = 0; n < 4; n++) { box(g, n % 2 ? w : pale(w, 0.14), -0.58, -1.08 + n * 0.172, 1.16, 0.162); } beam(g, t, -0.66, -0.4, 1.32, 0.07);
    if (old < 0.75) for (const [x, y, a, p, wide] of [[-0.52, -1.02, 0.05, '#fff3d0', 0.27], [-0.17, -1.0, -0.06, '#ffffff', 0.25], [0.18, -1.03, 0.04, '#ffe9a8', 0.3], [-0.45, -0.7, -0.05, '#ffffff', 0.24], [-0.1, -0.69, 0.06, '#ffd9c9', 0.27], [0.25, -0.71, -0.03, '#fff3d0', 0.24]]) {
      if (old > 0.3 && r() < old) continue;
      g.save(); g.translate(x, y); g.rotate(a); box(g, '#2a1f3344', 0.014, 0.018, wide, 0.27); box(g, p, 0, 0, wide, 0.26); poly(g, dark(p, 0.18), wide, 0.26, wide - 0.05, 0.26, wide, 0.21); for (let n = 0; n < 4; n++) box(g, '#4a3f5a88', 0.035, 0.07 + n * 0.042, wide - (n === 3 ? 0.15 : 0.075), 0.013); ell(g, wide / 2, 0.02, 0.024, 0.024, pin(x)); ell(g, wide / 2 - 0.006, 0.014, 0.008, 0.008, '#ffffffaa'); g.restore();
    }
    tiles(g, r, grey('#c2523a', old), old, [-0.86, 0.86], -1.1, [-0.7, 0.7], -1.42, 3); line(g, dark('#c2523a', 0.3 + old * 0.3), 0.06, -0.7, -1.42, 0.7, -1.42);
    if (old < 0.5) lamp(g, 0.74, -0.92); if (old > 0.4) ivy(g, r, -0.5, -0.3, 0.25, 0.4, 50);
  },
  world(g, r, old) {
    const t = grey(TIMBER, old), w = grey(WOOD, old), top = grey('#5e7a4a', old);
    ell(g, 0, 0.08, 0.85, 0.15, '#7c6a4a55');
    line(g, dark(t, 0.35), 0.075, -0.3, -0.12, -0.24, -1.75); line(g, dark(t, 0.35), 0.075, 0.3, -0.12, 0.24, -1.75);
    for (const [a, b] of [[-0.05, -0.85], [-0.85, -1.62]]) { line(g, dark(t, 0.15), 0.05, -0.54 - a * 0.1, a, 0.42, b); line(g, t, 0.05, 0.54 + a * 0.1, a, -0.42, b); }
    for (const s of [-1, 1]) { line(g, dark(t, 0.2), 0.115, s * 0.56, 0.07, s * 0.4, -1.75); line(g, pale(t, 0.14), 0.04, s * 0.56 - 0.02, 0.05, s * 0.4 - 0.02, -1.75); } beam(g, w, -0.5, -0.88, 1, 0.07);
    line(g, w, 0.035, -0.09, 0.06, -0.05, -1.75); line(g, w, 0.035, 0.09, 0.06, 0.05, -1.75); for (let n = 0; n < 11; n++) line(g, pale(w, 0.2), 0.03, -0.085, -0.05 - n * 0.155, 0.085, -0.05 - n * 0.155);
    beam(g, w, -0.66, -1.84, 1.32, 0.13); box(g, dark(w, 0.6), -0.5, -2.32, 1, 0.5); for (let n = 0; n < 8; n++) box(g, n % 2 ? w : pale(w, 0.15), -0.6 + n * 0.151, -2.08, 0.14, 0.25); beam(g, t, -0.64, -2.12, 1.28, 0.06); for (const x of [-0.6, 0.52]) beam(g, t, x, -2.5, 0.08, 0.7);
    if (old < 0.6) { g.save(); g.translate(0.12, -2.2); g.rotate(-0.35); box(g, '#b8862f', -0.05, -0.04, 0.3, 0.08); box(g, '#f2c14e', 0.2, -0.05, 0.08, 0.1); g.restore(); }
    tiles(g, r, top, old, [-0.82, 0.82], -2.42, [-0.05, 0.05], -2.98, 5); if (old > 0.4) ivy(g, r, -0.45, -0.7, 0.2, 0.7, 60);
  },
};
const pin = (x) => (x < 0 ? '#c93a29' : '#2b7683');
const FRAME = { city: [1.5, 3.2, 3, 3.5], build: [1.3, 2.1, 2.6, 2.5], quests: [1, 1.6, 2, 1.8], world: [1, 3.1, 2, 3.4] };
export const hallOf = (k, m, px) => { const old = worn(m.look); return picture(`hall ${k} ${old}`, px, FRAME[k], (g) => HALLS[k](g, dice(k.length * 9), old)); };

// ---- a treasure: the more it is worth, the bigger the pile, on a cloth of its owner's colour.
const heap = (value) => (value < 1 ? 0 : Math.min(1, (value / 60000) ** 0.3));
export function pileOf(value, cloth, px, crown) {
  const step = Math.ceil(heap(value) * 40), rich = value >= 20000 ? 2 : value >= 5000 ? 1 : 0;
  return picture(`pile ${step} ${rich} ${cloth}`, px, [1.5, 1.8, 3, 2.45], (g) => {
    const size = step / 40, a = 0.24 + size * 0.75, h = size ** 1.3 * 1.15, r = dice(9), w = a + 0.17, d = 0.17 + size * 0.1, edge = [];
    for (let n = 0; n < 26; n++) { const t = (n / 26) * 6.283, k = n % 2 ? 1 : 0.94; edge.push(Math.cos(t) * w * k, 0.02 + Math.sin(t) * d * k); }
    poly(g, dark(cloth, 0.5), ...edge.map((v, n) => (n % 2 ? v + 0.025 : v * 1.02))); poly(g, fade(g, -w, 0, w, 0, pale(cloth, 0.2), cloth, dark(cloth, 0.22)), ...edge);
    g.strokeStyle = '#ffe3a0'; g.lineWidth = 0.02; g.beginPath(); g.ellipse(0, 0.02, w * 0.86, d * 0.82, 0, 0, 7); g.stroke();
    if (!size) return;
    curve(g, fade(g, -a, 0, a, 0, '#d9962f', '#b9741f', '#8a5216'), -a, 0.05, -a * 0.55, -h * 0.55, -a * 0.14, -h, 0, -h * 1.08, a * 0.14, -h, a * 0.55, -h * 0.55, a, 0.05, 0, 0.21 + size * 0.12, -a, 0.05);
    for (let k = 0, n = Math.round(9 + size * 110); k < n; k++) {   // from the back and top down to the front
      const up = 1 - (k + 0.5) / n, wide = a * (1 - up * 0.86), x = r(1, -1) * wide * 0.94, y = 0.1 + size * 0.06 - up * h - (1 - Math.abs(x) / (wide + 0.01)) * 0.04, sun = clamp(0.62 - x / a * 0.4 + r(0.25, -0.25)), turn = r(0.5, -0.5);
      ell(g, x, y + 0.024, 0.085, 0.046, '#7d4a14', turn); ell(g, x, y, 0.085, 0.046, sun > 0.72 ? '#ffe27a' : sun > 0.42 ? '#ffca3a' : '#dc9a2a', turn); ell(g, x, y, 0.055, 0.027, sun > 0.5 ? '#f3b330' : '#c5832a', turn); ell(g, x - 0.025, y - 0.012, 0.028, 0.011, '#fff6d8', turn);
    }
    if (rich) for (const [x, y, c] of [[-0.34, 0.42, '#d6402f'], [0.36, 0.28, '#1d9aa8'], [0.05, 0.68, '#8a4f9e'], [-0.1, 0.2, '#3f9a5a']]) { const u = x * a, v = -y * h; poly(g, dark(c, 0.4), u - 0.085, v, u, v - 0.115, u + 0.085, v, u, v + 0.1); poly(g, c, u - 0.07, v, u, v - 0.1, u + 0.07, v, u, v + 0.08); poly(g, pale(c, 0.55), u - 0.07, v, u, v - 0.1, u + 0.01, v - 0.01); }
    if (rich > 1) { g.save(); g.translate(0, -h + 0.02); g.scale(0.9, 0.9); crown(g); g.restore(); }
  });
}
export const sackOf = (px) => picture('sack', px, [0.5, 0.6, 1, 0.8], (g) => { ell(g, 0, 0, 0.3, 0.1, '#2a1f3355'); curve(g, fade(g, -0.25, 0, 0.27, 0, '#c08a55', '#99683a', '#654226'), -0.2, 0.02, -0.34, -0.16, -0.12, -0.34, 0, -0.38, 0.12, -0.34, 0.36, -0.16, 0.2, 0.02, 0, 0.1, -0.2, 0.02); curve(g, '#b27d4a', -0.12, -0.33, -0.16, -0.44, -0.09, -0.46, 0, -0.42, 0.1, -0.47, 0.16, -0.42, 0.12, -0.33, 0, -0.29, -0.12, -0.33); line(g, '#d6402f', 0.045, -0.12, -0.335, 0, -0.31, 0.12, -0.335); bend(g, '#4a2f1c55', 0.015, -0.1, -0.24, -0.14, -0.14, -0.1, -0.04); });

// ---- a lair: hide tents round a fire, a fence of stakes, bones, and the chest.
const chest = (g, full) => {
  ell(g, 0.03, 0.05, 0.5, 0.12, '#2a1f3366'); g.fillStyle = fade(g, -0.42, 0, 0.42, 0, '#8d5a35', '#6b4027', '#472a1b'); g.fillRect(-0.4, -0.34, 0.8, 0.4); for (const y of [-0.22, -0.08]) box(g, '#2a1f3344', -0.4, y, 0.8, 0.015);
  if (full) { box(g, '#2a1a12', -0.4, -0.42, 0.8, 0.1); for (let n = 0; n < 14; n++) ell(g, -0.34 + n * 0.052, -0.37 - (n % 3) * 0.022, 0.05, 0.028, n % 2 ? '#ffca3a' : '#ffe27a'); poly(g, '#7a4a2c', -0.42, -0.42, -0.38, -0.7, 0.38, -0.7, 0.42, -0.42); box(g, '#5a3420', -0.36, -0.66, 0.72, 0.2); }
  else { curve(g, fade(g, -0.42, 0, 0.42, 0, '#9a643b', '#744629', '#4c2e1d'), -0.43, -0.34, -0.42, -0.6, 0, -0.62, 0.42, -0.6, 0.43, -0.34); }
  for (const x of [-0.31, 0.22]) box(g, '#c9a24a', x, full ? -0.34 : -0.54, 0.075, full ? 0.4 : 0.6); box(g, '#c9a24a', -0.42, -0.37, 0.84, 0.055); box(g, '#f2c14e', -0.06, -0.4, 0.12, 0.14); box(g, INK, -0.014, -0.35, 0.028, 0.055);
};
export const lairOf = (full, px) => picture(`lair ${full}`, px, [2.7, 1.9, 5.4, 3.3], (g) => {
  const r = dice(21);
  for (let n = 0; n < 90; n++) { const t = r(6.28), d = Math.sqrt(r()); ell(g, Math.cos(t) * d * 2.35, 0.12 + Math.sin(t) * d * 1.05, r(0.3, 0.12), r(0.14, 0.06), ['#6b563f33', '#5a463655', '#7d674a33'][n % 3]); }
  for (const [x, y, h] of [[-2.4, 0, 0.8], [-2.28, -0.3, 0.9], [-2.02, -0.56, 0.85], [-1.72, -0.8, 0.95], [-1.36, -0.95, 0.85], [1.36, -0.95, 0.9], [1.72, -0.8, 0.85], [2.02, -0.56, 0.95], [2.28, -0.3, 0.85], [2.4, 0, 0.8]]) { poly(g, '#3f2a1d', x - 0.08, y + 0.02, x - 0.05, y - h * 0.8, x + 0.03, y - h, x + 0.09, y - h * 0.8, x + 0.1, y + 0.02); poly(g, '#8a603e', x - 0.07, y + 0.01, x - 0.045, y - h * 0.8, x + 0.03, y - h * 0.97, x + 0.02, y); line(g, '#c9b48a', 0.02, x - 0.06, y - 0.34, x + 0.08, y - 0.32); }
  for (const [x, y, k, c] of [[-1.25, -0.28, 1, '#a07850'], [1.3, -0.34, 0.92, '#8f6a4c']]) {
    ell(g, x, y + 0.03, 0.86 * k, 0.15, '#2a1f3355'); for (const s of [-1, 1]) line(g, '#4b3322', 0.05, x + s * 0.12 * k, y - 1.36 * k, x - s * 0.05, y - 1.05 * k);
    curve(g, fade(g, x - 0.75 * k, 0, x + 0.75 * k, 0, pale(c, 0.2), c, dark(c, 0.45)), x - 0.76 * k, y, x - 0.28 * k, y - 0.55 * k, x, y - 1.18 * k, x + 0.28 * k, y - 0.55 * k, x + 0.76 * k, y, x, y + 0.12, x - 0.76 * k, y);
    curve(g, '#231a24', x - 0.2 * k, y + 0.05, x - 0.08 * k, y - 0.4 * k, x, y - 0.68 * k, x + 0.1 * k, y - 0.4 * k, x + 0.24 * k, y + 0.05); bend(g, pale(c, 0.35), 0.035, x - 0.22 * k, y + 0.04, x - 0.1 * k, y - 0.4 * k, x, y - 0.68 * k);
    for (const [a, b, z] of [[-0.36, -0.3, 0.09], [0.36, -0.22, 0.1], [0.24, -0.6, 0.07]]) { ell(g, x + a * k, y + b * k, z, z * 0.8, dark(c, 0.25)); for (let n = 0; n < 5; n++) line(g, '#e8d6b0', 0.012, x + a * k + Math.cos(n * 1.25) * z * 0.8, y + b * k + Math.sin(n * 1.25) * z * 0.65, x + a * k + Math.cos(n * 1.25) * z * 1.2, y + b * k + Math.sin(n * 1.25) * z); }
  }
  // a skull on a pole
  line(g, '#5b4030', 0.05, -0.62, 0.02, -0.6, -1.0); ell(g, -0.6, -1.06, 0.12, 0.11, '#efe6cf'); box(g, '#efe6cf', -0.665, -1.0, 0.13, 0.08); for (const x of [-0.645, -0.555]) ell(g, x, -1.05, 0.028, 0.034, INK); for (const s of [-1, 1]) bend(g, '#d9ccab', 0.04, -0.6 + s * 0.09, -1.12, -0.6 + s * 0.26, -1.16, -0.6 + s * 0.27, -1.34);
  for (const [x, y, a] of [[-1.6, 0.55, 0.4], [1.7, 0.5, -0.3], [-0.3, 0.75, 0.1]]) { g.save(); g.translate(x, y); g.rotate(a); line(g, '#e9dfc6', 0.035, -0.12, 0, 0.12, 0); for (const u of [-0.13, 0.13]) { ell(g, u, -0.02, 0.028, 0.028, '#e9dfc6'); ell(g, u, 0.02, 0.028, 0.028, '#e9dfc6'); } g.restore(); }
  for (let n = 0; n < 9; n++) { const t = n * 0.7; ell(g, 0.95 + Math.cos(t) * 0.3, 0.44 + Math.sin(t) * 0.14, 0.07, 0.05, n % 2 ? '#8d867b' : '#6f695f'); } ell(g, 0.95, 0.43, 0.22, 0.09, '#2a1a16'); line(g, '#5b3b26', 0.07, 0.8, 0.48, 1.08, 0.38); line(g, '#4b2f1e', 0.07, 0.82, 0.38, 1.1, 0.47);
  g.save(); g.translate(0, 0.14); chest(g, full); g.restore();
});
export function fire(g, x, y, t, size = 1, id = 0) {
  const tongue = (c, k, o) => { const s = CALM ? 0 : Math.sin(t * 11 + o + id) * 0.05 + Math.sin(t * 17 + o * 2) * 0.03; curve(g, c, x - 0.15 * k * size, y, x - 0.2 * k * size, y - 0.25 * k * size, x + s * size, y - (0.62 + s) * k * size, x + 0.18 * k * size, y - 0.2 * k * size, x + 0.15 * k * size, y, x, y + 0.07 * size, x - 0.15 * k * size, y); };
  tongue('#d8431f', 1, 0); tongue('#f58a1f', 0.76, 2); tongue('#ffd23f', 0.52, 4); tongue('#fff6c8', 0.28, 1);
  if (!CALM) for (let n = 0; n < 4; n++) { const a = (t * 0.7 + n * 0.25 + id) % 1; ell(g, x + Math.sin(a * 7 + n * 2) * 0.1, y - 0.4 * size - a * 0.8, 0.018 * (1 - a), 0.018 * (1 - a), '#ffd23f'); }
}
export function smoke(g, x, y, t, id = 0, k = 1) {
  if (CALM) return;
  for (let n = 0; n < 5; n++) { const a = (t * 0.16 + n / 5 + (id % 10) / 10) % 1; ell(g, x + a * 0.5 + Math.sin(a * 5 + id + n) * 0.06, y - a * 1.25, 0.05 + a * 0.17, 0.045 + a * 0.14, `rgba(238,236,230,${0.42 * (1 - a) * Math.min(1, a * 6) * k})`); }
}

// ---- the edge of a zone: posts with a string of little flags between them.
export function bunting(g, a, b) {
  const h = 0.62, sag = 0.16, n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 0.3)), at = (f) => [(b.x - a.x) * f, (b.y - a.y) * f - h + sag * 4 * f * (1 - f)];
  g.strokeStyle = '#6b4630'; g.lineWidth = 0.025; g.beginPath(); for (let k = 0; k <= 8; k++) g.lineTo(...at(k / 8)); g.stroke();
  for (const [c, odd] of [['#d6402f', 0], ['#fff6e4', 1]]) { g.fillStyle = c; g.beginPath(); for (let k = odd; k < n; k += 2) { const [x0, y0] = at((k + 0.14) / n), [x1, y1] = at((k + 0.86) / n); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo((x0 + x1) / 2, (y0 + y1) / 2 + 0.2); } g.fill(); }
}
export const postOf = (px) => picture('post', px, [0.15, 0.85, 0.3, 1], (g) => { ell(g, 0.02, 0.01, 0.09, 0.035, '#2a1f3344'); beam(g, '#8a5c3a', -0.035, -0.68, 0.07, 0.7); ell(g, 0, -0.7, 0.05, 0.05, '#d6402f'); ell(g, -0.014, -0.715, 0.018, 0.016, '#ffffffaa'); });
