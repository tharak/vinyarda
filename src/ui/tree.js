// Everything that can be made, as one tree. What you gather is the root. Each step to the right is the
// same thing one step further (or, for the pike, what it is caught with), and between the two stands what you add to it. A tap makes it. Laid out
// from the recipes alone, so a new one finds its own place.
import * as D from '../sim/data.js';
import * as S from '../sim/sim.js';
import { icon, sign } from './icons.js';
import { CRAFT_SIGN, spoken } from './say.js';

const { ITEMS, RAW, RECIPES, PROFESSIONS, NODES } = D;
export const partsOf = (id) => RECIPES[id]?.in ?? (RAW[id]?.uses ? { [RAW[id].uses]: 1 } : {});
export const PARENT = Object.fromEntries(Object.keys(ITEMS).map((id) => [id, Object.keys(partsOf(id))[0] ?? null]));

// Rows are counted by the leaves. The first branch goes straight on, the others hang below it.
function grow(id, depth, top, out) {
  const kids = Object.keys(ITEMS).filter((k) => PARENT[k] === id).sort((a, b) => height(b) - height(a));
  out[id] = { depth, row: top };
  let row = top;
  for (const k of kids) row = grow(k, depth + 1, row, out);
  return Math.max(row, top + 1);
}
const FORKS = new Set(Object.values(PARENT).filter((up, i, all) => up && all.indexOf(up) !== i));   // where a branch goes down past the name
const height = (id) => 1 + Math.max(0, ...Object.keys(ITEMS).filter((k) => PARENT[k] === id).map(height));
const TREES = Object.keys(ITEMS).filter((id) => !PARENT[id]).map((root) => { const at = {}, rows = grow(root, 0, 0, at); return { root, at, rows, deep: height(root) }; });

const ROW = 76, GAP = 6, TILE = 42, HALF = 28;   // HALF is where the middle of a tile lies in its row, with the name below it
export const layouts = new Map();
// The trees share out over as many columns as there is room for.
export function layout(width) {
  const cols = width >= 860 ? 3 : width >= 600 ? 2 : 1, key = `${cols} ${Math.round(width)}`;
  if (layouts.has(key)) return layouts.get(key);
  const sets = Array.from({ length: cols }, () => []), high = (c) => c.reduce((a, t) => a + t.rows * ROW + GAP, 0);
  if (cols === 1) sets[0] = TREES;
  else for (const t of [...TREES].sort((a, b) => b.rows - a.rows)) sets.sort((a, b) => high(a) - high(b))[0].push(t);
  for (const c of sets) c.sort((a, b) => TREES.indexOf(a) - TREES.indexOf(b));
  sets.sort((a, b) => TREES.indexOf(a[0]) - TREES.indexOf(b[0]));
  const deep = sets.map((c) => Math.max(...c.map((t) => t.deep))), step = Math.max(70, Math.min(92, (width - 16 * (cols - 1)) / deep.reduce((a, b) => a + b))), at = {};
  let left = 0;
  sets.forEach((c, n) => {
    let top = 0;
    for (const t of c) { for (const [id, o] of Object.entries(t.at)) at[id] = { x: left + o.depth * step + TILE / 2 + 3, y: top + o.row * ROW + HALF + 2 }; top += t.rows * ROW + GAP; }
    left += deep[n] * step + 16;
  });
  const out = { at, step, width: left - 16 - (step - TILE - 8), height: Math.max(...sets.map(high)) };
  layouts.set(key, out);
  return out;
}

const low = (id) => ITEMS[id].name.toLowerCase();
const source = (id) => { const n = NODES.find((n) => n?.gives === id)?.name.toLowerCase(); return n ? `gathered from ${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}` : 'taken from animals you hunt'; };

// ui.item is the item tapped last, ui.wide the room there is.
export function craftPage(w, me, ui, { btn, esc, clock }) {
  const m = S.cityAt(w, me), have = (id) => S.parts(me, m, id), { at, step, width, height } = layout(ui.wide || 900), Q = me.queue, T = me.task?.k === 'craft' ? me.task : null;
  const chain = new Set(); for (let id = ui.item; id; id = PARENT[id]) chain.add(id);   // what the tapped one comes from
  let lines = '', lit = '', nodes = '';
  for (const id of Object.keys(ITEMS)) {
    const o = at[id], r = RECIPES[id], { prof, req } = r ?? RAW[id], n = have(id), known = me.skills[prof] >= req, up = PARENT[id], direct = !!r && !S.cannotQueue(w, me, id, m), soon = !!r && !direct && !!S.planOf(w, me, id, m);
    if (up) {
      const a = at[up], d = `M${a.x + TILE / 2} ${a.y}${a.y === o.y ? '' : `H${a.x + TILE / 2 + 5}V${o.y - 6}q0 6 6 6`}H${o.x - TILE / 2}`; if (chain.has(id)) lit += d; else lines += d;
    }
    // What is added on the way here: how many of the one before if more than one, then everything else.
    const adds = Object.entries(partsOf(id)).filter(([k, q]) => k !== up || q > 1), wide = step - TILE;
    if (adds.length) nodes += `<span class="adds" style="left:${(o.x - TILE / 2 - wide).toFixed(1)}px;top:${(o.y - HALF).toFixed(1)}px;width:${wide.toFixed(1)}px" aria-hidden="true">${adds.map(([k, q]) => `<span class="${have(k) >= q ? 'ok' : 'short'}">${k === up ? '×' : icon(k, 18, 'sign')}<b>${q}</b></span>`).join('')}</span>`;
    const queued = Q.find((q) => q.id === id)?.n ?? 0, now = T?.id === id, worn = S.wears(me, id), parts = Object.entries(partsOf(id)).map(([k, q]) => `${q} ${low(k)}`).join(', ');
    const said = `${ITEMS[id].name}${what(id)}. ${r ? `Made of ${parts}. ${known ? `${PROFESSIONS[prof]} ${me.skills[prof]}` : `Needs ${PROFESSIONS[prof]} ${req}, and you have ${me.skills[prof]}`}` : `Raw, ${source(id)}${parts ? `, each with ${parts}` : ''}`}.${n ? ` You have ${n}${worn ? ', and wear one' : ''}.` : ''}`;
    nodes += `<button id="n-${id}" class="node ${[r ? '' : 'raw', direct ? 'can' : soon ? 'soon' : '', known ? '' : 'locked', id === ui.item ? 'sel' : '', worn ? 'worn' : ''].filter(Boolean).join(' ')}" data-craft="${id}" aria-label="${esc(said)}" style="left:${(o.x - TILE / 2).toFixed(1)}px;top:${(o.y - TILE / 2).toFixed(1)}px">${now ? `<i class="done" style="height:${Math.round(Math.min(1, T.t / S.craftTime(me, id)) * 100)}%"></i>` : ''}${icon(id, 33)}<span class="name" style="width:${Math.round(FORKS.has(id) ? 50 : Math.min(step + 2, 90))}px">${ITEMS[id].name}</span>${n ? `<i class="n">${n > 999 ? '999+' : n}</i>` : ''}${queued ? `<i class="q">+${queued * (r.makes ?? 1)}</i>` : ''}${known ? '' : `<i class="req">${sign(CRAFT_SIGN[prof], 13)}${req}</i>`}</button>`;
  }
  return `${Q.length ? queue(w, me, ui, m, { btn, clock }) : ''}<div class="tree"><div class="forest" style="width:${width.toFixed(1)}px;height:${height}px"><svg width="${width.toFixed(1)}" height="${height}" aria-hidden="true"><path class="limb" d="${lines}"/><path class="limb lit" d="${lit}"/></svg>${nodes}</div></div>`;
}
// What it does, for whoever holds a finger on it.
function what(id) {
  const { slot, power: n, heal, combat } = ITEMS[id];
  return slot === 'weapon' ? `, ${n} a blow` : slot === 'armor' ? `, takes ${Math.round(n * 100)}% off every blow` : slot === 'bag' ? `, lets you carry ${n} more` : slot === 'vanity' ? ', good for nothing but looks' : slot ? `, works ${n}× as fast` : heal ? `, heals ${heal}${combat ? ' even in a fight' : ''}` : '';
}

// What is being made and what comes after it. A tap takes one out again.
function queue(w, me, ui, m, { btn, clock }) {
  const T = me.task?.queued ? me.task : null, Q = me.queue, now = T ? Q.findIndex((q) => q.id === T.id) : -1, long = Q.reduce((a, q) => a + S.craftTime(me, q.id) * q.n, 0) - (T?.t ?? 0), why = !T && !me.task && S.cannotCraft(w, me, Q[0].id, m), more = RECIPES[ui.item] ? S.canQueue(w, me, ui.item, m) : 0;
  return `<div class="queue"><div>${Q.map((q, i) => `<button class="cell small${i === now ? ' now' : ''}" data-do="unqueue" data-args="{&quot;i&quot;:${i}}" aria-label="Take ${q.n} ${low(q.id)} out of the queue">${icon(q.id, 28)}<i>${q.n * (RECIPES[q.id].makes ?? 1)}</i></button>`).join('')}${why ? spoken(why) : ''}</div>
    ${more > 1 ? btn(`${icon(ui.item, 22, 'sign')}<b>+${more * (RECIPES[ui.item].makes ?? 1)}</b>`, `Make all you can: ${more * (RECIPES[ui.item].makes ?? 1)} ${low(ui.item)}`, 'queue', { id: ui.item, n: more }) : ''}<span class="fact" role="img" aria-label="${T ? 'Time left' : 'Waiting. It goes on when you stand still'}">${sign('clock', 20)}${T ? `<b>${clock(Math.max(1, long))}</b>` : ''}</span>${T ? `<button class="fast" data-fast aria-pressed="${ui.speed > 1}" aria-label="${ui.speed > 1 ? 'Slow down' : 'Speed up'}">${sign('fast', 20)}<small>${ui.speed > 1 ? 'Slow down' : 'Speed up'}</small></button>` : ''}${btn(sign('cross', 20), 'Clear the queue', 'unqueue')}</div>`;
}
