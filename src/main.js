// Ties the world to the page: the clock, the controls, the panel and the save.
import { SIZE, TRADE_RANGE, hideOf, NODES, ITEMS, RECIPES, ANIMALS, BUILDINGS, STAGE, STAGES, SQUARE, HP, DAY } from './sim/data.js';
import { at, dist, marketOf, ruined } from './sim/world.js';
import { baseAt, towerOf } from './sim/towers.js';
import { createWorld, step, act, saveWorld, loadWorld, settler, market, cities, doorOf, welcome, pileSpot, load, room, stock, safe, day, level, marketNear, cannotCraft, canQueue, priceFor, swingTime, craftTime } from './sim/sim.js';
import { makeView, fit, flatten, drawMap } from './ui/draw.js';
import { skin } from './ui/skin.js';
import { title, page, roomsOf, tabsOf, subOf, describe, placing, firstSpot, nextStep, num } from './ui/panels.js';
import { closest, handy } from './ui/aim.js';
import { icon, sign } from './ui/icons.js';
import { row, spoken } from './ui/say.js';
import { partsOf } from './ui/castle.js';
import { TOWER_AT } from './ui/foes.js';
import { portraitOf } from './ui/folk.js';
import { tick, print, newsFor } from './sim/together.js';
import { meet } from './net/link.js';

const KEY = 'vinyarda/1', OLD_KEY = 'market-cross/1' /* the game's first name */, $ = (id) => document.getElementById(id);
const read = () => { try { return localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY); } catch { return null; } };
const write = () => { if (link) return; try { localStorage.setItem(KEY, saveWorld(w)); } catch { /* private window */ } };

const fresh = () => 1 + Math.floor(Math.random() * 9999);   // a land nobody has seen
const FAST = 8;   // times as fast, while you work
let toastAt = 0, walked = '', walkedAt = 0, wish = null;
let link = null, owns = [], heardTo = -1;   // a world shared with others, the commands of yours it has not answered yet, and the last news you got from it
let w, me, hurt = -99, full = false, known = new WeakSet();   // known: the news already shown
const ui = { tab: null, sub: {}, visit: null, slot: null, aim: null, cover: 0, num, sel: null, qty: null, price: null, placing: null, pick: null, speed: 1 };
function start(world, mine = null) { w = world; known = new WeakSet(w.feed.filter((f) => f.t < w.t - 3)); $('feed').replaceChildren(); me = mine ? settler(w, mine) : w.settlers.find((s) => !s.mind); hurt = me.hurtAt; full = load(me) >= room(me); Object.assign(ui, { tab: null, visit: null, slot: null, aim: null, sel: null, qty: null, price: null, placing: null, pick: null, look: null, at: null, want: null, bidN: null, bidPrice: null, ask: undefined, item: null, seed: null, told: w.feed.length ? w.feed.at(-1).t : -1 }); }
if (new URLSearchParams(location.search).has('together')) await goIn();
else { const saved = read(); try { if (!saved) throw 0; start(loadWorld(saved)); } catch { start(createWorld(fresh())); $('intro').hidden = false; } }

// Into the world of the server this page came from.
async function goIn() {
  const NAME = 'vinyarda/name', box = $('together'), field = $('together-name');
  let called = ''; try { called = localStorage.getItem(NAME) ?? ''; } catch { /* private window */ }
  const enter = (name) => meet({ name, onLost: (why, over) => { toast(why); if (over) $('toast').dataset.stay = ''; }, onWorld: ({ id, text }) => {
    const world = loadWorld(text);
    if (!w) return start(world, id);
    w = world; me = settler(w, id); known = new WeakSet(w.feed.filter((f) => f.t <= heardTo)); owns = []; ui.visit = null; wish = null; walked = '';   // after a break: the page stays as it was
  } });
  field.value = called;
  for (let why = ''; !link;) {
    if (why || !called) {
      box.hidden = false; if (why) $('together-text').textContent = why; field.focus();
      await new Promise((yes) => { box.querySelector('form').onsubmit = (e) => { e.preventDefault(); yes(); }; });
      called = field.value.trim(); try { localStorage.setItem(NAME, called); $('intro').hidden = false; } catch { /* asked again next time */ }
    }
    try { link = await enter(called); } catch (e) { why = e.final || !(e instanceof TypeError) ? e.message : 'The server does not answer.'; $('intro').hidden = true; }
  }
  box.hidden = true; document.body.classList.add('shared');
}

skin();
for (const e of document.querySelectorAll('[data-pic]')) e.innerHTML = row(e.dataset.pic, e.closest('#how') ? (innerWidth < 600 ? 27 : 38) : 30);
const V = makeView($('world')), mini = $('mini');
new ResizeObserver(() => fit(V)).observe($('world'));
fit(V);

// The world in depth is fetched on its own. Where it cannot be shown, or is not wanted, the flat one stays.
const VIEW = 'vinyarda/view', viewKept = () => { try { return localStorage.getItem(VIEW); } catch { return null; } }, keepView = (v) => { try { localStorage.setItem(VIEW, v); } catch { /* private window */ } };
let deep = null, broke = 0;
async function raiseView(on, asked = true) {
  const known = !asked && viewKept() === 'none'; keepView(on ? 'deep' : 'flat');   // a device that cannot is told so once, and again only when asked
  if (on && !deep) {
    V.draw = () => {};   // no flat picture that is gone in a moment
    try { const { raise } = await import('./ui3d/view.js'); deep = raise(V); } catch (e) { console.warn('No view in depth here:', e.message); flatten(V); keepView('none'); if (!known) toast('This device cannot show the world in 3D. Here is the flat view.'); }
  } else if (!on && deep) { deep.lower(); deep = null; flatten(V); V.pull = 1; }
  ui.deep = !!deep; for (const id of ['face', 'doll']) if ($(id)) $(id).shown = null;
  refresh(true);
}
function draw(t, dt) {
  if (V.tired && deep && !draw.told) { draw.told = true; toast('This is hard work for your device. The flat view is in the menu.'); }
  try { V.draw(V, w, me, ui, t, dt); } catch (e) {   // never a black screen
    if (!deep) throw e; const { lost } = deep; if (!lost) console.error(e); deep.lower(); deep = null; ui.deep = false; flatten(V);
    if (lost && broke++ < 3) setTimeout(() => { if (!deep && viewKept() !== 'flat') raiseView(true, false); }, 500);   // phones take the graphics away from a game in the background, and give them back
  }
}

// ---------------------------------------------------------------- commands

const SHUT = '<button class="dismiss" data-dismiss aria-label="Dismiss">✕</button>';
function toast(text) { $('toast').innerHTML = spoken(text) + SHUT; $('toast').hidden = false; toastAt = performance.now(); }
// In a shared world the answer comes a moment later, so what depends on it waits for it as `then`.
function send(name, args = {}, then = null) {
  if (link) { link.send(name, args); owns.push({ name, then }); walked = ''; wish = null; return true; }
  const why = act(w, me.id, name, args); if (why) toast(why); else then?.(); refresh(true); return !why;
}
function answered(why) {
  const o = owns.shift(); if (!o) return;
  if (o.name === 'walk' || o.name === 'stop') { if (ui.visit && !owns.length) ui.visit = null; return; }
  if (why) { toast(why); ui.visit = null; } else { if (ui.visit) ui.visit.task = me.task; o.then?.(); }
  refresh(true);
}
// Steering says where to go many times a second. Over the network, only as often as it matters.
function walk(dx, dy) {
  if (!link) return void act(w, me.id, dx || dy ? 'walk' : 'stop', { dx, dy });
  const way = `${dx.toFixed(1)} ${dy.toFixed(1)}`, now = performance.now(), stopping = !dx && !dy;
  if (stopping ? !walked && !wish : way === walked && now - walkedAt < 600) return;
  if (!stopping && now - walkedAt < 90) { wish = [dx, dy]; return; }
  wish = null; const name = stopping ? 'stop' : 'walk';
  link.send(name, stopping ? {} : { dx, dy }); owns.push({ name }); walked = stopping ? '' : way; walkedAt = now;
}

// The panel is shut until something is tapped. What belongs to a place stays open only as long as you are near: at its
// market, at your own door, or beside the treasure you look at.
const by = () => marketNear(w, me), inYard = (c) => !!c && dist(c, me) <= TRADE_RANGE, HERE = { market: by, quests: by, city: by, build: by, tower: () => inYard(towerOf(w, me)), pile: () => beside(settler(w, ui.look), ui.at, 3.4) };
function open(tab, sub) {
  ui.tab = tab; if (sub) ui.sub[tab] = sub;
  ui.visit = ui.pick = ui.sel = ui.slot = ui.den = null; $('panel').hidden = false; $('panel').className = tab === 'craft' ? 'wide' : ''; $('page').scrollTop = 0; refresh(true);
}
function close() { ui.tab = null; ui.cover = 0; $('panel').hidden = true; }
const toggle = (tab, sub) => (ui.tab === tab && (!sub || subOf(ui) === sub) ? close() : open(tab, sub));
function visit(m, k) {
  const [dx, dy] = SQUARE[k].at;
  if (marketNear(w, me) === m) { if (doorOf(w, me) !== m.id && dist(me, { x: m.x + dx, y: m.y + dy }) > 1.6) send('go', { x: m.x + dx, y: m.y + dy }); return open(k); }
  if (send('go', { x: m.x + dx, y: m.y + dy })) ui.visit = { near: () => marketNear(w, me) === m, then: () => open(k), task: me.task };
}
// Into the yard of your tower, to look at one of its levels or at whatever comes first.
function toTower(c, den = null) {
  const then = () => { open('tower'); if (den !== null) { ui.den = den; refresh(true); } };
  if (inYard(c)) return then();
  if (send('go', { x: c.x, y: c.y + 1.3 })) ui.visit = { near: () => inYard(c), then, task: me.task };
}
// A tower that has just become yours shows how far its zone reaches first, and then its page. A ruin has none to show.
let won = 0;
const welcomeHome = () => { const c = towerOf(w, me); if (c.level) won = performance.now() + 1000; else toTower(c); };
// To the door of your house, where your treasure comes first, or of your tower.
function goHome(b, id = b.market, tab = 'pile') {
  const then = () => (tab === 'pile' ? visitPile(me, id) : open(tab));
  if (doorOf(w, me) === id) return then();
  if (send('go', { x: b.x, y: b.y + 1.3 })) ui.visit = { near: () => doorOf(w, me) === id, then, task: me.task };
}
// From one page about a place to another. If it cannot be used from where you stand, you walk there first.
function enter(k) {
  const { m } = roomsOf(w, me, ui), c = towerOf(w, me);
  if (k === 'pile') visitPile(me, m.id); else if (k === 'tower') toTower(c); else if (marketNear(w, me) === m) open(k); else if (m.tower) goHome(c, m.id, k); else visit(m, k);
}
// A treasure is used where it lies, yours and everyone else's. Yours also from the market, and from your door.
const beside = (s, m, r = 1.9) => (s === me && marketNear(w, me)?.id === m) || (!!s?.piles[m] && dist(me, s.piles[m]) < r);
function visitPile(s, m) {
  const then = () => { Object.assign(ui, { look: s.id, at: m, want: null, bidN: null, bidPrice: null }); open('pile'); }, p = s.piles[m];
  if (beside(s, m)) return then();
  if (send('go', { x: Math.min(SIZE - 0.5, p.x + 1.1), y: p.y + 0.1 })) ui.visit = { near: () => beside(s, m, 1.5), then, task: me.task };
}

// Starting over. Time stands still while the question is open.
const chosen = () => (ui.tab === 'menu' && ui.seed >= 1 && Math.floor(ui.seed) !== w.seed ? Math.floor(ui.seed) : null);
function askReset() {
  const houses = w.buildings.filter((b) => b.owner === me.id).length, c = towerOf(w, me);
  $('reset-text').innerHTML = `${row(`sun:${day(w)} star:${level(me)} coins:${num(me.coins)}${houses ? ` house:${houses}` : ''}${c ? ` stage${c.level}` : ''} arrow cross`, 32)}`;
  $('reset-text').setAttribute('aria-label', `You are on day ${day(w)}, at level ${level(me)}, with ${num(me.coins)} coins${houses ? ` and ${houses === 1 ? 'a house' : `${houses} houses`}` : ''}${c ? `, and you hold ${c.name}` : ''}. All of it will be gone for good, and so will this world.`);
  set('reset-seed', chosen() ? `Land ${chosen()}` : 'New land');
  $('reset').hidden = false; $('reset-no').focus();
}
function restart(seed) {
  start(createWorld(seed)); write(); close();
  keys.clear(); press = null; stick.id = null; owed = 0; pace(1);
  $('reset').hidden = true; toast('A new beginning.');
}
function pace(n) { ui.speed = n; refresh(true); }

const field = (v) => (typeof v === 'string' && v[0] === '#' ? Number($(v.slice(1))?.value) : v);
let felt = -1e9;   // when a button beside the thumb was last pressed
let onMap = false;   // whether the last press began on the map: a page that it opens under the finger is not pressed by it
addEventListener('pointerdown', (e) => { onMap = e.target === V.canvas; }, true);
document.addEventListener('click', (e) => {
  if (e.detail && onMap) return;
  if (e.detail && performance.now() - felt < 700) return void (felt = -1e9);   // that press was already dealt with
  if (e.target.closest('#feed p')) return void e.target.closest('#feed p').remove();
  if (e.target.closest('#toast')) { $('toast').hidden = true; toastAt = 0; return; }
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('dismiss' in d) { me.hush = nextStep(w, me)?.text; return void refresh(true); }   // the hint
  if (d.do) {
    const args = Object.fromEntries(Object.entries(JSON.parse(d.args)).map(([k, v]) => [k, field(v)]));
    if (send(d.do, args, ['claim', 'hire'].includes(d.do) ? welcomeHome : null)) { if (['give', 'sell', 'list', 'stow', 'fetch'].includes(d.do)) ui.qty = ui.price = null; if (d.do === 'equip' || d.do === 'unequip') ui.sel = null; if (['attack', 'hunt', 'open'].includes(d.do)) ui.pick = null; }
    if (d.do === 'go') close();
    refresh(true);
  } else if (d.open) toggle(d.open, d.sub);
  else if (d.go) enter(d.go);
  else if ('gifts' in d) { ui.pick.gifts = !ui.pick.gifts; refresh(true); }
  else if (d.tab) { ui.sub[ui.tab] = d.tab; ui.sel = ui.slot = null; $('page').scrollTop = 0; refresh(true); }
  else if ('fast' in d) pace(ui.speed > 1 ? 1 : FAST);
  else if (b.id === 'act') action();
  else if (d.quick) help(+d.quick);
  else if (d.den) { ui.den = ui.tab === 'pile' && ui.den === +d.den ? -1 : +d.den; refresh(true); }
  else if (d.slot) { ui.slot = ui.slot === d.slot ? null : d.slot; refresh(true); $('fits')?.scrollIntoView({ block: 'nearest' }); }
  else if (d.make) { ui.item = d.make; open('craft'); ui.item = d.make; refresh(true); ($(`n-${d.make}`) ?? document.querySelector('.adds .hit'))?.scrollIntoView({ block: 'center', inline: 'center' }); }
  else if (b.id === 'shut') close();
  else if (d.sel) { ui.sel = ui.sel === d.sel ? null : d.sel; ui.qty = ui.price = null; refresh(true); }
  else if (d.place) {
    if (d.place === 'yes') { const p = ui.placing; if (send(p.k === 'pile' ? 'pile' : 'build', p)) ui.placing = null; }
    else if (d.place === 'no') ui.placing = null;
    else if (d.place === 'pile') { ui.placing = { k: 'pile', m: ui.at, ...me.piles[ui.at] }; close(); }
    else { ui.placing = firstSpot(w, me, d.place); close(); toast('Tap the map to choose a spot.'); }
    refresh(true);
  } else if (d.craft) {   // a tap on the tree makes it, and the parts it needs
    ui.item = d.craft;
    send('queue', { id: d.craft, n: 1 });
  }
  else if (d.step) { const e = $(d.for); e.value = Math.max(+e.min, Math.min(+e.max, Math.round((+e.value + +d.step) * 10) / 10)); e.dispatchEvent(new Event('input', { bubbles: true })); refresh(true); }
  else if ('choose' in d) { ui.choosing = !ui.choosing; refresh(true); }
  else if (d.askFor) { ui.ask = { ...ui.ask, id: d.askFor, each: '' }; ui.choosing = false; refresh(true); }
  else if (d.want) { ui.want = d.want; ui.bidN = ui.bidPrice = null; refresh(true); }
  else if (d.ask) { ui.ask = { id: d.ask, n: +d.n, each: '' }; open('quests', 'post'); $('ask-each')?.scrollIntoView({ block: 'center' }); }
  else if (b.id === 'reset-button') askReset();
  else if (b.id === 'reset-new') { let n = chosen(); while (!n || n === w.seed) n = fresh(); restart(n); }
  else if (b.id === 'reset-same') restart(w.seed);
  else if (b.id === 'reset-no') $('reset').hidden = true;
  else if (b.id === 'help') $('intro').hidden = false;
  else if (b.id === 'depth') raiseView(!deep);
  else if (b.id === 'begin') $('intro').hidden = true;
});
document.addEventListener('input', (e) => {
  const { id, value } = e.target;
  if (id === 'qty') ui.qty = Math.floor(+value) || null;
  else if (id === 'price') ui.price = +value || null;
  else if (id === 'bid-n') ui.bidN = Math.floor(+value) || null;
  else if (id === 'bid-price') ui.bidPrice = +value || null;
  else if (id === 'seed') ui.seed = +value || null;
  else if (id === 'ask-n') ui.ask.n = Math.max(1, Math.floor(+value) || 1);
  else if (id === 'ask-each') ui.ask.each = +value || '';
  // The panel is not redrawn while a field is in use, so keep its sum right by hand.
  if ($('bid-sum')) set('bid-sum', num(+$('bid-n').value * +$('bid-price').value));
  if ($('sell-sum')) set('sell-sum', num(priceFor(me, ui.sel) * $('qty').value));
  if ($('ask-sum')) set('ask-sum', num(+$('ask-n').value * +$('ask-each').value));
});

// ---------------------------------------------------------------- the map

function tap(px, py) {
  if (ui.placing) {
    const p = V.toWorld(px, py);
    const at = { x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 0.5 }, now = me.piles[ui.placing.m], free = ui.placing.k === 'pile' && pileSpot(w, me, market(w, ui.placing.m), at);
    Object.assign(ui.placing, free && dist(free, at) < 2.3 && dist(free, now) > 0 ? free : at);   // a pile slides to free ground close by
    return refresh(true);
  }
  ui.pick = ui.visit = null;
  close();
  const near = (list, r, up = 0.4) => { let best = null, top = r; for (const o of list) { const d = V.miss(px, py, o.x, o.y, up); if (d < top) { top = d; best = o; } } return best; };
  const other = near(w.settlers.filter((s) => s !== me), 0.6), drop = near(w.drops, 0.7, 0.1), bulk = { orc: 1.3, bear: 1.3, warg: 1.4, troll: 2, dragon: 3 };
  let beast = null, close1 = 0.8;   // the larger they are, the easier to hit
  for (const a of w.animals) { const z = bulk[a.k] ?? 1, d = V.miss(px, py, a.x, a.y, a.dead ? 0.1 : 0.2 * z * z) / z; if (d < close1) { close1 = d; beast = a; } }
  if (beast?.camp && !beast.dead) { ui.pick = { k: 'folk', id: beast.id }; return refresh(true); }
  // On a square its buildings come before people, who crowd round them and cannot be fought there.
  let hall = null, front = Infinity;
  for (const m of cities(w)) for (const [k, o] of Object.entries(SQUARE)) if (k !== 'market') { const d = V.onto(px, py, k, m.x + o.x, m.y + o.y); if (d !== null && d < front) { front = d; hall = [m, k]; } }
  if (hall) return visit(...hall);
  const pile = near(w.settlers.flatMap((s) => Object.entries(s.piles).map(([m, o]) => ({ s, m: +m, x: o.x, y: o.y }))), 0.75, 0.15);
  if (pile) return visitPile(pile.s, pile.m);
  if (beast) return send('hunt', { id: beast.id });
  if (drop) return send('loot', { id: drop.id });
  const on = (c, k, x, y) => V.onto(px, py, k, c.x + x, c.y + y) !== null, part = (c) => (on(c, 'tower', 0, TOWER_AT) ? 'tower' : partsOf(c.level).find((o) => ['stall', 'barracks', 'keep'].includes(o.k) && on(c, o.k, o.x, o.y))?.k), lair = near(w.towers, 1.3, 0.3) ?? w.towers.find(part);
  if (lair?.master === me.id) { const p = part(lair), m = baseAt(w, lair); return p === 'stall' && m && !ruined(m) ? goHome(lair, m.id, 'market') : toTower(lair, { barracks: STAGE.barracks - 1, keep: STAGE.keep - 1 }[p]); }
  if (lair) { ui.pick = { k: 'lair', id: lair.id }; return refresh(true); }
  const off = (o) => (o ? V.miss(px, py, o.x, o.y, 0.4) : 99);   // whoever is closest to the finger
  if (off(me) < 0.5 && off(me) <= off(other)) return open('me', 'gear');
  if (other) { ui.pick = { k: 'settler', id: other.id }; return refresh(true); }
  const m = near(cities(w), 1.9, 0.6);
  if (m) return visit(m, 'market');
  const i = V.node(px, py, w), p = V.toWorld(px, py);
  if (i >= 0) return send('gather', { i });
  const b = near(w.buildings, 1.1, 0.6);
  if (b?.owner === me.id && marketOf(w, b.x, b.y)?.id === b.market) return goHome(b);
  if (b) { ui.pick = { k: 'building', id: b.id }; return refresh(true); }
  send('go', { x: Math.max(0.5, Math.min(SIZE - 0.5, p.x)), y: Math.max(0.5, Math.min(SIZE - 0.5, p.y)) });
}

let press = null;
const spot = (e) => { const r = V.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const zoom = (k) => { V.zoom = Math.max(deep ? 0.6 : 0.5, Math.min(deep ? 2.4 : 1.8, V.zoom * k)); };
// One finger walks and taps. Two of them pull the world closer, or turn it once they twist far enough.
const fingers = new Map(), gap = () => { const [a, b] = [...fingers.values()]; return { l: Math.hypot(b[0] - a[0], b[1] - a[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
let pinch = null, drag = null;
const part = (a) => a - Math.round(a / 6.28319) * 6.28319;   // the short way round
const north = () => { if (V.yaw && Math.abs(part(V.yaw)) < 0.16) { V.yaw = part(V.yaw); V.turnTo = 0; } };   // close to north is north
function turn(by) { if (deep) V.turnTo = Math.round(((V.turnTo ?? V.yaw) + by) / 0.7854) * 0.7854; }
V.canvas.addEventListener('pointerdown', (e) => {
  V.canvas.setPointerCapture(e.pointerId); const [x, y] = spot(e); document.activeElement?.blur?.();
  if (e.pointerType === 'mouse' && e.button) { drag = { x, id: e.pointerId }; return; }   // the other buttons turn the world
  fingers.set(e.pointerId, [x, y]);
  if (fingers.size > 1) { if (press?.held) send('stop'); press = null; pinch = { ...gap(), zoom: V.zoom, yaw: V.yaw, twisted: false }; return; }
  press = { x, y, t: performance.now(), held: false };
});
V.canvas.addEventListener('pointermove', (e) => {
  const [x, y] = spot(e);
  if (drag?.id === e.pointerId && deep) { V.turnTo = null; V.yaw -= (x - drag.x) * 0.006; drag.x = x; return; }
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, [x, y]);
  if (press) [press.x, press.y] = [x, y];
  if (!pinch || fingers.size < 2) return;
  const g = gap(), by = part(g.a - pinch.a); V.zoom = pinch.zoom; zoom(g.l / Math.max(30, pinch.l));
  if (!pinch.twisted && Math.abs(by) > 0.2) { pinch.twisted = true; pinch.yaw = V.yaw + by; }
  if (pinch.twisted && deep) { V.turnTo = null; V.yaw = pinch.yaw - by; }
});
function lift(e, done) {
  if (drag?.id === e.pointerId) { drag = null; return north(); }
  if (!fingers.delete(e.pointerId)) return;
  if (pinch) { if (fingers.size < 2) { if (pinch.twisted) north(); pinch = null; } return; }
  if (press && done && !press.held) tap(press.x, press.y); else if (press?.held) send('stop'); press = null;
}
V.canvas.addEventListener('pointerup', (e) => lift(e, true));
V.canvas.addEventListener('pointercancel', (e) => lift(e, false));
V.canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.001)); }, { passive: false });

const keys = new Set(), WAY = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0] };
const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (!$('reset').hidden) { if (k === 'escape') $('reset').hidden = true; return; }
  if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (WAY[k]) { e.preventDefault(); if (!e.repeat) { keys.add(k); still = false; steer(); } }
  else if (k === 'e') { if (!e.repeat) action(); }
  else if (k === 'q' || k === 'r') turn(k === 'q' ? -0.7854 : 0.7854);
  else if (/^[123]$/.test(k)) { if (!e.repeat) help(k - 1); }
  else if ({ g: 1, b: 1, m: 1, c: 1 }[k]) toggle(...{ g: ['me', 'gear'], b: ['me', 'bag'], m: ['world'], c: ['craft'] }[k]);
  else if (k === 'escape') { ui.placing = null; ui.pick = null; close(); $('intro').hidden = true; refresh(true); }
});
addEventListener('keyup', (e) => { if (keys.delete(e.key.toLowerCase())) steer(); });
addEventListener('blur', () => { if (keys.size) { keys.clear(); steer(); } });

// The stick. Its knob follows the finger, and only the direction counts.
const stick = { id: null, dx: 0, dy: 0 }, REACH = 40;
let still = false;   // the action button was pressed on the way: walk on only once steered anew
function lean(e) {
  const r = $('stick').getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, l = Math.hypot(dx, dy), k = Math.min(1, REACH / (l || 1));
  const now = l < 9 ? [0, 0] : [dx / l, dy / l];
  $('knob').style.translate = `${dx * k}px ${dy * k}px`;
  if (still && Math.hypot(now[0] - stick.from[0], now[1] - stick.from[1]) > 0.5) still = false;
  [stick.dx, stick.dy] = now;
  if (!still) steer();
}
function letGo(e) { if (e.pointerId !== stick.id) return; stick.id = null; stick.dx = stick.dy = 0; still = false; $('knob').style.translate = ''; $('stick').classList.remove('on'); steer(); }
$('stick').addEventListener('pointerdown', (e) => { if (stick.id !== null) return; $('stick').setPointerCapture(e.pointerId); stick.id = e.pointerId; stick.from = [0, 0]; still = false; $('stick').classList.add('on'); document.activeElement?.blur?.(); lean(e); });
// With a finger on the stick, a second one makes no click, so then these buttons act on touch.
for (const b of $('pad').children) b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || stick.id === null) return; felt = -1e9; b.click(); felt = performance.now(); });
$('stick').addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) lean(e); });
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) $('stick').addEventListener(k, letGo);
const steering = () => !still && (keys.size > 0 || stick.dx !== 0 || stick.dy !== 0);
function steer() {
  let { dx, dy } = stick;
  for (const k of keys) { dx += WAY[k][0]; dy += WAY[k][1]; }
  const c = Math.cos(V.yaw), s = Math.sin(V.yaw); [dx, dy] = [dx * c + dy * s, dy * c - dx * s]; steer.yaw = V.yaw;   // away from you stays away, however the world is turned
  if (dx || dy) walk(dx, dy); else if (link || me.task?.k === 'walk') walk(0, 0);
}

// The red button does whatever is right for the closest thing, the small ones whatever else makes sense here.
function action() {
  if (ui.placing) return;
  const o = closest(w, me);
  if (!o) return toast('Nothing is close enough. Walk up to something.');
  still = true; stick.from = [stick.dx, stick.dy];
  if (o.own) return toTower(towerOf(w, me));
  if (o.pick) { close(); ui.pick = o.pick; if (me.task?.k === 'walk') send('stop'); return refresh(true); }
  if (o.home) { if (me.task?.k === 'walk') send('stop'); return visitPile(me, doorOf(w, me)); }
  if (o.visit) return visit(...o.visit);
  if (o.pile) return visitPile(...o.pile);
  close(); ui.pick = null;
  const T = me.task, [name, a] = o.send;   // already at it
  if (T && ((name === 'gather' && T.k === 'gather' && T.i === a.i) || (['fight', 'skin'].includes(T.k) && T.id === a.id && name !== 'loot'))) return refresh(true);
  send(name, a);
}

// Each small button keeps its place for as long as it is there, and one that has only just changed does not take a press.
const quick = [null, null, null], keyOf = (o) => `${o.verb} ${o.icon} ${o.quest ?? ''}`;
function suggest() {
  const list = ui.tab || ui.placing ? [] : handy(w, me, ui.aim), stay = quick.map((o) => o && list.find((n) => keyOf(n) === keyOf(o))), fresh = list.filter((o) => !stay.includes(o));
  quick.forEach((old, k) => {
    const o = quick[k] = stay[k] ?? fresh.shift() ?? null, b = document.querySelector(`[data-quick="${k}"]`), look = o ? `${keyOf(o)} ${o.n}` : '';
    if (o && old && keyOf(o) !== keyOf(old)) b.since = performance.now();
    if (b.dataset.v === look) return;
    b.dataset.v = look; b.hidden = !o;
    if (o) { b.innerHTML = `${sign(o.icon, 32)}<b>${o.verb}</b>${o.n > 1 ? `<i>${o.n > 99 ? '99+' : o.n}</i>` : ''}<kbd>${k + 1}</kbd>`; b.setAttribute('aria-label', `${o.verb}${o.n > 1 ? ` ${o.n}` : ''} ${ITEMS[o.icon] ? low(o.icon) : ''}`.trim()); }
  });
}
function help(k) {
  const o = quick[k];
  if (!o || performance.now() - (document.querySelector(`[data-quick="${k}"]`).since ?? -1e9) < 300) return;
  if (o.pile) return visitPile(...o.pile);
  send(o.send[0], o.send[1], o.send[0] === 'claim' ? welcomeHome : null);
  refresh(true);
}

// ---------------------------------------------------------------- the words around the map

const low = (id) => ITEMS[id].name.toLowerCase(), more = (n) => (n > 1 ? `, ${n} to go` : '');
// What you are at: a picture, what else to show, how far along it is, whether time may run faster for it, and the words.
const DOING = {
  gather(T) { const n = NODES[w.kind[T.i]]; if (!n) return null; const id = n.gives; return { say: `${n.water ? 'Fishing for' : 'Gathering'} ${low(id)}`, text: `${n.water ? 'Fishing for' : 'Gathering'} ${low(id)}, ${w.left[T.i]} left here`, icon: id, pics: id === 'pike' ? `bait:${stock(me, null, 'bait')}` : '', f: me.moving ? 0 : T.t / swingTime(me, id), fast: true }; },
  skin: (T) => ({ say: 'Skinning', text: 'Skinning', icon: hideOf(w.animals.find((a) => a.id === T.id)), f: T.t / swingTime(me, hideOf(w.animals.find((a) => a.id === T.id))), fast: true }),
  craft(T) { const rest = me.queue.filter((q) => q.id !== T.id).slice(0, 4); return { say: `Making ${low(T.id)}`, text: `Making ${low(T.id)}${more(T.n)}`, icon: T.id, n: T.n, pics: rest.map((q) => q.id).join(' '), f: T.t / craftTime(me, T.id), fast: true, queue: true }; },
  haul: (T) => homewards(T, market(w, T.m)?.name),
  // Any other walk into a city with a full bag is a way home too.
  go: (T) => (load(me) >= room(me) && marketOf(w, T.x, T.y) && welcome(me, marketOf(w, T.x, T.y)) ? homewards(T, marketOf(w, T.x, T.y).name) : null),
  fight(T) { const a = T.prey && w.animals.find((o) => o.id === T.id); const what = ANIMALS[a?.k ?? 'deer'].name.toLowerCase(), who = !T.prey && settler(w, T.id).name; return { say: who ? `Fighting ${who}` : `Hunting ${what}`, text: who ? `Fighting ${who}` : `Hunting a ${what}`, icon: 'swords', pics: T.prey ? a?.k ?? 'deer' : 'person' }; },
  raise(T) { const s = STAGES[(towerOf(w, me)?.level ?? 0) + 1]; return s ? { say: 'Building', text: `Building your tower up: ${s.name.toLowerCase()}`, icon: `stage${STAGES.indexOf(s)}`, f: me.moving ? 0 : T.t / s.time, fast: true } : null; },
  build: (T) => ({ say: 'Building', text: `Building a ${BUILDINGS[T.b].name.toLowerCase()}`, icon: T.b === 'house' ? 'house' : 'castle', f: me.moving ? 0 : T.t / BUILDINGS[T.b].time }),
  open: () => ({ say: 'Opening the chest', text: 'Opening the chest', icon: 'chest' }), loot: () => ({ say: 'Fetching a bag', text: 'Fetching a dropped bag', icon: 'sack' }), steal: (T) => ({ say: 'Stealing', text: T.m ? 'Reaching into a treasure' : 'Reaching into a bag', icon: 'hand' }),
};
const homewards = (T, name) => ({ say: 'Taking it home', text: `Your bag is full. Taking it to ${name}`, icon: 'satchel', pics: `arrow chest boot:${Math.round(dist(me, T))}`, fast: true });
function doing() {
  const now = DOING[me.task?.k]?.(me.task);
  if (now) return now;
  if (me.paving) return { say: 'Laying road', text: 'Laying road as you walk', icon: 'road', pics: `block:${stock(me, null, 'block')} plank:${stock(me, null, 'plank')}` };
  return me.queue.length && !me.task ? { text: cannotCraft(w, me, me.queue[0].id) ?? '', icon: me.queue[0].id, why: true, queue: true } : null;
}
// News: at most three at a time, for a few seconds each, whatever the speed of the world. A tap sends one away.
const LINGER = 6000, reading = (e) => !$('tip').hidden && e.contains(tipOf);
function heard() {
  const box = $('feed'), now = performance.now();
  for (const f of w.feed) if (!known.has(f)) {
    known.add(f); heardTo = Math.max(heardTo, f.t);
    const text = link ? newsFor(w, me, f) : f.text; if (text === null) continue;
    [...box.children].find((p) => p.text === text)?.remove();   // the same again: only the latest
    const p = document.createElement('p');
    p.innerHTML = spoken(text, f.pic || undefined) + SHUT; p.className = f.who === me.id ? 'mine' : ''; p.text = text; p.at = p.born = now;
    box.append(p); if (box.children.length > 3) box.firstChild.remove();
  }
  for (const p of [...box.children]) {
    if (reading(p) && now - p.born < LINGER * 2) p.at = Math.max(p.at, now - LINGER + 1500);
    p.classList.toggle('off', now - p.at > LINGER - 500);
    if (now - p.at > LINGER) p.remove();
  }
}
// Something drawn only when it has changed.
const show = (id, key, html) => { const e = $(id); if (e.dataset.v !== key) { e.dataset.v = key; e.innerHTML = html(); } return e; };
const set = (id, text) => { const e = $(id); if (e.textContent !== text) e.textContent = text; };
let last = '', held = false, card = '';
addEventListener('pointerdown', (e) => { held = !!e.target.closest?.('#panel, #card'); }, true);
addEventListener('pointerup', () => { setTimeout(() => { held = false; }, 60); }, true);
addEventListener('pointercancel', () => { held = false; }, true);

function refresh(now = false) {
  set('level', String(level(me))); set('coins', num(me.coins)); set('load', `${load(me)}/${room(me)}`);
  const night = (w.t % DAY) / DAY > 0.73 && (w.t % DAY) / DAY < 0.95; set('date', day(w)); show('sky', String(night), () => sign(night ? 'moon' : 'sun', 22)); $('day').setAttribute('aria-label', `Day ${day(w)}${night ? ', night' : ''}`);
  $('bag-button').classList.toggle('full', load(me) >= room(me));
  $('hp').style.width = `${(me.hp / HP) * 100}%`; $('hp').parentElement.setAttribute('aria-label', `Health ${Math.round(me.hp)} of ${HP}`);
  const here = marketOf(w, me.x, me.y), old = here ? null : marketNear(w, me, 7), calm = safe(w, me);
  const mark = calm ? 'shield' : here?.tower ? 'tower' : old && ruined(old) ? 'ruin' : 'swords';
  show('where', mark, () => sign(mark, 20)).setAttribute('aria-label', `${here ? here.name : old && ruined(old) ? `Ruins of ${old.name}` : 'The wild'}, ${calm ? 'you are safe here' : here?.tower ? 'no beast comes here, but settlers can fight' : here ? 'you are cast out, and anyone may strike you' : 'nobody is safe here'}`);
  // What you are at, with a button to make time run faster while you work or carry a full bag home.
  const at = doing();
  $('work').hidden = !at?.text;
  if (at?.text) {
    show('work-icon', at.icon, () => icon(at.icon, 36)).setAttribute('aria-label', at.text);
    show('doing', `${at.say ?? ''} ${at.n ?? ''} ${at.pics ?? ''} ${at.why ? at.text : ''}`, () => `${at.say ? `<b class="say">${at.say}</b>` : ''}${at.n > 1 ? `<b>×${at.n}</b>` : ''}${at.why ? spoken(at.text) : row(at.pics ?? '', 24)}`);
    $('work-bar').style.width = `${Math.min(1, at.f ?? 0) * 100}%`;
    $('faster').hidden = !at.fast; $('faster').setAttribute('aria-pressed', ui.speed > 1); $('faster').setAttribute('aria-label', ui.speed > 1 ? 'Slow down' : 'Speed up'); set('pace', ui.speed > 1 ? 'Slow down' : 'Speed up'); $('drop-queue').hidden = !at.queue;
  }
  ui.aim = ui.placing || ui.tab ? null : closest(w, me);
  const o = ui.aim ?? (ui.tab ? closest(w, me) : null), badge = o?.badge, sight = o ? `${o.verb} ${o.icon} ${o.n ?? ''} ${badge} ${!!o.off}` : '';
  if ($('act').dataset.v !== sight) { $('act').dataset.v = sight; $('act-icon').innerHTML = sign(o?.icon ?? 'hand', 46) + (o?.n > 1 ? `<i>${o.n}</i>` : ''); set('act-verb', o?.verb ?? ''); $('act-badge').innerHTML = badge ? sign(badge, 24) : ''; $('act-badge').hidden = !badge; $('act').classList.toggle('none', !o || !!o.off); $('act').setAttribute('aria-label', o ? `${o.verb}${o.quest ? ` ${o.n} ${low(o.icon)}` : ITEMS[o.badge] ? ` ${low(o.badge)}` : ANIMALS[o.badge] ? ` a ${ANIMALS[o.badge].name.toLowerCase()}` : ''}${o.off ? '. You lack the tool or the skill' : ''}` : 'Nothing close'); }
  $('craft-button').classList.toggle('can', Object.keys(RECIPES).some((id) => canQueue(w, me, id) > 0));
  suggest();
  drawFace();
  heard();
  if (ui.visit?.near()) ui.visit.then();
  else if (ui.visit && !owns.length && me.task !== ui.visit.task) ui.visit = null;
  if (HERE[ui.tab] && !HERE[ui.tab]()) close();
  const step = ui.tab || ui.placing ? null : nextStep(w, me), hint = step && step.text !== me.hush ? step.html + SHUT : '';   // one you dismissed stays away
  show('hint', hint, () => hint).hidden = !hint;
  const p = ui.placing ? placing(w, me, ui.placing) : ui.pick && describe(w, me, ui.pick), html = p ? `${p.title ? `<b>${p.title}</b>` : ''}<p class="facts">${p.facts}</p>${p.action ?? ''}` : '';
  if (html !== card && !(held && !now)) { card = html; $('card').innerHTML = html; $('card').hidden = !html; }
  const things = me.queue.length; $('craft-button').dataset.n = things;
  const waiting = String(w.bids.filter((b) => b.to === me.id).length), bag = $('bag-button');
  if (bag.dataset.n !== waiting) { bag.dataset.n = waiting; bag.setAttribute('aria-label', waiting === '0' ? 'Your bag' : `Your bag, ${waiting} offers waiting`); }
  if (!ui.tab) return;
  ui.cover = innerWidth < 760 ? $('panel').offsetHeight : 0;   // how much of the map the page hides
  // Leave the panel alone while someone is typing in it or pressing on it.
  if (!now && (held || ($('page').contains(document.activeElement) && typing()))) return;
  // The pages of a place, or else the parts of this page, stand in the bar. If there are both, the parts come below it.
  const h = title(w, me, ui), all = roomsOf(w, me, ui)?.tabs, parts = tabsOf(ui), sub = subOf(ui), tall = all ?? parts;
  const list = (o, key, at, size) => Object.entries(o ?? {}).map(([k, [n, s, count]]) => `<button data-${key}="${k}" aria-pressed="${k === at}">${sign(s, size)}<span>${n}</span>${count ? `<i>${count}</i>` : ''}</button>`).join('');
  const top = all ? list(all, 'go', ui.tab, 26) : list(parts, 'tab', sub, 26), below = all ? list(parts, 'tab', sub, 19) : '';
  set('title', h.text); $('title').classList.toggle('sr', !!tall); const about = tall ? '' : h.about ?? ''; show('about', about, () => about); show('mark', h.sign ?? '', () => (h.sign ? sign(h.sign, 30) : '')).hidden = !!tall || !h.sign;
  show('tabs', top, () => top); show('subs', below, () => below);
  if (ui.tab === 'craft') ui.wide = $('page').clientWidth - (innerWidth < 760 ? 14 : 22);   // the room the tree has
  const body = page(w, me, ui);
  if (body !== last) {
    const f = $('page').contains(document.activeElement) ? document.activeElement.id : null, high = $('page').scrollTop, inner = $('page').querySelector('.tree')?.scrollTop;
    last = body; $('page').innerHTML = body; $('page').scrollTop = high;
    if (inner) { const o = $('page').querySelector('.tree'); if (o) o.scrollTop = inner; }
    if (f) $(f)?.focus({ preventScroll: true });
  }
  if ($('map')) drawMap($('map'), V, w, me, performance.now() / 1000);
  const doll = $('doll'); if (doll) onto(doll, 1.95, 0);
}
// Your own picture: whole on the page about you, and the head beside your health.
const SHARP = 170;
function onto(c, tall, top) {
  if (V.portrait) {   // a likeness of the figure on the map
    const look = `${Object.values(me.eq).join()} ${me.id} ${Math.ceil((load(me) / room(me)) * 3)}`; if (c.shown === look) return;
    const h = Math.round(tall * SHARP); c.shown = look; c.width = c.id === 'face' ? h : Math.round((h * 1.5) / 1.95); c.height = h; return V.portrait(c, w, me, c.id !== 'face');
  }
  const p = portraitOf(w, me, SHARP), h = Math.round(tall * SHARP), wide = Math.min(p.c.width, Math.round(h * (c.id === 'face' ? 1 : 1.5 / 1.95)));
  if (c.shown === p && c.height === h) return;
  c.shown = p; c.width = wide; c.height = h; c.getContext('2d').drawImage(p.c, (wide - p.c.width) / 2 + (c.id === 'face' ? 4 : 0), -top * SHARP);
}
function drawFace() { onto($('face'), 0.82, me.eq.vanity ? 0.18 : 0.3); }

// ---------------------------------------------------------------- the clock

// Time slows down by itself when an attack on you begins, or when your bag has just filled up.
// Speed up again during the same fight, and it stays that way.
function alarm() {
  const attack = me.hurtAt - hurt > 10, isFull = load(me) >= room(me), filled = isFull && !full;
  hurt = me.hurtAt; full = isFull;
  if (ui.speed <= 1 || !(attack || filled)) return false;
  pace(1); if (attack) toast('You are under attack. Time runs at its normal speed again.');   // of a full bag the news tells
  return true;
}

// The ticks of a shared world, as evenly as they were sent. Whoever is behind hurries.
function together(dt) {
  owed = Math.min(0.2, owed + dt);
  const until = performance.now() + 40;
  while (link.ticks.length && (owed >= 0.1 || link.ticks.length > 3) && performance.now() < until) {
    const t = link.ticks.shift(), all = t.c ?? [], said = tick(w, all); owed = Math.max(0, owed - 0.1);
    all.forEach(([id], k) => { if (id === me.id) answered(said[k]); });
    if (t.print && t.print !== print(w)) { console.warn('This world went its own way. Fetching it anew.'); link.ticks.length = 0; link.again(); }
  }
}

let before = performance.now(), owed = 0, words = 0, saveAt = before;
function frame(now) {
  requestAnimationFrame(frame);   // first, so that a slip in one frame never stops the game
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  if (link) together(dt); else if ($('intro').hidden && $('reset').hidden) owed += dt * ui.speed;
  for (let n = 0; !link && owed >= 0.1 && n < 24; n++) { step(w, 0.1); owed -= 0.1; if (alarm()) owed = 0; else if (ui.speed > 1 && !DOING[me.task?.k]?.(me.task)?.fast) { pace(1); owed = 0; } }   // the work is done
  if (owed > 1) owed = 0;
  if (press && now - press.t > 280 && !ui.placing) { press.held = true; const p = V.toWorld(press.x, press.y), dx = p.x - me.x, dy = p.y - me.y; if (Math.hypot(dx, dy) > 0.5) walk(dx, dy); }
  if (wish && now - walkedAt >= 90) walk(...wish);
  if (steering() && (me.task?.k !== 'walk' || steer.yaw !== V.yaw)) steer();
  draw(now / 1000, dt);
  if (now - words > (V.wave ? 60 : 250)) { words = now; refresh(); if (mini.offsetParent) drawMap(mini, V, w, me, now / 1000); }
  document.body.classList.toggle('show', !!V.show);   // a zone is growing: the pages step aside
  if (won && !V.show && performance.now() > won) { won = 0; if (!ui.tab && !me.task && towerOf(w, me)) toTower(towerOf(w, me)); }
  if (toastAt && !('stay' in $('toast').dataset) && now - toastAt > (reading($('toast')) ? 9000 : 3500)) { $('toast').hidden = true; toastAt = 0; }
  if (now - saveAt > 10000) { saveAt = now; write(); }
}
addEventListener('pagehide', write);
document.addEventListener('visibilitychange', () => { if (document.hidden) write(); });
$('craft-icon').innerHTML = sign('anvil', 34); $('bag-icon').innerHTML = sign('satchel', 34); $('faster').insertAdjacentHTML('afterbegin', sign('fast', 20));

// ---------------------------------------------------------------- what a picture means
// The mouse resting on one, or a finger held on it, brings up its words. Such a press does nothing else.

const TELLS = 'button[aria-label], [role=img][aria-label], [role=group][aria-label]:not(#tabs), li[aria-label], h2[aria-label], b[aria-label], th[aria-label]';
let tipTimer = 0, tipOf = null, told = false, from = [0, 0];
function hush() { clearTimeout(tipTimer); $('tip').hidden = true; }
function tell(x, y, finger) {
  const e = document.elementFromPoint(x, y)?.closest(TELLS), t = $('tip'); if (!e) return;
  told = finger; tipOf = e; t.textContent = e.getAttribute('aria-label'); t.hidden = false;
  const r = e.getBoundingClientRect(), { offsetWidth: a, offsetHeight: b } = t, over = r.top > b + 16;
  t.style.left = `${Math.max(6, Math.min(innerWidth - a - 6, r.left + r.width / 2 - a / 2))}px`; t.style.top = `${over ? r.top - b - 8 : Math.min(innerHeight - b - 6, r.bottom + 8)}px`;
}
addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') { hush(); if (!e.buttons && e.target.closest?.(TELLS)) tipTimer = setTimeout(tell, 650, e.clientX, e.clientY, false); } });
addEventListener('pointerdown', (e) => { hush(); told = false; from = [e.clientX, e.clientY]; if (e.pointerType !== 'mouse' && e.target.closest?.(TELLS)) tipTimer = setTimeout(tell, 450, ...from, true); }, true);
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' && e.pointerId !== stick.id && !told && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 9) hush(); });
addEventListener('pointerup', () => { clearTimeout(tipTimer); if (told) tipTimer = setTimeout(hush, 1600); }, true);
addEventListener('pointercancel', hush, true);
addEventListener('click', (e) => { if (told) { told = false; e.stopPropagation(); e.preventDefault(); } }, true);
addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input')) e.preventDefault(); });

refresh(true);
if (viewKept() !== 'flat') raiseView(true, false);
requestAnimationFrame(frame);
window.game = { get world() { return w; }, get me() { return me; }, get deep() { return deep; }, view: V, ui, step, act };   // for the console
