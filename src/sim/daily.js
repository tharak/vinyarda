// Daily quests, and the shadow that riches cast on them. The poor are asked to work.
// The rich are asked, more and more often, to turn on their neighbours.
import * as D from './data.js';
import { rand, pick, between, at, inside, dist, heightAt, ruined, zoneAt, WATER } from './world.js';
import { couldBeat } from './towers.js';
import * as S from './sim.js';

const { ITEMS, RAW, RECIPES, DAY } = D;
const LAND = 10;   // a city's land runs this many tiles past its zone

const worth = (bag) => Object.entries(bag).reduce((a, [id, n]) => a + ITEMS[id].value * n, 0);
export function wealth(w, s) {
  let v = s.coins + S.carriedValue(s);
  for (const bag of Object.values(s.chests)) v += worth(bag);
  for (const l of w.listings) if (l.by === s.id) v += ITEMS[l.item].value * l.n;
  for (const q of w.quests) if (q.by === s.id) v += q.each * (q.want - q.got);
  for (const b of w.bids) if (b.by === s.id) v += b.price * b.n;
  return v;
}

// What a settler has that is really someone else's.
export function booty(w, s) {
  let v = Object.values(s.eq).reduce((a, id) => a + (id && S.isHot(id) ? ITEMS[id].value : 0), 0);
  for (const bag of [s.inv, ...Object.values(s.chests)]) for (const id in bag) if (S.isHot(id)) v += ITEMS[id].value * bag[id];
  for (const l of w.listings) if (l.by === s.id && S.isHot(l.item)) v += ITEMS[l.item].value * l.n;
  return v;
}

export function dailySecond(w) {
  const today = S.day(w), span = Math.log(D.SHADOW_FULL / D.SHADOW_FROM);
  for (const s of w.settlers) {
    S.reclaim(s);
    // Riches pull at everyone. Stolen goods do from the very first.
    const rich = Math.max(0, Math.min(1, Math.log(Math.max(1, wealth(w, s)) / D.SHADOW_FROM) / span)), loot = booty(w, s), pull = 1 - (1 - rich) * (1 - loot / (loot + D.LOOT_HALF));
    s.shadow += (pull - s.shadow) / (pull > s.shadow ? D.SHADOW_RISE : D.SHADOW_FALL);
    if (s.shadow >= D.OUTCAST) S.castOut(w, s); else if (s.out && w.t - s.out > DAY && s.shadow < D.WELCOME) S.letIn(w, s);
    if (!zoneAt(w, s.x, s.y) && rand(w) < s.shadow * 0.01) stalk(w, s);
  }
  for (const s of w.settlers) if (s.daily?.day !== today) s.daily = { day: today, list: deal(w, s) };
}

// Something catches the scent of whoever has too much.
function stalk(w, s) {
  if (w.animals.length > D.ANIMAL_CAP + 80) return;
  const a = rand(w) * 6.28, x = s.x + Math.cos(a) * 13, y = s.y + Math.sin(a) * 13;
  if (!inside(x, y) || w.ground[at(x, y)] === WATER || w.zone[at(x, y)]) return;
  const k = s.shadow > 0.5 && rand(w) < 0.5 ? 'warg' : 'wolf';
  w.animals.push({ id: w.nextId++, k, x, y, hp: D.ANIMALS[k].hp, dir: 1, until: 0, tx: x, ty: y, foe: s.id, leash: 20, hitAt: 0 });
}

function deal(w, s) {
  const list = [], envied = w.settlers.filter((o) => o !== s && o.shadow > 0.5);
  let dark = Math.floor(s.shadow * 2);
  for (let n = 0; n < D.DAILY; n++) if (rand(w) < s.shadow) dark++;
  for (let n = 0; n < Math.min(4, dark); n++) { const q = darkQuest(w, s, list); if (q) list.push(q); }
  // Those with little are only ever set against someone who has far too much.
  if (!dark && envied.length && rand(w) < 0.25) list.push(defeat(w, s, pick(w, envied)));
  while (list.length < D.DAILY) list.push(honestQuest(w, s, list));
  return list;
}

const amount = (id) => Math.max(1, Math.round(D.DAILY_WORK / ITEMS[id].value));
function honestQuest(w, s, list) {
  const q = (k, more) => ({ k, got: 0, pay: D.DAILY_PAY, ...more });
  const raw = pick(w, Object.keys(RAW).filter((id) => !D.RACES[RAW[id].from] && s.skills[RAW[id].prof] >= RAW[id].req && (!RAW[id].tool || S.power(s, RAW[id].tool))));
  const made = pick(w, Object.keys(RECIPES).filter((id) => s.skills[RECIPES[id].prof] >= RECIPES[id].req && ITEMS[id].value <= D.DAILY_WORK * 1.5));
  // Something they have a chance against: of those who hold towers only the ones they know of.
  const beast = pick(w, ['boar', 'wolf', ...['bear', 'warg'].filter((k) => couldBeat(s, k, 1)), ...new Set(w.towers.filter((c) => c.race && c.master !== s.id && (s.mind || c.seen[s.id]) && couldBeat(s, c.race, 2)).map((c) => c.race))]);
  const all = [q('gather', { id: raw, want: amount(raw) }), q('craft', { id: made, want: amount(made) }), q('give', { want: D.DAILY_WORK }), q('hunt', { id: beast, want: beast === 'boar' ? 2 : 1 })];
  return pick(w, all.filter((o) => !list.some((p) => p.k === o.k)));
}

const defeat = (w, s, o) => {
  if (!o.mind) S.say(w, 'You feel watched.', o.id, 'eye');
  return { k: 'defeat', id: o.id, want: 1, got: 0, dark: true, pay: D.DAILY_PAY };
};
function darkQuest(w, s, list) {
  const pay = D.DAILY_PAY, has = (k) => list.some((q) => q.k === k);
  const others = w.settlers.filter((o) => o !== s && !list.some((q) => q.k === 'defeat' && q.id === o.id));
  const rivals = w.markets.filter((m) => !m.tower && m.id !== s.home && !ruined(m));
  const kinds = [others.length && 'defeat', !has('rob') && 'rob', rivals.length && !has('strip') && 'strip'].filter(Boolean);
  if (!kinds.length) return null;
  const k = pick(w, kinds);
  if (k === 'rob') return { k, want: 80, got: 0, dark: true, pay };
  if (k === 'strip') { const id = pick(w, ['wood', 'stone']); return { k, id, m: pick(w, rivals).id, want: amount(id), got: 0, dark: true, pay }; }
  // Gold sets its eye on gold: the more someone has, the likelier they are to be named.
  let at = between(w, 0, others.reduce((a, o) => a + 0.15 + o.shadow, 0));
  return defeat(w, s, others.find((o) => (at -= 0.15 + o.shadow) <= 0) ?? others[0]);
}

// Whatever a settler does is reported here, and counts towards their quests.
export function did(w, s, k, id, n = 1) {
  for (const q of s.daily?.list ?? []) {
    if (q.got >= q.want || (q.id !== undefined && q.id !== id)) continue;
    if (q.k !== k && !(q.k === 'strip' && k === 'gather' && heightAt(S.market(w, q.m), s.x, s.y) > -LAND)) continue;
    q.got = Math.min(q.want, q.got + n);
    if (q.got < q.want) continue;
    S.mint(w, s, 'daily', q.pay);
    if (!s.mind) S.say(w, `Daily quest done. You earned ${q.pay} coins.`, s.id, `sun check coins:${q.pay}`);
  }
}
