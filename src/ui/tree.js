// Every item in the game as a tree: what you gather is the root, and what is made of it
// branches off to the right. Laid out from the recipes alone, so a new one finds its own place.
import * as D from '../sim/data.js';
import * as S from '../sim/sim.js';
import { icon } from './icons.js';

const { ITEMS, RAW, RECIPES, PROFESSIONS, NODES } = D;
export const partsOf = (id) => RECIPES[id]?.in ?? (RAW[id]?.uses ? { [RAW[id].uses]: 1 } : {});
// An item hangs from whatever makes up most of its worth.
const parentOf = (id) => Object.entries(partsOf(id)).sort((a, b) => ITEMS[b[0]].value * b[1] - ITEMS[a[0]].value * a[1])[0]?.[0] ?? null;
export const PARENT = Object.fromEntries(Object.keys(ITEMS).map((id) => [id, parentOf(id)]));
export const USES = {};
for (const id of Object.keys(ITEMS)) for (const k of Object.keys(partsOf(id))) (USES[k] ??= []).push(id);

// Rows are counted by the leaves. A branch sits level with the middle of what grows from it.
function grow(id, depth, top, out) {
  const kids = Object.keys(ITEMS).filter((k) => PARENT[k] === id);
  let row = top;
  for (const k of kids) row = grow(k, depth + 1, row, out);
  const first = out[kids[0]]?.row, last = out[kids.at(-1)]?.row;
  out[id] = { depth, row: kids.length ? (first + last) / 2 : top };
  return Math.max(row, top + 1);
}
const TREES = Object.keys(ITEMS).filter((id) => !PARENT[id]).map((root) => {
  const at = {}, rows = grow(root, 0, 0, at);
  return { root, at, rows, deep: 1 + Math.max(...Object.values(at).map((o) => o.depth)) };
});

const ROW = 70, GAP = 12, TILE = 42;
export const layouts = new Map();
// The trees share out over as many columns as there is room for.
export function layout(width) {
  const cols = width >= 860 ? 3 : width >= 620 ? 2 : 1, key = `${cols} ${Math.round(width)}`;
  if (layouts.has(key)) return layouts.get(key);
  const sets = Array.from({ length: cols }, () => []), high = (c) => c.reduce((a, t) => a + t.rows * ROW + GAP, 0);
  if (cols === 1) sets[0] = TREES;
  else for (const t of [...TREES].sort((a, b) => b.rows - a.rows)) sets.sort((a, b) => high(a) - high(b))[0].push(t);
  for (const c of sets) c.sort((a, b) => TREES.indexOf(a) - TREES.indexOf(b));
  sets.sort((a, b) => TREES.indexOf(a[0]) - TREES.indexOf(b[0]));
  const deep = sets.map((c) => Math.max(...c.map((t) => t.deep))), step = Math.min(116, (width - 14 * (cols - 1)) / deep.reduce((a, b) => a + b)), at = {};
  let left = 0;
  sets.forEach((c, n) => {
    let top = 0;
    for (const t of c) { for (const [id, o] of Object.entries(t.at)) at[id] = { x: left + (o.depth + 0.5) * step, y: top + o.row * ROW + TILE / 2 + 5 }; top += t.rows * ROW + GAP; }
    left += deep[n] * step + 14;
  });
  const out = { at, step, width: left - 14, height: Math.max(...sets.map(high)) };
  layouts.set(key, out);
  return out;
}

const low = (id) => ITEMS[id].name.toLowerCase();
function about(id) {
  const it = ITEMS[id], r = RAW[id];
  if (r) { const from = NODES.find((n) => n?.gives === id)?.name.toLowerCase(); return `${from ? `Gathered from ${/^[aeiou]/.test(from) ? 'an' : 'a'} ${from}` : 'Taken from animals you hunt'}${r.uses ? `, and each takes one ${low(r.uses)}` : ''}.`; }
  if (it.slot === 'rod') return it.power > 1 ? `Fishes ${it.power}× as fast.` : 'You cannot fish without one.';
  if (['axe', 'pick', 'knife'].includes(it.slot)) return `Works ${it.power}× as fast as a crude one.`;
  if (it.slot === 'weapon') return `Hits for about ${it.power}. A crude one does ${D.SLOTS.weapon.crude}.`;
  if (it.slot === 'armor') return `Takes ${Math.round(it.power * 100)}% off every blow.`;
  if (it.slot === 'bag') return `Lets you carry ${it.power} more.`;
  if (it.slot === 'vanity') return 'Good for nothing but looks.';
  if (it.heal) return `Heals ${it.heal}${it.combat ? ', even in a fight' : ''}.`;
  return USES[id] ? 'A material for other things.' : '';
}

// ui.item is the item looked at, ui.wide the room there is.
export function craftPage(w, me, ui, { btn, esc, num }) {
  const m = S.cityAt(w, me), have = (id) => S.stock(me, m, id), view = layout(ui.wide || 900), { at } = view;
  const skill = (id) => { const r = RECIPES[id] ?? RAW[id]; return me.skills[r.prof] >= r.req; };
  const T = ['craft', 'recycle'].includes(me.task?.k) ? me.task : null, sel = ITEMS[ui.item] ? ui.item : 'plank';
  const chain = new Set();   // everything that goes into it, down to what you gather
  (function walk(id) { chain.add(id); for (const k of Object.keys(partsOf(id))) walk(k); })(sel);
  const bend = (a, b) => { const x = a.x + view.step / 2 + 1; return `M${a.x + TILE / 2} ${a.y}H${x - 6}${Math.abs(a.y - b.y) < 1 ? '' : `Q${x} ${a.y} ${x} ${a.y + Math.sign(b.y - a.y) * 6}V${b.y - Math.sign(b.y - a.y) * 6}Q${x} ${b.y} ${x + 6} ${b.y}`}H${b.x - TILE / 2}`; };
  const over = (a, b) => `M${a.x} ${a.y}C${a.x + (b.x - a.x) * 0.5} ${a.y} ${a.x + (b.x - a.x) * 0.5} ${b.y} ${b.x} ${b.y}`;
  let lines = '', lit = '';
  for (const [id, up] of Object.entries(PARENT)) if (up) { const d = bend(at[up], at[id]); if (chain.has(id)) lit += `<path d="${d}"/>`; else lines += d; }
  for (const id of chain) for (const k of Object.keys(partsOf(id))) if (k !== PARENT[id]) lit += `<path class="far" d="${over(at[k], at[id])}"/>`;
  const nodes = Object.keys(ITEMS).map((id) => {
    const can = RECIPES[id] && !S.cannotCraft(w, me, id, m), n = have(id), known = skill(id), cls = [can ? 'can' : known ? '' : 'locked', chain.has(id) ? 'part' : '', id === sel ? 'sel' : '', RAW[id] ? 'raw' : ''].filter(Boolean).join(' ');
    return `<button id="n-${id}" class="node ${cls}" data-item="${id}" aria-pressed="${id === sel}" aria-label="${esc(ITEMS[id].name)}${can ? ', you can make it now' : known ? '' : ', needs more skill'}${n ? `, you have ${n}` : ''}" style="left:${(at[id].x - view.step / 2).toFixed(1)}px;top:${(at[id].y - TILE / 2 - 5).toFixed(1)}px;width:${view.step.toFixed(1)}px"><span class="tile">${icon(id, 32)}${n ? `<i>${n > 999 ? '999+' : n}</i>` : ''}</span><span>${ITEMS[id].name}</span></button>`;
  }).join('');

  const r = RECIPES[sel], raw = RAW[sel], prof = (r ?? raw).prof, req = (r ?? raw).req, mine = me.skills[prof], why = r && S.cannotCraft(w, me, sel, m), c = S.gainChance(mine, req);
  const most = r ? Math.min(...Object.entries(r.in).map(([k, q]) => Math.floor(have(k) / q))) : 0, slot = ITEMS[sel].slot, worn = slot && D.baseOf(me.eq[slot]) === sel, clean = S.holding(me, m, sel);
  const chips = (list) => list.map(([id, text, cls = '']) => `<button class="chip ${cls}" data-item="${id}">${icon(id, 22)}${text}</button>`).join('');
  return `<div class="tree"><p class="key"><span><i class="raw"></i>You gather it</span><span><i class="can"></i>You can make it now</span><span><i class="locked"></i>Needs more skill</span></p><div class="forest" style="width:${view.width.toFixed(1)}px;height:${view.height}px"><svg width="${view.width.toFixed(1)}" height="${view.height}" aria-hidden="true"><path class="limb" d="${lines}"/><g class="lit">${lit}</g></svg>${nodes}</div></div>
  <section class="detail">
    ${T ? `<div class="making"><span>${T.k === 'craft' ? `Making ${low(T.id)}` : `Taking apart ${low(T.id)}`}, ${T.n} left</span>${btn('Stop', 'stop')}</div>` : ''}
    <div class="head">${icon(sel, 52)}<div><h3>${ITEMS[sel].name}</h3><p class="dim">${r?.makes ? `Makes ${r.makes}, each worth` : 'Worth'} ${num(ITEMS[sel].value)}${have(sel) ? `. You have ${have(sel)}${have(sel) > clean ? `, ${clean ? have(sel) - clean : 'all'} stolen` : ''}` : ''}${worn ? '. You are wearing one' : ''}</p></div></div>
    <p>${about(sel)} <span class="${mine < req ? 'short' : ''}">${mine < req ? `Needs ${PROFESSIONS[prof]} ${req}, and you have ${mine}.` : `${PROFESSIONS[prof]} ${mine}: ${c > 0.75 ? 'you will nearly always learn from it' : c > 0.4 ? 'you will often learn from it' : c > 0.05 ? 'it still teaches you a little' : 'there is little left to learn from it'}.`}</span></p>
    ${r ? `<div class="chips">${chips(Object.entries(r.in).map(([k, q]) => [k, `${q} ${low(k)} <small>${have(k)}</small>`, have(k) >= q ? 'ok' : 'short']))}</div>
    <div class="acts">${btn(r.makes ? `Make ${r.makes}` : 'Make', 'craft', { id: sel, n: 1 }, 'main', !!why)}${!why && most > 1 ? btn(`Make all ${most * (r.makes ?? 1)}`, 'craft', { id: sel, n: most }) : ''}${slot && clean && !worn ? btn('Wear', 'equip', { id: sel }) : ''}${why && !why.startsWith(ITEMS[sel].name) ? `<span class="dim">${why}</span>` : ''}</div>` : ''}
    ${slot ? `<div class="uses"><span class="dim">Recycling ${me.skills.recycling}: ${me.skills.recycling < req ? `you need ${req} to take it apart` : `each part comes back ${Math.round(S.salvage(me) * 100)}% of the time`}.</span><div class="acts">${btn('Take apart', 'recycle', { id: sel, n: 1 }, '', !!S.cannotRecycle(w, me, sel, m))}${clean > 1 && !S.cannotRecycle(w, me, sel, m) ? btn(`All ${clean}`, 'recycle', { id: sel, n: clean }) : ''}</div></div>` : ''}
    ${USES[sel] ? `<div class="uses"><span class="dim">Goes into</span><div class="chips">${chips(USES[sel].map((id) => [id, ITEMS[id].name]))}</div></div>` : ''}
  </section>`;
}
