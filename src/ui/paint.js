// Brushes shared by everything that is drawn. There are no image files: whatever is costly to
// draw is drawn once, kept as a small picture, and laid down wherever it is needed.

export const INK = '#2b2320', SHADE = '#1d1638';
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
export const dark = (c, t = 0.3) => mix(c, '#2a1f33', t);
export const pale = (c, t = 0.3) => mix(c, '#fff4d6', t);

// Shapes. While a rim is being drawn they come out dark and a little larger, so that running the
// same drawing twice gives a figure with an outline.
let ink = 0;
export function rim(width, draw) { ink = width; draw(); ink = 0; draw(); }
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
export function picture(key, px, [l, t, w, h], draw) {
  if (kept.px !== px || kept.size > 900) { kept.clear(); kept.px = px; }
  let p = kept.get(key);
  if (!p) {
    const c = sheet(w * px, h * px), g = c.getContext('2d');
    g.scale(px, px); g.translate(l, t); draw(g);
    kept.set(key, p = { c, l, t, w: c.width / px, h: c.height / px, shade: null });
  }
  return p;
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
