// Six races live in lairs out in the wild. Goblins, kobolds and orcs leave theirs to steal from cities, and
// carry what they take back to the chest there, where anyone may take it from them. Trolls, the dead and
// dragons stay where they are, over what they have.
import * as D from './data.js';
import { rand, pick, between, at, inside, dist, ruined, heightAt, zoneAt, findRoute, GRASS } from './world.js';
import * as S from './sim.js';

const { ITEMS, SUPPLIES, SIZE, DAY, RACES, ANIMALS, baseOf } = D;
const NAMES = {
  goblin: ['Crook Hollow', 'Grubhole', 'Black Fen', 'Splinter Den', 'Mudmaw', 'Cinder Pit', 'Rag Warren', 'Thornhole', 'Gnaw Rock', 'Sour Ditch'],
  kobold: ['Candle Tunnel', 'Drip Shaft', 'Pebble Warren', 'Scale Burrow', 'Lantern Deep'],
  skeleton: ['The Old Barrow', 'Kings’ Rest', 'The Pale Mound', 'Hollow Crypt', 'The Silent Steps'],
  orc: ['Iron Tusk', 'Skullkeep', 'Warg Hold', 'Broken Banner', 'Red Palisade'],
  troll: ['Moss Cave', 'Boulder Den', 'The Damp Arch', 'Bonebridge', 'Rumble Hole'],
  dragon: ['Emberpeak', 'The Smoking Cave', 'Ashwing’s Hoard', 'Cinder Crown', 'The Glowing Deep'],
};

const lair = (w, id) => w.camps.find((c) => c.id === id);
export const band = (w, c) => w.animals.filter((a) => a.camp === c.id && !a.dead);
const worth = (bag) => Object.entries(bag ?? {}).reduce((a, [id, n]) => a + ITEMS[id].value * n, 0);
export const hoardValue = (c) => worth(c.hoard) + c.coins;
const raceOf = (c) => RACES[c.race], one = (a) => `${/^[aeiou]/.test(a.k) ? 'an' : 'a'} ${a.k}`, One = (a) => one(a).replace(/^a/, 'A'), Many = (c) => raceOf(c).many.replace(/^./, (l) => l.toUpperCase());

// How many lairs of each race there may be. They come one at a time, the lesser ones first.
export const lairsFor = (w) => Math.min(D.LAIR_MOST, Math.ceil(w.settlers.length / D.LAIR_PER));
export function lairSecond(w) {
  if (w.t > w.campAt) {
    w.campAt = w.t + D.LAIR_EVERY;
    const count = (r) => w.camps.filter((c) => c.race === r).length, next = Object.keys(RACES).sort((a, b) => count(a) - count(b))[0];
    if (count(next) < lairsFor(w)) settle(w, next);
  }
  for (const c of [...w.camps]) {
    const R = raceOf(c);
    for (const id in c.bond) { c.bond[id] *= Math.exp(-1 / (D.BOND_DAYS * DAY)); if (Math.abs(c.bond[id]) < 0.02) delete c.bond[id]; }
    const folk = band(w, c), guards = folk.filter((a) => a.job === 'guard');
    for (const s of w.settlers) if (!s.mind && dist(s, c) < 14) c.seen[s.id] = true;
    if (folk.length) c.cleared = false;   // only opening the chest with all of them dead ends a lair
    if (c.cleared && !hoardValue(c)) {
      w.camps.splice(w.camps.indexOf(c), 1); w.campAt = Math.max(w.campAt, w.t + Math.max(D.LAIR_EVERY, R.breed / 2));
      for (const id in c.seen) S.say(w, `${c.name} is empty. Its ${R.many} are gone.`, +id, `${c.race} skull check`);
      continue;
    }
    const pretty = R.band > 1 && finery(c.hoard), bare = pretty && guards.find((a) => !a.hat && dist(a, c) < 5);
    if (bare) { S.put(c.hoard, pretty, -1); bare.hat = pretty; }
    if (zoneAt(w, c.x, c.y)) continue;   // a city has grown over it: nobody new comes
    if (folk.length < R.band && w.t > c.breedAt) { c.breedAt = w.t + R.breed; hatch(w, c); }
    if (hoardValue(c) < R.rich && rand(w) < guards.length * D.LAIR_WORK) S.put(c.hoard, pick(w, R.keeps), 1);
    if (R.raids && w.t > c.raidAt) raid(w, c, guards);
  }
}

function settle(w, race) {
  const R = RACES[race], [near, far] = R.far;
  for (let n = 0; n < 900; n++) {
    const x = Math.floor(between(w, 5, SIZE - 5)) + 0.5, y = Math.floor(between(w, 5, SIZE - 5)) + 0.5, i = at(x, y);
    if (w.ground[i] < GRASS || w.kind[i] || w.road[i] || !((d) => d > near && d < far)(Math.min(...w.markets.map((m) => dist(m, { x, y })))) || w.markets.some((m) => heightAt(m, x, y) > -D.LAIR_CLEAR) || w.camps.some((c) => dist(c, { x, y }) < 28)) continue;
    let open = true;   // room for the tents
    for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) if (w.left[i + dy * SIZE + dx]) open = false;
    if (!open) continue;
    const used = w.camps.map((c) => c.name), c = { id: w.nextId++, race, name: pick(w, NAMES[race].filter((o) => !used.includes(o))), x, y, hoard: {}, coins: 0, seen: {}, bond: {}, paid: {}, breedAt: w.t + R.breed, raidAt: w.t + between(w, 0.4, 0.9) * DAY };
    w.camps.push(c);
    for (let k = 0; k < Math.max(1, R.band - 1); k++) hatch(w, c);
    while (hoardValue(c) < R.rich / 3) S.put(c.hoard, pick(w, R.keeps), 1);   // they bring something along
    return;
  }
}
function hatch(w, c) {
  const x = c.x + between(w, -2, 2), y = c.y + between(w, 0.6, 2);
  w.animals.push({ id: w.nextId++, k: c.race, camp: c.id, job: 'guard', x, y, hp: ANIMALS[c.race].hp, dir: 1, until: 0, tx: x, ty: y, foe: null, hitAt: 0, hurtAt: -99, runs: 0, t: 0 });
}

// ---------------------------------------------------------------- greed, fear and friendship

export const bond = (c, s) => c.bond[s.id] ?? 0;   // -1 is hatred, 1 is friendship
export function warm(c, s, by) { c.bond[s.id] = Math.max(-1, Math.min(1, bond(c, s) + by)); }

export const might = (s) => (S.power(s, 'weapon') / 6) * (s.hp / D.HP) / (1 - S.power(s, 'armor'));
// Whether a settler could take on so many of a kind at once. They rarely all come at the same time.
export const couldBeat = (s, k, n) => 0.8 * (n * (n + 1) / 2) * (ANIMALS[k].hp / S.power(s, 'weapon')) * ANIMALS[k].dmg * (1 - S.power(s, 'armor')) / 1.2 < s.hp * 0.75 + 25 * Math.min(3, S.count(s.inv, 'salve'));
// What is in the bag tempts them, and finery that is worn. Arms and armour do the opposite.
const finery = (bag) => Object.keys(bag ?? {}).find((id) => ITEMS[id].slot === 'vanity');
export const greedOf = (c, s) => raceOf(c).greed + (worth(s.inv) + ['vanity', 'ring'].reduce((a, k) => a + (s.eq[k] ? ITEMS[s.eq[k]].value : 0), 0)) / D.GREED_PER + 2 * s.shadow + Math.max(0, -bond(c, s));
// All settlers who are close count, unless they mind their own business inside a city.
export function fearOf(w, a, s) {
  let fear = 0, mates = 0;
  for (const o of w.settlers) if (o === s || (dist(o, a) < 7 && (!S.safe(w, o) || o.task?.k === 'fight'))) fear += might(o);
  for (const o of w.animals) if (o.camp === a.camp && !o.dead && dist(o, a) < 7) mates++;
  return fear / Math.max(1, mates) / (RACES[a.k].nerve ?? 1);
}

// Struck: it and those beside it remember who did it, and each looks to its own nerve.
export function struck(w, a, s, felledIt) {
  const c = lair(w, a.camp);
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
  } else if (a.job === 'guard' && dist(a, c) < 9 && w.t - (c.paid[s.id] ?? -1e9) > DAY && Object.keys(c.hoard).length) {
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
  for (const m of w.markets) if (!ruined(m) && dist(m, c) < 85) for (let n = 2; n < guards.length; n++) {
    const nerve = cityGreed(w, m, c) - cityFear(w, m, n, c.race);
    if (nerve > 0 && (!best || nerve - n * 0.2 > best.nerve)) best = { m, n, nerve: nerve - n * 0.2 };
  }
  if (!best) return;
  const greed = Math.max(0, ...w.settlers.filter((s) => bait(s, best.m, c)).map((s) => s.shadow));
  // Where more than one race lives by raiding, each has to wait longer for its turn.
  const crowd = w.camps.filter((o) => raceOf(o).raids).length / (1 + w.settlers.length / 10);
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
  const c = lair(w, a.camp), sack = {}, s = a.mark ? S.settler(w, a.mark) : null;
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

// Size up whoever is near: fight, let be, or run. In a city they mind only who strikes them.
function look(w, a, c) {
  const angry = w.t - a.hurtAt < 5, brave = RACES[a.k].fearless;
  let s = null, top = 99;
  for (const o of w.settlers) {
    const d = dist(o, a), hit = angry && a.by === o.id;
    if (d < top && (hit ? d < 9 : !S.safe(w, o) && a.job === 'guard' && d < ANIMALS[a.k].sight * (1 + o.shadow))) { top = d; s = o; }
  }
  a.foe = null;
  if (!s || (a.job === 'guard' && dist(a, c) > 16)) return;   // they do not follow anyone far from home
  const hit = angry && a.by === s.id, greed = brave ? 1 : greedOf(c, s) + (a.sack ? 0.25 : 0), fear = brave ? 0 : fearOf(w, a, s);
  if (greed > fear) { if (hit || bond(c, s) < D.AT_PEACE) a.foe = s.id; return; }
  const terror = fear > greed * D.TERROR && (hit || bond(c, s) < D.AT_PEACE);
  if (terror) surrender(w, a, c, s);
  if (!terror && !hit) return;
  const l = dist(a, s) || 1;
  a.tx = Math.max(1, Math.min(SIZE - 1, a.x + ((a.x - s.x) / l) * 8)); a.ty = Math.max(1, Math.min(SIZE - 1, a.y + ((a.y - s.y) / l) * 8)); a.runs = w.t + 2.5; a.via = null;
}

export function stepFolk(w, a, dt) {
  if (a.dead) return;
  const KIND = ANIMALS[a.k], c = lair(w, a.camp), walk = (x, y, pace) => {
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
  if (a.foe && !a.sack) {
    const s = S.settler(w, a.foe), d = s ? dist(s, a) : 99;
    if (d > Math.max(9, KIND.sight * 1.5) || (a.job === 'guard' && dist(a, c) > 18) || (S.safe(w, s) && w.t - a.hurtAt > 4)) { a.foe = null; a.via = null; }
    else if (d > 1) return S.toward(w, a, s.x, s.y, KIND.speed * dt);
    else { if (w.t - a.hitAt > 1.2) { a.hitAt = w.t; S.hurtSettler(w, s, KIND.dmg * between(w, 0.7, 1.3), a); } return; }
  }
  if (a.job === 'raid') {
    const m = S.market(w, a.city), rich = a.mark && S.settler(w, a.mark);
    if (ruined(m)) { a.job = 'home'; a.via = null; return; }
    if (rich && !(rich.piles[m.id] && bait(rich, m, c))) a.mark = null;
    // To the pile they are after, wherever it lies now, or else to the market stalls.
    const p = a.mark ? rich.piles[m.id] : { x: m.x, y: m.y + 0.6 }, x = p.x - 0.6 + (a.id % 4) * 0.4, y = p.y + 0.4;
    if (a.aim !== x + y * SIZE) { a.aim = x + y * SIZE; a.via = null; }
    if (dist(a, { x, y }) > 0.4) {
      if (!a.t && S.safe(w, a)) {   // at the border they count heads once more
        const dares = cityGreed(w, m, c) > cityFear(w, m, Math.max(1, w.animals.filter((o) => o.camp === a.camp && o.job === 'raid').length), a.k), news = w.t - (c.alarm ?? -99) > 60;
        if (news) { c.alarm = w.t; tell(w, m, dares ? `${Many(c)} are in ${m.name}!` : `${Many(c)} came close to ${m.name}, but did not dare come in.`, dares ? `${a.k}_mad arrow castle` : `${a.k}_afraid castle`); }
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
  const c = lair(w, a.camp);
  const inv = { ...a.sack }, { breed } = RACES[a.k];
  if (a.hat) S.put(inv, a.hat, 1);
  if (Object.keys(inv).length) w.drops.push({ id: w.nextId++, x: a.x, y: a.y, inv, of: one(a), gone: w.t + D.BAG_LIFE });
  if (a.coins) { s.coins += a.coins; if (!s.mind) S.say(w, `The ${a.k} was carrying ${a.coins} coins.`, s.id, `${a.k} arrow coins:${a.coins}`); }
  c.breedAt = Math.max(c.breedAt, w.t + breed);
}
