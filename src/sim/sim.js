// The rules. A world is plain data; step() moves it on and act() is the only way
// anyone, player or simulated settler, does anything in it. Nothing here knows
// about the screen, so the same file could run on a server.
import * as D from './data.js';
import { rand, pick, between, at, inside, dist, makeLand, reachOf, ruined, heightAt, drawZones, zoneAt, marketOf, findNode, findRoute, castFrom, groundSpeed, WATER, HILL, FOREST, WAS, SHIFT } from './world.js';
import { think, makeMind } from './bots.js';
import { towerSecond, stepFolk, felled, struck, warm, bond, band as folkOf, bandsFor, raiseTowers, clearFeet, onFoot, inCourt, footTiles, escort, baseAt, towerOf, take, enlist, noSlots, cannotClaim, cannotRecruit, recruit, dismiss, priceOf } from './towers.js';
import { dailySecond, did } from './daily.js';

const { baseOf, stolenId } = D;
const { ITEMS, RAW, RECIPES, SUPPLIES, BUILDINGS, STAGE, STAGES, NODES, ANIMALS, SLOTS, DAY, SIZE } = D;
const NAMES = ['Ada', 'Bram', 'Cato', 'Dilys', 'Emre', 'Fenna', 'Goran', 'Hanae', 'Ilse', 'Jory', 'Kofi', 'Lumi', 'Mirek', 'Nadia', 'Oswin', 'Petra', 'Quill', 'Rosa', 'Sunniva', 'Tomas', 'Uma', 'Viktor', 'Wren', 'Xanthe', 'Yusuf', 'Zelda'];
const TOWNS = ['Landing', 'Millbrook', 'Harrowgate', 'Eastmere', 'Quarry Hill', 'Fernley', 'Saltmarsh', 'Oxford Bend', 'Highcairn', 'Longmeadow', 'Copperton', 'Wolfden', 'Ashby', 'Thornwick', 'Greywater', 'Foxhollow'];

const nameFor = (n) => { const k = n - 1 + NAMES.length, again = Math.floor(k / NAMES.length); return NAMES[k % NAMES.length] + (again > 1 ? ` ${again}` : ''); };

// ---------------------------------------------------------------- creation

const VERSION = 18;
export function createWorld(seed = 1, { settlers = D.SETTLERS, player = true } = {}) {
  const land = makeLand(seed);
  const w = {
    v: VERSION, seed, rng: (seed * 2654435761) >>> 0, t: 0, nextId: 1,
    markets: [], buildings: [], settlers: [], animals: [], drops: [], quests: [], listings: [], bids: [], roads: [], bare: [], towers: [], bandAt: D.BAND_FIRST,
    econ: { made: { sales: 0, cityQuests: 0, daily: 0 }, burned: { shop: 0, tax: 0, mounts: 0, chests: 0, left: 0, hire: 0 }, index: 1, traded: 0, days: [] },
    feed: [], deaths: 0, clock: 0,
  };
  attachLand(w, land);
  const first = addMarket(w, land.start.x, land.start.y, null);
  for (const k of Object.keys(SUPPLIES)) first.supplies[k] = 110;
  raiseTowers(w);
  for (let n = 0; n < settlers; n++) {
    const a = rand(w) * 6.28, r = between(w, 1.5, 4) + (n > 3 ? 3.5 : 0);   // a few on the square, the rest around it
    const s = addSettler(w, first.x + Math.cos(a) * r, first.y + Math.sin(a) * r, player && n === 0 ? 'You' : nameFor(n), first.id);
    if (!player || n) s.mind = makeMind(w, n);
  }
  refreshZones(w);
  for (const s of w.settlers) { keepPiles(w, s); keepLog(w, s); }
  for (let n = 0; n < 500 && w.animals.length < D.ANIMAL_CAP * 0.8; n++) spawnAnimal(w, true);
  return w;
}

function attachLand(w, land) {
  w.ground = land.ground; w.kind = land.kind; w.start = land.start;
  w.left = Uint8Array.from(land.kind, (k) => (k ? NODES[k].amount : 0));
  w.spentAt = new Float32Array(SIZE * SIZE);
  w.zone = new Uint8Array(SIZE * SIZE);
  // What people built has cleared the tile for good.
  w.road = new Uint8Array(SIZE * SIZE);
  for (const i of w.roads) { w.road[i] = 1; w.kind[i] = 0; w.left[i] = 0; }
  for (const i of [...w.bare, ...w.buildings.map((o) => at(o.x, o.y))]) { w.kind[i] = 0; w.left[i] = 0; }   // also where a house was taken down
  for (const m of w.markets) if (!m.tower) clearSquare(w, m);
  clearFeet(w);
}

// The tiles of a city's square, and with more room, those where nothing else may stand.
const onSquare = (m, x, y, room = 1.4) => !m.tower && Object.values(D.SQUARE).some((o) => Math.hypot(m.x + o.x - x, m.y + o.y - y) < (o.x ? room : room + 1.2));
function squareTiles(m) {
  const list = [];
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const x = Math.floor(m.x) + dx + 0.5, y = Math.floor(m.y) + dy + 0.5; if (inside(x, y) && onSquare(m, x, y)) list.push(at(x, y)); }
  return list;
}
function clearSquare(w, m) { for (const i of squareTiles(m)) { w.kind[i] = 0; w.left[i] = 0; } }
export const dryAround = (w, x, y) => x > 6 && y > 6 && x < SIZE - 6 && y < SIZE - 6 && squareTiles({ x, y }).every((i) => w.ground[i] !== WATER);

// Cities from before the square had buildings on it: move what stands in the way.
function tidySquares(w) {
  for (const b of w.buildings) {
    if (!w.markets.some((m) => onSquare(m, b.x, b.y, 1.8))) continue;
    let best = null, top = 99;
    for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
      const x = b.x + dx, y = b.y + dy, d = Math.hypot(dx, dy);
      if (d >= top || !inside(x, y) || w.ground[at(x, y)] === WATER || w.road[at(x, y)] || w.markets.some((m) => onSquare(m, x, y, 1.8)) || w.buildings.some((o) => o !== b && Math.abs(o.x - x) < 2 && Math.abs(o.y - y) < 2)) continue;
      top = d; best = { x, y };
    }
    if (best) Object.assign(b, best);
  }
}

// Cities, and the towers that settlers hold, which are their bases. What a base is to its master a city is to everyone,
// except that no law protects anybody there. It has no square: the tower does what the square does, once it has been
// built up that far.
export const cities = (w) => w.markets.filter((m) => !m.tower);
function addMarket(w, x, y, founder, c = null) {
  const m = { id: w.nextId++, name: c?.name ?? TOWNS[cities(w).length % TOWNS.length], x, y, founder, born: w.t, supplies: {}, shelf: {}, given: {}, reach: D.REACH_BASE, look: 0.5, questAt: {}, tiles: 0, ...(c ? { tower: c.id } : {}) };
  if (!c) for (const k of Object.keys(SUPPLIES)) m.supplies[k] = 0;
  w.markets.push(m);
  if (!c) clearSquare(w, m);
  return m;
}

function addSettler(w, x, y, name, home) {
  const s = { id: w.nextId++, name, x, y, hp: D.HP, coins: 0, inv: {}, eq: {}, chests: {}, upgrades: {}, piles: {}, skills: {}, home, task: null, hurtAt: -99, hitAt: 0, healAt: -99, kills: 0, deaths: 0, dir: 1, moving: false, mount: null, travel: 0, paving: false, shadow: 0, daily: null, thefts: 0, robbedAt: -9999, log: [], queue: [], out: 0, wronged: {} };
  for (const p of Object.keys(D.PROFESSIONS)) s.skills[p] = 1;
  w.settlers.push(s);
  return s;
}

// Someone new to a world that is already going on, with nothing, in the city that is doing best.
export function newcomer(w, name) {
  const [m] = cities(w).filter((o) => !ruined(o)).concat(cities(w)).sort((a, b) => ruined(a) - ruined(b) || b.reach - a.reach);
  const a = rand(w) * 6.28, s = addSettler(w, m.x + Math.cos(a) * 3, m.y + Math.sin(a) * 3, name, m.id);
  s.mind = null; keepPiles(w, s); keepLog(w, s);
  say(w, `${name} has arrived in ${m.name}.`, null, 'person arrow castle');
  return s;
}

// ---------------------------------------------------------------- saving

const pack = (a) => btoa(String.fromCharCode(...a));
const chunks = (a) => { const out = []; for (let i = 0; i < a.length; i += 6000) out.push(pack(a.subarray(i, i + 6000))); return out; };
const unpack = (list) => Uint8Array.from(list.flatMap((s) => Array.from(atob(s), (c) => c.charCodeAt(0))));

export function saveWorld(w) {
  const { ground, kind, zone, road, left, spentAt, start, ...rest } = w;
  const spent = [];
  left.forEach((n, i) => { if (kind[i] && !n) spent.push(i, Math.round(spentAt[i])); });
  return JSON.stringify({ ...rest, left: chunks(left), spent });
}
export function loadWorld(text) {
  const save = JSON.parse(text.replace(/\bmail_armor\b/g, 'iron_mail'));   // what it was called before there were others
  if (save.v < 13) { melt(save); text = JSON.stringify(save); }
  D.recallStolen(JSON.stringify(save));
  const { left, spent, ...rest } = save;
  if (rest.v === 1) {   // before roads and mounts, when each city had a steward
    rest.v = 2; rest.roads = []; rest.econ.burned.mounts = 0;
    for (const m of rest.markets) delete m.tax;
    for (const s of rest.settlers) Object.assign(s, { mount: null, travel: 0, paving: false });
  }
  if (rest.v === 2) {   // when a chest was a locker, and could not be upgraded
    rest.v = 3; rest.econ.burned.chests = 0; rest.bids = [];
    for (const s of rest.settlers) { s.chests = s.lockers; s.upgrades = {}; delete s.lockers; }
  }
  if (rest.v === 3) {   // before goblins and daily quests
    rest.v = 4; rest.camps = []; rest.campAt = rest.t + D.DAY / 2; rest.econ.made.daily = 0;
    for (const s of rest.settlers) { s.shadow = 0; s.daily = null; }
  }
  const old = rest.v === 4;   // before the square had buildings on it
  if (old) rest.v = 5;
  const bare = rest.v === 5;   // before everyone's treasure had a place of its own
  if (bare) { rest.v = 6; for (const s of rest.settlers) s.piles = {}; }
  if (rest.v === 6) { rest.v = 7; for (const s of rest.settlers) s.skills.fishing = 1; }   // before there were fish
  if (rest.v === 7) {   // when 23 others played along, and some crafts needed a forge or a tannery
    rest.v = 8; rest.econ.burned.left = 0;
    takeDown(rest); thinOut(rest);
  }
  if (rest.v === 8) rest.v = 9;
  if (rest.v === 9) { rest.v = 10; for (const s of rest.settlers) { s.skills.stealing = 1; s.thefts = 0; s.robbedAt = -9999; } }   // before anyone stole
  if (rest.v === 10) { rest.v = 11; for (const s of rest.settlers) s.log = []; }   // before treasures had a log
  if (rest.v === 11) { rest.v = 12; for (const s of rest.settlers) s.queue = []; }   // before crafts could be queued
  if (rest.v === 12) rest.v = 13;   // when there were metal bars
  if (rest.v === 13) { rest.v = 14; for (const s of rest.settlers) { delete s.skills.recycling; if (s.task?.k === 'recycle') s.task = null; } }   // when things could be taken apart again
  const small = rest.v === 14;   // when the world was smaller, goblins had it to themselves, and jewelry was smiths' work
  if (small) {
    rest.v = 15; moveIn(rest);
    for (const s of rest.settlers) s.skills.jewelry = s.skills.smithing;
    for (const c of rest.camps) c.race = 'goblin';
  }
  const bald = rest.v === 15;   // when lairs lay anywhere, and nobody was ever turned away
  if (bald) {
    rest.v = 16; rest.bare = []; rest.towers = []; rest.bandAt = rest.campAt; rest.econ.burned.hire = 0; delete rest.campAt;
    for (const s of rest.settlers) Object.assign(s, { out: 0, wronged: {}, ...(s.task?.k === 'open' ? { task: null } : {}) });
  }
  const beside = rest.v === 16;   // when a base was a house beside a tower, and an empty tower stood as whole as any
  if (beside) { rest.v = 17; moveUp(rest); }
  const supplied = rest.v === 17;   // when a base lived on supplies like a city, and one band served there
  if (supplied) rest.v = 18;
  if (rest.v !== VERSION) throw new Error('A save from another version');
  attachLand(rest, makeLand(rest.seed));
  if (old) { tidySquares(rest); attachLand(rest, makeLand(rest.seed)); }
  // How much is left everywhere. In a save from the smaller world, whatever was not there yet is whole.
  const were = unpack(left);
  if (!small) rest.left = were.map((n, i) => (rest.kind[i] ? n : 0));
  else {
    were.forEach((n, i) => { const k = rest.kind[moved(i)]; if (n && k) rest.left[moved(i)] = Math.min(n, NODES[k].amount); });
    for (const s of rest.settlers) for (const p of Object.values(s.piles)) rest.left[at(p.x, p.y)] = 0;
  }
  for (let i = 0; i < spent.length; i += 2) { const j = small ? moved(spent[i]) : spent[i]; rest.spentAt[j] = spent[i + 1]; if (rest.kind[j]) rest.left[j] = 0; }
  for (const m of rest.markets) if (m.reach) m.reach = Math.max(D.REACH_BASE, m.reach - ((m.reach - D.REACH_BASE) % D.RING));   // from before zones grew by whole rings
  if (bald) moveBands(rest);
  if (supplied) giveLevels(rest);
  refreshZones(rest);
  if (bare) for (const s of rest.settlers) keepPiles(rest, s);
  for (const s of rest.settlers) keepLog(rest, s);
  return rest;
}

// Each band finds itself beside the tower that is closest to where its lair was, with all it had.
function moveBands(w) {
  const lairs = w.camps; delete w.camps;
  raiseTowers(w);
  for (const c of lairs) {
    const o = w.towers.filter((t) => !t.race).sort((a, b) => dist(a, c) - dist(b, c))[0], { x, y, name } = o;
    Object.assign(o, c, { x, y, name, level: STAGE.tower, covetAt: w.t + D.DAY });
    for (const a of w.animals) if (a.camp === c.id) { a.via = null; if (a.job === 'guard') { a.x = a.tx = x + (a.id % 5) - 2; a.y = a.ty = y + 1; } }
  }
}

// The house of each base is now the tower itself, with the market that it had. What lay around the house lies in the yard.
function moveUp(w) {
  for (const c of w.towers) {
    const m = baseAt(w, c), house = c.master && w.buildings.find((b) => b.market === m?.id && b.owner === c.master);
    c.level = house ? STAGE.market : c.race ? STAGE.tower : STAGE.ruin;
    if (m) { m.x = c.x; m.y = c.y; }
  }
  for (const b of w.buildings.filter((o) => market(w, o.market)?.tower)) raze(w, b);
  for (const s of w.settlers) if (s.task?.k === 'build') s.task = null;
}
// Every band has a tower of the level that it needs, whoever its master is, and a base no longer has supplies.
function giveLevels(w) {
  for (const c of w.towers) {
    delete c.until; Object.assign(c, { slots: noSlots(), hunger: 0, since: w.t });
    if (c.race) c.level = Math.max(c.level, D.RACES[c.race].rank);
    if (c.race && c.master) enlist(w, c);
  }
  for (const m of w.markets) if (m.tower) { m.supplies = {}; for (const q of w.quests.filter((o) => o.m === m.id && !o.by)) endQuest(w, q); }
  refreshZones(w);
  moveOver(w);
}
function moveOver(w) {
  clearFeet(w);
  for (const c of w.towers) if (c.master && c.level && !baseAt(w, c)) { const s = settler(w, c.master), m = foundBase(w, s, c); if (s.out) moveHome(w, s, m); }
  for (const m of w.markets) if (m.tower) for (const s of w.settlers) { const p = s.piles[m.id]; if (p && cannotPile(w, s, m, p.x, p.y)) { delete s.piles[m.id]; s.piles[m.id] = pileSpot(w, s, m, doorstep(towerAt(w, m))); } }
}

// The world has grown on every side, so everything in it now lies further from the corner.
const moved = (i) => (Math.floor(i / WAS) + SHIFT) * SIZE + (i % WAS) + SHIFT;
function moveIn(w) {
  w.roads = w.roads.map(moved);
  for (const s of w.settlers) { s.task = null; if (s.mind) s.mind.trip = null; }
  for (const a of w.animals) for (const k of ['via', 'aim', 'eye']) delete a[k];
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    for (const [a, b] of [['x', 'y'], ['tx', 'ty']]) if (Number.isFinite(o[a]) && Number.isFinite(o[b])) { o[a] += SHIFT; o[b] += SHIFT; }
    for (const v of Object.values(o)) walk(v);
  })([w.markets, w.buildings, w.settlers, w.animals, w.drops, w.camps]);
}

// Metal bars are gone. Each turns back into the two pieces of ore it was made of.
function melt(o) {
  const BAR = /^(copper|iron)_bar(?=~|$)/, ore = (id) => id.replace(BAR, '$1_ore');
  for (const s of o.settlers) {
    if (BAR.test(s.task?.id)) s.task = null;
    if (s.queue) s.queue = s.queue.filter((q) => !BAR.test(q.id));
    for (const q of s.daily?.list ?? []) if (q.k === 'craft' && BAR.test(q.id)) Object.assign(q, { id: 'copper_knife', want: 1, got: 0 });
    if (s.mind) for (const k of ['price', 'sold']) for (const id in s.mind[k]) if (BAR.test(id)) delete s.mind[k][id];
  }
  (function walk(x) {
    if (!x || typeof x !== 'object') return;
    for (const k of Object.keys(x)) {
      const v = x[k];
      if (BAR.test(k) && typeof v === 'number') { delete x[k]; x[ore(k)] = (x[ore(k)] ?? 0) + v * 2; }
      else if ((k === 'item' || k === 'id') && BAR.test(v)) {
        x[k] = ore(v);
        for (const n of ['n', 'want', 'got']) if (Number.isFinite(x[n])) x[n] *= 2;
        for (const n of ['price', 'each']) if (Number.isFinite(x[n])) x[n] /= 2;
      } else if (k === 'pic' && typeof v === 'string') x[k] = v.replace(/(copper|iron)_bar/g, '$1_ore');
      else walk(v);
    }
  })(o);
}

// Forges and tanneries are gone. Whoever built one gets the materials back.
function takeDown(w) {
  const parts = { forge: { block: 14, plank: 6, copper_ore: 8 }, tannery: { plank: 14, block: 6, leather: 6 } };
  for (const b of w.buildings) if (parts[b.k]) for (const [id, n] of Object.entries(parts[b.k])) { const s = settler(w, b.owner), m = market(w, b.market); if (s && m) put(chest(s, m), id, n); }
  w.buildings = w.buildings.filter((b) => !parts[b.k]);
  for (const s of w.settlers) if (parts[s.task?.b]) s.task = null;
}
// Most of the simulated settlers move away: those who stay live with the player if any do, and
// differ in their trade. The others take their coins and goods along. Their houses stay behind.
function thinOut(w) {
  const me = w.settlers.find((s) => !s.mind), stay = new Set(me ? [me] : []), left = w.settlers.filter((s) => s.mind);
  while (stay.size < D.SETTLERS && left.length) {
    const fit = (s) => (s.home === me?.home ? 2 : 0) + ([...stay].some((o) => o.mind?.likes === s.mind.likes) ? 0 : 1);
    left.sort((a, b) => fit(b) - fit(a)); stay.add(left.shift());
  }
  const gone = new Set(left.map((s) => s.id));
  for (const q of [...w.quests]) if (gone.has(q.by)) endQuest(w, q);
  for (const b of [...w.bids]) if (gone.has(b.by) || gone.has(b.to)) endBid(w, b);
  w.listings = w.listings.filter((l) => !gone.has(l.by));
  w.econ.burned.left += left.reduce((a, s) => a + s.coins, 0);
  w.settlers = w.settlers.filter((s) => stay.has(s));
  for (const m of w.markets) for (const id of gone) delete m.given[id];
  for (const s of w.settlers) {
    s.task = null; s.foe = null;
    if (s.daily) s.daily.list = s.daily.list.filter((q) => q.k !== 'defeat' || !gone.has(q.id));
    if (s.mind) Object.assign(s.mind, { trip: null, goal: null });
  }
  // Fewer settlers, fewer lairs. The ones the player has had to do with stay longest.
  const known = (c) => (me ? Math.abs(c.bond[me.id] ?? 0) * 2 + (c.seen[me.id] ? 1 : 0) : 0), away = [...w.camps].sort((a, b) => known(b) - known(a)).slice(bandsFor(w));   // they were all goblins then
  for (const c of away) w.econ.burned.left += c.coins + w.animals.reduce((a, o) => a + (o.camp === c.id ? o.coins ?? 0 : 0), 0);
  w.animals = w.animals.filter((a) => !away.some((c) => c.id === a.camp));
  w.camps = w.camps.filter((c) => !away.includes(c));
  for (const a of w.animals) { a.foe = null; if (a.mark) a.mark = null; }
}

// ---------------------------------------------------------------- small helpers

const byId = (list, id) => list.find((o) => o.id === id);
export const settler = (w, id) => byId(w.settlers, id);
export const market = (w, id) => byId(w.markets, id);
export const count = (bag, id) => bag?.[id] ?? 0;
export const load = (s) => Object.values(s.inv).reduce((a, b) => a + b, 0);
export const power = (s, slot) => (s.eq[slot] ? ITEMS[s.eq[slot]].power : SLOTS[slot].crude);
export const room = (s) => D.CARRY + power(s, 'bag');
export const chest = (s, m) => (s.chests[m.id] ??= {});
// The tower that a base is, and whether there is a stall and a notice board: every city has them, a tower from its second stage.
export const towerAt = (w, m) => (m?.tower && byId(w.towers, m.tower)) || null;
export const trades = (w, m) => !m.tower || towerAt(w, m).level >= STAGE.market;
// Where a settler lives in a city: their house there, or their tower.
export const houseOf = (w, s, m) => { const c = towerAt(w, m); return (c ? c.master === s.id && c.level && c : w.buildings.find((b) => b.k === 'house' && b.owner === s.id && b.market === m.id)) || null; };
export const housesIn = (w, s, m) => (m.tower ? +!!houseOf(w, s, m) : w.buildings.filter((b) => b.k === 'house' && b.owner === s.id && b.market === m.id).length);
// A house brings the second chest; s.upgrades counts those bought after it.
export const chestLevel = (w, s, m) => (housesIn(w, s, m) ? 1 + (s.upgrades[m.id] ?? 0) : 0);
export const chestRoom = (w, s, m) => D.CHESTS[chestLevel(w, s, m)].room;
export const chestLoad = (s, m) => Object.values(s.chests[m.id] ?? {}).reduce((a, b) => a + b, 0);
export const carriedValue = (s) => Object.entries(s.inv).reduce((a, [k, n]) => a + ITEMS[k].value * n, 0) + Object.values(s.eq).reduce((a, k) => a + (k ? ITEMS[k].value : 0), 0);
// What a settler keeps in a city. Coins lie in the city they call home.
export const treasure = (s, m) => Object.entries(s.chests[m.id] ?? {}).reduce((a, [k, n]) => a + ITEMS[k].value * n, 0) + (s.home === m.id ? s.coins : 0);
// ---- piles. Everyone's treasure in a city lies there as a pile of its own, and its owner
// decides where. s.piles holds the spots by city.
const NEAREST = [];
for (let dy = -18; dy <= 18; dy++) for (let dx = -18; dx <= 18; dx++) NEAREST.push([dx, dy, Math.hypot(dx, dy)]);
NEAREST.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
// A building hides what is behind it, so a pile fits beside it or in front.
const hides = (b, x, y) => Math.abs(x - b.x) < 2 && y - b.y > -2 && y - b.y < 1;
const pileAt = (w, x, y, room, but = null) => { for (const s of w.settlers) for (const id in s.piles) { const p = s.piles[id]; if (p !== but && Math.hypot(p.x - x, p.y - y) < room) return s; } return null; };
function pileBlocked(w, s, m, x, y, room = 1.1) {
  if (!inside(x, y)) return 'That is off the map.';
  const i = at(x, y);
  if (w.ground[i] === WATER) return 'It would sink.';
  if (w.markets.some((o) => onSquare(o, x, y, 1.6))) return 'Leave the market square clear.';
  if (w.towers.some((c) => onFoot(c, x, y) && !(m.tower === c.id && inCourt(c, x, y)))) return 'Leave the ground around the tower clear.';
  if (w.kind[i] && w.left[i]) return `Clear the ${NODES[w.kind[i]].name.toLowerCase()} first.`;
  if (w.road[i]) return 'There is a road here.';
  if (w.buildings.some((b) => hides(b, x, y))) return 'Too close to a building.';
  const o = pileAt(w, x, y, room, s.piles[m.id]);
  return o ? (o === s ? 'Your treasure from another city lies here.' : `Too close to the treasure of ${o.name}.`) : null;
}
export const cannotPile = (w, s, m, x, y, room) => (inside(x, y) && marketOf(w, x, y) !== m ? (ruined(m) ? `${m.name} is a ruin and has no zone to put it in.` : `It must stay inside the zone of ${m.name}.`) : pileBlocked(w, s, m, x, y, room));
// The free spot nearest to a place, inside the zone if there is one.
export function pileSpot(w, s, m, near, room) {
  const x = Math.floor(near.x) + 0.5, y = Math.floor(near.y) + 0.5;
  for (const why of [cannotPile, pileBlocked]) for (const [dx, dy] of NEAREST) if (!why(w, s, m, x + dx, y + dy, room)) return { x: x + dx, y: y + dy };
  return { x, y };
}
// Before the house, or in the yard of the tower.
export const doorstep = (h) => (h.level ? { x: h.x - 2, y: h.y + (h.level >= STAGE.walls ? 2 : 3) } : { x: h.x, y: h.y + 1 });
// A pile appears with the first thing you keep in a city, or your first coin at home. It
// leaves some space around it, though its owner may later put it closer to another.
function keepPiles(w, s) {
  for (const id of new Set([s.home, ...Object.keys(s.chests).map(Number), ...Object.keys(s.piles).map(Number)])) {
    const m = market(w, id), keeps = m && ((s.home === id && (s.piles[id] || s.coins >= 1)) || chestLoad(s, m) > 0 || (s.piles[id] && chestLevel(w, s, m) > 0));
    if (!keeps) delete s.piles[id];
    else if (!s.piles[id]) { const h = houseOf(w, s, m); s.piles[id] = pileSpot(w, s, m, h ? doorstep(h) : { x: m.x + ((s.id * 7) % 9) - 4, y: m.y + 3 }, 1.5); }
  }
}
// Cities have no place for an outcast. A tower takes anyone.
export const welcome = (s, m) => !s.out || !!m.tower;
// At the door of your own house you can do all that a city is there for, just as at its market. Not in a ruin of a house.
// In the yard of your tower you can do as much as it has been built up for.
export function doorOf(w, s) {
  const b = w.buildings.find((o) => o.owner === s.id && o.k === 'house' && dist(o, s) <= D.TRADE_RANGE), c = towerOf(w, s), m = c?.level && dist(c, s) <= D.TRADE_RANGE ? baseAt(w, c) : null;
  return m && !ruined(m) ? m.id : b && marketOf(w, b.x, b.y)?.id === b.market ? b.market : null;
}
// The city whose goods of o you can reach: from its market, from your door, or from beside the pile itself.
export function cityAt(w, s, o = s, id = null) {
  const door = doorOf(w, s), can = w.markets.filter((m) => (welcome(s, m) && (dist(m, s) <= D.TRADE_RANGE || m.id === door)) || (o.piles[m.id] && dist(o.piles[m.id], s) <= D.TRADE_RANGE));
  return (id ? can.find((m) => m.id === id) : can.sort((a, b) => (b.id === door) - (a.id === door) || dist(a, s) - dist(b, s))[0]) ?? null;
}

// The number over everyone's head: what their professions add up to, and one thing more.
export const level = (s) => Math.floor(Object.values(s.skills).reduce((a, b) => a + b, 0) / 10) + Math.round(s.shadow * D.DREAD);
// Cities keep the peace for everyone but outcasts. Around a tower there is none, and only its master is safe inside
// the walls of a castle.
export const peace = (w, x, y) => { const m = marketOf(w, x, y); return !!m && !m.tower; };
const inCastle = (w, s) => { const c = towerOf(w, s); return !!c && c.level >= STAGE.castle && onFoot(c, s.x, s.y); };
export const safe = (w, o) => (!o.out && peace(w, o.x, o.y)) || inCastle(w, o);
export const day = (w) => Math.floor(w.t / DAY) + 1;
export const swimming = (w, s) => w.ground[at(s.x, s.y)] === WATER && !w.road[at(s.x, s.y)];
export const riding = (w, s) => !!s.mount && !s.paving && s.travel >= D.MOUNT_UP && w.t - s.hurtAt > D.MOUNT_CALM && !swimming(w, s);
export const speedOf = (w, s) => D.SPEED * (1 - 0.25 * Math.min(1, load(s) / room(s))) * groundSpeed(w, at(s.x, s.y)) * (riding(w, s) ? D.MOUNTS[s.mount].speed : 1) * (s.paving ? D.PAVING_SPEED : 1);

// ---- the log. A player's treasure remembers what went in, what came out and what was stolen,
// but not by whom. What moved is found by comparing it with how it was last seen.
const seenBox = new WeakMap(), LOG = 60;
const plain = (s) => Object.fromEntries(Object.entries(s.chests).map(([m, box]) => { const sum = {}; for (const id in box) sum[baseOf(id)] = (sum[baseOf(id)] ?? 0) + box[id]; return [m, sum]; }));
export function jot(w, s, m, k, id, n) {   // m is null for the bag
  const last = s.log.find((e) => e.m === m);
  if (last && last.k === k && last.id === id && w.t - last.t < 60) { last.n += n; last.t = w.t; return; }
  s.log.unshift({ t: w.t, m, k, id, n }); if (s.log.length > LOG) s.log.pop();
}
export function keepLog(w, s, how = null) {
  if (s.mind) return;
  const old = seenBox.get(s), now = plain(s);
  seenBox.set(s, now);
  if (old) for (const m of new Set([...Object.keys(old), ...Object.keys(now)])) for (const id of new Set([...Object.keys(old[m] ?? {}), ...Object.keys(now[m] ?? {})])) {
    const d = (now[m]?.[id] ?? 0) - (old[m]?.[id] ?? 0);
    if (d) jot(w, s, +m, how && d < 0 ? how : d > 0 ? 'in' : 'out', id, Math.abs(d));
  }
}

export function put(bag, id, n) { bag[id] = (bag[id] ?? 0) + n; if (bag[id] <= 0) delete bag[id]; }
function moveItems(from, to, id, n) { const q = Math.min(n, count(from, id)); if (q > 0) { put(from, id, -q); put(to, id, q); } return q; }

// At a market you can spend from your pockets and your chest there alike.
export const holding = (s, m, id) => count(s.inv, id) + (m ? count(s.chests[m.id], id) : 0);
function spend(s, m, id, n) { const a = Math.min(n, count(s.inv, id)); put(s.inv, id, -a); if (n > a) put(chest(s, m), id, a - n); }
// The same with stolen ones counted in, for whatever uses things up. Honest goods go first.
// Returns whose goods were among them, if any: what is made of those is stolen as well.
export const isHot = (id) => ITEMS[id]?.from !== undefined;
const variants = (bag, id) => Object.keys(bag ?? {}).filter((k) => isHot(k) && ITEMS[k].base === id);
export const stock = (s, m, id) => holding(s, m, id) + [s.inv, m && s.chests[m.id]].reduce((a, bag) => a + variants(bag, id).reduce((b, k) => b + bag[k], 0), 0);
// To make a better version of something, the one you wear will do.
export const wears = (s, id) => { const slot = ITEMS[id]?.slot, on = slot && s.eq[slot]; return !!on && baseOf(on) === id; };
export const parts = (s, m, id) => stock(s, m, id) + (wears(s, id) ? 1 : 0);
function useUp(s, m, id, n, whose = {}) {
  const a = Math.min(n, holding(s, m, id));
  spend(s, m, id, a); n -= a;
  for (const bag of [s.inv, m && s.chests[m.id]]) for (const k of variants(bag, id)) { const q = Math.min(n, bag[k]); if (q > 0) { put(bag, k, -q); n -= q; whose[ITEMS[k].from] = (whose[ITEMS[k].from] ?? 0) + ITEMS[k].value * q; } }
  return whose;
}
const madeOf = (id, whose) => { const [top] = Object.entries(whose).sort((a, b) => b[1] - a[1]); return top ? stolenId(id, +top[0]) : id; };
// Your own things are yours again as soon as you hold them.
export function reclaim(s) {
  for (const bag of [s.inv, ...Object.values(s.chests)]) for (const k in bag) if (ITEMS[k].from === s.id) { const n = bag[k]; delete bag[k]; put(bag, ITEMS[k].base, n); }
}
export const corrupt = (s) => s.shadow >= D.CORRUPT;
export const priceFor = (s, id) => ITEMS[id].value * (isHot(id) && ITEMS[id].from !== s.id && !corrupt(s) ? D.HOT_PRICE : 1);
const outside = (s, id, price) => !(price >= priceFor(s, id) && price <= priceFor(s, id) * D.MARKUP);
const band = (s, id) => `from ${priceFor(s, id)} to ${priceFor(s, id) * D.MARKUP}`;

function receive(w, s, m, id, n) {   // pockets first, then the chest
  const a = Math.min(n, Math.max(0, room(s) - load(s)));
  if (a) put(s.inv, id, a);
  if (n > a && m) put(chest(s, m), id, n - a);
}
const spaceFor = (w, s, m) => Math.max(0, room(s) - load(s)) + Math.max(0, chestRoom(w, s, m) - chestLoad(s, m));

export function marketNear(w, s, range = D.TRADE_RANGE) {
  let best = null, top = range;
  const door = doorOf(w, s);
  if (door) return market(w, door);
  for (const m of w.markets) if (welcome(s, m)) { const d = dist(m, s); if (d <= top) { top = d; best = m; } }
  return best;
}

// Whose gifts are holding the city up right now, most first.
export function board(w, m) {
  return Object.entries(m.given).filter(([, v]) => v >= 1).map(([id, v]) => ({ id: +id, name: settler(w, +id)?.name ?? '?', v })).sort((a, b) => b.v - a.v);
}

// Skill gain, in the manner of the old MMOs: hard work teaches, easy work barely does.
export const gainChance = (skill, req) => (skill >= 100 ? 0 : Math.max(0.04, 1 - Math.max(0, skill - req) / 60));
function learn(w, s, prof, req) { if (rand(w) < gainChance(s.skills[prof], req)) { s.skills[prof]++; return true; } return false; }
const skilled = (s, prof) => 1 + (s.skills[prof] - 1) / 200;

export function swingTime(s, id) { const r = RAW[id]; return r.swing / ((r.tool ? power(s, r.tool) : 1) * skilled(s, r.prof)); }
export function craftTime(s, id) { return RECIPES[id].time / skilled(s, RECIPES[id].prof); }
const low = (id) => ITEMS[id].name.toLowerCase();

// Stealing. The more it is worth, the harder it is to hide in your hand.
const grasp = (s) => D.HANDFUL[0] + (D.HANDFUL[1] - D.HANDFUL[0]) * Math.min(1, s.skills.stealing / 100);
export const handful = (s, id) => Math.max(1, Math.floor(grasp(s) / ITEMS[id].value));
export const wary = (w, o) => Math.exp(-(w.t - o.robbedAt) / D.THEFT_WARY);
export function stealChance(w, s, o, id, m) {
  let p = (0.4 + s.skills.stealing * 0.005) * Math.min(1, grasp(s) / ITEMS[id].value) * (1 - 0.75 * wary(w, o));
  if (!m) p *= 0.7; else if (dist(o, o.piles[m] ?? o) < 4) p *= 0.5;   // they are right there
  return Math.max(0.01, Math.min(0.9, p));
}
function theft(w, s, o, { id, m }) {
  const bag = (m ? o.chests[m] : o.inv) ?? {}, free = room(s) - load(s);
  if (!m) id = Object.keys(bag).length ? pick(w, Object.keys(bag)) : null;
  if (!count(bag, id) || free < 1) { if (!s.mind) say(w, 'There is nothing in it.', s.id, 'chest:0'); return; }
  const lucky = rand(w) < stealChance(w, s, o, id, m), back = ITEMS[id].from === s.id;
  o.robbedAt = w.t;
  if (!lucky) {
    if (!s.mind) say(w, `They noticed your hand. You got nothing from ${o.name}.`, s.id, 'eye hand ban');
    if (o.mind && !safe(w, o)) o.foe = { id: s.id, prey: false, t: w.t };
    return;
  }
  const n = Math.min(count(bag, id), free, handful(s, id)), v = ITEMS[id].value * n, what = `${n} ${low(baseOf(id))}`;
  keepLog(w, o); put(bag, id, -n); if (m) keepLog(w, o, back ? 'back' : 'stolen'); else if (!o.mind) jot(w, o, null, back ? 'back' : 'stolen', baseOf(id), n);
  put(s.inv, back ? baseOf(id) : stolenId(id, ITEMS[id].from ?? o.id), n);
  s.got = { id: baseOf(id), t: w.t }; learn(w, s, 'stealing', Math.max(1, Math.min(100, (ITEMS[id].value - D.HANDFUL[0]) / 0.4)));
  // Taking back what is yours is no theft.
  if (!back) { s.thefts++; s.shadow = Math.min(1, s.shadow + v / D.THEFT_WEIGHT); did(w, s, 'rob', undefined, v); }
  if (!s.mind) say(w, back ? `You took back your ${what} from ${o.name}.` : `You stole ${what} from ${o.name}.${s.thefts === 1 ? ' It feels heavier than it should.' : ''}`, s.id, `${back ? 'check' : 'hand'} ${baseOf(id)}:${n}`);
  keepPiles(w, o);
}

// Why you cannot make this where you stand, or null if you can. Anything can be made anywhere,
// from what you carry. Beside a market or your own treasure, what you keep there counts too.
export function cannotCraft(w, s, id, m = cityAt(w, s)) {
  const r = RECIPES[id];
  if (!r) return 'There is no such recipe.';
  if (s.skills[r.prof] < r.req) return `${r.name} needs ${D.PROFESSIONS[r.prof]} ${r.req}. You have ${s.skills[r.prof]}.`;
  let used = 0;
  for (const [k, q] of Object.entries(r.in)) { if (parts(s, m, k) < q) return `You need ${q} ${ITEMS[k].name.toLowerCase()}.`; used += q; }
  return !m && load(s) - used + (r.makes ?? 1) > room(s) ? 'Your bag is too full for that.' : null;
}

// ---- the craft queue. s.queue is what a settler means to make, first things first, the one in
// hand included. It waits while they do anything else, and goes on when they stand idle.
// What there will be of a thing once all of that is made.
const ahead = (s, m, id) => s.queue.reduce((a, q) => a + ((q.id === id ? RECIPES[id].makes ?? 1 : 0) - (RECIPES[q.id].in[id] ?? 0)) * q.n, parts(s, m, id));
// How many of this could be made after that.
export function canQueue(w, s, id, m = cityAt(w, s)) {
  const r = RECIPES[id];
  return !r || s.skills[r.prof] < r.req ? 0 : Math.max(0, Math.min(...Object.entries(r.in).map(([k, q]) => Math.floor(ahead(s, m, k) / q))));
}
// Why no more of this can be queued, or null if it can.
export function cannotQueue(w, s, id, m = cityAt(w, s)) {
  if (!s.queue.length || !RECIPES[id] || s.skills[RECIPES[id].prof] < RECIPES[id].req) return cannotCraft(w, s, id, m);
  const short = Object.entries(RECIPES[id].in).find(([k, q]) => ahead(s, m, k) < q);
  if (short) return `You need ${short[1]} ${low(short[0])} on top of what your queue uses.`;
  return s.queue.length >= D.QUEUE && s.queue.at(-1).id !== id ? 'Your queue is full.' : null;
}
// All that has to be made to end up with one more of these, first things first, as [id, times]. Null if
// something you cannot make is missing.
export function planOf(w, s, id, m = cityAt(w, s)) {
  const left = {}, list = [];
  const make = (k, n) => {
    const r = RECIPES[k];
    if (!r || s.skills[r.prof] < r.req) return false;
    for (const [p, q] of Object.entries(r.in)) {
      left[p] ??= ahead(s, m, p);
      const short = q * n - Math.max(0, left[p]), each = RECIPES[p]?.makes ?? 1, times = Math.ceil(short / each);
      if (short > 0) { if (!make(p, times)) return false; left[p] += times * each; }
      left[p] -= q * n;
    }
    const known = list.find((o) => o[0] === k); if (known) known[1] += n; else list.push([k, n]);
    return true;
  };
  return make(id, 1) ? list : null;
}
// Take up the first thing in the queue that can be made here and now.
function nextCraft(w, s) {
  const m = cityAt(w, s), q = s.queue.find((o) => !cannotCraft(w, s, o.id, m));
  if (q) s.task = { k: 'craft', id: q.id, n: q.n, t: 0, m: m?.id ?? null, queued: true };
}

// `pic` says the same in pictures: names of signs and items, each with a number after a colon if need be.
export function say(w, text, who = null, pic = '') { w.feed.push({ t: w.t, text, who, pic }); if (w.feed.length > 60) w.feed.shift(); }

export const mint = (w, s, why, n) => { s.coins += n; w.econ.made[why] += n; };
const burn = (w, why, n) => { w.econ.burned[why] += n; };
export const circulating = (w) => w.settlers.reduce((a, s) => a + s.coins, 0) + w.quests.reduce((a, q) => a + (q.by ? q.each * (q.want - q.got) : 0), 0) + w.bids.reduce((a, b) => a + b.price * b.n, 0)
  + w.towers.reduce((a, c) => a + c.coins, 0) + w.animals.reduce((a, o) => a + (o.coins ?? 0), 0);

// What settlers pay each other, as a multiple of base, with big deals counting for more.
function traded(w, id, price, cost) { if (!isHot(id)) w.econ.index += (price / ITEMS[id].value - w.econ.index) * Math.min(0.2, cost / 2000); w.econ.traded += cost; }

function gift(w, s, m, id, n) {
  const v = priceFor(s, id) * n;
  if (m.tower) put(towerAt(w, m).hoard, id, n); else m.supplies[ITEMS[id].supply] += v;   // those who serve at a tower live on it
  m.given[s.id] = (m.given[s.id] ?? 0) + v;
  did(w, s, 'give', undefined, v);
}

function refreshZones(w) {
  for (const m of w.markets) {
    const was = m.reach, c = towerAt(w, m); m.reach = !c ? reachOf(m) : c.master ? D.towerReach(c.level) : 0;
    if (m.reach !== was && w.t && !c) for (const s of w.settlers) if (!s.mind && s.home === m.id) say(w, m.reach > was ? `The zone of ${m.name} has grown to ${m.reach} tiles.` : m.reach ? `${m.name} has run low on supplies, and its zone has shrunk to ${m.reach} tiles.` : `${m.name} has fallen to ruin.`, s.id, m.reach > was ? `castle up ring:${m.reach}` : m.reach ? `castle ban ring:${m.reach}` : 'ruin');
  }
  drawZones(w);
}

// ---------------------------------------------------------------- commands

// Whoever keeps the peace may strike an outcast anywhere.
export const canFight = (w, s, o) => !safe(w, o) && !inCastle(w, s) && (!!o.out || !safe(w, s));
// Each command returns null when it is done or started, or a sentence saying why not.
const need = (w, s) => marketNear(w, s) ?? null;
// Where there is someone to trade with, or a sentence saying why not.
const stall = (w, s) => { const m = need(w, s); return !m ? far(w, s) : trades(w, m) ? m : 'There is no market here. Build one on to the tower.'; };
const CLOSER = 'Stand closer to a market.';
const far = (w, s) => { const m = s.out && w.markets.find((o) => dist(o, s) < 7); return m ? shut(m) : CLOSER; }, shut = (m) => `${m.name} has no place for you.`;
const away = (w, s) => { const why = far(w, s); return s.out && why !== CLOSER ? why : 'Stand closer to the treasure, or to the market.'; }, FULL = 'Your chest here is full. Upgrade it for more room.';
const whole = (n) => Number.isInteger(n) && n > 0;

// A full bag goes home by itself: to your treasure in the nearest living city, where you put in
// all you carry. Any other command calls it off. Returns null, or a sentence saying why not.
function haul(w, s) {
  const mine = w.markets.filter((m) => (m.tower ? houseOf(w, s, m) : !s.out)), live = mine.filter((m) => !ruined(m)), spot = (m) => s.piles[m.id] ?? { x: m.x, y: m.y + 1 };
  const [m] = (live.length ? live : mine).sort((a, b) => dist(spot(a), s) - dist(spot(b), s));
  if (!m) return 'Your bag is full, and no city has a place for you. Make a tower your own.';
  if (chestLoad(s, m) >= chestRoom(w, s, m)) return `Your bag is full, and so is your chest in ${m.name}. Upgrade it, or sell something.`;
  const { x, y } = spot(m);
  s.task = { k: 'haul', m: m.id, x, y, reach: 1.5 };
  return null;
}
// Work has filled the bag. Settlers with a mind of their own decide for themselves.
function filled(w, s) {
  if (load(s) < room(s)) return false;
  s.task = null;
  if (!s.mind) { const why = haul(w, s); say(w, why ?? `Your bag is full. You take it to your treasure in ${market(w, s.task.m).name}.`, s.id, why ? '' : 'sack arrow chest'); }
  return true;
}

const ACTS = {
  stop(w, s) { s.task = null; },
  walk(w, s, { dx, dy }) { s.task = dx || dy ? { k: 'walk', dx, dy } : null; },
  go(w, s, { x, y }) { if (!inside(x, y)) return 'That is off the map.'; s.task = { k: 'go', x, y }; },
  gather(w, s, { i }) {
    const n = NODES[w.kind[i]];
    if (!n) return 'There is nothing to gather there.';
    if (!w.left[i]) return `This ${n.name.toLowerCase()} is spent. It ${n.water ? 'comes' : 'grows'} back in ${D.REGROW / DAY} days if it lies outside a city.`;
    const r = RAW[n.gives];
    if (s.skills[r.prof] < r.req) return `${n.name} needs ${D.PROFESSIONS[r.prof]} ${r.req}. You have ${s.skills[r.prof]}.`;
    if (load(s) >= room(s)) return s.mind ? 'You cannot carry any more.' : haul(w, s);
    if (r.tool && !power(s, r.tool)) return 'You need a fishing rod. Make one, or ask for one on the notice board.';
    if (r.uses && !stock(s, null, r.uses)) return `${r.name} bite only on ${ITEMS[r.uses].name.toLowerCase()}. Carry some with you.`;
    if (n.water) {
      const p = castFrom(w, s, i);
      if (!p) return 'You cannot reach it from dry land.';
      s.task = { k: 'gather', i, ...p, reach: 0.3, t: 0 };
    } else s.task = { k: 'gather', i, x: (i % SIZE) + 0.5, y: Math.floor(i / SIZE) + 0.5, reach: 0.9, t: 0 };
  },
  hunt(w, s, { id }) {
    const a = byId(w.animals, id);
    if (!a) return 'It is gone.';
    if (a.dead && !s.mind && load(s) >= room(s)) return haul(w, s);
    s.task = a.dead ? { k: 'skin', id, reach: 1, t: 0 } : { k: 'fight', id, prey: true, reach: 1.25 };
  },
  attack(w, s, { id }) {
    const o = settler(w, id);
    if (!o || o === s) return 'They are gone.';
    if (!canFight(w, s, o)) return 'Nobody can fight inside a city’s zone.';
    s.task = { k: 'fight', id, prey: false, reach: 1.25 };
  },
  loot(w, s, { id }) { const b = byId(w.drops, id); if (!b) return 'It is gone.'; s.task = { k: 'loot', id, x: b.x, y: b.y, reach: 1 }; },
  // The chest beside a tower. It is quicker to clear the place first, but nobody has to.
  open(w, s, { id }) { const c = byId(w.towers, id); if (!c) return 'It is gone.'; s.task = { k: 'open', id, x: c.x, y: c.y + 0.4, reach: 1.1, t: 0 }; },
  // A tower whose folk are frightened enough of you is yours for the asking, with all that lies there. So is an empty one.
  claim(w, s, { id }) {
    const c = byId(w.towers, id);
    if (!c) return 'It is gone.';
    if (dist(c, s) > D.GIFT_RANGE) return 'Go closer to the tower.';
    const why = cannotClaim(w, c, s);
    if (why) return why;
    take(w, c, s);
    const k = folkOf(w, c)[0]?.k;
    say(w, `${s.name} now ${s.mind ? 'holds' : 'hold'} ${c.name}.${s.mind ? '' : !c.level ? ' It is a ruin. Build it up again.' : k ? ` Its ${D.RACES[k].many} do as you say.` : ' Nobody lives there but you.'}`, s.id, c.level ? `person arrow tower${k ? ` ${k}_glad` : ''}` : 'person arrow stage0 arrow stage1');
  },
  // Or pay them for it. They share out what is in the chest first.
  hire(w, s, { id }) {
    const c = byId(w.towers, id);
    if (!c) return 'It is gone.';
    if (dist(c, s) > D.GIFT_RANGE) return 'Go closer to the tower.';
    const price = priceOf(c, s), { race } = c;
    if (peace(w, c.x, c.y)) return 'A city has grown around it.';
    if (c.master) return c.master === s.id ? `${c.name} is yours already.` : `They are well looked after by ${settler(w, c.master).name}.`;
    if (!folkOf(w, c).length) return 'There is nobody to pay.';
    if (price === null) return 'They cannot be hired.';
    if (s.coins < price) return `They want ${price} coins.`;
    s.coins -= price; burn(w, 'hire', price + c.coins); c.hoard = {}; c.coins = 0;
    take(w, c, s);
    say(w, `The ${D.RACES[race].many} of ${c.name} now serve ${s.mind ? s.name : 'you'}.`, s.id, `coins:${price} arrow ${race}_glad tower`);
  },
  // Have some of a race serve in one of the places at your tower, or send those away who do.
  recruit(w, s, { slot, race }) {
    const why = cannotRecruit(w, s, slot, race), c = towerOf(w, s);
    if (why) return why;
    recruit(w, c, slot, race);
    if (!s.mind) say(w, `Some ${D.RACES[race].many} are coming to serve you in ${c.name}.`, s.id, `${race}_glad arrow stage${c.level}`);
  },
  dismiss(w, s, { slot }) {
    const c = towerOf(w, s);
    if (!c) return 'You have no tower.';
    if (!c.slots[slot]?.k) return 'There is nobody in that place.';
    dismiss(w, c, slot);
  },
  // Some of your folk come along, for as long as you stay out of the cities, or go home again.
  call(w, s, { on }) {
    const c = towerOf(w, s), all = c ? folkOf(w, c) : [];
    if (!c) return 'You have no tower.';
    if (!on) { for (const a of all) if (a.job === 'follow') { a.job = 'home'; a.via = null; } return; }
    const near = all.filter((a) => (a.job === 'guard' || a.job === 'farm') && dist(a, s) < 16);
    if (!near.length) return 'There is nobody here to come with you.';
    for (const a of near.slice(0, Math.max(1, escort(c, all.length) - all.filter((o) => o.job === 'follow').length))) Object.assign(a, { job: 'follow', via: null, foe: null, sack: null });
  },
  // A gift for those who hold a tower, at the tower or to one you meet.
  offer(w, s, { camp, id, n }) {
    const c = byId(w.towers, camp);
    if (!c?.race) return 'They are gone.';
    if (dist(c, s) > D.GIFT_RANGE && !w.animals.some((a) => a.camp === c.id && dist(a, s) < 5)) return 'Go closer to them.';
    if (!whole(n) || count(s.inv, id) < n) return 'You are not carrying that many.';
    const R = D.RACES[c.race], before = bond(c, s);
    if (!R.cost) return 'The dead want nothing.';
    put(s.inv, id, -n); put(c.hoard, id, n); warm(c, s, (ITEMS[id].value * n) / R.cost);
    if (bond(c, s) >= D.AT_PEACE) for (const a of w.animals) if (a.camp === c.id && a.foe === s.id) { a.foe = null; a.hurtAt = -99; }
    const said = [[D.FRIENDS, `${c.name} calls you a friend.${R.raids ? ` Its ${R.many} will leave your chests alone.` : ''}`], [D.AT_PEACE, `The ${R.many} of ${c.name} will start no fights with you.`]].find(([k]) => before < k && bond(c, s) >= k);
    if (said && !s.mind) say(w, said[1], s.id, `${c.race}_glad heart`);
  },
  craft(w, s, { id, n = 1 }) {
    const m = cityAt(w, s), why = cannotCraft(w, s, id, m);
    if (why) return why;
    s.task = { k: 'craft', id, n: whole(n) ? n : 1, t: 0, m: m?.id ?? null };
  },
  // Add to the queue: as many as there will be parts for, if that is fewer. For just one, parts that can be made are made as well.
  queue(w, s, { id, n = 1 }) {
    if (!whole(n)) return 'Choose how many.';
    const m = cityAt(w, s), why = cannotQueue(w, s, id, m), last = s.queue.at(-1), plan = why && n === 1 && s.queue.length < D.QUEUE ? planOf(w, s, id, m) : null;
    if (plan?.length > 1) {   // the parts for it come first
      const fresh = plan.filter(([k]) => !s.queue.some((q) => q.id === k));
      if (s.queue.length + fresh.length > D.QUEUE) return 'Your queue is full.';
      for (const [k, q] of plan) { const old = s.queue.find((o) => o.id === k); if (old) old.n += q; else s.queue.push({ id: k, n: q }); }
      if (s.task?.k !== 'craft') nextCraft(w, s);
      return;
    }
    if (why) return why;
    n = Math.min(n, canQueue(w, s, id, m));
    if (last?.id === id) last.n += n; else s.queue.push({ id, n });
    if (s.task?.k !== 'craft') nextCraft(w, s);
  },
  // Take one line out of the queue or, without a number, all of it.
  unqueue(w, s, { i }) {
    const out = i === undefined ? s.queue.splice(0) : s.queue.splice(i, 1);
    if (s.task?.queued && out.some((q) => q.id === s.task.id)) s.task = null;
  },
  // Take something out of someone's treasure, standing beside it. Without a city, it is the
  // bag of whoever it is that you go after, and you get whatever your hand finds.
  steal(w, s, { from, id, m: city }) {
    const o = settler(w, from);
    if (!o || o === s) return 'There is nobody to steal from.';
    if (load(s) >= room(s)) return 'You cannot carry any more.';
    if (!city) { s.task = { k: 'steal', from, m: null, reach: 1.1, t: 0 }; return; }
    const p = o.piles[city];
    if (!p || dist(p, s) > D.TRADE_RANGE) return 'Stand beside the treasure.';
    if (!count(o.chests[city], id)) return 'There is none left.';
    s.task = { k: 'steal', from, id, m: city, x: p.x, y: p.y, reach: 1.5, t: 0 };
  },
  build(w, s, { k, x, y }) {
    const why = cannotBuild(w, s, k, x, y);
    if (why) return why;
    s.task = { k: 'build', b: k, x, y, reach: 1.8, t: 0 };
  },
  // Build the tower of yours up by one more stage.
  raise(w, s) {
    const why = cannotRaise(w, s), c = towerOf(w, s);
    if (why) return why;
    s.task = { k: 'raise', x: c.x, y: c.y + 1.2, reach: 1.6, t: 0 };
  },
  equip(w, s, { id }) {
    const slot = ITEMS[id]?.slot, m = cityAt(w, s);
    if (!slot) return 'You cannot wear that.';
    if (holding(s, m, id) < 1) return 'You do not have one.';
    const old = s.eq[slot];
    spend(s, m, id, 1);
    s.eq[slot] = id;
    if (old) put(s.inv, old, 1);
  },
  unequip(w, s, { slot }) { const id = s.eq[slot]; if (!id) return 'Nothing is there.'; delete s.eq[slot]; put(s.inv, id, 1); },
  // Put something down. Anyone may pick it up.
  drop(w, s, { id, n }) {
    if (!whole(n) || count(s.inv, id) < n) return 'You are not carrying that many.';
    put(s.inv, id, -n); w.drops.push({ id: w.nextId++, x: s.x, y: s.y, inv: { [id]: n }, of: s.name, by: s.id, gone: w.t + D.BAG_LIFE });
  },
  use(w, s, { id }) {
    const it = ITEMS[id];
    if (!it?.heal) return 'You cannot use that.';
    if (!count(s.inv, id)) return 'You are not carrying one.';
    if (s.hp >= D.HP) return 'You are not hurt.';
    if (!it.combat && w.t - s.hurtAt < 6) return 'You cannot eat while under attack. A salve would work.';
    if (w.t - s.healAt < 8) return 'Give the last one a moment.';
    put(s.inv, id, -1); s.hp = Math.min(D.HP, s.hp + it.heal); s.healAt = w.t;
  },

  // Trade with the market itself: 1x in, 10x out. This is where coins begin and end.
  sell(w, s, { id, n }) {
    const m = stall(w, s);
    if (!m.id) return m;
    if (!whole(n) || holding(s, m, id) < n) return 'You do not have that many.';
    spend(s, m, id, n); put(m.shelf, id, n); mint(w, s, 'sales', priceFor(s, id) * n);
  },
  buy(w, s, { id, n }) {
    const m = stall(w, s);
    if (!m.id) return m;
    if (!whole(n) || count(m.shelf, id) < n) return 'The market has none left.';
    const cost = priceFor(s, id) * D.MARKUP * n;
    if (s.coins < cost) return 'You cannot afford that.';
    if (spaceFor(w, s, m) < n) return 'You have no room for that.';
    s.coins -= cost; burn(w, 'shop', cost); put(m.shelf, id, -n); receive(w, s, m, id, n);
  },
  give(w, s, { id, n }) {
    const m = need(w, s);
    if (!m) return far(w, s);
    if (!whole(n) || holding(s, m, id) < n) return 'You do not have that many.';
    spend(s, m, id, n); gift(w, s, m, id, n);
  },

  // Trade between settlers, always inside the market's band.
  list(w, s, { id, n, price }) {
    const m = stall(w, s);
    if (!m.id) return m;
    if (!whole(n) || holding(s, m, id) < n) return 'You do not have that many.';
    if (outside(s, id, price)) return `The price must be ${band(s, id)}.`;
    if (w.listings.filter((l) => l.by === s.id).length >= 12) return 'You already have 12 offers up.';
    spend(s, m, id, n);
    w.listings.push({ id: w.nextId++, m: m.id, by: s.id, item: id, n, price: Math.round(price * 10) / 10, ends: w.t + D.LISTING_LIFE });
  },
  take(w, s, { offer, n }) {
    const l = byId(w.listings, offer), m = need(w, s);
    if (!l) return 'That offer is gone.';
    if (!m || m.id !== l.m) return `That offer is at ${market(w, l.m).name}.`;
    if (!whole(n) || n > l.n) return 'There are not that many.';
    const cost = l.price * n;
    if (l.by !== s.id) {
      if (s.coins < cost) return 'You cannot afford that.';
      if (spaceFor(w, s, m) < n) return 'You have no room for that.';
      const tax = cost * D.TAX, seller = settler(w, l.by);
      s.coins -= cost; seller.coins += cost - tax;
      burn(w, 'tax', tax);
      traded(w, l.item, l.price, cost);
      if (seller.mind) seller.mind.sold[l.item] = (seller.mind.sold[l.item] ?? 0) + n;
      else say(w, `${s.name} bought ${n} ${ITEMS[l.item].name.toLowerCase()} from you for ${Math.round(cost - tax)} coins.`, seller.id, `${baseOf(l.item)}:${n} arrow coins:${Math.round(cost - tax)}`);
    }
    l.n -= n; receive(w, s, m, l.item, n);
    if (!l.n) w.listings.splice(w.listings.indexOf(l), 1);
  },

  // Quests. The reward leaves the poster's purse at once, so it is always there to pay.
  post(w, s, { id, n, each }) {
    const m = stall(w, s);
    if (!m.id) return m;
    if (!ITEMS[id] || isHot(id) || !whole(n)) return 'Ask for at least one.';
    if (outside(s, id, each)) return `The reward must be ${band(s, id)} for each.`;
    if (s.coins < each * n) return `That needs ${Math.ceil(each * n)} coins set aside.`;
    if (w.quests.filter((q) => q.by === s.id).length >= 5) return 'You already have five quests up.';
    s.coins -= each * n;
    w.quests.push({ id: w.nextId++, m: m.id, by: s.id, item: id, want: n, got: 0, each, ends: w.t + D.QUEST_LIFE });
  },
  deliver(w, s, { quest, n }) {
    const q = byId(w.quests, quest), m = need(w, s);
    if (!q) return 'That quest is over.';
    if (!m || m.id !== q.m) return `Deliver this at ${market(w, q.m).name}.`;
    if (q.by === s.id) return 'This is your own quest.';
    if (!whole(n) || holding(s, m, q.item) < n) return 'You do not have that many.';
    n = Math.min(n, q.want - q.got);
    spend(s, m, q.item, n); q.got += n;
    if (q.by) {
      const o = settler(w, q.by);
      s.coins += q.each * n; put(chest(o, m), q.item, n);
      if (!o.mind) say(w, `${s.name} delivered ${n} ${ITEMS[q.item].name.toLowerCase()} for your quest at ${m.name}.`, o.id, `scroll ${q.item}:${n} arrow chest`);
    } else { mint(w, s, 'cityQuests', q.each * n); gift(w, s, m, q.item, n); }
    if (q.got >= q.want) { w.quests.splice(w.quests.indexOf(q), 1); if (!q.by) m.questAt[ITEMS[q.item].supply] = w.t + 90; }
  },
  // Chests are open to be looked into. Bid for what is in one, with the coins set
  // aside, and its owner can answer from anywhere: the goods never leave the city.
  bid(w, s, { to, id, n, price, m: city }) {
    const o = settler(w, to);
    if (!o || o === s) return 'That is not someone else’s chest.';
    const m = cityAt(w, s, o, city);
    if (!m) return away(w, s);
    if (!ITEMS[id] || !whole(n) || count(o.chests[m.id], id) < n) return 'There are not that many in the chest.';
    if (outside(s, id, price)) return `Offer ${band(s, id)} for each.`;
    if (s.coins < price * n) return `That needs ${Math.ceil(price * n)} coins set aside.`;
    if (w.bids.filter((b) => b.by === s.id).length >= 10) return 'You already have ten offers waiting.';
    s.coins -= price * n;
    w.bids.push({ id: w.nextId++, m: m.id, by: s.id, to, item: id, n, price, ends: w.t + D.BID_LIFE });
    if (!o.mind) say(w, `${s.name} offers ${Math.round(price * n)} coins for ${n} ${ITEMS[id].name.toLowerCase()} in your chest in ${m.name}.`, to, `tag ${baseOf(id)}:${n} arrow coins:${Math.round(price * n)}`);
  },
  answer(w, s, { bid, yes }) {
    const b = byId(w.bids, bid), o = b && settler(w, b.by);
    if (!b) return 'That offer is gone.';
    if (b.to !== s.id) return 'That offer is not for you.';
    if (!yes) {
      endBid(w, b);
      if (o.mind) o.mind.no = { ...o.mind.no, [`${s.id}:${b.item}`]: w.t }; else say(w, `${s.name} turned down your offer for ${ITEMS[b.item].name.toLowerCase()}.`, o.id, `tag ${baseOf(b.item)} ban`);
      return;
    }
    const m = market(w, b.m), box = chest(s, m), cost = b.price * b.n, tax = cost * D.TAX;
    if (count(box, b.item) < b.n) return 'You no longer have that many in the chest.';
    w.bids.splice(w.bids.indexOf(b), 1);
    put(box, b.item, -b.n); put(chest(o, m), b.item, b.n);
    s.coins += cost - tax; burn(w, 'tax', tax); traded(w, b.item, b.price, cost);
    if (!o.mind) say(w, `${s.name} accepted: ${b.n} ${ITEMS[b.item].name.toLowerCase()} is now in your chest in ${m.name}.`, o.id, `check ${baseOf(b.item)}:${b.n} arrow chest`);
  },
  cancel(w, s, { quest, offer, bid }) {
    const q = byId(w.quests, quest), l = byId(w.listings, offer), b = byId(w.bids, bid);
    if (q?.by === s.id) endQuest(w, q);
    else if (b?.by === s.id) endBid(w, b);
    else if (l?.by === s.id) endListing(w, l);
    else return 'That is not yours.';
  },

  // An outcast may take what they left in a city, but not bring anything new.
  stow(w, s, { id, n, m: city }) {
    const m = cityAt(w, s, s, city);
    if (!m) return away(w, s);
    if (!welcome(s, m)) return shut(m);
    const free = chestRoom(w, s, m) - chestLoad(s, m);
    if (free <= 0) return FULL;
    moveItems(s.inv, chest(s, m), id, Math.min(n, free));
  },
  stowAll(w, s, { m: city }) {
    const m = cityAt(w, s, s, city);
    if (!m) return away(w, s);
    if (!welcome(s, m)) return shut(m);
    for (const [id, n] of Object.entries(s.inv)) {
      const free = chestRoom(w, s, m) - chestLoad(s, m);
      if (free <= 0) return FULL;
      moveItems(s.inv, chest(s, m), id, Math.min(n, free));
    }
  },
  upgrade(w, s, { m: city }) {
    const m = cityAt(w, s, s, city);
    if (!m) return away(w, s);
    const why = cannotUpgrade(w, s, m);
    if (why) return why;
    const next = D.CHESTS[chestLevel(w, s, m) + 1];
    for (const [id, n] of Object.entries(next.in)) useUp(s, m, id, n);
    s.coins -= next.coins; burn(w, 'chests', next.coins);
    s.upgrades[m.id] = (s.upgrades[m.id] ?? 0) + 1;
    say(w, `${s.name} now ${s.mind ? 'has' : 'have'} ${/^[aeiou]/i.test(next.name) ? 'an' : 'a'} ${next.name.toLowerCase()} in ${m.name}.`, s.id, `person chest up:${next.room}`);
  },
  fetch(w, s, { id, n, m: city }) {
    const m = cityAt(w, s, s, city);
    if (!m) return away(w, s);
    const free = room(s) - load(s);
    if (free <= 0) return 'You cannot carry any more.';
    moveItems(chest(s, m), s.inv, id, Math.min(n, free));
  },
  // Your treasure goes wherever you want it inside the zone.
  pile(w, s, { x, y, m: city }) {
    const m = cityAt(w, s, s, city), p = m && s.piles[m.id];
    if (!m) return away(w, s);
    if (!p) return `You keep nothing in ${m.name}.`;
    x = Math.floor(x) + 0.5; y = Math.floor(y) + 0.5;
    const why = cannotPile(w, s, m, x, y);
    if (why) return why;
    const thief = w.animals.find((a) => a.camp && a.mark === s.id && a.city === m.id && dist(a, p) < 1.5);
    if (thief) return `One ${thief.k} has its hands in it.`;
    p.x = x; p.y = y;
  },
  // Live here from now on. Whoever moves into their tower brings along all they kept where they lived.
  settle(w, s) {
    const m = need(w, s);
    if (!m) return far(w, s);
    if (m.tower && !houseOf(w, s, m)) return shut(m);
    if (m.tower) moveHome(w, s, m); else s.home = m.id;
  },
  // Take your house down and carry it off, to put it up somewhere else. What does not fit in your bag stays in your chest.
  strike(w, s) {
    const m = need(w, s), b = m && !m.tower && houseOf(w, s, m);
    if (!b || dist(b, s) > D.TRADE_RANGE) return 'Stand beside your house.';
    takeHouse(w, s, m, b);
    say(w, `${s.name} took down ${s.mind ? 'their' : 'your'} house in ${m.name}.`, s.id, 'house arrow satchel');
  },
  mount(w, s, { id }) {
    const m = stall(w, s), b = Object.hasOwn(D.MOUNTS, id) && D.MOUNTS[id];
    if (!b) return 'There is no such mount.';
    if (!m.id) return m;
    if (ruined(m)) return `${m.name} is a ruin. Only a living city keeps stables.`;
    if (s.mount && D.MOUNTS[s.mount].speed >= b.speed) return 'You already have one as fast.';
    if (s.coins < b.price) return 'You cannot afford that.';
    s.coins -= b.price; burn(w, 'mounts', b.price); s.mount = id;
    say(w, `${s.name} bought a ${b.name.toLowerCase()} in ${m.name}.`, s.id, `person ${id}`);
  },
  // While paving is on, every tile you walk over becomes road.
  pave(w, s, { on }) {
    if (on && !stock(s, null, 'block') && !stock(s, null, 'plank')) return 'Carry stone blocks to lay a road, and planks to cross water.';
    s.paving = !!on;
  },
};

export function act(w, id, name, args = {}) {
  const s = settler(w, id);
  if (!s || !Object.hasOwn(ACTS, name)) return 'You cannot do that.';
  const why = ACTS[name](w, s, args) ?? null;
  if (!why) { reclaim(s); keepPiles(w, s); for (const o of w.settlers) keepLog(w, o); }
  return why;
}

function endQuest(w, q) { w.quests.splice(w.quests.indexOf(q), 1); if (q.by) settler(w, q.by).coins += q.each * (q.want - q.got); }
function endBid(w, b) { w.bids.splice(w.bids.indexOf(b), 1); settler(w, b.by).coins += b.price * b.n; }
function endListing(w, l) { w.listings.splice(w.listings.indexOf(l), 1); put(chest(settler(w, l.by), market(w, l.m)), l.item, l.n); }

// The largest chest there can be: greater ones in a tower than in a city, and the greatest in a keep.
export const chestTop = (w, m) => (!m.tower ? D.CITY_CHEST : towerAt(w, m).level < STAGE.keep ? D.TOWER_CHEST : D.CHESTS.length - 1);
// Why your chest in this city cannot be upgraded now, or null if it can.
export function cannotUpgrade(w, s, m) {
  const level = chestLevel(w, s, m), next = D.CHESTS[level + 1];
  if (!level) return 'Build a house in this city first.';
  if (!next) return 'Your chest is the largest there is.';
  if (level >= chestTop(w, m)) return m.tower ? 'Only a keep holds a greater treasure than this. Build one on to the tower.' : 'No city keeps a greater treasure than this. Make a tower your own.';
  for (const [id, n] of Object.entries(next.in)) if (stock(s, m, id) < n) return `You need ${n} ${ITEMS[id].name.toLowerCase()}.`;
  return s.coins < next.coins ? `You need ${next.coins} coins.` : null;
}

// Why your tower cannot be built up any further now, or null if it can. What it takes comes from your bag and from the chest there.
export function cannotRaise(w, s) {
  const c = towerOf(w, s), next = c && STAGES[c.level + 1];
  if (!c) return 'You have no tower.';
  if (!next) return 'It is a castle already. Nothing greater can be built.';
  if (dist(c, s) > D.GIFT_RANGE) return 'Go closer to the tower.';
  if (peace(w, c.x, c.y)) return 'A city has grown around it.';
  for (const [id, n] of Object.entries(next.in)) if (stock(s, baseAt(w, c), id) < n) return `You need ${n} ${ITEMS[id].name.toLowerCase()}.`;
  return null;
}
// Why this cannot be built here, or null if it can.
export function cannotBuild(w, s, k, x, y) {
  const b = BUILDINGS[k], m = need(w, s);
  if (!b) return 'There is no such building.';
  if (!inside(x, y)) return 'That is off the map.';
  if (w.ground[at(x, y)] === WATER) return 'You cannot build on water.';
  const here = marketOf(w, x, y);
  if (k === 'market') {
    for (const o of w.markets) if (heightAt(o, x, y) > -D.FOUND_MARGIN) return `Too close to ${o.name}. Its reach, plus ${D.FOUND_MARGIN} tiles, blocks new markets.`;
    const c = w.towers.find((o) => dist(o, { x, y }) < 12);
    if (c) return `${c.name} stands too close.`;
    if (s.out) return 'Nobody would come to a city of yours.';
    if (!dryAround(w, x, y)) return 'A market needs dry land all around it.';
    if (cities(w).length >= 40) return 'The world has all the markets it can hold.';
  } else {
    if (w.towers.some((c) => onFoot(c, x, y))) return 'Leave the ground around the tower clear.';
    if (!here || here.tower) return `A ${b.name.toLowerCase()} must stand inside a city’s zone.`;
    if (!welcome(s, here)) return shut(here);
    if (here && onSquare(here, x, y, 1.8)) return 'Leave the market square clear.';
    const o = w.settlers.find((p) => Object.values(p.piles).some((q) => hides({ x, y }, q.x, q.y)));
    if (o) return o === s ? 'Your treasure lies here. Move it first.' : `The treasure of ${o.name} lies here.`;
  }
  if (w.kind[at(x, y)] && w.left[at(x, y)]) return `Clear the ${NODES[w.kind[at(x, y)]].name.toLowerCase()} first.`;
  if (w.road[at(x, y)]) return 'There is a road here.';
  if (w.buildings.some((o) => Math.abs(o.x - x) < 2 && Math.abs(o.y - y) < 2)) return 'Too close to another building.';
  // Materials come from your pockets, or from your chest in that city. A new market has only your pockets.
  for (const [i, q] of Object.entries(b.in)) if (stock(s, k === 'market' ? null : m ?? here, i) < q) return `You need ${q} ${ITEMS[i].name.toLowerCase()}.`;
  return null;
}

// ---------------------------------------------------------------- time

export function step(w, dt = 0.1) {
  w.t += dt;
  for (const s of w.settlers) {
    if (s.mind && w.t >= s.mind.next) { s.mind.next = w.t + 0.4 + rand(w) * 0.3; think(w, s, act); }
    stepSettler(w, s, dt);
  }
  for (const a of w.animals) if (a.camp) stepFolk(w, a, dt); else stepAnimal(w, a, dt);
  w.animals = w.animals.filter((a) => !a.dead || (a.left > 0 && w.t < a.gone));
  w.drops = w.drops.filter((d) => w.t < d.gone && Object.keys(d.inv).length);
  w.clock += dt;
  if (w.clock >= 1) { w.clock -= 1; everySecond(w); }
}

export function toward(w, o, x, y, d) {
  const dx = x - o.x, dy = y - o.y, l = Math.hypot(dx, dy);
  if (l < 1e-6) return;
  if (Math.abs(dx) > 0.05) o.dir = Math.sign(dx);
  const k = Math.min(1, d / l);
  o.x = Math.max(0.3, Math.min(SIZE - 0.3, o.x + dx * k)); o.y = Math.max(0.3, Math.min(SIZE - 0.3, o.y + dy * k));
}

function stepSettler(w, s, dt) {
  const T = s.task;
  if (!s.moving) s.travel = 0;   // stood still for the whole of the last step
  s.moving = false;
  if (w.t - s.hurtAt > 8 && s.hp < D.HP) s.hp = Math.min(D.HP, s.hp + dt * (safe(w, s) ? 2 : 0.8));
  if (!T) { if (s.queue.length) nextCraft(w, s); return; }
  const pace = speedOf(w, s) * dt;
  if (T.k === 'walk') { s.moving = true; s.travel += dt; if (s.paving) pave(w, s); const l = Math.hypot(T.dx, T.dy); return toward(w, s, s.x + (T.dx / l) * 9, s.y + (T.dy / l) * 9, pace); }

  if (T.k === 'gather' && !w.kind[T.i]) {   // used up on the way, and then built or paved over
    s.task = null;
    if (!s.mind) say(w, 'Someone has built over what you were going to gather.', s.id, 'hammer ban');
    return;
  }
  const pocket = T.k === 'steal' && !T.m, mark = T.k === 'fight' ? byId(T.prey ? w.animals : w.settlers, T.id) : T.k === 'skin' ? byId(w.animals, T.id) : pocket ? settler(w, T.from) : null;
  if (T.k === 'fight' || T.k === 'skin' || pocket) { if (!mark) { s.task = null; return; } T.x = mark.x; T.y = mark.y; }
  if (T.x !== undefined && Math.hypot(T.x - s.x, T.y - s.y) > (T.reach ?? 0.1)) {
    s.moving = true; s.travel += dt;
    if (s.paving) pave(w, s);
    if (mark) return toward(w, s, T.x, T.y, pace);
    T.via ??= findRoute(w, s.x, s.y, T.x, T.y);
    while (T.via.length && Math.hypot(T.via[0].x - s.x, T.via[0].y - s.y) < 0.35) T.via.shift();
    const p = T.via[0] ?? T;
    return toward(w, s, p.x, p.y, pace);
  }

  switch (T.k) {
    case 'go': s.task = null; break;
    case 'haul': {
      const m = cityAt(w, s, s, T.m), before = load(s);
      s.task = null;
      if (!m) { haul(w, s); break; }   // the treasure was moved while you were on your way
      ACTS.stowAll(w, s, { m: m.id });
      say(w, `You put ${before - load(s)} items in your treasure in ${m.name}.${load(s) ? ` There is no room for the other ${load(s)}.` : ''}`, s.id, `sack:${before - load(s)} arrow chest${load(s) ? ` ban satchel:${load(s)}` : ''}`);
      break;
    }
    case 'gather': {
      const k = w.kind[T.i], id = NODES[k].gives, r = RAW[id];
      if (filled(w, s)) break;
      if (!w.left[T.i]) { nextNode(w, s, k); break; }
      if ((r.tool && !power(s, r.tool)) || (r.uses && !stock(s, null, r.uses))) { s.task = null; if (!s.mind && r.uses && power(s, r.tool)) say(w, `You are out of ${ITEMS[r.uses].name.toLowerCase()}.`, s.id, `${r.uses}:0 ban`); break; }
      if (NODES[k].water) s.dir = Math.sign((T.i % SIZE) + 0.5 - s.x) || 1;
      if ((T.t += dt) < swingTime(s, id)) break;
      T.t = 0;
      if (rand(w) < r.drop) { if (r.uses) useUp(s, null, r.uses, 1); put(s.inv, id, 1); did(w, s, 'gather', id); w.left[T.i]--; s.got = { id, t: w.t }; if (!w.left[T.i]) w.spentAt[T.i] = w.t; }
      learn(w, s, r.prof, r.req);
      break;
    }
    case 'skin': {
      if (filled(w, s)) break;
      const K = ANIMALS[mark.k], tough = K.hide ?? 'hide', able = s.skills.skinning >= RAW[tough].req, hide = able ? tough : 'hide';
      if ((T.t += dt) < swingTime(s, tough)) break;
      T.t = 0; mark.left--;
      if (!able && !T.told) { T.told = true; if (!s.mind) say(w, `You spoil the hide. ${ITEMS[tough].name} needs Skinning ${RAW[tough].req}. You have ${s.skills.skinning}.`, s.id, `hide arrow ${tough} ban copper_knife:${s.skills.skinning}/${RAW[tough].req}`); }
      const id = rand(w) < RAW[tough].drop ? hide : K.meat === false ? null : 'meat';
      if (id) { put(s.inv, id, 1); did(w, s, 'gather', id); s.got = { id, t: w.t }; }
      learn(w, s, 'skinning', RAW[hide].req);
      if (mark.left <= 0 && !filled(w, s)) s.task = null;
      break;
    }
    case 'fight': {
      if (T.prey && mark.dead) { s.task = { k: 'skin', id: T.id, reach: 1, t: 0 }; break; }
      if (!T.prey && !canFight(w, s, mark)) { s.task = null; break; }
      if (w.t - s.hitAt < 1) break;
      s.hitAt = w.t;
      const dmg = power(s, 'weapon') * between(w, 0.8, 1.2);
      if (T.prey) hurtAnimal(w, mark, dmg, s); else hurtSettler(w, mark, dmg, s);
      break;
    }
    case 'loot': {
      const b = byId(w.drops, T.id);
      if (b) for (const id of Object.keys(b.inv).sort((p, q) => ITEMS[q].value - ITEMS[p].value)) {
        const n = moveItems(b.inv, s.inv, id, room(s) - load(s));
        if (n && b.by && b.by !== s.id) did(w, s, 'rob', undefined, n * ITEMS[id].value);
      }
      if (!filled(w, s)) s.task = null;
      break;
    }
    case 'open': {
      const c = byId(w.towers, T.id);
      if (!c) { s.task = null; break; }
      if ((T.t += dt) < 3) break;
      s.task = null;
      const before = load(s), coins = c.coins;
      for (const id of Object.keys(c.hoard).sort((p, q) => ITEMS[q].value - ITEMS[p].value)) moveItems(c.hoard, s.inv, id, room(s) - load(s));
      s.coins += coins; c.coins = 0; c.cleared = c.master !== s.id && !w.animals.some((a) => a.camp === c.id && !a.dead);
      if ((load(s) > before || coins) && c.master !== s.id) warm(c, s, -0.5);
      if (!s.mind) say(w, `You took ${load(s) - before} items${coins ? ` and ${Math.round(coins)} coins` : ''} from the chest in ${c.name}.${Object.keys(c.hoard).length ? ' There is more, but you cannot carry it.' : ''}`, s.id, `chest arrow satchel:${load(s) - before}${coins ? ` coins:${Math.round(coins)}` : ''}`);
      filled(w, s);
      break;
    }
    case 'craft': {
      const r = RECIPES[T.id], m = T.m ? cityAt(w, s, s, T.m) : null, why = cannotCraft(w, s, T.id, m);
      if (T.queued) T.n = s.queue.find((q) => q.id === T.id)?.n ?? 0;
      if (why || !T.n) { s.task = null; if (!s.mind && !T.queued) say(w, `You stop. ${why}`, s.id); break; }
      if ((T.t += dt) < craftTime(s, T.id)) break;
      T.t = 0;
      const whose = {};
      for (const [k, q] of Object.entries(r.in)) {
        if (stock(s, m, k) < q && wears(s, k)) { const { slot } = ITEMS[k]; put(s.inv, s.eq[slot], 1); delete s.eq[slot]; }
        useUp(s, m, k, q, whose);
      }
      const made = madeOf(T.id, whose), { slot, power: good } = ITEMS[T.id];
      receive(w, s, m, made, r.makes ?? 1); did(w, s, 'craft', T.id, r.makes ?? 1); s.got = { id: T.id, t: w.t }; learn(w, s, r.prof, r.req);
      if (slot && (good > power(s, slot) || !s.eq[slot])) {   // better than what they wear, so on it goes
        ACTS.equip(w, s, { id: made });
        if (!s.mind) say(w, `You put on the ${low(T.id)} you made.`, s.id, `${T.id} arrow helm`);
      }
      if (T.queued) { const i = s.queue.findIndex((q) => q.id === T.id); if (--s.queue[i].n <= 0) s.queue.splice(i, 1); }
      if (--T.n <= 0) { s.task = null; if (s.queue.length) nextCraft(w, s); }
      break;
    }
    case 'steal': {
      if ((T.t += dt) < D.THEFT_TIME) break;
      s.task = null;
      theft(w, s, settler(w, T.from), T);
      break;
    }
    case 'build': {
      if ((T.t += dt) < BUILDINGS[T.b].time) break;
      s.task = null;
      if (!cannotBuild(w, s, T.b, T.x, T.y)) finishBuilding(w, s, T.b, T.x, T.y);
      break;
    }
    case 'raise': {
      const c = towerOf(w, s);
      if (c && (T.t += dt) < STAGES[c.level + 1]?.time) break;
      s.task = null;
      if (!cannotRaise(w, s)) raiseUp(w, s, c);
      break;
    }
  }
}

// Lay the tile underfoot, if there is something to lay it with. Roads go around rocks,
// veins and living plants, so nobody can pave over a resource. Fish make way for a bridge.
export const pavable = (w, i) => !w.road[i] && (w.ground[i] === WATER || (!w.left[i] && (!w.kind[i] || w.kind[i] === 1 || w.kind[i] === 5)));
function pave(w, s) {
  const i = at(s.x, s.y);
  if (!pavable(w, i) || pileAt(w, s.x, s.y, 0.7)) return;
  const wet = w.ground[i] === WATER, [[id, n]] = Object.entries(wet ? D.ROAD.water : D.ROAD.land);
  if (stock(s, null, id) < n) {
    s.paving = false;
    if (!s.mind) { s.task = null; say(w, `The road stops here: you are out of ${ITEMS[id].name.toLowerCase()}s.`, s.id, `road ${id}:0 ban`); }
    return;
  }
  useUp(s, null, id, n); w.road[i] = 1; w.roads.push(i); w.kind[i] = 0; w.left[i] = 0;
}

function finishBuilding(w, s, k, x, y) {
  const here = marketOf(w, x, y);
  for (const [i, q] of Object.entries(BUILDINGS[k].in)) useUp(s, k === 'market' ? null : marketNear(w, s) ?? here, i, q);
  const i = at(x, y);
  w.kind[i] = 0;
  if (k === 'market') {
    const m = addMarket(w, x, y, s.id);
    for (const [id, q] of Object.entries(BUILDINGS.market.in)) gift(w, s, m, id, q * 0.5);
    s.home = m.id; refreshZones(w);
    makeWay(w, (p) => onSquare(m, p.x, p.y, 1.6));   // perhaps from a ruin close by
    say(w, `${s.name} founded ${m.name}.`, s.id, 'person arrow castle');
  } else {
    w.buildings.push({ id: w.nextId++, k, x, y, owner: s.id, market: here.id, look: 1, born: w.t });
    s.home = here.id;   // you live where your house is
    if (k !== 'house' || !s.mind) say(w, `${s.name} built a ${BUILDINGS[k].name.toLowerCase()} in ${here.name}.`, s.id, `person arrow ${k}`);
  }
}

// Treasures that lie where something is going to stand are put down beside it.
function makeWay(w, stands) {
  for (const o of w.settlers) for (const id in o.piles) if (stands(o.piles[id])) { const p = o.piles[id]; delete o.piles[id]; o.piles[id] = pileSpot(w, o, market(w, +id), p); }
}

// ---- bases. A tower of yours is a city for one, as soon as it is more than a ruin.
function raiseUp(w, s, c) {
  for (const [id, n] of Object.entries(STAGES[c.level + 1].in)) useUp(s, baseAt(w, c), id, n);
  grow(w, c, c.level + 1);
  if (c.level === STAGE.tower) moveHome(w, s, foundBase(w, s, c));
  refreshZones(w);
  say(w, `${c.name} ${STAGES[c.level].has}.`, s.id, `hammer arrow stage${c.level}`);
}
export function grow(w, c, level) {
  if (level > c.level && level > STAGE.tower) {   // it takes up more ground than it did
    c.level = level;
    for (const i of footTiles(c)) { w.kind[i] = 0; w.left[i] = 0; }
    makeWay(w, (p) => onFoot(c, p.x, p.y));
  }
  c.level = level;
}
export function foundBase(w, s, c) {
  const m = baseAt(w, c) ?? addMarket(w, c.x, c.y, s.id, c);
  if (m.founder !== s.id) { m.given = {}; m.shelf = {}; m.founder = s.id; }
  refreshZones(w);
  return m;
}
// Everything they kept where they lived comes along.
export function moveHome(w, s, m) {
  const from = market(w, s.home);
  s.home = m.id;
  if (from && from !== m) {
    keepLog(w, s);
    for (const b of w.bids.filter((o) => o.to === s.id && o.m === from.id)) endBid(w, b);
    for (const [id, n] of Object.entries(s.chests[from.id] ?? {})) put(chest(s, m), id, n);
    delete s.chests[from.id]; delete s.piles[from.id];
    s.upgrades[m.id] = Math.max(s.upgrades[m.id] ?? 0, s.upgrades[from.id] ?? 0); delete s.upgrades[from.id];
    seenBox.set(s, plain(s));   // it has only changed places
  }
  keepPiles(w, s);
}
function raze(w, b) { w.buildings.splice(w.buildings.indexOf(b), 1); w.bare.push(at(b.x, b.y)); }
// The house comes down. Its parts go into the bag, and what does not fit into the chest.
function takeHouse(w, s, m, b) {
  raze(w, b);
  for (const [id, n] of Object.entries(BUILDINGS.house.in)) { const q = Math.min(n, Math.max(0, room(s) - load(s))); if (q) put(s.inv, id, q); if (n > q) put(chest(s, m), id, n - q); }
}
// A base that its master has lost. Whoever is still welcome in cities goes back to one.
export function abandon(w, s, m) {
  if (s.home === m.id) goBack(w, s);
  refreshZones(w); keepPiles(w, s);
}
// Whoever lives at a base that is no longer theirs finds a place in the nearest city, if any will have them.
function goBack(w, s) {
  const m = market(w, s.home), [near] = s.out || !m.tower || houseOf(w, s, m) ? [] : cities(w).sort((a, b) => ruined(a) - ruined(b) || dist(a, m) - dist(b, m));
  if (near) s.home = near.id;
}

// ---- outcasts. Whoever strikes someone who did them no wrong has no place in any city from then on, and neither has
// whoever has grown too dark. s.out is when they last gave cause, or 0.
export function castOut(w, s, deed) {
  const was = s.out; s.out = Math.max(w.t, 1);
  if (was) return;
  for (const q of w.quests.filter((o) => o.by === s.id && !market(w, o.m).tower)) endQuest(w, q);
  for (const l of w.listings.filter((o) => o.by === s.id && !market(w, o.m).tower)) endListing(w, l);
  for (const m of cities(w)) for (let b; (b = houseOf(w, s, m));) takeHouse(w, s, m, b);
  if (s.mind) { s.mind.trip = null; s.mind.goal = null; if (s.task?.k !== 'fight') s.task = null; }
  if (!s.mind) say(w, deed ? 'You struck first. No city has a place for you now, and your house is taken down. Make a tower your own.' : 'Nobody wants you for a neighbour any more. Your house is taken down. Make a tower your own.', s.id, 'person arrow castle ban arrow tower');
  const m = market(w, s.home);
  if (!m.tower) for (const o of w.settlers) if (!o.mind && o !== s && o.home === m.id) say(w, deed ? `${s.name} struck first, and is cast out of ${m.name}.` : `${s.name} is cast out of ${m.name}. Nobody wants them for a neighbour.`, o.id, `person arrow castle ban`);
}
export function letIn(w, s) {
  s.out = 0; goBack(w, s);
  if (!s.mind) say(w, 'The cities have a place for you again.', s.id, 'person arrow castle check');
}
// Whether o has given s any cause to strike.
export const deserves = (w, s, o) => !!o.out || w.t - (s.wronged[o.id] ?? -1e9) < D.WRONGED;
function blame(w, s, o) {   // s has struck o
  if (deserves(w, s, o)) return;
  if (!(w.t - (o.wronged[s.id] ?? -1e9) < D.WRONGED)) s.shadow = Math.min(1, s.shadow + D.DEED);
  o.wronged[s.id] = w.t;
  castOut(w, s, true);
}

// Carry on with the next node of the same kind, if one is close.
function nextNode(w, s, k) {
  s.task = null;
  const n = s.mind ? null : findNode(w, s.x, s.y, k, 7);
  if (n) act(w, s.id, 'gather', { i: n.i });
}

// Beasts keep out of every zone, and settlers can hurt nobody whom a city protects. Raiders can, but only if struck first.
export function hurtSettler(w, s, dmg, from) {
  if (from.k ? !from.camp && zoneAt(w, s.x, s.y) : safe(w, s)) return;
  if (!from.k) blame(w, from, s);
  s.hp -= dmg * (1 - power(s, 'armor')); s.hurtAt = w.t; s.foe = { id: from.id, prey: !!from.k, t: w.t };
  if (!s.mind && (!s.task || s.task.queued)) act(w, s.id, from.k ? 'hunt' : 'attack', { id: from.id });
  if (s.hp <= 0) die(w, s, from);
}

// Somewhere dry just outside the zone of a city.
function wildSpot(w, m) {
  for (let n = 0; n < 60; n++) { const a = rand(w) * 6.28, r = m.reach + between(w, 5, 9 + n / 4), x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r; if (inside(x, y) && w.ground[at(x, y)] !== WATER && !zoneAt(w, x, y)) return { x, y }; }
  return { x: m.x, y: m.y + 1.5 };
}

// Extraction rules: whatever you carried or wore stays where you fell, for anyone.
function die(w, s, from) {
  const inv = { ...s.inv };
  for (const id of Object.values(s.eq)) if (id) put(inv, id, 1);
  if (Object.keys(inv).length) w.drops.push({ id: w.nextId++, x: s.x, y: s.y, inv, of: s.name, by: s.id, gone: w.t + D.BAG_LIFE });
  // You wake at the door of your house, or in the city where you live. If that is a ruin it is the nearest city that can
  // still protect you, and an outcast without a base wakes in the wild not far away.
  let h = market(w, s.home) ?? w.markets[0];
  if (ruined(h) || !welcome(s, h) || (h.tower && !houseOf(w, s, h))) h = cities(w).filter((m) => !ruined(m)).sort((a, b) => dist(a, s) - dist(b, s))[0] ?? h;
  const door = houseOf(w, s, h), bed = welcome(s, h) ? { x: (door ?? h).x + between(w, -2, 2) * (door ? 0.4 : 1), y: (door ?? h).y + 1.5 } : wildSpot(w, h);
  const by = from.k ? `${/^[aeiou]/.test(from.k) ? 'an' : 'a'} ${ANIMALS[from.k].name.toLowerCase()}` : from.name;
  if (!from.k) { from.kills++; from.task = null; did(w, from, 'defeat', s.id); if (w.t - (s.wronged[from.id] ?? -1e9) < D.WRONGED && !s.out) from.shadow = Math.min(1, from.shadow + D.MURDER); }
  if (!s.mind) say(w, `You were killed by ${by}. Everything you carried and wore is where you fell.`, s.id, `${from.k ?? 'person'} skull arrow sack`);
  else if (!from.k) say(w, `${from.name} robbed and killed ${s.name}.`, null, 'person swords skull');
  s.fell = { x: s.x, y: s.y, t: w.t };
  Object.assign(s, { inv: {}, eq: {}, queue: [], hp: D.HP, task: null, paving: false, ...bed, deaths: s.deaths + 1 });
  if (s.mind) { s.mind.trip = null; s.mind.next = w.t + 5; }
  w.deaths++;
}

// ---------------------------------------------------------------- wildlife

function spawnAnimal(w, first = false) {
  if (w.animals.filter((a) => !a.camp).length >= D.ANIMAL_CAP) return;
  const x = between(w, 2, SIZE - 2), y = between(w, 2, SIZE - 2), g = w.ground[at(x, y)];
  if (g < 2) return;
  // Wildlife keeps clear of cities and of people, and breeds where there is some left.
  for (const m of w.markets) if (Math.hypot(m.x - x, m.y - y) < m.reach + 2) return;
  if (!first) {
    if (w.settlers.some((s) => Math.hypot(s.x - x, s.y - y) < 10)) return;
    const near = w.animals.filter((a) => !a.dead && Math.hypot(a.x - x, a.y - y) < 14).length;
    if (near > 7 || rand(w) > 0.3 + near * 0.2) return;
  }
  const away = Math.hypot(w.start.x - x, w.start.y - y), r = rand(w);
  // Wolves come from some way out, bears from the woods beyond, and wargs from further still.
  const wild = g === FOREST || g === HILL, fits = ({ away: far = 0, shy = 0, most = 999 }, k) => away > far && !w.markets.some((m) => dist(m, { x, y }) < m.reach + shy) && w.animals.filter((a) => a.k === k).length < most;
  const lives = (k) => fits(ANIMALS[k], k), k = r < (wild ? 0.34 : 0.12) && lives('wolf') ? (rand(w) < 0.5 && lives('warg') ? 'warg' : 'wolf') : r < 0.6 ? 'deer' : r < 0.8 ? 'boar' : wild && lives('bear') ? 'bear' : 'deer';
  w.animals.push({ id: w.nextId++, k, x, y, hp: ANIMALS[k].hp, dir: 1, until: 0, tx: x, ty: y, foe: null, hitAt: 0 });
}

function hurtAnimal(w, a, dmg, s) {
  a.hp -= dmg; a.hurtAt = w.t;
  if (a.camp) struck(w, a, s, a.hp <= 0); else if (ANIMALS[a.k].temper === 'flees') flee(w, a, s); else a.foe = s.id;
  if (a.hp > 0 || a.dead) return;
  a.dead = true; a.left = ANIMALS[a.k].swings ?? 0; a.gone = w.t + 150;
  did(w, s, 'hunt', a.k);
  if (a.camp) { if (!a.left) s.task = null; felled(w, a, s); a.coins = 0; }
}
function flee(w, a, s) { const l = Math.hypot(a.x - s.x, a.y - s.y) || 1; a.tx = a.x + ((a.x - s.x) / l) * 6 + between(w, -2, 2); a.ty = a.y + ((a.y - s.y) / l) * 6 + between(w, -2, 2); a.until = w.t + 2; a.run = true; }

function stepAnimal(w, a, dt) {
  if (a.dead) return;
  const K = ANIMALS[a.k], shy = a.leash ? 0 : (K.shy ?? 0) * 0.7;   // the wildest turn back long before they reach a city
  if (a.foe) {
    const s = settler(w, a.foe), d = s ? dist(a, s) : 99;
    if (!s || d > (a.leash ?? 11) || zoneAt(w, s.x, s.y) || (shy && w.t - (a.hurtAt ?? -99) > 6 && w.markets.some((m) => dist(m, a) < m.reach + shy))) a.foe = null;
    else if (d > 1) return toward(w, a, s.x, s.y, K.speed * dt);
    else { if (w.t - a.hitAt > 1.2) { a.hitAt = w.t; hurtSettler(w, s, K.dmg * between(w, 0.7, 1.3), a); } return; }
  }
  if (w.t >= a.until) {
    a.run = false; a.until = w.t + between(w, 1.5, 5);
    const m = w.markets.find((o) => dist(o, a) < o.reach + 1 + shy), near = K.sight && !(m && shy) && w.settlers.find((s) => dist(s, a) < K.sight && !zoneAt(w, s.x, s.y));
    if (near && K.temper === 'flees') flee(w, a, near);
    else if (near && K.temper === 'attacks') { a.foe = near.id; return; }
    else {
      a.tx = a.x + between(w, -3, 3); a.ty = a.y + between(w, -3, 3);
      if (m) { const d = dist(m, a) || 1, far = Math.min(8, d); a.tx = a.x + ((a.x - m.x) / d) * far; a.ty = a.y + ((a.y - m.y) / d) * far; }
    }
    if (!inside(a.tx, a.ty) || w.ground[at(a.tx, a.ty)] === WATER) { a.tx = a.x; a.ty = a.y; }
  }
  toward(w, a, a.tx, a.ty, (a.run ? K.speed : 0.7) * dt);
}

// ---------------------------------------------------------------- once a second

function everySecond(w) {
  const keep = Math.exp(-D.UPKEEP_PER_DAY / DAY);
  for (const m of w.markets) {
    for (const k in m.supplies) m.supplies[k] *= keep;
    for (const k in m.given) { m.given[k] *= keep; if (m.given[k] < 0.5) delete m.given[k]; }
  }
  refreshZones(w);
  for (const m of w.markets) { const goal = Math.max(0, Math.min(1, (m.reach - D.REACH_BASE) / 5)); m.look += (goal - m.look) / 60; cityQuests(w, m); }
  // Buildings outside a zone fall into neglect. Taken back in, they are soon put right.
  for (const b of w.buildings) b.look = Math.max(0, Math.min(1, b.look + (zoneAt(w, b.x, b.y) ? 1 / 60 : -1 / 400)));
  for (const q of [...w.quests]) if (w.t > q.ends) endQuest(w, q);
  for (const l of [...w.listings]) if (w.t > l.ends) endListing(w, l);
  for (const b of [...w.bids]) if (w.t > b.ends) endBid(w, b);
  // Nothing grows back inside a city.
  for (let n = 0; n < (SIZE * SIZE) / 90; n++) {
    const i = Math.floor(rand(w) * SIZE * SIZE);
    if (w.kind[i] && !w.left[i] && (!w.zone[i] || w.markets[w.zone[i] - 1].tower) && w.t - w.spentAt[i] > D.REGROW && !pileAt(w, (i % SIZE) + 0.5, Math.floor(i / SIZE) + 0.5, 0.7)) w.left[i] = NODES[w.kind[i]].amount;
  }
  for (const s of w.settlers) { keepPiles(w, s); keepLog(w, s); }
  spawnAnimal(w);
  towerSecond(w);
  dailySecond(w);
  if (Math.floor(w.t / DAY) >= w.econ.days.length) w.econ.days.push(summary(w));
}

// The city asks for whatever it is shortest of, and pays the base price in new coins.
function cityQuests(w, m) {
  if (m.tower || w.quests.filter((q) => q.m === m.id && !q.by).length >= 2) return;
  const [k] = Object.entries(m.supplies).filter(([k]) => w.t > (m.questAt[k] ?? 0) && !w.quests.some((q) => q.m === m.id && !q.by && ITEMS[q.item].supply === k)).sort((a, b) => a[1] - b[1])[0] ?? [];
  if (!k) return;
  // A city far from any water does not ask for fish.
  const item = pick(w, SUPPLIES[k].raw.filter((id) => RAW[id].tool !== 'rod' || findNode(w, m.x, m.y, 6, 35)));
  w.quests.push({ id: w.nextId++, m: m.id, by: 0, item, want: Math.ceil(100 / ITEMS[item].value), got: 0, each: ITEMS[item].value, ends: w.t + D.QUEST_LIFE });
}

function summary(w) {
  const { made, burned, index, traded } = w.econ;
  return { coins: Math.round(circulating(w)), made: Math.round(made.sales + made.cityQuests + made.daily), burned: Math.round(burned.shop + burned.tax + burned.mounts + burned.chests + burned.left + burned.hire), index: +index.toFixed(2), traded: Math.round(traded), markets: cities(w).length, reach: cities(w).map((m) => +m.reach.toFixed(1)), roads: w.roads.length, houses: w.buildings.filter((b) => b.k === 'house').length, deaths: w.deaths };
}
