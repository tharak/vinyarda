// A small picture of every item, drawn from simple shapes on a 32 by 32 grid.
import { ITEMS } from '../sim/data.js';

const INK = '#1b1014', WOOD = '#b98350', DARK = '#7a4d31', HIDE = '#c98d55', TAN = '#9b6b3a';
const COPPER = ['#d98a45', '#a8622a', '#f0b27a'], IRON = ['#b9c2cc', '#7f8a96', '#e6ebf0'];
const P = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const L = (d, c, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const O = (x, y, rx, fill, ry = rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const R = (x, y, w, h, fill, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const many = (list, f) => list.map((a) => f(...a)).join('');

const rock = (ore, a = '#8f8b84', b = '#b9b5ac') => P('M3 25 6 14 14 6 24 10 29 25z', a) + P('M3 25 6 14 14 6 13 17 10 25z', b) + (ore ? many([[10, 15], [18, 12], [22, 20], [15, 21]], (x, y) => P(`M${x - 3} ${y} ${x} ${y - 3.4} ${x + 3} ${y} ${x} ${y + 3.4}z`, ore)) : '');
const bar = ([c, d, l]) => P('M5 24 10 13h13l5 11z', c) + P('M10 13 12 9h11l0 4z', l) + P('M23 13V9l5 15z', d) + L('M12 17h8', l, 1.6);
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
const shirt = (c, over) => P('M10 5 13 8h6l3-3 7 5-4 6v12H7V16L3 10z', c) + over;
const flower = (x, y, c) => many([[0, -2], [2, 0], [0, 2], [-2, 0]], (a, b) => O(x + a, y + b, 1.9, c)) + O(x, y, 1.3, '#c9862b');

const DRAWN = {
  wood: () => R(3, 11, 21, 12, '#8a5a34', 6) + L('M8 15h9M10 19h6', '#6d4527', 1.4) + O(23, 17, 5.6, '#e0be90', 6) + O(23, 17, 3.2, '#c79a63', 3.6) + O(23, 17, 1.2, '#e0be90', 1.4),
  stone: () => rock(),
  copper_ore: () => rock('#f39a45'),
  iron_ore: () => rock('#a9d6ee', '#5a5666', '#7d7889'),
  herb: () => L('M16 29V13M16 23 9 17M16 21l7-6', '#3d7d4a', 2.2) + P('M9 17Q2 16 4 10q6 0 5 7z', '#5a9a4e') + P('M23 15q-1-7 6-8 1 6-6 8z', '#5a9a4e') + flower(16, 9, '#b65fc4'),
  hide: () => P('M9 3 12 7h8l3-4 6 5-4 5v7l4 5-6 5-4-3h-6l-4 3-6-5 4-5v-7L3 8z', HIDE) + P('M12 11h8l2 3v5l-2 3h-8l-2-3v-5z', '#e3b27e'),
  meat: () => P('M4 18Q3 7 14 6q14-1 14 9 0 9-9 10-3 0-6 2-8 0-9-9z', '#f1d5c0') + P('M7 18Q6 10 14 9q11-1 11 6 0 6-7 7-3 0-5 2-5 0-6-6z', '#cf4b3d') + O(18, 14, 3, '#ffffff', 2.4) + O(18, 14, 1.3, '#e6c9b2', 1),
  trout: () => fish('#6f9db0', '#dbe8ea', false, '#d6603f'),
  pike: () => fish('#4f7d58', '#d5e0b8', true, '#2f5439'),
  plank: () => R(3, 7, 26, 8, '#cf9d66', 1) + R(3, 17, 26, 8, WOOD, 1) + L('M7 11h12M12 21h12', '#8d5f36', 1.3) + many([[5.6, 9], [26.4, 13], [5.6, 19], [26.4, 23]], (x, y) => O(x, y, 0.9, DARK)),
  block: () => P('M4 13 11 7h17l-6 6z', '#eeeae0') + R(4, 13, 18, 13, '#d3cdbf') + P('M22 13 28 7v12l-6 7z', '#aba597') + L('M7 17h6M13 22h6', '#bdb7a8', 1.4),
  copper_bar: () => bar(COPPER),
  iron_bar: () => bar(IRON),
  leather: () => R(4, 9, 22, 15, '#a9713f', 2) + `<path d="M6.5 11.5h17v10h-17z" fill="none" stroke="#e3b27e" stroke-width="1.3" stroke-dasharray="2.4 1.8"/>` + O(26, 16.5, 3.4, '#8a5a30', 7.5) + O(26, 16.5, 1.5, '#c98d55', 4),
  line: () => R(8, 5, 16, 4, WOOD, 1.5) + R(8, 23, 16, 4, WOOD, 1.5) + R(10, 9, 12, 14, '#eef3f2') + L('M10 12h12M10 15h12M10 18h12M10 21h12', '#9db3b5', 1.2) + L('M22 19q6 1 5 8', '#9db3b5', 1.4),
  bait: () => L('M10 15Q8 6 14 8t7-4', '#e07f76', 3.6) + O(16, 17, 10, '#5f4527', 3) + P('M6 17v8q0 3 10 3t10-3v-8q0 3-10 3T6 17z', '#8d97a3') + L('M9 23.6q7 1.8 14 0', '#c3cad1', 1.4),
  rod: () => rod(null), copper_rod: () => rod(COPPER), iron_rod: () => rod(IRON),
  copper_axe: () => axe(COPPER), iron_axe: () => axe(IRON),
  copper_pick: () => pick(COPPER), iron_pick: () => pick(IRON),
  copper_knife: () => knife(COPPER), iron_knife: () => knife(IRON),
  copper_sword: () => sword(COPPER), iron_sword: () => sword(IRON),
  bag: () => L('M9 14Q10 3 16 3t7 11', DARK, 2.4) + R(5, 12, 22, 16, TAN, 4) + P('M5 16q0-4 4-4h14q4 0 4 4v2q-11 6-22 0z', '#7d5229') + R(13.6, 18, 4.8, 5, '#ffd97a', 1),
  pack: () => R(7, 3, 18, 7, '#3d7d57', 3.5) + O(25, 6.5, 1.8, '#2c5c40', 3.5) + R(5, 9, 22, 20, TAN, 5) + R(9, 18, 14, 8, '#7d5229', 2) + L('M11 9v8M21 9v8', '#5f3d1f', 2) + O(16, 21, 1.6, COPPER[0]),
  leather_armor: () => shirt('#8b5a33', L('M16 9v18', '#5f3d1f', 1.6) + `<path d="M10 14v12M22 14v12" stroke="#d3a06a" stroke-width="1.3" stroke-dasharray="2 1.8"/>` + R(7, 21, 18, 2.6, '#5f3d1f')),
  mail_armor: () => shirt('#9aa3ad', many([[12], [15.4], [18.8], [22.2], [25.6]], (y) => `<path d="M8 ${y}h16" stroke="#dfe5ea" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="0.1 3"/>`) + L('M13 8q3 3 6 0', '#d9a53a', 1.8)),
  cooked_meat: () => steam + plate + P('M6 21Q5 11 15 11q12-1 11 6 0 6-9 6-8 1-11-2z', '#8a4326') + L('M11 15l3 5M16 14l3 5M21 14l2 4', '#5c2a15', 1.6),
  stew: () => steam + O(16, 15, 13, '#6d4426', 4.6) + P('M3 15q0 13 13 13t13-13q-4 4.6-13 4.6T3 15z', '#8a5a34') + O(16, 15, 10.4, '#d9822b', 3) + many([[11, 14.6, '#8a4326'], [17, 15.8, '#5a9a4e'], [21, 14.2, '#f0c65a']], (x, y, c) => O(x, y, 1.9, c, 1.2)),
  salve: () => R(7, 11, 18, 17, '#86bfa0', 4) + R(9, 14, 3, 10, '#c4e2d1', 1.5) + R(6, 5, 20, 7, DARK, 2) + P('M16 25q-5-4 0-9 5 5 0 9z', '#ffffff'),
  cooked_trout: () => plate + `<g transform="translate(3 4.5) scale(.82)">${fish('#b9743a', '#e3b27e', false, '#7a4524')}</g>`,
  smoked_pike: () => L('M9 8q-3-2 0-5M17 7q-3-2 0-5', '#aab5b2', 1.6) + plate + `<g transform="translate(2 4.5) scale(.88)">${fish('#8a4b24', '#d79b5a', true, '#4f2811')}</g>`,
  flower_crown: () => `<ellipse cx="16" cy="18" rx="12" ry="7" fill="none" stroke="#4a7a3f" stroke-width="3"/>` + flower(5, 16, '#f08bb4') + flower(11, 23.4, '#fff3d0') + flower(20, 24, '#b86bd6') + flower(27, 17, '#f08bb4') + flower(16, 11, '#ffd23f'),
  feathered_cap: () => P('M5 22Q7 8 18 9q9 1 10 13z', '#3c8264') + O(16, 22.6, 14, '#2f6b52', 3.4) + L('M11 17Q9 6 19 2', '#ffffff', 3.4) + L('M11 17Q10 8 17 4', '#c9d3d6', 1),
  carved_mask: () => P('M7 6q9-5 18 0 2 14-9 23Q5 20 7 6z', '#c6935c') + P('M16 3.6q5 0 9 2.4 2 14-9 23z', '#a9743f') + P('M10 12q3-3 5 1-3 2-5-1zM22 12q-3-3-5 1 3 2 5-1z', INK) + L('M13 22q3 2 6 0', INK, 2) + L('M16 13v5M9 17l3 1.4M23 17l-3 1.4', '#c93a29', 1.8),
  copper_crown: () => P('M4 25 3 9l7 7 6-10 6 10 7-7-1 16z', COPPER[0]) + R(4, 22, 24, 5, COPPER[1], 1) + many([[3, 8], [16, 5.4], [29, 8]], (x, y) => O(x, y, 2, COPPER[2])) + many([[10, '#1d9aa8'], [16, '#d6402f'], [22, '#1d9aa8']], (x, c) => O(x, 24.5, 1.5, c)),
  antlered_hood: () => L('M10 13Q4 9 5 2M6 8 2 6M22 13q6-4 5-11M26 8l4-2', '#e2d3b4', 2.4) + P('M6 28Q4 10 16 9q12 1 10 19z', '#7d5229') + P('M10 28q-1-12 6-13 7 1 6 13z', '#3a2a20') + L('M8 24q0-10 8-12 8 2 8 12', '#c98d55', 1.4),
};
// Signs for places and for the buttons on the map.
const GOLD = '#d9a83c', SHINE = '#ffe08a';
const SIGNS = {
  coins: () => O(20, 23, 9, '#a06c1c', 4.6) + O(20, 20.5, 9, GOLD, 4.6) + O(12, 16, 9, '#a06c1c', 4.6) + O(12, 13.5, 9, GOLD, 4.6) + O(12, 13, 5.6, SHINE, 2.6) + L('M13.5 21q3 3 6 3', SHINE, 1.4),
  scroll: () => P('M8 5h17q-3 3-2 7l2 15H11Q9 13 8 5z', '#ead7a4') + O(8, 7, 3, '#c9ac6c') + O(25, 26, 3, '#c9ac6c') + L('M13 11h7M13.6 15h7M14.2 19h5', '#7a5a35', 1.6) + O(19, 24, 3, '#a92a1f'),
  hammer: () => L('M8 28 19 11', DARK, 3.6) + P('M12 7 18 2l11 9-5 6z', IRON[1]) + P('M12 7 18 2l3 2.4-6 5z', IRON[2]),
  castle: () => P('M4 28V9h4v3h3V9h3V4h4v5h3v3h3V9h4v19z', '#a7a3a6') + P('M4 28V9h4v3h3v16z', '#c9c5c4') + P('M13 28v-6q0-4 3-4t3 4v6z', '#3a2a20') + P('M16 4V1l6 1.6L16 4z', '#c3281b'),
  map: () => P('M3 8l8-3 9 3 9-3v19l-9 3-9-3-8 3z', '#ead7a4') + P('M11 5l9 3v19l-9-3z', '#d2b77c') + L('M6 21q4-7 9-3t9-7', '#a92a1f', 1.8) + L('M22 9l4 4M26 9l-4 4', '#a92a1f', 1.8),
  sack: () => P('M12 9Q3 17 5 25q1 3 11 3t11-3Q29 17 20 9z', '#b08a55') + P('M12 9Q3 17 5 25q1 3 7 3-5-9 2-19z', '#d0ac74') + L('M11 9h10', '#6b1711', 2.6) + P('M12 8 9 3l7 2 7-2-3 5z', '#d0ac74'),
  chest: () => P('M4 14q0-8 6-8h12q6 0 6 8z', '#8a5a34') + R(4, 14, 24, 13, '#734626', 1) + R(4, 13, 24, 3, GOLD) + R(8, 6.4, 3, 20.6, GOLD) + R(21, 6.4, 3, 20.6, GOLD) + R(13.4, 12, 5.2, 7, SHINE, 1) + O(16, 15.4, 1.1, INK),
  skull: () => L('M7 12Q1 10 3 3M25 12q6-2 4-9', '#c9b27a', 3) + P('M6 13Q6 5 16 5t10 8q0 5-4 7v6H10v-6q-4-2-4-7z', '#e2d3b4') + O(12, 14, 2.8, INK) + O(20, 14, 2.8, INK) + P('M16 17l1.6 3.4h-3.2z', INK) + L('M13.4 23v3M16 23v3M18.6 23v3', INK, 1.2),
  helm: () => P('M16 2q4 2 3 6-3-2-6 0-1-4 3-6z', '#c3281b') + P('M6 27V15Q6 6 16 6t10 9v12l-6 2V19h-8v10z', IRON[1]) + P('M6 27V15Q6 6 16 6v4Q10 12 10 19v9z', IRON[2]) + R(6, 14.6, 20, 3, GOLD) + R(14.6, 7, 2.8, 14, GOLD),
  hand: () => P('M9 29q-2-5-5-9-1-3 2-3l4 3V7q0-2 2-2t2 2V4.6q0-2 2-2t2 2V7q0-2 2-2t2 2v3q0-2 2-2t2 2v11q0 5-3 8z', '#e0b48a') + L('M14 8v7M18 8v7M22 10v5', '#a97750', 1.2),
  fast: () => P('M4 6l11 10L4 26z', GOLD) + P('M16 6l11 10-11 10z', GOLD) + P('M4 6l11 10H4zM16 6l11 10H16z', SHINE),
};
export const drawn = (id) => id in DRAWN;

const kept = {};
// Every icon is drawn twice: first dark and a little wider, which gives it an outline.
const lined = (s) => `<g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round">${s.replace(/stroke="#\w+" stroke-width="([\d.]+)"/g, (_, w) => `stroke="${INK}" stroke-width="${+w + 2.2}"`)}</g>${s}`;
export function icon(id, size = 32, cls = 'item') {
  const inner = (kept[id] ??= lined((DRAWN[id] ?? SIGNS[id])?.() ?? O(16, 16, 11, '#c9b27a')) + (DRAWN[id] || SIGNS[id] ? '' : `<text x="16" y="21" text-anchor="middle" font-size="14" font-weight="700" fill="${INK}">${ITEMS[id].name[0]}</text>`));
  return `<svg class="${cls}" viewBox="-0.5 -0.5 33 33" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>`;
}
export const sign = (id, size = 32) => icon(id, size, 'sign');   // without a slot around it
