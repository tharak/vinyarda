// What settlers and goblins build. `look` runs from 1, well kept, down to 0, long abandoned.
import { bend, box, curve, dark, dice, ell, fade, hash, INK, line, mix, pale, picture, poly, rim, clamp, CALM } from './paint.js';
import { stone } from './land.js';

const WOOD = '#6e4a30', TIMBER = '#3f2b20', PLASTER = '#d3bf95', ROCK = '#918a82', GOLD = '#d9a83c', RED = '#93231f';
export const WARD = '#7ff0dc';   // the light of the stones that keep a city safe
export const EMBER = ['#ff8a4a', '#ffe9c4'];   // and of those round a base, which only keep the beasts out
const grey = (c, old) => mix(c, '#6f6d64', old * 0.8), part = (f) => rim(0.016, f);

// ---- walls and roofs seen at an angle. A plane is given by its corners, and then everything on it
// by how far along (u) and how far down (v) it lies.
export const plane = (a, b, c, d) => (u, v) => { const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u; return [x + (d[0] + (c[0] - d[0]) * u - x) * v, y + (d[1] + (c[1] - d[1]) * u - y) * v]; };
const quad = (g, c, q, u, v, p, w) => poly(g, c, ...q(u, v), ...q(p, v), ...q(p, w), ...q(u, w));
const beam = (g, q, c, w, u, v, p, z) => { line(g, INK, w + 0.022, ...q(u, v), ...q(p, z)); line(g, c, w, ...q(u, v), ...q(p, z)); const [a, b] = q(u, v), [d, e] = q(p, z); line(g, pale(c, 0.22), w * 0.22, a - w * 0.22, b - w * 0.2, d - w * 0.22, e - w * 0.2); };
export function stones(g, r, c, q, rows, cols, old = 0, tone = 0) {
  quad(g, dark(c, 0.62), q, 0, 0, 1, 1);
  for (let j = 0; j < rows; j++) { let u = -(j % 2) * r(0.5, 0.3) / cols; while (u < 0.999) { const w = r(1.35, 0.75) / cols, a = Math.max(0, u + 0.06 / cols), b = Math.min(1, u + w - 0.06 / cols); if (b - a > 0.02) { const k = r(), s = mix(k < 0.5 ? pale(c, (0.5 - k) * 0.42) : dark(c, (k - 0.5) * 0.5), tone > 0 ? '#140c28' : '#ffe2a8', Math.abs(tone)), y = (j + 0.09) / rows, z = (j + 0.91) / rows; quad(g, k > 0.9 ? mix(s, '#5f7040', 0.35 + old * 0.3) : s, q, a, y, b, z); quad(g, '#ffe9b82e', q, a, y, b, y + 0.16 / rows); quad(g, '#0e082638', q, a, z - 0.14 / rows, b, z); } u += w; } }
}
export function slates(g, r, c, q, rows, cols, old) {   // from the eaves up, each row over the one below
  quad(g, dark(c, 0.7), q, 0, 0, 1, 1);
  if (old > 0.45) for (let n = 1; n < 6; n++) line(g, TIMBER, 0.035, ...q(n / 6, 0), ...q(n / 6, 1));
  for (let j = rows - 1; j >= 0; j--) for (let i = -(j % 2) * 0.5; i < cols; i++) {
    const a = Math.max(0, i / cols), b = Math.min(1, (i + 1) / cols), k = r(); if (b - a < 0.2 / cols || (old > 0.3 && k < (old - 0.25) * 0.8)) continue;
    const s = k < 0.5 ? pale(c, (0.5 - k) * 0.5) : dark(c, (k - 0.5) * 0.7), v = j / rows, w = (j + 1.18 + r(0.1, -0.06)) / rows, m = (a + b) / 2;
    poly(g, dark(c, 0.75), ...q(a, v), ...q(b, v), ...q(b, w - 0.02), ...q(m, w + 0.25 / rows), ...q(a, w - 0.02)); poly(g, k > 0.93 ? mix(s, '#66793c', 0.5) : s, ...q(a + 0.04 / cols, v), ...q(b - 0.04 / cols, v), ...q(b - 0.05 / cols, w - 0.1 / rows), ...q(m, w + 0.1 / rows), ...q(a + 0.05 / cols, w - 0.1 / rows)); line(g, '#ffe9b826', 0.012, ...q(a + 0.1 / cols, v + 0.25 / rows), ...q(a + 0.1 / cols, w - 0.2 / rows));
  }
}
function straw(g, r, c, q, old) {
  quad(g, dark(c, 0.5), q, 0, 0, 1, 1);
  for (let n = 0; n < 420; n++) { const v = r(0.96, -0.02), u = r(), l = r(0.2, 0.09), k = r(); if (old > 0.4 && Math.sin(u * 17 + v * 5) > 1.6 - old * 1.3) continue; line(g, k < 0.3 ? dark(c, 0.42) : k < 0.72 ? c : k < 0.95 ? pale(c, 0.3) : '#7d8a45', 0.022, ...q(u, v), ...q(clamp(u + r(0.02, -0.02)), Math.min(1.05, v + l))); }
  for (const v of [0.3, 0.64]) for (let n = 0; n < 9; n++) line(g, dark(c, 0.55), 0.014, ...q(n / 9, v), ...q((n + 0.5) / 9, v + 0.05), ...q((n + 1) / 9, v));
}
// A window of small panes, lit from inside while someone looks after the place.
function pane(g, q, u, v, w, h, old, arch = 0) {
  const out = (d, c) => { const p = [q(u - d, v + arch), q(u - d, v + h + d * 0.7), q(u + w + d, v + h + d * 0.7), q(u + w + d, v + arch), q(u + w / 2, v - d * 1.2)]; poly(g, c, ...(arch ? p : [q(u - d, v - d * 0.7), p[1], p[2], q(u + w + d, v - d * 0.7)]).flat()); };
  out(0.035, INK); out(0.022, TIMBER); const [x, y] = q(u, v), [X, Y] = q(u + w, v + h);
  out(0, old > 0.55 ? '#120d16' : fade(g, x, y, X, Y, '#fff0b0', '#ffc04d', '#d9761f')); if (old > 0.55) return;
  g.save(); g.beginPath(); for (const p of [q(u, v), q(u + w, v), q(u + w, v + h), q(u, v + h)]) g.lineTo(...p); g.clip();
  for (let k = -3; k < 6; k++) { line(g, '#3b2417', 0.011, ...q(u + w * (k / 3), v), ...q(u + w * (k / 3 + 1), v + h)); line(g, '#3b2417', 0.011, ...q(u + w * (k / 3 + 1), v), ...q(u + w * (k / 3), v + h)); } g.restore();
}
export function door(g, q, u, w, h, old, c = '#5a3823') {
  const shape = (d, tone) => poly(g, tone, ...q(u - d, 1), ...q(u - d, 1 - h * 0.62), ...q(u + w * 0.2, 1 - h * 0.92 - d), ...q(u + w / 2, 1 - h - d * 1.4), ...q(u + w * 0.8, 1 - h * 0.92 - d), ...q(u + w + d, 1 - h * 0.62), ...q(u + w + d, 1));
  shape(0.06, INK); shape(0.05, mix('#a39a8c', '#6f6d64', old)); shape(0, INK); if (old > 0.6) return;
  g.save(); g.beginPath(); for (const p of [q(u, 1), q(u, 1 - h * 0.62), q(u + w * 0.2, 1 - h * 0.92), q(u + w / 2, 1 - h), q(u + w * 0.8, 1 - h * 0.92), q(u + w, 1 - h * 0.62), q(u + w, 1)]) g.lineTo(...p); g.clip();
  quad(g, c, q, u, 1 - h, u + w, 1); for (let k = 0; k < 4; k++) quad(g, k % 2 ? dark(c, 0.2) : pale(c, 0.1), q, u + (w * k) / 4 + 0.006, 1 - h, u + (w * (k + 1)) / 4 - 0.006, 1);
  for (const v of [0.72, 0.28]) line(g, '#20191c', 0.034, ...q(u, 1 - h * v), ...q(u + w * 0.86, 1 - h * v)); g.restore(); const [x, y] = q(u + w * 0.8, 1 - h * 0.42); ell(g, x, y, 0.026, 0.03, GOLD); ell(g, x, y, 0.012, 0.014, INK);
}
export function ivy(g, r, x, y, a, b, n = 40) { for (let k = 0; k < n; k++) { const t = r(6.28), d = Math.sqrt(r()), u = x + Math.cos(t) * d * a, v = y + Math.sin(t) * d * b; ell(g, u + 0.008, v + 0.012, 0.05, 0.036, '#14200f', r(3)); ell(g, u, v, 0.045, 0.032, ['#2c4a24', '#3f6530', '#648a3f', '#22391d'][k % 4], r(3)); } }
const bush = (g, r, x, y, c = '#b8404f') => { for (let n = 0; n < 30; n++) { const t = r(6.28), d = Math.sqrt(r()); ell(g, x + Math.cos(t) * d * 0.17, y + Math.sin(t) * d * 0.11, 0.045, 0.032, n < 8 ? '#1b2c16' : [ '#35562a', '#50783a', '#78994a', c][n % 9 === 8 ? 3 : n % 3], r(3)); } };
export function lantern(g, x, y, on = true) { line(g, '#16110f', 0.022, x - 0.09, y - 0.11, x, y - 0.11, x, y - 0.06); poly(g, '#16110f', x - 0.05, y - 0.045, x, y - 0.085, x + 0.05, y - 0.045); box(g, '#16110f', x - 0.042, y - 0.045, 0.084, 0.11); box(g, on ? '#ffd05e' : '#2a2430', x - 0.028, y - 0.035, 0.056, 0.085); if (on) ell(g, x, y + 0.01, 0.016, 0.03, '#fff7d0'); }
const ARMS = { lion: (g, x, y, k, c) => { ell(g, x, y - 0.02 * k, 0.055 * k, 0.06 * k, c); for (let n = 0; n < 8; n++) line(g, c, 0.018 * k, x, y - 0.02 * k, x + Math.cos(n * 0.785) * 0.09 * k, y - 0.02 * k + Math.sin(n * 0.785) * 0.09 * k); }, cross: (g, x, y, k, c) => { line(g, c, 0.034 * k, x, y - 0.1 * k, x, y + 0.12 * k); line(g, c, 0.034 * k, x - 0.07 * k, y - 0.025 * k, x + 0.07 * k, y - 0.025 * k); }, star: (g, x, y, k, c) => poly(g, c, ...Array.from({ length: 16 }, (_, n) => { const a = (n >> 1) * 0.785 - 1.571, l = n % 4 === 0 ? 0.11 : n % 4 === 2 ? 0.06 : 0; return l ? (n % 2 ? y : x) : 0; }).slice(0, 0), x, y - 0.12 * k, x + 0.025 * k, y - 0.025 * k, x + 0.1 * k, y, x + 0.025 * k, y + 0.025 * k, x, y + 0.12 * k, x - 0.025 * k, y + 0.025 * k, x - 0.1 * k, y, x - 0.025 * k, y - 0.025 * k) };
export function banner(g, x, y, w, h, c, arms, old = 0) {
  const tone = grey(c, old), low = old > 0.4 ? h * 0.7 : h; line(g, '#2a1c14', 0.035, x - w * 0.65, y, x + w * 0.65, y);
  part(() => { poly(g, tone, x - w / 2, y, x + w / 2, y, x + w / 2, y + low, x, y + low - w * 0.42, x - w / 2, y + low); poly(g, dark(tone, 0.32), x + w * 0.18, y, x + w / 2, y, x + w / 2, y + low, x + w * 0.18, y + low - w * 0.28); }); line(g, GOLD, 0.014, x - w * 0.4, y + 0.03, x - w * 0.4, y + low - 0.05); line(g, GOLD, 0.014, x + w * 0.4, y + 0.03, x + w * 0.4, y + low - 0.05); ARMS[arms](g, x, y + low * 0.42, w * 3.4, GOLD);
}

// ---- round towers, with a wall that turns away from the light, and a pointed roof.
export function tower(g, r, c, x, y, a, h, old, rows = Math.round(h / 0.13)) {
  poly(g, INK, x - a - 0.012, y, x - a - 0.012, y - h, x + a + 0.012, y - h, x + a + 0.012, y); ell(g, x, y, a + 0.012, a * 0.26 + 0.012, INK);
  g.save(); g.beginPath(); g.rect(x - a, y - h - 0.02, a * 2, h + 0.02); g.ellipse(x, y, a, a * 0.26, 0, 0, 3.15); g.clip(); g.fillStyle = dark(c, 0.62); g.fillRect(x - a, y - h - 0.1, a * 2, h + a);
  for (let j = 0; j < rows + 3; j++) { const n = Math.max(5, Math.round(a / 0.055)), top = y - h + (j * h) / rows - 0.02, k = h / rows; for (let i = -1; i <= n; i++) { const p = -1.62 + ((i + (j % 2) * 0.5) / n) * 3.24, q = p + 3.24 / n, u = x + Math.sin(clamp(p, -1.571, 1.571)) * a, v = x + Math.sin(clamp(q, -1.571, 1.571)) * a; if (v - u < 0.012) continue; const s = r(), dip = (t) => Math.cos(t) * a * 0.24 - a * 0.05, tone = s < 0.5 ? pale(c, (0.5 - s) * 0.36) : dark(c, (s - 0.5) * 0.46); poly(g, s > 0.92 ? mix(tone, '#5f7040', 0.45) : tone, u + 0.007, top + dip(p) + 0.008, v - 0.007, top + dip(q) + 0.008, v - 0.007, top + dip(q) + k - 0.008, u + 0.007, top + dip(p) + k - 0.008); line(g, '#ffe9b826', 0.012, u + 0.012, top + dip(p) + 0.018, v - 0.012, top + dip(q) + 0.018); } }
  g.fillStyle = fade(g, x - a, 0, x + a, 0, '#ffdf9c30', '#ffdf9c18', '#14102a00', '#14102a88', '#0c0820c4'); g.fillRect(x - a, y - h - 0.1, a * 2, h + a); g.restore();
}
export function spire(g, r, c, x, y, a, h, old, rows = Math.round(h / 0.13)) {
  poly(g, INK, x - a - 0.02, y + 0.01, x, y - h - 0.05, x + a + 0.02, y + 0.01); ell(g, x, y, a + 0.02, a * 0.27 + 0.02, INK);
  for (let j = rows - 1; j >= 0; j--) { const f = (j + 1) / rows, w = a * f ** 1.12, v = a * ((j + 0.02) / rows) ** 1.12, low = y - h + h * f, top = y - h + (h * j) / rows, n = Math.max(3, Math.round(w / 0.055)); for (let i = 0; i < n; i++) { const p = -1.571 + (i + (j % 2) * 0.5 - 0.25) / n * 3.142, q = p + 3.142 / n, s = r(); if (old > 0.3 && s < (old - 0.2) * 0.75) continue; const P = clamp(p, -1.571, 1.571), Q = clamp(q, -1.571, 1.571), m = (P + Q) / 2, sun = Math.sin(m); const tone = mix(s < 0.5 ? pale(c, (0.5 - s) * 0.4) : dark(c, (s - 0.5) * 0.5), sun < 0 ? '#ffe2a8' : '#120a26', Math.abs(sun) * (sun < 0 ? 0.2 : 0.62)); poly(g, dark(c, 0.75), x + Math.sin(P) * v, top + Math.cos(P) * v * 0.26, x + Math.sin(Q) * v, top + Math.cos(Q) * v * 0.26, x + Math.sin(Q) * w, low + Math.cos(Q) * w * 0.26, x + Math.sin(m) * w, low + Math.cos(m) * w * 0.26 + 0.035, x + Math.sin(P) * w, low + Math.cos(P) * w * 0.26); poly(g, tone, x + Math.sin(P) * v, top + Math.cos(P) * v * 0.26, x + Math.sin(Q) * v, top + Math.cos(Q) * v * 0.26, x + Math.sin(Q) * w - 0.006, low + Math.cos(Q) * w * 0.26 - 0.014, x + Math.sin(m) * w, low + Math.cos(m) * w * 0.26 + 0.018, x + Math.sin(P) * w + 0.006, low + Math.cos(P) * w * 0.26 - 0.014); } }
  if (old < 0.7) { line(g, INK, 0.05, x, y - h, x, y - h - 0.2); line(g, GOLD, 0.028, x, y - h, x, y - h - 0.2); ell(g, x, y - h - 0.02, 0.05, 0.05, GOLD); }
}
// The top of a wall: teeth, on a row of brackets.
export function teeth(g, r, c, x0, x1, y, h, old, n) {
  const w = (x1 - x0) / (n * 2 - 1); for (let k = 0; k < n * 2 - 1; k++) line(g, INK, 0.05, x0 + (k + 0.5) * w, y + 0.03, x0 + (k + 0.5) * w, y + 0.09); part(() => { box(g, dark(c, 0.1), x0 - 0.03, y - h * 0.35, x1 - x0 + 0.06, h * 0.42); });
  for (let k = 0; k < n; k++) { if (old > 0.45 && r() < old * 0.6) continue; const x = x0 + k * 2 * w, tone = r() < 0.5 ? pale(c, 0.12) : c; part(() => box(g, tone, x, y - h, w, h * 0.72)); box(g, pale(c, 0.35), x, y - h, w, h * 0.12); box(g, '#0e082655', x + w * 0.76, y - h * 0.9, w * 0.24, h * 0.62); }
}

// ---- houses: stone below, timber above leaning out over it, and a roof far too tall.
const ROOFS = ['#4d5a73', '#7c3a2b', '#3f6460', '#65466f', '#5e5349', '#a78443', '#93743c'];
function house(g, kind, tone, side, old) {
  const r = dice(kind * 31 + 7), flip = side ? -1 : 1, rock = grey(ROCK, old), wall = grey(PLASTER, old), wood = grey(TIMBER, old), top = grey(ROOFS[tone], old), hay = tone > 4;
  g.save(); g.scale(flip, 1); const near = side ? 0.1 : -0.06, far = side ? -0.06 : 0.34;   // which wall the sun reaches
  const h = kind === 1 ? 0.5 : 0.7, up = kind === 1 ? 0.42 : 0.56, tall = kind === 2 ? 1.62 : kind === 1 ? 1.1 : 1.36, L = [-1.0, -0.05], C = [0.14, 0.14], R = [1.06, -0.09], lift = ([x, y], d, o = 0) => [x + o, y - d];
  const J = 0.09, l2 = lift(L, h, -J), c2 = lift(C, h - 0.03, 0.04), r2 = lift(R, h, J), l3 = lift(L, h + up, -J), c3 = lift(C, h + up - 0.03, 0.04), r3 = lift(R, h + up, J);
  const low = plane(lift(L, h), lift(C, h), C, L), lowSide = plane(lift(C, h), lift(R, h), R, C), mid = plane(l3, c3, c2, l2), midSide = plane(c3, r3, r2, c2), peak = [(l3[0] + c3[0]) / 2, (l3[1] + c3[1]) / 2 - tall], back = [peak[0] + r3[0] - c3[0], peak[1] + (r3[1] - c3[1]) * 0.75];
  if (old < 0.85) { const x = 0.62, y = -h - up - tall * 0.42, q = plane([x, y - 0.72], [x + 0.22, y - 0.75], [x + 0.24, y + 0.5], [x - 0.02, y + 0.5]); part(() => quad(g, INK, q, 0, old > 0.5 ? 0.25 : 0, 1, 1)); stones(g, r, grey('#7e7066', old), plane(q(0, old > 0.5 ? 0.25 : 0), q(1, old > 0.5 ? 0.25 : 0), q(1, 1), q(0, 1)), 9, 2, old, far); if (old < 0.5) part(() => { poly(g, '#4d433d', x - 0.05, y - 0.7, x + 0.27, y - 0.74, x + 0.27, y - 0.82, x - 0.05, y - 0.78); }); }
  part(() => { quad(g, rock, low, 0, 0, 1, 1); quad(g, rock, lowSide, 0, 0, 1, 1); }); stones(g, r, rock, low, 5, 5, old, near); stones(g, r, rock, lowSide, 5, 4, old, far);
  part(() => { quad(g, wall, mid, 0, 0, 1, 1); quad(g, wall, midSide, 0, 0, 1, 1); poly(g, wall, ...l3, ...peak, ...c3); });
  quad(g, mix(wall, '#ffe2a8', side ? 0 : 0.12), mid, 0, 0, 1, 1); quad(g, side ? mix(wall, '#ffe2a8', 0.12) : dark(wall, 0.34), midSide, 0, 0, 1, 1); poly(g, fade(g, 0, peak[1], 0, c3[1], dark(wall, 0.4), wall), ...l3, ...peak, ...c3);
  for (let n = 0; n < 26; n++) { const [x, y] = (n % 2 ? mid : midSide)(r(0.95, 0.05), r(0.9, 0.1)); ell(g, x, y, r(0.09, 0.03), 0.022, n % 3 ? '#8a734a2e' : '#fff1c433', r(3)); } if (old > 0.45) for (const [x, y] of [mid(0.2, 0.7), midSide(0.7, 0.6)]) stones(g, r, rock, plane([x - 0.14, y - 0.12], [x + 0.13, y - 0.1], [x + 0.11, y + 0.13], [x - 0.12, y + 0.1]), 3, 3, old, 0.1);
  // timbers
  const w = 0.062, gable = plane(l3, c3, c3, l3), at = (u, k) => { const a = gable(u, 0); return [a[0], a[1] - k * tall * (1 - Math.abs(u - 0.5) * 2)]; };
  for (const u of [0.02, 0.34, 0.66, 0.98]) beam(g, mid, wood, w, u, 0, u, 1); for (const u of [0.03, 0.5, 0.97]) beam(g, midSide, wood, w, u, 0, u, 1); beam(g, mid, wood, w, 0.04, 0.95, 0.31, 0.1); beam(g, mid, wood, w, 0.96, 0.95, 0.69, 0.1); beam(g, midSide, wood, w, 0.06, 0.95, 0.46, 0.1); for (const q of [mid, midSide]) { beam(g, q, wood, 0.085, 0, 0, 1, 0); beam(g, q, wood, 0.1, 0, 1, 1, 1); }
  const G = (u, k, p, z) => beam(g, (s, v) => (v ? at(p, z) : at(u, k)), wood, w, 0, 0, 0, 1); G(0.5, 0, 0.5, 0.97); G(0.3, 0.02, 0.5, 0.55); G(0.7, 0.02, 0.5, 0.55); G(0.24, 0.98, 0.76, 0.98); for (const u of [0.1, 0.42, 0.9]) { const [x, y] = low(u, 0); line(g, INK, 0.075, x, y + 0.02, x, y + 0.13); line(g, wood, 0.05, x, y + 0.02, x, y + 0.12); }
  const win = (u, k, a, b) => { const [x, y] = at(u, k); pane(g, plane([x - a, y - b], [x + a, y - b + 0.03], [x + a, y + b + 0.03], [x - a, y + b]), 0, 0, 1, 1, old); }; if (kind !== 1) { win(0.39, 0.38, 0.075, 0.12); win(0.61, 0.38, 0.075, 0.12); } else { const [x, y] = at(0.5, 0.42); ell(g, x, y, 0.13, 0.14, INK); ell(g, x, y, 0.1, 0.11, old > 0.55 ? '#120d16' : '#ffc04d'); line(g, INK, 0.02, x - 0.1, y, x + 0.1, y); line(g, INK, 0.02, x, y - 0.11, x, y + 0.11); }
  pane(g, mid, 0.4, 0.22, 0.2, 0.55, old); pane(g, midSide, 0.16, 0.24, 0.2, 0.52, old); pane(g, midSide, 0.62, 0.24, 0.2, 0.52, old); if (kind !== 1) pane(g, lowSide, 0.58, 0.28, 0.24, 0.42, old);
  door(g, low, 0.36, 0.28, kind === 1 ? 0.96 : 0.82, old, ['#5a3823', '#4b2a2a', '#30413a'][kind]);
  // the roof: its far slope is out of sight, the near one runs from the ridge to the eaves
  const over = 0.15, A = [peak[0] - 0.03, peak[1] - 0.05], B = [back[0] + 0.1, back[1] - 0.06], D = [r3[0] + 0.2, r3[1] + 0.2], E = [c3[0] + 0.12, c3[1] + 0.26], roof = plane(A, B, D, E);
  poly(g, INK, A[0] - 0.02, A[1] - 0.03, B[0] + 0.02, B[1] - 0.03, D[0] + 0.03, D[1] + 0.02, E[0] - 0.02, E[1] + 0.04); if (hay) straw(g, r, top, roof, old); else slates(g, r, top, roof, kind === 2 ? 13 : 11, 9, old); quad(g, side ? '#ffe2a818' : '#120a2638', roof, 0, 0, 1, 1);
  if (kind === 2 && old < 0.8) { const [x, y] = roof(0.46, 0.62), v = plane([x - 0.17, y - 0.2], [x + 0.17, y - 0.24], [x + 0.17, y + 0.12], [x - 0.17, y + 0.16]); part(() => quad(g, dark(wall, 0.15), v, 0, 0, 1, 1)); pane(g, v, 0.22, 0.12, 0.56, 0.66, old); part(() => { poly(g, dark(top, 0.1), x - 0.27, y - 0.12, x, y - 0.56, x + 0.04, y - 0.5, x - 0.2, y - 0.08); poly(g, top, x, y - 0.56, x + 0.28, y - 0.18, x + 0.2, y - 0.14, x - 0.02, y - 0.46); }); }
  const board = (P, Q) => { line(g, INK, 0.15, ...P, ...Q); line(g, hay ? dark(top, 0.25) : wood, 0.11, ...P, ...Q); line(g, hay ? pale(top, 0.2) : pale(wood, 0.25), 0.028, P[0] - 0.03, P[1] - 0.02, Q[0] - 0.03, Q[1] - 0.02); }; board(A, [l3[0] - 0.17, l3[1] + 0.24]); board(A, E);
  line(g, INK, 0.12, ...A, ...B); line(g, hay ? pale(top, 0.12) : dark(top, 0.2), 0.08, ...A, ...B); line(g, pale(top, 0.4), 0.02, A[0], A[1] - 0.03, B[0], B[1] - 0.03);
  if (kind !== 2) part(() => { for (const s of [-1, 1]) { bend(g, wood, 0.055, A[0], A[1] + 0.05, A[0] + s * 0.07, A[1] - 0.16, A[0] + s * 0.2, A[1] - 0.2); ell(g, A[0] + s * 0.21, A[1] - 0.2, 0.045, 0.034, wood); } }); else { line(g, INK, 0.05, ...A, A[0], A[1] - 0.24); line(g, GOLD, 0.026, ...A, A[0], A[1] - 0.24); poly(g, GOLD, A[0], A[1] - 0.24, A[0] + 0.13, A[1] - 0.2, A[0], A[1] - 0.16); }
  if (old < 0.5) { const [x, y] = low(0.24, 0.3); lantern(g, x, y); }
  if (old < 0.4) { const [x, y] = mid(0.5, 0.86); poly(g, INK, x - 0.17, y - 0.03, x + 0.17, y + 0.02, x + 0.15, y + 0.11, x - 0.15, y + 0.07); poly(g, WOOD, x - 0.15, y - 0.015, x + 0.15, y + 0.03, x + 0.135, y + 0.09, x - 0.135, y + 0.055); for (let n = 0; n < 11; n++) ell(g, x - 0.15 + n * 0.03, y - 0.03 + n * 0.005 - (n % 2) * 0.025, 0.028, 0.026, n % 3 ? ['#c23b33', '#e0a83a', '#a86bc0'][(kind + n) % 3] : '#4d7a3c'); }
  if (old < 0.6) { bush(g, r, -0.86, 0.02); bush(g, r, 0.62, 0.05, '#e0a83a'); const x = 0.95; part(() => { curve(g, WOOD, x - 0.1, 0.05, x - 0.15, -0.1, x - 0.1, -0.24, x, -0.27, x + 0.1, -0.24, x + 0.15, -0.1, x + 0.1, 0.05, x, 0.09, x - 0.1, 0.05); }); for (const y of [-0.17, -0.02]) line(g, '#3b3a40', 0.025, x - 0.125, y, x, y + 0.02, x + 0.125, y); ell(g, x, -0.24, 0.09, 0.03, '#1c1310'); }
  if (old > 0.35) { ivy(g, r, -0.75, -0.6, 0.3, 0.6, 90); } if (old > 0.6) { ivy(g, r, 0.6, -1.3, 0.45, 0.35, 90); ivy(g, r, 0.2, -0.1, 0.8, 0.14, 70); }
  g.restore();
}
const worn = (look) => Math.round((1 - look) * 8) / 8, styleOf = (b) => { const h = hash(b.id * 7919 + 13), kind = (h >> 3) % 3, hay = kind === 1 || (h >> 4) % 9 === 0; return { kind, tone: hay ? 5 + ((h >> 6) % 2) : (h >> 6) % 5, side: (h >> 9) & 1 }; };
export function houseOf(b, px) {
  const { kind, tone, side } = styleOf(b), old = worn(b.look);
  return picture(`house ${kind} ${tone} ${side} ${old}`, px, [1.6, 3.35, 3.2, 3.75], (g) => house(g, kind, tone, side, old), { foot: [1.5, 0.42, 0, 0.04] });
}
// Where the smoke comes out.
export const chimneyOf = (b) => { const { kind, side } = styleOf(b), top = [-0.7 - 0.56 - 1.36 * 0.42 - 0.8, -0.5 - 0.42 - 1.1 * 0.42 - 0.8, -0.7 - 0.56 - 1.62 * 0.42 - 0.8][kind]; return [side ? -0.73 : 0.73, top]; };

// ---- the square. Its paving reaches every building on it.
export function paving(m, spots, px) {
  const old = worn(m.look);
  return picture(`paving ${old}`, px, [6.2, 5, 11, 8], (g) => {
    const r = dice(5), arms = Object.values(spots).filter((o) => o.x), inside = (x, y) => {
      let d = Math.hypot(x / 2.9, (y - 0.25) / 1.85) - 1;
      for (const o of arms) { const ex = o.x * 0.96, ey = o.y + 0.25, l2 = ex * ex + ey * ey, f = clamp((x * ex + y * ey) / l2); d = Math.min(d, (Math.hypot(x - ex * f, y - ey * f) - 0.6) / 1.2, Math.hypot((x - o.x) / 1.5, (y - o.y - 0.15) / 0.72) - 1); }
      return d;
    };
    for (let y = -4; y < 2.9; y += 0.21) for (let x = -6; x < 4.6; x += 0.27) { const d = inside(x, y); if (d < 0.05 && old < 0.8) ell(g, x, y, 0.24, 0.17, '#5a4c3b'); }
    let odd = 0;
    for (let y = -4; y < 2.9; y += 0.185) { odd ^= 1; for (let x = -6 + odd * 0.12; x < 4.6; x += 0.245) { const d = inside(x, y) + r(0.1, -0.1), ring = Math.abs(Math.hypot(x / 1.62, (y - 0.02) / 0.95) - 1); if (ring < 0.11 && old < 0.8) { r(); continue; } if (d < 0 && !(old > 0.2 && r() < old * 0.55)) stone(g, x + r(0.02, -0.02), y + r(0.015, -0.015), r(0.122, 0.1), r(0.088, 0.074), r(0.25, -0.25), r, old); } }
    // a ring of runes round the heart of the city
    if (old < 0.8) { for (let n = 0; n < 22; n++) { const a = (n / 22) * 6.283, x = Math.cos(a) * 1.62, y = 0.02 + Math.sin(a) * 0.95; ell(g, x + 0.012, y + 0.02, 0.2, 0.115, '#211a24aa'); ell(g, x, y, 0.19, 0.105, '#6b6877'); ell(g, x - 0.01, y - 0.015, 0.165, 0.082, '#837f8d'); rune(g, x, y - 0.005, 0.5, n * 5 + 1, old < 0.5 ? WARD : '#4a4653', 0.024); } }
    if (old > 0.2) for (let n = 0; n < 160 * old; n++) { const x = r(4, -5.5), y = r(2, -3.5); if (inside(x, y) < 0) for (let k = -1; k < 2; k++) bend(g, ['#5f7a38', '#466028', '#7f9447'][k + 1], 0.025, x + k * 0.03, y, x + k * 0.04, y - 0.08, x + k * 0.09, y - 0.15); }
  });
}
// A letter nobody can read any more.
export function rune(g, x, y, k, n, c, w = 0.03) {
  const h = hash(n * 13 + 5), at = (a, b) => [x + a * 0.11 * k, y + b * 0.15 * k];
  g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...at(0, -1)); g.lineTo(...at(0, 1));
  if (h & 1) { g.moveTo(...at(0, -1)); g.lineTo(...at(1, -0.4)); } if (h & 2) { g.moveTo(...at(0, -0.3)); g.lineTo(...at(1, 0.3)); g.lineTo(...at(0, 0.8)); } if (h & 4) { g.moveTo(...at(0, -0.5)); g.lineTo(...at(-1, 0.1)); } if (h & 8 || !(h & 7)) { g.moveTo(...at(-0.9, -0.9)); g.lineTo(...at(0.9, 0)); } g.stroke();
}

export function stall(g, r, x, c, goods, old) {
  const wood = grey(WOOD, old), post = grey(TIMBER, old), cloth = [grey(c, old), grey('#cdb788', old)], L = x - 0.66, R = x + 0.66;
  part(() => { for (const u of [L + 0.04, R - 0.1]) box(g, post, u, -1.12, 0.075, 1.18); }); box(g, '#1a1114', L + 0.1, -0.95, 1.12, 0.55);
  if (old < 0.6) for (let n = 0; n < 4; n++) { const u = L + 0.24 + n * 0.27; line(g, '#0d090b', 0.014, u, -0.94, u, -0.78); if (goods) { curve(g, ['#8c3a2a', '#a85a35'][n % 2], u - 0.05, -0.78, u - 0.07, -0.6, u, -0.55, u + 0.07, -0.6, u + 0.05, -0.78); } else part(() => { line(g, '#b9c3cc', 0.03, u, -0.8, u, -0.56); line(g, GOLD, 0.024, u - 0.05, -0.79, u + 0.05, -0.79); }); }
  part(() => box(g, wood, L - 0.04, -0.46, 1.4, 0.1)); part(() => box(g, dark(wood, 0.25), L + 0.02, -0.36, 1.28, 0.42)); for (let n = 0; n < 6; n++) { box(g, n % 2 ? wood : pale(wood, 0.1), L + 0.035 + n * 0.21, -0.345, 0.185, 0.39); line(g, '#1a111455', 0.01, L + 0.1 + n * 0.21, -0.32, L + 0.1 + n * 0.21, 0.02); }
  if (old < 0.6) for (let n = 0; n < 3; n++) {   // crates of what the land gives
    const u = L + 0.08 + n * 0.42, kinds = goods ? [['#9c2a20', '#d8583a'], ['#c08a2c', '#f0c65a'], ['#54713a', '#8fae58']] : [['#b0602a', '#f0a35a'], ['#5d3f86', '#9a78c4'], ['#7f8a96', '#d7e0e6']];
    part(() => box(g, pale(WOOD, 0.12), u, -0.56, 0.37, 0.13)); for (let k = 0; k < 9; k++) { const a = u + 0.055 + (k % 5) * 0.065 + (k > 4 ? 0.03 : 0), b = k > 4 ? -0.65 : -0.59; ell(g, a, b, 0.05, 0.046, INK); ell(g, a, b, 0.04, 0.036, kinds[n][0]); ell(g, a - 0.012, b - 0.014, 0.018, 0.014, kinds[n][1]); }
  }
  const awn = plane([x - 0.56, -1.56], [x + 0.56, -1.56], [R + 0.12, -1.02], [L - 0.12, -1.02]); part(() => quad(g, cloth[0], awn, 0, 0, 1, 1));
  for (let n = 0; n < 6; n++) { if (old > 0.5 && r() < old * 0.55) { quad(g, '#2a2024', awn, n / 6, 0, (n + 1) / 6, 1); continue; } const t = cloth[n % 2], q = awn; quad(g, fade(g, 0, -1.56, 0, -1.02, pale(t, 0.18), t, dark(t, 0.15)), q, n / 6, 0, (n + 1) / 6, 1); const [a, b] = q(n / 6, 1), [d] = q((n + 1) / 6, 1); part(() => poly(g, dark(t, 0.22), a, b - 0.01, d, b - 0.01, d, b + 0.1, (a + d) / 2, b + 0.2, a, b + 0.1)); line(g, '#1a111444', 0.012, ...q((n + 0.5) / 6, 0.1), ...q((n + 0.5) / 6, 0.95)); }
  line(g, INK, 0.08, x - 0.6, -1.57, x + 0.6, -1.57); line(g, post, 0.05, x - 0.6, -1.57, x + 0.6, -1.57);
  if (old < 0.6) { lantern(g, x < 0 ? R - 0.02 : L + 0.06, -0.86); const u = x < 0 ? L - 0.17 : R + 0.17; part(() => curve(g, fade(g, u - 0.15, 0, u + 0.15, 0, pale(WOOD, 0.15), WOOD, dark(WOOD, 0.4)), u - 0.12, 0.03, u - 0.19, -0.16, u - 0.12, -0.34, u, -0.38, u + 0.12, -0.34, u + 0.19, -0.16, u + 0.12, 0.03, u, 0.08, u - 0.12, 0.03)); for (const y of [-0.25, -0.06]) line(g, '#2f2d33', 0.028, u - 0.15, y, u, y + 0.025, u + 0.15, y); ell(g, u, -0.345, 0.115, 0.04, '#1c1310'); }
  if (old > 0.5) ivy(g, r, x - 0.3, -0.2, 0.35, 0.3, 60);
}
// The heart of the city: a stone on a plinth, held by four claws. While it glows, the ward stands.
const crystal = (g, x, y, k, lit) => {
  const c = lit > 0.3 ? ['#e9fff6', WARD, '#2f9c96', '#145a63'] : ['#8d8b96', '#6b6875', '#4c4957', '#34313e'];
  part(() => poly(g, c[2], x, y - 0.56 * k, x + 0.2 * k, y - 0.24 * k, x + 0.17 * k, y + 0.2 * k, x, y + 0.42 * k, x - 0.17 * k, y + 0.2 * k, x - 0.2 * k, y - 0.24 * k));
  poly(g, c[0], x, y - 0.56 * k, x - 0.2 * k, y - 0.24 * k, x - 0.05 * k, y - 0.16 * k); poly(g, c[1], x - 0.2 * k, y - 0.24 * k, x - 0.05 * k, y - 0.16 * k, x - 0.05 * k, y + 0.24 * k, x - 0.17 * k, y + 0.2 * k); poly(g, c[1], x, y - 0.56 * k, x + 0.2 * k, y - 0.24 * k, x - 0.05 * k, y - 0.16 * k); poly(g, c[2], x - 0.05 * k, y - 0.16 * k, x + 0.2 * k, y - 0.24 * k, x + 0.17 * k, y + 0.2 * k, x - 0.05 * k, y + 0.24 * k); poly(g, c[3], x - 0.05 * k, y + 0.24 * k, x + 0.17 * k, y + 0.2 * k, x, y + 0.42 * k); poly(g, c[2], x - 0.17 * k, y + 0.2 * k, x - 0.05 * k, y + 0.24 * k, x, y + 0.42 * k); line(g, '#ffffffaa', 0.014, x - 0.05 * k, y - 0.16 * k, x - 0.05 * k, y + 0.2 * k);
};
export const marketOf = (m, px) => { const old = worn(m.look); return picture(`market ${old}`, px, [2.6, 3.1, 5.2, 3.7], (g) => {
  const r = dice(3), s = grey(ROCK, old);
  stall(g, r, -1.62, RED, 0, old); stall(g, r, 1.62, '#2f4a7c', 1, old);
  for (const [a, y, h] of [[0.84, 0.16, 0.18], [0.64, 0, 0.18], [0.45, -0.17, 0.18]]) { tower(g, r, s, 0, y, a, h, old, 1); ell(g, 0, y - h, a, a * 0.26, INK); ell(g, 0, y - h, a - 0.014, a * 0.26 - 0.01, pale(s, 0.2)); ell(g, 0.03, y - h + 0.012, a * 0.88, a * 0.21, s); }
  for (let n = 0; n < 5; n++) rune(g, -0.44 + n * 0.22, -0.02 + (1 - ((n - 2) / 2.6) ** 2) * 0.1, 0.62, n * 7 + 3, old < 0.5 ? WARD : '#4a4653', 0.026);
  tower(g, r, s, 0, -0.35, 0.23, 0.62, old, 5); part(() => { poly(g, pale(s, 0.1), -0.34, -1.02, 0.34, -1.02, 0.25, -0.88, -0.25, -0.88); }); ell(g, 0, -1.02, 0.34, 0.09, INK); ell(g, 0, -1.025, 0.32, 0.075, pale(s, 0.25));
  const claw = (k) => part(() => curve(g, k < 0 ? s : dark(s, 0.35), k * 0.3, -1.0, k * 0.52, -1.5, k * 0.3, -2.02, k * 0.34, -1.5, k * 0.14, -1.02, k * 0.2, -0.98, k * 0.3, -1.0)); claw(1); claw(-1);
  if (old < 0.85) crystal(g, 0, -1.6, 1, 1 - old); part(() => curve(g, dark(s, 0.1), -0.07, -1.0, -0.1, -1.24, 0, -1.42, 0.1, -1.24, 0.07, -1.0));
  if (old > 0.4) { ivy(g, r, 0, -0.6, 0.25, 0.5, 70); ivy(g, r, -0.4, 0, 0.5, 0.18, 60); }
}, { foot: [2.5, 0.62, 0, 0.08] }); };
export function flag(g, x, y, c, t, size = 1, id = 0) {
  const f = (u) => (CALM ? Math.sin(u * 6) * 0.03 : Math.sin(u * 7 - t * 5 + id) * 0.05 * u * 2) * size, shape = () => { g.beginPath(); g.moveTo(x, y); for (let u = 0; u <= 1.001; u += 0.2) g.lineTo(x + u * 0.85 * size, y + f(u) + u * 0.06); g.lineTo(x + 0.6 * size, y + 0.2 * size + f(0.8)); for (let u = 1; u >= -0.01; u -= 0.2) g.lineTo(x + u * 0.85 * size, y + 0.38 * size + f(u) - u * 0.06); g.closePath(); };
  line(g, INK, 0.055, x, y + 0.5 * size, x, y - 0.08); line(g, '#7a5a38', 0.03, x, y + 0.5 * size, x, y - 0.08); shape(); g.strokeStyle = INK; g.lineWidth = 0.05; g.lineJoin = 'round'; g.stroke(); g.fillStyle = c; g.fill(); line(g, GOLD, 0.025, x + 0.1 * size, y + 0.06 + f(0.1), x + 0.1 * size, y + 0.32 * size + f(0.1)); ell(g, x, y - 0.09, 0.045, 0.045, GOLD);
}
const slit = (g, x, y, old) => { line(g, INK, 0.07, x, y - 0.1, x, y + 0.1); line(g, old > 0.55 ? '#120d16' : '#ffc04d', 0.03, x, y - 0.09, x, y + 0.09); };

const HALLS = {
  city(g, r, old) {   // a keep: gatehouse and two towers before a great hall
    const s = grey(ROCK, old), d = grey('#7f7974', old), top = grey('#3f4f70', old), Q = (x, y, w, h) => plane([x, y - h], [x + w, y - h], [x + w, y], [x, y]);
    const back = Q(-0.86, -1.3, 1.72, 1.55); part(() => quad(g, d, back, 0, 0, 1, 1)); stones(g, r, d, back, 11, 10, old, 0.12); teeth(g, r, d, -0.95, 0.95, -2.84, 0.24, old, 6);
    for (const x of [-0.5, 0, 0.5]) pane(g, Q(x - 0.12, -2.02, 0.24, 0.52), 0, 0, 1, 1, old, 0.3);
    tower(g, r, d, 0.62, -2.4, 0.27, 1.0, old); if (old < 0.75) spire(g, r, top, 0.62, -3.36, 0.38, 1.0, old); slit(g, 0.56, -2.95, old);
    const wall = Q(-1.2, 0.06, 2.4, 1.42); part(() => quad(g, s, wall, 0, 0, 1, 1)); stones(g, r, s, wall, 10, 13, old); teeth(g, r, s, -0.8, 0.8, -1.38, 0.22, old, 6);
    for (const [k, h] of [[-1, 2.15], [1, 2.0]]) { const x = k * 1.18; tower(g, r, s, x, 0.06, 0.4, h, old); part(() => { box(g, dark(s, 0.15), x - 0.46, -h - 0.02, 0.92, 0.13); }); for (let n = 0; n < 7; n++) line(g, INK, 0.035, x - 0.4 + n * 0.133, -h + 0.1, x - 0.4 + n * 0.133, -h + 0.18); if (old < 0.8) spire(g, r, top, x, -h, 0.54, 1.3, old); else teeth(g, r, s, x - 0.44, x + 0.44, -h, 0.2, old, 4); slit(g, x - 0.06, -1.62, old); slit(g, x - 0.06, -0.72, old); }
    // the gate
    const gate = Q(-0.36, 0.08, 0.72, 0.98), arch = (e, c) => curve(g, c, -0.36 - e, 0.08, -0.36 - e, -0.5, -0.36 - e, -0.5, -0.36 - e, -0.9 - e, 0, -0.98 - e, 0.36 + e, -0.9 - e, 0.36 + e, -0.5, 0.36 + e, -0.5, 0.36 + e, 0.08); arch(0.12, INK); arch(0.1, pale(s, 0.2)); arch(0.015, INK);
    if (old < 0.6) { g.save(); g.beginPath(); g.moveTo(-0.36, 0.08); g.lineTo(-0.36, -0.5); g.quadraticCurveTo(-0.36, -0.9, 0, -0.98); g.quadraticCurveTo(0.36, -0.9, 0.36, -0.5); g.lineTo(0.36, 0.08); g.clip(); g.fillStyle = fade(g, 0, -0.9, 0, 0.1, '#2a1a1a', '#6a3a1c', '#b9702c'); g.fillRect(-0.4, -1, 0.8, 1.1); for (let n = 0; n < 6; n++) { line(g, '#0f0b10', 0.035, -0.3 + n * 0.12, -1, -0.3 + n * 0.12, -0.5); poly(g, '#0f0b10', -0.325 + n * 0.12, -0.5, -0.275 + n * 0.12, -0.5, -0.3 + n * 0.12, -0.42); } for (const y of [-0.62, -0.76]) line(g, '#0f0b10', 0.03, -0.4, y, 0.4, y); g.restore(); }
    for (let n = -3; n < 4; n++) { const a = n * 0.4 - 1.571; line(g, '#1a141c66', 0.014, Math.cos(a) * 0.4, -0.5 + Math.sin(a) * 0.47, Math.cos(a) * 0.47, -0.5 + Math.sin(a) * 0.58); }
    if (old < 0.85) { banner(g, -0.6, -1.12, 0.24, 0.72, RED, 'lion', old); banner(g, 0.6, -1.12, 0.24, 0.72, RED, 'lion', old); }
    part(() => { curve(g, grey('#2f4a7c', old), -0.13, -1.3, 0, -1.33, 0.13, -1.3, 0.14, -1.1, 0, -1.0, -0.14, -1.1, -0.13, -1.3); }); ARMS.cross(g, 0, -1.17, 1, GOLD);
    for (let n = 0; n < 3; n++) { part(() => box(g, pale(s, 0.05 + n * 0.1), -0.56 + n * 0.07, 0.17 - n * 0.055, 1.12 - n * 0.14, 0.065)); }
    if (old > 0.35) { ivy(g, r, -1.1, -0.6, 0.35, 0.75, 120); ivy(g, r, 0.7, -1.8, 0.5, 0.5, 100); }
  },
  build(g, r, old) {   // an arch going up inside its scaffold, and the great wheel that lifts the stones
    const w = grey(WOOD, old), t = grey(TIMBER, old), s = grey('#a39a8c', old), flat = plane([0, 0], [1, 0], [1, 1], [0, 1]), post = (a, b, c, d, z = 0.08) => beam(g, flat, t, z, a, b, c, d);
    for (const [y, n] of [[0.14, 4], [-0.06, 3], [-0.26, 2]]) for (let j = 0; j < n; j++) { const x = -1.32 + (4 - n) * 0.12 + j * 0.235; ell(g, x + 0.12, y - 0.085, 0.125, 0.105, INK); ell(g, x + 0.12, y - 0.088, 0.106, 0.088, '#a9814f'); ell(g, x + 0.12, y - 0.088, 0.065, 0.054, '#8a6238'); ell(g, x + 0.12, y - 0.088, 0.026, 0.022, '#5d3f25'); }
    part(() => { poly(g, s, -0.32, 0.1, -0.32, -1.1, -0.08, -1.1, -0.08, 0.1); poly(g, s, 0.72, 0.1, 0.72, -0.86, 0.96, -0.86, 0.96, 0.1); }); stones(g, r, s, plane([-0.32, -1.1], [-0.08, -1.1], [-0.08, 0.1], [-0.32, 0.1]), 8, 2, old); stones(g, r, s, plane([0.72, -0.86], [0.96, -0.86], [0.96, 0.1], [0.72, 0.1]), 6, 2, old, 0.15);
    for (let n = 0; n < 6; n++) { const a = -3.142 + n * 0.27, b = a + 0.25, R = 0.64, q = 0.4; part(() => poly(g, n % 2 ? s : pale(s, 0.15), 0.32 + Math.cos(a) * R, -1.1 + Math.sin(a) * R, 0.32 + Math.cos(b) * R, -1.1 + Math.sin(b) * R, 0.32 + Math.cos(b) * q, -1.1 + Math.sin(b) * q, 0.32 + Math.cos(a) * q, -1.1 + Math.sin(a) * q)); }
    for (const x of [-0.46, 1.1]) post(x, 0.12, x, -2.0); for (const y of [-0.72, -1.42]) post(-0.58, y, 1.24, y, 0.07); post(-0.46, -0.72, 0.3, -1.42, 0.045); post(1.1, -0.72, 0.4, -1.42, 0.045);
    post(-0.46, -2.0, 0.1, -2.62, 0.09); post(1.1, -2.0, 0.1, -2.62, 0.09); post(0.02, -2.6, -1.05, -2.32, 0.09);
    ell(g, 0.62, -1.9, 0.38, 0.38, INK); ell(g, 0.62, -1.9, 0.36, 0.36, w); ell(g, 0.62, -1.9, 0.29, 0.29, INK); for (let n = 0; n < 8; n++) line(g, w, 0.035, 0.62, -1.9, 0.62 + Math.cos(n * 0.785) * 0.33, -1.9 + Math.sin(n * 0.785) * 0.33); ell(g, 0.62, -1.9, 0.07, 0.07, grey(GOLD, old));
    line(g, INK, 0.035, -1.02, -2.32, -1.02, -1.3); line(g, '#c2a56a', 0.02, -1.02, -2.32, -1.02, -1.3); if (old < 0.6) { const q = plane([-1.22, -1.12], [-0.82, -1.12], [-0.82, -0.86], [-1.22, -0.86]); line(g, '#c2a56a', 0.018, -1.02, -1.3, -1.2, -1.12); line(g, '#c2a56a', 0.018, -1.02, -1.3, -0.84, -1.12); part(() => quad(g, s, q, 0, 0, 1, 1)); quad(g, pale(s, 0.25), q, 0, 0, 1, 0.25); quad(g, dark(s, 0.3), q, 0.85, 0, 1, 1); }
    part(() => { box(g, w, 0.16, -0.16, 0.5, 0.07); line(g, t, 0.05, 0.22, -0.1, 0.18, 0.12); line(g, t, 0.05, 0.6, -0.1, 0.64, 0.12); }); part(() => { poly(g, '#aab6c0', 0.22, -0.2, 0.5, -0.27, 0.5, -0.19); line(g, WOOD, 0.045, 0.5, -0.24, 0.6, -0.27); });
    if (old > 0.35) ivy(g, r, 0.1, -0.4, 0.8, 0.5, 130);
  },
  quests(g, r, old) {
    const w = grey('#6e4a30', old), t = grey(TIMBER, old), flat = plane([0, 0], [1, 0], [1, 1], [0, 1]), Q = plane([-0.68, -1.32], [0.68, -1.32], [0.68, -0.44], [-0.68, -0.44]);
    for (const x of [-0.72, 0.72]) { beam(g, flat, t, 0.12, x, 0.08, x, -1.5); part(() => { curve(g, t, x - 0.07, -1.5, x - 0.12, -1.72, x + (x < 0 ? -0.16 : 0.16), -1.86, x + 0.12, -1.7, x + 0.07, -1.5); }); }
    part(() => quad(g, w, Q, 0, 0, 1, 1)); for (let n = 0; n < 5; n++) { quad(g, n % 2 ? w : pale(w, 0.12), Q, 0, n / 5 + 0.008, 1, (n + 1) / 5 - 0.008); line(g, '#1a111444', 0.012, ...Q(0.08 + n * 0.1, n / 5 + 0.1), ...Q(0.5 + n * 0.08, n / 5 + 0.1)); }
    if (old < 0.75) for (const [x, y, a, p, wide, seal] of [[-0.58, -1.24, 0.06, '#e6d4a4', 0.32, 1], [-0.19, -1.26, -0.05, '#efe2bd', 0.3, 0], [0.2, -1.23, 0.05, '#dcc48c', 0.36, 1], [-0.5, -0.83, -0.06, '#efe2bd', 0.28, 0], [-0.12, -0.84, 0.07, '#e6d4a4', 0.3, 1], [0.28, -0.82, -0.04, '#e9d9ae', 0.27, 0]]) {
      if (old > 0.3 && r() < old) continue;
      g.save(); g.translate(x, y); g.rotate(a); box(g, '#120a1888', 0.016, 0.022, wide, 0.34); part(() => poly(g, p, 0, 0.01, wide * 0.4, 0, wide, 0.012, wide - 0.012, 0.32, wide * 0.6, 0.335, 0.01, 0.32)); poly(g, dark(p, 0.25), wide, 0.32, wide - 0.07, 0.325, wide - 0.008, 0.25); for (let n = 0; n < 4; n++) line(g, '#3a2a3a99', 0.014, 0.045, 0.075 + n * 0.045, wide - (n === 3 ? 0.17 : 0.05), 0.078 + n * 0.045); if (seal) { ell(g, wide * 0.66, 0.27, 0.042, 0.04, '#6b1512'); ell(g, wide * 0.66 - 0.008, 0.262, 0.026, 0.024, '#c23b2c'); } ell(g, wide / 2, 0.02, 0.02, 0.02, INK); ell(g, wide / 2 - 0.004, 0.014, 0.012, 0.012, GOLD); g.restore();
    }
    if (old < 0.6) { g.save(); g.translate(0.46, -0.72); g.rotate(2.5); line(g, INK, 0.05, 0, 0, 0, 0.3); part(() => { poly(g, '#cdd7de', -0.03, 0, 0.03, 0, 0.012, -0.2, 0, -0.24, -0.012, -0.2); line(g, GOLD, 0.035, -0.07, 0.01, 0.07, 0.01); line(g, '#3a2418', 0.04, 0, 0.04, 0, 0.14); }); g.restore(); }
    const roof = plane([-0.8, -1.86], [0.8, -1.86], [1.0, -1.38], [-1.0, -1.38]); part(() => quad(g, INK, roof, 0, 0, 1, 1)); slates(g, r, grey('#7c3a2b', old), roof, 5, 11, old); line(g, INK, 0.12, -0.84, -1.87, 0.84, -1.87); line(g, t, 0.08, -0.84, -1.87, 0.84, -1.87); line(g, pale(t, 0.3), 0.02, -0.84, -1.89, 0.84, -1.89);
    if (old < 0.5) { lantern(g, 0.98, -1.12); lantern(g, -0.86, -1.12); } if (old > 0.35) ivy(g, r, -0.6, -0.5, 0.35, 0.6, 80);
  },
  world(g, r, old) {   // the tower of someone who watches the stars
    const s = grey('#87828c', old), top = grey('#4a3a6e', old), w = grey(WOOD, old), t = grey(TIMBER, old);
    tower(g, r, s, 0, 0.1, 0.56, 0.3, old, 2); tower(g, r, s, 0, -0.1, 0.45, 2.5, old);
    tower(g, r, s, 0.42, -1.45, 0.2, 0.62, old, 5); if (old < 0.8) spire(g, r, top, 0.42, -2.05, 0.28, 0.62, old); poly(g, INK, 0.22, -1.42, 0.62, -1.42, 0.42, -1.1); poly(g, dark(s, 0.4), 0.24, -1.42, 0.6, -1.42, 0.42, -1.13); slit(g, 0.42, -1.78, old);
    tower(g, r, pale(s, 0.05), 0, -2.5, 0.6, 0.62, old, 5); for (let n = 0; n < 8; n++) { const a = -0.52 + n * 0.149; line(g, INK, 0.05, a, -2.38 + Math.cos(a * 2.4) * 0.02, a * 0.84, -2.24); }
    for (const x of [-0.3, 0.02, 0.32]) pane(g, plane([x - 0.09, -3.02], [x + 0.09, -3.02], [x + 0.09, -2.62], [x - 0.09, -2.62]), 0, 0, 1, 1, old, 0.3);
    if (old < 0.75) { spire(g, r, top, 0, -3.1, 0.82, 1.5, old); for (const [x, y, k] of [[-0.26, -3.36, 0.5], [0.1, -3.62, 0.38], [0.3, -3.3, 0.42]]) ARMS.star(g, x, y, k, GOLD); } else teeth(g, r, s, -0.62, 0.62, -3.1, 0.22, old, 5);
    door(g, plane([-0.22, -0.72], [0.22, -0.72], [0.22, 0.12], [-0.22, 0.12]), 0.12, 0.76, 0.98, old, '#3a2f52'); slit(g, -0.12, -1.25, old); slit(g, 0.1, -1.85, old); rune(g, 0, -0.86, 0.9, 77, old < 0.5 ? WARD : '#4a4653');
    if (old < 0.6) part(() => { line(g, t, 0.06, -0.5, -2.6, -0.86, -2.72); g.save(); g.translate(-0.94, -2.76); g.rotate(-0.5); box(g, '#8a6a2c', -0.2, -0.06, 0.34, 0.12); box(g, GOLD, -0.32, -0.08, 0.13, 0.16); box(g, GOLD, 0.12, -0.05, 0.06, 0.1); g.restore(); });
    if (old < 0.6) banner(g, -0.27, -1.62, 0.2, 0.62, '#4a3a6e', 'star', old); if (old > 0.35) { ivy(g, r, -0.3, -0.8, 0.25, 0.9, 110); ivy(g, r, 0.2, -2.5, 0.4, 0.3, 60); }
  },
};
const FRAME = { city: [2, 5.1, 4, 5.6], build: [1.7, 2.95, 3.2, 3.4], quests: [1.3, 2.2, 2.6, 2.6], world: [1.5, 5, 3, 5.5] }, FOOT = { city: [2, 0.5, 0, 0.1], build: [1.7, 0.45, 0, 0.1], quests: [1.15, 0.25, 0, 0.08], world: [1.05, 0.34, 0, 0.12] };
export const hallOf = (k, m, px) => { const old = worn(m.look); return picture(`hall ${k} ${old}`, px, FRAME[k], (g) => HALLS[k](g, dice(k.length * 9), old), { foot: FOOT[k] }); };

// ---- the towers that stand spread over the land. Each kind has a crown of its own, and whoever holds one lights it and
// hangs out their colours. `fire` is the light of those who live there, or null while it stands empty. What is built
// on to them is in castle.js.
export const LIGHT = { fell: ['#e9ffb8', '#b6f04e', '#4f9a34'], gold: ['#fff0b0', '#ffc04d', '#d9761f'], cold: ['#f0fff8', '#7fe8d8', '#2f8c98'] };
const CROWNS = {
  spire(g, r, s, lit) { tower(g, r, pale(s, 0.05), 0, -3.35, 0.5, 0.62, 0, 5); for (const x of [-0.24, 0.02, 0.27]) { poly(g, INK, x - 0.075, -3.42, x - 0.075, -3.78, x, -3.88, x + 0.075, -3.78, x + 0.075, -3.42); if (lit) poly(g, lit[1], x - 0.05, -3.45, x - 0.05, -3.77, x, -3.84, x + 0.05, -3.77, x + 0.05, -3.45); } spire(g, r, '#454f70', 0, -3.95, 0.72, 1.5, 0); },
  beacon(g, r, s, lit) {
    for (const x of [-0.56, 0.56]) part(() => box(g, s, x - 0.07, -4.35, 0.14, 1.1)); part(() => curve(g, '#3b3640', -0.46, -3.62, 0, -3.66, 0.46, -3.62, 0.3, -3.3, 0, -3.26, -0.3, -3.3, -0.46, -3.62));
    if (lit) { curve(g, lit[2], -0.4, -3.6, -0.44, -4.0, -0.2, -4.12, -0.12, -4.34, 0.08, -4.1, 0.42, -4.02, 0.4, -3.6); curve(g, lit[1], -0.28, -3.6, -0.28, -3.88, -0.1, -3.96, -0.02, -4.16, 0.1, -3.94, 0.28, -3.86, 0.28, -3.6); curve(g, lit[0], -0.13, -3.6, -0.13, -3.78, 0, -3.92, 0.13, -3.78, 0.13, -3.6); } else ell(g, 0, -3.62, 0.36, 0.07, '#17131a');
    spire(g, r, '#7a3b30', 0, -4.3, 0.76, 0.82, 0);
  },
  broken(g, r, s, lit) {
    part(() => poly(g, s, -0.62, -3.3, -0.64, -4.35, -0.5, -4.62, -0.36, -4.3, -0.26, -4.42, -0.12, -3.95, 0.05, -3.9, 0.12, -3.62, 0.34, -3.66, 0.42, -3.42, 0.62, -3.3)); poly(g, dark(s, 0.3), -0.3, -3.34, -0.26, -4.4, -0.12, -3.95, 0.05, -3.9, 0.12, -3.62, 0.34, -3.66, 0.42, -3.42, 0.5, -3.34); for (let n = 0; n < 9; n++) line(g, '#120d1866', 0.02, -0.58 + r(0.4), -4.2 + n * 0.1, -0.42 + r(0.4), -4.2 + n * 0.1);
    if (lit) { ell(g, 0.14, -3.44, 0.24, 0.12, lit[2]); ell(g, 0.14, -3.46, 0.15, 0.08, lit[1]); ell(g, 0.14, -3.47, 0.07, 0.04, lit[0]); } for (const [x, y, k] of [[1.2, 0.02, 1.2], [1.42, -0.16, 0.8], [-1.3, 0, 0.9]]) part(() => poly(g, pale(s, 0.08), x - 0.17 * k, y + 0.1, x - 0.11 * k, y - 0.11 * k, x + 0.06 * k, y - 0.14 * k, x + 0.17 * k, y + 0.08));
  },
  horned(g, r, s, lit) {
    const c = dark(s, 0.1), prong = (x, lean) => part(() => curve(g, c, x - 0.11, -3.3, x - 0.11 + lean * 1.5, -4.1, x + lean * 0.4, -4.7, x - lean, -5.15, x + lean * 1.2, -4.6, x + 0.12 + lean * 1.4, -4.1, x + 0.11, -3.3)); prong(-0.3, -0.06); prong(0.3, 0.06);
    if (lit) { ell(g, 0, -4.05, 0.3, 0.38, `${lit[1]}55`); ell(g, 0, -4.05, 0.21, 0.29, INK); ell(g, 0, -4.05, 0.18, 0.26, lit[2]); ell(g, -0.02, -4.07, 0.12, 0.18, lit[1]); ell(g, -0.04, -4.11, 0.05, 0.08, lit[0]); } else { ell(g, 0, -3.75, 0.2, 0.26, INK); ell(g, -0.03, -3.78, 0.13, 0.18, '#37313f'); }
    prong(-0.62, -0.22); prong(0.62, 0.22); prong(0, 0);
  },
};
export const ROCKS = { spire: '#87828c', beacon: '#8f877a', broken: '#7f7a80', horned: '#67616f' };
export const spireOf = (kind, fire, cloth, px) => picture(`tower ${kind} ${fire} ${cloth}`, px, [1.7, 5.8, 3.4, 6.2], (g) => {
  const r = dice(kind.length * 13 + 2), s = ROCKS[kind], lit = LIGHT[fire] ?? null, a = kind === 'spire' ? 0.62 : 0.7;
  tower(g, r, dark(s, 0.12), 0, 0.1, a + 0.4, 0.3, 0, 2); tower(g, r, s, 0, -0.12, a + 0.14, 1.55, 0); tower(g, r, pale(s, 0.08), 0, -1.6, a + 0.12, 0.14, 0, 1); tower(g, r, s, 0, -1.7, a, 1.4, 0);
  for (const [x, w] of [[-0.86, 0.3], [0.6, 0.3]]) part(() => poly(g, dark(s, 0.16), x - 0.02, 0.14, x + (x < 0 ? 0.16 : 0.02), -1.1, x + w - (x < 0 ? 0 : 0.14), -1.1, x + w, 0.16));
  tower(g, r, dark(s, 0.1), 0, -2.95, a + 0.22, 0.34, 0, 3); for (let n = 0; n < 9; n++) line(g, INK, 0.045, -a - 0.12 + n * (a + 0.12) / 4, -2.9, -a + n * a / 4, -2.72);
  CROWNS[kind](g, r, s, lit); if (kind !== 'broken') teeth(g, r, s, -a - 0.24, a + 0.24, -3.22, 0.22, 0, 6);
  for (let n = 0; n < 3; n++) part(() => box(g, pale(s, 0.05 + n * 0.07), -0.5 + n * 0.07, 0.2 - n * 0.07, 1 - n * 0.14, 0.08));
  door(g, plane([-0.26, -1.02], [0.26, -1.02], [0.26, 0.08], [-0.26, 0.08]), 0.1, 0.8, 0.98, 1, '#2a1f22'); if (lit) curve(g, `${lit[1]}aa`, -0.18, 0.06, -0.18, -0.35, 0, -0.5, 0.18, -0.35, 0.18, 0.06);
  for (const [x, y] of [[0.1, -1.32], [-0.22, -2.0], [0.24, -2.45]]) { poly(g, INK, x - 0.07, y + 0.14, x - 0.07, y - 0.16, x, y - 0.24, x + 0.07, y - 0.16, x + 0.07, y + 0.14); if (lit) poly(g, lit[1], x - 0.042, y + 0.12, x - 0.042, y - 0.15, x, y - 0.2, x + 0.042, y - 0.15, x + 0.042, y + 0.12); }
  if (cloth) for (const x of [-0.44, 0.44]) banner(g, x, -2.62, 0.28, 0.95, cloth, 'star', 0); else { ivy(g, r, -0.5, -0.55, 0.32, 0.75, 120); ivy(g, r, 0.55, -0.25, 0.3, 0.45, 70); }
}, { foot: [1.25, 0.4, 0, 0.12] });

// ---- a treasure: the more it is worth, the bigger the hoard, on a cloth of its owner's colour.
const heap = (value) => (value < 1 ? 0 : Math.min(1, (value / 60000) ** 0.3));
const gem = (g, c, u, v, k = 1) => { part(() => poly(g, c, u - 0.075 * k, v - 0.01, u - 0.04 * k, v - 0.075 * k, u + 0.04 * k, v - 0.075 * k, u + 0.075 * k, v - 0.01, u, v + 0.09 * k)); poly(g, pale(c, 0.6), u - 0.075 * k, v - 0.01, u - 0.04 * k, v - 0.075 * k, u, v - 0.01); poly(g, dark(c, 0.35), u + 0.02 * k, v - 0.01, u + 0.075 * k, v - 0.01, u, v + 0.09 * k); };
export function pileOf(value, cloth, px, crown) {
  const step = Math.ceil(heap(value) * 40), rich = value >= 20000 ? 2 : value >= 5000 ? 1 : 0;
  return picture(`pile ${step} ${rich} ${cloth}`, px, [1.55, 2, 3.1, 2.7], (g) => {
    const size = step / 40, a = 0.26 + size * 0.75, h = size ** 1.3 * 1.15, r = dice(9), w = a + 0.2, d = 0.19 + size * 0.11, rug = plane([-w * 0.86, -d], [w * 0.86, -d], [w, d + 0.03], [-w, d + 0.03]);
    part(() => quad(g, dark(cloth, 0.15), rug, 0, 0, 1, 1)); quad(g, GOLD, rug, 0.05, 0.1, 0.95, 0.9); quad(g, cloth, rug, 0.075, 0.16, 0.925, 0.84); for (let n = 0; n < 9; n++) { const [x, y] = rug(n / 8.0, 1); line(g, GOLD, 0.018, x, y, x, y + 0.05); }
    for (const [u, v] of [[0.14, 0.5], [0.86, 0.5]]) { const [x, y] = rug(u, v); poly(g, GOLD, x - 0.05, y, x, y - 0.04, x + 0.05, y, x, y + 0.04); }
    if (!size) return;
    if (step > 9) { const k = 0.55 + size * 0.55, x = -a * 0.46, y = -h * 0.2 + 0.02; g.save(); g.translate(x, y); g.scale(k, k); chest(g, true); g.restore(); }   // a chest that could not hold it
    curve(g, fade(g, -a, 0, a, 0, '#b97a22', '#96591a', '#5c3312'), -a, 0.05, -a * 0.55, -h * 0.55, -a * 0.14, -h, 0, -h * 1.08, a * 0.14, -h, a * 0.55, -h * 0.55, a, 0.05, 0, 0.21 + size * 0.12, -a, 0.05);
    if (step > 14) part(() => { g.save(); g.translate(a * 0.42, -h * 0.5); g.rotate(0.35); poly(g, '#dfe8ee', -0.04, 0.1, 0.04, 0.1, 0.04, -0.34, -0.04, -0.34); line(g, GOLD, 0.05, -0.13, -0.36, 0.13, -0.36); line(g, '#3a2418', 0.05, 0, -0.39, 0, -0.52); ell(g, 0, -0.56, 0.045, 0.045, GOLD); g.restore(); });
    for (let k = 0, n = Math.round(9 + size * 120); k < n; k++) {   // from the back and top down to the front
      const up = 1 - (k + 0.5) / n, wide = a * (1 - up * 0.86), x = r(1, -1) * wide * 0.94, y = 0.1 + size * 0.06 - up * h - (1 - Math.abs(x) / (wide + 0.01)) * 0.04, sun = clamp(0.62 - x / a * 0.4 + r(0.25, -0.25)), turn = r(0.5, -0.5);
      ell(g, x, y + 0.024, 0.09, 0.05, '#4a260c', turn); ell(g, x, y, 0.085, 0.046, sun > 0.72 ? '#ffd968' : sun > 0.42 ? '#f0b02c' : '#b9741f', turn); ell(g, x, y, 0.055, 0.027, sun > 0.5 ? '#d9942a' : '#96591a', turn); ell(g, x - 0.025, y - 0.012, 0.028, 0.011, '#fff3c4', turn);
    }
    if (step > 6) part(() => { const x = a * 0.72, y = 0.06; poly(g, '#e0b04a', x - 0.075, y - 0.24, x + 0.075, y - 0.24, x + 0.05, y - 0.13, x + 0.015, y - 0.1, x + 0.015, y - 0.02, x + 0.055, y + 0.01, x - 0.055, y + 0.01, x - 0.015, y - 0.02, x - 0.015, y - 0.1, x - 0.05, y - 0.13); ell(g, x, y - 0.24, 0.075, 0.024, '#7a2020'); });
    if (rich) for (const [x, y, c] of [[-0.3, 0.42, '#b0221c'], [0.3, 0.22, '#1d7f96'], [0.02, 0.62, '#6f3f9c'], [-0.1, 0.16, '#2f8a4c']]) gem(g, c, x * a, -y * h);
    if (rich > 1) { g.save(); g.translate(0, -h + 0.02); part(() => crown(g)); g.restore(); }
  }, { foot: [0.75 + heap(value) * 0.75, 0.3, 0, 0.04] });
}
export const sackOf = (px) => picture('sack', px, [0.5, 0.7, 1, 0.9], (g) => { part(() => { curve(g, fade(g, -0.25, 0, 0.27, 0, '#9a6d42', '#70492a', '#432a19'), -0.2, 0.02, -0.34, -0.16, -0.12, -0.34, 0, -0.38, 0.12, -0.34, 0.36, -0.16, 0.2, 0.02, 0, 0.1, -0.2, 0.02); curve(g, '#8a6038', -0.12, -0.33, -0.16, -0.44, -0.09, -0.46, 0, -0.42, 0.1, -0.47, 0.16, -0.42, 0.12, -0.33, 0, -0.29, -0.12, -0.33); }); line(g, RED, 0.05, -0.12, -0.335, 0, -0.31, 0.12, -0.335); bend(g, '#24140c66', 0.018, -0.1, -0.24, -0.14, -0.14, -0.1, -0.04); poly(g, '#5a3f26', 0.02, -0.2, 0.14, -0.18, 0.12, -0.06, 0.03, -0.07); }, { foot: [0.42, 0.14] });

export function chest(g, full) {
  part(() => { g.fillStyle = INK; box(g, '#4b2f1f', -0.42, -0.36, 0.84, 0.42); }); for (let n = 0; n < 4; n++) box(g, n % 2 ? '#5d3b25' : '#6d472d', -0.41, -0.34 + n * 0.1, 0.82, 0.088);
  if (full) { part(() => poly(g, '#4b2f1f', -0.44, -0.4, -0.4, -0.78, 0.4, -0.78, 0.44, -0.4)); poly(g, '#24150f', -0.37, -0.42, -0.34, -0.72, 0.34, -0.72, 0.37, -0.42); for (let n = 0; n < 16; n++) { ell(g, -0.36 + n * 0.048, -0.38 - (n % 3) * 0.035, 0.055, 0.032, '#4a260c'); ell(g, -0.36 + n * 0.048, -0.385 - (n % 3) * 0.035, 0.048, 0.026, n % 2 ? '#f0b02c' : '#ffd968'); } }
  else part(() => curve(g, '#5d3b25', -0.44, -0.34, -0.43, -0.62, 0, -0.66, 0.43, -0.62, 0.44, -0.34));
  for (const x of [-0.33, 0.23]) { box(g, '#17131a', x - 0.01, full ? -0.36 : -0.56, 0.12, full ? 0.42 : 0.62); box(g, '#7f8a96', x + 0.008, full ? -0.36 : -0.55, 0.084, full ? 0.41 : 0.6); for (const y of [-0.28, -0.08]) ell(g, x + 0.05, y, 0.018, 0.018, '#dfe8ee'); } box(g, '#17131a', -0.44, -0.4, 0.88, 0.08); box(g, '#7f8a96', -0.43, -0.385, 0.86, 0.05); part(() => box(g, GOLD, -0.075, -0.42, 0.15, 0.17)); ell(g, 0, -0.36, 0.022, 0.024, INK); line(g, INK, 0.02, 0, -0.35, 0, -0.3);
}
// ---- a goblin lair (for the others see foes.js): a den in the rock behind a skull, stakes, hides, bones, and the chest.
export const lairOf = (full, px) => picture(`lair ${full}`, px, [3, 3.2, 6, 4.7], (g) => {
  const r = dice(21), bone = '#e2d4ad', stake = (x, y, h, k = 0) => part(() => { poly(g, '#4b3222', x - 0.075, y + 0.03, x - 0.06 + k, y - h * 0.8, x + 0.01 + k, y - h, x + 0.08 + k, y - h * 0.8, x + 0.09, y + 0.03); poly(g, '#7d583a', x - 0.06, y + 0.02, x - 0.045 + k, y - h * 0.8, x + 0.01 + k, y - h * 0.96, x + 0.005, y); line(g, '#c2a56a', 0.022, x - 0.06, y - 0.34, x + 0.08, y - 0.32); });
  // the rock
  const lump = (c, ...p) => part(() => poly(g, c, ...p));
  lump('#4d4851', -1.75, -0.35, -1.6, -1.2, -1.15, -1.75, -0.55, -2.3, 0.15, -2.5, 0.8, -2.15, 1.3, -1.6, 1.7, -1.05, 1.85, -0.35);
  for (const [c, ...p] of [['#77707a', -1.6, -1.2, -1.15, -1.75, -0.9, -1.35, -1.2, -0.85], ['#8b848b', -1.15, -1.75, -0.55, -2.3, -0.4, -1.8, -0.9, -1.35], ['#968f92', -0.55, -2.3, 0.15, -2.5, 0.2, -1.95, -0.4, -1.8], ['#6b6570', 0.15, -2.5, 0.8, -2.15, 0.65, -1.7, 0.2, -1.95], ['#524d58', 0.8, -2.15, 1.3, -1.6, 1.0, -1.2, 0.65, -1.7], ['#3f3b46', 1.3, -1.6, 1.7, -1.05, 1.85, -0.35, 1.2, -0.5, 1.0, -1.2], ['#5f5a65', -1.75, -0.35, -1.6, -1.2, -1.2, -0.85, -1.15, -0.35]]) poly(g, c, ...p);
  for (let n = 0; n < 40; n++) { const a = r(-0.2, -2.9), d = r(1.7, 0.8), x = Math.cos(a) * d, y = -0.5 + Math.sin(a) * d * 1.1; ell(g, x, y, r(0.1, 0.03), 0.03, n % 2 ? '#1a162455' : '#5f704055', r(3)); }
  // the mouth is the mouth of a skull
  part(() => { curve(g, bone, -0.95, -1.0, -1.02, -2.05, 0, -2.12, 1.02, -2.05, 0.95, -1.0, 0.86, -0.66, 0.6, -0.72, 0.62, -0.42, 0.3, -0.5, -0.3, -0.5, -0.62, -0.42, -0.6, -0.72, -0.86, -0.66, -0.95, -1.0); }); curve(g, '#b8a67c', 0.4, -1.98, 0.98, -1.9, 0.93, -1.0, 0.86, -0.68, 0.62, -0.72, 0.7, -1.2, 0.4, -1.98);
  for (const k of [-1, 1]) { poly(g, INK, k * 0.68, -1.42, k * 0.4, -1.52, k * 0.18, -1.2, k * 0.36, -0.98, k * 0.66, -1.08); ell(g, k * 0.42, -1.22, 0.09, 0.07, '#b8461f'); ell(g, k * 0.42, -1.22, 0.045, 0.036, '#ffc04d'); bend(g, '#8a764c', 0.02, k * 0.3, -1.95, k * 0.42, -1.8, k * 0.34, -1.66); } poly(g, INK, 0, -1.12, -0.1, -0.86, 0.1, -0.86);
  curve(g, '#0b080f', -0.56, 0.06, -0.6, -0.76, 0, -0.8, 0.6, -0.76, 0.56, 0.06); for (let n = 0; n < 7; n++) { const x = -0.45 + n * 0.15; part(() => poly(g, bone, x - 0.06, -0.72, x + 0.06, -0.72, x, -0.72 + (n % 2 ? 0.2 : 0.3))); } for (const k of [-1, 1]) part(() => curve(g, bone, k * 0.72, -1.85, k * 1.35, -2.1, k * 1.5, -2.85, k * 1.1, -2.35, k * 0.6, -2.05, k * 0.62, -1.95, k * 0.72, -1.85));
  for (const [x, y, h] of [[-2.7, 0.05, 0.95], [-2.5, -0.2, 1.1], [-2.26, -0.42, 1.0], [-2.0, -0.55, 1.2], [2.0, -0.55, 1.1], [2.26, -0.42, 1.2], [2.5, -0.2, 1.0], [2.7, 0.05, 1.05]]) stake(x, y, h, x * 0.03);
  // hides stretched over poles
  for (const [x, y, k, c] of [[-1.72, -0.02, 0.98, '#7a5638'], [1.78, -0.05, 0.9, '#65452f']]) { for (const s of [-1, 1]) { line(g, INK, 0.075, x + s * 0.14 * k, y - 1.42 * k, x - s * 0.06, y - 1.05 * k); line(g, '#5c3d28', 0.045, x + s * 0.14 * k, y - 1.42 * k, x - s * 0.06, y - 1.05 * k); } part(() => curve(g, fade(g, x - 0.75 * k, 0, x + 0.75 * k, 0, pale(c, 0.2), c, dark(c, 0.55)), x - 0.76 * k, y, x - 0.28 * k, y - 0.55 * k, x, y - 1.18 * k, x + 0.28 * k, y - 0.55 * k, x + 0.76 * k, y, x, y + 0.12, x - 0.76 * k, y)); curve(g, '#0b080f', x - 0.2 * k, y + 0.05, x - 0.08 * k, y - 0.4 * k, x, y - 0.68 * k, x + 0.1 * k, y - 0.4 * k, x + 0.24 * k, y + 0.05); for (const [a, b, z] of [[-0.36, -0.3, 0.09], [0.36, -0.22, 0.1]]) { ell(g, x + a * k, y + b * k, z, z * 0.8, dark(c, 0.35)); for (let n = 0; n < 5; n++) line(g, '#cdb88a', 0.014, x + a * k + Math.cos(n * 1.25) * z * 0.8, y + b * k + Math.sin(n * 1.25) * z * 0.65, x + a * k + Math.cos(n * 1.25) * z * 1.25, y + b * k + Math.sin(n * 1.25) * z); } }
  for (const x of [-0.95, 1.12]) { line(g, INK, 0.08, x, 0.2, x, -1.05); line(g, '#5c3d28', 0.05, x, 0.2, x, -1.05); part(() => { poly(g, '#6b1a18', x - 0.17, -1.0, x + 0.17, -1.0, x + 0.15, -0.42, x + 0.05, -0.52, x - 0.03, -0.38, x - 0.15, -0.5); }); for (const k of [-0.07, 0, 0.07]) line(g, '#d9c48c', 0.024, x + k + 0.03, -0.86, x + k - 0.03, -0.62); part(() => { ell(g, x, -1.14, 0.11, 0.1, bone); }); for (const k of [-1, 1]) ell(g, x + k * 0.04, -1.13, 0.026, 0.032, INK); }
  for (const [x, y, a] of [[-1.5, 0.62, 0.4], [1.9, 0.55, -0.3], [-0.4, 0.95, 0.1], [0.5, 0.9, -0.5]]) { g.save(); g.translate(x, y); g.rotate(a); part(() => { line(g, bone, 0.036, -0.13, 0, 0.13, 0); for (const u of [-0.14, 0.14]) { ell(g, u, -0.022, 0.03, 0.03, bone); ell(g, u, 0.022, 0.03, 0.03, bone); } }); g.restore(); }
  for (let n = 0; n < 9; n++) { const t = n * 0.7; ell(g, 0.95 + Math.cos(t) * 0.32, 0.5 + Math.sin(t) * 0.15, 0.09, 0.065, INK); ell(g, 0.95 + Math.cos(t) * 0.32, 0.5 + Math.sin(t) * 0.15, 0.075, 0.05, n % 2 ? '#6d6772' : '#524d58'); } ell(g, 0.95, 0.49, 0.22, 0.09, '#150c0e'); line(g, '#4a2f1e', 0.07, 0.8, 0.54, 1.08, 0.44); line(g, '#3a2418', 0.07, 0.82, 0.44, 1.1, 0.53);
  g.save(); g.translate(0, 0.24); g.scale(1.05, 1.05); chest(g, full); g.restore();
}, { foot: [2.9, 0.95, 0, 0.05] });
const FIRES = { gold: ['#c4371a', '#f07a1c', '#ffc93c', '#fff3c0'], fell: ['#1f6b3a', '#46b04a', '#a8ec5a', '#f2ffc8'], cold: ['#1f4f6b', '#3fa8b0', '#9ff0e0', '#f0fff8'] };
export function fire(g, x, y, t, size = 1, id = 0, kind = 'gold') {
  const tones = FIRES[kind], tongue = (c, k, o) => { const s = CALM ? 0 : Math.sin(t * 11 + o + id) * 0.05 + Math.sin(t * 17 + o * 2) * 0.03; curve(g, c, x - 0.15 * k * size, y, x - 0.2 * k * size, y - 0.25 * k * size, x + s * size, y - (0.62 + s) * k * size, x + 0.18 * k * size, y - 0.2 * k * size, x + 0.15 * k * size, y, x, y + 0.07 * size, x - 0.15 * k * size, y); };
  tones.forEach((c, n) => tongue(c, [1, 0.76, 0.52, 0.28][n], [0, 2, 4, 1][n]));
  if (!CALM) for (let n = 0; n < 4; n++) { const a = (t * 0.7 + n * 0.25 + id) % 1; ell(g, x + Math.sin(a * 7 + n * 2) * 0.1 * size, y - 0.4 * size - a * 0.8 * size, 0.018 * (1 - a), 0.018 * (1 - a), tones[2]); }
}
export function smoke(g, x, y, t, id = 0, k = 1) {
  if (CALM) return;
  for (let n = 0; n < 5; n++) { const a = (t * 0.16 + n / 5 + (id % 10) / 10) % 1; ell(g, x + a * 0.5 + Math.sin(a * 5 + id + n) * 0.06, y - a * 1.25, 0.05 + a * 0.17, 0.045 + a * 0.14, `rgba(206,200,196,${0.42 * (1 - a) * Math.min(1, a * 6) * k})`); }
}

// ---- the edge of a zone: old stones, each with a rune that burns while the city is alive.
export const wardOf = (n, px, wild = false) => picture(`ward ${n % 5} ${wild}`, px, [0.4, 1.2, 0.8, 1.45], (g) => {
  const r = dice(n % 5 + 40), h = 0.78 + (n % 5) * 0.06, k = r(0.06, -0.06), top = [[-0.15 + k, -h + 0.08], [0.02 + k, -h - 0.04], [0.15 + k, -h + 0.05]];
  part(() => poly(g, '#7d7982', -0.21, 0.04, -0.2, -0.3, ...top.flat(), 0.19, -0.28, 0.22, 0.05, 0, 0.1)); poly(g, '#98939a', -0.21, 0.04, -0.2, -0.3, ...top[0], ...top[1], 0.02, 0.09); poly(g, '#5f5b68', ...top[1], ...top[2], 0.19, -0.28, 0.22, 0.05, 0.02, 0.09);
  for (let j = 0; j < 7; j++) ell(g, r(0.17, -0.17), -r(h * 0.9, 0.05), r(0.05, 0.02), 0.016, j % 2 ? '#2a243455' : '#5f704088', r(3)); for (let j = 0; j < 14; j++) ell(g, r(0.24, -0.24), 0.05 + r(0.03, -0.03), 0.045, 0.026, ['#4a6530', '#66823d', '#33491f'][j % 3], r(3));
  g.save(); rune(g, -0.01 + k * 0.5, -h * 0.52, 1.25, n % 5 + 21, wild ? '#3a1408' : '#0d2f38', 0.075); rune(g, -0.01 + k * 0.5, -h * 0.52, 1.25, n % 5 + 21, wild ? EMBER[0] : WARD, 0.036); g.restore();
}, { foot: [0.34, 0.12, 0, 0.04] });
export const runeAt = (n) => [-0.78 / 2 - (n % 5) * 0.03, 1.25, n % 5 + 21];

// ---- what others left behind, long before any settler came.
const OLD = '#8a8580';
const RELICS = {
  stones(g, r) { for (const [x, y, h, k] of [[-0.95, -0.35, 1.2, -0.05], [-0.35, -0.6, 1.35, 0.03], [0.35, -0.6, 1.25, -0.03], [0.95, -0.35, 1.3, 0.06]]) { part(() => poly(g, OLD, x - 0.2, y, x - 0.17 + k, y - h, x + 0.14 + k, y - h - 0.06, x + 0.2, y + 0.02)); poly(g, dark(OLD, 0.35), x + 0.05 + k, y - h - 0.04, x + 0.14 + k, y - h - 0.06, x + 0.2, y + 0.02, x + 0.06, y + 0.03); ivy(g, r, x - 0.05, y - 0.12, 0.17, 0.14, 14); } part(() => { poly(g, pale(OLD, 0.1), -0.62, -1.92, 0.6, -1.86, 0.62, -2.08, -0.58, -2.16); }); poly(g, '#ffe9b830', -0.6, -2.14, 0.6, -2.06, 0.6, -2.02, -0.6, -2.1); for (const [x, y, w] of [[-1.05, 0.35, 0.3], [0.9, 0.42, 0.36], [0, 0.55, 0.26]]) { part(() => poly(g, OLD, x - w, y, x - w * 0.8, y - 0.26, x + w * 0.7, y - 0.3, x + w, y + 0.02)); poly(g, pale(OLD, 0.25), x - w * 0.8, y - 0.26, x + w * 0.7, y - 0.3, x + w * 0.6, y - 0.2, x - w * 0.7, y - 0.16); } rune(g, -0.36, -1.2, 1.4, 9, '#3c3843', 0.04); rune(g, 0.36, -1.15, 1.4, 14, '#3c3843', 0.04); },
  arch(g, r) { const q = (x, y, w, h) => plane([x, y - h], [x + w, y - h], [x + w, y], [x, y]); for (const [x, h] of [[-0.95, 1.7], [0.6, 1.15]]) { part(() => box(g, OLD, x, 0.05 - h, 0.36, h)); stones(g, r, OLD, q(x, 0.05, 0.36, h), Math.round(h * 6), 2, 0.5, x > 0 ? 0.18 : 0); } for (let n = 0; n < 6; n++) { const a = -3.142 + n * 0.28, b = a + 0.26; part(() => poly(g, n % 2 ? OLD : pale(OLD, 0.15), Math.cos(a) * 0.95, -1.6 + Math.sin(a) * 0.95, Math.cos(b) * 0.95, -1.6 + Math.sin(b) * 0.95, Math.cos(b) * 0.6, -1.6 + Math.sin(b) * 0.6, Math.cos(a) * 0.6, -1.6 + Math.sin(a) * 0.6)); } for (const [x, y, w] of [[0.1, 0.2, 0.2], [-0.35, 0.3, 0.16], [1.2, 0.2, 0.18]]) { part(() => poly(g, OLD, x - w, y, x - w * 0.9, y - 0.2, x + w * 0.8, y - 0.24, x + w, y - 0.02)); poly(g, pale(OLD, 0.25), x - w * 0.9, y - 0.2, x + w * 0.8, y - 0.24, x + w * 0.7, y - 0.15, x - w * 0.8, y - 0.11); } ivy(g, r, -0.75, -1.2, 0.26, 0.7, 90); ivy(g, r, 0.8, -0.3, 0.26, 0.3, 40); },
  bones(g, r) { const c = '#d6c8a2'; for (let n = 0; n < 6; n++) { const x = -1.15 + n * 0.3, h = 0.75 + Math.sin((n + 0.6) * 0.6) * 0.62; part(() => bend(g, dark(c, 0.3), 0.075, x + 0.12, -0.3, x + 0.02, -h - 0.35, x - 0.34, -h * 0.72)); } part(() => { for (let n = 0; n < 9; n++) ell(g, -1.3 + n * 0.25, -0.02 - Math.sin(n * 0.4) * 0.1, 0.13, 0.09, c); }); for (let n = 0; n < 6; n++) { const x = -1.15 + n * 0.3, h = 0.75 + Math.sin((n + 0.6) * 0.6) * 0.62; part(() => { bend(g, c, 0.085, x, 0, x + 0.34, -h * 0.9, x - 0.12, -h - 0.02); }); } part(() => { curve(g, c, 0.95, 0.05, 0.85, -0.45, 1.25, -0.5, 1.5, -0.48, 1.62, -0.22, 2.0, -0.12, 2.02, 0.06, 1.6, 0.16, 1.2, 0.12, 0.95, 0.05); }); part(() => { curve(g, c, 1.0, -0.36, 0.75, -0.55, 0.62, -0.92, 0.95, -0.72, 1.16, -0.46); curve(g, c, 1.2, -0.45, 1.1, -0.7, 1.05, -1.0, 1.32, -0.75, 1.36, -0.46); }); ell(g, 1.32, -0.2, 0.12, 0.1, INK); ell(g, 1.86, -0.05, 0.035, 0.028, INK); for (let n = 0; n < 6; n++) poly(g, '#f0e5c4', 1.45 + n * 0.09, 0.08, 1.52 + n * 0.09, 0.07, 1.49 + n * 0.09, 0.18); ivy(g, r, -0.6, 0.04, 0.8, 0.1, 60); },
  shrooms(g, r) { for (const [x, y, k, c] of [[-0.42, -0.06, 0.95, '#3f8fa8'], [0.36, -0.1, 1.15, '#7a55b8'], [0.02, 0.1, 0.62, '#3f8fa8'], [0.68, 0.12, 0.5, '#7a55b8'], [-0.7, 0.13, 0.45, '#4aa88f']]) { part(() => curve(g, '#d9ceb0', x - 0.07 * k, y, x - 0.04 * k, y - 0.3 * k, x - 0.06 * k, y - 0.6 * k, x + 0.06 * k, y - 0.6 * k, x + 0.05 * k, y - 0.3 * k, x + 0.09 * k, y)); part(() => curve(g, dark(c, 0.2), x - 0.4 * k, y - 0.52 * k, x - 0.36 * k, y - 1.0 * k, x, y - 1.02 * k, x + 0.36 * k, y - 1.0 * k, x + 0.4 * k, y - 0.52 * k, x, y - 0.42 * k, x - 0.4 * k, y - 0.52 * k)); curve(g, c, x - 0.34 * k, y - 0.6 * k, x - 0.28 * k, y - 0.95 * k, x, y - 0.96 * k, x + 0.12 * k, y - 0.94 * k, x + 0.1 * k, y - 0.62 * k); for (const [a, b, z] of [[-0.18, -0.72, 0.06], [0.02, -0.84, 0.05], [0.18, -0.7, 0.055], [-0.02, -0.62, 0.035]]) ell(g, x + a * k, y + b * k, z * k, z * 0.75 * k, '#c8fff0'); for (let n = -3; n < 4; n++) line(g, '#a8f0dc77', 0.01, x + n * 0.03 * k, y - 0.5 * k, x + n * 0.09 * k, y - 0.51 * k); } for (let n = 0; n < 30; n++) ell(g, r(0.95, -0.95), 0.14 + r(0.08, -0.1), 0.05, 0.03, ['#33491f', '#4a6530', '#66823d'][n % 3], r(3)); },
  statue(g, r) { const s = '#8d898c'; part(() => { box(g, dark(s, 0.15), -0.48, -0.2, 0.96, 0.3); box(g, s, -0.4, -0.38, 0.8, 0.2); }); box(g, pale(s, 0.25), -0.4, -0.38, 0.8, 0.04); part(() => { curve(g, s, -0.36, -0.38, -0.3, -0.9, -0.42, -1.3, -0.4, -1.62, 0, -1.68, 0.4, -1.62, 0.42, -1.3, 0.3, -0.9, 0.36, -0.38, 0, -0.32, -0.36, -0.38); }); part(() => curve(g, pale(s, 0.08), -0.24, -1.56, -0.3, -2.12, 0.02, -2.2, 0.32, -2.08, 0.25, -1.56, 0, -1.46, -0.24, -1.56));
    curve(g, dark(s, 0.4), 0.16, -1.6, 0.4, -1.6, 0.4, -1.3, 0.28, -0.9, 0.35, -0.38, 0.12, -0.36, 0.18, -1.0, 0.16, -1.6); curve(g, dark(s, 0.3), 0.08, -2.14, 0.31, -2.06, 0.24, -1.57, 0.16, -1.5, 0.12, -1.5, 0.22, -1.9, 0.08, -2.14); curve(g, '#17131d', -0.13, -1.62, -0.17, -1.98, 0.01, -2.02, 0.19, -1.96, 0.15, -1.62, 0, -1.54, -0.13, -1.62); for (const x of [-0.26, -0.14, 0.14]) bend(g, dark(s, 0.5), 0.024, x * 0.6, -1.4, x * 0.9, -0.9, x * 1.1, -0.4);
    part(() => { line(g, dark(s, 0.12), 0.1, -0.02, -1.24, 0, -0.44); line(g, dark(s, 0.12), 0.06, -0.2, -1.2, 0.18, -1.2); line(g, s, 0.05, -0.02, -1.26, -0.02, -1.42); }); part(() => { ell(g, -0.07, -1.32, 0.09, 0.065, pale(s, 0.15)); ell(g, 0.06, -1.29, 0.09, 0.065, s); }); ivy(g, r, -0.25, -0.5, 0.25, 0.4, 60); ivy(g, r, 0.3, -0.1, 0.25, 0.14, 26); },
  log(g, r) { part(() => curve(g, fade(g, 0, -0.42, 0, 0.1, '#7d5a3d', '#4d3525', '#291b16'), -1.0, 0.02, -1.1, -0.2, -0.95, -0.38, 0, -0.44, 0.85, -0.34, 1.05, -0.12, 0.85, 0.12, 0, 0.12, -1.0, 0.02)); part(() => { ell(g, 0.9, -0.11, 0.17, 0.23, '#8a6641'); }); ell(g, 0.9, -0.11, 0.11, 0.16, '#1c1310'); for (let n = 0; n < 8; n++) line(g, '#1c131066', 0.014, -0.85 + n * 0.12, -0.3 + (n % 3) * 0.1, -0.5 + n * 0.14, -0.28 + (n % 3) * 0.1); part(() => line(g, '#4d3525', 0.09, -0.4, -0.35, -0.62, -0.72)); for (let n = 0; n < 60; n++) ell(g, r(0.6, -1), -0.36 + r(0.08, -0.07), 0.05, 0.03, ['#4a6530', '#66823d', '#8aa04c', '#33491f'][n % 4], r(3)); for (const [x, y] of [[0.3, 0.05], [0.42, -0.02], [0.18, 0]]) { part(() => ell(g, x, y, 0.09, 0.045, '#c08a3f')); ell(g, x, y - 0.01, 0.06, 0.02, '#e8bd70'); } },
};
export const LOW = new Set(['log', 'bones']);
export const relicOf = (k, px) => picture(`relic ${k}`, px, [1.7, 2.5, 3.9, 3.2], (g) => RELICS[k](g, dice(k.length * 7)), { foot: { bones: [1.8, 0.4, 0.2], stones: [1.5, 0.3, 0, -0.45], arch: [1.4, 0.35], shrooms: [1, 0.3], statue: [0.75, 0.28], log: [1.2, 0.3] }[k] });
