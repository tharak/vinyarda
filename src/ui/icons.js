// A small picture of every item, drawn from simple shapes on a 32 by 32 grid.
import { ITEMS, METALS } from '../sim/data.js';

const INK = '#1b1014', WOOD = '#b98350', DARK = '#7a4d31', HIDE = '#c98d55', TAN = '#9b6b3a';
const COPPER = ['#d98a45', '#a8622a', '#f0b27a'], IRON = ['#a3adb8', '#6b7581', '#d6dde4'];
const METAL = { copper: COPPER, tin: ['#c9a255', '#8a672a', '#efd592'], iron: IRON, silver: ['#dde7f0', '#8d9dae', '#ffffff'], gold: ['#f2c136', '#ab7815', '#fff0a0'], mithril: ['#6fd3e0', '#2b87a0', '#dcfbff'] };
const GEM = { copper: '#1d9aa8', tin: '#4f9a4e', iron: '#d6402f', silver: '#3f6fd0', gold: '#c4213c', mithril: '#ffffff' };
const P = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const L = (d, c, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const O = (x, y, rx, fill, ry = rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const R = (x, y, w, h, fill, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const many = (list, f) => list.map((a) => f(...a)).join('');

const rock = (ore, a = '#8f8b84', b = '#b9b5ac') => P('M3 25 6 14 14 6 24 10 29 25z', a) + P('M3 25 6 14 14 6 13 17 10 25z', b) + (ore ? many([[10.4, 17.4], [17.6, 11.6], [22.6, 19]], (x, y) => P(`M${x - 4} ${y} ${x} ${y - 5} ${x + 4} ${y} ${x} ${y + 5}z`, ore) + P(`M${x - 4} ${y} ${x} ${y - 5} ${x} ${y + 5}z`, '#ffffff55')) : '');
const fish = (body, belly, long, marks) => (long
  ? P('M2 17Q8 10 21 13L29 9 27 17 29 24 21 20Q8 23 2 17z', body) + P('M4 18Q10 22 21 20 12 18 4 18z', belly) + many([[10], [14], [18]], (x) => L(`M${x} 13.6v3`, marks, 1.5)) + O(6.5, 16, 1, INK)
  : P('M3 16Q9 7 21 14L29 8 27 16 29 24 21 18Q9 25 3 16z', body) + P('M5 17Q11 23 21 18 12 19 5 17z', belly) + many([[12, 13], [16, 14.4], [14, 16.5]], (x, y) => O(x, y, 0.9, marks)) + O(7, 15, 1.1, INK));
const plate = O(16, 24, 14, '#c9d3d6', 5) + O(16, 23, 14, '#ffffff', 5) + O(16, 23, 10, '#e7edec', 3.4);
const steam = L('M11 7q-2-2 0-4M16 6q-2-2 0-4M21 7q-2-2 0-4', '#b6c2bf', 1.6);
const rod = (m) => L('M5 28Q15 18 24 4', DARK, 2.6) + L('M24 4Q29 12 26 21', '#8fa3a6', 1.1) + O(26, 23, 2.6, '#d6402f') + P('M23.4 23h5.2a2.6 2.6 0 0 1-5.2 0z', '#ffffff') + (m ? O(11, 21, 4, m[1]) + O(11, 21, 2.6, m[0]) + O(11, 21, 0.9, m[2]) : '');
const axe = ([c, d, l]) => L('M9 28 20 6', DARK, 3) + P('M15 5 24 3Q31 8 27 18L16 13z', c) + P('M24 3Q31 8 27 18L25 16.5Q27 9 22.6 3.4z', l) + P('M15 5 19 4 20 14.6 16 13z', d);
const pick = ([c, , l]) => L('M9 28 19 9', DARK, 3) + L('M6 11Q19 1 28 17', c, 4) + L('M8 9Q19 2 26 13', l, 1.2);
const knife = ([c, d, l]) => P('M12 17 24 3Q29 8 26 11L17 21z', c) + P('M12 17 24 3 25 5 14 18.6z', l) + L('M12 21 7 27', DARK, 4.6) + L('M11 16 18 22', d, 2.4);
const sword = ([c, d, l]) => P('M11 18 25 3h4v4L14 21z', c) + P('M11 18 25 3h2L12.4 19.4z', l) + L('M8 15 17 24', '#d9a53a', 3) + L('M11 21 6 26', DARK, 3.4) + O(5, 27, 2, d);
// Hides, and what is made of them: the same shapes, each in the colours of its beast.
const pelt = (c, inner, over) => P('M9 3 12 7h8l3-4 6 5-4 5v7l4 5-6 5-4-3h-6l-4 3-6-5 4-5v-7L3 8z', c) + P('M12 11h8l2 3v5l-2 3h-8l-2-3v-5z', inner) + over;
const scales = (x, y, n, rows, c) => many(Array.from({ length: n * rows }, (_, k) => [k % n, Math.floor(k / n)]), (a, b) => L(`M${x + a * 3.6 + (b % 2) * 1.2 - 1.6} ${y + b * 3.6}q1.6 2.6 3.2 0`, c, 1.4));
const coat = (c, fur, trim, over = '') => shirt(c, over + L('M16 9v18', '#00000066', 1.4) + P('M9 5.4l4 3.4h6l4-3.4 3 2.2-5.4 5.4h-9.2L6 7.6z', fur) + L('M8 6.8l1.6 2.6M12 9.6l.8 2.6M16 10v2.8M20 9.6l-.8 2.6M24 6.8l-1.6 2.6', c, 1.2) + R(7, 21, 18, 2.8, '#3a2a1e') + R(14, 20.4, 4, 4, trim, 1));
const rucksack = (c, flap, trim, over = '') => R(6, 1.6, 20, 7, trim, 3.5) + O(26, 5.1, 1.8, '#1b1418', 3.4) + R(3, 8, 26, 21, c, 6) + over + P('M3 14q0-6 6-6h14q6 0 6 6v3q-13 5-26 0z', flap) + L('M10 9v11M22 9v11', '#2a1c14', 2.2) + R(8.4, 18, 3.4, 3.6, GOLD, 0.6) + R(20.2, 18, 3.4, 3.6, GOLD, 0.6) + R(13, 21, 6, 5, flap, 1.4);
const shirt = (c, over) => P('M10 5 13 8h6l3-3 7 5-4 6v12H7V16L3 10z', c) + over;
// A leather bag as it hangs from the shoulder, with a flap and one buckle.
const satchel = `<g transform="rotate(-7 16 16)">${L('M5 15Q5 3 16 3t11 12', DARK, 2.6) + P('M3 13h26q2 8 .6 13.4-.8 2.6-3.6 2.6H6q-2.8 0-3.6-2.6Q1 21 3 13z', '#8a5a30') + P('M3 13q.6-2.4 3.4-2.4h19.2q2.8 0 3.4 2.4.6 4-1.4 7.4-5 2.4-11.6 2.4T4.4 20.4Q2.4 17 3 13z', '#c98d55') + P('M3 13q.6-2.4 3.4-2.4h19.2q2.8 0 3.4 2.4z', '#e8bd88') + R(14, 16, 4, 10, '#5f3d1f', 1) + R(13, 20.8, 6, 3.6, '#ffd97a', 1)}</g>`;
const flower = (x, y, c) => many([[0, -2], [2, 0], [0, 2], [-2, 0]], (a, b) => O(x + a, y + b, 1.9, c)) + O(x, y, 1.3, '#c9862b');

// A tower and what is built on to it: dark stone, lit windows and purple cloth.
const SLATE = ['#8a8490', '#b3adb6', '#9d97a2', '#5c5660'];
const boxOf = (lid, body, band, lock) => P('M4 14q0-8 6-8h12q6 0 6 8z', lid) + R(4, 14, 24, 13, body, 1) + R(4, 13, 24, 3, band) + R(8, 6.4, 3, 20.6, band) + R(21, 6.4, 3, 20.6, band) + R(13.4, 12, 5.2, 7, lock, 1) + O(16, 15.4, 1.1, INK);
const archOf = (inside) => P('M2 29.4V13Q2 2.6 16 2.6T30 13v16.4z', SLATE[0]) + P('M2 29.4V13Q2 2.6 16 2.6q-9.6 1.8-9.6 11.4v15.4z', SLATE[1]) + P('M6 29.4V14.4Q6 6.6 16 6.6t10 7.8v15z', inside);
const flagAt = (x, y) => P(`M${x} ${y}v-5.4l5.4 1.6-5.4 1.8z`, '#6c4a86');
const keepOf = (x, top, foot, a, b) => P(`M${x - a - 0.8} ${foot} ${x - a + 0.8} ${top + 5}h${2 * a - 1.6}L${x + a + 0.8} ${foot}z`, SLATE[0]) + P(`M${x - a - 0.8} ${foot} ${x - a + 0.8} ${top + 5}h${a * 0.7}L${x - a * 0.4} ${foot}z`, SLATE[1]) + R(x - b / 1.35, top + 1.6, b * 1.48, 4.4, SLATE[2]) + [-1, 0, 1].map((k) => R(x + k * b * 0.56 - 1.4, top - 0.8, 2.8, 3, SLATE[2])).join('') + P(`M${x - 2} ${foot}v-3.8q0-2.6 2-2.6t2 2.6v3.8z`, '#2c1f1b') + R(x - 1, top + 9, 2, 3.8, '#ffcf5a', 1) + flagAt(x, top - 0.6);
const stallAt = (x, foot, k) => R(x - 5 * k, foot - 9 * k, 1.4, 9 * k, DARK) + R(x + 3.6 * k, foot - 9 * k, 1.4, 9 * k, DARK) + R(x - 5 * k, foot - 4 * k, 10 * k, 4 * k, WOOD) + P(`M${x - 6.4 * k} ${foot - 8 * k}l1.6-4.4h${9.6 * k}l1.6 4.4z`, '#c3281b') + P(`M${x - 2.2 * k} ${foot - 8 * k}v-4.4h2.4v4.4zM${x + 2.4 * k} ${foot - 8 * k}l-.4-4.4h2l1 4.4z`, '#f3e4b8');
const hutAt = (x, foot, k) => R(x - 4.4 * k, foot - 7 * k, 8.8 * k, 7 * k, '#b98350') + P(`M${x - 5.8 * k} ${foot - 6.4 * k} ${x} ${foot - 13 * k}l${5.8 * k} ${6.6 * k}z`, '#6c4a86') + R(x - 1.3, foot - 4.6 * k, 2.6, 4.6 * k, '#2c1f1b');
const wallOf = (x, w) => many(Array.from({ length: 6 }, (_, k) => [x + (k * (w - 3)) / 5]), (a) => R(a, 17.4, 3, 3.6, SLATE[1])) + R(x, 19.6, w, 9.8, SLATE[0]) + R(x, 19.6, w, 2.2, SLATE[1]) + L(`M${x + 3} 25h3M${x + w - 6} 24h3`, SLATE[3], 1.2);
const gateAt = (x) => R(x - 5, 16.6, 10, 12.8, SLATE[2]) + [-5, -1.4, 2.2].map((d) => R(x + d, 14.8, 2.8, 3, SLATE[2])).join('') + P(`M${x - 3} 29.4v-5q0-3.6 3-3.6t3 3.6v5z`, '#2c1f1b') + L(`M${x - 1} 22v7.4M${x + 1} 22v7.4M${x - 2.6} 25.4h5.2`, '#8d7a5a', 0.9);
const bulkOf = () => R(8.4, 7.6, 15.2, 14, SLATE[0]) + R(8.4, 7.6, 5, 14, SLATE[1]) + many([[8, 5.6], [12.4, 5.6], [16.8, 5.6], [21.2, 5.6]], (x, y) => R(x, y, 2.8, 3, SLATE[2])) + R(11.4, 11, 2, 3.8, '#ffcf5a', 1) + R(18.6, 11, 2, 3.8, '#ffcf5a', 1) + flagAt(16, 6);

const DRAWN = {
  wood: () => R(3, 11, 21, 12, '#8a5a34', 6) + L('M8 15h9M10 19h6', '#6d4527', 1.4) + O(23, 17, 5.6, '#e0be90', 6) + O(23, 17, 3.2, '#c79a63', 3.6) + O(23, 17, 1.2, '#e0be90', 1.4),
  stone: () => rock(),
  copper_ore: () => rock('#f39a45'),
  iron_ore: () => rock('#6fb4de', '#5a5666', '#7d7889'),
  tin_ore: () => rock('#e2dc70', '#6a5d49', '#8d7d63'),
  silver_ore: () => rock('#ffffff', '#56627a', '#7c8aa3'),
  gold_ore: () => rock('#ffd52e', '#5d4334', '#84624c'),
  mithril_ore: () => rock('#5df2ee', '#3a3560', '#5b5588'),
  herb: () => L('M16 29V13M16 23 9 17M16 21l7-6', '#3d7d4a', 2.2) + P('M9 17Q2 16 4 10q6 0 5 7z', '#5a9a4e') + P('M23 15q-1-7 6-8 1 6-6 8z', '#5a9a4e') + flower(16, 9, '#b65fc4'),
  hide: () => P('M9 3 12 7h8l3-4 6 5-4 5v7l4 5-6 5-4-3h-6l-4 3-6-5 4-5v-7L3 8z', HIDE) + P('M12 11h8l2 3v5l-2 3h-8l-2-3v-5z', '#e3b27e'),
  bear_hide: () => pelt('#6f4a31', '#b98d62', L('M12 13l1.4 3M16 12.4v3.4M20 13l-1.4 3M13 18l1 2.4M18.6 18l-1 2.4', '#5b3d28', 1.4)),
  warg_hide: () => pelt('#474049', '#8b8088', L('M10 6l2 3M16 6v3M22 6l-2 3', '#201c22', 2) + L('M12.6 14l2 2-2 2M19.4 14l-2 2 2 2', '#474049', 1.4)),
  troll_hide: () => pelt('#63705a', '#96a284', many([[13, 14, 1.6], [18.6, 16, 2], [14.4, 19, 1.3]], (x, y, r) => O(x, y, r, '#63705a')) + O(8, 10, 2.4, '#5f7a38', 1.6) + O(24.6, 24, 2.6, '#5f7a38', 1.6)),
  dragon_hide: () => pelt('#a8291d', '#e2b25a', scales(11, 12.4, 3, 3, '#a8291d')),
  meat: () => P('M4 18Q3 7 14 6q14-1 14 9 0 9-9 10-3 0-6 2-8 0-9-9z', '#f1d5c0') + P('M7 18Q6 10 14 9q11-1 11 6 0 6-7 7-3 0-5 2-5 0-6-6z', '#cf4b3d') + O(18, 14, 3, '#ffffff', 2.4) + O(18, 14, 1.3, '#e6c9b2', 1),
  trout: () => fish('#6f9db0', '#dbe8ea', false, '#d6603f'),
  pike: () => fish('#4f7d58', '#d5e0b8', true, '#2f5439'),
  plank: () => R(3, 7, 26, 8, '#cf9d66', 1) + R(3, 17, 26, 8, WOOD, 1) + L('M7 11h12M12 21h12', '#8d5f36', 1.3) + many([[5.6, 9], [26.4, 13], [5.6, 19], [26.4, 23]], (x, y) => O(x, y, 0.9, DARK)),
  block: () => P('M4 13 11 7h17l-6 6z', '#eeeae0') + R(4, 13, 18, 13, '#d3cdbf') + P('M22 13 28 7v12l-6 7z', '#aba597') + L('M7 17h6M13 22h6', '#bdb7a8', 1.4),
  leather: () => R(4, 9, 22, 15, '#a9713f', 2) + `<path d="M6.5 11.5h17v10h-17z" fill="none" stroke="#e3b27e" stroke-width="1.3" stroke-dasharray="2.4 1.8"/>` + O(26, 16.5, 3.4, '#8a5a30', 7.5) + O(26, 16.5, 1.5, '#c98d55', 4),
  line: () => R(8, 5, 16, 4, WOOD, 1.5) + R(8, 23, 16, 4, WOOD, 1.5) + R(10, 9, 12, 14, '#eef3f2') + L('M10 12h12M10 15h12M10 18h12M10 21h12', '#9db3b5', 1.2) + L('M22 19q6 1 5 8', '#9db3b5', 1.4),
  bait: () => L('M10 15Q8 6 14 8t7-4', '#e07f76', 3.6) + O(16, 17, 10, '#5f4527', 3) + P('M6 17v8q0 3 10 3t10-3v-8q0 3-10 3T6 17z', '#8d97a3') + L('M9 23.6q7 1.8 14 0', '#c3cad1', 1.4),
  rod: () => rod(null),
  bag: () => satchel,
  pack: () => R(7, 3, 18, 7, '#3d7d57', 3.5) + O(25, 6.5, 1.8, '#2c5c40', 3.5) + R(5, 9, 22, 20, TAN, 5) + R(9, 18, 14, 8, '#7d5229', 2) + L('M11 9v8M21 9v8', '#5f3d1f', 2) + O(16, 21, 1.6, COPPER[0]),
  leather_armor: () => shirt('#8b5a33', L('M16 9v18', '#5f3d1f', 1.6) + `<path d="M10 14v12M22 14v12" stroke="#d3a06a" stroke-width="1.3" stroke-dasharray="2 1.8"/>` + R(7, 21, 18, 2.6, '#5f3d1f')),
  bear_armor: () => coat('#5b3d28', '#8a6242', '#c98d55'),
  warg_armor: () => coat('#474049', '#9a8f98', '#c3281b'),
  troll_armor: () => coat('#63705a', '#a5b08f', '#5f7a38', many([[12, 14], [19.6, 13], [15, 18], [20.6, 19]], (x, y) => O(x, y, 1.5, '#8d9a7c'))),
  dragon_armor: () => coat('#a8291d', '#ffd34a', '#ffd34a', scales(10.4, 11.6, 4, 3, '#5f1216')),
  warg_pack: () => rucksack('#474049', '#6d646c', '#c3281b'),
  troll_pack: () => rucksack('#63705a', '#8d9a7c', '#5f7a38'),
  dragon_pack: () => rucksack('#a8291d', '#7d1c20', '#ffd34a', scales(9, 20, 5, 2, '#d8573a')),
  cooked_meat: () => steam + plate + P('M6 21Q5 11 15 11q12-1 11 6 0 6-9 6-8 1-11-2z', '#8a4326') + L('M11 15l3 5M16 14l3 5M21 14l2 4', '#5c2a15', 1.6),
  stew: () => steam + O(16, 15, 13, '#6d4426', 4.6) + P('M3 15q0 13 13 13t13-13q-4 4.6-13 4.6T3 15z', '#8a5a34') + O(16, 15, 10.4, '#d9822b', 3) + many([[11, 14.6, '#8a4326'], [17, 15.8, '#5a9a4e'], [21, 14.2, '#f0c65a']], (x, y, c) => O(x, y, 1.9, c, 1.2)),
  salve: () => R(7, 11, 18, 17, '#86bfa0', 4) + R(9, 14, 3, 10, '#c4e2d1', 1.5) + R(6, 5, 20, 7, DARK, 2) + P('M16 25q-5-4 0-9 5 5 0 9z', '#ffffff'),
  cooked_trout: () => plate + `<g transform="translate(3 4.5) scale(.82)">${fish('#b9743a', '#e3b27e', false, '#7a4524')}</g>`,
  smoked_pike: () => L('M9 8q-3-2 0-5M17 7q-3-2 0-5', '#aab5b2', 1.6) + plate + `<g transform="translate(2 4.5) scale(.88)">${fish('#8a4b24', '#d79b5a', true, '#4f2811')}</g>`,
  flower_crown: () => `<ellipse cx="16" cy="18" rx="12" ry="7" fill="none" stroke="#4a7a3f" stroke-width="3"/>` + flower(5, 16, '#f08bb4') + flower(11, 23.4, '#fff3d0') + flower(20, 24, '#b86bd6') + flower(27, 17, '#f08bb4') + flower(16, 11, '#ffd23f'),
  feathered_cap: () => P('M5 22Q7 8 18 9q9 1 10 13z', '#3c8264') + O(16, 22.6, 14, '#2f6b52', 3.4) + L('M11 17Q9 6 19 2', '#ffffff', 3.4) + L('M11 17Q10 8 17 4', '#c9d3d6', 1),
  carved_mask: () => P('M7 6q9-5 18 0 2 14-9 23Q5 20 7 6z', '#c6935c') + P('M16 3.6q5 0 9 2.4 2 14-9 23z', '#a9743f') + P('M10 12q3-3 5 1-3 2-5-1zM22 12q-3-3-5 1 3 2 5-1z', INK) + L('M13 22q3 2 6 0', INK, 2) + L('M16 13v5M9 17l3 1.4M23 17l-3 1.4', '#c93a29', 1.8),
  antlered_hood: () => L('M10 13Q4 9 5 2M6 8 2 6M22 13q6-4 5-11M26 8l4-2', '#e2d3b4', 2.4) + P('M6 28Q4 10 16 9q12 1 10 19z', '#7d5229') + P('M10 28q-1-12 6-13 7 1 6 13z', '#3a2a20') + L('M8 24q0-10 8-12 8 2 8 12', '#c98d55', 1.4),
};
const crown = ([c, d, l], gem) => P('M4 25 3 9l7 7 6-10 6 10 7-7-1 16z', c) + P('M4 25 3 9l7 7 6-10v19z', l) + R(4, 22, 24, 5, d, 1) + many([[3, 8], [16, 5.4], [29, 8]], (x, y) => O(x, y, 2, l)) + many([[10], [16], [22]], (x) => O(x, 24.5, 1.6, gem));
const ring = ([c, d, l], gem) => `<ellipse cx="16" cy="20.5" rx="9" ry="8.4" fill="none" stroke="${d}" stroke-width="5"/><ellipse cx="16" cy="20" rx="9" ry="8.4" fill="none" stroke="${c}" stroke-width="3.4"/>` + L('M8.4 16.4Q10 13.4 12.6 12.4', l, 1.8) + P('M10.6 6.6 13.4 3h5.2l2.8 3.6L16 13z', gem) + P('M10.6 6.6 13.4 3 16 6.6 16 13z', '#ffffff66') + L('M10.6 6.6 16 13l5.4-6.4', d, 1.2);
const mail = ([c, , l]) => shirt(c, many([[12], [15.4], [18.8], [22.2], [25.6]], (y) => `<path d="M8 ${y}h16" stroke="${l}" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="0.1 3"/>`) + L('M13 8q3 3 6 0', '#d9a53a', 1.8));
const FORMS = { axe, pick, knife, sword, rod, mail, ring, crown };
for (const m of Object.keys(METALS)) for (const [k, f] of Object.entries(FORMS)) DRAWN[`${m}_${k}`] = () => f(METAL[m], GEM[m]);
// Signs for places and for the buttons on the map.
const GOLD = '#d9a83c', SHINE = '#ffe08a', RED = '#c93a29';
const SIGNS = {
  coins: () => O(20, 23, 9, '#a06c1c', 4.6) + O(20, 20.5, 9, GOLD, 4.6) + O(12, 16, 9, '#a06c1c', 4.6) + O(12, 13.5, 9, GOLD, 4.6) + O(12, 13, 5.6, SHINE, 2.6) + L('M13.5 21q3 3 6 3', SHINE, 1.4),
  scroll: () => P('M8 5h17q-3 3-2 7l2 15H11Q9 13 8 5z', '#ead7a4') + O(8, 7, 3, '#c9ac6c') + O(25, 26, 3, '#c9ac6c') + L('M13 11h7M13.6 15h7M14.2 19h5', '#7a5a35', 1.6) + O(19, 24, 3, '#a92a1f'),
  hammer: () => L('M8 28 19 11', DARK, 3.6) + P('M12 7 18 2l11 9-5 6z', IRON[1]) + P('M12 7 18 2l3 2.4-6 5z', IRON[2]),
  castle: () => P('M4 28V9h4v3h3V9h3V4h4v5h3v3h3V9h4v19z', '#a7a3a6') + P('M4 28V9h4v3h3v16z', '#c9c5c4') + P('M13 28v-6q0-4 3-4t3 4v6z', '#3a2a20') + P('M16 4V1l6 1.6L16 4z', '#c3281b'),
  map: () => P('M3 8l8-3 9 3 9-3v19l-9 3-9-3-8 3z', '#ead7a4') + P('M11 5l9 3v19l-9-3z', '#d2b77c') + L('M6 21q4-7 9-3t9-7', '#a92a1f', 1.8) + L('M22 9l4 4M26 9l-4 4', '#a92a1f', 1.8),
  sack: () => P('M12 9Q3 17 5 25q1 3 11 3t11-3Q29 17 20 9z', '#b08a55') + P('M12 9Q3 17 5 25q1 3 7 3-5-9 2-19z', '#d0ac74') + L('M11 9h10', '#6b1711', 2.6) + P('M12 8 9 3l7 2 7-2-3 5z', '#d0ac74'),
  satchel: () => satchel,
  // The chests you can have, from a plain box to a hall full of gold.
  chest1: () => boxOf('#8a5a34', '#734626', '#4f3019', '#b9b5ac'),
  chest2: () => boxOf('#8a5a34', '#734626', '#aab4b9', SHINE),
  chest3: () => R(3.4, 8, 25.2, 19.6, '#56636c', 1.6) + R(3.4, 8, 25.2, 5.6, '#7d8c95', 1.6) + many([[6, 11], [26, 11], [6, 24.6], [26, 24.6], [16, 24.6]], (x, y) => O(x, y, 1.2, '#c3ccd0')) + L('M11 8q0-4 5-4t5 4', '#3f4a52', 2) + R(12.6, 13.6, 6.8, 7.4, GOLD, 1) + O(16, 16.6, 1.4, INK) + L('M16 17v2', INK, 1.4),
  chest4: () => boxOf('#7d8c95', '#56636c', GOLD, SHINE) + many([[6, 23], [14.4, 23], [19, 23], [26, 23]], (x, y) => O(x, y, 1, '#c3ccd0')),
  chest5: () => archOf('#3a271b') + R(6.6, 14.6, 18.8, 1.8, WOOD) + many([[9.6, 12.4], [14, 12.4], [21, 12.2]], (x, y) => R(x - 1.8, y - 2.2, 3.8, 4.4, '#c9a06a', 1)) + O(11.6, 24.6, 3.9, '#8a5a34', 4.4) + L('M7.9 23h7.4M7.9 26.4h7.4', '#aab4b9', 1) + P('M17 29q-1.4-7 2.6-8.4-1-1.8 1.4-1.8t1.4 1.8q4 1.6 2.6 8.4z', '#d3b27a'),
  chest6: () => R(2, 3, 28, 26.4, SLATE[0], 1) + R(2, 3, 28, 3, SLATE[1]) + O(16, 17, 11, '#3f4a52') + O(16, 17, 9.6, '#7d8c95') + O(16, 17, 6.4, '#56636c') + L('M16 11.6v10.8M10.6 17h10.8', GOLD, 2) + O(16, 17, 2.4, SHINE) + many([[7.8, 12.4], [7.8, 21.6], [24.2, 12.4], [24.2, 21.6]], (x, y) => O(x, y, 1.1, '#c3ccd0')),
  chest7: () => archOf('#2c1f1b') + P('M6 29.4q1-6.4 5-7.6 2-5.6 5.4-5.6 3.2 0 5 5.6 4 1.2 4.8 7.6z', GOLD) + P('M9 27q1.6-4 4-4.4 1.6-4 3.6-4-1 5-7.6 8.4z', SHINE) + many([[12, 25.6], [18.6, 21.4], [21.6, 26.4], [16, 28]], (x, y) => O(x, y, 1.7, SHINE, 1.1)) + P('M17.6 12.4l2.4 2.6-2.4 3-2.4-3z', '#4aa3c7') + L('M10 22.6v-6.6', '#c3ccd0', 1.6) + L('M8 17.6h4', GOLD, 1.6),
  chest: () => P('M4 14q0-8 6-8h12q6 0 6 8z', '#8a5a34') + R(4, 14, 24, 13, '#734626', 1) + R(4, 13, 24, 3, GOLD) + R(8, 6.4, 3, 20.6, GOLD) + R(21, 6.4, 3, 20.6, GOLD) + R(13.4, 12, 5.2, 7, SHINE, 1) + O(16, 15.4, 1.1, INK),
  skull: () => L('M7 12Q1 10 3 3M25 12q6-2 4-9', '#c9b27a', 3) + P('M6 13Q6 5 16 5t10 8q0 5-4 7v6H10v-6q-4-2-4-7z', '#e2d3b4') + O(12, 14, 2.8, INK) + O(20, 14, 2.8, INK) + P('M16 17l1.6 3.4h-3.2z', INK) + L('M13.4 23v3M16 23v3M18.6 23v3', INK, 1.2),
  helm: () => P('M16 2q4 2 3 6-3-2-6 0-1-4 3-6z', '#c3281b') + P('M6 27V15Q6 6 16 6t10 9v12l-6 2V19h-8v10z', IRON[1]) + P('M6 27V15Q6 6 16 6v4Q10 12 10 19v9z', IRON[2]) + R(6, 14.6, 20, 3, GOLD) + R(14.6, 7, 2.8, 14, GOLD),
  hand: () => P('M9 29q-2-5-5-9-1-3 2-3l4 3V7q0-2 2-2t2 2V4.6q0-2 2-2t2 2V7q0-2 2-2t2 2v3q0-2 2-2t2 2v11q0 5-3 8z', '#e0b48a') + L('M14 8v7M18 8v7M22 10v5', '#a97750', 1.2),
  fast: () => P('M4 6l11 10L4 26z', GOLD) + P('M16 6l11 10-11 10z', GOLD) + P('M4 6l11 10H4zM16 6l11 10H16z', SHINE),
  // for what a word would say
  arrow: () => P('M4 12.5h13V7l12 9-12 9v-5.5H4z', GOLD) + P('M4 12.5h13V7l12 9H4z', SHINE),
  ban: () => L('M16 5.5a10.5 10.5 0 1 0 .1 0zM8.8 8.8l14.4 14.4', RED, 4),
  check: () => L('M5 17l7.5 7.5L27 8', '#7fd06a', 5),
  cross: () => L('M8 8l16 16M24 8 8 24', '#e0503c', 5),
  up: () => P('M16 3l12 13h-6.5v12h-11V16H4z', '#2f9c90') + P('M16 3 4 16h6.5v12H16z', '#7fe0cf'),
  into: () => R(4, 19, 24, 10, '#8a5a34', 1.5) + R(4, 19, 24, 3, GOLD) + P('M12.6 2h6.8v8h5L16 18.6 7.6 10h5z', '#7fe0cf'),
  out: () => R(4, 19, 24, 10, '#8a5a34', 1.5) + R(4, 19, 24, 3, GOLD) + P('M12.6 17.6h6.8v-7h5L16 2 7.6 10.6h5z', '#ffb27a'),
  heart: () => P('M16 28Q3 19 4 11q2-7 8-5 3 1 4 4 1-3 4-4 6-2 8 5 1 8-12 17z', RED) + O(10.5, 11, 2.6, '#ff9a86', 2),
  swords: () => [1, -1].map((k) => `<g transform="translate(16 0) scale(${k} 1)">${P('M-13 2l6 1.6L8 19.4 5 22.4-11.4 8z', IRON[k > 0 ? 0 : 2]) + L('M2.6 24.6l8-8', GOLD, 3) + L('M7 21l5.4 6', DARK, 3.4)}</g>`).join(''),
  shield: () => P('M16 2l12 4q1 16-12 24Q3 22 4 6z', '#1d7a6f') + P('M16 2 4 6q-1 16 12 24z', '#46b3a4') + L('M16 8v14M10 13h12', SHINE, 2.6),
  boot: () => P('M9 3h10v13l8 4q3 2 2 7H8q-1-6 1-10z', '#8a5a34') + P('M9 3h5v14l-3 8H8q-1-6 1-8z', '#b98350') + R(8, 25, 21, 3, DARK, 1) + R(8, 3, 12, 3, TAN, 1),
  house: () => R(6, 14, 20, 14, '#e2c793') + P('M2 16 16 4l14 12-2 2H4z', RED) + P('M2 16 16 4v5L5 18z', '#e0685a') + P('M13 28v-7q0-3 3-3t3 3v7z', '#5a3a24') + R(21, 19, 3, 4, '#8fc7d6'),
  tower: () => P('M10 29 11.4 12h9.2L22 29z', '#8a8490') + P('M10 29 11.4 12h3.4L14 29z', '#b3adb6') + P('M8.6 12.6V6.4h2.9v2.4h2.7V6.4h3.6v2.4h2.7V6.4h2.9v6.2z', '#9d97a2') + P('M13.8 29v-4q0-2.8 2.2-2.8t2.2 2.8v4z', '#2c1f1b') + R(15, 15, 2, 4.2, '#ffcf5a', 1) + L('M6 29.4h20', '#5c5660', 2) + P('M16 6V.8l6 1.8-6 1.8z', '#6c4a86'),
  stage0: () => P('M9.4 29 11 16l2.2-2.6 1.6 3.4 1.8-5.4 2 4.6 1.8-1.4L22.6 29z', SLATE[0]) + P('M9.4 29 11 16l2.2-2.6 1.6 3.4L14 29z', SLATE[1]) + P('M13.8 29v-3.6q0-2.8 2.2-2.8t2.2 2.8V29z', '#2c1f1b') + P('M1.6 29l1.8-3.6 3.4-.8L8.4 29zM23.6 29l1.4-4.2 3.6.6L31 29z', SLATE[2]) + L('M21 21q3-1 2.4-5M21.6 25q4 0 4-4', '#5a7d3c', 1.8),
  stage1: () => keepOf(16, 6, 29, 5.4, 8.6) + L('M6 29.4h20', SLATE[3], 2),
  stage2: () => keepOf(11, 6, 29, 5, 8) + stallAt(23.4, 29, 1) + L('M2 29.4h28', SLATE[3], 2),
  stage3: () => keepOf(16, 4, 29, 4.6, 7.2) + hutAt(6.4, 29, 1) + stallAt(26, 29, 0.86) + L('M1 29.4h30', SLATE[3], 2),
  stage4: () => keepOf(16, 2.6, 24, 4.6, 7.2) + wallOf(2, 28) + gateAt(16),
  stage5: () => bulkOf() + wallOf(2, 28) + gateAt(16),
  stage6: () => bulkOf() + wallOf(4, 24) + [4.6, 27.4].map((x) => R(x - 3.4, 14, 6.8, 15, SLATE[0]) + R(x - 3.4, 14, 2.6, 15, SLATE[1]) + P(`M${x - 4.6} 14.6 ${x} 5l4.6 9.6z`, '#6c4a86') + P(`M${x - 4.6} 14.6 ${x} 5v9.6z`, '#8d68aa') + R(x - 0.8, 18, 1.6, 3.4, '#ffcf5a', 0.8)).join('') + gateAt(16),
  ruin: () => P('M4 28V13l4-3 2 5 3-2v5l5-4 2 5 4-8 4 4v13z', '#8a8078') + P('M4 28V13l4-3 2 5v13z', '#aaa198') + P('M13 28v-4q0-3 3-3t3 3v4z', '#3a2a20') + L('M25 11q1-5-2-7M25 8q2-1 3-4', '#5a7d3c', 1.8),
  clock: () => O(16, 16, 13, GOLD) + O(16, 16, 10.4, '#f3e4b8') + L('M16 9v7l5 3', INK, 2.4),
  person: () => P('M4 29q0-12 12-12t12 12z', '#4d8f86') + P('M4 29q0-12 12-12v12z', '#6fb0a5') + O(16, 10, 6.6, '#e0b48a') + P('M9.4 9.4Q9 2 16 2t6.6 7.4Q19 5.6 9.4 9.4z', '#6b4326'),
  people: () => P('M15 27q0-10 8-10t8 10z', '#a97750') + O(23, 11, 4.8, '#c99a6e') + P('M1 29q0-12 10-12t10 12z', '#4d8f86') + O(11, 11, 6, '#e0b48a') + P('M5 10.4Q5 4 11 4t6 6.4Q14 7 5 10.4z', '#6b4326'),
  again: () => L('M24.6 11A10.4 10.4 0 1 0 26.4 18', GOLD, 4) + P('M17.6 12.6 28.6 13 27 2.6z', SHINE),
  road: () => P('M12 29q-7-6 2-12t3-14h8q4 9-4 15t2 11z', '#7a5a38') + many([[14, 26, 3.2], [20, 24.5, 2.8], [13.5, 20.5, 2.8], [19, 18.4, 2.8], [17, 14, 2.6], [22, 12.4, 2.4], [20.4, 7.6, 2.4], [22.6, 4.6, 1.8]], (x, y, r) => O(x, y, r, '#b9b5ac', r * 0.75)),
  sun: () => L('M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M26 6l-3 3M9 23l-3 3', GOLD, 2.6) + O(16, 16, 7.6, GOLD) + O(14.6, 14.4, 4.8, SHINE),
  moon: () => P('M20 3Q8 5 8 16t13 12Q9 32 4 21 1 7 13 3q4-1 7 0z', '#c6d4ee') + P('M13 3Q1 7 4 21q-1-11 9-18z', '#ffffff') + O(23, 10, 1.6, SHINE) + O(26, 18, 1.1, SHINE),
  tag: () => P('M4 5l12-1 13 14-11 11L4 16z', '#ead7a4') + P('M4 5l12-1L4 16z', '#fff3cc') + O(9.4, 9.6, 2.2, INK) + O(17, 17.4, 4.6, GOLD) + O(16.6, 17, 2.4, SHINE),
  basket: () => L('M7 14Q8 3 16 3t9 11', DARK, 2.6) + P('M3 13h26l-4 15H7z', WOOD) + L('M5 18h22M6 23h20M12 14l1.6 13M20 14l-1.6 13', DARK, 1.6) + R(2, 12, 28, 3.6, TAN, 1.6),
  book: () => P('M3 7q7-3 13 1 6-4 13-1v19q-7-2-13 1-6-3-13-1z', '#8f1d15') + P('M5 7q6-2 10.6 1.4V25Q11 22.6 5 24zM27 7q-6-2-10.6 1.4V25Q21 22.6 27 24z', '#f3e4b8') + L('M7.4 12h5M7.4 16h5M19.6 12h5M19.6 16h5', '#7a5a35', 1.4),
  quill: () => P('M5 14h17v15H5z', '#ead7a4') + L('M8.4 19h7M8.4 23h10', '#7a5a35', 1.6) + P('M29 2Q16 5 14 19q9-1 13-10z', IRON[2]) + L('M29 2Q19 8 12.6 23', IRON[1], 1.6),
  star: () => P('M16 2l4.4 9.4L30 13l-7 7 1.6 10L16 25l-8.6 5L9 20l-7-7 9.6-1.6z', GOLD) + P('M16 2l4.4 9.4L16 16 11.6 11.4zM16 16 2 13l7 7z', SHINE),
  pin: () => O(16, 28, 7, '#0005', 2.4) + P('M16 28Q5 16 6 11 7 3 16 3t10 8q1 5-10 17z', RED) + P('M16 28Q5 16 6 11 7 3 16 3z', '#e0685a') + O(16, 11.6, 4, '#ffeec2'),
  ring: () => O(16, 17, 14, '#17655f', 10.6) + O(16, 17, 11.4, '#46b3a4', 8.4) + O(16, 17, 8.6, '#7ea34e', 6) + R(14, 10, 4, 9, '#c9c5c4') + P('M12 11 16 5l4 6z', RED),
  anvil: () => P('M1 15h21q6 0 7 3-6 1-9 5h-3v2l5 5H8l5-5v-2Q5 22 1 15z', IRON[1]) + P('M1 15h21q6 0 7 3H4z', IRON[2]) + L('M14 9 27 4', DARK, 3) + P('M7 5l7-3 4 8-7 3z', GOLD) + P('M7 5l7-3 1.4 3-7 3z', SHINE),
  dice: () => R(5, 5, 22, 22, '#f3e4b8', 4) + many([[10.6, 10.6], [21.4, 10.6], [16, 16], [10.6, 21.4], [21.4, 21.4]], (x, y) => O(x, y, 2.3, '#8f1d15')),
  ask: () => O(16, 16, 13.4, '#1d7a6f') + L('M11.4 12.4q0-5 4.8-5t4.6 4.4q0 3-4.6 5v2.4', '#fff3cc', 3.2) + O(16.1, 24, 2, '#fff3cc'),
  eye: () => P('M2 16Q9 6 16 6t14 10q-7 10-14 10T2 16z', '#fff3cc') + O(16, 16, 6.4, '#1d7a6f') + O(16, 16, 3, INK) + O(14.2, 14, 1.4, '#ffffff'),
  water: () => many([[9, '#8fd0e0'], [16, '#4d9dbb'], [23, '#2f7596']], (y, c) => L(`M3 ${y}q3.2-4 6.5 0t6.5 0 6.5 0 6.5 0`, c, 3.6)),
  tree: () => R(14, 20, 4, 10, DARK) + O(16, 12, 11, '#3d6b35', 10) + O(12.6, 9.4, 6.4, '#6d9a4a', 5.6) + O(20, 15, 5, '#2c5636', 4.4),
  goods: () => P('M3 6q5 2 9-1 4 3 9 1-1 6 1 10-5 0-6 5-3-2-6 0-1-5-7-5 2-5 0-10z', HIDE) + P('M11 28l2-9 6-5 8 3 4 7-2 4z', '#6e6a70') + P('M13 19l6-5 8 3-7 4z', '#94909a') + P('M16 23l3-2 2 3-3 2z', COPPER[1]) + P('M23 21l3-1 2 3-3 1z', COPPER[2]),
  wolf: () => P('M4 3l8 6h8l8-6-1 13-6 9-5 4-5-4-6-9z', '#7f8a96') + P('M4 3l8 6h4v20l-5-4-6-9z', '#a3aeb9') + P('M11 17l5 3 5-3-2 8-3 3-3-3z', '#e6ebf0') + P('M8.4 13.6l5 1.6-3.4 1.6zM23.6 13.6l-5 1.6 3.4 1.6z', SHINE) + O(16, 25, 2, INK, 1.6),
  boar: () => P('M5 5l7 4h8l7-4-1 11-4 10H10L6 16z', '#7a5138') + P('M5 5l7 4h4v17h-6L6 16z', '#97694a') + O(16, 23, 5.6, '#d29a86', 4.4) + O(14, 23, 1.2, INK) + O(18, 23, 1.2, INK) + L('M8.6 24q-1.6-3 0-6M23.4 24q1.6-3 0-6', '#fff3cc', 2.4) + O(11.6, 14.6, 1.4, INK) + O(20.4, 14.6, 1.4, INK),
  deer: () => L('M11 11Q4 9 5 2M7 7 2 5M21 11q7-2 6-9M25 7l5-2', '#e2d3b4', 2.4) + P('M7 12l5-1h8l5 1-4 4-2 11q-3 4-6 0l-2-11z', '#a9743f') + P('M7 12l5-1h4v18q-2 0-3-2l-2-11z', '#c6935c') + O(12.6, 17, 1.3, INK) + O(19.4, 17, 1.3, INK) + O(16, 26.6, 2.4, INK, 1.8),
  horse: () => P('M8 30Q7 17 14 9l1-6 4 4q8 4 10 13l-4 4q-4-1-6-4 0 5 3 10z', '#9b5f35') + P('M8 30Q5 15 15 3l1 5Q9 17 12 30z', '#4a2c1a') + O(20.6, 12.4, 1.4, INK),
  courser: () => P('M8 30Q7 17 14 9l1-6 4 4q8 4 10 13l-4 4q-4-1-6-4 0 5 3 10z', '#eee7dc') + P('M8 30Q5 15 15 3l1 5Q9 17 12 30z', GOLD) + O(20.6, 12.4, 1.4, INK),
  bear: () => O(6.6, 8, 4.6, '#5b3d28') + O(25.4, 8, 4.6, '#5b3d28') + O(6.6, 8.4, 2.2, '#a87e58') + O(25.4, 8.4, 2.2, '#a87e58') + O(16, 16.6, 12, '#6f4c33', 11.4) + O(12.6, 11.6, 5.6, '#8a6242', 4) + O(16, 21.4, 6.4, '#c39a70', 5) + O(16, 18.8, 2.6, INK, 1.9) + L('M16 20.6v2.2M13 24q3 1.8 6 0', INK, 1.6) + O(10.8, 14.6, 1.5, INK) + O(21.2, 14.6, 1.5, INK),
  warg: () => P('M3 1l8 7h10l8-7-1 14-6 9-6 6-6-6-6-9z', '#38302f') + P('M3 1l8 7h5v22l-6-6-6-9z', '#5a4c49') + P('M10 17l6 3 6-3-2 9-4 4-4-4z', '#8a6a58') + P('M7.6 12.4l6 2.4-3.8 2zM24.4 12.4l-6 2.4 3.8 2z', '#ff5a2c') + O(16, 21.4, 2.4, INK, 1.7) + P('M11.4 24l1.6 4.4 1.6-3.6h2.8l1.6 3.6 1.6-4.4z', '#fff3cc'),
  ...faces(),
};
// A face for each race, the eyes and the mouth always in the same place, and the four moods it can be in.
function faces() {
  const eyes = (c, d = '#fff3cc') => O(12.4, 16.8, 1.9, d) + O(19.6, 16.8, 1.9, d) + O(12.6, 16.9, 1, c) + O(19.4, 16.9, 1, c);
  const HEADS = {
    goblin: ['#2f4a1c', P('M7 12-0 7l5 11zM25 12l7-5-5 11z', '#5f8a3a') + O(16, 17, 10.6, '#7fae4b', 11) + O(13, 12.6, 5, '#9ccb64', 4) + eyes(INK) + P('M16 17l2 3.6h-4z', '#5f8a3a')],
    kobold: ['#5b2412', L('M8 9Q3 6 4 1M24 9q5-3 4-8', '#e6d3a4', 3) + P('M6 14 0 13l5 7zM26 14l6-1-5 7z', '#8a3f24') + P('M16 5Q27 6 26 17q-3 5-5 10l-5 3-5-3Q9 22 6 17 5 6 16 5z', '#b85c34') + P('M12 19h8l1 7-5 3-5-3z', '#e6b57e') + O(14, 21.4, 0.7, INK) + O(18, 21.4, 0.7, INK) + P('M14 5l2-5 2 5z', '#efe3c4') + O(16, 1.4, 1.5, '#ffb03c', 1.9) + eyes(INK, '#ffd94a')],
    skeleton: ['#8a7a58', P('M5 14Q5 3 16 3t11 11q0 5-3 7v4l-3 1v3H11v-3l-3-1v-4q-3-2-3-7z', '#e4d8b2') + P('M5 14Q5 3 16 3 9 6 9 14t2 15l-0-3-3-1v-4q-3-2-3-7z', '#fff6dc') + O(12, 16, 3.4, INK, 3.2) + O(20, 16, 3.4, INK, 3.2) + O(12.2, 16.6, 1.4, '#7fe8d8') + O(19.8, 16.6, 1.4, '#7fe8d8') + P('M16 18.6l1.6 3h-3.2z', INK)],
    orc: ['#2c3a1c', P('M6 14 1 11l4 9zM26 14l5-3-4 9z', '#5a6b3c') + O(16, 18, 10.8, '#77895a', 10.8) + P('M9 23h14l-2 6H11z', '#66784a') + P('M5 13Q5 3 16 3t11 10q-11-4-22 0z', '#8b97a3') + P('M14.6 1h2.8v10h-2.8z', '#c9d2da') + eyes('#8c1f19', '#ffcf8a') + O(16, 20.4, 2, '#5a6b3c', 1.5) + P('M10 26l1-5.4 2 4.4zM22 26l-1-5.4-2 4.4z', '#fff3cc')],
    troll: ['#3a4234', P('M5 15 0 14l4 6zM27 15l5-1-4 6z', '#5f6b56') + O(16, 18, 11.6, '#7f8a72', 11.6) + P('M5 12Q6 2 12 5q4-5 8-0 6-2 7 7-5-3-11-2T5 12z', '#5f7a38') + eyes(INK, '#ffd24a') + P('M13 17q3-3 6 0l1.6 4.4q-4.6 2.6-9.2 0z', '#667059') + O(14.4, 21, 0.8, INK) + O(17.6, 21, 0.8, INK) + P('M10.6 26.6l1-4 2 3.4zM21.4 26.6l-1-4-2 3.4z', '#fff3cc')],
    dragon: ['#3f0c0e', L('M10 8Q4 7 2 0M22 8q6-1 8-8', '#e6d3a4', 3.4) + P('M5 13 0 15l5 4zM27 13l5 2-5 4z', '#7d1c20') + P('M16 5q11 0 10 11-2 5-5 8l-1 5q-4 2-8 0l-1-5q-3-3-5-8Q5 5 16 5z', '#b8321f') + P('M13 5l3-4 3 4-1.4 12h-3.2z', '#7d1c20') + P('M12 21h8l-.6 7q-3.4 1.6-6.8 0z', '#d8573a') + O(14, 24.4, 0.9, INK) + O(18, 24.4, 0.9, INK) + eyes(INK, '#ffd23f')],
  };
  const MOODS = { '': ['M10.4 14.6l4 1.4M21.6 14.6l-4 1.4', L('M12 25q4 1.8 8 0', INK, 1.7)], _mad: ['M9.6 12.6l5 2.6M22.4 12.6l-5 2.6', P('M10.6 23h10.8l-2 5h-6.8z', '#5b1410') + P('M12 23l1.4 3 1.4-3zM17.2 23l1.4 3 1.4-3z', '#fff3cc')], _afraid: ['M10 12.6l3.4-2M22 12.6l-3.4-2', O(16, 25, 2.6, '#5b1410', 2) + P('M26 5q4 5 0 7-4-2 0-7z', '#8fd0e0')], _glad: ['M10 13.4q1.6-2 3.4 0M18.6 13.4q1.8-2 3.4 0', L('M11 23.4q5 5 10 0', INK, 2)] };
  return Object.fromEntries(Object.entries(HEADS).flatMap(([k, [brow, head]]) => Object.entries(MOODS).map(([m, [line, mouth]]) => [k + m, () => head + L(line, brow, 2) + mouth])));
}
export const drawn = (id) => id in DRAWN || id in SIGNS;

const kept = {};
// Every icon is drawn twice: first dark and a little wider, which gives it an outline.
const lined = (s) => `<g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round">${s.replace(/stroke="#\w+" stroke-width="([\d.]+)"/g, (_, w) => `stroke="${INK}" stroke-width="${+w + 2.2}"`)}</g>${s}`;
export function icon(id, size = 32, cls = 'item') {
  const inner = (kept[id] ??= lined((DRAWN[id] ?? SIGNS[id])?.() ?? O(16, 16, 11, '#c9b27a')) + (DRAWN[id] || SIGNS[id] ? '' : `<text x="16" y="21" text-anchor="middle" font-size="14" font-weight="700" fill="${INK}">${ITEMS[id].name[0]}</text>`));
  return `<svg class="${cls}" viewBox="-0.5 -0.5 33 33" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>`;
}
export const sign = (id, size = 32) => icon(id, size, 'sign');   // without a slot around it
// The same picture for a canvas: null until the browser has read it.
const stamps = new Map();
export function stamp(id, px) {
  const key = `${id} ${px}`;
  if (!stamps.has(key)) {
    stamps.set(key, null);
    const o = new Image();
    o.onload = () => { const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(o, 0, 0, px, px); stamps.set(key, c); };
    o.src = `data:image/svg+xml,${encodeURIComponent(icon(id, px).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
  }
  return stamps.get(key);
}
