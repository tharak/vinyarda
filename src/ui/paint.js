// Brushes shared by everything that is drawn. There are no image files: whatever is costly to
// draw is drawn once, kept as a small picture, and laid down wherever it is needed.

export const INK = '#1b1418', SHADE = '#15102b';
export const hash = (n) => { const h = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 1; };   // never negative, also when shifted
// A run of random numbers that is the same every time for the same start.
export const dice = (seed) => { let n = hash(seed + 77); return (a = 1, b = 0) => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return b + (a - b) * ((n >>> 8) / 16777216); }; };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// People who have asked their device for less movement get a world that stands still.
export const CALM = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const parts = (s) => (s[0] === '#' ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) : s.match(/[\d.]+/g).slice(0, 3).map(Number));
const mixed = new Map();
export function mix(a, b, t) {
  if (!(t > 0)) return a;
  const key = `${a}${b}${Math.round(t * 50)}`;
  if (!mixed.has(key)) { if (mixed.size > 4000) mixed.clear(); const A = parts(a), B = parts(b); mixed.set(key, `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * Math.min(1, t))).join()})`); }
  return mixed.get(key);
}
export const dark = (c, t = 0.3) => mix(c, '#1a1228', t);
export const pale = (c, t = 0.3) => mix(c, '#ffe9b8', t);

// Shapes. While a rim is being drawn they come out dark and a little larger, so that running the
// same drawing twice gives a figure with an outline.
let ink = 0;
export function rim(width, draw) { const was = ink; ink = width; draw(); ink = 0; draw(); ink = was; }
function done(g, c) {
  if (!ink) { g.fillStyle = c; g.fill(); return; }
  g.strokeStyle = g.fillStyle = INK; g.lineWidth = ink * 2; g.lineJoin = 'round'; g.stroke(); g.fill();
}
export const ell = (g, x, y, a, b, c, turn = 0) => { g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); done(g, c); };
export const poly = (g, c, ...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); done(g, c); };
export const box = (g, c, x, y, w, h) => { g.beginPath(); g.rect(x, y, w, h); done(g, c); };
// A closed curve: a start, then groups of four numbers, a control point and an end.
export const curve = (g, c, x, y, ...q) => { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < q.length; i += 4) g.quadraticCurveTo(q[i], q[i + 1], q[i + 2], q[i + 3]); g.closePath(); done(g, c); };
export const line = (g, c, w, ...p) => { g.strokeStyle = ink ? INK : c; g.lineWidth = w + ink * 2; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
export const bend = (g, c, w, x, y, a, b, u, v) => { g.strokeStyle = ink ? INK : c; g.lineWidth = w + ink * 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(a, b, u, v); g.stroke(); };
export const fade = (g, x0, y0, x1, y1, ...stops) => { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); return f; };

export function sheet(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

// ---- kept pictures. A size in tiles, with the foot of the thing at l, t from the corner. They are
// made at the size they will have on the screen, which is quickest to lay down. While zoomed, the
// resolution goes up in steps instead, so that everything is not drawn again and again.
export const sharp = (px, zoomed, most = 128) => (!zoomed && px <= most ? px : Math.min(most, Math.round(2 ** (Math.ceil(Math.log2(px) * 2 - 0.05) / 2))));
const kept = new Map();
// The last hand on every picture, as a painter would: grain, warm light from the upper left, cold
// shade on the far side, a bright and a dark edge, an outline, and the dark place where it stands.
let grain = null;
function grainOf(g) {
  if (!grain) { const n = 96, c = sheet(n, n), q = c.getContext('2d'), r = dice(5); for (let k = 0; k < 900; k++) { q.fillStyle = k % 2 ? `rgba(255,238,200,${r(0.16, 0.03)})` : `rgba(18,10,30,${r(0.2, 0.04)})`; q.save(); q.translate(r(n), r(n)); q.rotate(r(0.7, -0.9)); q.fillRect(0, 0, r(7, 2), r(1.8, 0.7)); q.restore(); } grain = c; }
  return g.createPattern(grain, 'repeat');
}
function finish(c, px, { foot, edge = 0.024, light = 1 }, l, t) {
  const g = c.getContext('2d'), W = c.width, H = c.height, d = Math.max(1, px * 0.03), pass = (mode, fill, alpha = 1) => { g.globalCompositeOperation = mode; g.globalAlpha = alpha; g.fillStyle = fill; g.fillRect(0, 0, W, H); };
  g.setTransform(1, 0, 0, 1, 0, 0);
  const cut = (tone, dx) => { const e = sheet(W, H), q = e.getContext('2d'); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = tone; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'destination-out'; q.drawImage(c, dx, dx); return e; };
  const sun = cut('#ffdf9c', d), far = cut('#0e0820', -d);
  pass('source-atop', grainOf(g), 0.75);
  pass('source-atop', fade(g, 0, 0, W, H, 'rgba(255,214,140,.3)', 'rgba(255,214,140,.05)', 'rgba(24,14,58,.1)', 'rgba(24,14,58,.44)'), light);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.5 * light; g.drawImage(far, 0, 0); g.globalAlpha = 0.42 * light; g.drawImage(sun, 0, 0);
  if (edge) { const o = sheet(W, H), q = o.getContext('2d'), a = Math.max(0.8, edge * px); for (let k = 0; k < 8; k++) q.drawImage(c, Math.cos(k * 0.785) * a, Math.sin(k * 0.785) * a); q.globalCompositeOperation = 'source-in'; q.fillStyle = INK; q.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-over'; g.globalAlpha = 0.92; g.drawImage(o, 0, 0); }
  if (foot) { g.globalCompositeOperation = 'destination-over'; g.globalAlpha = 1; g.setTransform(px * foot[0], 0, 0, px * foot[1], (l + (foot[2] ?? 0)) * px, (t + (foot[3] ?? 0)) * px); const f = g.createRadialGradient(0, 0, 0.35, 0, 0, 1); f.addColorStop(0, 'rgba(14,8,26,.62)'); f.addColorStop(1, 'rgba(14,8,26,0)'); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); }
}
export function picture(key, px, [l, t, w, h], draw, last = null) {
  if (kept.px !== px || kept.size > 1400) { kept.clear(); kept.px = px; }
  let p = kept.get(key);
  if (!p) kept.set(key, p = paint(px, [l, t, w, h], draw, last));
  return p;
}
// The same, for once: nothing is kept.
export function paint(px, [l, t, w, h], draw, last = null) {
  const c = sheet(w * px, h * px), g = c.getContext('2d');
  g.scale(px, px); g.translate(l, t); draw(g); if (last) finish(c, px, last, l, t);
  return { c, l, t, w: c.width / px, h: c.height / px, shade: null };
}
export const lay = (g, p, x = 0, y = 0) => g.drawImage(p.c, x - p.l, y - p.t, p.w, p.h);
// Its shadow: the same outline in one dark colour, small, which also makes it soft.
export function shadeOf(p) {
  if (!p.shade) {
    const c = sheet(p.c.width / 3, p.c.height / 3), g = c.getContext('2d');
    g.drawImage(p.c, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = SHADE; g.fillRect(0, 0, c.width, c.height);
    p.shade = c;
  }
  return p.shade;
}
