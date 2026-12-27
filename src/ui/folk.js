// Settlers, beasts and goblins; the others who live in lairs are in foes.js. Each is kept as the few pictures that make up its movements.
// Origin at the feet, facing right; the caller mirrors whoever faces left.
import { NODES, RAW, baseOf } from '../sim/data.js';
import { load, riding, room } from '../sim/sim.js';
import { folkOf, toils, WILD } from './foes.js';
import { bend, box, curve, dark, ease, ell, fade, hash, INK, line, pale, picture, poly, rim, CALM, paint } from './paint.js';

const CLOAKS = ['#2f5d7c', '#6b4488', '#a86f28', '#3d6b45', '#86364a', '#46539a', '#7d5b33', '#28706a', '#93492a', '#66702f'], MINE = '#b8281f';
const SKIN = ['#e8bd96', '#cf9668', '#a06a44', '#6f4631', '#dba984'], HAIR = ['#2c1f1a', '#5f3a20', '#1c1718', '#a8762f', '#8f8b86', '#8c3c22'], TROUSERS = ['#4a3b30', '#3b4350', '#57452f', '#433733'];
export const tunicOf = (s, me) => (me ? MINE : CLOAKS[hash(s.id * 97) % CLOAKS.length]);
export const fishing = (w, s) => s.task?.k === 'gather' && !s.moving && !!NODES[w.kind[s.task.i]]?.water && !!s.eq.rod;
export const working = (w, s) => !!s.task && !s.moving && !fishing(w, s) && ['gather', 'fight', 'skin', 'craft', 'build', 'raise'].includes(s.task.k);
const GOLD = '#d9a83c', METAL = { copper: ['#ffce94', '#cf7f3c', '#7f4320'], tin: ['#f3dc9c', '#b8924a', '#6b5022'], iron: ['#dbe3ea', '#8593a1', '#444f5b'], silver: ['#ffffff', '#ccd7e3', '#74839a'], gold: ['#fff3b0', '#efb92f', '#8f6112'], mithril: ['#ecffff', '#79d8e4', '#24788f'] };
const metal = (id) => (id ? METAL[id.split('_')[0]] ?? METAL.copper : ['#d6d0c2', '#928c80', '#55504a']), GEM = { copper: '#2a7f8c', tin: '#3f7d3c', iron: '#a8221b', silver: '#2f58b8', gold: '#b3152f', mithril: '#ffffff' };

// Every blow is a slow wind-up and a quick stroke. Whatever is hit answers to the same clock.
const RATE = 1.15;
export function blow(id, t) {
  const p = (((t * RATE + id * 0.37) % 1) + 1) % 1;
  return { p, turn: p < 0.55 ? 0.35 - 2.15 * ease(0, 0.55, p) : p < 0.7 ? -1.8 + 2.35 * ((p - 0.55) / 0.15) ** 2 : 0.55 - 0.2 * ease(0.7, 1, p), since: (p < 0.7 ? p + 0.3 : p - 0.7) / RATE };
}

// From the tip of the rod to a float on the water. It dips just before a catch, and splashes after.
const TIP = { x: 0.92, y: -1.42 }, Z = 0.86;
export function drawCast(g, s, dx, dy, near, w, t) {
  const got = s.got && w.t - s.got.t < 0.5, bob = Math.sin(t * 3 + s.id) * 0.025 + (near > 0.88 ? 0.07 : 0), x0 = (s.dir < 0 ? -1 : 1) * TIP.x * Z, y1 = dy + bob;
  bend(g, '#f3ead0bb', 0.016, x0, TIP.y * Z, (x0 + dx) / 2, (TIP.y * Z + y1) / 2 + 0.28, dx, y1 - 0.06);
  g.strokeStyle = '#dff1ea77'; g.lineWidth = 0.02; g.beginPath(); g.ellipse(dx, dy + 0.03, 0.12 + Math.sin(t * 3 + s.id) * 0.02, 0.05, 0, 0, 7); g.stroke();
  if (near <= 0.94) { ell(g, dx, y1, 0.06, 0.055, '#efe3c4'); ell(g, dx, y1 - 0.03, 0.06, 0.042, MINE); ell(g, dx - 0.02, y1 - 0.05, 0.018, 0.013, '#ffb39e'); }
  if (got) for (let n = 0; n < 7; n++) { const a = (w.t - s.got.t) * 2, u = (n - 3) * 0.07; ell(g, dx + u * (1 + a), dy - 0.25 * Math.sin(a * 3.1) * (1 - Math.abs(u) * 2) - 0.02, 0.035, 0.045, '#eaf6f0dd'); }
}

// Finery, drawn around a head of radius 0.18 at the origin and facing right.
export function drawHat(g, id) {
  if (id === 'flower_crown') { bend(g, '#3c5f33', 0.055, -0.19, -0.06, 0, -0.17, 0.19, -0.06); for (const [x, y, c] of [[-0.17, -0.09, '#d9678f'], [-0.09, -0.13, '#f6e7bd'], [0, -0.15, '#8f56b8'], [0.09, -0.13, '#e6b530'], [0.17, -0.09, '#d9678f']]) { for (let n = 0; n < 5; n++) ell(g, x + Math.cos(n * 1.257) * 0.038, y + Math.sin(n * 1.257) * 0.034, 0.03, 0.027, c); ell(g, x, y, 0.02, 0.02, '#7a4b16'); } }
  else if (id === 'feathered_cap') { bend(g, '#f3ead6', 0.07, -0.08, -0.2, -0.2, -0.46, -0.44, -0.5); bend(g, '#a8221b', 0.03, -0.06, -0.18, -0.18, -0.43, -0.42, -0.5); curve(g, '#274d38', -0.21, -0.08, -0.16, -0.32, 0.02, -0.31, 0.2, -0.27, 0.22, -0.08); curve(g, '#3f7354', -0.16, -0.14, -0.12, -0.28, 0.02, -0.28, -0.04, -0.2, -0.16, -0.14); poly(g, '#1d3a2a', -0.26, -0.05, 0.12, -0.12, 0.36, -0.07, 0.16, -0.02); line(g, GOLD, 0.026, -0.19, -0.12, 0.2, -0.13); }
  else if (id === 'carved_mask') { curve(g, '#8a5b31', -0.06, -0.22, 0.08, -0.26, 0.21, -0.2, 0.28, 0.06, 0.12, 0.25, -0.05, 0.14, -0.06, -0.22); curve(g, '#b9824a', -0.02, -0.18, 0.05, -0.22, 0.1, -0.2, 0.02, 0, 0.03, 0.12, -0.04, 0, -0.02, -0.18); poly(g, INK, 0, -0.06, 0.08, -0.02, 0.07, 0.02, 0, -0.01); poly(g, INK, 0.21, -0.06, 0.13, -0.02, 0.14, 0.02, 0.21, -0.01); line(g, '#a8221b', 0.03, 0.02, -0.14, 0.1, -0.09, 0.18, -0.14); line(g, '#efe0bb', 0.022, 0.04, 0.12, 0.1, 0.09, 0.16, 0.12); for (const k of [-0.05, 0.22]) line(g, '#e8d6b0', 0.035, k, -0.2, k + (k < 0 ? -0.08 : 0.06), -0.34); }
  else if (id.endsWith('_crown')) { const [a, b, c] = metal(id), gem = GEM[id.split('_')[0]] ?? GEM.copper; poly(g, b, -0.19, -0.06, -0.23, -0.31, -0.11, -0.19, 0, -0.38, 0.11, -0.19, 0.23, -0.31, 0.19, -0.06); poly(g, a, -0.16, -0.09, -0.2, -0.27, -0.1, -0.16, -0.03, -0.3, -0.04, -0.09); box(g, c, -0.19, -0.13, 0.38, 0.065); for (const x of [-0.11, 0, 0.11]) ell(g, x, -0.098, 0.026, 0.024, gem); for (const [x, y] of [[-0.23, -0.32], [0, -0.39], [0.23, -0.32]]) ell(g, x, y, 0.03, 0.03, a); }
  else { for (const k of [-1, 1]) { bend(g, '#e2d2ab', 0.045, k * 0.08 - 0.02, -0.2, k * 0.26 - 0.02, -0.3, k * 0.22 - 0.02, -0.56); line(g, '#e2d2ab', 0.035, k * 0.18 - 0.02, -0.32, k * 0.34 - 0.02, -0.42); line(g, '#e2d2ab', 0.03, k * 0.21 - 0.02, -0.42, k * 0.12 - 0.02, -0.52); } curve(g, '#4b3427', -0.21, 0.14, -0.28, -0.27, 0.02, -0.27, 0.21, -0.26, 0.19, -0.08, -0.02, -0.14, -0.06, 0.16, -0.14, 0.2, -0.21, 0.14); curve(g, '#74543d', -0.17, 0, -0.18, -0.2, 0.02, -0.22, -0.08, -0.12, -0.17, 0); }
}

// In the hand, pointing away from the arm.
const TOOLS = {
  sword(g, m) { const [a, b, c] = metal(m); if (!m) { line(g, '#5c3d26', 0.07, -0.08, 0, 0.44, 0); ell(g, 0.42, 0, 0.1, 0.075, '#4a2f1e'); for (const [x, y] of [[0.38, -0.08], [0.46, -0.07], [0.5, 0.02], [0.42, 0.08]]) ell(g, x, y, 0.022, 0.022, '#b9b0a0'); return; } line(g, '#3a2418', 0.05, -0.11, 0, 0.04, 0); ell(g, -0.13, 0, 0.034, 0.034, GOLD); line(g, GOLD, 0.05, 0.06, -0.12, 0.05, 0, 0.06, 0.12); poly(g, b, 0.08, -0.05, 0.6, -0.035, 0.72, 0, 0.6, 0.035, 0.08, 0.05); poly(g, a, 0.08, -0.05, 0.6, -0.035, 0.72, 0, 0.08, 0); line(g, c, 0.012, 0.1, 0, 0.55, 0); },
  shaft(g) { line(g, '#5c3d26', 0.055, -0.12, 0, 0.48, 0); line(g, '#8d6238', 0.02, -0.1, -0.012, 0.46, -0.012); },
  hammer(g) { TOOLS.shaft(g); box(g, '#5b6570', 0.36, -0.12, 0.15, 0.24); box(g, '#aab6c0', 0.36, -0.12, 0.055, 0.24); box(g, GOLD, 0.41, -0.035, 0.05, 0.07); },
  pick(g, m) { const [a, b, c] = metal(m); TOOLS.shaft(g); curve(g, c, 0.32, -0.32, 0.56, -0.02, 0.32, 0.3, 0.46, 0.02, 0.32, -0.32); curve(g, b, 0.33, -0.3, 0.57, -0.02, 0.33, 0.28, 0.48, 0.02, 0.33, -0.3); bend(g, a, 0.016, 0.36, -0.24, 0.52, -0.02, 0.36, 0.22); },
  knife(g, m) { const [a, b] = metal(m); line(g, '#3a2418', 0.05, -0.06, 0, 0.05, 0); line(g, GOLD, 0.03, 0.06, -0.04, 0.06, 0.05); curve(g, b, 0.06, -0.03, 0.26, -0.05, 0.33, 0.07, 0.2, 0.06, 0.06, 0.04); line(g, a, 0.012, 0.08, -0.018, 0.26, 0.012); },
  axe(g, m) { const [a, b, c] = metal(m); TOOLS.shaft(g); curve(g, b, 0.33, 0.01, 0.31, 0.1, 0.22, 0.2, 0.4, 0.33, 0.58, 0.2, 0.5, 0.1, 0.48, 0.01); bend(g, a, 0.035, 0.225, 0.2, 0.4, 0.32, 0.575, 0.2); poly(g, c, 0.35, -0.02, 0.41, -0.13, 0.47, -0.02); box(g, c, 0.33, -0.045, 0.15, 0.075); },
};
function toolOf(w, s) {
  const T = s.task, tool = RAW[NODES[w.kind[T.i]]?.gives]?.tool;
  if (T.k === 'fight') return ['sword', s.eq.weapon];
  if (['craft', 'build', 'raise'].includes(T.k)) return ['hammer'];
  if (T.k === 'gather' && tool === 'pick') return ['pick', s.eq.pick];
  if (T.k === 'skin' || (T.k === 'gather' && !tool)) return ['knife', s.eq.knife];
  return ['axe', s.eq.axe];
}

// Leather by the beast it comes from: under, over, studs, and the fur on the shoulders.
const HIDES = { leather_armor: ['#5a4632', '#7d5230', '#d9b06a'], bear_armor: ['#4a3322', '#5f4029', '#c98d55', '#8a6242'], warg_armor: ['#2f2a31', '#4b434c', '#c3281b', '#9a8f98'], troll_armor: ['#48523f', '#6d7a62', '#a5b08f', '#5f7a38'], dragon_armor: ['#5f1216', '#a8291d', '#ffd34a', '#e2b25a'] };
const PACKS = { warg_pack: '#474049', troll_pack: '#63705a', dragon_pack: '#8f2219' };
const BEATS = 12, part = (f) => rim(0.017, f), round = (v) => ((Math.floor(v * BEATS) % BEATS) + BEATS) % BEATS;
// How a settler looks and stands right now.
function lookOf(w, s, me, t, up) {
  const h = hash(s.id * 97), ride = s.moving && riding(w, s), hit = working(w, s), angling = fishing(w, s), reach = s.task?.k === 'steal' && s.task.t > 0, full = load(s) / room(s), pack = full > 0.08 || s.eq.bag ? Math.ceil(full * 4) + 1 : 0;
  const pose = ride ? 'ride' : s.moving ? 'walk' : hit ? 'hit' : angling ? 'fish' : reach ? 'reach' : 'stand', beat = CALM ? 0 : round(pose === 'ride' ? (t * 9 + s.id) / 6.283 : pose === 'walk' ? (t * 10.5 + s.id) / 6.283 : pose === 'hit' ? blow(s.id, t).p : pose === 'reach' ? t * 2 : t * 0.3 + s.id * 0.13);
  const [tool, of] = hit ? toolOf(w, s) : [], E = s.eq, look = { cloak: tunicOf(s, me), skin: SKIN[(h >> 5) % 5], hair: HAIR[(h >> 8) % 6], legs: TROUSERS[(h >> 11) % 4], style: (h >> 14) % 5, armor: baseOf(E.armor), hat: baseOf(E.vanity), arms: baseOf(E.weapon), bag: baseOf(E.bag), rod: baseOf(E.rod), ring: baseOf(E.ring), mount: ride ? s.mount : null, pack, up, pose, beat, tool, of: baseOf(of) };
  return { look, ride };
}
// That as one picture, drawn once for every look.
export function personOf(w, s, me, t, up, px) {
  const { look, ride } = lookOf(w, s, me, t, up);
  return picture(`who ${Object.values(look).join()} ${s.id}`, px, ride ? [1.15, 2.25, 2.4, 2.45] : [1.02, 1.98, 2.3, 2.2], (g) => figure(g, look), { foot: ride ? [0.75, 0.2] : [0.36, 0.14], edge: 0.022 });
}
// A large picture of someone standing still, for their own page. Made anew only when they change.
let still = null;
export function portraitOf(w, s, px) {
  const { look } = lookOf(w, { ...s, moving: false, task: null }, true, 0, false), key = `${Object.values(look).join()} ${px}`;
  if (still?.key !== key) still = { key, p: paint(px, [0.75, 1.75, 1.5, 1.95], (g) => figure(g, look), { foot: [0.36, 0.14], edge: 0.016 }) };
  return still.p;
}
function figure(g, L) {
  g.scale(Z, Z);
  const { cloak, skin, hair, legs, style, armor, hat, arms, pack, up, pose, beat, mount } = L, a = (beat / BEATS) * 6.283, walk = pose === 'walk', step = walk ? Math.sin(a) : 0, calm = pose === 'stand' ? Math.sin(a) : 0, mail = !!armor?.endsWith('_mail'), hide = HIDES[armor], hit = pose === 'hit' ? blow(0, beat / BEATS / RATE).turn : null;
  const deep = dark(cloak, 0.45), S = -0.92 - calm * 0.006, plate = metal(armor), swing = walk ? 0.06 + Math.abs(step) * 0.05 : pose === 'ride' ? 0.2 + Math.sin(a) * 0.05 : calm * 0.012;
  if (mount) { horse(g, mount, a); g.translate(-0.06, -0.36 - Math.abs(Math.sin(a)) * 0.05); } else g.translate(0, -Math.abs(step) * 0.04);
  if (hit !== null) g.rotate((hit + 0.6) * 0.06); if (pose === 'reach') g.rotate(0.14); if (walk && !up) g.rotate(0.035);
  const arm = (x, turn, held, back) => part(() => {
    g.save(); g.translate(x, S + 0.06); g.rotate(turn);
    const sleeve = mail ? (back ? plate[2] : plate[1]) : back ? dark(cloak, 0.55) : dark(cloak, 0.18);
    line(g, sleeve, 0.105, 0, 0, 0.16, 0); if (held) { g.save(); g.translate(0.31, 0); held(); g.restore(); }
    line(g, back ? '#2b1c15' : '#4a3122', 0.085, 0.17, 0, 0.25, 0); if (!mail) line(g, '#7a5535', 0.02, 0.18, -0.035, 0.18, 0.035); ell(g, 0.3, 0, 0.05, 0.048, mail ? plate[back ? 2 : 1] : back ? dark(skin, 0.3) : skin); if (L.ring && !back) { ell(g, 0.315, 0.012, 0.02, 0.034, metal(L.ring)[1]); ell(g, 0.322, 0, 0.012, 0.014, metal(L.ring)[0]); }
    g.restore();
  });
  const bag = (x, y) => part(() => { const z = 0.1 + pack * 0.024, c = PACKS[L.bag] ?? (L.bag ? '#7a4f2a' : '#a08a5c'); curve(g, c, x - z, y + 0.22, x - z * 1.3, y - z * 0.6, x, y - z, x + z * 1.3, y - z * 0.6, x + z, y + 0.22, x, y + 0.3, x - z, y + 0.22); curve(g, dark(c, 0.25), x - z, y - z * 0.15, x, y + z * 0.75, x + z, y - z * 0.15, x + z * 1.05, y - z * 0.7, x, y - z * 0.95, x - z * 1.05, y - z * 0.7, x - z, y - z * 0.15); line(g, '#c9b27a', 0.055, x - z, y - z * 1.05, x + z, y - z * 1.05); line(g, '#8a7244', 0.012, x - z * 0.4, y - z * 1.05 - 0.02, x - z * 0.4, y - z * 1.05 + 0.02); box(g, GOLD, x - 0.018, y + z * 0.2, 0.036, 0.05); });
  // A cloak, thrown back by the walk.
  const cape = (x, wide) => part(() => { curve(g, deep, x - 0.1, S - 0.02, x - 0.26 - swing, S + 0.4, x - wide - swing * 1.8, -0.17 - swing * 0.4, x - wide * 0.4 - swing, -0.1, x + 0.04, -0.17, x + 0.12, S + 0.4, x + 0.14, S - 0.02); curve(g, cloak, x - 0.1, S - 0.01, x - 0.22 - swing, S + 0.38, x - wide * 0.86 - swing * 1.7, -0.22 - swing * 0.4, x - wide * 0.5 - swing, -0.19, x - 0.12 - swing * 0.6, -0.2, x - 0.02, S + 0.3, x, S); for (const u of [0.32, 0.62]) bend(g, dark(cloak, 0.35), 0.022, x - 0.06 + u * 0.05, S + 0.12, x - 0.16 + u * 0.12 - swing * (1 - u), S + 0.4, x - wide * (0.8 - u * 0.75) - swing * 1.5 * (1 - u * 0.6), -0.21); });
  const shield = (x, y) => part(() => { ell(g, x, y, 0.2, 0.2, '#3f2a1d'); ell(g, x, y, 0.175, 0.175, cloak); g.save(); g.beginPath(); g.ellipse(x, y, 0.175, 0.175, 0, 0, 7); g.clip(); box(g, '#e8d9b4', x - 0.175, y - 0.035, 0.35, 0.07); box(g, '#e8d9b4', x - 0.035, y - 0.175, 0.07, 0.35); g.restore(); g.strokeStyle = plate[1]; g.lineWidth = 0.025; g.beginPath(); g.ellipse(x, y, 0.187, 0.187, 0, 0, 7); g.stroke(); ell(g, x, y, 0.05, 0.05, plate[1]); ell(g, x - 0.015, y - 0.015, 0.018, 0.018, plate[0]); });
  const hilt = (x, y, turn) => part(() => { const [, b] = metal(arms); g.save(); g.translate(x, y); g.rotate(turn); line(g, '#2f2019', 0.06, 0, 0, 0, 0.42); line(g, b, 0.02, 0, 0.42, 0, 0.45); line(g, GOLD, 0.04, -0.08, -0.01, 0.08, -0.01); line(g, '#3a2418', 0.04, 0, -0.04, 0, -0.13); ell(g, 0, -0.15, 0.032, 0.032, GOLD); g.restore(); });

  if (!up) { cape(-0.05, 0.27); if (arms && hit === null) hilt(-0.17, -0.62, 0.55); arm(-0.1, pose === 'reach' ? 0.35 : pose === 'fish' ? 0.25 : hit !== null ? hit * 0.6 + 0.5 : pose === 'ride' ? 0.6 : 1.5 + step * 0.6, null, true); if (pack) bag(-0.24, -0.72); else if (arms) shield(-0.22, -0.66); }
  // legs and boots
  if (mount) part(() => { line(g, legs, 0.12, 0.02, -0.42, 0.15, -0.26); line(g, '#2e2019', 0.115, 0.15, -0.24, 0.13, -0.04, 0.2, -0.02); });
  else for (const k of [-1, 1]) part(() => { const f = step * k * 0.17, lift = Math.max(0, -step * k) * 0.07, x = k * 0.062, c = mail ? plate[k < 0 ? 2 : 1] : k < 0 ? dark(legs, 0.35) : legs, b = mail ? plate[k < 0 ? 2 : 1] : k < 0 ? '#1f1511' : '#3b281d'; line(g, c, 0.11, x, -0.46, x + f * 0.55 + 0.012, -0.26 - lift * 0.4); line(g, b, 0.1, x + f * 0.6 + 0.012, -0.24 - lift * 0.5, x + f, -0.055 - lift); line(g, b, 0.075, x + f, -0.038 - lift, x + f + 0.07, -0.032 - lift); if (!mail) line(g, k < 0 ? '#3b281d' : '#5f432e', 0.035, x + f * 0.6 - 0.045, -0.255 - lift * 0.5, x + f * 0.6 + 0.065, -0.255 - lift * 0.5); });
  // body: a tunic to the knee, a belt, and what is worn over it
  part(() => {
    const u = mail ? '#3c414c' : hide ? hide[0] : dark(cloak, 0.2);
    curve(g, u, -0.14, S + 0.02, 0, S - 0.05, 0.14, S + 0.02, 0.15, -0.68, 0.12, -0.56, 0.18, -0.42, 0.19 + step * 0.02, -0.28, 0, -0.24, -0.19 + step * 0.02, -0.28, -0.18, -0.42, -0.12, -0.56, -0.15, -0.68, -0.14, S + 0.02);
    curve(g, pale(u, 0.18), -0.12, S + 0.04, -0.06, S, -0.02, S, -0.06, -0.66, -0.07, -0.56, -0.11, -0.4, -0.12, -0.3, -0.17, -0.3, -0.16, -0.42, -0.13, -0.6, -0.12, S + 0.04); curve(g, dark(u, 0.4), 0.06, S, 0.12, S, 0.14, S + 0.03, 0.15, -0.68, 0.12, -0.56, 0.18, -0.42, 0.18, -0.29, 0.1, -0.27, 0.1, -0.45, 0.06, -0.6, 0.06, S);
    bend(g, armor ? GOLD : pale(cloak, 0.45), 0.022, -0.18, -0.29, 0, -0.245, 0.185, -0.29);
    if (hide) { curve(g, hide[1], -0.145, S + 0.02, 0, S - 0.03, 0.145, S + 0.02, 0.15, -0.7, 0.13, -0.5, 0, -0.46, -0.13, -0.5, -0.15, -0.7, -0.145, S + 0.02); for (let n = 0; n < 4; n++) for (let k = 0; k < 4; k++) ell(g, -0.09 + k * 0.06, S + 0.1 + n * 0.085, 0.014, 0.014, n % 2 ? hide[2] : dark(hide[2], 0.25)); line(g, dark(hide[0], 0.3), 0.018, 0.01, S, 0.01, -0.5); }
    if (mail) { curve(g, fade(g, -0.15, 0, 0.15, 0, ...plate), -0.145, S + 0.01, 0, S - 0.03, 0.145, S + 0.01, 0.175, -0.74, 0.12, -0.55, 0, -0.52, -0.12, -0.55, -0.175, -0.74, -0.145, S + 0.01); line(g, plate[0], 0.014, 0, S + 0.02, 0.015, -0.56); bend(g, plate[2], 0.014, -0.13, -0.66, 0, -0.6, 0.13, -0.66); curve(g, cloak, -0.08, -0.5, 0, -0.47, 0.08, -0.5, 0.1, -0.36, 0.08, -0.25, 0, -0.28, -0.08, -0.25, -0.1, -0.36, -0.08, -0.5); line(g, GOLD, 0.018, 0, -0.46, 0, -0.3); line(g, GOLD, 0.018, -0.045, -0.4, 0.045, -0.4); }
    line(g, '#2f1f16', 0.05, -0.125, -0.54, 0, -0.52, 0.125, -0.54); box(g, GOLD, -0.005, -0.55, 0.05, 0.055); box(g, '#2f1f16', 0.01, -0.535, 0.02, 0.025); ell(g, -0.09, -0.48, 0.042, 0.05, '#5f3f27'); ell(g, -0.09, -0.505, 0.042, 0.022, '#80593a');
  });
  if (armor) part(() => { for (const k of [-1, 1]) { const c = mail ? plate[k < 0 ? 0 : 1] : k < 0 ? pale(hide[1], 0.12) : dark(hide[1], 0.12), fur = hide && hide[3]; ell(g, k * 0.155, S + 0.035, 0.08, 0.062, c, k * 0.4); if (fur) for (let n = 0; n < 5; n++) line(g, n % 2 ? fur : dark(fur, 0.3), 0.032, k * 0.155 - 0.07 + n * 0.035, S + 0.005 - (n % 3) * 0.012, k * 0.155 - 0.085 + n * 0.043, S + 0.075); bend(g, mail ? GOLD : dark(hide[0], 0.3), 0.016, k * 0.155 - 0.07, S + 0.06, k * 0.155, S + 0.1, k * 0.155 + 0.07, S + 0.06); } });
  if (up) { cape(0.02, 0.2); if (pack) bag(0, -0.72); else if (arms) shield(0, -0.66); if (arms && hit === null) hilt(0.13, -0.86, 0.6); }
  // a collar with its clasp
  part(() => { curve(g, dark(cloak, 0.12), -0.15, S + 0.06, -0.12, S - 0.07, 0, S - 0.07, 0.12, S - 0.07, 0.14, S + 0.05, 0, S + 0.13, -0.15, S + 0.06); if (!up) ell(g, 0.05, S + 0.06, 0.03, 0.03, GOLD); });

  g.save(); g.translate(0.02, S - 0.19);
  if (mail && !hat) part(() => {   // a helm
    if (style !== 2) { bend(g, dark(cloak, 0.1), 0.09, 0, -0.16, -0.18, -0.36, -0.3, -0.12 + swing); bend(g, pale(cloak, 0.15), 0.035, 0, -0.18, -0.17, -0.35, -0.28, -0.14 + swing); }
    curve(g, fade(g, -0.15, 0, 0.16, 0, ...plate), -0.145, 0.1, -0.18, -0.2, 0.01, -0.2, 0.18, -0.2, 0.15, 0.06, 0.1, 0.17, 0.02, 0.16, -0.08, 0.17, -0.145, 0.1);
    if (!up) { poly(g, INK, -0.01, -0.03, 0.145, -0.045, 0.145, -0.005, -0.01, 0.01); line(g, GOLD, 0.02, 0.07, -0.17, 0.085, 0.13); for (const y of [0.05, 0.08, 0.11]) line(g, INK, 0.011, 0.1, y, 0.125, y - 0.003); } line(g, GOLD, 0.018, -0.15, -0.06, -0.02, -0.055);
  });
  else part(() => {
    if (style === 1) curve(g, dark(hair, 0.25), -0.13, -0.08, -0.22, 0.14, -0.15, 0.27, -0.02, 0.24, 0.05, 0.15, 0, -0.1, -0.13, -0.08);
    ell(g, 0, 0.01, 0.128, 0.142, skin);
    if (!up) {
      curve(g, dark(skin, 0.22), 0.05, -0.12, 0.15, -0.04, 0.12, 0.08, 0.08, 0.16, 0, 0.15, 0.09, 0.06, 0.05, -0.12);
      poly(g, pale(skin, 0.12), 0.085, -0.02, 0.142, 0.045, 0.085, 0.052); ell(g, -0.1, 0.02, 0.026, 0.036, dark(skin, 0.15));
      if (beat === 5 && pose === 'stand') for (const x of [0.03, 0.108]) line(g, INK, 0.013, x - 0.016, 0.005, x + 0.016, 0.005); else for (const x of [0.03, 0.108]) { ell(g, x, 0.004, 0.02, 0.018, '#f6ead6'); ell(g, x + 0.005, 0.005, 0.012, 0.017, INK); }
      line(g, dark(hair, 0.25), 0.02, 0.002, -0.028, 0.052, -0.034); line(g, dark(hair, 0.25), 0.02, 0.09, -0.034, 0.13, -0.028);
      if (style === 3 || style === 2) { curve(g, hair, -0.1, 0.02, -0.12, 0.16, 0.02, 0.27, 0.1, 0.24, 0.125, 0.08, 0.1, 0.055, 0.06, 0.07, 0, 0.07, -0.05, 0.02, -0.08, 0, -0.1, 0.02); bend(g, pale(hair, 0.3), 0.016, -0.03, 0.1, 0.02, 0.18, 0.04, 0.23); line(g, dark(skin, 0.5), 0.014, 0.055, 0.095, 0.1, 0.09); } else line(g, '#5e2a22', 0.014, 0.05, 0.088, 0.1, 0.082);
    }
    if (up) ell(g, 0, 0, 0.135, 0.148, hair); else if (style !== 2) { curve(g, hair, -0.132, 0.06, -0.19, -0.17, 0, -0.17, 0.15, -0.17, 0.135, -0.04, 0.09, -0.1, 0.02, -0.085, -0.05, -0.07, -0.07, 0.04, -0.1, 0.1, -0.132, 0.06); bend(g, pale(hair, 0.4), 0.018, -0.1, -0.08, -0.05, -0.14, 0.04, -0.135); }
  });
  if (!hat && !mail && (style === 0 || style === 2)) part(() => {   // a hood, drawn over the head
    if (up) curve(g, cloak, -0.17, 0.16, -0.2, -0.16, -0.02, -0.24, 0.2, -0.16, 0.17, 0.16, 0, 0.22, -0.17, 0.16);
    else { g.beginPath(); g.moveTo(-0.16, 0.17); g.quadraticCurveTo(-0.24, -0.12, -0.08, -0.2); g.quadraticCurveTo(0.02, -0.25, 0.14, -0.15); g.quadraticCurveTo(0.17, -0.09, 0.145, -0.05); g.quadraticCurveTo(0.08, -0.12, 0, -0.08); g.quadraticCurveTo(-0.06, -0.03, -0.045, 0.08); g.quadraticCurveTo(-0.02, 0.16, 0.05, 0.2); g.closePath(); g.fillStyle = cloak; g.fill(); bend(g, dark(cloak, 0.55), 0.03, 0.145, -0.06, -0.07, -0.16, -0.03, 0.12); bend(g, pale(cloak, 0.3), 0.022, -0.15, -0.06, -0.08, -0.19, 0.06, -0.185); }
  });
  if (hat) part(() => { g.save(); if (up) g.scale(-1, 1); g.scale(0.78, 0.8); drawHat(g, hat); g.restore(); });
  else if (style === 4 && !mail) part(() => { poly(g, '#4b3a2c', -0.3, -0.04, 0.06, -0.1, 0.31, -0.07, 0.2, -0.02, -0.1, -0.01); curve(g, '#5f4a37', -0.13, -0.05, -0.12, -0.22, -0.05, -0.27, -0.14, -0.38, -0.24, -0.3, 0.1, -0.42, 0.14, -0.07, 0, -0.03, -0.13, -0.05); line(g, cloak, 0.035, -0.125, -0.085, 0.01, -0.075, 0.13, -0.1); });   // the hat of a far traveller
  g.restore();

  const held = L.tool ? () => TOOLS[L.tool](g, L.of) : null;
  if (up) { arm(-0.15, 1.75 + step * 0.45, null, false); arm(0.15, 1.4 - step * 0.45, held, false); }
  else if (pose === 'fish') { part(() => { bend(g, '#7d5836', 0.032, 0.26, -0.6, 0.55, -0.9, TIP.x, TIP.y); if (L.rod !== 'rod') for (const [x, y] of [[0.4, -0.78], [0.6, -1.0]]) ell(g, x, y, 0.03, 0.03, metal(L.rod)[1]); }); arm(0.08, 0.75, null, false); }
  else arm(0.1, pose === 'reach' ? 0.25 + Math.sin(a) * 0.08 : hit !== null ? hit : pose === 'ride' ? 0.55 : 1.42 - step * 0.62, held, false);
}
// The block they work at, wherever they happen to be.
export function drawBench(g, hot, since) {
  ell(g, 0.03, 0.02, 0.26, 0.08, '#0e081a66'); poly(g, '#33231b', -0.17, 0.03, -0.15, -0.22, 0.15, -0.22, 0.18, 0.04, 0, 0.09); curve(g, fade(g, -0.16, 0, 0.17, 0, '#7a5236', '#59392a', '#2f1f1a'), -0.155, 0.02, -0.12, -0.1, -0.135, -0.21, 0, -0.16, 0.135, -0.21, 0.12, -0.1, 0.165, 0.03, 0, 0.075, -0.155, 0.02); ell(g, 0, -0.225, 0.155, 0.065, '#33231b'); ell(g, 0, -0.23, 0.14, 0.055, '#b98d5c'); ell(g, 0, -0.23, 0.08, 0.03, '#95693f');
  if (hot) { poly(g, INK, -0.13, -0.25, -0.24, -0.38, 0.17, -0.38, 0.11, -0.27, 0.12, -0.21, -0.1, -0.21); poly(g, '#59636f', -0.11, -0.265, -0.2, -0.36, 0.14, -0.36, 0.085, -0.28, 0.09, -0.225, -0.08, -0.225); line(g, '#aab6c0', 0.014, -0.19, -0.355, 0.13, -0.355); line(g, '#e8541f', 0.05, -0.06, -0.385, 0.08, -0.385); line(g, '#ffc85a', 0.025, -0.05, -0.39, 0.07, -0.39); }
  else line(g, '#a87545', 0.05, -0.1, -0.26, 0.11, -0.25);
  chips(g, 0, -0.36, since, hot ? ['#ffe27a', '#ff8a2c', '#fff3c4'] : ['#d6ae78', '#a87545', '#ecd3a2'], 3);
}
// What flies off when something is struck.
export function chips(g, x, y, since, tones, seed = 0) {
  if (since > 0.45) return;
  for (let n = 0; n < 8; n++) { const q = hash(seed * 31 + n), a = -2.9 + (q % 100) / 100 * 2.6, v = 0.9 + (q >> 7) % 50 / 60; ell(g, x + Math.cos(a) * v * since, y + Math.sin(a) * v * since + 3.2 * since * since, 0.034 * (1 - since), 0.022, tones[n % tones.length], q); }
}

// Two bones to a leg, so that it bends when it swings.
export const leg = (g, c, x, y, swing, wide, hoof) => { const lift = Math.max(0, swing) * 0.35; line(g, c, wide * 1.5, x, y - 0.04, x + swing * 0.12 + 0.01, y * 0.82); line(g, c, wide, x, y, x + swing * 0.35 + 0.02, y * 0.5); line(g, c, wide * 0.72, x + swing * 0.35 + 0.02, y * 0.5, x + swing, -0.035 - lift * 0.2); line(g, hoof, wide * 0.85, x + swing, -0.03 - lift * 0.2, x + swing + 0.016, -0.02 - lift * 0.2); };

function horse(g, k, a) {
  const fine = k === 'courser', c = fine ? '#d9d3c8' : '#5e3b26', mane = fine ? '#8f8a86' : '#1f1512', gait = (o) => Math.sin(a + o) * 0.19, b = -Math.abs(Math.sin(a)) * 0.03, cloth = fine ? '#8e1f22' : '#2f4a7c';
  for (const [x, o] of [[-0.3, 2.6], [0.3, 0.6]]) part(() => leg(g, dark(c, 0.45), x, -0.46, gait(o), 0.095, '#17100f'));
  for (const [x, o] of [[-0.4, 0], [0.42, 3.6]]) part(() => leg(g, c, x, -0.46, gait(o), 0.105, '#17100f'));
  part(() => { bend(g, mane, 0.14, -0.52, -0.7 + b, -0.82, -0.66 + Math.sin(a) * 0.06, -0.84, -0.22); });
  part(() => {
    curve(g, c, -0.56, -0.62 + b, -0.52, -0.86 + b, -0.26, -0.81 + b, 0, -0.72 + b, 0.24, -0.85 + b, 0.38, -1.06 + b, 0.5, -1.26 + b, 0.68, -1.22 + b, 0.62, -0.96 + b, 0.58, -0.66 + b, 0.5, -0.48 + b, 0.2, -0.33 + b, -0.1, -0.37 + b, -0.5, -0.3 + b, -0.56, -0.62 + b);
    curve(g, dark(c, 0.3), -0.5, -0.5 + b, -0.2, -0.36 + b, 0.1, -0.42 + b, 0.4, -0.42 + b, 0.5, -0.56 + b, 0.46, -0.44 + b, 0.2, -0.34 + b, -0.1, -0.37 + b, -0.5, -0.3 + b, -0.52, -0.42 + b, -0.5, -0.5 + b);
    curve(g, c, 0.46, -1.2 + b, 0.52, -1.38 + b, 0.66, -1.31 + b, 0.83, -1.17 + b, 0.95, -1.01 + b, 0.93, -0.88 + b, 0.8, -0.92 + b, 0.65, -0.99 + b, 0.52, -1.06 + b, 0.46, -1.1 + b, 0.46, -1.2 + b); poly(g, c, 0.48, -1.27 + b, 0.5, -1.45 + b, 0.58, -1.31 + b);
    curve(g, mane, 0.2, -0.82 + b, 0.24, -1.2 + b, 0.5, -1.4 + b, 0.44, -1.14 + b, 0.33, -0.8 + b, 0.26, -0.76 + b, 0.2, -0.82 + b); ell(g, 0.68, -1.17 + b, 0.024, 0.03, INK); ell(g, 0.9, -0.96 + b, 0.016, 0.014, dark(c, 0.6));
    line(g, '#2f1f16', 0.028, 0.77, -1.18 + b, 0.73, -0.95 + b); line(g, '#2f1f16', 0.022, 0.55, -1.32 + b, 0.72, -1.0 + b); bend(g, '#2f1f16', 0.022, 0.75, -1.0 + b, 0.42, -0.84 + b, 0.12, -0.9 + b); if (fine) { poly(g, '#a3b0bc', 0.62, -1.32 + b, 0.72, -1.27 + b, 0.9, -1.02 + b, 0.84, -1.0 + b, 0.64, -1.2 + b); ell(g, 0.68, -1.17 + b, 0.022, 0.026, INK); }
  });
  part(() => {   // a caparison with its arms
    const f = Math.sin(a) * 0.02; curve(g, cloth, -0.5, -0.82 + b, -0.2, -0.78 + b, 0.2, -0.82 + b, 0.28, -0.6 + b, 0.24 + f, -0.3 + b, 0, -0.27 + b, -0.24, -0.28 + b, -0.44, -0.27 + b, -0.56 + f, -0.34 + b, -0.6, -0.6 + b, -0.5, -0.82 + b);
    for (let n = 0; n < 6; n++) poly(g, GOLD, -0.54 + n * 0.13, -0.31 + b, -0.41 + n * 0.13, -0.31 + b, -0.475 + n * 0.13, -0.21 + b); bend(g, GOLD, 0.022, -0.55, -0.34 + b, -0.15, -0.3 + b, 0.24, -0.33 + b); for (const x of [-0.38]) { poly(g, '#efe0b6', x - 0.08, -0.62 + b, x + 0.08, -0.62 + b, x + 0.08, -0.5 + b, x, -0.41 + b, x - 0.08, -0.5 + b); line(g, cloth, 0.03, x, -0.6 + b, x, -0.44 + b); line(g, cloth, 0.03, x - 0.05, -0.55 + b, x + 0.05, -0.55 + b); }
    curve(g, '#5f3b22', -0.24, -0.84 + b, 0, -0.76 + b, 0.14, -0.88 + b, 0.2, -0.76 + b, 0.1, -0.7 + b, -0.1, -0.68 + b, -0.26, -0.74 + b, -0.28, -0.8 + b, -0.24, -0.84 + b);
  });
}

// ---- beasts and goblins
export function beastOf(a, t, px) {
  const goblin = !!a.camp, fast = !!(a.foe || a.run || (goblin && a.job !== 'guard' && a.job !== 'farm')), hits = a.foe || toils(a), beat = a.dead || CALM ? 0 : round((t * (goblin ? (fast ? 13 : 4) : fast ? 14 : 4) + a.id) / 6.2832), angle = (beat / BEATS) * 6.2832;
  if (!goblin) return picture(`${a.k} ${fast} ${!!a.foe} ${!!a.dead} ${beat}`, px, [1.2, 1.95, 2.4, 2.15], (g) => animal(g, a, fast, angle), { foot: WILD[a.k] ? [0.8, 0.22] : [0.62, 0.17] });
  const strike = hits ? round(t * 1.5 + a.id * 0.37) : 0, sack = !!a.sack, big = a.id % 3 === 0;
  if (a.k !== 'goblin') return folkOf(a, fast, beat, angle, strike, hits ? blow(0, strike / BEATS / RATE).turn : null, px);
  return picture(`goblin ${fast} ${sack} ${big} ${a.hat} ${beat} ${hits ? strike : ''} ${!!a.foe}`, px, [1.1, 1.85, 2.2, 2.05], (g) => { if (big) g.scale(1.1, 1.1); goblinOf(g, a, fast, angle, hits ? blow(0, strike / BEATS / RATE).turn : null, big); }, { foot: [0.42, 0.14] });
}
const tuft = (g, c, w, pts) => { for (const [x, y, u, v] of pts) line(g, c, w, x, y, x + u, y + v); };
const BEASTS = {
  deer(g, a, still, nod) {
    const c = '#7f5434', d = '#4d3122', y = nod;
    for (const [x, o] of [[-0.24, 2.4], [0.2, 0.7]]) part(() => leg(g, dark(c, 0.55), x, -0.5, still(o), 0.066, '#17100f'));
    for (const [x, o] of [[-0.33, 0], [0.28, 3.4]]) part(() => leg(g, dark(c, 0.25), x, -0.52, still(o), 0.074, '#17100f'));
    part(() => {
      ell(g, -0.44, -0.74, 0.07, 0.06, '#e9d6b4', 0.6);
      curve(g, c, -0.43, -0.64, -0.44, -0.86, -0.2, -0.84, 0.06, -0.78, 0.22, -0.88, 0.32, -1.02, 0.36, -1.18 + y, 0.48, -1.2 + y, 0.53, -1.12 + y, 0.49, -0.9, 0.42, -0.62, 0.32, -0.45, 0.1, -0.46, -0.1, -0.44, -0.28, -0.46, -0.43, -0.48, -0.43, -0.64);
      curve(g, d, 0.24, -0.88, 0.32, -1.04, 0.36, -1.14 + y, 0.5, -1.0, 0.5, -0.86, 0.46, -0.62, 0.36, -0.44, 0.24, -0.56, 0.24, -0.88); tuft(g, '#38221a', 0.03, [[0.3, -0.66, 0.02, 0.14], [0.36, -0.62, 0.02, 0.16], [0.42, -0.64, 0, 0.12]]);
      curve(g, pale(c, 0.25), -0.4, -0.76, -0.2, -0.86, 0.1, -0.78, -0.12, -0.72, -0.4, -0.76); curve(g, '#cdb088', -0.3, -0.48, 0, -0.5, 0.2, -0.48, 0, -0.44, -0.3, -0.48);
      curve(g, c, 0.33, -1.18 + y, 0.36, -1.32 + y, 0.49, -1.27 + y, 0.63, -1.2 + y, 0.71, -1.1 + y, 0.69, -1.02 + y, 0.57, -1.05 + y, 0.41, -1.04 + y, 0.33, -1.18 + y); curve(g, d, 0.36, -1.23 + y, 0.2, -1.3 + y, 0.16, -1.21 + y, 0.26, -1.15 + y, 0.36, -1.17 + y);
      ell(g, 0.51, -1.17 + y, 0.024, 0.026, INK); ell(g, 0.518, -1.18 + y, 0.008, 0.008, '#ffe9b8'); ell(g, 0.69, -1.08 + y, 0.026, 0.022, INK);
    });
    if (!a.dead) part(() => { for (const [k, c2] of [[0.09, '#b39c74'], [0, '#e2cf9f']]) { bend(g, c2, 0.036, 0.4 + k, -1.26 + y, 0.2 + k, -1.44 + y, 0.32 + k * 1.6, -1.78 + y); line(g, c2, 0.028, 0.32 + k, -1.38 + y, 0.46 + k, -1.48 + y); line(g, c2, 0.028, 0.28 + k, -1.52 + y, 0.12 + k, -1.6 + y); line(g, c2, 0.028, 0.28 + k, -1.6 + y, 0.45 + k, -1.7 + y); line(g, c2, 0.024, 0.3 + k, -1.68 + y, 0.2 + k, -1.82 + y); } });
  },
  boar(g, a, still) {
    const c = '#4d3a32';
    for (const [x, o] of [[-0.24, 2.4], [0.2, 0.7]]) part(() => leg(g, dark(c, 0.55), x, -0.26, still(o) * 0.7, 0.095, '#120c0b'));
    for (const [x, o] of [[-0.33, 0], [0.3, 3.4]]) part(() => leg(g, dark(c, 0.18), x, -0.28, still(o) * 0.7, 0.108, '#120c0b'));
    part(() => {
      bend(g, dark(c, 0.3), 0.032, -0.48, -0.5, -0.62, -0.56, -0.57, -0.38); tuft(g, '#1f1512', 0.03, [[-0.57, -0.4, -0.02, 0.09], [-0.57, -0.4, 0.03, 0.08]]);
      curve(g, c, -0.5, -0.42, -0.5, -0.7, -0.18, -0.74, 0.06, -0.92, 0.28, -0.74, 0.46, -0.66, 0.58, -0.48, 0.67, -0.4, 0.69, -0.3, 0.64, -0.2, 0.5, -0.2, 0.22, -0.11, -0.1, -0.16, -0.46, -0.15, -0.5, -0.42);
      curve(g, dark(c, 0.4), -0.46, -0.3, -0.2, -0.24, 0.1, -0.26, 0.3, -0.24, 0.5, -0.24, 0.3, -0.12, 0, -0.14, -0.3, -0.13, -0.46, -0.3);
    });
    for (let n = 0; n < 13; n++) { const x = -0.36 + n * 0.055, y = -0.7 - Math.sin((n / 12) * 2.6) * 0.13; line(g, '#17100f', 0.045, x + 0.02, y + 0.05, x - 0.05, y - 0.08); line(g, n % 2 ? '#6d5344' : '#35251f', 0.024, x + 0.02, y + 0.05, x - 0.045, y - 0.07); }
    for (let n = 0; n < 16; n++) line(g, n % 2 ? '#6f564799' : '#2a1c1899', 0.02, -0.4 + (n % 8) * 0.085, -0.52 + Math.floor(n / 8) * 0.14, -0.45 + (n % 8) * 0.085, -0.46 + Math.floor(n / 8) * 0.14);
    part(() => { poly(g, dark(c, 0.25), 0.24, -0.62, 0.2, -0.84, 0.38, -0.66); ell(g, 0.68, -0.3, 0.05, 0.07, '#8a5d50'); ell(g, 0.69, -0.32, 0.012, 0.016, INK); ell(g, 0.688, -0.275, 0.012, 0.016, INK); });
    part(() => { curve(g, '#f3e6c3', 0.5, -0.23, 0.55, -0.42, 0.66, -0.5, 0.63, -0.3, 0.56, -0.19); }); ell(g, 0.46, -0.5, 0.026, 0.024, '#e0561f'); ell(g, 0.465, -0.5, 0.012, 0.018, INK);
  },
  wolf(g, a, still, nod, walk) {
    const c = '#4c505c', l = '#9ba0a8';
    for (const [x, o] of [[-0.24, 2.4], [0.24, 0.7]]) part(() => leg(g, dark(c, 0.55), x, -0.38, still(o), 0.082, '#17151c'));
    for (const [x, o] of [[-0.33, 0], [0.33, 3.4]]) part(() => leg(g, dark(c, 0.18), x, -0.4, still(o), 0.09, '#17151c'));
    part(() => { bend(g, c, 0.15, -0.4, -0.6, -0.66, -0.62 + walk * 0.4, -0.78, -0.3 + walk * 0.4); bend(g, dark(c, 0.35), 0.05, -0.5, -0.52 + walk * 0.3, -0.7, -0.44 + walk * 0.4, -0.78, -0.24 + walk * 0.4); });
    part(() => {
      curve(g, c, -0.46, -0.52, -0.44, -0.74, -0.16, -0.7, 0.08, -0.68, 0.22, -0.86, 0.46, -0.84, 0.5, -0.6, 0.44, -0.34, 0.24, -0.33, 0.02, -0.38, -0.22, -0.36, -0.46, -0.33, -0.46, -0.52);
      curve(g, l, 0.2, -0.4, 0.3, -0.62, 0.46, -0.62, 0.5, -0.42, 0.36, -0.3, 0.26, -0.32, 0.2, -0.4); curve(g, dark(c, 0.45), -0.42, -0.64, -0.1, -0.78, 0.2, -0.82, -0.06, -0.64, -0.42, -0.64);
    });
    for (let n = 0; n < 8; n++) { const x = 0.12 + n * 0.045, y = -0.78 - (n % 4) * 0.02; line(g, INK, 0.05, x + 0.03, y + 0.06, x - 0.07, y - 0.06); line(g, n % 2 ? '#6d727f' : '#363944', 0.03, x + 0.03, y + 0.06, x - 0.06, y - 0.05); } for (let n = 0; n < 6; n++) line(g, n % 2 ? '#c6cad0' : '#7a7f8a', 0.028, 0.26 + n * 0.036, -0.52 + (n % 3) * 0.05, 0.25 + n * 0.036, -0.4 + (n % 3) * 0.05);
    part(() => {
      curve(g, c, 0.28, -0.84, 0.33, -1.02, 0.49, -0.97, 0.63, -0.89, 0.8, -0.79, 0.83, -0.71, 0.73, -0.69, 0.54, -0.64, 0.4, -0.64, 0.28, -0.68, 0.28, -0.84); poly(g, dark(c, 0.3), 0.3, -0.9, 0.27, -1.16, 0.42, -0.98); poly(g, c, 0.4, -0.94, 0.45, -1.18, 0.53, -0.94); poly(g, '#2a2830', 0.43, -0.97, 0.455, -1.1, 0.49, -0.96);
      curve(g, l, 0.5, -0.72, 0.63, -0.79, 0.78, -0.75, 0.7, -0.67, 0.5, -0.7); ell(g, 0.82, -0.765, 0.034, 0.028, INK);
      if (a.foe && !a.dead) { poly(g, '#5e1512', 0.58, -0.7, 0.8, -0.71, 0.7, -0.6, 0.6, -0.64); for (const x of [0.64, 0.7, 0.76]) poly(g, '#f6ecd0', x, -0.71, x + 0.03, -0.71, x + 0.018, -0.655); }
    });
    ell(g, 0.545, -0.86, 0.05, 0.042, '#ff9a1f44'); ell(g, 0.55, -0.86, 0.027, 0.022, '#ffc93c'); ell(g, 0.557, -0.86, 0.009, 0.02, INK); line(g, INK, 0.02, 0.5, -0.89, 0.59, -0.875);
  },
};
function animal(g, a, fast, angle) {
  const far = fast ? 0.17 : 0.05, still = (o) => (a.dead ? 0 : Math.sin(angle + o) * far);
  if (a.dead) { g.translate(0, -0.02); g.scale(1, 0.5); }
  (BEASTS[a.k] ?? WILD[a.k])(g, a, still, a.dead ? 0 : Math.sin(angle) * 0.015, still(0));
}

// What a raider carries home.
export function sackOn(g) { part(() => { curve(g, '#7d5731', -0.36, -0.3, -0.72, -0.62, -0.38, -0.92, -0.1, -0.98, -0.08, -0.62, -0.08, -0.26, -0.36, -0.3); curve(g, '#a0764a', -0.44, -0.46, -0.56, -0.66, -0.36, -0.82, -0.28, -0.64, -0.44, -0.46); line(g, '#c9a24a', 0.04, -0.2, -0.92, -0.06, -0.8); poly(g, '#5a3f26', -0.42, -0.42, -0.32, -0.44, -0.31, -0.34, -0.4, -0.33); for (const [x, y] of [[-0.18, -0.95], [-0.25, -0.93], [-0.12, -0.96]]) ell(g, x, y, 0.035, 0.02, '#ffcf4a'); }); }
// Bent low, all ears, nose and teeth. With something stolen on its back, it is running home.
function goblinOf(g, a, run, angle, turn, big) {
  const step = Math.sin(angle) * (run ? 1 : 0.25), skin = '#71883f', deep = '#415428', rag = big ? '#6b2420' : '#4a3350', bone = '#e8dab4';
  g.translate(0, -Math.abs(step) * 0.035); g.rotate(0.06);
  const arm = (x, y, turn2, held, back) => part(() => { g.save(); g.translate(x, y); g.rotate(turn2); line(g, back ? deep : skin, 0.075, 0, 0, 0.17, 0.03, 0.31, 0); line(g, back ? '#33231b' : '#5b3d28', 0.09, 0.2, 0.025, 0.26, 0.012); if (held) { g.save(); g.translate(0.32, 0); held(); g.restore(); } ell(g, 0.33, 0, 0.05, 0.048, back ? deep : skin); g.restore(); });
  arm(-0.02, -0.62, a.sack ? -1.1 : 1.1 - step * 0.4, null, true);
  if (a.sack) sackOn(g);
  for (const k of [-1, 1]) part(() => { const f = step * k * 0.14, c = k < 0 ? deep : dark(skin, 0.12); line(g, c, 0.09, k * 0.06 - 0.04, -0.32, k * 0.07 + 0.05 + f * 0.5, -0.17, k * 0.06 + f - 0.02, -0.04); poly(g, c, k * 0.06 + f - 0.07, -0.05, k * 0.06 + f + 0.05, -0.06, k * 0.06 + f + 0.14, 0, k * 0.06 + f - 0.06, 0.005); });
  part(() => {
    curve(g, rag, -0.18, -0.58, -0.1, -0.76, 0.1, -0.72, 0.22, -0.6, 0.18, -0.42, 0.2, -0.26, 0.14, -0.2, -0.02, -0.26, -0.2, -0.2, -0.24, -0.42, -0.18, -0.58); poly(g, dark(rag, 0.4), -0.2, -0.24, -0.15, -0.12, -0.1, -0.22, -0.04, -0.11, 0.02, -0.22, 0.09, -0.12, 0.15, -0.22, 0.14, -0.32, -0.19, -0.32);
    line(g, '#2f2019', 0.045, -0.19, -0.37, 0, -0.33, 0.18, -0.37); ell(g, -0.05, -0.34, 0.045, 0.042, bone); ell(g, -0.064, -0.345, 0.011, 0.013, INK); ell(g, -0.036, -0.345, 0.011, 0.013, INK); curve(g, '#4e3a2a', -0.17, -0.6, -0.12, -0.74, 0.06, -0.7, 0, -0.56, -0.17, -0.6);
  });
  for (const [x, y] of [[-0.14, -0.7], [-0.07, -0.74], [0, -0.74]]) part(() => poly(g, bone, x - 0.03, y + 0.05, x - 0.045, y - 0.09, x + 0.035, y + 0.04));
  part(() => { curve(g, deep, 0.06, -0.8, -0.16, -1.06, -0.42, -1.08, -0.3, -0.86, 0.04, -0.72); curve(g, '#94604f', 0.0, -0.8, -0.14, -0.98, -0.32, -1.02, -0.22, -0.86, 0, -0.76); });
  part(() => { ell(g, 0.16, -0.8, 0.185, 0.155, skin); curve(g, skin, 0.04, -0.72, 0.1, -0.58, 0.24, -0.6, 0.34, -0.62, 0.34, -0.74); });
  part(() => { curve(g, skin, 0.22, -0.86, 0.36, -1.08, 0.52, -1.08, 0.44, -0.9, 0.26, -0.78); });
  g.save(); g.translate(0.14, -0.88);
  if (a.hat) part(() => { g.scale(0.95, 0.95); drawHat(g, baseOf(a.hat)); }); else if (big) part(() => { curve(g, '#59636f', -0.19, 0.02, -0.18, -0.2, 0.02, -0.2, 0.2, -0.2, 0.21, 0, 0, -0.04, -0.19, 0.02); poly(g, '#aab6c0', 0, -0.18, 0.03, -0.34, 0.06, -0.18); line(g, '#2c333c', 0.025, -0.18, 0, 0.2, -0.02); for (const x of [-0.12, 0.02, 0.14]) ell(g, x, -0.01, 0.014, 0.014, '#aab6c0'); }); else part(() => { curve(g, rag, -0.19, 0.12, -0.24, -0.14, 0, -0.17, 0.2, -0.15, 0.2, 0, 0.04, -0.07, -0.08, 0.02, -0.1, 0.14, -0.19, 0.12); curve(g, rag, -0.12, -0.1, -0.26, -0.2, -0.36, -0.06, -0.24, -0.06, -0.15, 0.04); });
  g.restore();
  for (const [x, z] of [[0.17, 1], [0.28, 0.9]]) { ell(g, x, -0.8, 0.055 * z, 0.045 * z, '#2f3d1d'); ell(g, x, -0.8, 0.036 * z, 0.032 * z, '#ffe04a'); ell(g, x + 0.01, -0.8, 0.012, 0.03 * z, '#8e1a12'); } line(g, '#2f3d1d', 0.028, 0.1, -0.87, 0.21, -0.835); line(g, '#2f3d1d', 0.028, 0.25, -0.835, 0.34, -0.87);
  part(() => curve(g, dark(skin, 0.12), 0.22, -0.8, 0.4, -0.76, 0.44, -0.62, 0.34, -0.66, 0.22, -0.7)); bend(g, '#2a1512', 0.03, 0.12, -0.65, 0.22, -0.6, 0.33, -0.645); for (const [x, h] of [[0.15, -0.07], [0.2, 0.045], [0.25, 0.045], [0.3, -0.07]]) poly(g, bone, x - 0.018, -0.63, x, -0.63 + h, x + 0.018, -0.63);
  arm(0.12, -0.6, turn ?? (a.sack ? 0.7 : 0.95 + step * 0.35), () => { if (big) { line(g, '#4a2f1e', 0.07, -0.1, 0, 0.3, 0); ell(g, 0.34, 0, 0.13, 0.1, '#5c3d26'); for (const [x, y] of [[0.3, -0.12], [0.42, -0.08], [0.47, 0.02], [0.4, 0.1], [0.28, 0.1]]) poly(g, bone, x - 0.03, y, x + (x - 0.34) * 0.6, y * 1.7, x + 0.03, y); } else { line(g, '#33231b', 0.045, -0.06, 0, 0.05, 0); poly(g, '#7f8b96', 0.05, -0.05, 0.2, -0.07, 0.26, -0.03, 0.36, -0.08, 0.46, 0.05, 0.3, 0.05, 0.05, 0.04); line(g, '#dfe8ee', 0.014, 0.07, -0.035, 0.2, -0.05, 0.26, -0.015, 0.37, -0.055); } }, false);
}
