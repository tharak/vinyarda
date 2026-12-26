// The land, the zones, saving, and a whole world running by itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZE, DAY, ITEMS, MARKUP } from '../src/sim/data.js';
import { makeLand, drawZones, heightAt } from '../src/sim/world.js';
import * as S from '../src/sim/sim.js';

test('every world starts settlers on grass with timber, stone and copper in reach', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const { ground, kind, start } = makeLand(seed), n = [0, 0, 0, 0, 0, 0];
    kind.forEach((k, i) => { if (Math.hypot((i % SIZE) - start.x, Math.floor(i / SIZE) - start.y) < 24) n[k]++; });
    assert.equal(ground[Math.floor(start.y) * SIZE + Math.floor(start.x)], 2);
    assert.ok(n[1] > 40 && n[2] > 8 && n[3] > 4, `seed ${seed}: ${n}`);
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

test('a world runs by itself for five days without breaking its own rules', () => {
  const w = S.createWorld(7, { player: false });
  for (let n = 0; n < DAY * 50; n++) {
    S.step(w);
    if (n % 500) continue;
    const made = w.econ.made.sales + w.econ.made.cityQuests, burned = w.econ.burned.shop + w.econ.burned.tax + w.econ.burned.mounts;
    assert.ok(Math.abs(S.circulating(w) - (made - burned)) < 0.01 + made * 1e-6, 'coins come only from the market');
    for (const s of w.settlers) {
      assert.ok(s.coins >= -1e-6 && Number.isFinite(s.x) && Number.isFinite(s.y) && s.hp > 0, s.name);
      for (const bag of [s.inv, ...Object.values(s.lockers)]) for (const [id, q] of Object.entries(bag)) assert.ok(ITEMS[id] && Number.isInteger(q) && q > 0, `${s.name} ${id} ${q}`);
    }
    for (const l of w.listings) assert.ok(l.price >= ITEMS[l.item].value && l.price <= ITEMS[l.item].value * MARKUP);
    for (const m of w.markets) assert.ok(m.reach >= 0 && m.look >= 0 && m.look <= 1);
    for (const i of w.roads) assert.ok(w.road[i] && !w.kind[i]);
  }
  assert.ok(w.buildings.length > 10, 'they build');
  assert.ok(w.econ.traded > 500, 'they trade');
  assert.ok(w.markets.length > 1, 'they found new markets');
});

test('a saved world loads and carries on exactly as it would have', () => {
  const a = S.createWorld(3);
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
  const old = JSON.parse(S.saveWorld(S.createWorld(5)));
  old.v = 1; delete old.roads; delete old.econ.burned.mounts;
  for (const m of old.markets) m.tax = 0.1;
  for (const s of old.settlers) { delete s.mount; delete s.travel; delete s.paving; }
  const w = S.loadWorld(JSON.stringify(old));
  for (let n = 0; n < 1500; n++) S.step(w);
  assert.equal(w.v, 2); assert.ok(w.settlers.every((s) => Number.isFinite(s.x) && Number.isFinite(s.coins)));
});
