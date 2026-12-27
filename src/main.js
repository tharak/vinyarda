// Ties the world to the page: the clock, the controls, the panel and the save.
import { SIZE, NODES, ITEMS, ANIMALS, BUILDINGS, MOUNTS, SQUARE, HP, DAY } from './sim/data.js';
import { at, inside, dist, marketOf, ruined, findNode } from './sim/world.js';
import { createWorld, step, act, saveWorld, loadWorld, settler, market, pileSpot, load, room, stock, safe, day, level, riding, marketNear } from './sim/sim.js';
import { makeView, fit, drawFrame, drawMap } from './ui/draw.js';
import { skin } from './ui/skin.js';
import { title, page, describe, placing, firstSpot, nextStep, num } from './ui/panels.js';

const KEY = 'vinyarda/1', OLD_KEY = 'market-cross/1' /* the game's first name */, $ = (id) => document.getElementById(id);
const read = () => { try { return localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY); } catch { return null; } };
const write = () => { try { localStorage.setItem(KEY, saveWorld(w)); } catch { /* private window */ } };

const fresh = () => 1 + Math.floor(Math.random() * 9999);   // a land nobody has seen
let w, me, hurt = -99, full = false;
const ui = { tab: null, visit: null, num, sel: null, qty: null, price: null, placing: null, pick: null, speed: 1, nameOf: (id) => ITEMS[id].name.toLowerCase() };
function start(world) { w = world; me = w.settlers.find((s) => !s.mind); hurt = me.hurtAt; full = load(me) >= room(me); Object.assign(ui, { tab: null, visit: null, sel: null, qty: null, price: null, placing: null, pick: null, look: null, at: null, want: null, bidN: null, bidPrice: null, ask: undefined, item: null, seed: null, told: w.feed.length ? w.feed.at(-1).t : -1 }); }
const saved = read();
try { if (!saved) throw 0; start(loadWorld(saved)); } catch { start(createWorld(fresh())); $('intro').hidden = false; }

skin();
const V = makeView($('world')), mini = $('mini');
new ResizeObserver(() => fit(V)).observe($('world'));
fit(V);

// ---------------------------------------------------------------- commands

let toastAt = 0;
function toast(text) { $('toast').textContent = text; $('toast').hidden = false; toastAt = performance.now(); }
function send(name, args) { const why = act(w, me.id, name, args); if (why) toast(why); refresh(true); return !why; }

// The panel is shut until something is tapped. On a square you must be near to use a building.
const HERE = ['market', 'quests', 'build', 'city'];
function open(tab) { ui.tab = tab; ui.visit = ui.pick = null; $('panel').hidden = false; $('panel').className = tab === 'craft' ? 'wide' : ''; $('page').scrollTop = 0; refresh(true); }
function close() { ui.tab = null; $('panel').hidden = true; }
function visit(m, k) {
  const [dx, dy] = SQUARE[k].at;
  if (marketNear(w, me) === m) { if (dist(me, { x: m.x + dx, y: m.y + dy }) > 1.6) send('go', { x: m.x + dx, y: m.y + dy }); return open(k); }
  if (send('go', { x: m.x + dx, y: m.y + dy })) ui.visit = { near: () => marketNear(w, me) === m, then: () => open(k), task: me.task };
}
// A treasure is used where it lies, yours and everyone else's.
const beside = (s, m, r = 1.9) => !!s?.piles[m] && dist(me, s.piles[m]) < r;
function visitPile(s, m) {
  const then = () => { Object.assign(ui, { look: s.id, at: m, want: null, bidN: null, bidPrice: null }); open('pile'); }, p = s.piles[m];
  if (beside(s, m)) return then();
  if (send('go', { x: Math.min(SIZE - 0.5, p.x + 1.1), y: p.y + 0.1 })) ui.visit = { near: () => beside(s, m, 1.5), then, task: me.task };
}

// Starting over. Time stands still while the question is open.
const chosen = () => (ui.tab === 'world' && ui.seed >= 1 && Math.floor(ui.seed) !== w.seed ? Math.floor(ui.seed) : null);
function askReset() {
  const houses = w.buildings.filter((b) => b.owner === me.id).length;
  set('reset-text', `You are on day ${day(w)}, at level ${level(me)}, with ${num(me.coins)} coins${houses ? ` and ${houses === 1 ? 'a house' : `${houses} houses`}` : ''}. All of it will be gone for good, and so will this world.`);
  set('reset-new', chosen() ? `Start in world ${chosen()}` : 'Start in a new land');
  $('reset').hidden = false; $('reset-no').focus();
}
function restart(seed) {
  start(createWorld(seed)); write(); close();
  keys.clear(); press = null; owed = 0; pace(1);
  $('reset').hidden = true; refresh(true); toast('A new beginning.');
}
function pace(n) { ui.speed = n; for (const o of document.querySelectorAll('[data-speed]')) o.setAttribute('aria-pressed', +o.dataset.speed === n); }

const field = (v) => (typeof v === 'string' && v[0] === '#' ? Number($(v.slice(1))?.value) : v);
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.do) {
    const args = Object.fromEntries(Object.entries(JSON.parse(d.args)).map(([k, v]) => [k, field(v)]));
    if (send(d.do, args)) { if (['give', 'sell', 'list', 'stow', 'fetch'].includes(d.do)) { ui.qty = null; ui.price = null; } if (['attack', 'hunt', 'open'].includes(d.do)) ui.pick = null; }
    if (d.do === 'go') close();
    refresh(true);
  } else if (d.open) { if (ui.tab === d.open) close(); else open(d.open); }
  else if (b.id === 'shut') close();
  else if (d.sel) { ui.sel = ui.sel === d.sel ? null : d.sel; ui.qty = ui.price = null; refresh(true); }
  else if (d.place) {
    if (d.place === 'yes') { const p = ui.placing; if (send(p.k === 'pile' ? 'pile' : 'build', p)) ui.placing = null; }
    else if (d.place === 'no') ui.placing = null;
    else if (d.place === 'pile') { ui.placing = { k: 'pile', m: ui.at, ...me.piles[ui.at] }; close(); }
    else { ui.placing = firstSpot(w, me, d.place); close(); toast('Tap the map to choose a spot.'); }
    refresh(true);
  } else if (d.speed) pace(+d.speed);
  else if (d.item) { ui.item = d.item; refresh(true); }
  else if (d.want) { ui.want = d.want; ui.bidN = ui.bidPrice = null; refresh(true); }
  else if (d.ask) { ui.ask = { id: d.ask, n: +d.n, each: '' }; open('quests'); $('ask-each')?.scrollIntoView({ block: 'center' }); }
  else if (b.id === 'reset-button' || 'reset' in d) askReset();
  else if (b.id === 'reset-new') { let n = chosen(); while (!n || n === w.seed) n = fresh(); restart(n); }
  else if (b.id === 'reset-same') restart(w.seed);
  else if (b.id === 'reset-no') $('reset').hidden = true;
  else if (b.id === 'help') $('intro').hidden = false;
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
  else if (id === 'ask-id') { ui.ask = { ...ui.ask, id: value, each: '' }; refresh(true); }
  // The panel is not redrawn while a field is in use, so keep its sum right by hand.
  if ($('bid-sum')) set('bid-sum', num(+$('bid-n').value * +$('bid-price').value));
  if ($('ask-sum')) set('ask-sum', num(+$('ask-n').value * +$('ask-each').value));
});

// ---------------------------------------------------------------- the map

function tap(px, py) {
  const p = V.toWorld(px, py);
  if (ui.placing) {
    const at = { x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 0.5 }, now = me.piles[ui.placing.m], free = ui.placing.k === 'pile' && pileSpot(w, me, market(w, ui.placing.m), at);
    Object.assign(ui.placing, free && dist(free, at) < 2.3 && dist(free, now) > 0 ? free : at);   // a pile slides to free ground close by
    return refresh(true);
  }
  ui.pick = ui.visit = null;
  close();
  const near = (list, r, up = 0.4) => { let best = null, top = r; for (const o of list) { const d = Math.hypot(o.x - p.x, o.y - up - p.y); if (d < top) { top = d; best = o; } } return best; };
  const other = near(w.settlers.filter((s) => s !== me), 0.6), drop = near(w.drops, 0.7, 0.1), beast = near(w.animals, 0.8, 0.2);
  if (beast?.camp) { ui.pick = { k: 'goblin', id: beast.id }; return refresh(true); }
  // On a square its buildings come before people, who crowd round them and cannot be fought there.
  for (const m of w.markets) for (const [k, o] of Object.entries(SQUARE).sort((a, b) => b[1].y - a[1].y)) {   // the ones in front first
    const dx = p.x - m.x - o.x, dy = p.y - m.y - o.y;
    if (k !== 'market' && Math.abs(dx) < { city: 1.6, world: 0.85, build: 1.2, quests: 0.95 }[k] && dy < 0.7 && dy > { city: -3.9, world: -4.4, build: -2.4, quests: -1.8 }[k]) return visit(m, k);
  }
  const pile = near(w.settlers.flatMap((s) => Object.entries(s.piles).map(([m, o]) => ({ s, m: +m, x: o.x, y: o.y }))), 0.75, 0.15);
  if (pile) return visitPile(pile.s, pile.m);
  if (beast) return send('hunt', { id: beast.id });
  if (drop) return send('loot', { id: drop.id });
  const lair = near(w.camps, 1.3, 0.3);
  if (lair) { ui.pick = { k: 'lair', id: lair.id }; return refresh(true); }
  const off = (o) => (o ? Math.hypot(o.x - p.x, o.y - 0.4 - p.y) : 99);   // whoever is closest to the finger
  if (off(me) < 0.5 && off(me) <= off(other)) return open('bag');
  if (other) { ui.pick = { k: 'settler', id: other.id }; return refresh(true); }
  const m = near(w.markets, 1.9, 0.6);
  if (m) return visit(m, 'market');
  // The crown of a tree covers the tile above it, so the tree in front comes first.
  for (const [dy, tree] of [[1, true], [0], [0.75], [1.3, true], [1.9, true]]) if (inside(p.x, p.y + dy)) { const i = at(p.x, p.y + dy); if (w.kind[i] && w.left[i] && (!tree || w.kind[i] === 1)) return send('gather', { i }); }
  const b = near(w.buildings, 1.1, 0.6);
  if (b) { ui.pick = { k: 'building', id: b.id }; return refresh(true); }
  send('go', { x: Math.max(0.5, Math.min(SIZE - 0.5, p.x)), y: Math.max(0.5, Math.min(SIZE - 0.5, p.y)) });
}

let press = null;
const spot = (e) => { const r = V.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
V.canvas.addEventListener('pointerdown', (e) => { V.canvas.setPointerCapture(e.pointerId); const [x, y] = spot(e); press = { x, y, t: performance.now(), held: false }; document.activeElement?.blur?.(); });
V.canvas.addEventListener('pointermove', (e) => { if (press) [press.x, press.y] = spot(e); });
V.canvas.addEventListener('pointerup', () => { if (press && !press.held) tap(press.x, press.y); else if (press) send('stop'); press = null; });
V.canvas.addEventListener('pointercancel', () => { press = null; });
V.canvas.addEventListener('wheel', (e) => { e.preventDefault(); V.zoom = Math.max(0.5, Math.min(1.8, V.zoom * Math.exp(-e.deltaY * 0.001))); }, { passive: false });

const keys = new Set(), WAY = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0] };
const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (!$('reset').hidden) { if (k === 'escape') $('reset').hidden = true; return; }
  if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (WAY[k]) { keys.add(k); e.preventDefault(); steer(); }
  else if (k === 'e') useNearest();
  else if (k === 'b' || k === 'm' || k === 'c') { const tab = { b: 'bag', m: 'world', c: 'craft' }[k]; if (ui.tab === tab) close(); else open(tab); }
  else if (k === 'escape') { ui.placing = null; ui.pick = null; close(); $('intro').hidden = true; refresh(true); }
});
addEventListener('keyup', (e) => { if (keys.delete(e.key.toLowerCase())) steer(); });
addEventListener('blur', () => { if (keys.size) { keys.clear(); steer(); } });
function steer() {
  let dx = 0, dy = 0;
  for (const k of keys) { dx += WAY[k][0]; dy += WAY[k][1]; }
  if (dx || dy) act(w, me.id, 'walk', { dx, dy }); else if (me.task?.k === 'walk') act(w, me.id, 'stop');
}
function useNearest() {
  const drop = w.drops.find((d) => dist(d, me) < 3), beast = w.animals.filter((a) => dist(a, me) < 4).sort((a, b) => dist(a, me) - dist(b, me))[0];
  if (drop) return send('loot', { id: drop.id });
  if (beast) return send('hunt', { id: beast.id });
  const lair = w.camps.find((c) => dist(c, me) < 3);
  if (lair) { ui.pick = { k: 'lair', id: lair.id }; return refresh(true); }
  const [mine] = Object.keys(me.piles).filter((id) => beside(me, id));
  if (mine) return visitPile(me, +mine);
  const m = marketNear(w, me);
  if (m) return visit(m, Object.keys(SQUARE).sort((a, b) => Math.hypot(m.x + SQUARE[a].at[0] - me.x, m.y + SQUARE[a].at[1] - me.y) - Math.hypot(m.x + SQUARE[b].at[0] - me.x, m.y + SQUARE[b].at[1] - me.y))[0]);
  const n = [1, 2, 3, 4, 5, ...(me.eq.rod ? [6, 7] : [])].map((k) => findNode(w, me.x, me.y, k, 4)).filter(Boolean).sort((a, b) => a.d - b.d)[0];
  if (n) send('gather', { i: n.i }); else toast('Nothing to gather within reach.');
}

// ---------------------------------------------------------------- the words around the map

const DOING = {
  gather: (T) => (NODES[w.kind[T.i]]?.water ? `Fishing for ${NODES[w.kind[T.i]].gives}${NODES[w.kind[T.i]].gives === 'pike' ? `, ${stock(me, null, 'bait')} bait left` : ''}` : `Gathering from the ${NODES[w.kind[T.i]]?.name.toLowerCase() ?? 'ground'}`), skin: () => 'Skinning', open: () => 'Opening the chest', fight: (T) => (T.prey ? `Hunting a ${ANIMALS[w.animals.find((a) => a.id === T.id)?.k ?? 'deer'].name.toLowerCase()}` : `Fighting ${settler(w, T.id).name}`),
  recycle: (T) => `Taking apart ${ITEMS[T.id].name.toLowerCase()}, ${T.n} to go`, craft: (T) => `Making ${ITEMS[T.id].name.toLowerCase()}, ${T.n} to go`, build: (T) => `Building a ${BUILDINGS[T.b].name.toLowerCase()}`, loot: () => 'Fetching a dropped bag', steal: (T) => (T.m ? 'Reaching into a treasure' : 'Reaching into a bag'),
};
const set = (id, text) => { const e = $(id); if (e.textContent !== text) e.textContent = text; };
let last = '', held = false, card = '';
addEventListener('pointerdown', (e) => { held = !!e.target.closest?.('#panel, #card'); }, true);
addEventListener('pointerup', () => { setTimeout(() => { held = false; }, 60); }, true);
addEventListener('pointercancel', () => { held = false; }, true);

function refresh(now = false) {
  set('level', String(level(me))); set('coins', num(me.coins)); set('load', `${load(me)}/${room(me)}`); set('day', `Day ${day(w)}`);
  $('hp').style.width = `${(me.hp / HP) * 100}%`; $('hp').parentElement.setAttribute('aria-label', `Health ${Math.round(me.hp)} of ${HP}`);
  $('night').style.width = `${((w.t % DAY) / DAY) * 100}%`;
  const here = marketOf(w, me.x, me.y), old = here ? null : marketNear(w, me, 7);
  set('where', here ? `Safe in ${here.name}` : old && ruined(old) ? `Ruins of ${old.name}` : 'The wild'); $('where').classList.toggle('wild', !safe(w, me));
  set('doing', me.task?.k === 'haul' ? `Taking it all to your treasure in ${w.markets.find((m) => m.id === me.task.m)?.name}` : me.paving ? `Laying road, ${stock(me, null, 'block')} blocks and ${stock(me, null, 'plank')} planks left` : me.moving && riding(w, me) ? `Riding your ${MOUNTS[me.mount].name.split(' ')[1]}` : DOING[me.task?.k] && !me.moving ? DOING[me.task.k](me.task) : '');
  const news = w.feed.filter((f) => w.t - f.t < 25 * Math.max(1, ui.speed)).slice(-3), feed = news.map((f) => f.text).join('\n');
  if ($('feed').dataset.v !== feed) { $('feed').dataset.v = feed; $('feed').replaceChildren(...news.map((f) => Object.assign(document.createElement('p'), { textContent: f.text, className: f.who === me.id ? 'mine' : '' }))); }
  if (ui.visit?.near()) ui.visit.then();
  else if (ui.visit && me.task !== ui.visit.task) ui.visit = null;
  if ((HERE.includes(ui.tab) && !marketNear(w, me)) || (ui.tab === 'pile' && !beside(settler(w, ui.look), ui.at, 3.4))) close();
  const step = ui.tab || ui.placing ? '' : nextStep(w, me);
  if ($('hint').dataset.v !== step) { $('hint').dataset.v = step; $('hint').innerHTML = step; $('hint').hidden = !step; }
  const p = ui.placing ? placing(w, me, ui.placing) : ui.pick && describe(w, me, ui.pick), html = p ? `<b>${p.title}</b><p>${p.text}</p>${p.action ?? ''}` : '';
  if (html !== card && !(held && !now)) { card = html; $('card').innerHTML = html; $('card').hidden = !html; }
  const waiting = String(w.bids.filter((b) => b.to === me.id).length), bag = $('bag-button');
  if (bag.dataset.n !== waiting) { bag.dataset.n = waiting; bag.setAttribute('aria-label', waiting === '0' ? 'Your bag' : `Your bag, ${waiting} offers waiting`); }
  if (!ui.tab) return;
  // Leave the panel alone while someone is typing in it or pressing on it.
  if (!now && (held || ($('page').contains(document.activeElement) && typing()))) return;
  set('title', title(w, me, ui.tab, ui));
  if (ui.tab === 'craft') ui.wide = $('page').clientWidth - ($('page').clientWidth > 1100 ? 340 : 24);   // what the tree has beside its details
  const body = page(w, me, ui);
  if (body !== last) {
    const f = $('page').contains(document.activeElement) ? document.activeElement.id : null, top = $('page').scrollTop, inner = [...$('page').querySelectorAll('.tree, .detail')].map((o) => o.scrollTop);
    last = body; $('page').innerHTML = body; $('page').scrollTop = top;
    $('page').querySelectorAll('.tree, .detail').forEach((o, n) => { o.scrollTop = (n && ui.item !== ui.shown ? 0 : inner[n]) ?? 0; }); ui.shown = ui.item;
    if (f) $(f)?.focus({ preventScroll: true });
  }
  if (ui.tab === 'world' && $('map')) drawMap($('map'), V, w, me);
}

// ---------------------------------------------------------------- the clock

// Time slows down by itself when an attack on you begins, or when your bag has just filled up.
// Speed up again during the same fight, and it stays that way.
function alarm() {
  const attack = me.hurtAt - hurt > 10, isFull = load(me) >= room(me), filled = isFull && !full;
  hurt = me.hurtAt; full = isFull;
  if (ui.speed <= 1 || !(attack || filled)) return false;
  pace(1); toast(`${attack ? 'You are under attack' : 'Your bag is full'}. Speed is back to 1×.`);
  return true;
}

let before = performance.now(), owed = 0, words = 0, saveAt = before;
function frame(now) {
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  if ($('intro').hidden && $('reset').hidden) owed += dt * ui.speed;
  for (let n = 0; owed >= 0.1 && n < 24; n++) { step(w, 0.1); owed -= 0.1; if (alarm()) owed = 0; }
  if (owed > 1) owed = 0;
  if (press && now - press.t > 280 && !ui.placing) { press.held = true; const p = V.toWorld(press.x, press.y), dx = p.x - me.x, dy = p.y - me.y; if (Math.hypot(dx, dy) > 0.5) act(w, me.id, 'walk', { dx, dy }); }
  if (keys.size && me.task?.k !== 'walk') steer();
  drawFrame(V, w, me, ui, now / 1000, dt);
  if (now - words > 250) { words = now; refresh(); if (mini.offsetParent) drawMap(mini, V, w, me); }
  if (toastAt && now - toastAt > 3500) { $('toast').hidden = true; toastAt = 0; }
  if (now - saveAt > 10000) { saveAt = now; write(); }
  requestAnimationFrame(frame);
}
addEventListener('pagehide', write);
document.addEventListener('visibilitychange', () => { if (document.hidden) write(); });
refresh(true);
requestAnimationFrame(frame);
window.game = { get world() { return w; }, get me() { return me; }, ui, step, act };   // for the console
