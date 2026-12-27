// What grows and lies in the wild: trees, rocks with ore in them, herbs, grass, fish, and what an older people left.
import { SIZE } from '../sim/data.js';
import { HILL } from '../sim/world.js';
import { dice, hash, mix } from '../ui/paint.js';
import { Clay } from './clay.js';

export const LEAF = { oak: ['#2f5a2a', '#477a33', '#6d9a42'], elder: ['#2c5238', '#3f7049', '#639362'], silver: ['#5d7f33', '#86a544', '#b4c25c'], pine: ['#173f33', '#23563f', '#38754f'], ember: ['#8f351a', '#c25626', '#e58a37'] };
const BARK = { oak: '#5f4330', elder: '#5a4a3c', silver: '#d8d2c2', pine: '#4a3428', ember: '#4f3629' };
// Skirts of needles: a cone whose hem goes in and out.
function skirt(c, tone, y, r, h, n = 7) {
  const hem = Array.from({ length: n * 2 }, (_, i) => { const a = (i / n) * Math.PI, q = i % 2 ? r * 0.7 : r * c.r(1.08, 0.92); return [Math.cos(a) * q, y + (i % 2 ? 0.07 : -0.03), -Math.sin(a) * q]; });
  c.loft(tone, [hem, hem.map(() => [c.r(0.02, -0.02), y + h, 0])], { low: 0.5, ends: [true, false] });
}
const TREES = {
  round(c, k, form) {
    const [a, b, d] = LEAF[k], bark = BARK[k], hi = form ? 0.22 : 0;
    c.limb(bark, [0, -0.25, 0], [0.05, 1.25 + hi, 0.02], 0.2, 0.11, 6, { round: false, low: 0.55, blunt: true }); for (let n = 0; n < 3; n++) { const t = n * 2.1 + 0.4; c.limb(mix(bark, '#1a1228', 0.2), [Math.cos(t) * 0.08, 0.05, Math.sin(t) * 0.08], [Math.cos(t) * 0.38, -0.14, Math.sin(t) * 0.38], 0.08, 0.03, 3, { round: false, blunt: true }); }
    c.limb(bark, [0.03, 0.8, 0], [0.42, 1.4 + hi, 0.2], 0.07, 0.04, 3, { round: false, blunt: true }); c.limb(bark, [0, 0.95, 0], [-0.4, 1.5 + hi, -0.15], 0.07, 0.04, 3, { round: false, blunt: true });
    const leaf = { n: 7, m: 4, lump: 0.13, low: 0.5 }; c.ball(a, 0, 1.75 + hi, 0, 0.92, 0.62, 0.92, leaf);
    const off = form * 0.6; for (let n = 0; n < 3; n++) { const t = n * 2.1 + off, r = c.r(0.62, 0.5); c.ball(n % 2 ? b : mix(a, b, 0.5), Math.cos(t) * r, 1.72 + hi + c.r(0.24, -0.1), Math.sin(t) * r, 0.6, 0.48, 0.6, { ...leaf, n: 6 }); }
    c.ball(b, 0.1, 2.3 + hi, 0.05, 0.66, 0.52, 0.66, leaf); c.ball(d, -0.1 + form * 0.2, 2.72 + hi, -0.06, 0.4, 0.32, 0.4, { ...leaf, n: 6 });
  },
  pine(c, k, form) {
    const [a, b, d] = LEAF.pine; c.limb(BARK.pine, [0, -0.25, 0], [0, 1.0, 0], 0.15, 0.1, 5, { round: false, low: 0.55 });
    const n = form ? 5 : 4; for (let i = 0; i < n; i++) { const f = i / (n - 1); c.push().turn(0, i * 0.7, 0); skirt(c, f < 0.4 ? a : f < 0.8 ? b : d, 0.62 + f * (form ? 2.3 : 1.85), 1.0 - f * 0.66, 1.15 - f * 0.25); c.pop(); }
  },
};
export function kindOfTree(w, i) {
  const h = hash(i), near = hash((i % SIZE >> 3) * 31 + (Math.floor(i / SIZE) >> 3) * 977 + 3) % 10, q = h % 100;
  if (q === 7) return 'ember';
  if (w.ground[i] === HILL) return q < 78 ? 'pine' : 'silver';
  return near < 3 ? (q < 80 ? 'pine' : 'silver') : near < 5 ? (q < 55 ? 'silver' : q < 80 ? 'elder' : 'oak') : q < 58 ? 'oak' : q < 84 ? 'elder' : 'pine';
}
export const tree = (k, form) => () => { const c = new Clay(k.length * 7 + form * 3); (k === 'pine' ? TREES.pine : TREES.round)(c, k, form); return c.build(); };
export const stump = () => { const c = new Clay(4); c.tube('#5f4330', 0, -0.2, 0, 0.24, 0.17, 0.4, 7, { low: 0.5, ends: [false, false] }).tube('#c89b64', 0, 0.17, 0, 0.17, 0.165, 0.035, 7); for (let n = 0; n < 4; n++) { const t = n * 1.6; c.limb('#4d3527', [Math.cos(t) * 0.12, 0, Math.sin(t) * 0.12], [Math.cos(t) * 0.36, -0.12, Math.sin(t) * 0.36], 0.06, 0.03, 4, { round: false }); } return c.build(); };

const STONE = { 2: '#8f8a84', 3: '#857668', 4: '#6d6a7a', 8: '#82745f', 9: '#66728a', 10: '#7d5f50', 11: '#4a5670' }, ORE = { 3: ['#e58a3c', '#ffc37a'], 4: ['#9c4a35', '#c9785a'], 8: ['#d9cf78', '#f6f0b0'], 9: ['#dfe8f2', '#ffffff'], 10: ['#f0b429', '#ffe27a'], 11: ['#4fd6e0', '#c8fbff'] };
const gemlike = (c, tone, x, y, z, r, h, lean, turn, glow) => c.with(x, y, z, turn, () => { c.turn(lean, 0, 0); c.shine(glow, () => c.loft(tone, [[r * 0.8, 0], [r, h * 0.25], [r * 0.85, h * 0.75], [0.001, h]].map(([q, v]) => Array.from({ length: 5 }, (_, i) => [Math.cos(i * 1.2566) * q, v, -Math.sin(i * 1.2566) * q])), { low: 0.6 })); });
export const rock = (k, form) => () => {
  const c = new Clay(k * 5 + form, { rough: 0.1 }), s = STONE[k], lump = { n: 6, m: 4, lump: 0.17, low: 0.45 }, ore = ORE[k];
  c.ball(s, 0, 0.18, 0, 0.44, 0.44, 0.38, lump); c.ball(mix(s, '#ffffff', 0.08), 0.3, 0.06, 0.16, 0.25, 0.25, 0.23, lump); c.ball(mix(s, '#1a1228', 0.12), -0.32, 0.04, 0.1, 0.24, 0.23, 0.26, lump); if (form) c.ball(s, 0.02, 0.05, -0.34, 0.27, 0.32, 0.2, lump);
  if (!ore) { c.ball('#a7a29a', -0.05, 0.5, 0, 0.2, 0.12, 0.18, lump); return c.build(); }
  const tall = k === 11 || k === 9, glow = k === 11 ? 1.55 : k === 10 ? 1.16 : k === 9 ? 1.1 : 1.04;
  for (let n = 0; n < (tall ? 7 : 9); n++) { const t = n * 2.4 + form, r = tall ? 0.2 + (n % 3) * 0.1 : 0.32 + (n % 2) * 0.08, y = tall ? 0.42 - (n % 3) * 0.14 : 0.12 + ((n * 37) % 10) / 26; if (tall) gemlike(c, ore[n % 2], Math.cos(t) * r, y, Math.sin(t) * r * 0.85, 0.065 + (n % 2) * 0.02, 0.36 - (n % 3) * 0.07, 0.35 + (n % 3) * 0.2, 1.57 - t, glow); else c.shine(glow, () => c.ball(ore[n % 3 ? 0 : 1], Math.cos(t) * r * (1.12 - y * 0.55), y, Math.sin(t) * r * (1.0 - y * 0.5), 0.1, 0.085, 0.1, { n: 5, m: 3, lump: 0.2, low: 0.7 })); }
  if (!tall) c.shine(glow, () => c.ball(ore[1], 0.02, 0.56, 0.02, 0.13, 0.09, 0.12, { n: 5, m: 3, lump: 0.2 }));
  return c.build();
};
export const rubble = () => { const c = new Clay(8); for (let n = 0; n < 7; n++) { const t = n * 2.1, r = 0.08 + n * 0.045, z = 0.11 - n * 0.007; c.ball(n % 2 ? '#7d776f' : '#69646a', Math.cos(t) * r, 0.02, Math.sin(t) * r, z, z * 0.7, z, { n: 5, m: 3, lump: 0.2, low: 0.5 }); } return c.build(); };

export const herbs = () => {
  const c = new Clay(12); for (let n = 0; n < 9; n++) { const t = n * 0.7, u = Math.cos(t), v = Math.sin(t), l = 0.2 + (n % 3) * 0.06, h = 0.2 + (n % 2) * 0.1, q = 0.06; c.sheet(n % 2 ? '#4c7a3a' : '#6a9648', [u * 0.03 - v * q, 0, v * 0.03 + u * q], [u * 0.03 + v * q, 0, v * 0.03 - u * q], [u * l + v * 0.015, h, v * l - u * 0.015], [u * l - v * 0.015, h, v * l + u * 0.015], 0.6, 1.1); }
  for (const [x, z, h, t] of [[0.02, 0, 0.42, '#a86bd8'], [0.14, 0.08, 0.34, '#c08af0'], [-0.13, 0.06, 0.36, '#8f56c8'], [0.03, -0.14, 0.33, '#d2a4ff']]) { c.limb('#4c7a3a', [x * 0.5, 0, z * 0.5], [x, h, z], 0.012, 0.01, 3, { round: false }); c.ball(t, x, h + 0.03, z, 0.055, 0.08, 0.055, { n: 5, m: 3, low: 0.7 }); }
  return c.build();
};
// Grass that bends in the wind, now and then with a flower in it. All blades start white: the ground gives them their colour.
export const tuft = (form) => () => { const c = new Clay(20 + form, { rough: 0.12 }); for (let n = 0; n < 5; n++) { const t = n * 1.3 + form, u = Math.cos(t), v = Math.sin(t), l = 0.05 + (n % 3) * 0.035, h = 0.15 + ((n * 7 + form) % 4) * 0.035, q = 0.016, x = u * 0.05, z = v * 0.05; c.tri('#ffffff', [x - v * q, -0.03, z + u * q], [x + v * q, -0.03, z - u * q], [x + u * l, h, z + v * l], 0.55, 0.55, 1.15); } return c.build(); };
export const FLOWERS = ['#efe8d2', '#e8bf4c', '#d2607a', '#9a7ee0', '#7fa8ea'];
export const flower = (n) => () => { const c = new Clay(30 + n), f = FLOWERS[n]; for (const [x, z, h] of [[0, 0, 0.2], [0.12, 0.07, 0.15], [-0.08, 0.1, 0.17]]) { c.limb('#5a7a37', [x, -0.02, z], [x, h, z], 0.007, 0.006, 3, { round: false }); for (let k = 0; k < 5; k++) { const t = k * 1.2566, u = Math.cos(t), v = Math.sin(t); c.sheet(f, [x, h, z], [x + u * 0.03 - v * 0.02, h + 0.012, z + v * 0.03 + u * 0.02], [x + u * 0.055, h + 0.02, z + v * 0.055], [x + u * 0.03 + v * 0.02, h + 0.012, z + v * 0.03 - u * 0.02]); } c.ball('#d99a2a', x, h + 0.01, z, 0.016, 0.012, 0.016, { n: 5, m: 3 }); } return c.build(); };
export const fern = () => { const c = new Clay(41); for (let n = 0; n < 7; n++) { const t = n * 0.9, u = Math.cos(t), v = Math.sin(t), q = 0.05, l = 0.32; c.sheet('#4a7038', [u * 0.02, 0, v * 0.02], [u * l * 0.5 + v * q, 0.17, v * l * 0.5 - u * q], [u * l, 0.1, v * l], [u * l * 0.5 - v * q, 0.17, v * l * 0.5 + u * q], 0.6, 1.1); } return c.build(); };
export const pebble = () => { const c = new Clay(43); for (const [x, z, r] of [[0, 0, 0.09], [0.14, 0.06, 0.06], [-0.05, 0.13, 0.05]]) c.ball('#ffffff', x, 0.01, z, r, r * 0.62, r * 0.9, { n: 5, m: 3, lump: 0.16, low: 0.5 }); return c.build(); };

export const fish = (pike) => () => { const c = new Clay(50), t = pike ? '#4d6b3a' : '#7d8f9c', l = pike ? 0.34 : 0.22, r = pike ? 0.05 : 0.055; c.turn(0, 0, -1.5708).lathe(t, 0, 0, [[0.004, -l], [r * 0.55, -l * 0.6], [r, 0], [r * 0.8, l * 0.5], [0.004, l]], 6, { low: 1 }); c.m.identity(); c.sheet(mix(t, '#1a1228', 0.2), [-l * 0.85, 0, 0], [-l * 1.35, 0.08, 0.01], [-l * 1.2, 0, 0], [-l * 1.35, -0.08, 0.01]); c.sheet(mix(t, '#1a1228', 0.2), [-l * 0.2, r * 0.8, 0], [-l * 0.35, r * 2, 0], [l * 0.1, r * 1.5, 0], [l * 0.25, r * 0.7, 0]); return c.build(); };

// ---- relics
const OLD = '#8a8580', slab = (c, x, z, w, h, d, turn, lean) => c.with(x, -0.15, z, turn, () => { c.turn(lean, 0, lean * 0.6); c.box(OLD, 0, 0, 0, w, h + 0.15, d, { top: [0.78, 0.8], low: 0.45 }); });
export const RELICS = {
  stones(c) { for (let n = 0; n < 6; n++) { const t = n * 1.047 + 0.3; slab(c, Math.cos(t) * 1.05, Math.sin(t) * 0.95, 0.34, 0.75 + ((n * 5) % 4) * 0.17, 0.2, 1.57 - t, ((n * 3) % 5 - 2) * 0.05); } slab(c, 0.1, 0.05, 0.7, 0.16, 0.45, 0.4, 0); },
  arch(c) { slab(c, -0.62, 0, 0.36, 1.5, 0.34, 0.1, 0.02); slab(c, 0.62, 0, 0.36, 1.45, 0.34, -0.1, -0.03); c.with(0.02, 1.4, 0, 0.03, () => { c.turn(0, 0, -0.03); c.box(OLD, 0, 0, 0, 1.75, 0.28, 0.42, { top: [0.94, 0.9], low: 0.6 }); }); c.ball('#5a7a37', -0.55, 1.5, 0.05, 0.3, 0.14, 0.25, { n: 6, m: 3, lump: 0.2 }); c.ball('#4a6a33', 0.62, 0.7, 0.18, 0.13, 0.4, 0.08, { n: 5, m: 4, lump: 0.2 }); for (const [x, z] of [[0.95, 0.4], [-0.95, 0.35], [-0.3, 0.6]]) c.ball(OLD, x, 0, z, 0.16, 0.12, 0.14, { n: 5, m: 3, lump: 0.2, low: 0.5 }); },
  statue(c) { c.box(OLD, 0, -0.1, 0, 0.8, 0.35, 0.8, { top: [0.86, 0.86], low: 0.5 }); c.lathe('#9a958e', 0, 0, [[0.27, 0.25], [0.2, 0.7], [0.22, 1.0], [0.1, 1.12]], 7, { round: false, low: 0.6 }); c.ball('#9a958e', 0, 1.24, 0, 0.13, 0.15, 0.13, { n: 7, m: 4, round: false }); c.limb('#8f8a83', [0.2, 0.98, 0], [0.3, 0.66, 0.16], 0.06, 0.05, 5, { round: false }); c.box('#8f8a83', 0.28, 0.2, 0.2, 0.05, 0.95, 0.05); c.ball('#5a7a37', -0.2, 0.95, -0.08, 0.16, 0.12, 0.14, { n: 5, m: 3, lump: 0.2 }); },
  bones(c) { for (let n = 0; n < 5; n++) for (const k of [-1, 1]) { const x = -0.55 + n * 0.24, h = 0.5 - Math.abs(n - 1.5) * 0.08; c.limb('#e0d4b4', [x, 0.02, k * 0.06], [x - 0.02, h * 0.75, k * 0.28], 0.026, 0.024, 4); c.limb('#e0d4b4', [x - 0.02, h * 0.75, k * 0.28], [x + 0.02, h, k * 0.1], 0.024, 0.012, 4); } c.limb('#cfc2a0', [-0.7, 0.05, 0], [0.6, 0.07, 0], 0.04, 0.035, 5); c.ball('#e6dbbd', 0.85, 0.14, 0.05, 0.19, 0.14, 0.14, { n: 7, m: 4 }); c.box('#d9cca9', 1.02, 0.02, 0.06, 0.18, 0.1, 0.14); for (const k of [-1, 1]) { c.ball('#241a20', 0.92, 0.18, 0.05 + k * 0.08, 0.035, 0.035, 0.03, { n: 5, m: 3 }); c.limb('#d9cca9', [0.75, 0.22, 0.05 + k * 0.1], [0.62, 0.36, 0.05 + k * 0.32], 0.035, 0.01, 4); } },
  shrooms(c) { for (const [x, z, s] of [[0, 0, 1], [0.34, 0.16, 0.66], [-0.3, 0.2, 0.72], [0.12, 0.42, 0.44], [-0.1, -0.32, 0.5]]) c.with(x, 0, z, x * 5, () => { c.size(s); c.lathe('#d9e0cf', 0, 0, [[0.1, -0.1], [0.07, 0.2], [0.08, 0.46]], 6); c.shine(0.55, () => c.lathe('#3fa694', 0, 0, [[0.05, 0.42], [0.34, 0.4], [0.3, 0.55], [0.16, 0.68], [0.001, 0.72]], 8, { low: 0.7 })); c.shine(1.25, () => { for (let n = 0; n < 5; n++) { const t = n * 1.3; c.ball('#d8fff4', Math.cos(t) * 0.2, 0.6, Math.sin(t) * 0.2, 0.035, 0.02, 0.035, { n: 5, m: 3 }); } }); }); },
  log(c) { c.limb('#5a4231', [-0.8, 0.16, 0.05], [0.72, 0.19, -0.05], 0.2, 0.17, 7, { round: false, low: 0.55, blunt: true }); c.with(0.72, 0.19, -0.05, 0.06, () => { c.turn(0, 0, -1.5708); c.tube('#b98b5a', 0, 0, 0, 0.15, 0.15, 0.02, 7); }); c.limb('#5a4231', [0.1, 0.28, 0], [0.25, 0.62, 0.1], 0.05, 0.02, 4); for (const x of [-0.5, -0.1, 0.35]) c.ball('#5f7f3a', x, 0.33, 0.02, 0.22, 0.07, 0.15, { n: 6, m: 3, lump: 0.2 }); for (const x of [-0.3, 0.1]) c.lathe('#c9893f', x, 0.24, [[0.02, 0.05], [0.09, 0.16], [0.001, 0.2]], 6); },
};
export const relic = (k) => () => { const c = new Clay(k.length * 7, { rough: 0.09 }); RELICS[k](c); return c.build(); };

// Stones laid close for a tile of road, planks for one over water.
export const cobbles = () => { const c = new Clay(61, { rough: 0.05, low: 0.6 }), r = dice(41); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = -0.375 + i * 0.25 + (j % 2) * 0.1 - 0.05 + r(0.03, -0.03), z = -0.375 + j * 0.25 + r(0.02, -0.02), t = ['#8f877b', '#7d766e', '#a1988a', '#6d6768', '#93877c'][Math.floor(r(5))]; c.tube(t, x, -0.05, z, 0.14, 0.108, 0.085 + r(0.02), 5, { turn: r(1), flat: 0.95, ends: [false, true] }); } return c.build(); };
export const bridge = () => { const c = new Clay(62, { low: 0.6 }); for (let i = 0; i < 5; i++) c.box(['#7a563a', '#6a4930', '#875f40', '#704e35', '#7f5a3d'][i], -0.4 + i * 0.2, -0.05, 0, 0.18, 0.06, 1.02); for (const z of [-0.36, 0.36]) { c.box('#4f3524', 0, -0.13, z, 1.02, 0.09, 0.09); for (const x of [-0.36, 0.36]) c.tube('#4a3121', x, -1.3, z, 0.05, 0.05, 1.2, 5); } return c.build(); };
