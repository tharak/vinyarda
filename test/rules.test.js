// The rules of trade, building, fighting and upkeep.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/sim/data.js';
import * as S from '../src/sim/sim.js';
import { zoneAt, inside, findRoute, ruined, at, WATER } from '../src/sim/world.js';

const { ITEMS, DAY } = D;
// Two settlers with no mind of their own, so that nothing happens unasked.
function pair(seed = 1) {
  const w = S.createWorld(seed, { settlers: 2 });
  for (const s of w.settlers) delete s.mind;
  w.animals = [];
  const [a, b] = w.settlers, m = w.markets[0];
  return { w, a, b, m, run: (secs) => { for (let n = 0; n < secs * 10; n++) { w.animals = w.animals.filter((o) => o.test); S.step(w); } } };
}
const ok = (r) => assert.equal(r, null);
const no = (r, like) => { assert.equal(typeof r, 'string'); if (like) assert.match(r, like); };
const place = (s, x, y) => { s.x = x; s.y = y; s.task = null; };
function wild(w) { for (let y = 10; y < 110; y++) for (let x = 10; x < 110; x++) if (!zoneAt(w, x, y) && w.ground[y * D.SIZE + x] >= 2 && !zoneAt(w, x + 3, y)) return { x: x + 0.5, y: y + 0.5 }; }

test('prices are seconds of work: swing over drop rate, plus inputs and crafting time', () => {
  assert.equal(ITEMS.copper_ore.value, 5 / 0.5);
  assert.equal(ITEMS.copper_bar.value, 2 * 10 + 4 + 3);
  assert.equal(ITEMS.copper_pick.value, 3 * 27 + ITEMS.leather.value + 10);
  for (const i of Object.values(ITEMS)) assert.ok(i.value > 0 && Number.isFinite(i.value), i.id);
});

test('the market makes coins at 1x and destroys them at 10x', () => {
  const { w, a, m } = pair();
  a.inv = { wood: 10 };
  ok(S.act(w, a.id, 'sell', { id: 'wood', n: 10 }));
  assert.equal(a.coins, 40); assert.equal(m.shelf.wood, 10);
  ok(S.act(w, a.id, 'buy', { id: 'wood', n: 1 }));
  assert.equal(a.coins, 0); assert.equal(w.econ.burned.shop, 40); assert.equal(m.shelf.wood, 9);
  no(S.act(w, a.id, 'buy', { id: 'wood', n: 1 }), /afford/);
});

test('settlers trade only between 1x and 10x, and the tax on it is destroyed', () => {
  const { w, a, b, m } = pair();
  a.inv = { stone: 20 }; b.coins = 1000;
  no(S.act(w, a.id, 'list', { id: 'stone', n: 5, price: 4.9 }), /from 5 to 50/);
  no(S.act(w, a.id, 'list', { id: 'stone', n: 5, price: 50.1 }));
  no(S.act(w, a.id, 'list', { id: 'stone', n: 5, price: NaN }));
  ok(S.act(w, a.id, 'list', { id: 'stone', n: 10, price: 10 }));
  ok(S.act(w, b.id, 'take', { offer: w.listings[0].id, n: 10 }));
  assert.equal(a.coins, 95); assert.equal(b.coins, 900); assert.equal(w.econ.burned.tax, 5); assert.equal(m.shelf.stone, undefined);
  assert.equal(b.inv.stone, 10); assert.equal(w.listings.length, 0);
});

test('odd amounts are refused', () => {
  const { w, a } = pair();
  a.inv = { wood: 5 };
  for (const n of [0, -3, 1.5, NaN, undefined, 6]) for (const k of ['sell', 'give']) no(S.act(w, a.id, k, { id: 'wood', n }));
  no(S.act(w, a.id, 'post', { id: 'wood', n: -5, each: 4 }));
  no(S.act(w, a.id, 'constructor', {}));
  assert.deepEqual(a.inv, { wood: 5 }); assert.equal(a.coins, 0);
});

test('a quest sets its reward aside, pays on delivery and refunds the rest', () => {
  const { w, a, b, m } = pair();
  a.coins = 100; b.inv = { stone: 6 };
  no(S.act(w, a.id, 'post', { id: 'stone', n: 30, each: 8 }), /set aside/);
  ok(S.act(w, a.id, 'post', { id: 'stone', n: 10, each: 8 }));
  assert.equal(a.coins, 20);
  const q = w.quests.find((o) => o.by === a.id);
  no(S.act(w, a.id, 'deliver', { quest: q.id, n: 1 }));
  ok(S.act(w, b.id, 'deliver', { quest: q.id, n: 6 }));
  assert.equal(b.coins, 48); assert.equal(S.chest(a, m).stone, 6);
  ok(S.act(w, a.id, 'cancel', { quest: q.id }));
  assert.equal(a.coins, 20 + 4 * 8);
});

test('city quests pay the base price in new coins and count as upkeep', () => {
  const { w, a, m, run } = pair();
  run(2);
  const q = w.quests.find((o) => !o.by);
  assert.ok(q); assert.equal(q.each, ITEMS[q.item].value);
  a.inv = { [q.item]: q.want };
  const before = m.supplies[ITEMS[q.item].supply];
  ok(S.act(w, a.id, 'deliver', { quest: q.id, n: q.want }));
  assert.equal(a.coins, q.want * q.each); assert.ok(m.supplies[ITEMS[q.item].supply] > before);
  assert.equal(S.board(w, m)[0].id, a.id);
});

test('gifts grow the zone, neglect takes it away, and gifts bring it back', () => {
  const { w, a, b, m, run } = pair();
  run(1.1);
  const start = m.reach;
  a.inv = { iron_bar: 20 };
  ok(S.act(w, a.id, 'give', { id: 'iron_bar', n: 20 }));
  run(1.1);
  const fed = m.reach;
  assert.ok(fed > start + 1.5);
  run(DAY);
  assert.ok(m.reach < fed);
  for (const k in m.supplies) m.supplies[k] = 0;
  run(2);
  assert.ok(ruined(m)); assert.equal(m.reach, 0); assert.equal(m.tiles, 0); assert.ok(w.markets.includes(m));
  ok(S.act(w, a.id, 'attack', { id: b.id }));   // a ruin protects nobody
  b.coins = 1e5; no(S.act(w, b.id, 'mount', { id: 'horse' }), /ruin/);
  a.task = null; a.inv = { wood: 20 };
  ok(S.act(w, a.id, 'give', { id: 'wood', n: 20 })); run(1.1);
  assert.ok(m.reach > D.REACH_BASE); no(S.act(w, a.id, 'attack', { id: b.id }));
});

test('houses stand inside zones; markets only well outside them', () => {
  const { w, a, b, m, run } = pair();
  const out = wild(w);
  a.inv = { ...D.BUILDINGS.house.in };
  no(S.act(w, a.id, 'build', { k: 'house', x: out.x, y: out.y }), /inside a city/);
  let spot;
  for (let r = 3.2; !spot && r < 8; r += 0.5) for (let n = 0; !spot && n < 40; n++) { const x = Math.floor(m.x + Math.cos(n / 6.4) * r) + 0.5, y = Math.floor(m.y + Math.sin(n / 6.4) * r) + 0.5; if (!S.cannotBuild(w, a, 'house', x, y)) spot = { x, y }; }
  ok(S.act(w, a.id, 'build', { k: 'house', ...spot }));
  run(20);
  assert.equal(w.buildings.length, 1); assert.deepEqual(a.inv, {});
  assert.equal(S.chestLevel(w, a, m), 1); assert.equal(S.chestRoom(w, a, m), 280);
  b.inv = { ...D.BUILDINGS.market.in };
  no(S.act(w, b.id, 'build', { k: 'market', x: m.x + 5, y: m.y }), /Too close/);
  no(S.act(w, b.id, 'build', { k: 'market', x: m.x + m.reach + D.FOUND_MARGIN - 1, y: m.y }), /Too close/);
});

test('an abandoned building decays outside the zone and recovers inside it', () => {
  const { w, m, run } = pair();
  w.buildings.push({ id: 999, k: 'house', x: m.x + 6, y: m.y, owner: w.settlers[0].id, market: m.id, look: 1 });
  for (const k in m.supplies) m.supplies[k] = 0;
  run(300);
  assert.ok(w.buildings[0].look < 0.3);
  for (const k in m.supplies) m.supplies[k] = 800;
  run(70);
  assert.equal(w.buildings[0].look, 1);
});

test('nobody can fight in a zone; outside, the loser drops all but coins and chests', () => {
  const { w, a, b, m, run } = pair();
  no(S.act(w, a.id, 'attack', { id: b.id }), /inside a city/);
  const at = wild(w);
  Object.assign(b, { inv: { wood: 7 }, eq: { axe: 'copper_axe', bag: 'bag' }, coins: 50 });
  S.chest(b, m).stone = 3;
  place(a, at.x, at.y); place(b, at.x + 0.8, at.y);
  no(S.act(w, a.id, 'attack', { id: a.id }));
  ok(S.act(w, a.id, 'attack', { id: b.id }));
  a.eq.weapon = 'iron_sword'; a.eq.armor = 'mail_armor';
  for (let n = 0; n < 60 && !b.deaths; n++) { run(1); }
  assert.equal(b.deaths, 1); assert.deepEqual(b.inv, {}); assert.deepEqual(b.eq, {}); assert.equal(b.coins, 50); assert.equal(S.chest(b, m).stone, 3);
  assert.ok(zoneAt(w, b.x, b.y) > 0);
  const d = w.drops[0];
  assert.deepEqual(d.inv, { wood: 7, copper_axe: 1, bag: 1 });
  ok(S.act(w, a.id, 'loot', { id: d.id })); run(2);
  assert.equal(a.inv.copper_axe, 1);
});

test('gathering empties a node, and it grows back only outside zones', () => {
  const { w, a, run } = pair();
  const i = w.kind.findIndex((k, n) => k === 1 && !w.zone[n] && n % D.SIZE > 5 && n > 2000);
  place(a, (i % D.SIZE) + 0.5, Math.floor(i / D.SIZE) + 0.5);
  ok(S.act(w, a.id, 'gather', { i })); run(30);
  assert.equal(w.left[i], 0); assert.ok(a.inv.wood >= 6); assert.ok(a.skills.woodcutting > 1);
  no(S.act(w, a.id, 'gather', { i }), /spent/);
  a.task = null;
  w.spentAt[i] = -D.REGROW; w.zone[i] = 1;
  run(DAY / 2);
  assert.ok(inside(a.x, a.y));
  assert.ok(w.left[i] > 0, 'grew back once no zone covered it');
});

test('iron needs skill, and a working forge in the city', () => {
  const { w, a, m, run } = pair();
  a.inv = { iron_ore: 2, wood: 2 };
  no(S.act(w, a.id, 'craft', { id: 'iron_bar' }), /Blacksmithing 30/);
  a.skills.smithing = 30;
  no(S.act(w, a.id, 'craft', { id: 'iron_bar' }), /forge/);
  w.buildings.push({ id: 999, k: 'forge', x: m.x + 4, y: m.y, owner: a.id, market: m.id, look: 1 });
  ok(S.act(w, a.id, 'craft', { id: 'iron_bar' })); run(5);
  assert.deepEqual(a.inv, { iron_bar: 1 });
});

// Flat, dry ground with nothing on it, far from the market.
function meadow(w, len) {
  for (let y = 8; y < 112; y++) for (let x = 8; x < 110 - len; x++) {
    let fine = true;
    for (let k = -1; fine && k <= len; k++) { const i = y * D.SIZE + x + k; if (w.zone[i] || w.ground[i] === WATER || w.kind[i]) fine = false; }
    if (fine) return { x: x + 0.5, y: y + 0.5 };
  }
}

test('walking with paving on lays road, uses one block a tile, and stops when they run out', () => {
  const { w, a, run } = pair(), p = meadow(w, 9);
  place(a, p.x, p.y);
  no(S.act(w, a.id, 'pave', { on: true }), /blocks/);
  a.inv = { block: 5 };
  ok(S.act(w, a.id, 'pave', { on: true }));
  ok(S.act(w, a.id, 'go', { x: p.x + 8, y: p.y })); run(12);
  assert.equal(w.roads.length, 5); assert.equal(a.paving, false); assert.deepEqual(a.inv, {});
  for (let k = 0; k < 5; k++) assert.equal(w.road[at(p.x + k, p.y)], 1);
});

test('a road laid over a used up tree does not trouble whoever was walking to it', () => {
  const { w, a, b, run } = pair(), p = meadow(w, 9), i = at(p.x + 4, p.y);
  w.kind[i] = 1; w.left[i] = 5;
  place(a, p.x + 4, p.y + 8); place(b, p.x + 2, p.y);
  ok(S.act(w, a.id, 'gather', { i }));
  w.left[i] = 0; w.spentAt[i] = w.t; a.hurtAt = w.t; a.x = p.x + 4; a.y = p.y + 8;
  b.inv = { block: 9 }; ok(S.act(w, b.id, 'pave', { on: true })); ok(S.act(w, b.id, 'go', { x: p.x + 6, y: p.y }));
  for (let n = 0; n < 200 && !w.road[i]; n++) { a.x = p.x + 4; a.y = p.y + 8; run(0.1); }
  assert.equal(w.road[i], 1); assert.ok(!w.kind[i]);
  run(8); assert.equal(a.task, null);
});

test('roads speed everyone up, mounts more, and being hurt puts you back on foot', () => {
  const { w, a, m, run } = pair(), p = meadow(w, 9);
  place(a, p.x, p.y);
  const foot = S.speedOf(w, a);
  w.road[at(p.x, p.y)] = 1;
  assert.equal(S.speedOf(w, a), foot * D.ROAD_SPEED);
  place(a, m.x, m.y + 1);
  no(S.act(w, a.id, 'mount', { id: 'horse' }), /afford/); no(S.act(w, a.id, 'mount', { id: 'toString' }));
  a.coins = 60000;
  ok(S.act(w, a.id, 'mount', { id: 'horse' })); assert.equal(a.coins, 57000); assert.equal(w.econ.burned.mounts, 3000);
  no(S.act(w, a.id, 'mount', { id: 'horse' }), /already/);
  ok(S.act(w, a.id, 'mount', { id: 'courser' })); no(S.act(w, a.id, 'mount', { id: 'horse' }), /already/);
  place(a, p.x, p.y); a.travel = 9;
  assert.equal(S.speedOf(w, a), foot * D.ROAD_SPEED * 2);
  a.hurtAt = w.t; assert.equal(S.riding(w, a), false);
  a.hurtAt = -99; run(0.3); assert.equal(S.riding(w, a), false, 'standing still gets you down');
});

test('nobody can pave over a living tree or any ore', () => {
  const { w } = pair();
  w.kind.forEach((k, i) => { if (k && w.left[i]) assert.ok(!S.pavable(w, i)); if (k > 1 && k < 5) { const n = w.left[i]; w.left[i] = 0; assert.ok(!S.pavable(w, i)); w.left[i] = n; } });
});

test('the way round a lake is found, and a road is followed when it is quicker', () => {
  const { w } = pair(), S1 = D.SIZE;
  w.ground.fill(2); w.kind.fill(0); w.left.fill(0);
  assert.deepEqual(findRoute(w, 20.5, 40.5, 60.5, 40.5), []);
  for (let y = 30; y < 50; y++) for (let x = 36; x < 44; x++) w.ground[y * S1 + x] = WATER;
  const round = findRoute(w, 20.5, 40.5, 60.5, 40.5);
  assert.ok(round.length && round.every((p) => w.ground[at(p.x, p.y)] !== WATER));
  w.ground.fill(2);
  for (let x = 20; x <= 60; x++) { const i = 44 * S1 + x; w.road[i] = 1; w.roads.push(i); }
  assert.ok(findRoute(w, 20.5, 40.5, 60.5, 40.5).some((p) => Math.floor(p.y) === 44));
});

test('a chest keeps what you put in it, up to its room', () => {
  const { w, a, m } = pair();
  a.inv = { wood: 95, stone: 10 };
  no(S.act(w, a.id, 'stowAll'), /full/);
  assert.equal(S.chestLoad(a, m), 80); assert.equal(S.load(a), 25);
  ok(S.act(w, a.id, 'fetch', { id: 'wood', n: 9 })); assert.equal(S.load(a), 30, 'as many as fit'); no(S.act(w, a.id, 'fetch', { id: 'wood', n: 5 }), /carry/);
});

test('a chest upgrade needs a house, goods from every craft and coins, and uses them up', () => {
  const { w, a, m } = pair(), next = D.CHESTS[2];
  a.coins = 1e6; Object.assign(S.chest(a, m), next.in);
  no(S.act(w, a.id, 'upgrade'), /house/);
  w.buildings.push({ id: 999, k: 'house', x: m.x + 4, y: m.y, owner: a.id, market: m.id, look: 1 });
  S.chest(a, m).salve--;
  no(S.act(w, a.id, 'upgrade'), /healing salve/);
  S.chest(a, m).salve++; a.coins = next.coins - 1;
  no(S.act(w, a.id, 'upgrade'), /coins/);
  a.coins = next.coins + 7;
  ok(S.act(w, a.id, 'upgrade'));
  assert.equal(a.coins, 7); assert.equal(w.econ.burned.chests, next.coins); assert.deepEqual(S.chest(a, m), {}); assert.equal(S.chestRoom(w, a, m), next.room);
  a.upgrades[m.id] = D.CHESTS.length - 2; no(S.act(w, a.id, 'upgrade'), /largest/);
});

test('each chest is dearer than the last, roomier, and can be paid for out of the one before', () => {
  for (let n = 2; n < D.CHESTS.length; n++) {
    const c = D.CHESTS[n], p = D.CHESTS[n - 1], profs = new Set(Object.keys(c.in).map((id) => D.RECIPES[id].prof));
    assert.ok(c.room > p.room && c.coins > (p.coins ?? 0)); assert.equal(profs.size, 6, 'every craft has a part in it');
    assert.ok(Object.values(c.in).reduce((x, y) => x + y) <= p.room);
  }
});

test('an offer on another chest sets coins aside, and the owner takes it or leaves it', () => {
  const { w, a, b, m, run } = pair();
  S.chest(a, m).leather = 5; b.coins = 500;
  const bid = (n, price, to = a.id, id = 'leather') => S.act(w, b.id, 'bid', { to, id, n, price });
  no(bid(6, 30), /not that many/); no(bid(2, 18), /from 19 to 190/i); no(bid(2, 191)); no(bid(5, 150), /set aside/); no(bid(1, 30, b.id)); no(bid(1.5, 30)); no(bid(1, NaN)); no(bid(1, 30, a.id, 'toString'));
  ok(bid(2, 40)); assert.equal(b.coins, 420);
  const first = w.bids[0].id;
  no(S.act(w, b.id, 'answer', { bid: first, yes: true }), /not for you/);
  place(a, m.x + 30, m.y);   // from anywhere
  ok(S.act(w, a.id, 'answer', { bid: first, yes: true }));
  assert.equal(a.coins, 76); assert.equal(w.econ.burned.tax, 4); assert.equal(S.chest(a, m).leather, 3); assert.equal(S.chest(b, m).leather, 2);
  no(S.act(w, a.id, 'answer', { bid: first, yes: true }), /gone/);
  ok(bid(3, 40)); ok(S.act(w, a.id, 'answer', { bid: w.bids[0].id, yes: false })); assert.equal(b.coins, 420);
  ok(bid(3, 40)); S.chest(a, m).leather = 1; no(S.act(w, a.id, 'answer', { bid: w.bids[0].id, yes: true }), /no longer/);
  ok(S.act(w, b.id, 'cancel', { bid: w.bids[0].id })); assert.equal(b.coins, 420);
  ok(bid(1, 40)); w.bids[0].ends = w.t; run(1.2); assert.equal(w.bids.length, 0); assert.equal(b.coins, 420);
});

test('every recipe can be made and every building raised from raw materials', () => {
  for (const r of [...Object.values(D.RECIPES), ...Object.values(D.BUILDINGS)]) for (const id of Object.keys(r.in)) assert.ok(ITEMS[id], id);
  for (const r of Object.values(D.RECIPES)) if (r.station) assert.ok(D.BUILDINGS[r.station]);
  assert.ok(Object.values(D.BUILDINGS.market.in).reduce((a, b) => a + b) <= D.CARRY + ITEMS.bag.power, 'a founder can carry a market');
});
