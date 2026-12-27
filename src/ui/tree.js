// Every skill, and under it all that can be made with it, in lines: a line for each kind of thing, from the first
// one you can make to the best. Above each stands what goes into it, besides the one before it. A tap makes it.
// Laid out from the recipes, so a new one finds its own place.
import * as D from '../sim/data.js';
import * as S from '../sim/sim.js';
import { icon, sign } from './icons.js';
import { CRAFT_SIGN, spoken } from './say.js';

const { ITEMS, RAW, RECIPES, PROFESSIONS, NODES } = D;
// What it was one step earlier: the first of its parts, if that is a thing of the same kind.
const kind = (id) => RECIPES[id]?.slot ?? (RECIPES[id]?.heal ? 'meal' : null);
const MADE = Object.keys(RECIPES), before = (id) => { const up = Object.keys(RECIPES[id].in)[0]; return kind(id) && kind(up) === kind(id) ? up : null; };
export const PARENT = Object.fromEntries(MADE.map((id) => [id, before(id)]));

// The lines of a skill in the order they are shown: what other things are made of, gear, rods, finery, meals and the rest.
const parts = new Set(MADE.flatMap((id) => Object.keys(RECIPES[id].in)));
const group = (id) => (kind(id) === 'vanity' ? 3 : kind(id) === 'rod' ? 2 : kind(id) === 'meal' ? 4 : kind(id) ? 1 : parts.has(id) ? 0 : 5);
const lineFrom = (id) => { const on = MADE.find((k) => PARENT[k] === id); return [id, ...(on ? lineFrom(on) : [])]; };
export const LINES = MADE.filter((id) => !PARENT[id]).map(lineFrom).sort(([a], [b]) => group(a) - group(b));
// A line stands under the skill that most of it takes, even if the first thing in it takes another.
const skillOf = (line) => { const n = {}; for (const id of line) n[RECIPES[id].prof] = (n[RECIPES[id].prof] ?? 0) + 1; return Object.keys(n).sort((a, b) => n[b] - n[a])[0]; };
export const UNDER = Object.fromEntries(Object.keys(PROFESSIONS).map((k) => [k, LINES.filter((l) => skillOf(l) === k)]));
// Skills that make nothing have only their bar. The others share a row where both have little to show, with so
// many columns each.
const PLAIN = Object.keys(UNDER).filter((k) => !UNDER[k].length);
const LEFT = [[['carpentry', 4], ['masonry', 3]], [['leatherworking', 7]], [['jewelry', 7]], [['cooking', 5], ['alchemy', 2]]], RIGHT = [[['smithing', 7]]];

const ROW = 90, HEAD = 31, GAP = 4, TILE = 36, MID = 39, TAGS = 18;   // MID is where the middle of a tile lies in its row: its parts are above it, its name below
const layouts = new Map(), WIDE = 7;   // the longest line has so many things
// Every skill is a bar with its lines below it. Lines share a row where there is room, all of them in the same
// columns. Where there is room for twice as many columns, half of the skills stand beside the others.
export function layout(width) {
  const two = width >= 760, key = Math.round(width);
  if (layouts.has(key)) return layouts.get(key);
  const step = Math.max(40, Math.min(two ? 66 : 84, width / (two ? 2 * WIDE : WIDE))), at = {}, plates = [], heads = [];
  const head = (prof, x, y, w) => heads.push({ prof, x: x + GAP / 2, y: y + GAP / 2, w: w - GAP, h: HEAD - GAP });
  // One skill, so many columns wide. Says how far down it reaches.
  const skill = (prof, x0, y, cols) => {
    head(prof, x0, y, cols * step); y += HEAD;
    for (const rest = [...UNDER[prof]]; rest.length; y += ROW) for (let free = cols, x = x0; free > 0;) {
      const i = rest[0]?.length <= free ? 0 : [(l) => l.length === free, (l) => l.length < free].map((f) => rest.findIndex(f)).find((n) => n >= 0) ?? -1;   // the next one, else one that fills the row
      if (i < 0) break;
      const [line] = rest.splice(i, 1); free -= line.length;
      plates.push({ x: x + GAP / 2, y: y + GAP / 2, w: line.length * step - GAP, h: ROW - GAP });
      for (const id of line) { at[id] = { x: x + step / 2, y: y + MID }; x += step; }
    }
    return y;
  };
  const column = (rows, x, y) => { for (const row of rows) { let n = 0; y = Math.max(...row.map(([prof, cols]) => { const end = skill(prof, x + n * step, y, cols); n += cols; return end; })); } return y; };
  const far = WIDE * step, all = (two ? 2 : 1) * far, cols = two ? 6 : far < 330 ? 2 : 3, top = Math.ceil(PLAIN.length / cols) * HEAD + 3;
  PLAIN.forEach((k, n) => head(k, ((n % cols) * all) / cols, Math.floor(n / cols) * HEAD, all / cols));
  const height = two ? Math.max(column(LEFT, 0, top), column(RIGHT, far, top)) : column([LEFT[0], LEFT[1], ...RIGHT, ...LEFT.slice(2)], 0, top);
  const out = { at, step, plates, heads, width: all, height };
  layouts.set(key, out);
  return out;
}

const low = (id) => ITEMS[id].name.toLowerCase();
const source = (id) => { const n = NODES.find((n) => n?.gives === id)?.name.toLowerCase(); return n ? `gathered from ${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}` : RAW[id].from ? `taken from a ${RAW[id].from}` : 'taken from animals you hunt'; };

// ui.item is the item tapped last, ui.wide the room there is.
export function craftPage(w, me, ui, { btn, bar, esc, clock }) {
  const m = S.cityAt(w, me), have = (id) => S.parts(me, m, id), { at, step, plates, heads, width, height } = layout(ui.wide || 700), Q = me.queue, T = me.task?.k === 'craft' ? me.task : null;
  const chain = new Set(); for (let id = ui.item; id; id = PARENT[id]) chain.add(id);   // what the tapped one comes from
  let lines = '', lit = '', nodes = '';
  for (const id of MADE) {
    const o = at[id], r = RECIPES[id], { prof, req } = r, n = have(id), known = me.skills[prof] >= req, up = PARENT[id], direct = !S.cannotQueue(w, me, id, m), soon = !direct && !!S.planOf(w, me, id, m);
    if (up) { const d = `M${(o.x - step + TILE / 2).toFixed(1)} ${o.y}H${(o.x - TILE / 2).toFixed(1)}`; if (chain.has(id)) lit += d; else lines += d; }
    // What goes into it: how many of the one before if more than one, then everything else.
    const adds = Object.entries(r.in).filter(([k, q]) => k !== up || q > 1);
    nodes += `<span class="adds" style="left:${(o.x - step / 2).toFixed(1)}px;top:${o.y - TILE / 2 - TAGS}px;width:${step.toFixed(1)}px">${adds.map(([k, q]) => `<span class="${have(k) >= q ? 'ok' : 'short'}${k === ui.item ? ' hit' : ''}" role="img" aria-label="${esc(`${q} ${low(k)}${RAW[k] ? `, ${source(k)}` : ''}. You have ${have(k)}`)}">${k === up ? '×' : icon(k, 15, 'sign')}<b>${q}</b></span>`).join('')}</span>`;
    const queued = Q.find((q) => q.id === id)?.n ?? 0, now = T?.id === id, worn = S.wears(me, id), parts = Object.entries(r.in).map(([k, q]) => `${q} ${low(k)}`).join(', ');
    const said = `${ITEMS[id].name}${what(id)}. Made of ${parts}. ${known ? `${PROFESSIONS[prof]} ${me.skills[prof]}` : `Needs ${PROFESSIONS[prof]} ${req}, and you have ${me.skills[prof]}`}.${n ? ` You have ${n}${worn ? ', and wear one' : ''}.` : ''}`;
    nodes += `<button id="n-${id}" class="node ${[direct ? 'can' : soon ? 'soon' : '', known ? '' : 'locked', id === ui.item ? 'sel' : '', worn ? 'worn' : ''].filter(Boolean).join(' ')}" data-craft="${id}" aria-label="${esc(said)}" style="left:${(o.x - TILE / 2).toFixed(1)}px;top:${(o.y - TILE / 2).toFixed(1)}px">${now ? `<i class="done" style="height:${Math.round(Math.min(1, T.t / S.craftTime(me, id)) * 100)}%"></i>` : ''}${icon(id, 30)}<span class="name" style="width:${Math.floor(step < 50 ? step + 1 : step - 5)}px">${ITEMS[id].name}</span>${n ? `<i class="n">${n > 999 ? '999+' : n}</i>` : ''}${queued ? `<i class="q">+${queued * (r.makes ?? 1)}</i>` : ''}${known ? '' : `<i class="req">${sign(CRAFT_SIGN[prof], 11)}${req}</i>`}</button>`;
  }
  for (const { prof, x, y, w: wide, h } of heads) {
    const n = me.skills[prof], [id, r] = Object.entries({ ...RAW, ...RECIPES }).filter(([, o]) => o.prof === prof && o.req > n).sort(([, a], [, b]) => a.req - b.req)[0] ?? [];
    nodes += `<div class="skill${RECIPES[ui.item]?.prof === prof ? ' on' : ''}${wide < 88 ? ' slim bare' : wide < 126 ? ' slim' : ''}" style="left:${x.toFixed(1)}px;top:${y}px;width:${wide.toFixed(1)}px;height:${h}px">${bar(n / 100, `${sign(CRAFT_SIGN[prof], 19)}<b>${PROFESSIONS[prof]}</b>`, n, '', `${PROFESSIONS[prof]}: ${n} of 100.${id ? ` ${ITEMS[id].name} at ${r.req}.` : ''} You learn by doing`)}</div>`;
  }
  return `${Q.length ? queue(w, me, ui, m, { btn, clock }) : ''}<div class="tree"><div class="forest${step < 56 ? ' small' : ''}" style="width:${width.toFixed(1)}px;height:${height}px"><svg width="${width.toFixed(1)}" height="${height}" aria-hidden="true">${plates.map((p) => `<rect class="plate" x="${p.x.toFixed(1)}" y="${p.y}" width="${p.w.toFixed(1)}" height="${p.h}" rx="6"/>`).join('')}<path class="limb" d="${lines}"/><path class="limb lit" d="${lit}"/></svg>${nodes}</div></div>`;
}
// What it does, for whoever holds a finger on it.
function what(id) {
  const { slot, power: n, heal, combat } = ITEMS[id], prey = Object.keys(RAW).find((k) => RAW[k].uses === id);
  return slot === 'weapon' ? `, ${n} a blow` : slot === 'armor' ? `, takes ${Math.round(n * 100)}% off every blow` : slot === 'bag' ? `, lets you carry ${n} more` : slot === 'vanity' ? ', good for nothing but looks' : slot ? `, works ${n}× as fast` : heal ? `, heals ${heal}${combat ? ' even in a fight' : ''}` : prey ? `, to catch ${low(prey)} with` : '';
}

// What is being made and what comes after it. A tap takes one out again.
function queue(w, me, ui, m, { btn, clock }) {
  const T = me.task?.queued ? me.task : null, Q = me.queue, now = T ? Q.findIndex((q) => q.id === T.id) : -1, long = Q.reduce((a, q) => a + S.craftTime(me, q.id) * q.n, 0) - (T?.t ?? 0), why = !T && !me.task && S.cannotCraft(w, me, Q[0].id, m), more = RECIPES[ui.item] ? S.canQueue(w, me, ui.item, m) : 0;
  return `<div class="queue"><div>${Q.map((q, i) => `<button class="cell small${i === now ? ' now' : ''}" data-do="unqueue" data-args="{&quot;i&quot;:${i}}" aria-label="Take ${q.n} ${low(q.id)} out of the queue">${icon(q.id, 28)}<i>${q.n * (RECIPES[q.id].makes ?? 1)}</i></button>`).join('')}${why ? spoken(why) : ''}</div>
    ${more > 1 ? btn(`${icon(ui.item, 22, 'sign')}<b>+${more * (RECIPES[ui.item].makes ?? 1)}</b>`, `Make all you can: ${more * (RECIPES[ui.item].makes ?? 1)} ${low(ui.item)}`, 'queue', { id: ui.item, n: more }) : ''}<span class="fact" role="img" aria-label="${T ? 'Time left' : 'Waiting. It goes on when you stand still'}">${sign('clock', 20)}${T ? `<b>${clock(Math.max(1, long))}</b>` : ''}</span>${T ? `<button class="fast" data-fast aria-pressed="${ui.speed > 1}" aria-label="${ui.speed > 1 ? 'Slow down' : 'Speed up'}">${sign('fast', 20)}<small>${ui.speed > 1 ? 'Slow down' : 'Speed up'}</small></button>` : ''}${btn(sign('cross', 20), 'Clear the queue', 'unqueue')}</div>`;
}
