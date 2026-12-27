// A save as an earlier version would have written it: the world 120 tiles across, only goblins, no jewelry.
import * as S from '../src/sim/sim.js';
import { SIZE } from '../src/sim/data.js';
import { SHIFT, WAS } from '../src/sim/world.js';

const back = (i) => { const x = (i % SIZE) - SHIFT, y = Math.floor(i / SIZE) - SHIFT; return x >= 0 && y >= 0 && x < WAS && y < WAS ? y * WAS + x : -1; };
export function asOld(w, v = 14) {
  const left = new Uint8Array(WAS * WAS); w.left.forEach((n, i) => { if (back(i) >= 0) left[back(i)] = n; });
  const old = { ...JSON.parse(S.saveWorld(w)), left: JSON.parse(S.saveWorld({ ...w, left })).left }, inside = (o) => o.x >= SHIFT && o.y >= SHIFT && o.x < SIZE - SHIFT && o.y < SIZE - SHIFT;
  old.v = v; old.spent = old.spent.flatMap((i, n, a) => (n % 2 || back(i) < 0 ? [] : [back(i), a[n + 1]])); old.roads = old.roads.map(back).filter((i) => i >= 0);
  old.camps = old.towers.filter((c) => c.race).map(({ master, until, covetAt, level, ...c }) => c); old.campAt = old.bandAt; delete old.towers; delete old.bandAt;
  // Nobody could be hired then. What was paid for that, and what lies with the bands, counts as spent.
  old.econ.burned.shop += old.econ.burned.hire; delete old.econ.burned.hire; for (const o of [...old.camps, ...old.animals]) if (o.coins) { old.econ.burned.shop += o.coins; o.coins = 0; }
  for (const s of old.settlers) { delete s.out; delete s.wronged; }
  for (const m of old.markets) delete m.tower;   // a base counts as a city then
  old.camps = old.camps.filter((c) => c.race === 'goblin' && inside(c)); old.animals = old.animals.filter((a) => inside(a) && (!a.camp || old.camps.some((c) => c.id === a.camp)) && !['bear', 'warg'].includes(a.k));
  for (const c of old.camps) delete c.race;
  for (const s of old.settlers) delete s.skills.jewelry;
  (function walk(o) { if (!o || typeof o !== 'object') return; for (const [a, b] of [['x', 'y'], ['tx', 'ty']]) if (Number.isFinite(o[a]) && Number.isFinite(o[b])) { o[a] -= SHIFT; o[b] -= SHIFT; } Object.values(o).forEach(walk); })([old.markets, old.buildings, old.settlers, old.animals, old.drops, old.camps]);
  return old;
}
