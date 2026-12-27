// Stand-ins for other players. They decide with simple rules of thumb and then act
// through the same commands as you, so what they can do is what a player can do.
import { baseOf, ITEMS, METALS, RAW, RECIPES, BUILDINGS, NODES, SUPPLIES, MOUNTS, CHESTS, VANITY, ANIMALS, RACES, LISTING_LIFE, FOUND_MARGIN, SIZE, STAGES } from './data.js';
import { rand, pick, between, dist, findNode, findRoute, heightAt, ruined, inside, at, WATER, GRASS, FOREST } from './world.js';
import { hoardValue, bond, band, couldBeat, might, awe, cannotClaim, priceOf, towerOf, baseAt } from './towers.js';
import * as S from './sim.js';

const LIKES = ['herbalism', 'woodcutting', 'mining', 'skinning', 'fishing', 'mining', 'woodcutting', 'skinning'];   // the first three simulated settlers have one trade each
const each = (k) => Object.keys(METALS).map((m) => `${m}_${k}`);   // one of every metal, the best last
const TOOL = { woodcutting: ['axe', ...each('axe')], mining: ['pick', ...each('pick')], skinning: ['knife', ...each('knife')], fishing: ['rod', 'rod', ...each('rod')] };
const GEAR = { weapon: [each('sword')], armor: [['leather_armor', 'bear_armor', 'warg_armor', 'troll_armor', 'dragon_armor'], each('mail')], ring: [each('ring')], bag: [['bag', 'pack', 'warg_pack', 'troll_pack', 'dragon_pack']] };
const PRACTICE = { smithing: 'copper_knife', jewelry: 'copper_ring', leatherworking: 'leather', carpentry: 'plank', masonry: 'block', cooking: 'cooked_meat', alchemy: 'salve' };
const NODE_OF = {};
NODES.forEach((n, k) => { if (n) NODE_OF[n.gives] = k; });

export function makeMind(w, n) {
  return {
    next: rand(w) * 2, likes: LIKES[n % LIKES.length], give: between(w, 0.12, 0.4), pays: between(w, 2, 4),
    raider: n % 8 === 7, builder: n % 6 === 2, price: {}, sold: {}, trip: null, goal: null, goalAt: 0, lookAt: between(w, 200, 500),
  };
}

export function think(w, s, act) {
  const M = s.mind, m = S.market(w, s.home), safe = S.safe(w, s);
  const go = (name, args) => act(w, s.id, name, args), lost = s.out ? !m.tower || !S.houseOf(w, s, m) : false;   // cast out, and without a tower to live in

  for (const b of w.bids.filter((o) => o.to === s.id)) go('answer', { bid: b.id, yes: worthSelling(s, b) });
  if (s.foe && w.t - s.foe.t < 4 && !safe) return danger(w, s, go);
  if (!safe && !(w.t < M.wary)) {   // keep well away from anyone who has grown terrible
    const o = w.settlers.find((p) => p !== s && p.shadow > 0.3 && dist(p, s) < 6 && !S.safe(w, p) && S.level(p) > 2 * S.level(s));
    if (o) { M.wary = w.t + 90; M.trip = null; if (s.paving) go('pave', { on: false }); return lost ? null : walkTo(w, m, go); }
  }
  if (s.hp < 65) for (const id of ['cooked_meat', 'cooked_trout', 'stew', 'smoked_pike', 'salve']) if (S.count(s.inv, id) && !go('use', { id })) break;
  if (safe && !s.paving) {   // raiders in the city: whoever is fit to fight goes for them
    if (s.task?.k === 'fight') { if (s.hp < 45) go('stop'); return; }
    const thief = s.hp > 80 && w.animals.find((a) => a.camp && (a.job === 'raid' || (a.sack && !w.towers.find((c) => c.id === a.camp).master)) && dist(a, s) < 12);
    if (thief) return go('hunt', { id: thief.id });
    const outcast = s.hp > 80 && w.settlers.find((o) => o.out && o !== s && dist(o, s) < 9 && !S.safe(w, o) && S.carriedValue(o) > 40 && might(s) * 1.1 > might(o));
    if (outcast) return go('attack', { id: outcast.id });
  }
  if (s.task) return;
  if (lost) return exile(w, s, m, go);
  if (s.hp < 45 && !safe) { M.trip = null; return dist(s, m) > 3 ? walkTo(w, m, go) : null; }
  if (M.trip) return onTrip(w, s, m, go);
  if (dist(s, m) > 3) return walkTo(w, m, go);
  atMarket(w, s, m, go);
}

// Settlers weigh each other up as raiders do: greed against fear. All they can go by is
// what the other carries and the level they see, and it helps to come in numbers.
export function dares(w, s, o) {
  const gang = w.settlers.reduce((a, p) => a + (p === s || (p.mind?.trip?.k === 'raid' && dist(p, s) < 8) ? S.level(p) : 0), 0);
  return 0.6 + S.carriedValue(o) / 250 + (s.mind?.trip?.mark === o.id ? 0.4 : 0) > S.level(o) / gang;
}

const walkTo = (w, m, go) => go('go', { x: m.x + between(w, -2, 2), y: m.y + between(w, 0.6, 2.2) });

function danger(w, s, go) {
  const foe = s.foe.prey ? w.animals.find((a) => a.id === s.foe.id && !a.dead) : S.settler(w, s.foe.id);
  if (!foe) { s.foe = null; return; }
  if (s.hp < 55 && S.count(s.inv, 'salve')) go('use', { id: 'salve' });
  const brave = s.foe.prey ? s.hp > 35 && couldBeat(s, foe.k, Math.max(1, w.animals.filter((a) => a.foe === s.id && !a.dead && dist(a, s) < 8).length)) : s.hp > foe.hp * 0.8 && S.power(s, 'weapon') >= S.power(foe, 'weapon') && S.level(foe) < 1.6 * S.level(s);
  if (brave) { if (s.task?.k !== 'fight') go(s.foe.prey ? 'hunt' : 'attack', { id: foe.id }); return; }
  if (s.paving) go('pave', { on: false });
  const T = s.mind.trip; if (T?.k === 'gather') { s.mind.none = { ...s.mind.none, [T.id]: w.t }; s.mind.trip = null; }   // something else for a while, somewhere else
  let m = null;
  for (const o of w.markets) if (!ruined(o) && (o.tower ? o.founder === s.id : !s.out) && (!m || dist(o, s) - o.reach < dist(m, s) - m.reach)) m = o;
  if (m) return walkTo(w, m, go);
  const l = dist(foe, s) || 1;
  go('go', { x: Math.max(2, Math.min(SIZE - 2, s.x + ((s.x - foe.x) / l) * 14)), y: Math.max(2, Math.min(SIZE - 2, s.y + ((s.y - foe.y) / l) * 14)) });
}

// ---------------------------------------------------------------- outcasts and towers

const BY_RANK = Object.keys(RACES).sort((a, b) => RACES[b].rank - RACES[a].rank);
// The tower that is easiest to get: how far it is, and what it would cost.
function towerFor(w, s) {
  const cost = (c) => {
    const why = cannotClaim(w, c, s), price = priceOf(c, s);
    if (c.master === s.id) return -200;
    if (!why && awe(w, c, s) > 1.15) return 0;
    return price && !S.peace(w, c.x, c.y) && band(w, c).length && s.coins > price * 1.3 ? price / 25 : Infinity;
  };
  return w.towers.map((c) => [cost(c) + dist(c, s), c]).filter(([v]) => v < 400).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
}

// With no city to live in: get what it takes to build up a ruin, find a tower, and make it theirs.
function exile(w, s, m, go) {
  const M = s.mind;
  if (M.trip?.k === 'tower') return onTrip(w, s, m, go);
  M.trip = null;
  if (s.hp < 70) return;
  for (const [id, n] of Object.entries(STAGES[1].in)) {
    const lack = n - S.count(s.inv, id), p = s.piles[m.id];
    if (lack <= 0) continue;
    if (p && S.count(s.chests[m.id], id) && S.load(s) < S.room(s)) { if (dist(p, s) > 3) return go('go', { x: p.x, y: p.y + 1 }); go('fetch', { id, n: lack }); if (S.count(s.inv, id) >= n) continue; }
    return provide(w, s, go, id, n);
  }
  const c = towerOf(w, s) ?? towerFor(w, s);
  if (c) M.trip = { k: 'tower', id: c.id, until: w.t + 300 };
  else provide(w, s, go, 'wood', S.count(s.inv, 'wood') + 6);   // wait and see
}
// Out of the wild, with nothing but a bag.
function provide(w, s, go, id, n) {
  const r = RECIPES[id];
  if (r) {
    if (!go('craft', { id, n: n - S.count(s.inv, id) })) return null;
    for (const [k, q] of Object.entries(r.in)) if (S.stock(s, null, k) < q * (n - S.count(s.inv, id))) { if (S.load(s) >= S.room(s)) break; return provide(w, s, go, k, q * (n - S.count(s.inv, id))); }
    for (const k of Object.keys(s.inv)) if (!STAGES[1].in[k] && !r.in[k] && !ITEMS[k].heal && S.load(s) >= S.room(s)) return go('drop', { id: k, n: s.inv[k] });   // no room for what matters
    return null;
  }
  if (S.load(s) >= S.room(s)) { const k = Object.keys(s.inv).find((o) => o !== id && !STAGES[1].in[o]); return k ? go('drop', { id: k, n: s.inv[k] }) : null; }
  if (RAW[id].prof === 'skinning') { const a = w.animals.filter((o) => (o.k === 'deer' || o.k === 'boar') && dist(o, s) < 60).sort((p, q) => dist(p, s) - dist(q, s))[0]; return a && go('hunt', { id: a.id }); }
  const o = findNode(w, s.x, s.y, NODE_OF[id], 60);
  return o && go('gather', { i: o.i });
}

// Sell what is spare at your usual price. What you are saving for a goal costs double.
function worthSelling(s, b) {
  const keep = {};
  if (s.mind.goal) keepFor(s.mind.goal, keep);
  const spare = S.count(s.chests[b.m], b.item) - (keep[b.item] ?? 0) >= b.n;
  return b.price >= S.priceFor(s, b.item) * (s.mind.price[b.item] ?? 1.5) * (spare ? 0.9 : 2);
}

// ---------------------------------------------------------------- out in the wild

function onTrip(w, s, m, go) {
  const T = s.mind.trip, end = () => { s.mind.trip = null; if (s.paving) go('pave', { on: false }); walkTo(w, m, go); };
  if (w.t > T.until) return end();
  const free = S.room(s) - S.load(s);
  if (free > 0) {
    const d = w.drops.find((o) => dist(o, s) < 8);
    if (d && !go('loot', { id: d.id })) return;
  }
  if (T.k === 'road') {
    const o = S.market(w, T.id);
    if (s.paving && dist(s, o) > 3) return go('go', { x: o.x, y: o.y + 1.2 });
    go('pave', { on: false });
    return end();
  }
  if (T.k === 'found') {
    const why = go('build', { k: 'market', x: T.x, y: T.y });
    if (why) { s.mind.goal = null; end(); } else if (!T.tried) T.tried = 1; else s.mind.trip = null;
    return;
  }
  if (T.k === 'tower') {
    const c = w.towers.find((o) => o.id === T.id), off = () => { s.mind.trip = null; s.mind.goal = null; };
    if (c.master !== s.id) {
      if (dist(c, s) > 7.5) return go('go', { x: c.x + ((s.x - c.x) / dist(c, s)) * 7, y: c.y + ((s.y - c.y) / dist(c, s)) * 7 });
      if (go('claim', { id: c.id }) && go('hire', { id: c.id })) return off();
    }
    if (!c.level) { if (T.tried > 3 || go('raise')) return off(); T.tried = (T.tried ?? 0) + 1; return; }
    if (s.home === baseAt(w, c)?.id) return off();
    if (dist(c, s) > 2.5) return go('go', { x: c.x, y: c.y + 1.5 });
    go('settle');
    return off();
  }
  if (T.k === 'move') {
    const o = S.market(w, T.id);
    if (dist(s, o) > 3) return walkTo(w, o, go);
    go('settle'); s.mind.trip = null; s.mind.goal = null;
    return;
  }
  if (free <= 0) return end();
  if (T.k === 'steal') return T.tries-- > 0 && !go('steal', { from: T.from, id: T.id, m: T.m }) ? null : end();
  if (T.k === 'lair') {
    const c = w.towers.find((o) => o.id === T.id);
    if (!c) return end();
    if (dist(c, s) > 9) return go('go', { x: c.x + Math.sign(s.x - c.x) * 5, y: c.y + Math.sign(s.y - c.y) * 5 });
    const all = band(w, c), a = all.filter((o) => dist(o, c) < 9).sort((p, q) => dist(p, s) - dist(q, s))[0];
    if (a) return couldBeat(s, a.k, Math.min(2, all.length)) ? go('hunt', { id: a.id }) : end();
    if (!T.tried) { T.tried = 1; return go('open', { id: c.id }); }
    return end();
  }
  if (T.k === 'gift') {
    const c = w.towers.find((o) => o.id === T.id);
    if (!c) return end();
    if (dist(c, s) > 7.5) return go('go', { x: c.x + ((s.x - c.x) / dist(c, s)) * 7, y: c.y + ((s.y - c.y) / dist(c, s)) * 7 });
    for (const [id, n] of Object.entries(s.inv)) if (!ITEMS[id].heal) go('offer', { camp: c.id, id, n });
    return end();
  }
  if (T.k === 'raid') {
    if (m.tower) m = w.markets.filter((o) => !o.tower && !ruined(o)).sort((a, b) => dist(a, m) - dist(b, m))[0] ?? m;   // from a tower to the nearest city
    // Whoever they were set against first, and otherwise whoever is close. Riches show.
    let best = S.settler(w, T.mark ?? 0), top = 30;
    if (best && (S.safe(w, best) || dist(best, s) > 45 || !dares(w, s, best))) best = null;
    if (!best) for (const o of w.settlers) if (o !== s && !S.safe(w, o) && S.carriedValue(o) > 70 && dares(w, s, o) && dist(o, s) < 16 + 12 * o.shadow && dist(o, s) - 12 * o.shadow < top) { top = dist(o, s) - 12 * o.shadow; best = o; }
    if (best && !go('attack', { id: best.id })) return;
    const a = rand(w) * 6.28, r = m.reach + between(w, 5, 16), x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r;
    if (inside(x, y)) go('go', { x, y });
    return;
  }
  if (S.count(s.inv, T.id) >= T.n) return end();
  if (T.land) {   // first to the edge of that other city
    const o = S.market(w, T.land), d = dist(o, s);
    if (d > o.reach + 7) return go('go', { x: o.x + ((s.x - o.x) / d) * (o.reach + 4), y: o.y + ((s.y - o.y) / d) * (o.reach + 4) });
    T.land = null;
  }
  if (RAW[T.id].prof === 'skinning') {
    let best = null, top = RAW[T.id].from ? 90 : 45;   // the tougher ones live further out
    for (const a of w.animals) {
      const K = ANIMALS[a.k];
      if (T.id === 'meat' ? K.meat === false || K.hide : (K.hide ?? 'hide') !== T.id) continue;
      if (!a.dead && !dareHunt(w, s, a)) continue;
      const d = dist(a, s) - (a.dead ? 8 : 0);
      if (d < top) { top = d; best = a; }
    }
    if (!best || go('hunt', { id: best.id })) end();
    return;
  }
  const n = findNode(w, s.x, s.y, NODE_OF[T.id], 45);
  if (!n || go('gather', { i: n.i })) { s.mind.none = { ...s.mind.none, [T.id]: w.t }; end(); }
}

// Anything with teeth only with a weapon in hand, and only what they can handle.
function dareHunt(w, s, a) {
  if (a.k === 'deer' || a.k === 'boar') return true;
  return !!s.eq.weapon && couldBeat(s, a.k, a.camp ? Math.max(1, w.animals.filter((o) => o.camp === a.camp && !o.dead).length) : 1.5);
}

// ---------------------------------------------------------------- at the market

function atMarket(w, s, m, go) {
  // Whoever has a house here wants their treasure in front of it.
  const h = S.houseOf(w, s, m);
  if (h && s.mind.near !== h.id) { s.mind.near = h.id; go('pile', { m: m.id, ...S.pileSpot(w, s, m, S.doorstep(h)) }); }
  const M = s.mind;
  for (const [id, n] of Object.entries(s.inv)) if (go('stow', { id, n }) || S.count(s.inv, id)) { if (S.count(s.inv, id)) go('sell', { id, n: S.count(s.inv, id) }); }
  for (const id of Object.keys(s.chests[m.id] ?? {})) {
    const { slot, power } = ITEMS[id];
    if (slot && (power > S.power(s, slot) || (slot === 'vanity' && !s.eq.vanity && !s.mind.goal))) go('equip', { id });
  }
  for (const [id, b] of Object.entries(MOUNTS)) if (s.coins > b.price * 1.4 && (!s.mount || MOUNTS[s.mount].speed < b.speed)) go('mount', { id });
  if (w.t > M.lookAt) { M.lookAt = w.t + 150; if (considerMoving(w, s, m, go)) return; }

  const own = m.tower && towerOf(w, s);   // whoever would come to serve them, the strongest first
  if (own) for (let slot = 0; slot < own.level; slot++) if (!own.slots[slot].k) for (const race of BY_RANK) if (!go('recruit', { slot, race })) break;
  if (M.site && w.t - (M.siteAt ?? 0) > 900) { M.site = null; M.goal = null; }   // it is not working out, so let someone else try
  if (!M.goal || w.t - M.goalAt > (M.goal.k === 'raise' ? 4000 : 1300)) { M.goal = chooseGoal(w, s, m); M.goalAt = w.t; }
  const keep = {}, plan = { used: {}, needs: {}, train: null };
  keepFor(M.goal, keep);

  for (const q of [...w.quests]) if (q.m === m.id && q.by !== s.id) {
    const n = Math.min(q.want - q.got, S.holding(s, m, q.item) - (keep[q.item] ?? 0));
    if (n > 0) go('deliver', { quest: q.id, n });
  }

  const state = pursue(w, s, m, go, plan);
  if (state === 'busy') return;
  if (state === 'done') { M.goal = null; return; }
  if (plan.train && practise(w, s, m, go, plan) === 'busy') return;
  const meal = S.holding(s, m, 'trout') > 2 ? 'cooked_trout' : 'cooked_meat';
  if (S.holding(s, m, 'cooked_meat') + S.holding(s, m, 'cooked_trout') < 2 && !go('craft', { id: meal, n: 2 })) return;
  if (M.likes === 'fishing' && s.skills.fishing >= RAW.pike.req) {   // the big ones want bait
    keep.bait = 24;
    if (S.holding(s, m, 'bait') < 8) { if (!go('craft', { id: 'bait', n: 3 })) return; ask(w, s, m, go, 'meat', 3, 1.5); }
  }

  tradeSurplus(w, s, m, go, keep);
  for (const id of ['cooked_meat', 'cooked_trout', 'salve']) go('fetch', { id, n: 2 });
  leave(w, s, m, go, plan.needs);
}

function chooseGoal(w, s, m) {
  const M = s.mind, tool = TOOL[M.likes], wants = [];
  const make = (id) => wants.push({ k: 'item', id });
  if (tool && !s.eq[tool[0]]) make(tool[1]);
  if (!s.eq.bag) make('bag');
  if (M.site) return { k: 'market' };
  if (!S.housesIn(w, s, m)) wants.push({ k: 'build', b: 'house' });
  const tower = m.tower && S.houseOf(w, s, m), more = tower && STAGES[tower.level + 1];
  if (more && tower.level < 2) return { k: 'raise', in: more.in };   // without a market nobody can live there for long
  if (more) wants.push({ k: 'raise', in: more.in });
  const next = CHESTS[S.chestLevel(w, s, m) + 1], full = S.chestLevel(w, s, m) >= S.chestTop(w, m);
  if (next?.in && s.coins > next.coins * 1.2) { if (!full) wants.push({ k: 'chest', in: next.in }); else if (!m.tower && towerFor(w, s) && rand(w) < 0.3) return { k: 'tower' }; }   // it takes a tower to have more
  if (!s.eq.weapon) make('copper_sword');
  if (!s.eq.armor) make('leather_armor');
  const better = tool && s.eq[tool[0]] && tool[tool.lastIndexOf(baseOf(s.eq[tool[0]])) + 1];
  const close = (id) => s.skills[RECIPES[id].prof] >= RECIPES[id].req - 12;   // no use dreaming of iron on the first day
  if (better && close(better)) make(better);
  // One better than what they wear, of the kind they are best at making.
  const ease = (id) => s.skills[RECIPES[id].prof] - RECIPES[id].req, best = (id) => ITEMS[baseOf(s.eq[ITEMS[id].slot])]?.value ?? 0;
  const up = (slot) => GEAR[slot].map((line) => (line.includes(baseOf(s.eq[slot])) ? line[line.indexOf(baseOf(s.eq[slot])) + 1] : line.find((id) => (ITEMS[id].power || ITEMS[id].value) > (ITEMS[id].power ? S.power(s, slot) : best(id))))).filter((id) => id && close(id)).sort((a, b) => ease(b) - ease(a))[0];
  for (const slot of ['weapon', 'armor', 'bag']) { const id = s.eq[slot] && up(slot); if (id && rand(w) < (id === 'pack' ? 1 : 0.4)) make(id); }
  if (rand(w) < (M.builder ? 0.35 : s.coins > 3000 ? 0.12 : 0)) { const road = planRoad(w, s, m); if (road) return road; }
  if (!s.eq.vanity && s.coins > 900 && rand(w) < 0.3) { const fine = VANITY.filter(close); if (fine.length) return { k: 'item', id: fine[s.id % fine.length] }; }
  if (s.coins > 1500 && up('ring') && rand(w) < 0.15) return { k: 'item', id: up('ring') };
  if (!wants.length || rand(w) < 0.2) return { k: 'work' };
  return rand(w) < 0.75 ? wants[0] : pick(w, wants);
}

// The next stretch of road to the nearest other city that people live in.
function planRoad(w, s, m) {
  const to = w.markets.filter((o) => o !== m && !o.tower && !ruined(o) && w.settlers.filter((p) => p.home === o.id).length > 1).sort((a, b) => dist(a, m) - dist(b, m))[0];
  if (!to || dist(to, m) > 60) return null;
  const pts = [m, ...findRoute(w, m.x, m.y + 1, to.x, to.y), to], seen = new Set();
  let block = 0, plank = 0;
  for (let k = 1; k < pts.length; k++) for (let n = Math.ceil(dist(pts[k - 1], pts[k]) * 2), j = 0; j <= n; j++) {
    const i = at(pts[k - 1].x + ((pts[k].x - pts[k - 1].x) * j) / n, pts[k - 1].y + ((pts[k].y - pts[k - 1].y) * j) / n);
    if (seen.has(i) || !S.pavable(w, i)) continue;
    seen.add(i);
    if (w.ground[i] === WATER) plank += 2; else block++;
  }
  if (block + plank < 4) return null;
  const free = S.room(s) - 4, part = Math.min(1, free / (block + plank));
  return { k: 'road', to: to.id, in: { block: Math.max(1, Math.floor(block * part)), plank: Math.max(2, Math.floor(plank * part)) } };
}

const partsOf = (g) => (g.k === 'road' || g.k === 'chest' || g.k === 'raise' ? g.in : g.k === 'item' ? { [g.id]: 1 } : g.k === 'build' ? BUILDINGS[g.b].in : g.k === 'tower' ? STAGES[1].in : g.k === 'market' ? BUILDINGS.market.in : {});
function keepFor(g, keep) {
  const add = (id, n) => { keep[id] = (keep[id] ?? 0) + n; if (RECIPES[id]) for (const [k, q] of Object.entries(RECIPES[id].in)) add(k, q * n); };
  for (const [id, n] of Object.entries(partsOf(g))) add(id, n);
}

function pursue(w, s, m, go, plan) {
  const G = s.mind.goal;
  if (G.k === 'work') return w.t - s.mind.goalAt > 400 ? 'done' : 'wait';
  if (G.k === 'item' && baseOf(s.eq[ITEMS[G.id].slot]) === G.id) return 'done';
  let ready = true;
  for (const [id, n] of Object.entries(partsOf(G))) {
    const got = acquire(w, s, m, go, id, n, plan);
    if (got === 'busy') return got;
    if (!got) ready = false;
  }
  if (!ready) return 'wait';
  if (G.k === 'chest') return go('upgrade') ? 'wait' : 'done';
  if (G.k === 'raise') return go('raise') ? 'wait' : 'done';
  if (G.k === 'item') return go('equip', { id: G.id }) ? 'wait' : 'done';
  if (G.k === 'tower') {
    const c = towerFor(w, s);
    s.mind.goal = null;
    if (!c) return 'wait';
    for (const [id, n] of Object.entries(partsOf(G))) go('fetch', { id, n: n - S.count(s.inv, id) });
    s.mind.trip = { k: 'tower', id: c.id, until: w.t + 300 };
    return 'busy';
  }
  if (G.k === 'market') {
    for (const [id, n] of Object.entries(partsOf(G))) go('fetch', { id, n: n - S.count(s.inv, id) });
    s.mind.trip = { k: 'found', ...s.mind.site, until: w.t + 200 };
    s.mind.site = null; s.mind.goal = null;
    return 'busy';
  }
  if (G.k === 'road') {
    for (const [id, n] of Object.entries(G.in)) go('fetch', { id, n });
    s.mind.goal = null;
    if (!go('pave', { on: true })) s.mind.trip = { k: 'road', id: G.to, until: w.t + 240 };
    return 'busy';
  }
  for (let n = 0; n < 40; n++) {
    const a = rand(w) * 6.28, r = between(w, 3, Math.max(3.5, m.reach - 0.5));
    const x = Math.floor(m.x + Math.cos(a) * r) + 0.5, y = Math.floor(m.y + Math.sin(a) * r) + 0.5;
    if (!go('build', { k: G.b, x, y })) { s.mind.goal = null; return 'busy'; }
  }
  return 'done';
}

// Get n of an item: use what is there, buy it if the price is fair, make it if it
// can be made, ask for it if not, and otherwise note which raw material is missing.
function acquire(w, s, m, go, id, n, plan) {
  const v = ITEMS[id].value, r = RECIPES[id];
  let short = n - Math.max(0, S.holding(s, m, id) - (plan.used[id] ?? 0));
  plan.used[id] = (plan.used[id] ?? 0) + n;
  if (short <= 0) return true;
  const offers = w.listings.filter((l) => l.m === m.id && l.item === id && l.by !== s.id && l.price <= v * worthTo(s)).sort((a, b) => a.price - b.price);
  for (const l of offers) {
    const q = Math.min(l.n, short, Math.floor(s.coins / l.price));
    if (q > 0 && !go('take', { offer: l.id, n: q })) short -= q;
    if (!short) return true;
  }
  const shelf = Math.min(short, S.count(m.shelf, id));
  if (shelf && worthTo(s) >= 7 && !go('buy', { id, n: shelf })) short -= shelf;
  if (!short) return true;
  if (!r) {
    // Ask others for what lies outside your own line of work, and keep working.
    if (!(RAW[id].prof !== s.mind.likes && ask(w, s, m, go, id, short, 1.5))) plan.needs[id] = (plan.needs[id] ?? 0) + short;
    return false;
  }
  if (s.skills[r.prof] < r.req) { ask(w, s, m, go, id, short, 1.7); plan.train = r.prof; return false; }
  let ready = true;
  short = Math.ceil(short / (r.makes ?? 1));
  for (const [k, q] of Object.entries(r.in)) {
    if (r.slot && q * short === 1 && S.wears(s, k)) continue;   // a better version of what they wear
    const got = acquire(w, s, m, go, k, q * short, plan);
    if (got === 'busy') return got;
    if (!got) ready = false;
  }
  return ready && !go('craft', { id, n: short }) ? 'busy' : false;
}

// The richer you are, the more an hour of someone else's work is worth to you.
const worthTo = (s) => Math.min(10, s.mind.pays * (1 + Math.log2(1 + s.coins / 600) / 2));

function ask(w, s, m, go, id, n, mult) {
  if (w.quests.some((q) => q.by === s.id && q.item === id) || w.bids.some((b) => b.by === s.id && b.item === id)) return true;
  const each = Math.round(ITEMS[id].value * Math.min(8, mult * worthTo(s) / s.mind.pays) * 10) / 10;
  // Somebody may have it lying in a chest: make them an offer before asking the whole city.
  const o = w.settlers.find((p) => p !== s && S.count(p.chests[m.id], id) >= Math.min(n, 3) && !(w.t - (s.mind.no?.[`${p.id}:${id}`] ?? -9999) < 900));
  if (o && s.coins > each * n && !go('bid', { to: o.id, id, n: Math.min(n, S.count(o.chests[m.id], id)), price: each })) return true;
  return s.coins > each * n * 1.3 && !go('post', { id, n, each });
}

function practise(w, s, m, go, plan) {
  const id = PRACTICE[plan.train];
  if (!go('craft', { id, n: 3 })) return 'busy';
  for (const [k, q] of Object.entries(RECIPES[id].in)) {
    if (S.holding(s, m, k) >= q * 4) continue;
    if (!RAW[k] && !go('craft', { id: k, n: 4 })) return 'busy';
    for (const [raw, n] of Object.entries(RAW[k] ? { [k]: q * 4 } : RECIPES[k].in)) if (RAW[raw]) plan.needs[raw] = Math.max(plan.needs[raw] ?? 0, n * (RAW[k] ? 1 : 4));
  }
}

// Some for the city, the best of the rest on offer, what nobody buys to the market.
function tradeSurplus(w, s, m, go, keep) {
  const M = s.mind;
  for (const l of w.listings.filter((o) => o.by === s.id && o.m === m.id && w.t - (o.ends - LISTING_LIFE) > 260)) {
    M.price[l.item] = Math.max(1, l.price / ITEMS[l.item].value * 0.8);
    go('cancel', { offer: l.id });
  }
  for (const [id, sold] of Object.entries(M.sold)) if (sold) { M.price[id] = Math.min(9.5, (M.price[id] ?? 2) * 1.08); M.sold[id] = 0; }
  for (const id of Object.keys(s.chests[m.id] ?? {})) {
    if (S.isHot(id)) { if (rand(w) < 0.12) go('sell', { id, n: S.holding(s, m, id) }); continue; }   // to the market, when nobody is looking
    let n = S.holding(s, m, id) - (keep[id] ?? 0) - (ITEMS[id].heal ? 3 : 0);
    if (n <= 0) continue;
    const gift = Math.floor(n * M.give + rand(w));
    if (gift && !ITEMS[id].slot && !go('give', { id, n: gift })) n -= gift;
    if (n <= 0) continue;
    const mult = (M.price[id] ??= between(w, 1.3, 2.6)), rivals = w.listings.filter((l) => l.m === m.id && l.item === id).length;
    if (mult < 1.12 || rivals > 2 || go('list', { id, n, price: Math.max(ITEMS[id].value, Math.round(ITEMS[id].value * mult * 10) / 10) })) go('sell', { id, n });
    if (mult < 1.12) M.price[id] = 1.5;
  }
}

// What was stolen from them they try to take back. Other people's things tempt anyone now and
// then, and far more often those who are set on it, or whose heart has grown dark.
function sneak(w, s, m, open) {
  const trip = (o, id, tries) => ({ k: 'steal', from: o.id, id, m: m.id, tries, until: w.t + 90 }), others = w.settlers.filter((o) => o !== s && o.piles[m.id]);
  for (const o of others) for (const id in o.chests[m.id]) if (ITEMS[id].from === s.id && rand(w) < 0.5) return trip(o, id, 3);
  if (rand(w) > 0.02 + 0.35 * s.shadow + (s.mind.raider || open.some((q) => q.k === 'rob') ? 0.12 : 0)) return null;
  let best = null, top = 2;
  for (const o of others) for (const [id, n] of Object.entries(o.chests[m.id] ?? {})) {
    const v = S.stealChance(w, s, o, id, m.id) * Math.min(n, S.handful(s, id)) * ITEMS[id].value;
    if (v > top) { top = v; best = trip(o, id, 1); }
  }
  return best;
}

function leave(w, s, m, go, needs) {
  const M = s.mind, free = S.room(s) - S.load(s), until = w.t + 260;
  const open = s.daily?.list.filter((q) => q.got < q.want) ?? [], dark = open.find((q) => q.dark), theft = sneak(w, s, m, open);
  if (theft) { M.trip = theft; return walkTo(w, S.settler(w, theft.from).piles[m.id], go); }
  if ((M.raider || dark) && s.hp > 90 && rand(w) < 0.3) {
    M.trip = dark?.k === 'strip' ? { k: 'gather', id: dark.id, n: Math.min(free, dark.want), land: dark.m, until: w.t + 320 } : { k: 'raid', mark: dark?.k === 'defeat' ? dark.id : null, until: w.t + (m.tower ? 260 : 150) };
    if (m.tower && M.trip.k === 'raid') go('call', { on: true });
    return;
  }
  if (s.eq.weapon && s.eq.armor && s.hp > 95 && rand(w) < 0.05) {
    const c = w.towers.filter((o) => o.race && o.master !== s.id && bond(o, s) < 0.1 && dist(o, m) < 85 && hoardValue(o) > 90 && couldBeat(s, o.race, band(w, o).length)).sort((a, b) => hoardValue(b) - hoardValue(a))[0];
    if (c) { for (const id of ['salve', 'cooked_meat']) go('fetch', { id, n: 4 }); M.trip = { k: 'lair', id: c.id, until: w.t + 280 }; return; }
  }
  // Some with much to lose would rather pay the raiders than fight them.
  if (s.shadow > 0.15 && s.id % 3 === 0 && !M.raider && rand(w) < 0.08) {
    const c = w.towers.filter((o) => RACES[o.race]?.raids && !o.master && dist(o, m) < 60 && bond(o, s) > -0.3 && bond(o, s) < 0.5).sort((a, b) => dist(a, m) - dist(b, m))[0];
    const [id, n] = Object.entries(s.chests[m.id] ?? {}).filter(([k]) => RAW[k]).sort((a, b) => b[1] - a[1])[0] ?? [];
    if (c && n > 5) { go('fetch', { id, n: Math.min(n, 15) }); M.trip = { k: 'gift', id: c.id, until: w.t + 240 }; return; }
  }
  const score = {};
  for (const id of Object.keys(RAW)) {
    if ((RAW[id].tool && !S.power(s, RAW[id].tool)) || (RAW[id].uses && S.holding(s, m, RAW[id].uses) < 4)) continue;
    if (s.skills[RAW[id].prof] < RAW[id].req || w.t - (M.none?.[id] ?? -999) < 200) continue;
    if (RAW[id].from && !w.animals.some((a) => ANIMALS[a.k].hide === id && dist(a, m) < 95 && (a.dead || dareHunt(w, s, a)))) continue;
    score[id] = rand(w) * 0.5 + (RAW[id].prof === M.likes ? 0.9 : 0) + (needs[id] ? 2.2 : 0);
  }
  const [low] = Object.entries(m.supplies).sort((a, b) => a[1] - b[1])[0] ?? [];
  for (const id of SUPPLIES[low]?.raw ?? []) if (score[id] !== undefined) score[id] += 0.55;
  for (const q of w.quests) if (q.m === m.id && q.by !== s.id && score[q.item] !== undefined) score[q.item] += 0.5 * (q.each / ITEMS[q.item].value);
  for (const q of open) if (q.k === 'gather' && score[q.id] !== undefined) score[q.id] += 0.4;
  const id = Object.keys(score).sort((a, b) => score[b] - score[a])[0];
  if (!id) { go('go', { x: m.x + between(w, -2, 2), y: m.y + 1.5 }); return; }
  if (RAW[id].uses) go('fetch', { id: RAW[id].uses, n: 12 });
  M.trip = { k: 'gather', id, n: Math.max(6, Math.min(free, needs[id] ? Math.max(needs[id], free * 0.6) : free)), until };
}

// ---------------------------------------------------------------- moving on

// Trees, herbs, stone, copper and iron: what people live on. The rarer ores they walk to.
const RICH = [0, [24, 1.2], [6, 1], [5, 0.9], [4, 0.6], [5, 0.4]];
export function richness(w, x, y) {
  const sum = Array(NODES.length).fill(0), R = 26;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const tx = Math.floor(x) + dx, ty = Math.floor(y) + dy, d = Math.hypot(dx, dy);
    if (d < R && inside(tx, ty) && w.left[ty * SIZE + tx]) sum[w.kind[ty * SIZE + tx]] += 1 - d / R;
  }
  return RICH.reduce((a, r, k) => (r ? a + Math.min(1, sum[k] / r[0]) * r[1] : a), 0);
}

// People like company: a market with neighbours has buyers, sellers and shared upkeep.
const company = (w, s, m) => Math.min(8, w.settlers.filter((o) => o !== s && o.home === m.id).length) * 0.16;

function considerMoving(w, s, m, go) {
  if (s.out) return false;
  const M = s.mind, land = richness(w, m.x, m.y), here = land + company(w, s, m), roots = 0.15 + 0.35 * S.chestLevel(w, s, m);
  let best = null, top = here + roots;
  for (const o of w.markets) if (o !== m && !o.tower) {
    const score = richness(w, o.x, o.y) + company(w, s, o) - dist(o, m) / 90;
    if (score > top) { top = score; best = o; }
  }
  if (best && rand(w) < 0.5) {
    for (const [id, n] of Object.entries(s.chests[m.id] ?? {}).sort((a, b) => ITEMS[b[0]].value - ITEMS[a[0]].value)) go('fetch', { id, n });
    M.trip = { k: 'move', id: best.id, until: w.t + 200 };
    return true;
  }
  // Nowhere better to go: scout a place for a new market. One founder at a time.
  if (!best && !m.tower && land < 2.2 && s.eq.bag && !M.site && !w.settlers.some((o) => o.mind?.site || o.mind?.trip?.k === 'found') && rand(w) < 0.4) {
    let site = null, most = land + 0.9;
    for (let n = 0; n < 60; n++) {
      const a = rand(w) * 6.28, r = between(w, m.reach + 8, 48), x = Math.floor(m.x + Math.cos(a) * r) + 0.5, y = Math.floor(m.y + Math.sin(a) * r) + 0.5;
      if (!inside(x, y) || w.ground[at(x, y)] < GRASS || w.ground[at(x, y)] > FOREST || w.left[at(x, y)] || !S.dryAround(w, x, y)) continue;
      if (w.markets.some((o) => heightAt(o, x, y) > -FOUND_MARGIN - 3) || w.towers.some((c) => dist(c, { x, y }) < 14)) continue;
      const score = richness(w, x, y) - r / 80;
      if (score > most) { most = score; site = { x, y }; }
    }
    if (site) { M.site = site; M.siteAt = w.t; M.goal = { k: 'market' }; M.goalAt = w.t; }
  }
  return false;
}
