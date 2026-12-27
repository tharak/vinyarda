// What the interface is made of: oak for the frames and vellum for the pages. Both are drawn here
// once and handed to the stylesheet as cloth that repeats, so there are no image files.
import { dice, line, ell, sheet } from './paint.js';

function oak() {
  const W = 512, H = 192, c = sheet(W, H), g = c.getContext('2d'), r = dice(17);
  for (let row = 0; row < 3; row++) {
    const y = row * 64, base = ['#38241a', '#3f2a1d', '#33211a'][row];
    g.fillStyle = base; g.fillRect(0, y, W, 64); g.save(); g.beginPath(); g.rect(0, y, W, 64); g.clip();
    for (let n = 0; n < 90; n++) {   // the grain runs along the board and closes on itself
      const v = y + r(64), k = Math.floor(r(3, 1)), a = r(3, 0.4), o = r(6.3); g.beginPath(); for (let x = 0; x <= W; x += 16) g.lineTo(x, v + Math.sin((x / W) * 6.2832 * k + o) * a); g.strokeStyle = n % 3 ? `rgba(14,8,8,${r(0.34, 0.08)})` : `rgba(196,140,84,${r(0.16, 0.03)})`; g.lineWidth = r(1.8, 0.5); g.stroke();
    }
    const kx = r(W - 60, 60), ky = y + r(44, 20); for (let n = 5; n > 0; n--) ell(g, kx, ky, n * 4.2, n * 2, n % 2 ? '#20130f66' : '#6b472c44');
    g.restore(); g.fillStyle = '#0c0707cc'; g.fillRect(0, y, W, 2); g.fillStyle = '#c48c5426'; g.fillRect(0, y + 2, W, 1);
  }
  return c;
}
function vellum() {
  const n = 384, c = sheet(n, n), g = c.getContext('2d'), r = dice(23), wrap = (x, y, a, f) => { for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) if (x + dx > -a && x + dx < n + a && y + dy > -a && y + dy < n + a) f(x + dx, y + dy); };
  g.fillStyle = '#e2d0a2'; g.fillRect(0, 0, n, n);
  for (let k = 0; k < 46; k++) { const a = r(70, 22), tone = k % 3 ? `176,138,78` : `246,232,194`, z = r(0.2, 0.06); wrap(r(n), r(n), a, (x, y) => { const f = g.createRadialGradient(x, y, 0, x, y, a); f.addColorStop(0, `rgba(${tone},${z})`); f.addColorStop(1, `rgba(${tone},0)`); g.fillStyle = f; g.fillRect(x - a, y - a, 2 * a, 2 * a); }); }
  for (let k = 0; k < 420; k++) { const a = r(3.2), l = r(9, 2), c2 = k % 2 ? '#8a673522' : '#fff6d82e'; wrap(r(n), r(n), 10, (x, y) => line(g, c2, 0.8, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l)); }
  for (let k = 0; k < 60; k++) wrap(r(n), r(n), 3, (x, y) => ell(g, x, y, r(1.3, 0.4), r(1.1, 0.4), '#6b471f3a'));
  return c;
}
export function skin() { for (const [name, make] of [['--oak', oak], ['--vellum', vellum]]) document.documentElement.style.setProperty(name, `url(${make().toDataURL('image/jpeg', 0.86)})`); }
