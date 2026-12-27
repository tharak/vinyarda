// The rules of trade, building, fighting and upkeep.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/sim/data.js';
import * as S from '../src/sim/sim.js';
import { dares } from '../src/sim/bots.js';
import { arrive, awe, band, baseAt, bandsFor, bond, cannotRecruit, couldBeat, eats, escort, footTiles, hoardValue, hold, inCourt, noSlots, priceOf, strength, take, towerOf } from '../src/sim/towers.js';
import { asOld } from './old.js';
import { layout, LINES, PARENT, UNDER } from '../src/ui/tree.js';
import { drawn } from '../src/ui/icons.js';
import { closest } from '../src/ui/aim.js';
import { dailySecond } from '../src/sim/daily.js';
import { goalOf, dist, zoneAt, inside, findRoute, findNode, ruined, at, makeLand, WATER, SHIFT, WAS } from '../src/sim/world.js';

const { ITEMS, DAY } = D, METALS = Object.keys(D.METALS);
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
function wild(w) { for (let y = 50; y < 150; y++) for (let x = 50; x < 150; x++) if (!zoneAt(w, x, y) && w.ground[y * D.SIZE + x] >= 2 && !zoneAt(w, x + 3, y)) return { x: x + 0.5, y: y + 0.5 }; }

test('prices are seconds of work: swing over drop rate, plus inputs and crafting time', () => {
  assert.equal(ITEMS.copper_ore.value, 5 / 0.5);
  assert.equal(ITEMS.copper_pick.value, 6 * 10 + ITEMS.plank.value + 10);
  assert.equal(ITEMS.tin_pick.value, ITEMS.copper_pick.value + 6 * 12.5 + 12); assert.equal(ITEMS.iron_pick.value, ITEMS.tin_pick.value + 6 * 20 + 14);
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

test('a zone grows by a whole ring once all four supplies are in, and stands still in between', () => {
  const { w, a, m, run } = pair(), goal = () => goalOf(m), fill = (f) => { for (const k in m.supplies) m.supplies[k] = goal() * f; };
  run(1.1); const start = m.reach; assert.equal((start - D.REACH_BASE) % D.RING, 0);
  fill(0.9); m.supplies.timber = goal() * 9; run(2); assert.equal(m.reach, start, 'plenty of one makes up for no other');
  fill(1.05); m.supplies.food = goal() - 5; run(2); assert.equal(m.reach, start);
  a.inv = { meat: 10 }; w.feed.length = 0; ok(S.act(w, a.id, 'give', { id: 'meat', n: 10 })); run(1.1);
  assert.equal(m.reach, start + D.RING); assert.ok(w.feed.some((f) => f.who === a.id && /has grown to/.test(f.text) && f.pic), 'its people are told');
  // Upkeep eats at it for days before the border moves at all.
  const next = goal(); assert.ok(next > 0); const was = m.reach; let moves = 0, last = was; for (let n = 0; n < 20; n++) { run(D.DAY / 20); if (m.reach !== last) { moves++; last = m.reach; } } assert.ok(moves <= 1, `${moves} moves in a day`);
  const l = S.loadWorld(S.saveWorld(w)); assert.equal(l.markets[0].reach, m.reach);
  const old = JSON.parse(S.saveWorld(w)); old.markets[0].reach = m.reach + 0.7; assert.equal(S.loadWorld(JSON.stringify(old)).markets[0].reach % D.RING, 0, 'a zone from an older save ends on a ring');
});

test('neglect takes the rings away one by one, down to a ruin, and gifts bring the city back', () => {
  const { w, a, b, m, run } = pair(), reach = [];
  run(1.1); for (let n = 0; n < 400 && !ruined(m); n++) { for (const k in m.supplies) m.supplies[k] *= 0.9; run(1.1); if (m.reach !== reach.at(-1)) reach.push(m.reach); }
  assert.ok(ruined(m)); assert.equal(m.reach, 0); assert.equal(m.tiles, 0); assert.ok(w.markets.includes(m));
  for (let n = 1; n < reach.length; n++) assert.ok(reach[n] < reach[n - 1]); assert.equal(reach.at(-2), D.REACH_BASE, 'ring by ring');
  ok(S.act(w, a.id, 'attack', { id: b.id }));   // a ruin protects nobody
  b.coins = 1e5; no(S.act(w, b.id, 'mount', { id: 'horse' }), /ruin/);
  a.task = null; a.inv = { wood: 20 };
  ok(S.act(w, a.id, 'give', { id: 'wood', n: 20 })); run(1.1);
  assert.equal(m.reach, D.REACH_BASE); no(S.act(w, a.id, 'attack', { id: b.id }));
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
  a.eq.weapon = 'iron_sword'; a.eq.armor = 'iron_mail';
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

test('iron needs skill and nothing else, not even a city', () => {
  const { w, a, run } = pair(), p = wild(w);
  place(a, p.x, p.y); a.inv = { iron_ore: 2, tin_knife: 1 };
  no(S.act(w, a.id, 'craft', { id: 'iron_knife' }), /Blacksmithing 30/);
  a.skills.smithing = 30; a.eq.knife = 'iron_knife';
  ok(S.act(w, a.id, 'craft', { id: 'iron_knife' })); run(12);
  assert.deepEqual(a.inv, { iron_knife: 1 }); assert.deepEqual(a.chests, {}, 'and it all happened in the bag');
});

test('in the wild you craft from your bag, beside your goods from those too', () => {
  const { w, a, b, m, run } = pair(), p = wild(w); S.chest(a, m).wood = 20;
  place(a, p.x, p.y); a.inv = { wood: 3 };
  ok(S.act(w, a.id, 'craft', { id: 'plank', n: 5 })); run(6);
  assert.deepEqual(a.inv, { wood: 1, plank: 1 }); assert.equal(a.task, null); assert.match(w.feed.at(-1).text, /You stop. You need 2 wood/);
  assert.equal(S.chest(a, m).wood, 20, 'a chest far away is not touched');
  // full to the brim: what makes more than it uses does not fit
  a.inv = { meat: 1, wood: 29 }; no(S.act(w, a.id, 'craft', { id: 'bait' }), /too full/); a.inv = { meat: 1, wood: 26 }; ok(S.act(w, a.id, 'craft', { id: 'bait' })); run(3); assert.deepEqual(a.inv, { wood: 26, bait: 4 });
  // beside your own pile, and not beside someone else's
  a.piles[m.id] = { x: m.x + 9, y: m.y }; place(a, m.x + 9, m.y + 1); a.inv = {}; ok(S.act(w, a.id, 'craft', { id: 'plank' })); run(3); assert.equal(S.chest(a, m).wood, 18); assert.equal(a.inv.plank, 1);
  place(b, m.x + 9, m.y + 1); b.inv = {}; no(S.act(w, b.id, 'craft', { id: 'plank' }), /You need 2 wood/);
  // called away: nothing is lost
  a.inv = { wood: 4 }; place(a, p.x, p.y); ok(S.act(w, a.id, 'craft', { id: 'plank', n: 2 })); run(1); ok(S.act(w, a.id, 'go', { x: p.x + 1, y: p.y })); run(2); assert.deepEqual(a.inv, { wood: 4 });
});

// Flat, dry ground with nothing on it, far from the market.
function meadow(w, len) {
  for (let y = 8; y < 112; y++) for (let x = 8; x < 110 - len; x++) {
    let fine = true;
    for (let k = -1; fine && k <= len; k++) { const i = y * D.SIZE + x + k; if (w.zone[i] || w.ground[i] === WATER || w.kind[i]) fine = false; }
    if (fine) return { x: x + 0.5, y: y + 0.5 };
  }
}

test('crafts queue up: later ones may use what earlier ones make, and none promise the same goods twice', () => {
  const { w, a, m, run } = pair(), p = wild(w); place(a, p.x, p.y); a.skills.carpentry = 20; a.inv = { wood: 8, hide: 1 };
  no(S.act(w, a.id, 'queue', { id: 'rod', n: 2 }), /You need/); assert.deepEqual(a.queue, []);
  ok(S.act(w, a.id, 'queue', { id: 'plank', n: 2 })); ok(S.act(w, a.id, 'queue', { id: 'line' })); ok(S.act(w, a.id, 'queue', { id: 'rod' }));
  assert.deepEqual(a.queue, [{ id: 'plank', n: 2 }, { id: 'line', n: 1 }, { id: 'rod', n: 1 }]); assert.equal(a.task.id, 'plank');
  assert.equal(S.canQueue(w, a, 'plank'), 2); ok(S.act(w, a.id, 'queue', { id: 'plank', n: 99 })); assert.equal(a.queue.at(-1).n, 2, 'only as many as there is wood for');
  no(S.act(w, a.id, 'queue', { id: 'plank' }), /on top of what your queue uses/); no(S.act(w, a.id, 'queue', { id: 'iron_knife' }), /Blacksmithing 30/); no(S.act(w, a.id, 'queue', { id: 'plank', n: 0 }), /how many/);
  run(60); assert.deepEqual(a.queue, []); assert.equal(a.task, null); assert.equal(a.eq.rod, 'rod'); assert.deepEqual(a.inv, { plank: 2 });
});

test('one tap makes a thing with all its parts, if there is enough to make them of', () => {
  const { w, a, run } = pair(), p = wild(w); place(a, p.x, p.y); a.inv = { wood: 4, hide: 1 }; a.eq = {};
  ok(S.act(w, a.id, 'queue', { id: 'rod' })); assert.deepEqual(a.queue, [{ id: 'plank', n: 2 }, { id: 'line', n: 1 }, { id: 'rod', n: 1 }]);
  run(30); assert.equal(a.eq.rod, 'rod'); assert.deepEqual([a.inv, a.queue], [{}, []]);
  a.inv = { wood: 3, hide: 1 }; no(S.act(w, a.id, 'queue', { id: 'copper_rod' }), /Blacksmithing|You need/); assert.deepEqual(a.queue, []);
  // Leather twice over: for the bag, and for the pack that the bag becomes.
  a.skills.leatherworking = 40; a.inv = { hide: 12, copper_ore: 2 }; ok(S.act(w, a.id, 'queue', { id: 'pack' })); assert.deepEqual(a.queue, [{ id: 'leather', n: 6 }, { id: 'bag', n: 1 }, { id: 'pack', n: 1 }]);
  run(60); assert.equal(a.eq.bag, 'pack'); assert.deepEqual(a.inv, {});
});

test('every better version is made from the one before it, and the one you wear will do', () => {
  for (const [id, from] of Object.entries({ tin_axe: 'copper_axe', iron_axe: 'tin_axe', silver_pick: 'iron_pick', gold_knife: 'silver_knife', mithril_sword: 'gold_sword', copper_rod: 'rod', tin_mail: 'copper_mail', bear_armor: 'leather_armor', warg_pack: 'pack', mithril_ring: 'gold_ring', pack: 'bag', copper_crown: 'flower_crown', antlered_hood: 'feathered_cap', stew: 'cooked_meat' })) assert.equal(PARENT[id], from);
  assert.ok(!Object.keys(ITEMS).some((id) => /_bar/.test(id)));
  const { w, a, run } = pair(), p = wild(w); place(a, p.x, p.y); a.skills.smithing = 100; a.eq = { axe: 'tin_axe', weapon: 'iron_sword' }; a.inv = { iron_ore: 4 };
  ok(S.act(w, a.id, 'queue', { id: 'iron_axe' })); run(1); assert.equal(a.eq.axe, 'tin_axe', 'worn until it is done'); run(14);
  assert.equal(a.eq.axe, 'iron_axe'); assert.deepEqual(a.inv, {}); assert.ok(w.feed.some((f) => /You put on the iron axe/.test(f.text)));
  // Something worse than what you wear goes in the bag.
  a.inv = { copper_ore: 6, plank: 1 }; ok(S.act(w, a.id, 'craft', { id: 'copper_sword' })); run(14); assert.equal(a.eq.weapon, 'iron_sword'); assert.deepEqual(a.inv, { copper_sword: 1 });
  no(S.act(w, a.id, 'queue', { id: 'iron_axe', n: 1 }), /You need/);
  // Finery is no better or worse, so it goes on only where there is none, and a crown made of the one you wear stays on.
  a.skills.alchemy = 9; a.skills.jewelry = 100; a.inv = { herb: 10, copper_ore: 15 }; ok(S.act(w, a.id, 'queue', { id: 'copper_crown' })); run(60); assert.equal(a.eq.vanity, 'copper_crown');
  ok(S.act(w, a.id, 'queue', { id: 'copper_ring' })); a.inv.tin_ore = 12; ok(S.act(w, a.id, 'queue', { id: 'tin_crown' })); run(60); assert.deepEqual([a.eq.ring, a.eq.vanity, a.inv], ['copper_ring', 'tin_crown', {}]);
  a.inv = { herb: 10 }; ok(S.act(w, a.id, 'craft', { id: 'flower_crown' })); run(20); assert.deepEqual([a.eq.vanity, a.inv], ['tin_crown', { flower_crown: 1 }]);
});

test('every metal makes the same things, each better, dearer and harder than in the one before', () => {
  assert.deepEqual(METALS, ['copper', 'tin', 'iron', 'silver', 'gold', 'mithril']);
  for (const k of ['axe', 'pick', 'knife', 'sword', 'mail', 'rod', 'ring', 'crown']) METALS.forEach((m, n) => {
    const id = `${m}_${k}`, r = D.RECIPES[id], last = n && `${METALS[n - 1]}_${k}`; assert.ok(r.in[`${m}_ore`] > 0 && r.req <= 100, id);
    if (n) { assert.equal(Object.keys(r.in)[0], last); assert.ok(r.req > D.RECIPES[last].req && ITEMS[id].value > ITEMS[last].value, id); if (k !== 'ring' && k !== 'crown') assert.ok(r.power > D.RECIPES[last].power, id); else assert.equal(r.power, 0); }
    assert.ok(r.req >= D.RAW[`${m}_ore`].req - 1, `${id} takes no less than its ore`);
  });
});

test('an old save gets veins of the new ores, and its mail is iron', () => {
  const { w, a, b, m } = pair(), old = asOld(w, 13), mid = (i) => (i % D.SIZE >= SHIFT && i % D.SIZE < SHIFT + WAS && i >= SHIFT * D.SIZE && i < (SHIFT + WAS) * D.SIZE), veins = (l) => l.kind.reduce((n, k, i) => n + (D.VEINS[k] && l.left[i] ? 1 : 0), 0);
  old.settlers[0].eq = { armor: 'mail_armor' }; old.settlers[0].inv = { [`mail_armor~${b.id}`]: 1, iron_sword: 1 }; old.quests = [{ id: 900, m: m.id, by: b.id, item: 'mail_armor', want: 1, got: 0, each: 900, ends: 1e9 }];
  const spot = w.kind.findIndex((k, i) => D.VEINS[k] && mid(i)); old.settlers[1].piles = { [m.id]: { x: (spot % D.SIZE) + 0.5 - SHIFT, y: Math.floor(spot / D.SIZE) + 0.5 - SHIFT } };
  old.left = asOld({ ...w, left: w.left.map((n, i) => (D.VEINS[w.kind[i]] ? 0 : n)) }).left;
  const l = S.loadWorld(JSON.stringify(old)), [c] = l.settlers; assert.equal(c.eq.armor, 'iron_mail'); assert.deepEqual(c.inv, { [`iron_mail~${b.id}`]: 1, iron_sword: 1 }); assert.equal(ITEMS[`iron_mail~${b.id}`].from, b.id); assert.equal(l.quests[0].item, 'iron_mail');
  assert.equal(veins(l), veins(w) - 1, 'all but the one with a treasure on it'); assert.ok(veins(w) > 120); assert.equal(l.left[spot], 0);
  for (let n = 0; n < 50; n++) S.step(l);
});

test('metal bars in an old save turn back into ore', () => {
  const { w, a, b, m } = pair(), old = asOld(w, 12), [x, y] = old.settlers;
  x.inv = { copper_bar: 3, copper_ore: 1 }; x.chests = { [m.id]: { iron_bar: 2, [`copper_bar~${b.id}`]: 4 } }; x.task = { k: 'craft', id: 'copper_bar', n: 2, t: 0 }; x.queue = [{ id: 'iron_bar', n: 1 }, { id: 'plank', n: 1 }]; x.daily = { day: 1, list: [{ k: 'craft', id: 'copper_bar', want: 7, got: 3, pay: 20 }] };
  old.quests = [{ id: 900, m: m.id, by: y.id, item: 'copper_bar', want: 6, got: 2, each: 30, ends: 1e9 }]; old.listings = [{ id: 901, m: m.id, by: y.id, item: 'iron_bar', n: 5, price: 60, ends: 1e9 }]; old.feed = [{ t: 0, text: 'x', who: null, pic: 'copper_bar:2' }];
  const l = S.loadWorld(JSON.stringify(old)), [c] = l.settlers, held = (list) => list.reduce((n, q) => n + (q.want - q.got) * q.each, 0);
  assert.deepEqual(c.inv, { copper_ore: 7 }); assert.deepEqual(c.chests[m.id], { iron_ore: 4, [`copper_ore~${b.id}`]: 8 }); assert.equal(ITEMS[`copper_ore~${b.id}`].from, b.id); assert.equal(c.task, null); assert.deepEqual(c.queue, [{ id: 'plank', n: 1 }]); assert.equal(c.daily.list[0].id, 'copper_knife');
  assert.deepEqual([l.quests[0].item, l.quests[0].want, l.quests[0].got, l.quests[0].each], ['copper_ore', 12, 4, 15]); assert.equal(held(l.quests), held(old.quests.map((q) => ({ ...q }))), 'the coins set aside still cover it');
  assert.deepEqual([l.listings[0].item, l.listings[0].n, l.listings[0].price], ['iron_ore', 10, 30]); assert.ok(!/_bar/.test(S.saveWorld(l))); for (let n = 0; n < 50; n++) S.step(l);
});

test('the queue waits while its owner does something else, and can be cut short', () => {
  const { w, a, run } = pair(), p = wild(w); place(a, p.x, p.y); a.inv = { wood: 12 };
  ok(S.act(w, a.id, 'queue', { id: 'plank', n: 5 })); run(3); const left = a.queue[0].n; assert.ok(left < 5 && left > 0);
  ok(S.act(w, a.id, 'walk', { dx: 1, dy: 0 })); run(5); assert.equal(a.queue[0].n, left); assert.equal(a.task.k, 'walk');
  ok(S.act(w, a.id, 'stop')); run(1); assert.equal(a.task.k, 'craft'); assert.equal(a.task.n, left);
  ok(S.act(w, a.id, 'queue', { id: 'plank' })); run(0.2); assert.equal(a.task.n, left + 1, 'more of the same joins the line');
  a.inv = {}; run(5); assert.equal(a.task, null); assert.equal(a.queue[0].n, left + 1, 'without wood it waits'); assert.ok(!w.feed.some((f) => /You stop/.test(f.text)));
  a.inv = { wood: 2 }; run(4); assert.deepEqual([a.inv, a.queue[0].n], [{ plank: 1 }, left]);
  const l = S.loadWorld(S.saveWorld(w)); assert.deepEqual(l.settlers[0].queue, a.queue);
  a.inv = { wood: 9, hide: 2 }; ok(S.act(w, a.id, 'queue', { id: 'line' })); run(0.2); ok(S.act(w, a.id, 'unqueue', { i: 0 })); assert.equal(a.task, null); assert.deepEqual(a.queue, [{ id: 'line', n: 1 }]);
  run(0.2); assert.equal(a.task.id, 'line'); ok(S.act(w, a.id, 'unqueue', {})); assert.deepEqual([a.queue, a.task], [[], null]); run(3); assert.equal(a.inv.hide, 2);
});

test('whoever is attacked over a queue fights back, and goes on with it afterwards', () => {
  const { w, a, b, run } = pair(), p = wild(w); place(a, p.x, p.y); place(b, p.x + 1, p.y); a.inv = { wood: 12 }; a.eq = { weapon: 'iron_sword' };
  ok(S.act(w, a.id, 'queue', { id: 'plank', n: 6 })); run(1); S.hurtSettler(w, a, 5, b); assert.equal(a.task.k, 'fight');
  run(40); assert.equal(b.deaths, 1); assert.ok(a.queue.length === 0 || a.task.k === 'craft');
  a.inv = { wood: 4 }; ok(S.act(w, a.id, 'queue', { id: 'plank' })); a.hp = 1; S.hurtSettler(w, a, 500, b); assert.deepEqual(a.queue, [], 'the dead make nothing');
});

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
  w.kind.forEach((k, i) => { if (k && k < 6 && w.left[i]) assert.ok(!S.pavable(w, i)); if (k > 1 && k < 5) { const n = w.left[i]; w.left[i] = 0; assert.ok(!S.pavable(w, i)); w.left[i] = n; } });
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
    const c = D.CHESTS[n], p = D.CHESTS[n - 1], profs = new Set(Object.keys(c.in).map((id) => (D.RECIPES[id] ?? D.RAW[id]).prof));
    assert.ok(c.room > p.room && c.coins > (p.coins ?? 0)); assert.ok(profs.size >= 6, 'nearly every line of work has a part in it');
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
  assert.deepEqual(Object.keys(D.BUILDINGS), ['house', 'market']);
  assert.ok(Object.values(D.BUILDINGS.market.in).reduce((a, b) => a + b) <= D.CARRY + ITEMS.bag.power, 'a founder can carry a market');
});

// ---------------------------------------------------------------- goblins, daily quests and the shadow

function lairFor(w, m, away = 14) {
  const c = { id: 900, race: 'goblin', name: 'Owlstone', x: m.x + away, y: m.y, level: 2, master: null, slots: noSlots(), hunger: 0, hoard: {}, coins: 0, seen: {}, bond: {}, paid: {}, breedAt: 1e9, raidAt: 1e9, covetAt: 1e9 };
  w.towers = [c]; w.bandAt = 1e9;
  const goblin = (more = {}) => { const g = { id: w.nextId++, k: 'goblin', camp: 900, job: 'guard', x: c.x, y: c.y + 1, hp: 30, dir: 1, until: 1e9, tx: c.x, ty: c.y + 1, foe: null, hitAt: 0, hurtAt: -99, runs: 0, t: 0, test: true, ...more }; w.animals.push(g); return g; };
  return { c, goblin };
}

test('goblins empty the shelves of a city, and the chest only of someone with too much', () => {
  for (const shadow of [0, 1]) {
    const { w, a, b, m, run } = pair(), { c, goblin } = lairFor(w, m);
    S.chest(a, m).plank = 50; a.coins = 1e5; m.shelf = { wood: 50 };
    const g = goblin({ job: 'raid', city: m.id }), all = S.circulating(w);
    place(a, m.x - 40, m.y); place(b, m.x - 40, m.y);   // nobody is home
    for (let n = 0; n < 1200 && g.job !== 'guard'; n++) { a.shadow = shadow; run(0.1); }
    assert.equal(g.job, 'guard', 'it got home');
    assert.equal(S.chest(a, m).plank, shadow ? 40 : 50); assert.equal(m.shelf.wood, shadow ? 50 : 40);
    assert.deepEqual(c.hoard, shadow ? { plank: 10 } : { wood: 10 });
    assert.equal(c.coins, shadow ? 4000 : 0); assert.ok(Math.abs(S.circulating(w) - all) < 1e-6, 'its coins are still counted');
    assert.ok(c.seen[a.id], 'the city knows where it came from');
    place(a, c.x, c.y + 0.5); w.animals = []; ok(S.act(w, a.id, 'open', { id: 900 })); run(3.5);
    assert.equal(a.inv[shadow ? 'plank' : 'wood'], 10); assert.equal(a.coins, 1e5);
    run(1.2); assert.equal(c.race, null, 'a tower with nobody there and nothing in it is free');
  }
});

test('a goblin killed on its way home drops its sack', () => {
  const { w, a, m, run } = pair(), { c, goblin } = lairFor(w, m, 25);
  const thief = goblin({ job: 'home', sack: { leather: 3 }, coins: 70, hp: 1, x: m.x + 17, y: m.y + 1 });
  place(a, thief.x, thief.y);
  ok(S.act(w, a.id, 'hunt', { id: thief.id })); run(1.5);
  assert.equal(a.coins, 70); assert.deepEqual(w.drops[0].inv, { leather: 3 }); assert.ok(c.bond[a.id] < 0, 'and the lair resents it');
});

test('in a zone a goblin hurts only whoever strikes it first, and only if greed beats fear', () => {
  const { w, a, b, m, run } = pair(), { goblin } = lairFor(w, m), g = goblin({ job: 'raid', city: m.id, x: m.x - 2, y: m.y + 1, until: 0, hp: 500 });
  a.inv = { iron_sword: 1 }; place(a, m.x - 2, m.y + 1.6); place(b, m.x - 2, m.y + 1.6);
  run(3); assert.equal(a.hp, 100);
  g.job = 'guard';
  ok(S.act(w, a.id, 'hunt', { id: g.id })); run(4);
  assert.ok(a.hp < 100); assert.equal(b.hp, 100);
});

test('goblins attack when greed beats fear, and numbers on either side tip the scales', () => {
  const meet = (goblins, settlers, carried, gear = {}) => {
    const { w, a, b, m, run } = pair(), { c, goblin } = lairFor(w, m, 30);
    c.hoard = { wood: 20 };
    for (let n = 0; n < goblins; n++) goblin({ x: c.x + n * 0.3, until: 0 });
    for (const s of [a, b].slice(0, settlers)) { place(s, c.x, c.y + 4); s.inv = { ...carried }; s.eq = { ...gear }; }
    run(0.3);
    return { foes: w.animals.filter((o) => o.foe).length, run, w, a, c };
  };
  assert.equal(meet(1, 1, {}).foes, 0, 'nothing to gain');
  assert.equal(meet(1, 1, { copper_pick: 1 }).foes, 1, 'something worth having');
  const iron = { weapon: 'iron_sword', armor: 'iron_mail' };
  assert.equal(meet(1, 1, {}, iron).foes, 0, 'one does not dare');
  assert.equal(meet(5, 1, {}, iron).foes, 5, 'five do');
  assert.equal(meet(3, 2, {}, iron).foes, 0, 'three against two do not');
  const { w, c } = meet(1, 2, {}, iron);
  assert.equal(w.drops.length, 1, 'terrified, they pay'); assert.equal(Object.values(w.drops[0].inv)[0] + c.hoard.wood, 20);
});

test('gifts win a lair over: first peace, then a chest they leave alone', () => {
  const { w, a, b, m, run } = pair(), { c, goblin } = lairFor(w, m, 30), g = goblin({ until: 0 });
  a.inv = { copper_pick: 2, wood: 20 }; place(a, c.x, c.y + 20);
  no(S.act(w, a.id, 'offer', { camp: c.id, id: 'wood', n: 1 }), /closer/);
  place(a, c.x, c.y + 4); run(0.3); assert.equal(g.foe, a.id);
  no(S.act(w, a.id, 'offer', { camp: c.id, id: 'wood', n: 21 })); no(S.act(w, a.id, 'offer', { camp: 1, id: 'wood', n: 1 }));
  ok(S.act(w, a.id, 'offer', { camp: c.id, id: 'wood', n: 20 })); assert.equal(c.hoard.wood, 20); assert.ok(c.bond[a.id] >= D.AT_PEACE);
  assert.equal(g.foe, null); a.hp = 100; run(4); assert.equal(a.hp, 100, 'peace holds, though it still wants the picks');
  ok(S.act(w, a.id, 'offer', { camp: c.id, id: 'copper_pick', n: 1 })); assert.ok(c.bond[a.id] >= D.FRIENDS);
  S.chest(a, m).plank = 50; a.coins = 1e5; m.shelf = { wood: 50 }; place(a, m.x - 40, m.y); place(b, m.x - 40, m.y); Object.assign(g, { job: 'raid', city: m.id, via: null });
  for (let n = 0; n < 1200 && g.job !== 'guard'; n++) { a.shadow = 1; run(0.1); }
  assert.equal(S.chest(a, m).plank, 50); assert.equal(m.shelf.wood, 40, 'the city still pays');
  const before = c.bond[a.id]; place(a, c.x, c.y + 1); w.animals = []; ok(S.act(w, a.id, 'open', { id: c.id })); run(3.5); assert.ok(c.bond[a.id] < before - 0.4, 'stealing from friends');
});

test('finery falls with its wearer, and goblins pick it up, wear it and lose it the same way', () => {
  const { w, a, b, m, run } = pair(), { c, goblin } = lairFor(w, m, 30);
  place(a, c.x, c.y + 4); place(b, c.x, c.y + 12); a.eq = { vanity: 'copper_crown' }; a.hp = 1;
  const g = goblin({ x: c.x, y: c.y + 3, until: 0 });
  run(3); assert.equal(a.deaths, 1, 'the crown was worth killing for'); run(4);
  assert.equal(g.hat, 'copper_crown'); assert.equal(w.drops.length, 0);
  b.eq = { weapon: 'iron_sword', armor: 'iron_mail' }; ok(S.act(w, b.id, 'hunt', { id: g.id })); run(14);
  const d = w.drops.find((o) => o.inv.copper_crown); assert.ok(d, 'it falls again');
  ok(S.act(w, b.id, 'loot', { id: d.id })); run(12); assert.equal(b.inv.copper_crown, 1);
  goblin(); place(b, c.x, c.y + 7); ok(S.act(w, b.id, 'offer', { camp: c.id, id: 'copper_crown', n: 1 })); place(b, m.x, m.y); run(1.5);
  assert.ok(w.animals.some((o) => o.hat === 'copper_crown'), 'a gift is worn too');
});

test('monsters never attack each other, whatever they are wearing or carrying', () => {
  const { w, a, b, m, run } = pair(), { c, goblin } = lairFor(w, m, 30);
  w.towers.push({ ...c, id: 901, name: 'Mudmaw', hoard: {}, seen: {}, bond: {}, paid: {} });
  place(a, m.x, m.y); place(b, m.x, m.y);
  const all = [goblin({ until: 0, hat: 'copper_crown' }), goblin({ camp: 901, until: 0, sack: { iron_ore: 18 }, coins: 500 })];
  for (const k of ['wolf', 'boar', 'deer']) { const o = { id: w.nextId++, k, x: c.x, y: c.y, hp: D.ANIMALS[k].hp, dir: 1, until: 0, tx: c.x, ty: c.y, foe: null, hitAt: 0, test: true }; w.animals.push(o); all.push(o); }
  run(60);
  for (const o of all) { assert.equal(o.hp, D.ANIMALS[o.k].hp); assert.ok(!o.foe); }
});

test('a lone thief facing someone far stronger drops its sack and runs', () => {
  const { w, a, m, run } = pair(), { goblin } = lairFor(w, m, 25), g = goblin({ job: 'home', sack: { leather: 3 }, coins: 40, hp: 90, x: m.x + 15, y: m.y });
  a.eq = { weapon: 'iron_sword', armor: 'iron_mail' }; place(a, g.x, g.y);
  ok(S.act(w, a.id, 'hunt', { id: g.id })); run(1.6);
  assert.ok(g.hp > 0 && !g.sack); assert.equal(a.coins, 40); assert.deepEqual(w.drops[0].inv, { leather: 3 });
});

test('raiders turn back at the border of a city they dare not enter', () => {
  const { w, a, b, m, run } = pair(), { goblin } = lairFor(w, m, 25), g = goblin({ job: 'raid', city: m.id, x: m.x + m.reach + 1, y: m.y });
  for (const s of [a, b]) { place(s, m.x, m.y + 1); s.eq = { weapon: 'iron_sword', armor: 'iron_mail' }; }
  run(3); assert.equal(g.job, 'home'); assert.match(w.feed.at(-1).text, /did not dare/);
});

test('daily quests pay once, in new coins, and start afresh each day', () => {
  const { w, a, m, run } = pair(); run(1.2);
  assert.equal(a.daily.list.length, D.DAILY); assert.ok(a.daily.list.every((q) => !q.dark), 'nobody is rich yet');
  a.daily.list = [{ k: 'give', want: 8, got: 0, pay: 20 }];
  place(a, m.x, m.y + 1); a.inv = { wood: 9 };
  ok(S.act(w, a.id, 'give', { id: 'wood', n: 1 })); assert.equal(a.coins, 0);
  ok(S.act(w, a.id, 'give', { id: 'wood', n: 4 })); assert.equal(a.coins, 20); assert.equal(w.econ.made.daily, 20);
  ok(S.act(w, a.id, 'give', { id: 'wood', n: 4 })); assert.equal(a.coins, 20);
  const old = a.daily; run(D.DAY); assert.notEqual(a.daily, old); assert.equal(a.daily.day, 2);
});

test('riches cast a shadow that darkens the daily quests, and spending lifts it slowly', () => {
  const { w, a, b, run } = pair();
  a.coins = 1e5; run(D.DAY * 3);
  assert.ok(a.shadow > 0.9); assert.ok(b.shadow < 0.01);
  assert.ok(a.daily.list.filter((q) => q.dark).length >= 2, 'all that a world of two people and one city can offer');
  assert.ok(!b.daily.list.some((q) => q.dark && q.id !== a.id), 'the poor are set only against the rich');
  a.coins = 0; const before = a.shadow; run(D.DAY); assert.ok(a.shadow > before * 0.5 && a.shadow < before * 0.7);
  run(D.DAY * 8); assert.ok(a.shadow < 0.05);
});

test('nothing on the page says what riches do', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['../index.html', '../README.md']) assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), 'utf8'), /shadow|corrupt/i);
});

test('every daily quest pays the same, whatever it asks', () => {
  const { w, a } = pair();
  a.shadow = 1; a.coins = 50000;
  const kinds = new Set();
  for (let d = 1; d < 40; d++) { a.daily = null; w.t = d * DAY; dailySecond(w); for (const q of a.daily.list) { kinds.add(q.k); assert.equal(q.pay, D.DAILY_PAY, q.k); } }
  assert.ok(['defeat', 'rob', 'strip'].some((k) => kinds.has(k)), [...kinds].join());
});

test('a level adds up professions and dread, and only the total can be seen', async () => {
  const { a } = pair();
  assert.equal(S.level(a), 1);
  for (const k of Object.keys(a.skills)) a.skills[k] = 50;
  assert.equal(S.level(a), 65);
  a.shadow = 0.5; assert.equal(S.level(a), 65 + D.DREAD / 2);
  const { describe } = await import('../src/ui/panels.js'), { w, b } = pair();
  b.shadow = 1;
  const card = describe(w, w.settlers[0], { k: 'settler', id: b.id });
  assert.equal(card.title, b.name); assert.match(card.facts, new RegExp(`Level[^>]*>.*<b[^>]*>${1 + D.DREAD}</b>`)); assert.ok(!/dread|shadow/i.test(card.facts));
});

test('settlers dare to attack the weak and the laden, less so the dreaded, and more so together', () => {
  const w = S.createWorld(3, { settlers: 4 }), [, s, o, p] = w.settlers, at = wild(w);
  for (const x of [s, o, p]) { place(x, at.x, at.y); x.shadow = 0; x.inv = { wood: 40 }; for (const k of Object.keys(x.skills)) x.skills[k] = 50; }
  s.mind.trip = { k: 'raid' };
  assert.ok(dares(w, s, o));
  o.shadow = 1; assert.ok(!dares(w, s, o));
  p.mind.trip = { k: 'raid' };
  assert.ok(dares(w, s, o));
});

test('a treasure is the goods kept in a city, with the coins in the city called home', () => {
  const { w, a, m } = pair();
  a.coins = 120; a.chests[m.id] = { wood: 10 };
  assert.equal(S.treasure(a, m), 120 + 10 * ITEMS.wood.value);
  assert.equal(S.treasure(a, { ...m, id: -1 }), 0);
  assert.ok(w.markets.length);
});

test('the square stays clear, and every place on it is near enough to trade from', () => {
  const { w, a, m } = pair();
  for (const [k, o] of Object.entries(D.SQUARE)) {
    assert.ok(Math.hypot(...o.at) <= D.TRADE_RANGE, k);
    assert.equal(w.kind[at(m.x + o.x, m.y + o.y)], 0, k);
    place(a, m.x, m.y + 1); a.inv = { plank: 99, block: 99, leather: 99 };
    no(S.act(w, a.id, 'build', { k: 'house', x: Math.floor(m.x + o.x) + 0.5, y: Math.floor(m.y + o.y) + 0.5 }), /square/);
  }
});

test('a save from before the square moves houses off it and loses none', () => {
  const { w, a, m } = pair(), old = asOld(w, 4);
  for (const [n, [x, y]] of [[-4, -1], [3, 1], [-3, -3], [7, 2]].entries()) old.buildings.push({ id: 9000 + n, k: 'house', x: m.x + x - SHIFT, y: m.y + y - SHIFT, owner: a.id, market: m.id, look: 1 });
  const l = S.loadWorld(JSON.stringify(old)), far = l.buildings.find((b) => b.id === 9003);
  assert.equal(l.v, 18); assert.equal(l.buildings.length, old.buildings.length);
  assert.deepEqual([far.x, far.y], [m.x + 7, m.y + 2]);
  for (const b of l.buildings) for (const o of Object.values(D.SQUARE)) assert.ok(Math.hypot(m.x + o.x - b.x, m.y + o.y - b.y) >= 1.8, b.id);
  assert.equal(new Set(l.buildings.map((b) => `${b.x},${b.y}`)).size, l.buildings.length);
});

const spots = (w) => w.settlers.flatMap((s) => Object.entries(s.piles).map(([m, p]) => ({ s, m: S.market(w, +m), ...p })));
test('everyone has a treasure of their own on the map, on free ground inside the zone', () => {
  for (const seed of [1, 5, 9]) {
    const w = S.createWorld(seed); assert.equal(spots(w).length, 0, 'not before they own something');
    for (const s of w.settlers) s.coins = 5;
    for (let n = 0; n < 11; n++) S.step(w);
    const all = spots(w); assert.equal(all.length, w.settlers.length);
    for (const [n, p] of all.entries()) {
      assert.equal(S.cannotPile(w, p.s, p.m, p.x, p.y), null, `${seed} ${p.s.name}`);
      for (const q of all.slice(n + 1)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 1.5, 'they do not overlap');
    }
  }
});

test('a treasure moves anywhere free inside the zone, and nowhere else', () => {
  const { w, a, b, m, run } = pair(), move = (x, y) => S.act(w, a.id, 'pile', { x, y });
  a.coins = b.coins = 5; run(1.1);
  const free = (x, y) => { const i = at(x, y); w.ground[i] = 2; w.kind[i] = 0; w.left[i] = 0; w.road[i] = 0; };
  place(a, m.x, m.y + 1);
  let edge = 5; while (zoneAt(w, m.x + edge + 1, m.y)) edge++;
  free(m.x + edge, m.y); ok(move(m.x + edge, m.y)); assert.deepEqual(a.piles[m.id], { x: m.x + edge, y: m.y });
  no(move(m.x + edge + 1, m.y), /zone of/);
  no(move(m.x - 4, m.y - 0.7), /square/);
  free(m.x, m.y + 6); w.kind[at(m.x, m.y + 6)] = 1; w.left[at(m.x, m.y + 6)] = 3; no(move(m.x, m.y + 6), /Clear/);
  free(m.x, m.y + 6); w.road[at(m.x, m.y + 6)] = 1; no(move(m.x, m.y + 6), /road/);
  free(m.x, m.y + 6); w.ground[at(m.x, m.y + 6)] = WATER; no(move(m.x, m.y + 6), /sink/);
  free(m.x, m.y + 6); b.piles[m.id] = { x: m.x + 1, y: m.y + 6 }; no(move(m.x, m.y + 6), new RegExp(b.name));
  b.piles[m.id] = { x: m.x - 6, y: m.y }; ok(move(m.x, m.y + 6));
  a.inv = { plank: 99, block: 99, leather: 99 };
  no(S.act(w, a.id, 'build', { k: 'house', x: m.x, y: m.y + 6 }), /Move it first/);
  place(a, m.x - 40, m.y); no(move(m.x, m.y + 7), /closer/);
});

test('a treasure can be used where it lies, and offers on it made there, far from the market', () => {
  const { w, a, b, m } = pair(), x = m.x + 9, y = m.y;
  a.piles[m.id] = { x, y }; a.inv = { wood: 5 }; a.home = m.id;
  place(a, m.x + 6, m.y); ok(S.act(w, a.id, 'stowAll')); assert.deepEqual(a.chests[m.id], { wood: 5 });
  ok(S.act(w, a.id, 'fetch', { id: 'wood', n: 2, m: m.id })); assert.equal(a.inv.wood, 2);
  no(S.act(w, a.id, 'sell', { id: 'wood', n: 1 }), /market/);
  b.coins = 100; place(b, x + 1, y); ok(S.act(w, b.id, 'bid', { to: a.id, id: 'wood', n: 1, price: 10, m: m.id }));
  place(b, x + 6, y); no(S.act(w, b.id, 'bid', { to: a.id, id: 'wood', n: 1, price: 10, m: m.id }), /closer/);
});

test('a treasure stays put when its city falls to ruin, and goes once it is empty elsewhere', () => {
  const { w, a, m, run } = pair();
  a.piles[m.id] = { x: m.x + 5, y: m.y + 2 };
  for (const k in m.supplies) m.supplies[k] = 0;
  run(2); assert.ok(ruined(m)); assert.deepEqual(a.piles[m.id], { x: m.x + 5, y: m.y + 2 });
  place(a, m.x + 5, m.y + 3); no(S.act(w, a.id, 'pile', { x: m.x + 6, y: m.y + 5 }), /ruin/);
  a.home = -1; a.chests = {}; run(1.1); assert.equal(a.piles[m.id], undefined);
});

test('goblins go to the treasure they are after, wherever it is moved', () => {
  const { w, a, b, m, run } = pair(), { goblin } = lairFor(w, m);
  S.chest(a, m).plank = 50; a.coins = 1e4; run(1.1);
  const g = goblin({ job: 'raid', city: m.id });
  place(a, m.x, m.y - 1); place(b, m.x - 40, m.y); a.hp = 1;
  let moved = false, closest = 99;
  for (let n = 0; n < 1500 && !g.sack; n++) {
    a.shadow = 1; a.hp = 1; run(0.1);
    if (g.mark && !moved) { moved = true; Object.assign(a.piles[m.id], S.pileSpot(w, a, m, { x: m.x, y: m.y + 6 })); }
    closest = Math.hypot(g.x - a.piles[m.id].x, g.y - a.piles[m.id].y);
  }
  assert.ok(moved && g.sack, 'it got there'); assert.ok(closest < 1.5, `it was ${closest} away`); assert.equal(g.sack.plank, 10);
});

test('a save from before piles gives everyone one, and keeps all they own', () => {
  const w = S.createWorld(4), old = asOld(w, 5);
  for (const s of old.settlers) { delete s.piles; s.chests = { [old.markets[0].id]: { wood: 3 } }; }
  const l = S.loadWorld(JSON.stringify(old));
  assert.equal(l.v, 18); assert.equal(spots(l).length, l.settlers.length);
  assert.ok(l.settlers.every((s) => S.chest(s, l.markets[0]).wood === 3));
  assert.deepEqual(JSON.parse(S.saveWorld(S.loadWorld(S.saveWorld(l)))).settlers.map((s) => s.piles), l.settlers.map((s) => s.piles));
});

// ---------------------------------------------------------------- fishing

function shoal(w, k) { const n = findNode(w, w.markets[0].x, w.markets[0].y, k, 100); return n.i; }
const fish = (w, s, i) => S.act(w, s.id, 'gather', { i });
test('fishing takes a rod, and is done from dry land', () => {
  const { w, a, run } = pair(), i = shoal(w, 6), before = w.left[i];
  place(a, (i % D.SIZE) + 8, Math.floor(i / D.SIZE) + 0.5); w.zone.fill(0);
  no(fish(w, a, i), /rod/);
  a.eq.rod = 'rod'; ok(fish(w, a, i));
  for (let n = 0; n < 900 && w.left[i] === before; n++) { a.hp = 100; run(0.1); }
  assert.ok(a.inv.trout >= 1, 'it caught one'); assert.ok(!S.swimming(w, a), 'without getting wet');
  assert.ok(Math.hypot((i % D.SIZE) + 0.5 - a.x, Math.floor(i / D.SIZE) + 0.5 - a.y) <= D.CAST + 0.4);
  for (let n = 0; n < 4000 && w.left[i]; n++) { a.hp = 100; run(0.1); }
  assert.equal(w.left[i], 0); assert.ok(a.skills.fishing > 1); no(fish(w, a, i), /comes back/);
  delete a.eq.rod; assert.ok(!a.task || (run(0.2), !a.task), 'and no rod, no fishing');
});

test('pike need skill and bait, one for each fish', () => {
  const { w, a, run } = pair(), i = shoal(w, 7); w.zone.fill(0);
  place(a, (i % D.SIZE) + 6, Math.floor(i / D.SIZE) + 0.5); a.eq.rod = 'iron_rod';
  no(fish(w, a, i), /Fishing 30/); a.skills.fishing = 60; no(fish(w, a, i), /bait/);
  a.inv = { bait: 3 }; ok(fish(w, a, i));
  for (let n = 0; n < 3000 && a.task; n++) { a.hp = 100; run(0.1); }
  assert.deepEqual(a.inv, { pike: 3 }); assert.match(w.feed.at(-1).text, /out of bait/);
});

test('a piece of meat makes four bait, and every rod can be made and beats the last', () => {
  const { w, a, m, run } = pair(); place(a, m.x, m.y + 1);
  a.inv = { meat: 2 }; ok(S.act(w, a.id, 'craft', { id: 'bait', n: 2 })); run(6); assert.deepEqual(a.inv, { bait: 8 });
  assert.equal(ITEMS.bait.value * 4, ITEMS.meat.value + 2); assert.equal(ITEMS.pike.value, 8 / 0.4 + ITEMS.bait.value);
  a.inv = { plank: 2, hide: 1 }; ok(S.act(w, a.id, 'craft', { id: 'line' })); run(3); ok(S.act(w, a.id, 'craft', { id: 'rod' })); run(8);
  assert.equal(a.eq.rod, 'rod', 'and is in hand at once'); assert.equal(S.swingTime(a, 'trout'), 6);
  assert.ok(ITEMS.rod.power < ITEMS.copper_rod.power && ITEMS.copper_rod.power < ITEMS.iron_rod.power);
});

test('a bridge can be laid over a shoal, and drives the fish away', () => {
  const { w, a, run } = pair(), i = shoal(w, 6); w.zone.fill(0);
  place(a, (i % D.SIZE) + 0.5, Math.floor(i / D.SIZE) + 0.5); a.inv = { plank: 4 }; a.paving = true;
  ok(S.act(w, a.id, 'walk', { dx: 1, dy: 0 })); run(0.2);
  assert.equal(w.road[i], 1); assert.equal(w.left[i], 0); assert.equal(typeof fish(w, a, i), 'string');
});

test('a save from before there were fish gets its shoals, full', () => {
  const old = asOld(S.createWorld(6), 6);
  for (const s of old.settlers) delete s.skills.fishing;
  const l = S.loadWorld(JSON.stringify(old)); let n = 0;
  l.kind.forEach((k, i) => { if (k > 5) { n++; assert.equal(l.left[i], D.NODES[k].amount); } });
  assert.ok(n > 40); assert.ok(l.settlers.every((s) => s.skills.fishing === 1));
});

// ---------------------------------------------------------------- fewer settlers, no forges

test('the game has three simulated settlers with a trade each, and one lair of each race for them', () => {
  const w = S.createWorld(9), bots = w.settlers.filter((s) => s.mind);
  assert.equal(bots.length, 3); assert.equal(new Set(bots.map((s) => s.mind.likes)).size, 3); assert.equal(bandsFor(w), 1);
  const crowd = S.createWorld(9, { settlers: D.CROWD }); assert.equal(bandsFor(crowd), D.BAND_MOST); assert.equal(new Set(crowd.settlers.map((s) => s.name)).size, D.CROWD, 'everyone has a name of their own');
});

test('in an old save most settlers move away, and every coin is still accounted for', () => {
  const w = S.createWorld(12, { settlers: 24 });
  for (let n = 0; n < 6000 * 3.5; n++) S.step(w);
  const me = w.settlers[0], m = S.market(w, me.home), other = w.settlers[20]; me.coins += 500; w.econ.made.sales += 500;
  w.buildings.push({ id: 90001, k: 'forge', x: m.x + 6, y: m.y + 6, owner: me.id, market: m.id, look: 1 }, { id: 90002, k: 'house', x: m.x - 6, y: m.y + 6, owner: other.id, market: m.id, look: 1 });
  S.chest(other, m).wood = 9; other.piles[m.id] ??= { x: m.x + 9, y: m.y + 9 };
  if (!w.bids.some((b) => b.by === me.id)) { place(me, m.x, m.y + 1); ok(S.act(w, me.id, 'bid', { to: other.id, id: 'wood', n: 2, price: 8 })); }
  me.daily.list.push({ k: 'defeat', id: other.id, want: 1, got: 0, pay: 20, dark: true });
  const purse = me.coins, set = w.bids.filter((b) => b.by === me.id).reduce((a, b) => a + b.n * b.price, 0), had = S.count(me.chests[m.id], 'block'), old = asOld(w, 7);
  delete old.econ.burned.left; old.camps = [1, 2].map((n) => ({ id: 90002 + n, name: `Mudmaw ${n}`, x: 20 + n * 30, y: 30, hoard: { wood: 3 }, coins: 0, seen: {}, bond: {}, paid: {}, breedAt: 0, raidAt: 1e9 })); old.animals = old.animals.filter((a) => !a.camp);
  const l = S.loadWorld(JSON.stringify(old)), you = l.settlers.find((s) => !s.mind), books = () => Object.values(l.econ.made).reduce((a, b) => a + b) - Object.values(l.econ.burned).reduce((a, b) => a + b);
  assert.equal(l.v, 18); assert.equal(l.settlers.length, 4); assert.equal(l.towers.filter((c) => c.race).length, 1); assert.ok(l.econ.burned.left > 0);
  assert.ok(Math.abs(S.circulating(l) - books()) < 0.01); assert.equal(you.coins, purse + set, 'your offers come back to you');
  assert.ok(!l.buildings.some((b) => b.k === 'forge')); assert.equal(S.count(you.chests[m.id], 'block'), had + 14, 'you get the stone of your forge back'); assert.ok(l.buildings.some((b) => b.id === 90002), 'their houses stay');
  assert.ok(!you.daily.list.some((q) => q.k === 'defeat')); assert.ok(l.animals.every((a) => !a.camp || l.towers.some((c) => c.id === a.camp)));
  for (const k of ['quests', 'listings', 'bids']) for (const o of l[k]) assert.ok(!o.by || S.settler(l, o.by));
  for (let n = 0; n < 6000 * 1.5; n++) S.step(l);
  assert.ok(Math.abs(S.circulating(l) - books()) < 0.01); assert.ok(l.settlers.every((s) => Number.isFinite(s.x)));
});

// ---------------------------------------------------------------- the action button

test('the action button goes for whatever is closest, and first of all for whoever attacks you', () => {
  const { w, a, b, m } = pair(), p = wild(w), i = at(p.x, p.y), clear = () => { for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const n = at(p.x + x, p.y + y); w.kind[n] = 0; w.left[n] = 0; } };
  clear(); place(a, p.x, p.y); place(b, m.x, m.y); w.towers = []; assert.equal(closest(w, a), null);
  w.kind[i + 3] = 1; w.left[i + 3] = 6; w.kind[i + 2] = 4; w.left[i + 2] = 8;
  assert.deepEqual(closest(w, a).send, ['gather', { i: i + 3 }], 'iron takes more skill, so the tree it is'); a.skills.mining = 100; assert.equal(closest(w, a).verb, 'Mine');
  w.drops.push({ id: 900, x: p.x, y: p.y + 1.5, inv: { wood: 1 }, gone: 1e9 }); assert.deepEqual(closest(w, a).send, ['loot', { id: 900 }]);
  const deer = { id: 901, test: 1, k: 'deer', x: p.x - 1, y: p.y, hp: 9, left: 2 }; w.animals.push(deer); assert.equal(closest(w, a).verb, 'Hunt'); deer.dead = true; assert.equal(closest(w, a).verb, 'Skin');
  place(b, p.x + 0.4, p.y); assert.equal(closest(w, a).verb, 'Skin', 'other settlers are left alone'); S.hurtSettler(w, a, 1, b); assert.deepEqual(closest(w, a).send, ['attack', { id: b.id }]);
  for (const c of [closest(w, a)]) assert.equal(S.act(w, a.id, ...c.send), null);
});

test('in a city the action button opens the building or the treasure you stand at', () => {
  const { w, a, b, m } = pair(); a.coins = b.coins = 50; S.act(w, a.id, 'stop'); S.act(w, b.id, 'stop');
  for (const [k, o] of Object.entries(D.SQUARE)) { place(a, m.x + o.at[0], m.y + o.at[1]); assert.deepEqual(closest(w, a).visit, [m, k]); }
  for (const s of [a, b]) { const q = s.piles[m.id]; place(a, q.x + 0.7, q.y + 0.1); assert.deepEqual(closest(w, a).pile, [s, m.id]); }
});

// ---------------------------------------------------------------- the craft tree

test('the craft view has a line for each kind of thing, made of what stands in front of it', () => {
  // Each line is one thing getting better. Raw materials have none, and nothing branches.
  assert.deepEqual(LINES.flat().sort(), Object.keys(D.RECIPES).sort());
  for (const line of LINES) line.forEach((id, n) => { assert.equal(PARENT[id], line[n - 1] ?? null); if (n) assert.equal(ITEMS[id].slot, ITEMS[line[0]].slot, id); });
  for (const line of ['axe', 'pick', 'knife', 'sword', 'ring'].map((k) => METALS.map((m) => `${m}_${k}`)).concat([['rod', ...METALS.map((m) => `${m}_rod`)], ['flower_crown', ...METALS.map((m) => `${m}_crown`)], METALS.map((m) => `${m}_mail`), ['leather_armor', 'bear_armor', 'warg_armor', 'troll_armor', 'dragon_armor'], ['bag', 'pack', 'warg_pack', 'troll_pack', 'dragon_pack'], ['plank'], ['cooked_meat', 'stew']])) assert.ok(LINES.some((l) => l.join() === line.join()), line.join());
  assert.deepEqual(Object.values(UNDER).flat().map((l) => l[0]).sort(), LINES.map((l) => l[0]).sort()); assert.deepEqual(UNDER.mining, []); assert.ok(UNDER.smithing.some((l) => l[0] === 'rod')); assert.ok(UNDER.jewelry.some((l) => l[0] === 'flower_crown'));
  for (const id of ['copper_axe', 'copper_pick', 'copper_knife', 'copper_sword']) assert.deepEqual(Object.keys(D.RECIPES[id].in), ['copper_ore', 'plank']);
  for (const width of [280, 312, 350, 390, 480, 560, 700, 780, 930, 1200]) {
    const { at, step, plates, heads, width: wide, height } = layout(width), all = Object.entries(at);
    assert.deepEqual(Object.keys(at).sort(), Object.keys(D.RECIPES).sort()); assert.ok(wide <= width + 0.01, `${wide} fits in ${width}`); assert.ok(step >= 40, `room for the name, ${step}`); assert.equal(plates.length, LINES.length);
    for (const [a, p] of all) { assert.ok(p.x - 18 > 0 && p.x + 18 < wide && p.y > 36 && p.y < height - 48, `${a} at ${width}`); for (const [b, q] of all) assert.ok(a === b || Math.abs(p.x - q.x) > step - 1 || Math.abs(p.y - q.y) > 85, `${a} and ${b} overlap`); }
    for (const p of [...plates, ...heads]) for (const q of [...plates, ...heads]) assert.ok(p === q || p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, 'lines overlap');
    // Every skill has its bar once, and what it makes stands below that and beside no other.
    assert.deepEqual(heads.map((h) => h.prof).sort(), Object.keys(D.PROFESSIONS).sort()); for (const h of heads) assert.ok(h.w >= 76 && h.x >= 0 && h.x + h.w <= wide, `${h.prof} at ${width}`);
    for (const h of heads) for (const line of UNDER[h.prof]) for (const id of line) { const p = at[id]; assert.ok(p.x > h.x && p.x < h.x + h.w && p.y > h.y); assert.ok(!heads.some((o) => o !== h && o.y > h.y && o.y < p.y && p.x > o.x && p.x < o.x + o.w), `${id} stands under ${h.prof}`); }
    for (const [id, up] of Object.entries(PARENT)) if (up) { assert.equal(at[up].y, at[id].y); assert.ok(Math.abs(at[id].x - at[up].x - step) < 0.01, `${id} stands right behind ${up}`); }
  }
  for (const id of Object.keys(ITEMS)) assert.ok(drawn(id), `${id} has a picture`);
});

test('a full bag is carried to your treasure, and all of it put in', () => {
  const { w, a, m, run } = pair(), n = findNode(w, m.x + 22, m.y, 1, 40);
  const start = (inv) => { place(a, n.x + 1, n.y); a.inv = inv; w.left[n.i] = 6; ok(S.act(w, a.id, 'gather', { i: n.i })); };
  start({ stone: 28 }); for (let n = 0; n < 60 && a.task?.k === 'gather'; n++) run(1);
  assert.equal(a.task?.k, 'haul'); assert.equal(S.load(a), 30); assert.ok(w.feed.some((f) => /bag is full/.test(f.text)));
  run(60); assert.equal(S.load(a), 0); assert.deepEqual(a.chests[m.id], { stone: 28, wood: 2 }); assert.equal(a.task, null);
  assert.ok(a.piles[m.id] && dist(a, a.piles[m.id]) < 6, 'and there you stay');
  // Anything else you do calls it off, and tapping a tree with a full bag starts it again.
  start({ stone: 29, salve: 1 }); assert.equal(a.task.k, 'haul'); run(3); ok(S.act(w, a.id, 'go', { x: n.x, y: n.y })); run(20); assert.equal(S.load(a), 30);
  // A pile that lies elsewhere by now is still where you go.
  start({ stone: 30 }); const p = S.pileSpot(w, a, m, { x: m.x - 6, y: m.y + 4 }); a.piles[m.id] = p; ok(S.act(w, a.id, 'gather', { i: n.i })); run(60);
  assert.equal(S.load(a), 0); assert.ok(dist(a, p) < 2);
  // Only what fits goes in. After that you are told, and stay where you are.
  a.chests[m.id] = { stone: 70 }; start({ wood: 30 }); run(60); assert.equal(S.chestLoad(a, m), 80); assert.equal(S.load(a), 20); assert.match(w.feed.at(-1).text, /no room for the other 20/);
  place(a, n.x + 1, n.y); a.inv = { wood: 30 }; no(S.act(w, a.id, 'gather', { i: n.i }), /so is your chest/); assert.equal(a.task, null);
});

test('taking goods out, or a beast that fills the bag, is told apart', () => {
  const { w, a, m, run } = pair();
  a.chests[m.id] = { wood: 60 }; place(a, m.x, m.y + 1); ok(S.act(w, a.id, 'fetch', { id: 'wood', n: 30 })); run(5);
  assert.equal(S.load(a), 30, 'what you take out to build with stays with you'); assert.equal(a.task, null);
  const { x, y } = wild(w), deer = { id: w.nextId++, k: 'deer', x, y, hp: 0, dead: true, left: 1, gone: w.t + 999, test: true };
  place(a, x + 0.5, y); a.inv = { wood: 29 }; w.animals.push(deer); ok(S.act(w, a.id, 'hunt', { id: deer.id })); for (let n = 0; n < 20 && a.task?.k === 'skin'; n++) run(1);
  assert.equal(a.task?.k, 'haul', 'the last hide of a beast fills it too');
});

test('an old save forgets the skill of taking things apart, and whoever was at it stops', () => {
  const { w } = pair(), old = asOld(w, 13); assert.equal(Object.keys(D.PROFESSIONS).length, 13);
  for (const s of old.settlers) { s.skills.recycling = 40; s.skills.mining = 7; } old.settlers[0].task = { k: 'recycle', id: 'copper_axe', n: 1, m: null, t: 0, done: 0, got: {} };
  const l = S.loadWorld(JSON.stringify(old)); assert.equal(l.settlers[0].task, null);
  for (const s of l.settlers) { assert.deepEqual(Object.keys(s.skills).sort(), Object.keys(D.PROFESSIONS).sort()); assert.equal(s.skills.mining, 7); }
  for (let n = 0; n < 50; n++) S.step(l);
});

// Try until it works, as anyone would.
const lift = (w, s, o, id, m, run) => { for (let n = 0; n < 400; n++) { o.robbedAt = -9999; const before = S.load(s), why = S.act(w, s.id, 'steal', { from: o.id, id, m: m.id }); if (why) return why; run(5); if (S.load(s) > before) return null; } return 'no luck'; };

test('stealing marks what is taken, and only taking back your own is innocent', () => {
  const { w, a, b, m, run } = pair(), wood = `wood~${b.id}`;
  b.chests[m.id] = { wood: 40, iron_sword: 1 }; place(b, m.x, m.y + 1); ok(S.act(w, b.id, 'settle')); place(b, m.x - 8, m.y);
  no(S.act(w, a.id, 'steal', { from: b.id, id: 'wood', m: m.id }) ?? (place(a, m.x + 30, m.y), S.act(w, a.id, 'steal', { from: b.id, id: 'wood', m: m.id })), /beside the treasure/);
  const p = b.piles[m.id]; place(a, p.x + 1, p.y); a.inv = {};
  no(S.act(w, a.id, 'steal', { from: b.id, id: 'stone', m: m.id }), /none left/); no(S.act(w, a.id, 'steal', { from: a.id, id: 'wood', m: m.id }), /nobody/);
  assert.ok(S.stealChance(w, a, b, 'iron_sword', m.id) < S.stealChance(w, a, b, 'wood', m.id) / 5, 'dear things are hard to hide');
  ok(lift(w, a, b, 'wood', m, run));
  assert.deepEqual(a.inv, { [wood]: 2 }); assert.equal(b.chests[m.id].wood, 38); assert.equal(ITEMS[wood].name, 'Stolen wood'); assert.equal(ITEMS[wood].from, b.id);
  assert.ok(a.shadow > 0 && a.thefts === 1 && a.skills.stealing > 1); assert.ok(!Object.keys(ITEMS).includes(wood), 'lists of items stay as they are');
  const dark = a.shadow; run(60); assert.ok(a.shadow > dark, 'keeping it is no better'); assert.ok(b.shadow < 1e-9);
  // B finds it in the treasure of A, and takes it back: the mark is gone, and nothing else happened.
  a.inv = {}; a.chests[m.id] = { [wood]: 6, stone: 5 }; ok(S.act(w, a.id, 'stop')); place(a, m.x + 9, m.y); const q = a.piles[m.id]; place(b, q.x + 1, q.y); b.inv = {};
  ok(lift(w, b, a, wood, m, run)); assert.deepEqual(b.inv, { wood: 2 }); assert.equal(b.thefts, 0); assert.ok(b.shadow < 1e-9); assert.match(w.feed.map((f) => f.text).join(' '), /You took back your 2 wood/);
  // Someone else's mark stays on, whoever steals it next.
  const c = JSON.parse(JSON.stringify(a)); c.id = w.nextId++; c.name = 'Cato'; w.settlers.push(c); place(c, q.x + 1, q.y); c.inv = {}; ok(lift(w, c, a, wood, m, run)); assert.deepEqual(c.inv, { [wood]: 2 });
});

test('stolen goods are worth half to honest hands, and stay stolen in whatever they become', () => {
  const { w, a, b, m, run } = pair(), hot = D.stolenId('wood', b.id), axe = D.stolenId('copper_axe', b.id);
  assert.equal(D.stolenId(hot, 99), `wood~99`); place(a, m.x, m.y + 1);
  a.inv = { [hot]: 10, wood: 1 }; ok(S.act(w, a.id, 'sell', { id: hot, n: 2 })); assert.equal(a.coins, 4, 'half'); assert.equal(w.econ.made.sales, 4); assert.equal(m.shelf[hot], 2);
  no(S.act(w, a.id, 'list', { id: hot, n: 1, price: 30 }), /from 2 to 20/); ok(S.act(w, a.id, 'list', { id: hot, n: 1, price: 2 })); ok(S.act(w, a.id, 'cancel', { offer: w.listings[0].id }));
  a.coins = 100; ok(S.act(w, a.id, 'buy', { id: hot, n: 1 })); assert.equal(a.coins, 80, 'half to buy as well');
  a.shadow = 0.5; ok(S.act(w, a.id, 'sell', { id: hot, n: 1 })); assert.equal(a.coins, 84, 'some hands get the full price'); ok(S.act(w, a.id, 'buy', { id: hot, n: 1 })); assert.equal(a.coins, 44); a.shadow = 0;
  // Notice boards want honest goods. Crafts take any, honest ones first, and what comes out is marked.
  w.quests.push({ id: 900, m: m.id, by: null, item: 'wood', want: 5, got: 0, each: 4, ends: 1e9 }); no(S.act(w, a.id, 'deliver', { quest: 900, n: 2 }), /do not have/);
  a.chests = {}; a.inv = { wood: 2, [hot]: 3 }; ok(S.act(w, a.id, 'craft', { id: 'plank', n: 2 })); run(10); assert.deepEqual(a.inv, { plank: 1, [`plank~${b.id}`]: 1, [hot]: 1 });
  // Worn, stowed, dropped and picked up again, it keeps its mark, until its owner has it.
  a.inv = { [axe]: 1 }; ok(S.act(w, a.id, 'equip', { id: axe })); assert.equal(S.power(a, 'axe'), 1.5); a.inv = { [hot]: 4 };
  Object.assign(a, wild(w)); S.hurtSettler(w, a, 999, b); const bag = w.drops.at(-1); assert.deepEqual(bag.inv, { [hot]: 4, [axe]: 1 });
  place(b, bag.x, bag.y); b.inv = {}; ok(S.act(w, b.id, 'loot', { id: bag.id })); run(2); assert.deepEqual(b.inv, { wood: 4, copper_axe: 1 });
});

test('a pocket can be picked wherever its owner goes, and a caught hand comes back empty', () => {
  const { w, a, b, m, run } = pair(); b.inv = { herb: 30 }; b.coins = 500; delete a.mind;
  place(a, m.x + 4, m.y + 3); place(b, m.x + 5, m.y + 3); let caught = 0, got = 0;
  for (let n = 0; n < 60; n++) { const had = S.load(a); ok(S.act(w, a.id, 'steal', { from: b.id })); if (n % 9 === 0) S.act(w, b.id, 'go', { x: m.x - 4 + (n % 5) * 2, y: m.y + 3 }); run(9); if (S.load(a) > had) got++; else caught++; if (S.load(a) > 20) a.inv = {}; }
  assert.ok(got > 2 && caught > got, `${got} worked, ${caught} did not`); assert.equal(b.coins, 500); assert.ok(S.load(b) < 30); assert.ok(!w.feed.some((f) => f.who === b.id), 'nobody is told');
  assert.equal(b.log[0].k, 'stolen'); assert.equal(b.log[0].m, null); assert.equal(b.log.reduce((n, e) => n + e.n, 0), 30 - S.load(b));
  a.inv = { stone: 30 }; no(S.act(w, a.id, 'steal', { from: b.id }), /cannot carry/); b.inv = {}; a.inv = {}; ok(S.act(w, a.id, 'steal', { from: b.id })); run(9); assert.deepEqual(a.inv, {});
  a.inv = { [D.stolenId('herb', b.id)]: 5 }; a.eq = { rod: D.stolenId('rod', b.id) };
  const text = S.saveWorld(w).replaceAll(`~${b.id}"`, '~77"'), l = S.loadWorld(text); assert.equal(ITEMS['herb~77'].from, 77); assert.equal(S.power(l.settlers[0], 'rod'), 1); S.step(l);
  const old = asOld(w, 9); for (const s of old.settlers) { delete s.skills.stealing; delete s.thefts; delete s.robbedAt; }
  assert.ok(S.loadWorld(JSON.stringify(old)).settlers.every((s) => s.skills.stealing === 1 && s.robbedAt < 0 && s.thefts === 0));
});

test('a treasure keeps a log of what went in, what came out and what was stolen, without a name', async () => {
  const { w, a, b, m, run } = pair(); delete b.mind; place(b, m.x, m.y + 1); b.inv = { wood: 20 }; S.keepLog(w, b);
  ok(S.act(w, b.id, 'stow', { id: 'wood', n: 20 })); run(1); assert.deepEqual(b.log.map((e) => [e.m, e.k, e.id, e.n]), [[m.id, 'in', 'wood', 20]]);
  ok(S.act(w, b.id, 'fetch', { id: 'wood', n: 4 })); b.inv = {}; run(1);
  b.skills.carpentry = 5; ok(S.act(w, b.id, 'craft', { id: 'plank', n: 3 })); run(25); assert.deepEqual(b.log.map((e) => [e.k, e.id, e.n]), [['out', 'wood', 10], ['in', 'wood', 20]], 'small steps add up to one line');
  const p = b.piles[m.id]; place(a, p.x + 1, p.y); place(b, m.x - 8, m.y); a.inv = {}; run(70); w.feed.length = 0; ok(lift(w, a, b, 'wood', m, run));
  assert.deepEqual([b.log[0].k, b.log[0].id, b.log[0].n], ['stolen', 'wood', S.load(a)]); assert.ok(!w.feed.some((f) => f.who === b.id));
  const { page } = await import('../src/ui/panels.js'), ui = { tab: 'world', sub: { world: 'log' } }, log = page(w, b, ui);
  assert.match(log, /aria-label="Stolen: 2 wood"/); assert.ok(log.includes(m.name), 'it says where'); assert.ok(!log.includes(a.name)); assert.ok(!/Stolen:|rows log/.test(page(w, a, ui)), 'it is for its owner only');
  const l = S.loadWorld(S.saveWorld(w)); assert.deepEqual(l.settlers.map((s) => s.log), w.settlers.map((s) => s.log)); S.act(l, l.settlers[1].id, 'stop'); assert.equal(l.settlers[1].log.length, b.log.length);
});

test('the small buttons offer what makes sense where you stand', async () => {
  const { closest, handy } = await import('../src/ui/aim.js'), { w, a, b, m } = pair(), said = (most) => handy(w, a, closest(w, a), most).map((o) => `${o.verb} ${o.icon}`), at = (k) => place(a, m.x + D.SQUARE[k].at[0], m.y + D.SQUARE[k].at[1]);
  w.towers = []; w.quests = []; a.daily = { day: 1, list: [] };
  // At the notice board: the best paid quest goes on the action button, the next beside it.
  w.quests.push({ id: 801, m: m.id, by: 0, item: 'stone', want: 5, got: 2, each: 5, ends: 1e9 }, { id: 802, m: m.id, by: 0, item: 'hide', want: 9, got: 0, each: 8, ends: 1e9 }, { id: 803, m: m.id, by: a.id, item: 'herb', want: 9, got: 0, each: 8, ends: 1e9 });
  at('quests'); a.inv = { stone: 8, hide: 4, herb: 2 }; const red = closest(w, a); assert.deepEqual([red.verb, red.icon, red.n, red.send], ['Deliver', 'hide', 4, ['deliver', { quest: 802, n: 4 }]]);
  const list = handy(w, a, red); assert.deepEqual([list[0].verb, list[0].icon, list[0].n], ['Deliver', 'stone', 3]); assert.ok(!list.some((o) => o.icon === 'hide' && o.verb !== 'Make')); assert.ok(!said().includes('Deliver herb'), 'not to your own quest');
  for (const o of [red, list[0]]) ok(S.act(w, a.id, ...o.send)); assert.equal(closest(w, a).verb, 'Quests');
  // What the city is short of, never your gear or stolen things.
  w.quests = []; a.inv = { wood: 20, iron_sword: 1, [D.stolenId('stone', b.id)]: 5 }; a.eq = { weapon: 'iron_sword' }; m.supplies = { timber: 0, stone: 0, food: 50, goods: 50 }; at('market'); const give = handy(w, a, closest(w, a)).find((o) => o.verb === 'Give'); assert.deepEqual([give.icon, give.n], ['wood', 10]); ok(S.act(w, a.id, ...give.send));
  m.supplies.timber = 900; assert.ok(!said().some((s) => /^Give/.test(s)), 'it has more than enough wood');
  // The builder's yard wants the parts of a house.
  a.inv = { wood: 4, stone: 4, hide: 4, meat: 2 }; at('build'); assert.deepEqual(said().sort(), ['Make block', 'Make leather', 'Make plank']);
  // Beside your treasure you can put things in.
  a.inv = { iron_ore: 2 }; const q = (ok(S.act(w, a.id, 'settle')), a.piles[m.id]); place(a, q.x + 0.5, q.y + 0.2); assert.equal(closest(w, a).pile[0], a); assert.ok(said().includes('Put in satchel'));
  // Out in the wild: a better tool for what is near, a rod where fish are, a cure when hurt.
  place(a, m.x, m.y); const free = w.settlers.length; assert.ok(free); w.settlers.forEach((s) => { s.piles = {}; }); const x = 10.5, y = 10.5; w.kind.fill(0); place(a, x, y); a.eq = {}; const i = Math.floor(y) * D.SIZE + Math.floor(x) + 1;
  w.kind[i] = 1; w.left[i] = 5; a.inv = { iron_sword: 1, copper_axe: 1 }; assert.equal(closest(w, a).icon, 'copper_axe'); assert.equal(said()[0], 'Wear copper_axe'); ok(S.act(w, a.id, 'equip', { id: 'copper_axe' })); assert.equal(said()[0], 'Wear iron_sword');
  w.kind[i] = 6; a.inv = { plank: 2, line: 1 }; a.eq = {}; a.skills.carpentry = 30; const fish = closest(w, a); assert.ok(fish.off && fish.icon === 'rod'); no(S.act(w, a.id, ...fish.send)); assert.equal(said()[0], 'Make rod');
  a.inv = { stew: 1, salve: 1 }; a.hp = 30; a.healAt = -99; a.hurtAt = -99; assert.equal(said()[0], 'Heal stew'); a.hurtAt = w.t; assert.equal(said()[0], 'Heal salve', 'nobody eats in a fight');
});

// ---------------------------------------------------------------- few words

test('whatever the game says or refuses comes with pictures that are drawn, and the words for whoever asks', async () => {
  const { picsOf, spoken } = await import('../src/ui/say.js'), { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/sim/sim.js', import.meta.url), 'utf8');
  const lines = src.split('\n').filter((l) => !/say\(w/.test(l) || /cannot|return '/.test(l)).join('\n'), all = new Set([...lines.matchAll(/(?:return|\?|:|=>)\s*\(?(['`])([A-Z][^'`]*?\.)\1/g)].map((m) => m[2]));
  assert.ok(all.size > 70);
  for (const t of all) {
    const text = t.replace(/\$\{D\.PROFESSIONS[^}]*\}/, 'Mining').replace(/\$\{low\(short[^}]*\}|\$\{ITEMS\[[^}]*\}|\$\{low\(id\)\}/, 'plank').replace(/\$\{band[^}]*\}/, 'from 4 to 40').replace(/\$\{(NODES|n\.name)[^}]*\}/, 'tree').replace(/\$\{thief\.k\}/, 'orc').replace(/\$\{[^}]*\}/g, '7'), pics = picsOf(text);
    assert.ok(pics, text); for (const p of pics.split(' ')) assert.ok(drawn(p.split(':')[0]), `${p} for "${text}"`);
    assert.ok(spoken(text).includes('aria-label='), text);
  }
});

test('a day of news: every message has pictures, all of them drawn', async () => {
  const { picsOf } = await import('../src/ui/say.js'), w = S.createWorld(4, { settlers: 8 }), me = w.settlers.find((s) => !s.mind), seen = new Map();
  for (let n = 0; n < 9000; n++) {
    S.step(w);
    if (n % 300 === 0) { me.inv = { wood: 20 }; S.act(w, me.id, 'give', { id: 'wood', n: 10 }); }
    if (n === 4000) S.act(w, me.id, 'craft', { id: 'plank', n: 99 });
    for (const f of w.feed.splice(0)) seen.set(f.text, f.pic || picsOf(f.text));
  }
  assert.ok(seen.size >= 3, `${seen.size} messages`);
  for (const [text, pic] of seen) { assert.ok(pic, text); for (const p of pic.split(' ')) assert.ok(drawn(p.split(':')[0]), `${p} for "${text}"`); }
});

// What can be read on a page without holding anything.
const seen = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)).replace(/\s+/g, ' ');
test('skills, items, actions and tabs show their names, not only their pictures', async () => {
  const { page, tabsOf } = await import('../src/ui/panels.js'), { row } = await import('../src/ui/say.js'), { w, a, m } = pair();
  Object.assign(a.inv, { iron_sword: 1, stew: 2, wood: 9 }); a.chests[m.id] = { plank: 4 };
  const ui = (tab, sub, more = {}) => ({ tab, sub: { [tab]: sub }, look: a.id, at: m.id, speed: 1, wide: 390, ...more }), at = (...o) => seen(page(w, a, ui(...o)));
  const says = (text, ...names) => { for (const n of names) assert.ok(text.includes(n), `${n} is missing in: ${text.slice(0, 200)}`); };
  says(at('me', 'gear'), 'Iron sword', 'Wear', ...Object.values(D.SLOTS).map((s) => s.name));
  says(at('me', 'bag', { sel: 'stew' }), 'Iron sword', 'Stew', 'Wood', 'Use', 'Put in');
  says(at('market', 'sell', { sel: 'wood' }), 'Wood', 'Plank', 'Give', 'Sell', 'Offer');
  assert.ok(!at('pile').includes('Move'), 'nothing lies here yet'); a.piles[m.id] = { x: m.x + 4.5, y: m.y + 4.5 }; says(at('pile', '', { sel: 'box:plank' }), 'Plank', 'Wood', 'Take', 'Move');
  says(at('quests', 'post', { choosing: true }), 'Post', ...Object.values(ITEMS).map((i) => i.name));
  says(at('build'), 'House', 'Road', 'Lay road', 'Stone block');
  says(at('craft'), ...Object.values(D.PROFESSIONS), ...Object.keys(D.RECIPES).map((id) => ITEMS[id].name));
  for (const tab of ['me', 'market', 'pile', 'quests', 'world']) for (const [name] of Object.values(tabsOf(ui(tab)) ?? {})) assert.ok(name.length > 2);
  assert.equal(seen(row('wood:3 hammer:1/45:Blacksmithing ban', 26, true)).trim(), 'Wood 3 Blacksmithing 1/45');
  assert.equal(seen(row('wood:3', 26)).trim(), '3');
});

// ---------------------------------------------------------------- jewelry, hides, the other races, and the larger world

test('rings and crowns are jewelry now, and everything else out of metal is still for the smith', () => {
  for (const m of METALS) { for (const k of ['ring', 'crown']) assert.equal(D.RECIPES[`${m}_${k}`].prof, 'jewelry'); for (const k of ['axe', 'pick', 'knife', 'sword', 'mail', 'rod']) assert.equal(D.RECIPES[`${m}_${k}`].prof, 'smithing'); }
  const { w, a, run } = pair(); a.skills.smithing = 100; a.inv = { copper_ore: 15 };
  no(S.act(w, a.id, 'craft', { id: 'copper_crown' }), /Jewelry/); ok(S.act(w, a.id, 'craft', { id: 'copper_ring', n: 1 })); run(12);
  assert.equal(a.eq.ring ?? Object.keys(a.inv).find((id) => id === 'copper_ring'), 'copper_ring'); assert.ok(a.skills.jewelry > 1); assert.equal(a.skills.smithing, 100);
});

test('every tougher hide makes a better coat and a larger bag, each out of the one before', () => {
  const step = (line, slot) => line.forEach((id, n) => { const r = D.RECIPES[id]; assert.equal(ITEMS[id].slot, slot); if (n) { assert.ok(ITEMS[id].power > ITEMS[line[n - 1]].power); assert.ok(r.req > D.RECIPES[line[n - 1]].req); assert.equal(PARENT[id], line[n - 1]); } });
  step(['leather_armor', 'bear_armor', 'warg_armor', 'troll_armor', 'dragon_armor'], 'armor'); step(['bag', 'pack', 'warg_pack', 'troll_pack', 'dragon_pack'], 'bag');
  assert.equal(PARENT.copper_mail, null, 'mail is a line of its own');
  for (const line of LINES) for (const id of line.slice(1)) assert.equal(Object.values(PARENT).filter((p) => p === PARENT[id]).length, 1, 'no line branches');
  const hides = Object.entries(D.RAW).filter(([, r]) => r.from); assert.equal(hides.length, 4);
  for (const [id, r] of hides) { assert.equal(D.ANIMALS[r.from].hide, id); assert.ok(drawn(id)); }
});

test('a tough hide takes skill: without it you spoil it, and get an ordinary one', () => {
  for (const [k, skill, want] of [['bear', 1, 'hide'], ['bear', 18, 'bear_hide'], ['troll', 50, 'hide'], ['troll', 56, 'troll_hide'], ['dragon', 100, 'dragon_hide']]) {
    const { w, a, m, run } = pair(), { c } = lairFor(w, m, 25); a.skills.skinning = skill; a.eq = { knife: 'mithril_knife', bag: 'dragon_pack' }; place(a, c.x, c.y + 3);
    const lairs = D.RACES[k]; w.animals.push({ id: 7000, k, ...(lairs ? { camp: 900, job: 'guard' } : {}), x: c.x, y: c.y + 3, hp: 0, dead: true, left: 20, gone: 1e9, test: true });
    ok(S.act(w, a.id, 'hunt', { id: 7000 })); run(120);
    const got = Object.keys(a.inv).filter((id) => id !== 'meat'); assert.deepEqual(got, [want], `${k} ${skill}`); assert.equal(!!a.inv.meat, k === 'bear');
    assert.equal(/spoil/.test(w.feed.map((f) => f.text).join()), want === 'hide');
  }
});

test('bands of all six races settle beside the towers, one at a time, each with something in the chest', () => {
  for (const seed of [2, 5]) {
    const w = S.createWorld(seed, { settlers: 4 }), races = Object.keys(D.RACES), held = () => w.towers.filter((c) => c.race); w.settlers.forEach((s) => delete s.mind); let last = 0;
    assert.equal(w.towers.length, D.TOWERS); assert.equal(held().length, 0, 'at first they all stand empty'); let first;
    for (let n = 0; n < DAY * 80 && held().length < 6; n++) { S.step(w); assert.ok(held().length - last < 2); last = held().length; first ??= held()[0]?.race; }
    assert.deepEqual(held().map((c) => c.race).sort(), [...races].sort()); assert.equal(first, 'goblin');
    for (const c of held()) {
      const R = D.RACES[c.race], d = Math.min(...w.markets.map((m) => dist(m, c))); assert.ok(d > R.far[0] - 20 && d < R.far[1] + 20, `${c.race} ${d}`);
      assert.ok(Object.keys(c.hoard).length); const n = band(w, c).length; assert.ok(n > 0 && n <= R.band); for (const id of R.keeps) assert.ok(ITEMS[id], id);
      for (const mood of ['', '_mad', ...(R.fearless ? [] : ['_afraid', '_glad'])]) assert.ok(drawn(c.race + mood), c.race + mood);
    }
  }
});

const folk = (w, c, race, more = {}) => { c.race = race; const a = { id: w.nextId++, k: race, camp: c.id, job: 'guard', x: c.x, y: c.y + 1, hp: D.ANIMALS[race].hp, dir: 1, until: 0, tx: c.x, ty: c.y + 1, foe: null, hitAt: 0, hurtAt: -99, runs: 0, t: 0, test: true, ...more }; w.animals.push(a); return a; };
test('the dead and dragons fear nobody, the dead take no gifts, and trolls want much to be bought', () => {
  const best = { weapon: 'mithril_sword', armor: 'mithril_mail' };
  for (const [race, foe] of [['goblin', false], ['kobold', false], ['skeleton', true], ['dragon', true]]) {
    const { w, a, m, run } = pair(), { c } = lairFor(w, m, 30), o = folk(w, c, race); a.eq = { ...best }; place(a, c.x, c.y + 4); run(0.3); assert.equal(o.foe === a.id, foe, race);
  }
  const { w, a, m } = pair(), { c } = lairFor(w, m, 30); folk(w, c, 'skeleton'); a.inv = { copper_crown: 1, wood: 40 }; place(a, c.x, c.y + 4);
  no(S.act(w, a.id, 'offer', { camp: c.id, id: 'copper_crown', n: 1 }), /want nothing/); assert.equal(a.inv.copper_crown, 1);
  c.race = 'troll'; ok(S.act(w, a.id, 'offer', { camp: c.id, id: 'wood', n: 40 })); assert.ok(Math.abs(c.bond[a.id] - (40 * ITEMS.wood.value) / 800) < 1e-9);
});

test('only goblins, kobolds and orcs raid; the others stay with their hoard', () => {
  for (const race of Object.keys(D.RACES)) {
    const { w, a, b, m, run } = pair(), { c } = lairFor(w, m, 30); m.shelf = { gold_ore: 60 }; c.raidAt = 0; for (let n = 0; n < 5; n++) folk(w, c, race);
    for (const s of [a, b]) place(s, m.x - 45, m.y); run(3);
    assert.equal(w.animals.some((o) => o.job === 'raid'), !!D.RACES[race].raids, race);
  }
});

test('nobody from a lair follows you far from it, and what is left alone heals', () => {
  const { w, a, m, run } = pair(), { c } = lairFor(w, m, 40), o = folk(w, c, 'dragon', { hp: 200 }); a.hp = 1e6; place(a, c.x, c.y + 4); run(1); assert.equal(o.foe, a.id);
  for (let n = 0; n < 60; n++) { place(a, a.x + 0.35, a.y); a.hp = 1e6; run(0.1); if (!inside(a.x + 1, a.y)) break; } run(12);
  assert.ok(dist(o, c) < 20); assert.equal(o.foe, null); assert.ok(o.hp > 200);
});

test('the better your arms, the more of them you can take on', () => {
  const s = (weapon, armor) => ({ hp: 100, eq: { weapon, armor }, inv: {} }), poor = s('copper_sword', 'leather_armor'), rich = s('mithril_sword', 'dragon_armor');
  assert.ok(couldBeat(poor, 'goblin', 2)); assert.ok(!couldBeat(poor, 'troll', 2)); assert.ok(!couldBeat(poor, 'dragon', 1)); assert.ok(couldBeat(rich, 'troll', 2)); assert.ok(couldBeat({ ...rich, inv: { salve: 3 } }, 'dragon', 1));
});

test('a save from the smaller world lies in the middle of the larger one, with everything where it was', () => {
  const w = S.createWorld(12, { settlers: 24 }); for (let n = 0; n < 6000 * 3; n++) S.step(w);
  const cut = w.kind.findIndex((k, i) => k === 1 && Math.hypot((i % D.SIZE) - w.start.x, Math.floor(i / D.SIZE) - w.start.y) < 20); w.left[cut] = 0; w.spentAt[cut] = w.t;
  const l = S.loadWorld(JSON.stringify(asOld(w))); assert.equal(l.v, 18);
  assert.deepEqual(l.markets.map((m) => [m.x, m.y]), w.markets.map((m) => [m.x, m.y])); assert.deepEqual(l.buildings.map((b) => [b.x, b.y]), w.buildings.map((b) => [b.x, b.y]));
  assert.deepEqual(l.settlers.map((s) => s.piles), w.settlers.map((s) => s.piles)); assert.deepEqual([...l.roads], [...w.roads]); assert.equal(l.left[cut], 0);
  for (const s of l.settlers) assert.equal(s.skills.jewelry, s.skills.smithing, 'whoever knew how to make rings still does');
  assert.ok(l.towers.every((c) => !c.race || c.race === 'goblin')); const feet = new Set(l.towers.flatMap(footTiles)); let gone = 0; w.left.forEach((n, i) => { if (l.left[i] < n && !feet.has(i)) gone++; }); assert.ok(gone < 5, 'nothing is lost but what the towers stand on');
  for (let n = 0; n < 3000; n++) S.step(l);
  assert.ok(l.settlers.every((s) => Number.isFinite(s.x)));
});

test('the world is larger than it was, and there is a place in it for bears and wargs, but not near where you start', () => {
  assert.ok(D.SIZE >= 200); const w = S.createWorld(3); for (let n = 0; n < 6000; n++) S.step(w);
  for (const k of ['bear', 'warg']) { const all = w.animals.filter((a) => a.k === k); assert.ok(all.length > 5, k); assert.ok(all.length <= D.ANIMALS[k].most + 1); assert.ok(all.every((a) => dist(a, w.start) > D.ANIMALS[k].away - 22)); }
  for (let seed = 1; seed < 9; seed++) { const { start } = makeLand(seed); assert.ok(Math.hypot(start.x - D.SIZE / 2, start.y - D.SIZE / 2) < 62); }
});

// ---------------------------------------------------------------- towers, bases and outcasts

// A pair beside a tower far from any city, where so many of a kind live, or nobody.
function atTower(race = null, n = 0) {
  const p = pair(), { w, a, b } = p, c = w.towers.filter((o) => dist(o, w.markets[0]) > 40).sort((x, y) => dist(x, w.start) - dist(y, w.start))[0];
  w.bandAt = 1e9; if (race) { arrive(w, c, race, n); for (const o of band(w, c)) o.test = true; Object.assign(c, { raidAt: 1e9, covetAt: 1e9, breedAt: 1e9 }); }
  place(a, c.x, c.y + 4); place(b, c.x + 60, c.y);
  return { ...p, c };
}
const arm = (s) => { s.eq.weapon = 'mithril_sword'; s.eq.armor = 'mithril_mail'; };
const timber = (s, k = D.BUILDINGS.house) => { for (const [id, n] of Object.entries(k.in)) S.put(s.inv, id, n); };
// Their tower is built up to this stage, from what they carry.
function buildUp(w, s, c, level = 1) {
  for (place(s, c.x, c.y + 2); c.level < level;) { timber(s, D.STAGES[c.level + 1]); const was = c.level; ok(S.act(w, s.id, 'raise')); for (let n = 0; n < 700 && s.task; n++) { w.animals = w.animals.filter((o) => o.test); S.step(w); } assert.equal(c.level, was + 1); }
  return baseAt(w, c);
}

test('twelve towers stand in the same places on the same land, each on clear ground of its own', () => {
  for (const seed of [1, 2, 7]) {
    const w = S.createWorld(seed), again = S.createWorld(seed);
    assert.equal(w.towers.length, D.TOWERS); assert.equal(new Set(w.towers.map((c) => c.name)).size, D.TOWERS);
    assert.deepEqual(w.towers.map((c) => [c.name, c.x, c.y]), again.towers.map((c) => [c.name, c.x, c.y]));
    for (const c of w.towers) {
      assert.ok(footTiles(c).every((i) => !w.left[i] && w.ground[i] !== WATER), c.name); assert.ok(dist(c, w.start) >= D.TOWER_AWAY);
      for (const o of w.towers) assert.ok(o === c || dist(o, c) > 13, `${c.name} and ${o.name}`);
    }
  }
});

test('an empty tower is claimed by walking in, and nobody holds two', () => {
  const { w, a, b, c } = atTower(), other = w.towers.find((o) => o !== c && !o.race);
  place(a, c.x, c.y + 20); no(S.act(w, a.id, 'claim', { id: c.id }), /closer to the tower/);
  place(a, c.x, c.y + 4); ok(S.act(w, a.id, 'claim', { id: c.id })); assert.equal(towerOf(w, a), c); assert.equal(baseAt(w, c), null, 'nobody lives in a ruin');
  no(S.act(w, a.id, 'claim', { id: c.id }), /yours already/);
  place(a, other.x, other.y + 3); ok(S.act(w, a.id, 'claim', { id: other.id })); assert.equal(towerOf(w, a), other); assert.equal(c.master, null);
  no(S.act(w, b.id, 'claim', { id: 12345 }), /gone/);
});

test('folk who fear a settler enough give in, the dead never do', () => {
  const { w, a, c } = atTower('goblin', 4);
  no(S.act(w, a.id, 'claim', { id: c.id }), /do not fear you enough/); assert.ok(awe(w, c, a) < 1);
  arm(a); assert.ok(awe(w, c, a) >= 1, String(awe(w, c, a))); ok(S.act(w, a.id, 'claim', { id: c.id }));
  assert.equal(c.master, a.id); assert.equal(c.race, null); assert.equal(c.slots[1].k, 'goblin'); assert.equal(band(w, c).length, D.RACES.goblin.pack, 'as many as there is room for stay'); assert.equal(w.animals.filter((o) => o.job === 'leave').length, 1);
  // It never stood empty, so it is a base at once. Their home stays where it was until they move in, with all they have.
  const m = S.market(w, a.home), base = baseAt(w, c); assert.equal(c.level, 2, 'goblins live in towers of level 2'); assert.ok(!m.tower); assert.equal(S.houseOf(w, a, base), c); a.coins = 70; a.chests[m.id] = { stone: 4 }; a.upgrades[m.id] = 1;
  place(a, c.x, c.y + 2); ok(S.act(w, a.id, 'settle')); assert.equal(a.home, base.id); assert.equal(a.chests[base.id].stone, 4); assert.equal(a.chests[m.id], undefined); assert.equal(S.chestLevel(w, a, base), 2); assert.equal(S.treasure(a, base), 70 + 4 * D.ITEMS.stone.value);
  const dead = atTower('skeleton', 1); arm(dead.a); no(S.act(dead.w, dead.a.id, 'claim', { id: dead.c.id }), /fear nobody/);
});

test('folk can be bought instead, friends for less, and share out what they had', () => {
  const { w, a, b, c } = atTower('goblin', 4), full = priceOf(c, a), theirs = D.HIRE * D.RACES.goblin.cost;
  c.hoard = { wood: 5 }; c.coins = 30; a.coins = full - 1;
  no(S.act(w, a.id, 'hire', { id: c.id }), new RegExp(`They want ${full} coins`));
  c.bond[a.id] = 1; assert.equal(priceOf(c, a), full - theirs / 2); assert.ok(full - theirs > 300, 'and half of what it took to build'); const was = S.circulating(w);
  ok(S.act(w, a.id, 'hire', { id: c.id })); assert.equal(c.master, a.id); assert.equal(a.coins, theirs / 2 - 1); assert.equal(hoardValue(c), 0);
  assert.equal(w.econ.burned.hire, full - theirs / 2 + 30); assert.equal(S.circulating(w) + w.econ.burned.hire, was);
  no(S.act(w, a.id, 'hire', { id: c.id }), /yours already/);
  const dead = atTower('skeleton', 2); dead.a.coins = 1e6; no(S.act(dead.w, dead.a.id, 'hire', { id: dead.c.id }), /cannot be hired/);
  place(b, c.x, c.y + 4); b.coins = 5000; no(S.act(w, b.id, 'hire', { id: c.id }), /well looked after/);
  const none = atTower(); no(S.act(none.w, none.a.id, 'hire', { id: none.c.id }), /nobody to pay/);
});

// Everyone who has come to the tower counts as part of the test, and is there already.
const settled = (w, c) => { for (const o of band(w, c)) Object.assign(o, { test: true, job: 'guard', x: c.x, y: c.y + 2 }); return band(w, c); };

test('each level of a tower opens one more place, for monsters of that rank or less, and gives it a larger zone', () => {
  const { w, a, b, c } = atTower(); no(S.act(w, a.id, 'recruit', { slot: 0, race: 'kobold' }), /no tower/); ok(S.act(w, a.id, 'claim', { id: c.id })); arm(a); a.shadow = 0;
  no(S.act(w, a.id, 'recruit', { slot: 0, race: 'kobold' }), /live in a ruin/); const base = buildUp(w, a, c); assert.equal(base.reach, D.towerReach(1));
  no(S.act(w, a.id, 'recruit', { slot: 0, race: 'goblin' }), /place of level 2/); no(S.act(w, a.id, 'recruit', { slot: 1, race: 'goblin' }), /opens at level 2/); for (const args of [{ slot: 9, race: 'orc' }, { slot: 0, race: 'constructor' }, {}]) no(S.act(w, a.id, 'recruit', args), /no such place/);
  ok(S.act(w, a.id, 'recruit', { slot: 0, race: 'kobold' })); assert.equal(band(w, c).length, D.RACES.kobold.pack); assert.ok(band(w, c).every((o) => dist(o, c) > 5), 'they come walking'); no(S.act(w, a.id, 'recruit', { slot: 0, race: 'kobold' }), /serve you already/);
  settled(w, c); buildUp(w, a, c, 2); assert.equal(base.reach, D.towerReach(2)); assert.ok(D.towerReach(2) > D.towerReach(1)); place(a, c.x, c.y + 3); ok(S.act(w, a.id, 'recruit', { slot: 1, race: 'goblin' })); ok(S.act(w, a.id, 'recruit', { slot: 0, race: 'kobold' }) && null);
  assert.deepEqual(c.slots.map((o) => o.k), ['kobold', 'goblin', null, null, null, null]); place(a, c.x, c.y + 30); no(S.act(w, a.id, 'recruit', { slot: 1, race: 'kobold' }), /closer/); place(a, c.x, c.y + 3);
  ok(S.act(w, a.id, 'dismiss', { slot: 1 })); no(S.act(w, a.id, 'dismiss', { slot: 1 }), /nobody in that place/); assert.ok(band(w, c).every((o) => o.k === 'kobold')); assert.ok(w.animals.some((o) => o.k === 'goblin' && o.job === 'leave')); no(S.act(w, b.id, 'dismiss', { slot: 0 }), /no tower/);
  for (let n = 0; n < 150; n++) S.step(w); assert.ok(!w.animals.some((o) => o.job === 'leave'), 'and they are gone'); assert.equal(Object.keys(D.RACES).length, c.slots.length);
  for (const [k, R] of Object.entries(D.RACES)) assert.equal(Object.values(D.RACES).filter((o) => o.rank === R.rank).length, 1, k);
});

test('monsters serve out of fear or out of friendship, and the dead whoever is cast out', () => {
  const { w, a, c } = atTower(), o = w.towers.find((t) => t !== c && !t.race); ok(S.act(w, a.id, 'claim', { id: c.id })); buildUp(w, a, c, 6); a.eq.weapon = a.eq.armor = null;
  const come = (k) => cannotRecruit(w, a, D.RACES[k].rank - 1, k); for (const k in D.RACES) no(come(k), k === 'skeleton' ? /cast out/ : /no friends of yours/);
  a.out = 1; ok(come('skeleton')); a.out = 0; a.eq.weapon = 'tin_sword'; a.eq.armor = 'tin_mail'; ok(come('goblin')); no(come('orc'), /do not fear you enough/); a.hp = 5; ok(come('goblin')); a.hp = 100; arm(a); for (const k of ['kobold', 'goblin', 'orc', 'troll']) ok(come(k)); no(come('dragon'), /fear nobody/);
  arrive(w, o, 'dragon', 1); assert.equal(o.level, 6, 'a dragon has a castle'); o.bond[a.id] = D.FRIENDS - 0.1; no(come('dragon'), /no friends/); o.bond[a.id] = D.FRIENDS; ok(come('dragon')); ok(S.act(w, a.id, 'recruit', { slot: 5, race: 'dragon' })); assert.equal(band(w, c).filter((f) => f.k === 'dragon').length, 1);
});

test('those who serve go out for what grows in the zone, live on it, and leave the rest to their master', () => {
  const { w, a, c, run } = atTower(); ok(S.act(w, a.id, 'claim', { id: c.id })); const base = buildUp(w, a, c, 2); arm(a); ok(S.act(w, a.id, 'recruit', { slot: 0, race: 'kobold' })); ok(S.act(w, a.id, 'recruit', { slot: 1, race: 'goblin' })); settled(w, c); place(a, c.x, c.y + 3); a.bond = 0;
  const z = w.markets.indexOf(base) + 1, all = () => { let n = 0; w.left.forEach((v, i) => { if (w.zone[i] === z) n += v; }); return n; }, was = all(), out = [...w.left]; assert.equal(eats(band(w, c)), 3 * D.RACES.kobold.eats + 3 * D.RACES.goblin.eats); let seen = false, sacks = false;
  for (let n = 0; n < 40; n++) { run(10); seen ||= band(w, c).some((o) => o.job === 'farm' && dist(o, c) > 3); sacks ||= band(w, c).some((o) => o.sack); }
  assert.ok(seen && sacks); assert.ok(was - all() > 12, String(was - all())); out.forEach((v, i) => { if (w.left[i] < v) assert.equal(w.zone[i], z, 'nothing outside the zone'); }); assert.ok(hoardValue(c) > 0, 'more than they eat'); assert.ok(bond(c, a) > 0.99); assert.equal(band(w, c).length, 6);
  const before = S.load(a); ok(S.act(w, a.id, 'open', { id: c.id })); run(4); assert.ok(S.load(a) > before); assert.ok(bond(c, a) > 0.99, 'nobody minds'); a.inv = { stone: 5, copper_axe: 1 }; ok(S.act(w, a.id, 'give', { id: 'stone', n: 5 })); assert.ok(c.hoard.stone >= 4);
  c.hoard = { gold_ring: 40 }; c.hunger = 5; run(1.2); assert.equal(c.hoard.gold_ring, 40, 'they do not eat what can be worn');
  // Once the larder is full they stay at home, and what they took grows back even though it lies in a zone.
  c.hoard = { stone: 1000 }; settled(w, c); run(130); assert.ok(band(w, c).every((o) => o.job === 'guard')); w.spentAt.fill(-1e6); c.hoard = { stone: 1000 }; const spent = out.findIndex((v, i) => v && !w.left[i] && w.zone[i] === z); if (spent >= 0) { run(120); assert.ok(all() > 0); }
});

test('with nothing to eat they grow less fond, and in the end all leave but those who fear their master', () => {
  const { w, a, c } = atTower(); ok(S.act(w, a.id, 'claim', { id: c.id })); buildUp(w, a, c, 2); arm(a); ok(S.act(w, a.id, 'recruit', { slot: 0, race: 'kobold' })); ok(S.act(w, a.id, 'recruit', { slot: 1, race: 'goblin' }));
  const days = (d) => { for (let n = 0; n < d * DAY; n++) { settled(w, c); w.left.fill(0); w.t += 0.9; w.clock = 1; S.step(w); w.animals = w.animals.filter((o) => o.test); } }; c.hoard = {}; place(a, c.x, c.y + 40);
  days(1); assert.ok(bond(c, a) < 0.9 && bond(c, a) > D.AT_PEACE); days(3); assert.equal(band(w, c).length, 6, 'they are afraid to go'); a.eq.weapon = 'copper_sword'; a.eq.armor = 'leather_armor';
  days(0.1); assert.deepEqual(c.slots.map((o) => o.k).slice(0, 2), ['kobold', null], 'those who eat the most go first'); days(3); assert.equal(c.slots[0].k, 'kobold'); a.eq.weapon = null; days(0.1); assert.equal(band(w, c).length, 0); assert.equal(c.master, a.id, 'the tower stays'); assert.equal(c.level, 2);
});

test('whoever serves guards the tower against strangers, but not against friends, and the fallen are replaced', () => {
  const { w, a, b, c, run } = atTower(); ok(S.act(w, a.id, 'claim', { id: c.id })); buildUp(w, a, c, 2); arm(a); ok(S.act(w, a.id, 'recruit', { slot: 1, race: 'goblin' })); a.eq.weapon = a.eq.armor = null; const folk = settled(w, c); c.hoard = { stone: 1000 }; place(a, c.x + 30, c.y);
  place(b, c.x + 1, c.y + 4); b.inv = { gold_ring: 2 }; run(3); assert.ok(folk.some((o) => o.foe === b.id)); assert.ok(b.hp < D.HP); assert.ok(folk.every((o) => o.foe !== a.id));
  c.bond[b.id] = 0.9; b.hp = D.HP; b.task = b.foe = null; for (const o of folk) Object.assign(o, { foe: null, hurtAt: -99, by: null }); run(3); assert.equal(b.hp, D.HP, 'a friend may come and go');
  Object.assign(folk[0], { hp: 1 }); arm(b); ok(S.act(w, b.id, 'hunt', { id: folk[0].id })); for (let n = 0; n < 60 && !folk[0].dead; n++) run(0.2); assert.ok(folk[0].dead); place(b, c.x + 50, c.y); assert.equal(band(w, c).length, 2);
  c.slots[1].at = w.t; for (const o of folk) o.test = true; for (let n = 0; n < 15; n++) S.step(w); assert.equal(band(w, c).filter((o) => o.slot === 1).length, 3);
});

test('a ruin of yours is built up into a tower: your home and coins move there, and with a market it does all a city does', () => {
  const { w, a, m, c } = atTower();
  a.coins = 300; no(S.act(w, a.id, 'raise'), /have no tower/); assert.equal(c.level, 0);
  ok(S.act(w, a.id, 'claim', { id: c.id })); no(S.act(w, a.id, 'raise'), /You need 12 plank/);
  timber(a); no(S.cannotBuild(w, a, 'house', c.x, c.y + 5), /inside a city’s zone/); place(a, c.x, c.y + 20); no(S.act(w, a.id, 'raise'), /closer to the tower/); a.inv = {};
  const base = buildUp(w, a, c); assert.equal(c.level, 1); assert.deepEqual([base.name, base.x, base.y], [c.name, c.x, c.y]); assert.equal(S.load(a), 0);
  assert.equal(a.home, base.id); assert.equal(S.houseOf(w, a, base), c); assert.equal(S.treasure(a, base), 300); assert.equal(S.treasure(a, m), 0); assert.equal(w.buildings.length, 0);
  assert.ok(zoneAt(w, c.x, c.y)); assert.ok(!S.peace(w, c.x, c.y)); assert.equal(S.cities(w).includes(base), false); assert.equal(S.doorOf(w, a), base.id);
  a.inv = { stone: 9 }; ok(S.act(w, a.id, 'stow', { id: 'stone', n: 2 })); assert.equal(a.chests[base.id].stone, 2); ok(S.act(w, a.id, 'give', { id: 'stone', n: 3 })); assert.equal(c.hoard.stone, 3); assert.deepEqual(base.supplies, {});
  for (const [name, args] of [['sell', { id: 'stone', n: 1 }], ['post', { id: 'wood', n: 2, each: 5 }], ['list', { id: 'stone', n: 1, price: 9 }], ['mount', { id: 'horse' }]]) no(S.act(w, a.id, name, args), /no (market here|such mount)/);
  a.inv = { stone: 9 }; buildUp(w, a, c, 2); assert.equal(a.inv.stone, 9, 'nothing but the parts is used up'); ok(S.act(w, a.id, 'sell', { id: 'stone', n: 1 })); ok(S.act(w, a.id, 'post', { id: 'wood', n: 2, each: 5 }));
});

test('each stage of a tower gives one thing more, and what it takes comes from the bag and the chest', () => {
  const { w, a, b, c } = atTower(); ok(S.act(w, a.id, 'claim', { id: c.id })); const base = buildUp(w, a, c, 2); a.coins = 1e6;
  arm(a); ok(S.act(w, a.id, 'recruit', { slot: 1, race: 'goblin' })); a.eq.weapon = a.eq.armor = null; settled(w, c); c.hoard = { stone: 9999 };
  assert.equal(escort(c, 5), 3); a.inv = {}; a.chests[base.id] = { ...D.STAGES[3].in }; a.upgrades[base.id] = 2; ok(S.act(w, a.id, 'raise')); for (let n = 0; n < 400 && a.task; n++) S.step(w); assert.equal(c.level, 3); assert.equal(S.chestLoad(a, base), 0); assert.equal(escort(c, 5), 5);
  settled(w, c); place(a, c.x + 40, c.y); const stands = () => hold(w, c) - strength(band(w, c)); assert.ok(Math.abs(stands() - 3 * D.WALLS) < 1e-6); buildUp(w, a, c, 4); settled(w, c); place(a, c.x + 40, c.y); assert.ok(Math.abs(stands() - 8 * D.WALLS) < 1e-6, 'walls count twice');
  a.upgrades[base.id] = D.TOWER_CHEST - 1; place(a, c.x, c.y + 2); a.chests[base.id] = {}; no(S.cannotUpgrade(w, a, base), /Only a keep/); buildUp(w, a, c, 5); assert.doesNotMatch(S.cannotUpgrade(w, a, base) ?? '', /keep/);
  place(a, c.x, c.y + 2); place(b, c.x + 1, c.y + 2); assert.ok(S.canFight(w, b, a)); buildUp(w, a, c, 6); place(a, c.x, c.y + 2);
  assert.ok(!S.canFight(w, b, a)); assert.ok(!S.canFight(w, a, b), 'nor from inside'); a.out = 1; b.out = 1; assert.ok(!S.canFight(w, b, a)); assert.ok(!S.canFight(w, a, b)); a.out = 0; place(a, c.x, c.y + 6); assert.ok(S.canFight(w, b, a));
  no(S.act(w, a.id, 'raise'), /castle already/);
});

test('walls take up more ground: it is cleared, and the treasure of whoever lives there lies in the court', () => {
  const { w, a, b, c } = atTower(); ok(S.act(w, a.id, 'claim', { id: c.id })); const base = buildUp(w, a, c, 3); a.coins = 50; S.act(w, a.id, 'stop'); assert.ok(!footTiles(c).includes(at(a.piles[base.id].x, a.piles[base.id].y)));
  b.piles[base.id] = { x: c.x + 2, y: c.y + 3 }; b.chests[base.id] = { stone: 1 }; const i = at(c.x + 4, c.y + 1); w.kind[i] = 1; w.left[i] = 5; buildUp(w, a, c, 4);
  assert.equal(w.left[i], 0); assert.ok(footTiles(c).length > 80); for (const s of [a, b]) { const p = s.piles[base.id]; assert.ok(inCourt(c, p.x, p.y) || !footTiles(c).includes(at(p.x, p.y)), JSON.stringify(p)); } assert.ok(inCourt(c, a.piles[base.id].x, a.piles[base.id].y));
  place(a, c.x, c.y + 2); no(S.act(w, a.id, 'pile', { x: c.x, y: c.y - 3 }), /clear/); const l = S.loadWorld(S.saveWorld(w)); assert.deepEqual([...l.left], [...w.left]);
});

test('a tower asks for nothing once it is built, and stands empty only as a ruin', () => {
  const { w, a, c } = atTower(); ok(S.act(w, a.id, 'claim', { id: c.id })); place(a, c.x + 60, c.y);
  const rest = (days) => { for (let n = 0; n < days * 10; n++) { w.t += DAY / 10; w.bandAt = 1e9; w.animals = []; for (let k = 0; k < 11; k++) S.step(w); } };
  rest(3); assert.equal(c.master, a.id, 'a ruin stays yours as well'); buildUp(w, a, c, 4); const base = baseAt(w, c); a.chests[base.id] = { stone: 3 }; place(a, c.x + 60, c.y); rest(6); assert.equal(c.master, a.id); assert.equal(c.level, 4); assert.equal(base.reach, D.towerReach(4)); assert.ok(!w.quests.some((q) => q.m === base.id));
  const o = w.towers.find((t) => t !== c && !t.race); place(a, o.x, o.y + 3); ok(S.act(w, a.id, 'claim', { id: o.id })); assert.equal(c.master, null); assert.equal(c.level, 0, 'nobody lives there now'); assert.equal(base.reach, 0); assert.equal(a.home, w.markets[0].id); assert.equal(a.chests[base.id].stone, 3, 'what was kept there lies open');
  for (const [k, R] of Object.entries(D.RACES)) { c.level = 0; arrive(w, c, k, 1); assert.equal(c.level, R.rank, `${k}s build it up to what they need`); w.animals = []; c.race = null; }
  arrive(w, c, 'orc', 2); w.animals = []; place(a, c.x, c.y + 3); const l = S.loadWorld(S.saveWorld(w)); ok(S.act(l, a.id, 'claim', { id: c.id })); assert.equal(l.towers.find((t) => t.id === c.id).level, 0, 'without its folk it is a ruin');
  c.hoard = {}; c.coins = 0; c.cleared = true; for (let k = 0; k < 11; k++) S.step(w); assert.equal(c.race, null); assert.equal(c.level, 0, 'an empty tower is a ruin');
  c.level = 5; arrive(w, c, 'orc', 2); assert.equal(c.level, 5); arm(a); a.eq.weapon = 'mithril_sword'; a.shadow = 1; place(a, c.x, c.y + 3); ok(S.act(w, a.id, 'claim', { id: c.id })); assert.equal(c.level, 5, 'who takes a castle has a castle');
});

test('in a city the door of your own house does what the square does, and a house taken down gives all of it back', () => {
  const { w, a, m, run } = pair(); let spot;
  timber(a); for (let r = 4; r < 12 && !spot; r++) for (let k = 0; k < 40 && !spot; k++) { const x = m.x + Math.cos(k / 6.4) * r, y = m.y + Math.sin(k / 6.4) * r; if (!S.cannotBuild(w, a, 'house', x, y)) spot = [x, y]; }
  place(a, spot[0], spot[1] + 1); ok(S.act(w, a.id, 'build', { k: 'house', x: spot[0], y: spot[1] })); run(12); assert.equal(S.houseOf(w, a, m)?.owner, a.id);
  place(a, spot[0], spot[1] + 1); assert.equal(S.doorOf(w, a), m.id); a.inv = { wood: 3 }; ok(S.act(w, a.id, 'stow', { id: 'wood', n: 1 })); ok(S.act(w, a.id, 'sell', { id: 'wood', n: 2 }));
  assert.equal(closest(w, a).verb, 'Home');
  ok(S.act(w, a.id, 'strike')); assert.equal(S.houseOf(w, a, m), null); run(1);
  for (const [id, n] of Object.entries(D.BUILDINGS.house.in)) assert.equal(S.stock(a, m, id), n, id);
  assert.equal(a.chests[m.id].wood, 1);
});

test('nothing grows where a house was taken down, in a saved world either', () => {
  const { w, a, m, run } = pair(); let spot;
  timber(a); for (let r = 4; r < 12 && !spot; r++) for (let k = 0; k < 40 && !spot; k++) { const x = Math.floor(m.x + Math.cos(k / 6.4) * r) + 0.5, y = Math.floor(m.y + Math.sin(k / 6.4) * r) + 0.5; if (!S.cannotBuild(w, a, 'house', x, y)) spot = [x, y]; }
  place(a, spot[0], spot[1] + 1); ok(S.act(w, a.id, 'build', { k: 'house', x: spot[0], y: spot[1] })); run(12); place(a, spot[0], spot[1] + 1); ok(S.act(w, a.id, 'strike'));
  const again = S.loadWorld(S.saveWorld(w)); assert.equal(again.left[at(...spot)], 0); assert.deepEqual([...again.left], [...w.left]);
});

test('a city keeps no chest greater than the bound one, a tower does, and what someone had stays', () => {
  const { w, a, m, c } = atTower(); a.coins = 1e6;
  w.buildings.push({ id: 9001, k: 'house', x: m.x + 5, y: m.y + 5, owner: a.id, market: m.id, look: 1 });
  const goods = (n) => { a.chests[m.id] = {}; Object.assign(a.chests[m.id], D.CHESTS[n].in); };
  place(a, m.x, m.y + 1); goods(2); ok(S.act(w, a.id, 'upgrade')); assert.equal(S.chestLevel(w, a, m), D.CITY_CHEST);
  goods(3); no(S.cannotUpgrade(w, a, m), /Make a tower/); no(S.act(w, a.id, 'upgrade'), /Make a tower/);
  a.upgrades[m.id] = 4; assert.equal(S.chestRoom(w, a, m), D.CHESTS[5].room); a.upgrades[m.id] = 1; a.chests = {};
  place(a, c.x, c.y + 4); ok(S.act(w, a.id, 'claim', { id: c.id })); const base = buildUp(w, a, c);
  assert.equal(S.chestLevel(w, a, base), 2, 'the chest comes along'); a.chests[base.id] = { ...D.CHESTS[3].in }; ok(S.act(w, a.id, 'upgrade')); assert.equal(S.chestLevel(w, a, base), 3);
});

test('whoever strikes first is cast out at once: house, quests and all', () => {
  const { w, a, b, m, run } = pair(); a.home = b.home = m.id; a.coins = 100;
  w.buildings.push({ id: 9001, k: 'house', x: m.x + 5, y: m.y + 5, owner: a.id, market: m.id, look: 1 });
  place(a, m.x, m.y + 1); a.inv = { stone: 5 }; ok(S.act(w, a.id, 'post', { id: 'wood', n: 2, each: 5 })); ok(S.act(w, a.id, 'list', { id: 'stone', n: 2, price: 8 }));
  const p = wild(w); place(a, p.x, p.y); place(b, p.x + 0.6, p.y); ok(S.act(w, a.id, 'attack', { id: b.id })); run(1.5);
  assert.ok(a.out); assert.ok(!b.out, 'striking back is no crime'); assert.equal(S.houseOf(w, a, m), null); assert.equal(w.quests.filter((q) => q.by === a.id).length + w.listings.filter((l) => l.by === a.id).length, 0); assert.equal(a.coins, 100);
  assert.equal(S.stock(a, m, 'plank'), D.BUILDINGS.house.in.plank); assert.ok(w.feed.some((f) => f.who === b.id && /cast out/.test(f.text)));
  place(a, m.x, m.y + 1); a.inv = { stone: 5 };
  for (const [name, args] of [['sell', { id: 'stone', n: 1 }], ['stow', { id: 'stone', n: 1 }], ['post', { id: 'wood', n: 1, each: 5 }], ['give', { id: 'stone', n: 1 }]]) no(S.act(w, a.id, name, args), /no place for you/);
  timber(a); no(S.cannotBuild(w, a, 'house', m.x + 5, m.y + 5), /no place for you/); a.inv = {};
  const pile = a.piles[m.id]; place(a, pile.x + 1, pile.y); ok(S.act(w, a.id, 'fetch', { id: 'plank', n: 1 }));   // but what is theirs they can take
});

test('no zone protects an outcast, and nobody is blamed for striking one', () => {
  const { w, a, b, m, run } = pair(); place(a, m.x, m.y + 2); place(b, m.x + 0.6, m.y + 2);
  no(S.act(w, b.id, 'attack', { id: a.id })); a.out = 1; assert.ok(!S.safe(w, a)); assert.ok(S.safe(w, b)); ok(S.act(w, b.id, 'attack', { id: a.id })); run(2);
  assert.ok(a.hp < D.HP); assert.equal(b.out, 0); assert.equal(b.shadow, 0); assert.equal(b.hp, D.HP);
});

test('the cities take an outcast back after a day without another deed', () => {
  const { w, a, run } = pair(); S.castOut(w, a, true); a.shadow = 0.2; w.t += DAY * 0.9; run(2); assert.ok(a.out); w.t += DAY * 0.2; run(2); assert.equal(a.out, 0);
  S.castOut(w, a, true); a.shadow = 0.6; w.t += DAY * 1.1; run(2); assert.ok(a.out, 'not while so much is remembered');
});

test('a base keeps beasts out, but settlers can fight there', () => {
  const { w, a, b, c, run } = atTower(); ok(S.act(w, a.id, 'claim', { id: c.id })); buildUp(w, a, c); const h = { x: c.x, y: c.y }; b.eq.weapon = 'iron_sword';
  w.animals.push({ id: w.nextId++, test: true, k: 'wolf', x: h.x + 0.5, y: h.y + 1.5, hp: 45, dir: 1, tx: h.x, ty: h.y, until: 0, hitAt: 0, foe: a.id, hurtAt: -99 }); run(4); assert.equal(a.hp, D.HP);
  place(b, a.x + 0.6, a.y); assert.ok(S.canFight(w, b, a)); ok(S.act(w, b.id, 'attack', { id: a.id })); run(1.5); assert.ok(a.hp < D.HP); assert.ok(b.out);
});

test('called folk come along, stay out of cities, and stand by you against settlers', () => {
  const { w, a, b, c, m, run } = atTower('orc', 2); take(w, c, a);
  no(S.act(w, b.id, 'call', { on: true }), /no tower/); ok(S.act(w, a.id, 'call', { on: true }));
  const with_ = band(w, c).filter((o) => o.job === 'follow'); assert.equal(with_.length, 2);
  ok(S.act(w, a.id, 'go', { x: c.x + 1, y: c.y + 16 })); run(8); assert.ok(with_.every((o) => dist(o, a) < 6), 'they keep up');
  place(b, a.x + 1, a.y); b.hp = D.HP; ok(S.act(w, b.id, 'attack', { id: a.id })); run(4); assert.ok(with_.some((o) => o.foe === b.id) || b.deaths);
  ok(S.act(w, a.id, 'call', { on: false })); assert.ok(with_.every((o) => o.job !== 'follow')); assert.ok(m);
});

test('a stronger band marches on a richer tower with all it has, and the weaker moves to the one left empty', () => {
  const { w, a, c, run } = atTower('goblin', 5), o = w.towers.filter((t) => t !== c && !t.race).sort((x, y) => dist(x, c) - dist(y, c))[0];
  place(a, c.x, c.y + 60); a.y = Math.min(a.y, 190); c.hoard = { gold_ring: 9 }; const rich = hoardValue(c);
  arrive(w, o, 'orc', 4); for (const f of band(w, o)) f.test = true; o.hoard = { iron_ore: 7 }; Object.assign(o, { raidAt: 1e9, breedAt: 1e9, covetAt: 0 });
  run(2); const orcs = w.animals.filter((f) => f.k === 'orc'); assert.ok(orcs.every((f) => f.job === 'march')); assert.equal(hoardValue(o), 0); assert.equal(orcs.reduce((n, f) => n + (f.sack.iron_ore ?? 0), 0), 7);
  for (const f of orcs) { f.x = c.x + 1; f.y = c.y + 3; f.via = null; } run(1);
  assert.equal(c.race, 'orc'); assert.equal(o.race, 'goblin'); assert.ok(orcs.every((f) => f.camp === c.id && !f.dead)); assert.ok(w.animals.filter((f) => f.k === 'goblin').every((f) => f.camp === o.id && !f.dead));
  assert.equal(c.hoard.gold_ring, 9); assert.ok(hoardValue(c) >= rich); run(1); assert.ok((c.hoard.iron_ore ?? 0) >= 6);
});

test('a base that falls loses a level, and a quarter of what was kept there', () => {
  const { w, a, c } = atTower(); ok(S.act(w, a.id, 'claim', { id: c.id })); const base = buildUp(w, a, c, 3); a.chests[base.id] = { stone: 40 }; a.coins = 400;
  const o = w.towers.find((t) => t !== c && !t.race); arrive(w, o, 'goblin', 9); const near = { x: o.x, y: o.y }; Object.assign(o, { raidAt: 1e9, breedAt: 1e9, covetAt: 0, hoard: {}, x: c.x + 50, y: c.y }); place(a, c.x + 60, c.y);
  for (const f of band(w, o)) Object.assign(f, { test: true, x: o.x, y: o.y + 1 }); const comes = () => { o.covetAt = 0; w.clock = 1; S.step(w); return band(w, o).some((f) => f.job === 'march'); }; c.since = w.t; assert.ok(!comes(), 'a new master has time to settle in'); c.since = w.t - D.SETTLE_IN; c.level = 1; assert.ok(!comes(), 'too small for goblins'); c.level = 3; assert.ok(comes()); Object.assign(o, near);
  for (const f of band(w, o)) { f.test = true; Object.assign(f, { job: 'march', to: c.id, sack: {}, coins: 0, x: c.x, y: c.y + 3 }); }
  for (let n = 0; n < 20; n++) { w.animals = w.animals.filter((f) => f.test); S.step(w); }
  assert.equal(c.master, null); assert.equal(c.race, 'goblin'); assert.equal(c.level, 2); assert.equal(o.level, 0, 'and what they left stands empty'); assert.equal(S.houseOf(w, a, base), null); assert.equal(a.chests[base.id].stone, 30); assert.equal(c.hoard.stone, 10); assert.equal(a.coins, 300); assert.equal(c.coins, 100); assert.notEqual(a.home, base.id);
});

test('folk go on raiding only for a master whom the cities have cast out', () => {
  for (const out of [false, true]) {
    const { w, a, c, m, run } = atTower('goblin', 5); for (let n = 0; n < 2; n++) c.level = 3; take(w, c, a); for (const f of w.animals) f.test = f.job !== 'leave'; place(a, c.x, c.y + 40); a.out = out ? 1 : 0; m.shelf = { gold_ring: 200 }; c.x = m.x + 40; c.y = m.y; for (const f of band(w, c)) { f.x = c.x; f.y = c.y + 1; } c.raidAt = 0;
    place(w.settlers[1], 5, 5); run(1.5); assert.equal(band(w, c).some((f) => f.job === 'raid'), out);
  }
});

test('a save from when lairs lay anywhere gets its towers, and nobody in it is cast out', () => {
  const w = S.createWorld(3), { towers, bandAt, bare, ...rest } = JSON.parse(S.saveWorld(w));
  const old = { ...rest, v: 15, camps: [], campAt: 900, animals: rest.animals.filter((o) => !o.camp) }; for (const s of old.settlers) { delete s.out; delete s.wronged; }
  const now = S.loadWorld(JSON.stringify(old)); assert.equal(now.towers.length, towers.length); assert.equal(now.v, w.v); assert.ok(now.settlers.every((s) => s.out === 0 && s.wronged)); assert.equal(now.bandAt, 900); assert.ok(bandAt !== undefined && bare);
  for (let n = 0; n < 50; n++) S.step(now);
});

test('a save from when a base was a house beside a tower has the tower built up instead, and nobody loses a thing', () => {
  const { w, a, b, c } = atTower(); ok(S.act(w, a.id, 'claim', { id: c.id })); const base = buildUp(w, a, c); a.coins = 500; a.chests[base.id] = { stone: 7 }; a.upgrades[base.id] = 4; S.act(w, a.id, 'stop');
  const o = w.towers.find((x) => x !== c && !x.race), e = w.towers.find((x) => x !== c && x !== o && !x.race); arrive(w, o, 'orc', 3); o.master = b.id; b.out = 5; b.home = w.markets[0].id; b.coins = 20;
  const old = JSON.parse(S.saveWorld(w)), m = old.markets.find((x) => x.id === base.id); old.v = 16; for (const x of old.towers) delete x.level;
  m.x = c.x - 3; m.y = c.y + 5; old.buildings.push({ id: 9001, k: 'house', x: m.x, y: m.y, owner: a.id, market: m.id, look: 1, born: 0 }); old.settlers.find((s) => s.id === a.id).piles[m.id] = { x: m.x - 3, y: m.y + 2 };
  const l = S.loadWorld(JSON.stringify(old)), t = l.towers.find((x) => x.id === c.id), n = baseAt(l, t), you = S.settler(l, a.id); assert.equal(l.v, 18); assert.equal(t.level, 2); assert.deepEqual([n.x, n.y], [c.x, c.y]); assert.equal(l.buildings.length, 0); assert.equal(l.left[at(m.x, m.y)], 0);
  assert.equal(you.home, n.id); assert.equal(you.chests[n.id].stone, 7); assert.equal(S.chestLevel(l, you, n), 5); assert.equal(S.treasure(you, n), 500 + 7 * D.ITEMS.stone.value); assert.equal(S.cannotPile(l, you, n, you.piles[n.id].x, you.piles[n.id].y), null);
  const folk = l.towers.find((x) => x.id === o.id), theirs = S.settler(l, b.id); assert.equal(folk.level, 4); assert.deepEqual(folk.slots.map((x) => x.k), [null, null, null, 'orc', null, null]); assert.equal(theirs.home, baseAt(l, folk).id, 'whoever had only folk has a tower to live in'); assert.equal(l.towers.find((x) => x.id === e.id).level, 0);
  for (let k = 0; k < 50; k++) S.step(l); assert.equal(t.master, a.id);
});

test('a save from when a base needed supplies keeps its tower, its band and all that lay there', () => {
  const { w, a, c } = atTower(); arrive(w, c, 'orc', 5); a.coins = 900; const old = JSON.parse(S.saveWorld(w)); old.v = 17; w.t += 1;
  const o = old.towers.find((x) => x.id === c.id), you = old.settlers.find((s) => s.id === a.id), id = old.nextId++, like = old.markets[0];
  for (const x of old.towers) for (const k of ['slots', 'hunger', 'since']) delete x[k];
  Object.assign(o, { master: a.id, level: 2, until: w.t + 50, hoard: { wood: 3 } }); old.markets.push({ ...structuredClone(like), id, tower: c.id, name: c.name, x: c.x, y: c.y, founder: a.id, reach: 4, supplies: { timber: 0, stone: 0, food: 0, metal: 0 } });
  you.home = id; you.chests[id] = { stone: 7 }; you.piles[id] = { x: c.x + 2, y: c.y + 2 };
  const l = S.loadWorld(JSON.stringify(old)), t = l.towers.find((x) => x.id === c.id), me = S.settler(l, a.id); assert.equal(l.v, 18); assert.equal(t.master, a.id); assert.equal(t.level, 4, 'orcs need a tower of level 4'); assert.equal('until' in t, false);
  assert.deepEqual(t.slots.map((x) => x.k), [null, null, null, 'orc', null, null]); assert.equal(band(l, t).length, D.RACES.orc.pack); assert.equal(baseAt(l, t).reach, D.towerReach(4)); assert.equal(me.home, id); assert.equal(me.chests[id].stone, 7); assert.equal(me.coins, 900); assert.equal(t.hoard.wood, 3);
  for (let k = 0; k < D.DAY * 10; k += 7) S.step(l); assert.equal(t.master, a.id); assert.equal(t.level, 4);
});

test('your tower has all on one page, and that of another one card with every way to win it', async () => {
  const { page, title, describe, roomsOf } = await import('../src/ui/panels.js'), { w, a, c } = atTower(), tabs = (tab = 'tower') => Object.values(roomsOf(w, a, { tab, look: a.id, at: baseAt(w, c)?.id })?.tabs ?? {}).map(([n]) => n), html = (den = null) => { const ui = { tab: 'tower', sub: {}, den }; assert.equal(title(w, a, ui).text, c.name); return page(w, a, ui); }, says = (text, ...names) => { for (const n of names) assert.ok(text.includes(n), `${n} is missing in: ${text}`); };
  arrive(w, c, 'goblin', 5); a.inv = { wood: 9 }; const card = (p = {}) => seen(describe(w, a, { k: 'lair', id: c.id, ...p }).action); says(card(), 'Claim', 'Buy 893', 'Give', 'Open'); assert.ok(!card().includes('Wood')); says(card({ gifts: true }), 'Wood');
  const far = { x: a.x, y: a.y }; a.x += 30; assert.match(card(), /Go 30/); assert.ok(!card().includes('Claim')); Object.assign(a, far);
  w.animals = w.animals.filter((o) => o.camp !== c.id); Object.assign(c, { race: null, level: 0, hoard: {} }); assert.ok(!card().includes('Buy')); ok(S.act(w, a.id, 'claim', { id: c.id }));
  says(seen(html()), 'Build', '0/12', ...D.STAGES.slice(1).map((s) => s.name)); assert.deepEqual(tabs(), [], 'a ruin has nothing else to show');
  buildUp(w, a, c); place(a, c.x, c.y + 1); a.inv = {}; assert.deepEqual(tabs(), ['Tower', 'Treasure']); says(seen(html()), c.name, 'Stone block'); arm(a); says(seen(html()), 'Kobold', 'Recruit'); ok(S.act(w, a.id, 'recruit', { slot: 0, race: 'kobold' })); settled(w, c); c.hoard = { wood: 3 };
  says(seen(html(0)), 'Send away', '3/3', 'Call', 'Larder', '3 Wood', 'Take'); says(seen(html(5)), 'Castle', '0/300'); assert.ok(!seen(html(5)).includes(' Build '), 'only the next level can be built');
  buildUp(w, a, c, 2); place(a, c.x, c.y + 1); for (const tab of ['tower', 'pile', 'market', 'quests']) assert.deepEqual(tabs(tab), ['Tower', 'Treasure', 'Trade', 'Quests']);
});

test('a city is one view with a tab for each of its pages, and the chest in it grows level by level', async () => {
  const { page, roomsOf } = await import('../src/ui/panels.js'), { w, a, b, m, run } = pair(), at = (tab, more = {}) => ({ tab, sub: {}, look: a.id, at: m.id, den: null, ...more }), tabs = (...o) => Object.values(roomsOf(w, a, at(...o))?.tabs ?? {}).map(([n]) => n), all = ['City', 'Treasure', 'Trade', 'Quests', 'Build'], treasure = (den = null) => page(w, a, at('pile', { den }));
  place(a, m.x, m.y + 1); for (const tab of ['city', 'pile', 'market', 'quests', 'build']) assert.deepEqual(tabs(tab), all);
  assert.deepEqual(tabs('world'), []); assert.deepEqual(tabs('pile', { look: b.id }), [], 'what others keep is a page of its own'); a.out = 1; assert.deepEqual(tabs('pile'), [], 'a city has no place for an outcast'); a.out = 0;
  // Every chest there is stands in the treasure, and tapping one shows what it takes.
  for (const c of D.CHESTS.slice(1)) assert.ok(seen(treasure()).includes(c.name)); assert.ok(!/<h3>/.test(treasure()), 'none is open at first'); assert.match(treasure(0), /data-go="build"/); assert.match(treasure(4), /Tower|Keep/);
  w.buildings.push({ id: w.nextId++, k: 'house', x: m.x + 5, y: m.y + 5, owner: a.id, market: m.id, look: 1, born: 0 }); a.home = m.id;
  assert.match(treasure(1), /data-do="upgrade"[^>]* disabled/); assert.match(treasure(1), /data-ask="plank"/); a.chests[m.id] = { ...D.CHESTS[2].in }; a.coins = 600;
  assert.match(treasure(), /<h3>Bound chest<\/h3>/, 'one you could have now is open to look at'); assert.ok(!/data-do="upgrade"[^>]* disabled/.test(treasure())); ok(S.act(w, a.id, 'upgrade', { m: m.id })); run(1); assert.equal(S.chestLevel(w, a, m), 2);
  assert.ok(!/data-do="upgrade"/.test(treasure()), 'nothing to have right now'); assert.match(treasure(2), /No city keeps a treasure as great as this/); assert.ok(!/data-ask/.test(treasure(2)));
});

test('the buttons offer a tower, its folk and its next stage when you stand there', async () => {
  const { handy } = await import('../src/ui/aim.js'), { w, a, c } = atTower(), said = () => handy(w, a, closest(w, a), 6).map((o) => o.verb);
  place(a, c.x, c.y + 1); assert.equal(closest(w, a).verb, 'Ruin'); assert.ok(said().includes('Claim'));
  ok(S.act(w, a.id, 'claim', { id: c.id })); assert.ok(!said().includes('Build')); timber(a); assert.ok(said().includes('Build')); a.inv = {};
  buildUp(w, a, c); place(a, c.x, c.y + 1); assert.equal(closest(w, a).verb, 'Home');
  assert.ok(!said().includes('Recruit')); arm(a); assert.ok(said().includes('Recruit')); ok(S.act(w, a.id, 'recruit', { slot: 0, race: 'kobold' })); assert.ok(!said().includes('Recruit')); settled(w, c); assert.ok(said().includes('Call'));
  a.inv = { stone: 3 }; assert.ok(!said().includes('Feed')); c.hunger = 99; assert.ok(said().includes('Feed'));
});

test('an outcast is shown the way to a tower, and an attack on the innocent says what it costs', async () => {
  const { nextStep, describe } = await import('../src/ui/panels.js'), { w, a, b } = atTower(); place(b, a.x + 1, a.y);
  assert.match(describe(w, a, { k: 'settler', id: b.id }).facts, /no city will have a place for you/); b.out = 1; assert.doesNotMatch(describe(w, a, { k: 'settler', id: b.id }).facts, /no city will have/);
  const { c } = w.towers.map((o) => ({ c: o })).sort((x, y) => dist(x.c, a) - dist(y.c, a))[0]; a.out = 1; assert.match(nextStep(w, a).text, /Find a tower/); ok(S.act(w, a.id, 'claim', { id: c.id })); assert.match(nextStep(w, a).text, /a ruin/); buildUp(w, a, c); assert.match(nextStep(w, a).text, /market/); buildUp(w, a, c, 2); assert.equal(nextStep(w, a), null);
});
