// What the buttons by your thumb do: the closest thing, and whatever else makes sense where you stand.
import { NODES, RAW, RECIPES, ITEMS, SQUARE, SLOTS, BUILDINGS, CHESTS, RACES, STAGES, AT_PEACE, FRIENDS, GIFT_RANGE, HP, baseOf } from '../sim/data.js';
import { dist, findNode, goalOf } from '../sim/world.js';
import { band, baseAt, bond, cannotClaim, cannotRecruit, escort, hungry, towerOf } from '../sim/towers.js';
import { marketNear, cityAt, cannotRaise, doorOf, power, canFight, settler, holding, isHot, load, room, chestLevel, chestLoad, chestRoom, cannotUpgrade, canQueue, gainChance } from '../sim/sim.js';

const VERB = { wood: 'Chop', herb: 'Pick', trout: 'Fish', pike: 'Fish' };
const TOOL = { axe: 'copper_axe', pick: 'copper_pick', knife: 'copper_knife', weapon: 'copper_sword', rod: 'rod' };   // the picture of a crude one
const PLACE = { market: ['Trade', 'coins'], quests: ['Quests', 'scroll'], build: ['Build', 'house'], city: ['City', 'castle'], world: ['Map', 'map'] };

// Returns null or { verb, icon, at, d } with one of send (a command), visit, home, pile or pick. The icon is the thing you
// would use for it, `tool` its slot and `badge` what you would use it on. `off` means that you lack the tool or the skill, and `send` will say so.
// `at` is the thing itself, or the spot to stand on. `mark` and `wide` say where to draw a ring instead.
export function closest(w, me) {
  const using = (tool) => ({ tool, icon: baseOf(me.eq[tool]) ?? TOOL[tool] });
  // Whoever is hurting you comes before anything else.
  const foe = me.foe && w.t - me.foe.t < 6 && (me.foe.prey ? w.animals.find((a) => a.id === me.foe.id && !a.dead) : settler(w, me.foe.id));
  if (foe && dist(foe, me) < 8 && (me.foe.prey || canFight(w, me, foe))) return { verb: 'Fight', ...using('weapon'), badge: me.foe.prey ? foe.k : 'person', foe: true, at: foe, d: 0, send: [me.foe.prey ? 'hunt' : 'attack', { id: foe.id }] };

  const m = marketNear(w, me), door = doorOf(w, me);
  const all = [], add = (at, within, verb, icon, what, near = 0) => { const d = Math.max(0, dist(at, me) - near); if (d < within) all.push({ verb, icon, at, d, ...what }); };
  for (const o of w.drops) add(o, 5, 'Pick up', 'sack', { send: ['loot', { id: o.id }] });
  for (const a of w.animals) {
    const c = a.camp && w.towers.find((o) => o.id === a.camp);
    if (c && !a.dead && bond(c, me) >= AT_PEACE) continue;   // no blows for friends
    add(a, 5, a.dead ? 'Skin' : c ? 'Fight' : 'Hunt', '', { ...using(a.dead ? 'knife' : 'weapon'), badge: a.k, send: ['hunt', { id: a.id }] });
  }
  for (let k = 1; k < NODES.length; k++) {
    const id = NODES[k].gives, r = RAW[id], n = findNode(w, me.x, me.y, k, 5);
    if (n) add({ x: n.x, y: n.y }, 5, VERB[id] ?? 'Mine', id, { ...(r.tool ? { ...using(r.tool), badge: id } : {}), send: ['gather', { i: n.i }], off: me.skills[r.prof] < r.req || (!!r.tool && !power(me, r.tool)) });
  }
  for (const c of w.towers) if (c.master === me.id) add(c, 3.5, c.level ? 'Home' : 'Ruin', `stage${c.level}`, { own: true, wide: 1.4 }, 0.8); else add(c, 3.5, c.level ? 'Tower' : 'Ruin', c.level ? 'tower' : 'stage0', { pick: { k: 'lair', id: c.id }, wide: 1.4 }, 0.8);
  for (const s of w.settlers) for (const [m, p] of Object.entries(s.piles)) add(p, s === me ? 3 : 2, s === me ? 'Treasure' : 'Look', 'chest', { pile: [s, +m], wide: 0.75, badge: s === me ? null : 'eye' }, 0.4);
  for (const b of w.buildings) if (b.owner === me.id && b.market === door) add({ x: b.x, y: b.y + 1.1 }, 2.4, 'Home', 'house', { home: true, mark: { x: b.x, y: b.y + 0.2 }, wide: 1.2 }, 0.4);
  if (m && !m.tower) for (const [k, o] of Object.entries(SQUARE)) add({ x: m.x + o.at[0], y: m.y + o.at[1] }, 2.6, ...PLACE[k], { visit: [m, k], mark: { x: m.x + o.x, y: m.y + o.y + (k === 'market' ? 0.3 : 0) }, wide: { city: 1.6, market: 1.5 }[k] ?? 1.1 }, 0.4);
  const first = all.sort((a, b) => !!a.off - !!b.off || a.d - b.d)[0] ?? null;
  // At the notice board, what you can hand in comes before reading it.
  const q = first?.visit?.[1] === 'quests' && due(w, me, m)[0];
  return q ? { ...q, at: first.at, d: first.d, mark: first.mark, wide: first.wide } : first;
}

// The quests here that you can fill with what you have, the best paid first.
const due = (w, me, m) => (m ? w.quests.filter((q) => q.m === m.id && q.by !== me.id).map((q) => ({ verb: 'Deliver', icon: q.item, n: Math.min(q.want - q.got, holding(me, m, q.item)), each: q.each, quest: q.id })) : [])
  .filter((q) => q.n > 0).sort((a, b) => b.each * b.n - a.each * a.n).map((q) => ({ ...q, send: ['deliver', { quest: q.quest, n: q.n }] }));

// The small buttons beside it: whatever else makes sense where you stand, each with the item it is about.
// `first` is what the action button does already. `n` is how many of the item the button is for.
export function handy(w, me, first, most = 3) {
  const list = [], add = (verb, icon, what, n = 0) => list.push({ verb, icon, n, ...what }), m = marketNear(w, me), home = cityAt(w, me);
  const bag = Object.keys(me.inv).filter((id) => !isHot(id)), lack = HP - me.hp, sore = lack > HP * 0.35, fed = w.t - me.healAt >= 8;
  const cure = sore && fed && bag.filter((id) => ITEMS[id].heal && (ITEMS[id].combat || w.t - me.hurtAt >= 6)).sort((a, b) => Math.abs(ITEMS[a].heal - lack) - Math.abs(ITEMS[b].heal - lack))[0];
  if (cure) add('Heal', cure, { send: ['use', { id: cure }] }, me.inv[cure]);
  const better = Object.keys(SLOTS).map((slot) => [slot, bag.filter((id) => ITEMS[id].slot === slot && ITEMS[id].power > power(me, slot)).sort((a, b) => ITEMS[b].power - ITEMS[a].power)[0]]).filter(([, id]) => id).sort(([a], [b]) => (b === first?.tool) - (a === first?.tool));
  for (const [, id] of better.slice(0, 1)) add('Wear', id, { send: ['equip', { id }] });
  if (first?.foe) return list.slice(0, most);

  const here = due(w, me, m), mine = first?.pile?.[0] === me && home, next = mine && CHESTS[chestLevel(w, me, mine) + 1], yard = first?.visit?.[1] === 'build', own = towerOf(w, me), by = w.towers.find((c) => dist(c, me) <= GIFT_RANGE), rise = own && by === own && STAGES[own.level + 1];
  const short = (o = {}) => Object.entries(o).filter(([id, n]) => holding(me, home, id) < n).map(([id]) => id), parts = yard ? short(BUILDINGS.house.in) : next ? short(next.in) : rise ? short(rise.in) : [];
  const makes = Object.keys(RECIPES).filter((id) => canQueue(w, me, id, home) > 0), make = (ids) => ids.slice(0, Math.max(0, most - list.length)).forEach((id) => add('Make', id, { send: ['queue', { id, n: 1 }] }));
  if (yard) make(makes.filter((id) => parts.includes(id)));   // what a house still needs
  for (const q of here.filter((q) => q.quest !== first?.quest).slice(0, 2)) list.push(q);
  if (next && !cannotUpgrade(w, me, mine)) add('Upgrade', `chest${chestLevel(w, me, mine) + 1}`, { pile: first.pile });
  const stow = home && load(me) && chestLoad(me, home) < chestRoom(w, me, home) && { send: ['stowAll', { m: home.id }] };
  if (stow && mine) add('Put in', 'satchel', stow, load(me));
  // What this city still needs for its next ring, out of what you carry and could not sell to a quest.
  if (m && !m.tower) {
    const goal = goalOf(m), lacks = (k) => goal - m.supplies[k], spare = bag.filter((id) => !ITEMS[id].slot && !here.some((q) => q.icon === id)).sort((a, b) => ITEMS[a].value - ITEMS[b].value);
    const gift = Object.keys(m.supplies).filter((k) => lacks(k) > 0).sort((a, b) => lacks(b) - lacks(a)).map((k) => spare.find((id) => ITEMS[id].supply === k)).find(Boolean);
    if (gift) { const n = Math.min(10, me.inv[gift], Math.ceil(lacks(ITEMS[gift].supply) / ITEMS[gift].value)); add('Give', gift, { send: ['give', { id: gift, n }] }, n); }
  }
  if (stow && !mine && load(me) * 2 > room(me)) add('Put in', 'satchel', stow, load(me));
  // A tower that would be yours for the asking, the next level of your own, or folk to take along.
  if (by && !own && !cannotClaim(w, by, me)) add('Claim', by.level ? 'tower' : 'stage0', { send: ['claim', { id: by.id }] });
  if (own && by === own) {
    const all = band(w, own), along = all.filter((a) => a.job === 'follow').length;
    if (me.task?.k !== 'raise' && !cannotRaise(w, me)) add('Build', `stage${own.level + 1}`, { send: ['raise'] });
    if (along < escort(own, all.length) && all.some((a) => a.job !== 'follow' && dist(a, me) < 16)) add('Call', all[0].k, { send: ['call', { on: true }] });
    // A place that someone would come to fill, and something to eat if there is nothing left.
    const free = own.slots.findIndex((o, i) => !o.k && i < own.level), k = free < 0 ? null : Object.keys(RACES).sort((a, b) => RACES[b].rank - RACES[a].rank).find((o) => !cannotRecruit(w, me, free, o));
    if (k) add('Recruit', k, { send: ['recruit', { slot: free, race: k }] });
    const food = m?.tower === own.id && hungry(own, all) && bag.filter((id) => !ITEMS[id].slot).sort((a, b) => ITEMS[a].value - ITEMS[b].value)[0];
    if (food) { const n = Math.min(10, me.inv[food]); add('Feed', food, { send: ['give', { id: food, n }] }, n); }
  }
  // Those who hold a tower take gifts. Finery pleases them, and nobody needs it. The dead want nothing.
  const camp = w.towers.find((c) => c.race && c !== own && RACES[c.race].cost && (dist(c, me) <= GIFT_RANGE || w.animals.some((a) => a.camp === c.id && !a.dead && dist(a, me) < 5)));
  const gift = camp && bond(camp, me) < FRIENDS && bag.sort((a, b) => (ITEMS[b].slot === 'vanity') - (ITEMS[a].slot === 'vanity') || me.inv[b] - me.inv[a])[0];
  if (gift) { const n = Math.min(5, me.inv[gift]); add('Offer', gift, { send: ['offer', { camp: camp.id, id: gift, n }] }, n); }

  // Then what you can make right now: first what is asked for here, then better gear, then what teaches you most.
  const asked = new Set([...parts, ...(m ? w.quests.filter((q) => q.m === m.id && q.by !== me.id).map((q) => q.item) : []), ...(me.daily?.list ?? []).filter((q) => q.k === 'craft' && q.got < q.want).map((q) => q.id)]);
  const worth = (id) => {
    const { slot, power: n, heal } = ITEMS[id], gear = slot && slot !== 'vanity' && n > power(me, slot) && !holding(me, home, id);
    if (slot && !gear && !asked.has(id)) return 0;
    return (gear && slot === first?.tool ? 9 : 0) + (asked.has(id) ? 5 : 0) + (gear ? 3 : 0) + (heal && sore ? 4 : 0) + gainChance(me.skills[RECIPES[id].prof], RECIPES[id].req);
  };
  make(makes.filter((id) => !list.some((o) => o.verb === 'Make' && o.icon === id)).map((id) => [id, worth(id)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([id]) => id));
  return list.slice(0, most);
}
