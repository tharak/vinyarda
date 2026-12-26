// npm run simulate -- [days] [seed ...] : play the world without a player and print each day.
// It runs with as many settlers as it can carry. SETTLERS=4 npm run simulate shows the game's own number.
import { createWorld, step, market } from '../src/sim/sim.js';
import { DAY, CROWD } from '../src/sim/data.js';
const [days = 20, ...seeds] = process.argv.slice(2).map(Number);
for (const seed of seeds.length ? seeds : [1]) {
  const w = createWorld(seed, { player: false, settlers: +process.env.SETTLERS || CROWD }), t0 = Date.now();
  console.log(`\nseed ${seed}\nday   coins    made  burned  index  traded  houses  roads  mounts  deaths  wild  reach of each market (settlers living there)`);
  for (let d = 0; d < days; d++) {
    for (let n = 0; n < DAY * 10; n++) step(w);
    const x = w.econ, homes = w.markets.map((m) => `${m.reach.toFixed(1)} (${w.settlers.filter((s) => s.home === m.id).length})`).join('  ');
    const coins = w.settlers.reduce((a, s) => a + s.coins, 0);
    console.log(String(d + 1).padStart(3), String(Math.round(coins)).padStart(7), String(Math.round(x.made.sales + x.made.cityQuests + x.made.daily)).padStart(7), String(Math.round(x.burned.shop + x.burned.tax + x.burned.mounts + x.burned.chests + x.burned.left)).padStart(7), x.index.toFixed(2).padStart(6), String(Math.round(x.traded)).padStart(7), String(w.buildings.filter((b) => b.k === 'house').length).padStart(7), String(w.roads.length).padStart(6), String(w.settlers.filter((s) => s.mount).length).padStart(7), String(w.deaths).padStart(7), String(w.animals.length).padStart(5), ' ', homes);
  }
  const purse = w.settlers.map((s) => Math.round(s.coins)).sort((a, b) => b - a);
  console.log('purses', purse.join(' '), 'coursers', w.settlers.filter((s) => s.mount === 'courser').length, 'burned', JSON.stringify(w.econ.burned));
  console.log('chest upgrades', w.settlers.map((s) => Object.values(s.upgrades).join('+') || 0).sort().reverse().join(' '));
  const best = {};
  for (const s of w.settlers) for (const [k, v] of Object.entries(s.skills)) best[k] = Math.max(best[k] ?? 0, v);
  console.log('best skills', JSON.stringify(best), 'buildings', JSON.stringify(w.buildings.reduce((a, b) => ({ ...a, [b.k]: (a[b.k] ?? 0) + 1 }), {})));
  console.log('ground', Array.from(w.ground).reduce((a, g) => (a[g]++, a), [0, 0, 0, 0, 0]).join(' '), 'start', JSON.stringify(w.start), `${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
