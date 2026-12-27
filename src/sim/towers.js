// The towers, and who holds them. They stand spread over the land from the first day, and treasure is only ever
// gathered beside them, so that is where six races of monsters settle. Goblins, kobolds and orcs go out to steal
// from cities and bring it back to the chest there. Trolls, the dead and dragons stay over what they have. A band
// that is strong enough takes a richer tower from a weaker one, and settlers can make one their own as well: by
// frightening whoever holds it, by paying them, or by walking into one that stands empty. An empty one is a ruin, and
// its new master builds it up again, level by level, until it is a castle, see STAGES. In a tower of their own, `race`
// is who lives there. In one with a master it is null, and `slots` says who serves in each of the places it has.
import * as D from './data.js';
import { rand, pick, between, at, inside, dist, ruined, heightAt, findRoute, zoneAt, GRASS, WATER } from './world.js';
import * as S from './sim.js';

const { ITEMS, SUPPLIES, SIZE, DAY, RACES, ANIMALS, STAGE, NODES, baseOf } = D;
const NAMES = ['Duskwatch', 'The Grey Needle', 'Stormtooth', 'The Last Lantern', 'Cold Beacon', 'Owlstone', 'The Broken Finger', 'Highmoor Tower', 'Thornkeep', 'The Salt Spire', 'Hollowcrown', 'The Blind Keep', 'Ironcandle', 'The Widow’s Watch', 'Blackstair', 'Crowsperch'];

const tower = (w, id) => w.towers.find((c) => c.id === id);
export const band = (w, c) => w.animals.filter((a) => a.camp === c.id && !a.dead && a.job !== 'leave');
const serves = (w, c, i) => band(w, c).filter((a) => a.slot === i);
const worth = (bag) => Object.entries(bag ?? {}).reduce((a, [id, n]) => a + ITEMS[id].value * n, 0);
export const hoardValue = (c) => worth(c.hoard) + c.coins;
const raceOf = (c) => RACES[c.race], one = (a) => `${/^[aeiou]/.test(a.k) ? 'an' : 'a'} ${a.k}`, One = (a) => one(a).replace(/^a/, 'A'), Many = (k) => RACES[k].many.replace(/^./, (l) => l.toUpperCase());

// ---------------------------------------------------------------- the towers

// The ground they and their yard take up. The tower itself stands behind the yard, what is built on to it
// beside it, and walls go around it all.
export const walled = (c) => c.level >= STAGE.walls;
export const onFoot = (c, x, y, room = 0) => { const dx = Math.abs(x - c.x) - room, dy = y - c.y; return walled(c) ? dx < 4.8 && dy > -6.6 - room && dy < 3.6 + room : dx < (c.level > STAGE.tower ? 4.4 : 3.1) && dy > -4.6 - room && dy < 2.1 + room; };
// Inside the walls, by the gate, there is room for the treasure of whoever lives there.
export const inCourt = (c, x, y) => walled(c) && Math.abs(x - c.x) < 3.6 && y - c.y > 1.4 && y - c.y < 2.6;
export function footTiles(c) {
  const list = [];
  for (let dy = -7; dy <= 4; dy++) for (let dx = -5; dx <= 5; dx++) { const x = Math.floor(c.x) + dx + 0.5, y = Math.floor(c.y) + dy + 0.5; if (inside(x, y) && onFoot(c, x, y)) list.push(at(x, y)); }
  return list;
}

export const noSlots = () => Array.from(D.STAGES.slice(1), () => ({ k: null, at: 0 }));   // `at`: when the next one can come

// The same land always has the same towers, unless something was built there before they were. The first few stand
// near enough to where everyone starts to be seen in the first days.
export function raiseTowers(w) {
  const own = { rng: (w.seed * 40503 + 977) >>> 0 }, cities = w.markets.filter((m) => !m.tower);
  for (let apart = D.TOWER_APART; w.towers.length < D.TOWERS && apart > 12; apart -= 5) for (let n = 0; n < 2500 && w.towers.length < D.TOWERS; n++) {
    const p = { x: Math.floor(between(own, 8, SIZE - 8)) + 0.5, y: Math.floor(between(own, 9, SIZE - 8)) + 0.5 }, d = dist(p, w.start);
    if (d < D.TOWER_AWAY || d > (w.towers.length < 3 ? 48 : 999) || w.towers.some((c) => dist(c, p) < apart)) continue;
    if (cities.some((m) => heightAt(m, p.x, p.y) > -10) || footTiles({ ...p, level: STAGE.castle }).some((i) => w.ground[i] === WATER || w.road[i])) continue;
    if (w.ground[at(p.x, p.y)] < GRASS || w.buildings.some((b) => dist(b, p) < 7) || w.settlers.some((s) => Object.values(s.piles).some((q) => dist(q, p) < 7))) continue;
    w.towers.push({ id: w.nextId++, name: NAMES[w.towers.length % NAMES.length], ...p, level: 0, race: null, master: null, since: 0, slots: noSlots(), hunger: 0, hoard: {}, coins: 0, seen: {}, bond: {}, paid: {}, breedAt: 0, raidAt: 0, covetAt: 0 });
  }
  clearFeet(w);
}
export function clearFeet(w) { for (const c of w.towers) for (const i of footTiles(c)) { w.kind[i] = 0; w.left[i] = 0; } }

// Every second. Bands come one at a time, the lesser ones first.
export const bandsFor = (w) => Math.min(D.BAND_MOST, Math.ceil(w.settlers.length / D.BAND_PER));
export function towerSecond(w) {
  if (w.t > w.bandAt) {
    w.bandAt = w.t + D.BAND_EVERY;
    const many = (r) => w.towers.filter((c) => c.race === r && !c.master).length, next = Object.keys(RACES).sort((a, b) => many(a) - many(b))[0];
    if (many(next) < bandsFor(w)) settle(w, next);
  }
  for (const c of w.towers) {
    for (const id in c.bond) if (+id !== c.master) { c.bond[id] *= Math.exp(-1 / (D.BOND_DAYS * DAY)); if (Math.abs(c.bond[id]) < 0.02) delete c.bond[id]; }
    for (const s of w.settlers) if (!s.mind && dist(s, c) < 20) c.seen[s.id] = true;
    if (c.master) { if (c.level && !S.peace(w, c.x, c.y)) service(w, c, S.settler(w, c.master)); continue; }
    if (!c.race) continue;
    const R = raceOf(c), folk = band(w, c), guards = folk.filter((a) => a.job === 'guard');
    if (folk.length) c.cleared = false;   // only opening the chest with all of them dead rids a tower of them
    if (c.cleared && !hoardValue(c)) {
      w.bandAt = Math.max(w.bandAt, w.t + Math.max(D.BAND_EVERY, R.breed / 2));
      for (const id in c.seen) S.say(w, `${c.name} is empty. Its ${R.many} are gone.`, +id, `${c.race} skull check`);
      c.race = null; c.cleared = false; c.bond = {}; c.level = STAGE.ruin;
      continue;
    }
    const pretty = R.band > 1 && finery(c.hoard), bare = pretty && guards.find((a) => !a.hat && dist(a, c) < 5);
    if (bare) { S.put(c.hoard, pretty, -1); bare.hat = pretty; }
    if (S.peace(w, c.x, c.y)) continue;   // a city has grown over it: nobody new comes
    if (folk.length < R.band && w.t > c.breedAt) { c.breedAt = w.t + R.breed; hatch(w, c); }
    if (hoardValue(c) < R.rich && rand(w) < guards.length * D.BAND_WORK) S.put(c.hoard, pick(w, R.keeps), 1);
    if (R.raids && w.t > c.raidAt) raid(w, c, guards);
    if (w.t > c.covetAt) covet(w, c, folk);
  }
}

// They settle where nobody is, as far from cities as they like it, and build the tower up to what they need.
function settle(w, race) {
  const R = RACES[race], [near, far] = R.far, off = (c) => { const d = Math.min(...w.markets.filter((m) => !m.tower).map((m) => dist(m, c))); return Math.max(0, near - d, d - far); };
  const free = (o) => !o.race && (!o.master || (!o.level && dist(S.settler(w, o.master), o) > 20));   // a ruin is yours until someone else moves in
  const c = w.towers.filter((o) => free(o) && !S.peace(w, o.x, o.y) && off(o) < 20).map((o) => [off(o) + rand(w), o]).sort((a, b) => a[0] - b[0])[0]?.[1];
  if (!c) return;
  if (c.master) {
    if (!S.settler(w, c.master).mind) S.say(w, `${Many(race)} have moved into ${c.name}, which you had left a ruin.`, c.master, `${race} arrow stage0`);
    lose(w, c);
  }
  arrive(w, c, race, Math.max(1, R.band - 1));
  while (hoardValue(c) < R.rich / 3) S.put(c.hoard, pick(w, R.keeps), 1);   // they bring something along
}
export function arrive(w, c, race, n) {
  Object.assign(c, { race, cleared: false, bond: {}, paid: {}, breedAt: w.t + RACES[race].breed, raidAt: w.t + between(w, 0.4, 0.9) * DAY, covetAt: w.t + between(w, 0.7, 1.5) * D.COVET_EVERY });
  S.grow(w, c, Math.max(c.level, RACES[race].rank));
  while (n--) hatch(w, c);
}
function hatch(w, c, k = c.race, x = c.x + between(w, -2, 2), y = c.y + between(w, 0.6, 2), more = {}) {
  w.animals.push({ id: w.nextId++, k, camp: c.id, job: 'guard', ...more, x, y, hp: ANIMALS[k].hp, dir: 1, until: 0, tx: x, ty: y, foe: null, hitAt: 0, hurtAt: -99, runs: 0, t: 0 });
}

// ---------------------------------------------------------------- whose tower it is

// The tower of a master is a base: a city of its own in all but the peace. w.markets holds it, with `tower` set to
// the tower that it is.
export const baseAt = (w, c) => w.markets.find((m) => m.tower === c.id) ?? null;
export const towerOf = (w, s) => w.towers.find((c) => c.master === s.id) ?? null;
const here = (w, c) => band(w, c).filter((a) => dist(a, c) < 20 && a.job !== 'follow');
export const strength = (folk) => folk.reduce((a, o) => a + RACES[o.k].nerve * (0.5 + (0.5 * o.hp) / ANIMALS[o.k].hp), 0);
const dread = (s) => might(s) * (1 + s.shadow);
// What stands against whoever wants it: its folk and the walls, and in one with a master every level it has, and the
// master too.
export function hold(w, c) {
  const lord = c.master && S.settler(w, c.master), folk = strength(here(w, c)), levels = lord ? c.level : walled(c) && folk ? 1 : 0;
  return folk + levels * D.WALLS * (walled(c) ? 2 : 1) + (lord && dist(lord, c) < 14 ? dread(lord) : 0);
}
// How many of them come along when their master calls.
export const escort = (c, n) => Math.ceil(n * (c.level >= STAGE.barracks ? 1 : D.ESCORT));
// From 1 on they are so afraid of a settler that they do as they are told.
export function awe(w, c, s) {
  const all = hold(w, c), own = towerOf(w, s);
  return !all ? 9 : here(w, c).some((a) => RACES[a.k].fearless) ? 0 : (dread(s) + (own && own !== c ? strength(band(w, own).filter((a) => a.job === 'follow' && dist(a, s) < 12)) : 0)) / all;
}
export function cannotClaim(w, c, s) {
  const city = S.peace(w, c.x, c.y);
  return c.master === s.id ? `${c.name} is yours already.` : city ? 'A city has grown around it.' : awe(w, c, s) >= 1 ? null
    : c.race && raceOf(c).fearless ? `The ${raceOf(c).many} fear nobody.` : `${c.race ? `The ${raceOf(c).many}` : 'Those'} of ${c.name} do not fear you enough.`;
}
// What a band asks for its tower, in coins: for themselves, and friends ask for less, and for half of what it took to build. The dead want nothing.
export const priceOf = (c, s) => (raceOf(c)?.cost ? Math.round(D.HIRE * raceOf(c).cost * (1 - 0.5 * Math.max(0, bond(c, s))) + D.STAGES.slice(1, c.level + 1).reduce((a, o) => a + D.BUILT * worth(o.in), 0)) : null);

// It is theirs now, and unless it is a ruin they have a base at once. Whoever had it loses it, and they give up any
// other tower they had. If they lived there, or nowhere, they live here from now on. Those who live there serve them.
export function take(w, c, s) {
  const had = towerOf(w, s), lived = had && baseAt(w, had)?.id === s.home;
  if (c.master) {
    const old = S.settler(w, c.master);
    if (!old.mind) S.say(w, `${s.name} has taken ${c.name} from you.`, old.id, 'person arrow tower ban');
    lose(w, c);
  } else if (!band(w, c).length) c.level = STAGE.ruin; else enlist(w, c);
  Object.assign(c, { race: null, master: s.id, since: w.t, hunger: 0, raidAt: Math.max(c.raidAt, w.t + DAY / 2) }); c.bond[s.id] = 1; c.seen[s.id] = true;
  if (c.level) { const m = S.foundBase(w, s, c); if (s.out || lived) S.moveHome(w, s, m); }
  if (had && had !== c) fall(w, had);
  for (const a of band(w, c)) Object.assign(a, { foe: null, by: null, hurtAt: -99, runs: 0, via: null, ...(a.job === 'raid' || a.job === 'march' ? { job: 'home' } : {}) });
}
// A band finds its places at the tower of a settler. Those for whom there is no room go away.
export function enlist(w, c) {
  const { rank, pack } = raceOf(c), folk = band(w, c); c.slots = noSlots();
  for (let i = c.level - 1; i >= rank - 1 && folk.length; i--) { c.slots[i].k = c.race; for (const a of folk.splice(0, pack)) a.slot = i; }
  for (const a of folk) go(a);
  c.race = null;
}
function go(a) { delete a.slot; Object.assign(a, { job: 'leave', foe: null, via: null, t: 0 }); }

// Nobody's any more. The strongest of those who served there hold it from now on, the others go away. If there is
// nobody, it is a ruin.
function fall(w, c, by = null) {
  const folk = band(w, c), race = folk.map((a) => a.k).sort((a, b) => RACES[b].rank - RACES[a].rank)[0] ?? null, s = S.settler(w, c.master);
  for (const a of folk) if (a.k !== race) go(a); else { delete a.slot; if (a.job === 'follow' || a.job === 'farm') { a.job = 'home'; a.via = null; } }
  lose(w, c, by); delete c.bond[s.id];
  Object.assign(c, { race, slots: noSlots(), breedAt: w.t + (RACES[race]?.breed ?? 0), covetAt: w.t + D.COVET_EVERY });
  if (!race) c.level = STAGE.ruin;
}
// Its master has it no longer. What was kept there lies open, less what `by` takes of it.
function lose(w, c, by = null) {
  const s = S.settler(w, c.master), m = baseAt(w, c);
  c.master = null;
  if (!m || m.founder !== s.id) return;
  if (by) {
    S.keepLog(w, s);
    for (const [id, n] of Object.entries(s.chests[m.id] ?? {})) { const q = Math.ceil(n * D.PLUNDER); S.put(s.chests[m.id], id, -q); S.put(by.hoard, id, q); }
    const coins = s.home === m.id ? Math.floor(s.coins * D.PLUNDER) : 0;
    s.coins -= coins; by.coins += coins; S.keepLog(w, s, 'stolen'); if (coins && !s.mind) S.jot(w, s, m.id, 'stolen', 'coins', coins);
  }
  S.abandon(w, s, m);
}

// ---------------------------------------------------------------- those who serve a settler

export const sway = (s) => (S.power(s, 'weapon') / 6 / (1 - S.power(s, 'armor'))) * (1 + s.shadow);   // how frightening they are, whatever state they are in
// From 1 on, so many of them as serve together fear a settler enough to do as they are told. Some fear nobody.
export const cowed = (s, k) => (RACES[k].fearless ? 0 : sway(s) / (RACES[k].nerve * RACES[k].pack));
// How fond any of them, wherever they live, are of a settler.
export const fondness = (w, s, k) => Math.max(0, ...w.towers.filter((c) => c.race === k || (c.master === s.id && c.slots.some((o) => o.k === k))).map((c) => bond(c, s)));
// Out of fear or out of friendship. The dead know neither, and follow whoever the living have cast out.
export const willing = (w, s, k) => (!RACES[k].cost ? !!s.out : cowed(s, k) >= 1 || fondness(w, s, k) >= D.FRIENDS);
export function cannotRecruit(w, s, i, k) {
  const c = towerOf(w, s), R = Object.hasOwn(RACES, k ?? '') ? RACES[k] : null;
  return !c ? 'You have no tower.' : !c.level ? 'Nobody can live in a ruin. Build it up first.' : dist(c, s) > D.GIFT_RANGE ? 'Go closer to the tower.' : S.peace(w, c.x, c.y) ? 'A city has grown around it.'
    : !R || !c.slots[i] ? 'There is no such place.' : i >= c.level ? `That place opens at level ${i + 1}.` : R.rank > i + 1 ? `The ${R.many} want a place of level ${R.rank}.` : c.slots[i].k === k ? 'They serve you already.'
      : willing(w, s, k) ? null : !R.cost ? 'The dead follow only those whom every city has cast out.' : `The ${R.many} ${R.fearless ? 'fear nobody, and are' : 'do not fear you enough, and are'} no friends of yours yet.`;
}
export function recruit(w, c, i, k) {
  dismiss(w, c, i);
  c.slots[i].k = k;
  if (w.t > c.slots[i].at) { for (let n = 0; n < RACES[k].pack; n++) come(w, c, i); c.slots[i].at = w.t + RACES[k].breed; }
}
export function dismiss(w, c, i) { for (const a of serves(w, c, i)) go(a); c.slots[i].k = null; }
// One more comes walking, from where others of its kind live.
function come(w, c, i) {
  const { k } = c.slots[i], from = w.towers.filter((o) => o.race === k).sort((a, b) => dist(a, c) - dist(b, c))[0], turn = from ? Math.atan2(from.y - c.y, from.x - c.x) : rand(w) * 6.28;
  for (let n = 0; n < 40; n++) {
    const a = turn + between(w, -0.2, 0.2) * (1 + n / 3), r = D.towerReach(c.level) + between(w, 0, 3), x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
    if (n < 39 && (!inside(x, y) || w.ground[at(x, y)] === WATER)) continue;
    return hatch(w, c, k, ...(n < 39 ? [x, y] : [c.x, c.y + 1]), { slot: i, job: 'home', workAt: w.t + between(w, 5, 40) });
  }
}

const isFood = (id) => !ITEMS[id].slot, scraps = (bag) => Object.keys(bag).filter(isFood).sort((a, b) => ITEMS[a].value - ITEMS[b].value)[0];   // the least of what they have, first
export const larder = (c) => Object.keys(c.hoard).filter(isFood).reduce((a, id) => a + ITEMS[id].value * c.hoard[id], 0);   // what there is to eat
export const eats = (folk) => folk.reduce((a, o) => a + RACES[o.k].eats, 0);   // in coins' worth a day
export const hungry = (c, folk) => c.hunger > eats(folk) * D.HUNGRY;
function service(w, c, lord) {
  const folk = band(w, c), m = baseAt(w, c), need = eats(folk);
  c.hunger = Math.min(c.hunger + need / DAY, need * D.HUNGRY * 2);
  for (let id; c.hunger > 0 && (id = scraps(c.hoard));) { S.put(c.hoard, id, -1); c.hunger -= ITEMS[id].value; }
  const fed = !hungry(c, folk);
  c.bond[lord.id] = Math.max(-1, Math.min(1, bond(c, lord) + (fed ? 1 : -1) * (D.MOOD / DAY)));
  if (!fed && bond(c, lord) < D.AT_PEACE) {   // those who eat the most are the first to go, unless they are too afraid
    const i = c.slots.map((o, n) => n).filter((n) => c.slots[n].k && RACES[c.slots[n].k].eats && cowed(lord, c.slots[n].k) < 1).sort((a, b) => eats(serves(w, c, b)) - eats(serves(w, c, a)))[0];
    if (i !== undefined) {
      if (!lord.mind) S.say(w, `The ${RACES[c.slots[i].k].many} of ${c.name} are hungry, and leave you.`, lord.id, `${c.slots[i].k}_mad arrow boot`);
      dismiss(w, c, i); c.bond[lord.id] = D.FRIENDS;
    }
  }
  c.slots.forEach((o, i) => { if (o.k && i < c.level && fed && w.t > o.at && serves(w, c, i).length < RACES[o.k].pack) { come(w, c, i); o.at = w.t + RACES[o.k].breed; } });
  if (lord.out && w.t > c.raidAt) raid(w, c, folk.filter((a) => a.job === 'guard' && RACES[a.k].raids));
  // Now and then each goes out into the zone and brings something home, as long as there is room for more.
  if (larder(c) < D.LARDER * c.level) for (const a of folk) if (a.job === 'guard' && !a.foe && w.t > (a.workAt ?? 0)) {
    const i = crop(w, c, m, folk);
    a.workAt = w.t + (DAY / D.OUTINGS) * between(w, 0.7, 1.3);
    if (i !== null) Object.assign(a, { job: 'farm', node: i, via: null, t: 0 });
  }
}
// What grows or lies closest to the tower in its zone, more or less, and that nobody else is after.
function crop(w, c, m, folk) {
  const r = Math.ceil(m.reach), z = w.markets.indexOf(m) + 1, busy = new Set(folk.filter((a) => a.job === 'farm').map((a) => a.node)); let best = null, top = 99;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = c.x + dx, y = c.y + dy, i = inside(x, y) ? at(x, y) : -1;
    if (i < 0 || !w.left[i] || zoneAt(w, x, y) !== z || NODES[w.kind[i]].water || busy.has(i)) continue;
    const v = Math.hypot(dx, dy) + rand(w) * 4;
    if (v < top) { top = v; best = i; }
  }
  return best;
}

// ---------------------------------------------------------------- the stronger takes the richer

const riches = (w, c) => { const lord = c.master && S.settler(w, c.master), m = lord && baseAt(w, c); return hoardValue(c) + (m ? S.treasure(lord, m) : 0); };
function covet(w, c, folk) {
  const R = raceOf(c), mine = strength(folk), have = riches(w, c), cities = w.markets.filter((m) => !m.tower);
  c.covetAt = w.t + between(w, 0.6, 1.4) * D.COVET_EVERY;
  if (folk.length < R.band - 1 || folk.some((a) => a.job !== 'guard' || dist(a, c) > 14)) return;
  const spared = (o) => o.master && (o.level < R.rank || w.t < o.since + D.SETTLE_IN);   // they leave a settler alone whose tower is too small for them, or new
  const best = w.towers.filter((o) => o !== c && dist(o, c) < 110 && !S.peace(w, o.x, o.y) && !spared(o) && riches(w, o) > have * D.COVET + D.COVET_MORE && mine > hold(w, o) * 1.2 && cities.every((m) => dist(m, o) > R.far[0] * 0.5))
    .sort((a, b) => riches(w, b) - riches(w, a))[0];
  if (!best) return;
  // All they have comes along, so whoever stops them on the way can have it.
  for (const a of folk) Object.assign(a, { job: 'march', to: best.id, sack: {}, coins: 0, via: null, foe: null });
  Object.entries(c.hoard).forEach(([id, n], i) => S.put(folk[i % folk.length].sack, id, n));
  folk[0].coins = c.coins; c.hoard = {}; c.coins = 0;
  const lord = best.master && S.settler(w, best.master);
  if (lord && !lord.mind) S.say(w, `${Many(c.race)} from ${c.name} are marching on ${best.name}!`, lord.id, `${c.race}_mad arrow tower`);
}
// Nobody fights over it: monsters never do. The weaker look at the stronger, and go to the tower those have left. What
// is taken like this loses a level.
function storm(w, c, o) {
  const comers = band(w, c).filter((a) => a.job === 'march'), there = band(w, o), lord = o.master && S.settler(w, o.master), won = strength(comers) > hold(w, o), known = new Set([...Object.keys(o.seen).map(Number), ...(lord ? [lord.id] : [])]);
  const news = (text, pic) => { for (const id of known) if (!S.settler(w, id)?.mind) S.say(w, text, id, pic); };
  if (!won) { for (const a of comers) Object.assign(a, { job: 'home', via: null }); news(`${Many(c.race)} came for ${o.name}, and went away again.`, `${c.race}_afraid arrow boot`); return; }
  news(`${Many(c.race)} have taken ${o.name}${lord ? ` from ${lord.mind ? lord.name : 'you'}` : there.length ? ` from the ${raceOf(o).many}` : ''}.`, `${c.race} arrow tower${there.length ? ` arrow ${there[0].k}_afraid` : ''}`);
  const had = o.level - (lord || there.length ? 1 : 0);
  if (lord) fall(w, o, o);
  const { race, bond, paid } = there.length ? o : { race: null };
  Object.assign(o, { race: c.race, breedAt: c.breedAt, raidAt: c.raidAt, raids: c.raids, covetAt: w.t + between(w, 1, 2) * D.COVET_EVERY });
  Object.assign(o, { bond: c.bond, paid: c.paid });
  S.grow(w, o, Math.max(had, RACES[c.race].rank));
  S.grow(w, c, race ? RACES[race].rank : STAGE.ruin);   // the weaker cannot keep up more than they need
  Object.assign(c, { race, bond: race ? bond : {}, paid: race ? paid : {}, raids: 0, breedAt: w.t + (RACES[race]?.breed ?? 0), covetAt: w.t + D.COVET_EVERY });
  for (const a of band(w, c)) {
    a.camp = o.id;
    if (a.job !== 'march') continue;
    for (const [id, n] of Object.entries(a.sack)) S.put(o.hoard, id, n);
    o.coins += a.coins; Object.assign(a, { job: 'guard', sack: null, coins: 0, via: null, until: 0 });
  }
  for (const a of there) if (a.job !== 'leave') { a.camp = c.id; if (a.job !== 'raid') a.job = 'home'; Object.assign(a, { via: null, foe: null }); }
}

// ---------------------------------------------------------------- greed, fear and friendship

export const bond = (c, s) => c.bond[s.id] ?? 0;   // -1 is hatred, 1 is friendship
export function warm(c, s, by) { c.bond[s.id] = Math.max(-1, Math.min(1, bond(c, s) + by)); }

export const might = (s) => (S.power(s, 'weapon') / 6) * (s.hp / D.HP) / (1 - S.power(s, 'armor'));
// Whether a settler could take on so many of a kind at once. They rarely all come at the same time.
export const couldBeat = (s, k, n) => 0.8 * (n * (n + 1) / 2) * (ANIMALS[k].hp / S.power(s, 'weapon')) * ANIMALS[k].dmg * (1 - S.power(s, 'armor')) / 1.2 < s.hp * 0.75 + 25 * Math.min(3, S.count(s.inv, 'salve'));
// What is in the bag tempts them, and finery that is worn. Arms and armour do the opposite.
const finery = (bag) => Object.keys(bag ?? {}).find((id) => ITEMS[id].slot === 'vanity');
export const greedOf = (c, s, k = c.race) => (RACES[k].greed ?? 1) + (worth(s.inv) + ['vanity', 'ring'].reduce((a, k) => a + (s.eq[k] ? ITEMS[s.eq[k]].value : 0), 0)) / D.GREED_PER + 2 * s.shadow + Math.max(0, -bond(c, s));
// All settlers who are close count, unless they mind their own business inside a city. Their master is one of them.
export function fearOf(w, a, s) {
  let fear = 0, mates = 0;
  const lord = tower(w, a.camp).master;
  for (const o of w.settlers) if (o.id === lord) mates += dist(o, a) < 7 ? might(o) / (RACES[a.k].nerve ?? 1) : 0; else if (o === s || (dist(o, a) < 7 && (!S.safe(w, o) || o.task?.k === 'fight'))) fear += might(o);
  for (const o of w.animals) if (o.camp === a.camp && !o.dead && dist(o, a) < 7) mates++;
  return fear / Math.max(1, mates) / (RACES[a.k].nerve ?? 1);
}

// Struck: it and those beside it remember who did it, and each looks to its own nerve.
export function struck(w, a, s, felledIt) {
  const c = tower(w, a.camp);
  warm(c, s, felledIt ? -0.25 : -0.05);
  for (const o of w.animals) if (o.camp === a.camp && (o === a || dist(o, a) < 6)) { o.by = s.id; o.hurtAt = w.t; o.until = 0; }
}

// Too frightened to fight, they throw something down and run.
function surrender(w, a, c, s) {
  const drop = (inv) => w.drops.push({ id: w.nextId++, x: a.x, y: a.y, inv, of: one(a), gone: w.t + D.BAG_LIFE });
  if (a.sack) {
    if (Object.keys(a.sack).length) drop(a.sack);
    if (a.coins) s.coins += a.coins;
    if (!s.mind) S.say(w, `The ${a.k} is terrified. It drops its sack${a.coins ? `, with ${a.coins} coins,` : ''} and runs.`, s.id, `${a.k}_afraid arrow sack${a.coins ? ` coins:${a.coins}` : ''}`);
    Object.assign(a, { sack: null, coins: 0, job: 'home', via: null });
  } else if (a.job === 'guard' && !c.master && dist(a, c) < 9 && w.t - (c.paid[s.id] ?? -1e9) > DAY && Object.keys(c.hoard).length) {
    c.paid[s.id] = w.t;
    const inv = {};
    for (let n = 0; n < 6 && Object.keys(c.hoard).length; n++) { const id = pick(w, Object.keys(c.hoard)); S.put(c.hoard, id, -1); S.put(inv, id, 1); }
    drop(inv);
    if (!s.mind) S.say(w, `The ${raceOf(c).many} of ${c.name} are terrified. They throw down some of their goods and beg you to leave.`, s.id, `${a.k}_afraid arrow sack`);
  }
}

// ---------------------------------------------------------------- raids

// What pulls them to a city: a little for its shelves, much more for its hoarders.
const bait = (s, m, c) => (bond(c, s) >= D.FRIENDS ? 0 : s.shadow * (worth(s.chests[m.id]) + (s.home === m.id ? s.coins * 0.3 : 0)));
export const cityGreed = (w, m, c) => (200 + worth(m.shelf) * 0.05 + w.settlers.reduce((a, s) => a + bait(s, m, c), 0)) / (D.CITY_GREED_PER + 4 * dist(m, c));
// Everyone who is in the city now might stand up to them.
export const cityFear = (w, m, raiders, race = 'goblin') => w.settlers.reduce((a, s) => a + (S.safe(w, s) && dist(s, m) <= m.reach + 1 ? might(s) : 0), 0) / raiders / RACES[race].nerve;

function raid(w, c, guards) {
  c.raidAt = w.t + 45;   // if they do not dare now, they look again soon
  let best = null;
  for (const m of w.markets) if (!m.tower && !ruined(m) && dist(m, c) < 85) for (let n = 2; n < guards.length; n++) {
    const nerve = cityGreed(w, m, c) - cityFear(w, m, n, guards[n - 1].k);
    if (nerve > 0 && (!best || nerve - n * 0.2 > best.nerve)) best = { m, n, nerve: nerve - n * 0.2 };
  }
  if (!best) return;
  const greed = Math.max(0, ...w.settlers.filter((s) => bait(s, best.m, c)).map((s) => s.shadow));
  // Where more than one band lives by raiding, each has to wait longer for its turn.
  const crowd = w.towers.filter((o) => raceOf(o)?.raids).length / (1 + w.settlers.length / 10);
  c.raidAt = w.t + (between(w, 0.8, 1.4) * DAY * Math.max(1, crowd)) / (1 + greed);
  for (const a of guards.slice(0, best.n)) Object.assign(a, { job: 'raid', city: best.m.id, mark: null, via: null, t: 0 });
}

const tell = (w, m, text, pic) => { for (const s of w.settlers) if (!s.mind && (s.home === m.id || S.marketNear(w, s, m.reach) === m)) S.say(w, text, s.id, pic); };

// Whose treasure to go for. Only a hoarder's gives way to them, everyone else's stays shut, and
// of two alike they take the one that is closer to the edge of the city they came in by.
function choose(w, a, m, c) {
  const pull = (o) => bait(o, m, c) / (6 + dist(o.piles[m.id], a));
  return w.settlers.filter((o) => o.piles[m.id] && bait(o, m, c) && rand(w) < o.shadow).sort((p, q) => pull(q) - pull(p))[0]?.id ?? null;
}

function steal(w, a, m) {
  const c = tower(w, a.camp), sack = {}, s = a.mark ? S.settler(w, a.mark) : null;
  const from = s ? s.chests[m.id] ?? {} : m.shelf;
  if (s) S.keepLog(w, s);
  for (let n = 0; n < D.SACK && Object.keys(from).length; n++) { const id = pick(w, Object.keys(from)); S.put(from, id, -1); S.put(sack, id, 1); }
  if (!Object.keys(sack).length && !s) for (let n = 0; n < D.SACK; n++) {   // nothing on the shelves, so into the city's stores
    const [k, left] = Object.entries(m.supplies).sort((p, q) => q[1] - p[1])[0], id = pick(w, SUPPLIES[k].raw);
    if (left < ITEMS[id].value) break;
    m.supplies[k] -= ITEMS[id].value; S.put(sack, id, 1);
  }
  a.sack = sack; a.coins = s?.home === m.id ? Math.floor(s.coins * 0.04 * s.shadow) : 0;   // coins lie in the city you call home
  if (s) { s.coins -= a.coins; S.keepLog(w, s, 'stolen'); if (a.coins && !s.mind) S.jot(w, s, m.id, 'stolen', 'coins', a.coins); }
  c.raids = (c.raids ?? 0) + 1;
  for (const o of w.settlers) if (!o.mind && (o === s || o.home === m.id)) c.seen[o.id] = true;
  const what = [...Object.entries(sack).map(([id, n]) => `${n} ${ITEMS[id].name.toLowerCase()}`), ...(a.coins ? [`${a.coins} coins`] : [])].join(', ') || 'nothing';
  if (s && !s.mind) S.say(w, `${One(a)} from ${c.name} got into your treasure in ${m.name} and took ${what}.`, s.id, `chest arrow ${a.k} ${Object.entries(sack).slice(0, 3).map(([id, n]) => `${baseOf(id)}:${n}`).join(' ')}${a.coins ? ` coins:${a.coins}` : ''}`);
  else tell(w, m, `${One(a)} from ${c.name} is running off with goods from ${m.name}.`, `castle arrow ${a.k} sack`);
}

// ---------------------------------------------------------------- one of them

// Whoever comes along with their master goes for the settler they fight, or who fights them.
function heel(w, a, c) {
  const s = S.settler(w, c.master), id = s.task?.k === 'fight' && !s.task.prey ? s.task.id : s.foe && !s.foe.prey && w.t - s.foe.t < 6 ? s.foe.id : null, o = id && S.settler(w, id);
  a.foe = null;
  if (!o || S.safe(w, o) || dist(o, a) > 13) return;
  const heart = greedOf(c, o, a.k) + 1, fear = RACES[a.k].fearless ? 0 : fearOf(w, a, o);
  if (heart > fear) a.foe = o.id; else if (fear > heart * D.TERROR) { a.job = 'home'; a.via = null; }
}
// Size up whoever is near: fight, let be, or run. In a city they mind only who strikes them.
function look(w, a, c) {
  if (a.job === 'leave') return;
  if (a.job === 'follow') return heel(w, a, c);
  const angry = w.t - a.hurtAt < 5, brave = RACES[a.k].fearless;
  let s = null, top = 99;
  for (const o of w.settlers) if (o.id !== c.master) {
    const d = dist(o, a), hit = angry && a.by === o.id;
    if (d < top && (hit ? d < 9 : !S.safe(w, o) && (a.job === 'guard' || a.job === 'farm') && d < ANIMALS[a.k].sight * (1 + o.shadow))) { top = d; s = o; }
  }
  a.foe = null;
  if (!s || (a.job === 'guard' && dist(a, c) > (c.master ? 22 : 16))) return;   // they do not follow anyone far from home
  const hit = angry && a.by === s.id, greed = brave ? 1 : greedOf(c, s, a.k) + (a.sack && !c.master ? 0.25 : 0) + (c.master ? 1 : 0), fear = brave ? 0 : fearOf(w, a, s);
  if (greed > fear) { if (hit || bond(c, s) < D.AT_PEACE) a.foe = s.id; return; }
  const terror = fear > greed * D.TERROR && (hit || bond(c, s) < D.AT_PEACE);
  if (terror) surrender(w, a, c, s);
  if (!terror && !hit) return;
  const l = dist(a, s) || 1;
  a.tx = Math.max(1, Math.min(SIZE - 1, a.x + ((a.x - s.x) / l) * 8)); a.ty = Math.max(1, Math.min(SIZE - 1, a.y + ((a.y - s.y) / l) * 8)); a.runs = w.t + 2.5; a.via = null;
}

export function stepFolk(w, a, dt) {
  if (a.dead) return;
  const KIND = ANIMALS[a.k], c = tower(w, a.camp), walk = (x, y, pace) => {
    a.via ??= findRoute(w, a.x, a.y, x, y);
    while (a.via.length && dist(a.via[0], a) < 0.35) a.via.shift();
    const p = a.via[0] ?? { x, y };
    S.toward(w, a, p.x, p.y, pace * dt);
  };
  if (a.hp < KIND.hp && w.t - a.hurtAt > 8) a.hp = Math.min(KIND.hp, a.hp + KIND.hp * 0.02 * dt);   // left alone, they recover as settlers do
  if (w.t < a.runs) return S.toward(w, a, a.tx, a.ty, KIND.speed * dt);
  if (a.eye && !a.foe) {   // something pretty on the ground, and they forget what they were doing
    const d = w.drops.find((o) => o.id === a.eye), id = finery(d?.inv);
    if (!id || a.hat || dist(d, a) > 9) { a.eye = null; a.via = null; }
    else if (dist(d, a) > 0.6) return S.toward(w, a, d.x, d.y, KIND.speed * dt);
    else { S.put(d.inv, id, -1); a.hat = id; a.eye = null; a.via = null; }
  }
  if (w.t >= a.until) {
    a.until = w.t + between(w, 0.6, 1.2);
    look(w, a, c);
    if (!a.hat && RACES[a.k].band > 1) a.eye = w.drops.find((d) => finery(d.inv) && dist(d, a) < 7)?.id ?? null;
    if (w.t < a.runs) return;
    if (a.job === 'guard') { a.tx = c.x + between(w, -3, 3); a.ty = c.y + between(w, -2, 3); if (!inside(a.tx, a.ty)) { a.tx = c.x; a.ty = c.y + 1; } }
  }
  if (a.foe && (!a.sack || a.job === 'march' || c.master)) {
    const s = S.settler(w, a.foe), d = s ? dist(s, a) : 99;
    if (d > Math.max(9, KIND.sight * 1.5) || ((a.job === 'guard' || a.job === 'farm') && dist(a, c) > (c.master ? 24 : 18)) || (S.safe(w, s) && w.t - a.hurtAt > 4)) { a.foe = null; a.via = null; }
    else if (d > 1) return S.toward(w, a, s.x, s.y, KIND.speed * dt);
    else { if (w.t - a.hitAt > 1.2) { a.hitAt = w.t; S.hurtSettler(w, s, KIND.dmg * between(w, 0.7, 1.3), a); } return; }
  }
  if (a.job === 'follow') {   // never into a city, and not to the end of the world
    const s = S.settler(w, c.master), d = dist(s, a);
    if (d > 45) { a.job = 'home'; a.via = null; } else if (!S.peace(w, s.x, s.y) && d > 1.7 + (a.id % 4) * 0.5) S.toward(w, a, s.x, s.y, Math.max(KIND.speed, D.SPEED) * dt);
  } else if (a.job === 'leave') {   // off, and never seen again
    const l = dist(a, c) || 1, far = (v) => Math.max(1, Math.min(SIZE - 1, v));
    S.toward(w, a, far(a.x + ((a.x - c.x) / l) * 5), far(a.y + ((a.y - c.y + 0.1) / l) * 5), KIND.speed * dt);
    if ((a.t += dt) > 12) { a.dead = true; a.left = 0; }
  } else if (a.job === 'farm') {
    const i = a.node, x = (i % SIZE) + 0.5, y = Math.floor(i / SIZE) + 0.5, id = NODES[w.kind[i]]?.gives, n = Math.min(w.left[i], RACES[a.k].load);
    if (!n) { a.job = 'home'; a.via = null; return; }
    if (Math.hypot(x - a.x, y - a.y) > 0.9) return walk(x, y, KIND.speed * 0.7);
    a.dir = Math.sign(x - a.x) || 1;
    if ((a.t += dt) < n * D.GATHER_TIME) return;
    w.left[i] -= n; if (!w.left[i]) w.spentAt[i] = w.t;
    Object.assign(a, { sack: { [id]: n }, job: 'home', via: null });
  } else if (a.job === 'march') {
    const o = tower(w, a.to);
    if (dist(a, o) > 3.5) return walk(o.x, o.y + 1, KIND.speed * 0.85);
    storm(w, c, o);
  } else if (a.job === 'raid') {
    const m = S.market(w, a.city), rich = a.mark && S.settler(w, a.mark);
    if (ruined(m)) { a.job = 'home'; a.via = null; return; }
    if (rich && !(rich.piles[m.id] && bait(rich, m, c))) a.mark = null;
    // To the pile they are after, wherever it lies now, or else to the market stalls.
    const p = a.mark ? rich.piles[m.id] : { x: m.x, y: m.y + 0.6 }, x = p.x - 0.6 + (a.id % 4) * 0.4, y = p.y + 0.4;
    if (a.aim !== x + y * SIZE) { a.aim = x + y * SIZE; a.via = null; }
    if (dist(a, { x, y }) > 0.4) {
      if (!a.t && S.safe(w, a)) {   // at the border they count heads once more
        const dares = cityGreed(w, m, c) > cityFear(w, m, Math.max(1, w.animals.filter((o) => o.camp === a.camp && o.job === 'raid').length), a.k), news = w.t - (c.alarm ?? -99) > 60;
        if (news) { c.alarm = w.t; tell(w, m, dares ? `${Many(a.k)} are in ${m.name}!` : `${Many(a.k)} came close to ${m.name}, but did not dare come in.`, dares ? `${a.k}_mad arrow castle` : `${a.k}_afraid castle`); }
        if (!dares) { for (const o of w.animals) if (o.camp === a.camp && o.job === 'raid') { o.job = 'home'; o.via = null; } return; }
        a.t = 0.01; a.mark = choose(w, a, m, c);
        if (a.mark) return;
      }
      return walk(x, y, KIND.speed);
    }
    if ((a.t += dt) > 5) { steal(w, a, m); a.job = 'home'; a.via = null; a.foe = null; }
  } else if (a.job === 'home') {
    if (dist(a, c) > 1.3) return walk(c.x, c.y + 0.6, KIND.speed * (a.sack ? 0.75 : 1));
    for (const [id, n] of Object.entries(a.sack ?? {})) S.put(c.hoard, id, n);
    c.coins += a.coins ?? 0; Object.assign(a, { job: 'guard', sack: null, coins: 0, via: null, t: 0, until: 0 });
  } else S.toward(w, a, a.tx, a.ty, (dist(a, c) > 6 ? KIND.speed : 0.8) * dt);
}

// It drops its sack and its finery, and whoever felled it keeps the coins.
export function felled(w, a, s) {
  const c = tower(w, a.camp);
  const inv = { ...a.sack }, { breed } = RACES[a.k];
  if (a.hat) S.put(inv, a.hat, 1);
  if (Object.keys(inv).length) w.drops.push({ id: w.nextId++, x: a.x, y: a.y, inv, of: one(a), gone: w.t + D.BAG_LIFE });
  if (a.coins) { s.coins += a.coins; if (!s.mind) S.say(w, `The ${a.k} was carrying ${a.coins} coins.`, s.id, `${a.k} arrow coins:${a.coins}`); }
  const o = c.slots[a.slot] ?? c, when = o === c ? 'breedAt' : 'at';
  o[when] = Math.max(o[when], w.t + breed);
}
