// Settlers, beasts and goblins. They are drawn afresh in every frame, since they move. Origin at
// the feet, facing right; the caller mirrors whoever faces left.
import { baseOf } from '../sim/data.js';
import { load, riding, room } from '../sim/sim.js';
import { bend, box, curve, dark, ease, ell, hash, INK, line, pale, picture, poly, rim, SHADE } from './paint.js';

const TUNICS = ['#2f6f8f', '#8a4f9e', '#c77d2b', '#3d7d57', '#a8475a', '#5a62a8', '#8b6a3e', '#2f8a84', '#b0563a', '#6a7a35'];
const SKIN = ['#f3cda9', '#dfa877', '#b07a50', '#80523a', '#eabd94'], HAIR = ['#3a2a20', '#7a4a26', '#241c1e', '#b9803f', '#8d8a86', '#a8482a'], TROUSERS = ['#5b4a3c', '#4a5566', '#6a5638', '#54443f'];
export const tunicOf = (s, me) => (me ? '#d6402f' : TUNICS[hash(s.id * 97) % TUNICS.length]);
export const fishing = (w, s) => s.task?.k === 'gather' && !s.moving && w.kind[s.task.i] > 5 && !!s.eq.rod;
export const working = (w, s) => !!s.task && !s.moving && !fishing(w, s) && ['gather', 'fight', 'skin', 'craft', 'recycle', 'build'].includes(s.task.k);
const metal = (id) => (id?.startsWith('iron') ? ['#dfe6ec', '#a7b1bb', '#6f7a86'] : id ? ['#f3bd86', '#d98a45', '#9c5a28'] : ['#cfcabf', '#a09c92', '#6f6b64']);

// Every blow is a slow wind-up and a quick stroke. Whatever is hit answers to the same clock.
const RATE = 1.15;
export function blow(id, t) {
  const p = (((t * RATE + id * 0.37) % 1) + 1) % 1;
  return { turn: p < 0.55 ? 0.35 - 2.15 * ease(0, 0.55, p) : p < 0.7 ? -1.8 + 2.35 * ((p - 0.55) / 0.15) ** 2 : 0.55 - 0.2 * ease(0.7, 1, p), since: (p < 0.7 ? p + 0.3 : p - 0.7) / RATE };
}

// From the tip of the rod to a float on the water. It dips just before a catch, and splashes after.
const TIP = { x: 0.8, y: -1.06 };
export function drawCast(g, s, dx, dy, near, w, t) {
  const got = s.got && w.t - s.got.t < 0.5, bob = Math.sin(t * 3 + s.id) * 0.025 + (near > 0.88 ? 0.07 : 0), x0 = (s.dir < 0 ? -1 : 1) * TIP.x, y1 = dy + bob;
  bend(g, '#ffffffcc', 0.018, x0, TIP.y, (x0 + dx) / 2, (TIP.y + y1) / 2 + 0.28, dx, y1 - 0.06);
  g.strokeStyle = '#ffffff77'; g.lineWidth = 0.02; g.beginPath(); g.ellipse(dx, dy + 0.03, 0.12 + Math.sin(t * 3 + s.id) * 0.02, 0.05, 0, 0, 7); g.stroke();
  if (near <= 0.94) { ell(g, dx, y1, 0.065, 0.06, '#ffffff'); ell(g, dx, y1 - 0.03, 0.065, 0.045, '#d6402f'); ell(g, dx - 0.02, y1 - 0.05, 0.02, 0.014, '#ffb3a6'); }
  if (got) for (let n = 0; n < 7; n++) { const a = (w.t - s.got.t) * 2, u = (n - 3) * 0.07; ell(g, dx + u * (1 + a), dy - 0.25 * Math.sin(a * 3.1) * (1 - Math.abs(u) * 2) - 0.02, 0.035, 0.045, '#ffffffdd'); }
}

// Finery, drawn around a head of radius 0.18 at the origin and facing right.
export function drawHat(g, id) {
  if (id === 'flower_crown') { bend(g, '#4a7a3f', 0.05, -0.19, -0.06, 0, -0.16, 0.19, -0.06); for (const [x, y, c] of [[-0.17, -0.09, '#f08bb4'], [-0.09, -0.125, '#fff3d0'], [0, -0.14, '#b86bd6'], [0.09, -0.125, '#ffd23f'], [0.17, -0.09, '#f08bb4']]) { for (let n = 0; n < 5; n++) ell(g, x + Math.cos(n * 1.257) * 0.034, y + Math.sin(n * 1.257) * 0.03, 0.027, 0.025, c); ell(g, x, y, 0.02, 0.02, '#c9862b'); } }
  else if (id === 'feathered_cap') { bend(g, '#ffffff', 0.065, -0.08, -0.2, -0.16, -0.4, -0.36, -0.44); bend(g, '#d6402f', 0.03, -0.06, -0.18, -0.16, -0.39, -0.35, -0.44); curve(g, '#3c8264', -0.2, -0.1, -0.15, -0.31, 0.02, -0.3, 0.19, -0.27, 0.2, -0.1); curve(g, '#5aa783', -0.16, -0.14, -0.12, -0.28, 0.02, -0.28, -0.04, -0.2, -0.16, -0.14); ell(g, 0.03, -0.095, 0.25, 0.05, '#2f6b52'); line(g, '#f2c14e', 0.025, -0.18, -0.13, 0.19, -0.13); }
  else if (id === 'carved_mask') { curve(g, '#b57a45', -0.04, -0.2, 0.08, -0.24, 0.2, -0.18, 0.26, 0.05, 0.12, 0.22, -0.04, 0.12, -0.04, -0.2); curve(g, '#d39a62', -0.01, -0.17, 0.05, -0.2, 0.1, -0.18, 0.02, 0, 0.03, 0.1, -0.03, 0, -0.01, -0.17); ell(g, 0.05, -0.04, 0.035, 0.05, INK); ell(g, 0.16, -0.04, 0.03, 0.05, INK); box(g, '#d6402f', 0.03, 0.08, 0.13, 0.035); box(g, '#fff3d0', 0.02, -0.15, 0.16, 0.03); }
  else if (id === 'copper_crown') { poly(g, '#d98a45', -0.18, -0.08, -0.22, -0.33, -0.1, -0.21, 0, -0.38, 0.1, -0.21, 0.22, -0.33, 0.18, -0.08); poly(g, '#f3bd86', -0.16, -0.1, -0.2, -0.29, -0.1, -0.19, -0.04, -0.28, -0.05, -0.1); box(g, '#f0b070', -0.18, -0.14, 0.36, 0.055); for (const [x, c] of [[-0.1, '#d6402f'], [0, '#3e96a6'], [0.1, '#d6402f']]) ell(g, x, -0.113, 0.022, 0.022, c); for (const [x, y] of [[-0.22, -0.34], [0, -0.39], [0.22, -0.34]]) ell(g, x, y, 0.028, 0.028, '#ffd9a8'); }
  else { for (const k of [-1, 1]) { line(g, '#e8d6b0', 0.04, k * 0.07 - 0.02, -0.21, k * 0.17 - 0.02, -0.48); line(g, '#e8d6b0', 0.035, k * 0.12 - 0.02, -0.35, k * 0.25 - 0.02, -0.4); } curve(g, '#6a4b3a', -0.2, 0.12, -0.27, -0.26, 0.02, -0.26, 0.2, -0.25, 0.18, -0.08, -0.02, -0.14, -0.06, 0.14, -0.14, 0.17, -0.2, 0.12); curve(g, '#8d6a50', -0.16, 0, -0.18, -0.2, 0.02, -0.22, -0.08, -0.12, -0.16, 0); }
}

function tool(g, w, s) {   // in the hand, pointing away from the arm
  const T = s.task, rod = () => { line(g, '#7a4d31', 0.05, -0.08, 0, 0.42, 0); line(g, '#a06d45', 0.018, -0.06, -0.012, 0.4, -0.012); };
  if (T.k === 'fight') { const [a, b, c] = metal(s.eq.weapon); if (s.eq.weapon) { line(g, '#5b3b26', 0.05, -0.08, 0, 0.03, 0); line(g, '#e0b04a', 0.05, 0.05, -0.09, 0.05, 0.09); poly(g, b, 0.07, -0.045, 0.52, -0.035, 0.6, 0, 0.52, 0.035, 0.07, 0.045); poly(g, a, 0.07, -0.045, 0.52, -0.035, 0.6, 0, 0.07, 0); line(g, c, 0.008, 0.08, 0, 0.55, 0); } else { line(g, '#7a4d31', 0.07, -0.06, 0, 0.42, 0); ell(g, 0.42, 0, 0.09, 0.07, '#6b432b'); } }
  else if (T.k === 'craft' || T.k === 'build' || T.k === 'recycle') { rod(); box(g, '#7f8a96', 0.32, -0.08, 0.12, 0.2); box(g, '#cfd6de', 0.32, -0.08, 0.05, 0.2); }
  else if (T.k === 'gather' && w.kind[T.i] > 1 && w.kind[T.i] < 5) { const [a, b, c] = metal(s.eq.pick); rod(); curve(g, c, 0.28, -0.25, 0.46, -0.02, 0.28, 0.25, 0.4, 0.02, 0.28, -0.25); curve(g, b, 0.29, -0.23, 0.48, -0.02, 0.29, 0.23, 0.42, 0.02, 0.29, -0.23); bend(g, a, 0.012, 0.32, -0.18, 0.45, -0.02, 0.32, 0.18); }
  else if (T.k === 'gather' && w.kind[T.i] === 5) { const [a, b] = metal(s.eq.knife); line(g, '#5b3b26', 0.05, -0.05, 0, 0.05, 0); curve(g, b, 0.05, -0.02, 0.22, -0.04, 0.26, 0.06, 0.16, 0.05, 0.05, 0.03); line(g, a, 0.01, 0.07, -0.015, 0.22, 0.01); }
  else { const [a, b, c] = metal(T.k === 'skin' ? s.eq.knife : s.eq.axe); rod(); curve(g, b, 0.28, 0.01, 0.27, 0.08, 0.22, 0.17, 0.35, 0.25, 0.48, 0.17, 0.42, 0.08, 0.41, 0.01); bend(g, a, 0.03, 0.225, 0.17, 0.35, 0.245, 0.475, 0.17); box(g, c, 0.28, -0.045, 0.13, 0.07); }
}

export function drawPerson(g, w, s, me, t, up = false) {
  const h = hash(s.id * 97), ride = s.moving && riding(w, s), step = s.moving && !ride ? Math.sin(t * 11 + s.id) : 0, T = s.task, angling = fishing(w, s), work = working(w, s), hit = work ? blow(s.id, t) : null;
  const skin = SKIN[(h >> 5) % 5], hair = HAIR[(h >> 8) % 6], tunic = tunicOf(s, me), legs = TROUSERS[(h >> 11) % 4], style = (h >> 14) % 5, full = load(s) / room(s), pack = full > 0.08 || s.eq.bag, reach = T?.k === 'steal' && T.t > 0, breath = Math.sin(t * 2.2 + s.id) * 0.008;
  const armor = baseOf(s.eq.armor), size = 0.11 + full * 0.1;
  g.save();
  if (ride) { drawHorse(g, s.mount, t, s.id); g.translate(-0.04, -0.46 - Math.abs(Math.sin(t * 9 + s.id)) * 0.05); }
  else g.translate(0, -Math.abs(step) * 0.045);
  if (hit) g.rotate((hit.turn + 0.6) * 0.05); if (reach) g.rotate(0.12);
  rim(0.032, () => {
    const arm = (x, turn, held, back) => { g.save(); g.translate(x, -0.62 - breath); g.rotate(turn); line(g, back ? dark(tunic, 0.3) : dark(tunic, 0.1), 0.115, 0, 0, 0.13, 0); if (held) { g.save(); g.translate(0.26, 0); held(); g.restore(); } line(g, back ? dark(skin, 0.2) : skin, 0.075, 0.15, 0, 0.22, 0); ell(g, 0.25, 0, 0.055, 0.052, back ? dark(skin, 0.2) : skin); g.restore(); };
    const bag = (x) => { curve(g, s.eq.bag ? '#9b6b3a' : '#c9b68a', x - size, -0.36, x - size * 1.25, -0.5 - size, x, -0.55 - size, x + size * 1.25, -0.5 - size, x + size, -0.36, x, -0.28, x - size, -0.36); curve(g, s.eq.bag ? '#b98350' : '#ddcda6', x - size * 0.95, -0.47 - size * 0.4, x - size, -0.54 - size, x, -0.545 - size, x + size, -0.54 - size, x + size * 0.95, -0.47 - size * 0.4, x, -0.4 - size * 0.4, x - size * 0.95, -0.47 - size * 0.4); ell(g, x, -0.43 - size * 0.35, 0.022, 0.022, '#e0b04a'); };
    // legs
    if (ride) { line(g, legs, 0.12, 0.02, -0.3, 0.12, -0.14); line(g, '#3d2c24', 0.115, 0.12, -0.12, 0.13, 0); }
    else for (const k of [-1, 1]) { const f = step * k * 0.13, lift = Math.max(0, -step * k) * 0.05, x = k * 0.065; line(g, k < 0 ? dark(legs, 0.25) : legs, 0.115, x, -0.32, x + f * 0.6, -0.14 - lift); line(g, k < 0 ? '#33241d' : '#4a352a', 0.11, x + f * 0.8, -0.1 - lift, x + f, -0.045 - lift, x + f + 0.045, -0.04 - lift); }
    if (!up) { arm(-0.12, reach ? 0.35 : angling ? 0.35 : hit ? hit.turn * 0.6 + 0.5 : 1.5 + step * 0.55, null, true); if (pack) bag(-0.19); }
    // body
    curve(g, tunic, -0.15, -0.68, 0, -0.73, 0.15, -0.68, 0.18, -0.5, 0.2, -0.22, 0, -0.17, -0.2, -0.22, -0.18, -0.5, -0.15, -0.68);
    curve(g, dark(tunic, 0.2), 0.06, -0.7, 0.14, -0.7, 0.15, -0.68, 0.18, -0.5, 0.2, -0.22, 0.12, -0.18, 0.06, -0.19, 0.11, -0.45, 0.06, -0.7); curve(g, pale(tunic, 0.3), -0.14, -0.66, -0.1, -0.69, -0.06, -0.69, -0.1, -0.5, -0.12, -0.4, -0.17, -0.5, -0.14, -0.66);
    if (armor) {
      const iron = armor === 'mail_armor', c = iron ? '#aab2ba' : '#8a5f38';
      curve(g, c, -0.155, -0.67, 0, -0.71, 0.155, -0.67, 0.17, -0.5, 0.17, -0.33, 0, -0.29, -0.17, -0.33, -0.17, -0.5, -0.155, -0.67);
      for (let n = 0; n < 4; n++) for (let k = 0; k < 5; k++) if (iron) ell(g, -0.12 + k * 0.06 + (n % 2) * 0.02, -0.62 + n * 0.08, 0.018, 0.012, (n + k) % 2 ? '#dfe5ea' : '#7f8a95'); else if (k === 2) line(g, '#5e3f25', 0.018, -0.03, -0.62 + n * 0.08, 0.05, -0.6 + n * 0.08);
      for (const k of [-1, 1]) ell(g, k * 0.155, -0.65, 0.07, 0.055, pale(c, 0.15));
    }
    line(g, '#4a3022', 0.05, -0.165, -0.375, 0, -0.355, 0.17, -0.375); ell(g, 0.02, -0.36, 0.028, 0.026, '#e8b84a');
    if (up && pack) bag(0);
    if (s.eq.weapon && T?.k !== 'fight') { const [, b] = metal(s.eq.weapon); g.save(); g.translate(up ? 0.1 : -0.13, -0.6); g.rotate(up ? 0.6 : -0.5); line(g, b, 0.05, 0, 0.3, 0, 0); line(g, '#e0b04a', 0.035, -0.065, -0.02, 0.065, -0.02); line(g, '#5b3b26', 0.035, 0, -0.04, 0, -0.12); g.restore(); }
    // head
    g.save(); g.translate(0.01, -0.88 - breath);
    if (style === 1) curve(g, dark(hair, 0.15), -0.19, -0.04, -0.27, 0.16, -0.17, 0.24, 0, 0.26, 0.12, 0.2, 0.16, 0, 0.1, -0.1, -0.05, -0.14, -0.19, -0.04);
    if (style === 2) ell(g, -0.13, -0.17, 0.085, 0.08, hair);
    ell(g, 0, 0, 0.185, 0.18, skin);
    if (!up) {
      ell(g, 0.12, 0.05, 0.045, 0.03, '#e8776a55'); ell(g, -0.13, 0.015, 0.035, 0.045, dark(skin, 0.08));
      const wink = (t * 0.31 + (h % 100) / 100) % 1 > 0.975; for (const x of [0.035, 0.125]) { if (wink) line(g, INK, 0.015, x - 0.02, 0, x + 0.02, 0); else { ell(g, x, 0, 0.021, 0.031, INK); ell(g, x + 0.007, -0.011, 0.008, 0.01, '#ffffff'); } }
      line(g, dark(hair, 0.2), 0.016, 0.015, -0.05, 0.055, -0.056); line(g, dark(hair, 0.2), 0.016, 0.105, -0.056, 0.145, -0.05);
      if (style === 3) curve(g, hair, -0.13, 0.03, -0.12, 0.2, 0.05, 0.22, 0.2, 0.18, 0.17, 0.04, 0.12, 0.09, 0.07, 0.075, -0.02, 0.09, -0.13, 0.03); else bend(g, '#7a3b30', 0.014, 0.055, 0.085, 0.085, 0.1, 0.115, 0.08);
    }
    if (up) ell(g, 0, -0.02, 0.19, 0.18, hair);
    else { curve(g, hair, -0.185, 0.06, -0.26, -0.2, 0, -0.215, 0.2, -0.21, 0.185, -0.03, 0.12, -0.12, 0.03, -0.1, -0.06, -0.09, -0.1, -0.03, -0.13, 0.06, -0.185, 0.06); bend(g, pale(hair, 0.35), 0.022, -0.13, -0.11, -0.05, -0.18, 0.06, -0.165); }
    if (s.eq.vanity) { g.save(); if (up) g.scale(-1, 1); drawHat(g, baseOf(s.eq.vanity)); g.restore(); }
    else if (style === 4) { ell(g, 0, -0.09, 0.29, 0.075, '#d9b65c'); curve(g, '#e6c876', -0.16, -0.1, -0.15, -0.29, 0, -0.29, 0.15, -0.29, 0.16, -0.1, 0, -0.06, -0.16, -0.1); line(g, tunic, 0.035, -0.155, -0.125, 0, -0.1, 0.155, -0.125); bend(g, '#fff0bd', 0.014, -0.2, -0.1, 0, -0.05, 0.2, -0.1); }
    g.restore();
    if (up) { arm(-0.15, 1.75 + step * 0.4, null, false); arm(0.15, 1.4 - step * 0.4, hit ? () => tool(g, w, s) : null, false); }
    else if (angling) {   // the rod ends at TIP
      bend(g, '#7a4d31', 0.045, 0.24, -0.48, 0.44, -0.72, TIP.x, TIP.y);
      if (baseOf(s.eq.rod) !== 'rod') for (const [x, y] of [[0.36, -0.62], [0.52, -0.78]]) ell(g, x, y, 0.035, 0.035, metal(s.eq.rod)[1]);
      arm(0.1, 0.45, null, false);
    } else arm(0.1, reach ? 0.25 + Math.sin(t * 13) * 0.08 : hit ? hit.turn : ride ? 0.7 : 1.45 - step * 0.6, hit ? () => tool(g, w, s) : null, false);
  });
  g.restore();
}
// The block they work at, wherever they happen to be.
export function drawBench(g, hot, since) {
  ell(g, 0.03, 0.02, 0.24, 0.07, '#2a1f3344'); curve(g, '#7d5438', -0.17, 0.02, -0.13, -0.1, -0.15, -0.22, 0, -0.17, 0.15, -0.22, 0.13, -0.1, 0.18, 0.03, 0, 0.09, -0.17, 0.02); ell(g, 0, -0.225, 0.155, 0.065, '#e0bd88'); ell(g, 0, -0.225, 0.09, 0.036, '#cba06a');
  if (hot) { poly(g, '#59606a', -0.12, -0.27, -0.2, -0.33, 0.13, -0.33, 0.09, -0.25, 0.1, -0.22, -0.08, -0.22); line(g, '#ff9a3c', 0.035, -0.05, -0.345, 0.08, -0.345); }
  else line(g, '#c48f5b', 0.05, -0.1, -0.26, 0.11, -0.25);
  chips(g, 0, -0.32, since, hot ? ['#ffd23f', '#ff9a3c', '#fff3c4'] : ['#e0bd88', '#c48f5b', '#f1dbb3'], 3);
}
// What flies off when something is struck.
export function chips(g, x, y, since, tones, seed = 0) {
  if (since > 0.45) return;
  for (let n = 0; n < 7; n++) { const q = hash(seed * 31 + n), a = -2.9 + (q % 100) / 100 * 2.6, v = 0.9 + (q >> 7) % 50 / 60; ell(g, x + Math.cos(a) * v * since, y + Math.sin(a) * v * since + 3.2 * since * since, 0.032 * (1 - since), 0.022, tones[n % tones.length], q); }
}

// Two bones to a leg, so that it bends when it swings.
const leg = (g, c, x, y, swing, wide, hoof) => { const lift = Math.max(0, swing) * 0.35; line(g, c, wide, x, y, x + swing * 0.35 + 0.02, y * 0.5); line(g, c, wide * 0.72, x + swing * 0.35 + 0.02, y * 0.5, x + swing, -0.035 - lift * 0.2); line(g, hoof, wide * 0.8, x + swing, -0.03 - lift * 0.2, x + swing + 0.012, -0.02 - lift * 0.2); };

function drawHorse(g, k, t, n) {
  const fine = k === 'courser', c = fine ? '#efe8da' : '#96623b', mane = fine ? '#cbbd9f' : '#3a2519', a = t * 9 + n, gait = (o) => Math.sin(a + o) * 0.17, bob = Math.abs(Math.sin(a)) * 0.03;
  rim(0.032, () => {
    for (const [x, o] of [[-0.3, 2.6], [0.3, 0.6]]) leg(g, dark(c, 0.3), x, -0.42, gait(o), 0.09, '#2b2320');
    bend(g, mane, 0.13, -0.5, -0.66 - bob, -0.76, -0.6 + Math.sin(a) * 0.05, -0.74, -0.24);
    curve(g, c, -0.54, -0.6 - bob, -0.5, -0.8 - bob, -0.26, -0.76 - bob, 0, -0.68 - bob, 0.24, -0.8 - bob, 0.36, -1.0 - bob, 0.5, -1.16 - bob, 0.66, -1.14 - bob, 0.6, -0.9 - bob, 0.56, -0.62 - bob, 0.48, -0.46 - bob, 0.2, -0.32 - bob, -0.1, -0.36 - bob, -0.5, -0.3 - bob, -0.54, -0.6 - bob);
    curve(g, c, 0.44, -1.1 - bob, 0.5, -1.26 - bob, 0.64, -1.2 - bob, 0.8, -1.08 - bob, 0.9, -0.94 - bob, 0.88, -0.82 - bob, 0.76, -0.86 - bob, 0.62, -0.92 - bob, 0.5, -0.98 - bob, 0.44, -1.02 - bob, 0.44, -1.1 - bob);
    poly(g, c, 0.47, -1.16 - bob, 0.48, -1.32 - bob, 0.56, -1.2 - bob); curve(g, mane, 0.2, -0.78 - bob, 0.24, -1.1 - bob, 0.48, -1.26 - bob, 0.44, -1.06 - bob, 0.32, -0.76 - bob, 0.26, -0.74 - bob, 0.2, -0.78 - bob);
    curve(g, pale(c, 0.4), -0.44, -0.68 - bob, -0.2, -0.74 - bob, 0.1, -0.66 - bob, -0.2, -0.6 - bob, -0.44, -0.68 - bob); ell(g, 0.66, -1.07 - bob, 0.024, 0.03, INK); ell(g, 0.85, -0.89 - bob, 0.016, 0.014, dark(c, 0.5));
    line(g, '#7a3f2a', 0.025, 0.74, -1.08 - bob, 0.7, -0.88 - bob); bend(g, '#7a3f2a', 0.022, 0.72, -0.94 - bob, 0.4, -0.8 - bob, 0.12, -0.84 - bob);
    for (const [x, o] of [[-0.4, 0], [0.4, 3.6]]) leg(g, c, x, -0.42, gait(o), 0.1, '#2b2320');
    curve(g, fine ? '#d6402f' : '#5a62a8', -0.24, -0.76 - bob, 0, -0.7 - bob, 0.18, -0.74 - bob, 0.2, -0.5 - bob, 0.14, -0.42 - bob, -0.02, -0.4 - bob, -0.2, -0.42 - bob, -0.24, -0.6 - bob, -0.24, -0.76 - bob); line(g, '#f2c14e', 0.018, -0.19, -0.45 - bob, 0.13, -0.45 - bob);
  });
}

// Beasts and goblins are kept as the few pictures that make up a stride.
const STRIDE = 12;
export function beastOf(a, t, px) {
  const goblin = !!a.camp, fast = !!(a.foe || a.run || (goblin && a.job !== 'guard')), turns = t * (goblin ? (fast ? 13 : 4) : fast ? 14 : 4) + a.id, beat = a.dead ? 0 : Math.floor((((turns / 6.2832) % 1) + 1) % 1 * STRIDE), angle = (beat / STRIDE) * 6.2832;
  if (!goblin) return picture(`${a.k} ${fast} ${!!a.foe} ${!!a.dead} ${beat}`, px, [0.85, 1.55, 1.7, 1.75], (g) => drawAnimal(g, a, fast, angle));
  const strike = a.foe ? Math.floor((((t * 1.5 + a.id * 0.37) % 1) + 1) % 1 * STRIDE) : 0, sack = !!a.sack;
  return picture(`goblin ${fast} ${sack} ${a.hat} ${beat} ${a.foe ? strike : ''}`, px, [0.75, 1.35, 1.5, 1.5], (g) => drawGoblin(g, a, fast, angle, a.foe ? blow(0, strike / STRIDE / RATE).turn : null));
}

function drawAnimal(g, a, fast, angle) {
  const far = fast ? 0.14 : 0.045, still = (o) => (a.dead ? 0 : Math.sin(angle + o) * far), walk = still(0), nod = a.dead ? 0 : Math.sin(angle) * 0.015;
  g.save();
  if (a.dead) { g.translate(0, -0.02); g.scale(1, 0.5); }
  rim(0.03, () => {
    if (a.k === 'deer') {
      const c = '#b8814f', d = '#8a5a34';
      for (const [x, o] of [[-0.2, 2.4], [0.2, 0.7]]) leg(g, dark(c, 0.35), x, -0.42, still(o), 0.062, '#2b2320');
      ell(g, -0.37, -0.64, 0.06, 0.05, '#fff4de', 0.6);
      curve(g, c, -0.36, -0.56, -0.36, -0.74, -0.16, -0.72, 0.06, -0.68, 0.2, -0.76, 0.28, -0.88, 0.32, -1.02 + nod, 0.42, -1.04 + nod, 0.46, -0.98 + nod, 0.42, -0.78, 0.36, -0.56, 0.28, -0.4, 0.1, -0.4, -0.1, -0.38, -0.24, -0.4, -0.36, -0.42, -0.36, -0.56);
      curve(g, '#ecd3ae', 0.3, -0.5, 0.36, -0.66, 0.4, -0.84, 0.43, -0.74, 0.36, -0.54, 0.34, -0.46, 0.3, -0.5); curve(g, '#ecd3ae', -0.26, -0.41, 0, -0.43, 0.2, -0.41, 0, -0.375, -0.26, -0.41);
      curve(g, c, 0.29, -1.02 + nod, 0.32, -1.14 + nod, 0.44, -1.1 + nod, 0.56, -1.04 + nod, 0.62, -0.96 + nod, 0.6, -0.9 + nod, 0.5, -0.91 + nod, 0.36, -0.9 + nod, 0.29, -1.02 + nod);
      curve(g, dark(c, 0.15), 0.32, -1.07 + nod, 0.18, -1.12 + nod, 0.14, -1.05 + nod, 0.22, -1.0 + nod, 0.32, -1.02 + nod);
      for (const [x, y] of [[-0.24, -0.64], [-0.12, -0.6], [0, -0.63], [-0.18, -0.54], [0.1, -0.58], [-0.04, -0.53]]) ell(g, x, y, 0.022, 0.018, '#f3dcb8');
      if (!a.dead) for (const k of [0, 0.05]) { bend(g, '#e8d6b0', 0.032, 0.36 + k, -1.1 + nod, 0.3 + k, -1.26 + nod, 0.4 + k, -1.4 + nod); line(g, '#e8d6b0', 0.026, 0.335 + k, -1.24 + nod, 0.25 + k, -1.34 + nod); line(g, '#e8d6b0', 0.026, 0.345 + k, -1.3 + nod, 0.46 + k, -1.33 + nod); }
      ell(g, 0.45, -1.01 + nod, 0.024, 0.028, INK); ell(g, 0.458, -1.02 + nod, 0.008, 0.008, '#fff'); ell(g, 0.605, -0.945 + nod, 0.022, 0.02, INK);
      for (const [x, o] of [[-0.27, 0], [0.26, 3.4]]) leg(g, d, x, -0.44, still(o), 0.068, '#2b2320');
    } else if (a.k === 'boar') {
      const c = '#6f5040';
      for (const [x, o] of [[-0.2, 2.4], [0.18, 0.7]]) leg(g, dark(c, 0.4), x, -0.22, still(o) * 0.7, 0.085, '#241b19');
      bend(g, dark(c, 0.3), 0.03, -0.42, -0.42, -0.54, -0.46, -0.5, -0.34);
      curve(g, c, -0.44, -0.36, -0.44, -0.58, -0.16, -0.6, 0.06, -0.72, 0.26, -0.6, 0.4, -0.54, 0.5, -0.4, 0.58, -0.34, 0.6, -0.26, 0.56, -0.18, 0.44, -0.18, 0.2, -0.1, -0.1, -0.14, -0.4, -0.14, -0.44, -0.36);
      curve(g, dark(c, 0.35), -0.3, -0.56, 0, -0.78, 0.28, -0.59, 0.1, -0.62, -0.3, -0.56); for (let n = 0; n < 9; n++) line(g, '#3d2a22', 0.022, -0.24 + n * 0.057, -0.58 - Math.sin(n * 0.4) * 0.06, -0.28 + n * 0.057, -0.66 - Math.sin(n * 0.4) * 0.07);
      curve(g, pale(c, 0.18), -0.36, -0.36, -0.2, -0.5, 0.1, -0.46, -0.1, -0.34, -0.36, -0.36); poly(g, dark(c, 0.15), 0.22, -0.52, 0.2, -0.7, 0.34, -0.54);
      ell(g, 0.585, -0.265, 0.045, 0.06, '#c58a78'); ell(g, 0.595, -0.28, 0.01, 0.014, INK); ell(g, 0.59, -0.245, 0.01, 0.014, INK); curve(g, '#fff8e6', 0.46, -0.2, 0.5, -0.32, 0.56, -0.35, 0.54, -0.24, 0.5, -0.17); ell(g, 0.4, -0.42, 0.024, 0.026, INK); ell(g, 0.408, -0.43, 0.008, 0.008, '#fff');
      for (const [x, o] of [[-0.27, 0], [0.26, 3.4]]) leg(g, dark(c, 0.15), x, -0.24, still(o) * 0.7, 0.095, '#241b19');
    } else {
      const c = '#858c97';
      for (const [x, o] of [[-0.2, 2.4], [0.2, 0.7]]) leg(g, dark(c, 0.4), x, -0.32, still(o), 0.07, '#33333a');
      bend(g, c, 0.12, -0.34, -0.5, -0.56, -0.5 + walk * 0.4, -0.66, -0.26 + walk * 0.4); bend(g, pale(c, 0.35), 0.05, -0.56, -0.4 + walk * 0.4, -0.63, -0.33 + walk * 0.4, -0.66, -0.24 + walk * 0.4);
      curve(g, c, -0.38, -0.44, -0.36, -0.62, -0.14, -0.58, 0.08, -0.56, 0.22, -0.68, 0.38, -0.66, 0.42, -0.48, 0.36, -0.28, 0.2, -0.28, 0.02, -0.32, -0.2, -0.3, -0.38, -0.28, -0.38, -0.44);
      curve(g, '#d3d7dc', 0.18, -0.34, 0.28, -0.52, 0.4, -0.5, 0.42, -0.34, 0.3, -0.26, 0.22, -0.28, 0.18, -0.34); curve(g, dark(c, 0.3), -0.34, -0.54, -0.1, -0.64, 0.16, -0.62, -0.06, -0.54, -0.34, -0.54);
      curve(g, c, 0.24, -0.66, 0.28, -0.82, 0.42, -0.78, 0.54, -0.72, 0.68, -0.64, 0.7, -0.58, 0.62, -0.56, 0.46, -0.52, 0.34, -0.52, 0.24, -0.54, 0.24, -0.66); poly(g, dark(c, 0.2), 0.27, -0.73, 0.25, -0.94, 0.36, -0.79); poly(g, c, 0.35, -0.76, 0.38, -0.95, 0.45, -0.76); curve(g, '#d3d7dc', 0.42, -0.58, 0.54, -0.64, 0.66, -0.61, 0.6, -0.55, 0.42, -0.58);
      ell(g, 0.69, -0.625, 0.028, 0.024, INK); ell(g, 0.46, -0.69, 0.026, 0.022, '#ffd23f'); ell(g, 0.466, -0.69, 0.01, 0.02, INK); if (a.foe && !a.dead) { poly(g, '#8d2f28', 0.5, -0.56, 0.66, -0.57, 0.58, -0.5); poly(g, '#fff', 0.6, -0.575, 0.62, -0.53, 0.64, -0.575); }
      for (const [x, o] of [[-0.27, 0], [0.27, 3.4]]) leg(g, dark(c, 0.12), x, -0.34, still(o), 0.078, '#33333a');
    }
  });
  g.restore();
}

// Bent, big-eared and hooded. With something stolen on its back, it is running home.
function drawGoblin(g, a, run, angle, turn) {
  const step = Math.sin(angle) * (run ? 1 : 0.25), skin = '#7fae6b', hood = '#57426b';
  g.save(); g.translate(0, -Math.abs(step) * 0.03); g.rotate(0.08);
  rim(0.03, () => {
    if (a.sack) { curve(g, '#a06d3f', -0.36, -0.22, -0.56, -0.5, -0.3, -0.72, -0.08, -0.72, -0.08, -0.46, -0.1, -0.2, -0.36, -0.22); curve(g, '#c08a55', -0.4, -0.36, -0.46, -0.52, -0.3, -0.64, -0.24, -0.5, -0.4, -0.36); line(g, '#5b3b22', 0.05, -0.2, -0.7, -0.08, -0.62); }
    for (const k of [-1, 1]) { const f = step * k * 0.1; line(g, k < 0 ? dark(skin, 0.35) : dark(skin, 0.12), 0.085, k * 0.06, -0.24, k * 0.06 + f * 0.5, -0.12, k * 0.06 + f, -0.04); ell(g, k * 0.06 + f + 0.035, -0.025, 0.075, 0.032, k < 0 ? dark(skin, 0.35) : dark(skin, 0.12)); }
    curve(g, hood, -0.13, -0.54, 0, -0.6, 0.13, -0.54, 0.18, -0.36, 0.17, -0.16, 0, -0.2, -0.19, -0.14, -0.2, -0.36, -0.13, -0.54); poly(g, dark(hood, 0.35), -0.19, -0.15, -0.14, -0.08, -0.1, -0.16, -0.03, -0.1, 0.02, -0.18, 0.09, -0.1, 0.17, -0.17, 0.14, -0.26, -0.18, -0.26); line(g, '#c9a24a', 0.035, -0.17, -0.3, 0, -0.275, 0.16, -0.3);
    curve(g, dark(skin, 0.1), -0.08, -0.68, -0.26, -0.86, -0.4, -0.84, -0.3, -0.68, -0.08, -0.6); curve(g, '#d79a86', -0.12, -0.68, -0.24, -0.79, -0.33, -0.79, -0.25, -0.69, -0.12, -0.64);
    ell(g, 0.04, -0.66, 0.175, 0.15, skin); curve(g, skin, 0.16, -0.72, 0.3, -0.9, 0.42, -0.9, 0.34, -0.74, 0.18, -0.64);
    curve(g, hood, -0.15, -0.62, -0.18, -0.88, 0.03, -0.9, 0.2, -0.88, 0.2, -0.72, 0.06, -0.8, -0.04, -0.7, -0.08, -0.62, -0.15, -0.62); curve(g, pale(hood, 0.25), -0.12, -0.72, -0.1, -0.86, 0.02, -0.87, -0.06, -0.8, -0.12, -0.72); curve(g, hood, -0.1, -0.84, -0.2, -0.98, -0.3, -0.9, -0.22, -0.84, -0.13, -0.74);
    for (const x of [0.07, 0.16]) { ell(g, x, -0.68, 0.036, 0.038, '#ffe27a'); ell(g, x + 0.01, -0.678, 0.014, 0.026, INK); } line(g, dark(skin, 0.5), 0.02, 0.02, -0.735, 0.1, -0.71); line(g, dark(skin, 0.5), 0.02, 0.13, -0.71, 0.2, -0.735);
    curve(g, dark(skin, 0.08), 0.13, -0.66, 0.24, -0.64, 0.25, -0.58, 0.19, -0.58, 0.12, -0.61); bend(g, '#4a2a2a', 0.02, 0.03, -0.56, 0.1, -0.52, 0.18, -0.555); poly(g, '#fff8e6', 0.06, -0.55, 0.075, -0.59, 0.09, -0.545);
    if (a.hat) { g.save(); g.translate(0.03, -0.72); drawHat(g, baseOf(a.hat)); g.restore(); }
    g.save(); g.translate(0.1, -0.48); g.rotate(turn ?? (a.sack ? 0.5 : 1 + step * 0.3)); line(g, dark(skin, 0.05), 0.07, 0, 0, 0.2, 0); line(g, '#5b3b26', 0.045, 0.18, 0, 0.27, 0); curve(g, '#c9d1d9', 0.27, -0.04, 0.42, -0.06, 0.5, 0.05, 0.38, 0.05, 0.27, 0.035); line(g, '#ffffff', 0.01, 0.3, -0.03, 0.46, 0.02); ell(g, 0.21, 0, 0.045, 0.045, skin); g.restore();
  });
  g.restore();
}

// A settler's shadow, plain and dark.
export function castPerson(g, ride) { if (ride) { ell(g, 0, -0.55, 0.52, 0.24, SHADE); for (const x of [-0.35, 0.35]) line(g, SHADE, 0.12, x, -0.4, x, 0); line(g, SHADE, 0.2, 0.42, -0.7, 0.6, -1.05); g.translate(0, -0.45); } else line(g, SHADE, 0.24, 0, -0.3, 0, -0.04); line(g, SHADE, 0.36, 0, -0.55, 0, -0.35); ell(g, 0, -0.88, 0.2, 0.2, SHADE); }
