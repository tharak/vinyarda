// The land, the zones, saving, and a whole world running by itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZE, DAY, ITEMS, MARKUP, NODES, VEINS } from '../src/sim/data.js';
import { makeLand, drawZones, heightAt } from '../src/sim/world.js';
import * as S from '../src/sim/sim.js';
import { asOld } from './old.js';

test('no city square starts out in a lake', () => {
  for (const seed of [44, 82, 196, 235]) { const w = S.createWorld(seed); assert.ok(S.dryAround(w, w.markets[0].x, w.markets[0].y), `seed ${seed}`); }
});

test('every world starts settlers on grass with timber, stone and copper in reach', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const { ground, kind, start } = makeLand(seed), n = Array(NODES.length).fill(0);
    kind.forEach((k, i) => { if (Math.hypot((i % SIZE) - start.x, Math.floor(i / SIZE) - start.y) < 24) n[k]++; });
    assert.equal(ground[Math.floor(start.y) * SIZE + Math.floor(start.x)], 2);
    assert.ok(n[1] > 40 && n[2] > 8 && n[3] > 4, `seed ${seed}: ${n}`);
    assert.ok(kind.filter((k) => k === 6).length > 30 && kind.filter((k) => k === 7).length > 10, `seed ${seed} has fish`);
    kind.forEach((k, i) => assert.equal(!!NODES[k]?.water, !!k && ground[i] === 0));
    // Every world has every ore, and mithril is a long way off.
    for (const [k, { count }] of Object.entries(VEINS)) assert.equal(kind.filter((o) => o === +k).length, count, `seed ${seed}: ${NODES[k].name}`);
    const far = (k) => { let sum = 0, c = 0; kind.forEach((o, i) => { if (o === k) { sum += Math.hypot((i % SIZE) - start.x, Math.floor(i / SIZE) - start.y); c++; } }); return sum / c; };
    assert.ok(far(11) > 35, `seed ${seed}: mithril ${far(11)}`);
  }
});

test('zones are a weighted Voronoi: the taller cone takes the tile, a strong city swallows a weak one', () => {
  const zone = new Uint8Array(SIZE * SIZE), big = { x: 40, y: 40, reach: 16 }, small = { x: 58, y: 40, reach: 6 }, w = { zone, markets: [big, small] };
  drawZones(w);
  zone.forEach((z, i) => {
    const x = (i % SIZE) + 0.5, y = Math.floor(i / SIZE) + 0.5, a = heightAt(big, x, y), b = heightAt(small, x, y);
    assert.equal(z, Math.max(a, b) <= 0 ? 0 : a >= b ? 1 : 2);
  });
  const free = small.tiles;
  big.reach = 20; drawZones(w); assert.ok(small.tiles < free && small.tiles > 0);
  big.reach = 25; drawZones(w); assert.equal(small.tiles, 0);
});

test('a world runs by itself for eight days without breaking its own rules', () => {
  const w = S.createWorld(7, { player: false, settlers: 60 });
  for (let n = 0; n < DAY * 80; n++) {
    S.step(w);
    if (n % 500) continue;
    const made = w.econ.made.sales + w.econ.made.cityQuests + w.econ.made.daily, burned = w.econ.burned.shop + w.econ.burned.tax + w.econ.burned.mounts + w.econ.burned.chests + w.econ.burned.left + w.econ.burned.hire;
    assert.ok(Math.abs(S.circulating(w) - (made - burned)) < 0.01 + made * 1e-6, 'coins come only from the market and from quests');
    for (const s of w.settlers) {
      assert.ok(s.coins >= -1e-6 && Number.isFinite(s.x) && Number.isFinite(s.y) && s.hp > 0, s.name);
      for (const bag of [s.inv, ...Object.values(s.chests)]) for (const [id, q] of Object.entries(bag)) assert.ok(ITEMS[id] && Number.isInteger(q) && q > 0, `${s.name} ${id} ${q}`);
    }
    for (const l of w.listings) assert.ok(l.price >= ITEMS[l.item].value && l.price <= ITEMS[l.item].value * MARKUP);
    for (const m of w.markets) assert.ok(m.reach >= 0 && m.look >= 0 && m.look <= 1);
    for (const i of w.roads) assert.ok(w.road[i] && !w.kind[i]);
  }
  assert.ok(w.buildings.length > 10, 'they build');
  assert.ok(w.econ.traded > 500, 'they trade');
  assert.ok(w.markets.length > 1, 'they found new markets');
  assert.ok(w.settlers.some((s) => Object.keys(s.upgrades).length), 'they upgrade chests');
  assert.ok(w.settlers.filter((s) => s.skills.fishing > 5).length >= 2, 'some of them fish');
});

test('four settlers alone keep their city alive and go on building', () => {
  const w = S.createWorld(8, { player: false }); let living = 0;
  for (let n = 0; n < DAY * 100; n++) { S.step(w); if (n % 6000 === 0 && w.markets.some((m) => m.reach > 4)) living++; }
  assert.equal(living, 10); assert.ok(w.buildings.length + w.towers.filter((c) => c.master && c.level).length >= 3); assert.ok(w.settlers.every((s) => Object.values(s.skills).reduce((a, b) => a + b, 0) > 150));
});

test('a saved world loads and carries on exactly as it would have', () => {
  const a = S.createWorld(3, { settlers: 24 });
  for (let n = 0; n < 12000; n++) S.step(a);
  for (let k = 0; k < 6; k++) { const i = a.kind.findIndex((q, n) => !q && a.ground[n] === 2 && !a.road[n]); a.road[i] = 1; a.roads.push(i); }
  const b = S.loadWorld(S.saveWorld(a));
  for (let n = 0; n < 2000; n++) { S.step(a); S.step(b); }
  assert.equal(b.t, a.t);
  assert.deepEqual(b.settlers, JSON.parse(JSON.stringify(a.settlers)));
  assert.deepEqual([...b.left], [...a.left]); assert.deepEqual([...b.kind], [...a.kind]); assert.deepEqual([...b.road], [...a.road]);
  assert.ok(a.buildings.length, 'something was built, so its tile is compared too');
  assert.throws(() => S.loadWorld('{"v":0,"left":[],"spent":[]}'));
});

test('a save from the first version, with stewards, still loads', () => {
  const old = asOld(S.createWorld(5), 1);
  delete old.roads; delete old.bids; delete old.econ.burned.mounts; delete old.econ.burned.chests; delete old.camps; delete old.campAt; delete old.econ.made.daily;
  for (const m of old.markets) m.tax = 0.1;
  for (const s of old.settlers) { s.lockers = { [old.markets[0].id]: { wood: 9 } }; delete s.chests; delete s.upgrades; delete s.mount; delete s.travel; delete s.paving; delete s.shadow; delete s.daily; }
  const w = S.loadWorld(JSON.stringify(old));
  assert.equal(S.chest(w.settlers[0], w.markets[0]).wood, 9, 'what was in the locker is in the chest');
  for (let n = 0; n < 1500; n++) S.step(w);
  assert.equal(w.v, 18); assert.ok(w.settlers.every((s) => Number.isFinite(s.x) && Number.isFinite(s.coins)));
});
