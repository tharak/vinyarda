// The view in depth needs a graphics chip, but its models are plain numbers. So every thing the rules
// know is built here once: it must have a body, stand on the ground, face outwards and stay light.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ANIMALS, ITEMS, METALS, MOUNTS, NODES, SQUARE, STAGE, STAGES } from '../src/sim/data.js';
import { onFoot } from '../src/sim/towers.js';
import { partsOf } from '../src/ui/castle.js';
import { coil, dragonPuppet, dressBeast, dressDragon, dressed, dressFolk, fallen, folkPuppet, fourLegs, HUMAN, KIN, looksKept, pose, Puppet, trot } from '../src/ui3d/figures.js';
import { DEEP, ruinOf } from '../src/ui3d/castle.js';
import * as nature from '../src/ui3d/nature.js';
import * as town from '../src/ui3d/town.js';

// Checks a shape: whole numbers, light enough, and how far it reaches.
function sound(name, g, most) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'); assert.ok(p.count > 0, `${name} has no body`);
  for (const [k, a] of [['position', p], ['normal', n], ['colour', g.getAttribute('color')]]) assert.ok(a.array.every(Number.isFinite), `${name}: a broken ${k}`);
  assert.ok(p.count / 3 <= most, `${name} has ${p.count / 3} facets, more than ${most}`);
  g.computeBoundingBox(); return g.boundingBox;
}
const HUMAN_LOOK = { cloak: '#b8281f', skin: '#eec39c', hair: '#33251f', legs: '#54443a', style: 0 };

test('whatever grows or lies on the land has a body', () => {
  for (const [k, n] of NODES.entries()) if (n) { const make = n.water ? nature.fish(n.gives === 'pike') : k === 1 ? null : k === 5 ? nature.herbs : nature.rock(k, 0); if (make) sound(n.name, make(), 420); }
  for (const kind of Object.keys(nature.LEAF)) for (const form of [0, 1]) { const b = sound(`${kind} ${form}`, nature.tree(kind, form)(), 420); assert.ok(b.max.y > 1.8 && b.max.y < 4, `${kind} is ${b.max.y} tall`); }
  for (const k of Object.keys(nature.RELICS)) sound(k, nature.relic(k)(), 1100);
  for (const k of ['stump', 'rubble', 'fern', 'pebble', 'cobbles', 'bridge']) sound(k, nature[k](), 420);
});

test('every place of the square and every house has a body, new or in ruins', () => {
  for (const old of [0, 1 / 3, 2 / 3, 1]) {
    for (const k of Object.keys(SQUARE)) sound(`${k} ${old}`, k === 'market' ? town.market(old)() : town.hall(k, old)(), 3000);
    for (const kind of [0, 1, 2]) sound(`house ${kind} ${old}`, town.house(kind, 1, 0, old)(), 1800);
  }
  for (let id = 1; id < 60; id++) { const s = town.styleOf({ id }); assert.ok(s.kind >= 0 && s.kind < 3); assert.equal(town.chimneyOf({ id }).length, 3); }
});

test('treasure grows with what it is worth, and everyone can see how rich it is', () => {
  let last = -1; for (const value of [0, 40, 900, 5000, 20000, 90000]) { const n = Math.round(town.heapOf(value) * 12), b = sound(`${value} coins`, town.pile(n, value >= 20000 ? 2 : value >= 5000 ? 1 : 0, '#a02a22')(), 3600); assert.ok(b.max.y > last, `${value} coins make no higher pile`); last = b.max.y; }
});

test('all who live in lairs have a body and a home, and lie down when they die', () => {
  for (const [k, a] of Object.entries(ANIMALS)) {
    if (KIN[k]) { const p = fourLegs(k); for (const state of [{}, { foe: 1 }, { dead: true }]) { dressBeast(p, { k, ...state }); trot(p, 1.3, 4, { fast: !!state.foe, moving: true, ...state, foe: !!state.foe }); } const b = sound(k, p.mesh.geometry, 1800); assert.ok(Math.abs(b.min.y) < 0.1, `${k} does not stand on the ground`); continue; }
    if (k === 'dragon') { const p = dragonPuppet(); dressDragon(p, { id: 3 }); coil(p, 1, 3, { foe: true, turn: -1 }); coil(p, 1, 3, { dead: true }); sound(k, p.mesh.geometry, 3400); continue; }
    const p = folkPuppet(k); for (let id = 0; id < 12; id++) for (const more of [{}, { sack: { wood: 1 }, hat: 'gold_crown' }]) { dressFolk(p, { k, id, ...more }); const b = sound(`${k} ${id}`, p.mesh.geometry, 2700); assert.ok(Math.abs(b.min.y) < 0.1, `${k} does not stand on the ground`); } for (const how of ['walk', 'stand', 'hit']) pose(p, how, 2.1, 7, { turn: -0.8 }); fallen(p); assert.ok(a);
  }
  for (const k of ['spire', 'beacon', 'broken', 'horned']) for (const fire of [null, 'gold', 'fell', 'cold']) sound(`tower with a ${k}`, town.spireOf(k, fire, fire && '#a02a22')(), 4200);
  for (const full of [true, false]) sound('yard', town.yard(full)(), 3400);
  for (const k of ['goblin', 'kobold', 'skeleton', 'orc', 'troll', 'dragon']) for (const full of [true, false]) sound(`lair of ${k}`, town.den(k, full)(), 3400);
});

test('a ruin grows into a castle, part by part, on ground of its own', () => {
  assert.equal(partsOf(STAGE.tower).length, 0); let high = 0, facets = 0;
  for (const kind of ['spire', 'beacon', 'broken', 'horned']) {
    const ruin = sound(`ruin with a ${kind}`, ruinOf(kind, null)(), 2200), whole = town.spireOf(kind, 'gold', null)(); whole.computeBoundingBox(); assert.ok(ruin.max.y < whole.boundingBox.max.y * 0.6, 'hardly half of it is left'); sound('claimed ruin', ruinOf(kind, '#a02a22')(), 2200);
  }
  for (let level = STAGE.market; level < STAGES.length; level++) {
    const all = partsOf(level), grand = level === STAGE.castle, c = { x: 0, y: 0, level }; assert.deepEqual(all.slice(0, partsOf(level - 1).length), partsOf(level - 1), 'nothing goes when something is built on');
    let top = 0; facets = 0; for (const o of all) {
      assert.ok(onFoot(c, o.x, o.y), `${o.k} stands beside the ground that is kept clear`);
      for (const fire of ['gold', null]) { const g = DEEP[o.k]('broken', fire, fire && '#a02a22', o, grand)(), b = sound(o.k, g, 5400); if (fire) { top = Math.max(top, b.max.y); facets += g.getAttribute('position').count / 3; } }
    }
    assert.ok(top >= high, STAGES[level].name); high = top;
  }
  assert.ok(facets < 26000, `a castle has ${facets} facets`);
});

test('whatever can be worn shows on the figure', () => {
  const plain = new Puppet(HUMAN); dressed(plain, HUMAN_LOOK); const bare = plain.mesh.geometry.getAttribute('position').count;
  const slot = { armor: 'armor', vanity: 'hat', weapon: 'arms', ring: 'ring' };
  for (const i of Object.values(ITEMS)) if (slot[i.slot]) { const p = new Puppet(HUMAN); dressed(p, { ...HUMAN_LOOK, [slot[i.slot]]: i.id }); sound(i.name, p.mesh.geometry, 3300); assert.notEqual(p.mesh.geometry.getAttribute('position').count, bare, `${i.name} cannot be seen`); p.leave(); }
  for (const [tool, of] of Object.keys(METALS).flatMap((m) => ['axe', 'pick', 'knife', 'rod', 'sword'].map((t) => [t, `${m}_${t}`]))) { const p = new Puppet(HUMAN); dressed(p, { ...HUMAN_LOOK, tool, of }); sound(of, p.mesh.geometry, 3300); p.leave(); }
  for (const kind of Object.keys(MOUNTS)) { const p = fourLegs('horse'); dressBeast(p, { k: 'horse', kind }); sound(kind, p.mesh.geometry, 1800); p.leave(); }
  for (const how of ['walk', 'swim', 'ride', 'hit', 'reach', 'fish', 'stand']) pose(plain, how, 1.7, 3, { turn: -1.2, reach: 0.5 });
  assert.ok(plain.bones.every((b) => [b.rotation.x, b.rotation.y, b.rotation.z, b.position.y].every(Number.isFinite)), 'a joint out of place');
});

test('looks that nobody wears any more are let go of', () => {
  const p = new Puppet(HUMAN); for (let n = 0; n < 140; n++) dressed(p, { ...HUMAN_LOOK, pack: n % 5, cloak: `#${(100000 + n * 977).toString(16).padStart(6, '0').slice(-6)}` }); assert.ok(looksKept() < 100, `${looksKept()} looks are kept`);
});

test('the view in depth finds everything it asks of other files', async () => { assert.equal(typeof (await import('../src/ui3d/view.js')).raise, 'function'); });
