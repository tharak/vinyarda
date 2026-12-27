// Ties the world to the page: the clock, the controls, the panel and the save.
import { SIZE, NODES, ITEMS, ANIMALS, BUILDINGS, SQUARE, HP } from './sim/data.js';
import { at, inside, dist, marketOf, ruined } from './sim/world.js';
import { createWorld, step, act, saveWorld, loadWorld, settler, market, pileSpot, load, room, stock, safe, day, level, marketNear, cannotCraft, swingTime, craftTime, recycleTime } from './sim/sim.js';
import { makeView, fit, drawFrame, drawMap } from './ui/draw.js';
import { skin } from './ui/skin.js';
import { title, page, tabsOf, subOf, describe, placing, firstSpot, nextStep, num } from './ui/panels.js';
import { closest, handy } from './ui/aim.js';
import { icon, sign } from './ui/icons.js';
import { portraitOf } from './ui/folk.js';

const KEY = 'vinyarda/1', OLD_KEY = 'market-cross/1' /* the game's first name */, $ = (id) => document.getElementById(id);
const read = () => { try { return localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY); } catch { return null; } };
const write = () => { try { localStorage.setItem(KEY, saveWorld(w)); } catch { /* private window */ } };

const fresh = () => 1 + Math.floor(Math.random() * 9999);   // a land nobody has seen
const FAST = 8;   // times as fast, while you work
let w, me, hurt = -99, full = false;
const ui = { tab: null, sub: {}, visit: null, slot: null, aim: null, cover: 0, num, sel: null, qty: null, price: null, placing: null, pick: null, speed: 1, nameOf: (id) => ITEMS[id].name.toLowerCase() };
function start(world) { w = world; me = w.settlers.find((s) => !s.mind); hurt = me.hurtAt; full = load(me) >= room(me); Object.assign(ui, { tab: null, visit: null, slot: null, aim: null, sel: null, qty: null, price: null, placing: null, pick: null, look: null, at: null, want: null, bidN: null, bidPrice: null, ask: undefined, item: null, seed: null, told: w.feed.length ? w.feed.at(-1).t : -1 }); }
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
function open(tab, sub) {
  ui.tab = tab; if (sub) ui.sub[tab] = sub;
  ui.visit = ui.pick = ui.sel = ui.slot = null; $('panel').hidden = false; $('panel').className = tab === 'craft' ? 'wide' : ''; $('page').scrollTop = 0; refresh(true);
}
function close() { ui.tab = null; ui.cover = 0; $('panel').hidden = true; }
const toggle = (tab, sub) => (ui.tab === tab && (!sub || subOf(me, ui) === sub) ? close() : open(tab, sub));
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
const chosen = () => (ui.tab === 'menu' && ui.seed >= 1 && Math.floor(ui.seed) !== w.seed ? Math.floor(ui.seed) : null);
function askReset() {
  const houses = w.buildings.filter((b) => b.owner === me.id).length;
  set('reset-text', `You are on day ${day(w)}, at level ${level(me)}, with ${num(me.coins)} coins${houses ? ` and ${houses === 1 ? 'a house' : `${houses} houses`}` : ''}. All of it will be gone for good, and so will this world.`);
  set('reset-new', chosen() ? `Start in world ${chosen()}` : 'Start in a new land');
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
document.addEventListener('click', (e) => {
  if (e.detail && performance.now() - felt < 700) return void (felt = -1e9);   // that press was already dealt with
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.do) {
    const args = Object.fromEntries(Object.entries(JSON.parse(d.args)).map(([k, v]) => [k, field(v)]));
    if (send(d.do, args)) { if (['give', 'sell', 'list', 'stow', 'fetch'].includes(d.do)) ui.qty = ui.price = null; if (d.do === 'equip' || d.do === 'unequip') ui.sel = null; if (['attack', 'hunt', 'open'].includes(d.do)) ui.pick = null; }
    if (d.do === 'go') close();
    refresh(true);
  } else if (d.open) toggle(d.open, d.sub);
  else if (d.tab) { ui.sub[ui.tab] = d.tab; ui.sel = ui.slot = null; $('page').scrollTop = 0; refresh(true); }
  else if ('fast' in d) pace(ui.speed > 1 ? 1 : FAST);
  else if (b.id === 'act') action();
  else if (d.quick) help(+d.quick);
  else if (d.slot) { ui.slot = ui.slot === d.slot ? null : d.slot; refresh(true); $('fits')?.nextElementSibling.scrollIntoView({ block: 'nearest' }); }
  else if (d.make) { ui.item = d.make; open('craft'); $(`n-${d.make}`)?.scrollIntoView({ block: 'center', inline: 'center' }); }
  else if (b.id === 'shut') close();
  else if (d.sel) { ui.sel = ui.sel === d.sel ? null : d.sel; ui.qty = ui.price = null; refresh(true); }
  else if (d.place) {
    if (d.place === 'yes') { const p = ui.placing; if (send(p.k === 'pile' ? 'pile' : 'build', p)) ui.placing = null; }
    else if (d.place === 'no') ui.placing = null;
    else if (d.place === 'pile') { ui.placing = { k: 'pile', m: ui.at, ...me.piles[ui.at] }; close(); }
    else { ui.placing = firstSpot(w, me, d.place); close(); toast('Tap the map to choose a spot.'); }
    refresh(true);
  } else if (d.item) { ui.item = d.item; refresh(true); }
  else if (d.want) { ui.want = d.want; ui.bidN = ui.bidPrice = null; refresh(true); }
  else if (d.ask) { ui.ask = { id: d.ask, n: +d.n, each: '' }; open('quests', 'post'); $('ask-each')?.scrollIntoView({ block: 'center' }); }
  else if (b.id === 'reset-button') askReset();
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
  if (off(me) < 0.5 && off(me) <= off(other)) return open('me', 'gear');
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
  if (WAY[k]) { e.preventDefault(); if (!e.repeat) { keys.add(k); still = false; steer(); } }
  else if (k === 'e') { if (!e.repeat) action(); }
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
// The buttons by the other thumb act on touch: with a finger on the stick, a second one makes no click.
for (const b of $('pad').children) b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; felt = -1e9; b.click(); felt = performance.now(); });
$('stick').addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) lean(e); });
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) $('stick').addEventListener(k, letGo);
const steering = () => !still && (keys.size > 0 || stick.dx !== 0 || stick.dy !== 0);
function steer() {
  let { dx, dy } = stick;
  for (const k of keys) { dx += WAY[k][0]; dy += WAY[k][1]; }
  if (dx || dy) act(w, me.id, 'walk', { dx, dy }); else if (me.task?.k === 'walk') act(w, me.id, 'stop');
}

// The red button does whatever is right for the closest thing, the small ones whatever else makes sense here.
function action() {
  if (ui.placing) return;
  const o = closest(w, me);
  if (!o) return toast('Nothing is close enough. Walk up to something.');
  still = true; stick.from = [stick.dx, stick.dy];
  if (o.pick) { close(); ui.pick = o.pick; if (me.task?.k === 'walk') send('stop'); return refresh(true); }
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
    if (o) { b.innerHTML = `${sign(o.icon, 30)}<b>${o.verb}</b>${o.n > 1 ? `<i>${o.n > 99 ? '99+' : o.n}</i>` : ''}<kbd>${k + 1}</kbd>`; b.setAttribute('aria-label', `${o.verb}${o.n > 1 ? ` ${o.n}` : ''} ${ITEMS[o.icon] ? low(o.icon) : ''}`.trim()); }
  });
}
function help(k) {
  const o = quick[k];
  if (!o || performance.now() - (document.querySelector(`[data-quick="${k}"]`).since ?? -1e9) < 300) return;
  if (o.pile) { ui.sub.pile = o.sub; return visitPile(...o.pile); }
  send(...o.send); refresh(true);
}

// ---------------------------------------------------------------- the words around the map

const low = (id) => ITEMS[id].name.toLowerCase(), more = (n) => (n > 1 ? `, ${n} to go` : '');
// What you are at: words, a picture, how far along it is, and whether time may run faster for it.
const DOING = {
  gather(T) { const n = NODES[w.kind[T.i]]; if (!n) return null; const id = n.gives; return { text: n.water ? `Fishing for ${low(id)}${id === 'pike' ? `, ${stock(me, null, 'bait')} bait left` : ''}` : `Gathering ${low(id)}, ${w.left[T.i]} left here`, icon: id, f: me.moving ? 0 : T.t / swingTime(me, id), fast: true }; },
  skin: (T) => ({ text: 'Skinning', icon: 'hide', f: T.t / swingTime(me, 'hide'), fast: true }),
  craft(T) { const rest = me.queue.length - 1; return { text: `Making ${low(T.id)}${more(T.n)}${rest > 0 ? `, then ${rest} more ${rest === 1 ? 'thing' : 'things'}` : ''}`, icon: T.id, f: T.t / craftTime(me, T.id), fast: true, queue: true }; },
  recycle: (T) => ({ text: `Taking apart ${low(T.id)}${more(T.n)}`, icon: T.id, f: T.t / recycleTime(me, T.id), fast: true }),
  haul: (T) => ({ text: `Taking it all to your treasure in ${market(w, T.m)?.name}`, icon: 'sack' }),
  fight: (T) => ({ text: T.prey ? `Hunting a ${ANIMALS[w.animals.find((a) => a.id === T.id)?.k ?? 'deer'].name.toLowerCase()}` : `Fighting ${settler(w, T.id).name}`, icon: 'iron_sword' }),
  build: (T) => ({ text: `Building a ${BUILDINGS[T.b].name.toLowerCase()}`, icon: 'hammer', f: me.moving ? 0 : T.t / BUILDINGS[T.b].time }),
  open: () => ({ text: 'Opening the chest', icon: 'chest' }), loot: () => ({ text: 'Fetching a dropped bag', icon: 'sack' }), steal: (T) => ({ text: T.m ? 'Reaching into a treasure' : 'Reaching into a bag', icon: 'hand' }),
};
function doing() {
  const now = DOING[me.task?.k]?.(me.task);
  if (now) return now;
  if (me.paving) return { text: `Laying road, ${stock(me, null, 'block')} blocks and ${stock(me, null, 'plank')} planks left`, icon: 'block' };
  return me.queue.length && !me.task ? { text: cannotCraft(w, me, me.queue[0].id) ?? '', icon: me.queue[0].id, queue: true } : null;
}
const set = (id, text) => { const e = $(id); if (e.textContent !== text) e.textContent = text; };
let last = '', held = false, card = '';
addEventListener('pointerdown', (e) => { held = !!e.target.closest?.('#panel, #card'); }, true);
addEventListener('pointerup', () => { setTimeout(() => { held = false; }, 60); }, true);
addEventListener('pointercancel', () => { held = false; }, true);

function refresh(now = false) {
  set('level', String(level(me))); set('coins', num(me.coins)); set('load', `${load(me)}/${room(me)}`); set('day', `Day ${day(w)}`);
  $('bag-button').classList.toggle('full', load(me) >= room(me));
  $('hp').style.width = `${(me.hp / HP) * 100}%`; $('hp').parentElement.setAttribute('aria-label', `Health ${Math.round(me.hp)} of ${HP}`);
  const here = marketOf(w, me.x, me.y), old = here ? null : marketNear(w, me, 7);
  set('where', here ? here.name : old && ruined(old) ? `Ruins of ${old.name}` : 'The wild'); $('where').classList.toggle('wild', !safe(w, me)); $('where').setAttribute('aria-label', `${$('where').textContent}, ${safe(w, me) ? 'you are safe here' : 'nobody is safe here'}`);
  // What you are at, with a button to make time run faster while you work.
  const at = doing();
  $('work').hidden = !at?.text;
  if (at?.text) {
    set('doing', at.text); if ($('work').dataset.v !== at.icon) { $('work').dataset.v = at.icon; $('work-icon').innerHTML = icon(at.icon, 34); }
    $('work-bar').style.width = `${Math.min(1, at.f ?? 0) * 100}%`;
    $('faster').hidden = !at.fast; $('faster').setAttribute('aria-pressed', ui.speed > 1); set('faster', ui.speed > 1 ? 'Slow down' : 'Speed up'); $('drop-queue').hidden = !at.queue;
  }
  ui.aim = ui.placing || ui.tab ? null : closest(w, me);
  const o = ui.aim ?? (ui.tab ? closest(w, me) : null), sight = o ? `${o.verb} ${o.icon} ${o.n ?? ''} ${!!o.off}` : '';
  if ($('act').dataset.v !== sight) { $('act').dataset.v = sight; $('act-icon').innerHTML = sign(o?.icon ?? 'hand', 40) + (o?.n > 1 ? `<i>${o.n}</i>` : ''); set('act-verb', o?.verb ?? ''); $('act').classList.toggle('none', !o || !!o.off); $('act').setAttribute('aria-label', o ? `${o.verb}${o.quest ? ` ${o.n} ${low(o.icon)}` : ''}` : 'Nothing close'); }
  suggest();
  drawFace();
  const news = w.feed.filter((f) => w.t - f.t < 25 * Math.max(1, ui.speed)).slice(-3), feed = news.map((f) => f.text).join('\n');
  if ($('feed').dataset.v !== feed) { $('feed').dataset.v = feed; $('feed').replaceChildren(...news.map((f) => Object.assign(document.createElement('p'), { textContent: f.text, className: f.who === me.id ? 'mine' : '' }))); }
  if (ui.visit?.near()) ui.visit.then();
  else if (ui.visit && me.task !== ui.visit.task) ui.visit = null;
  if ((HERE.includes(ui.tab) && !marketNear(w, me)) || (ui.tab === 'pile' && !beside(settler(w, ui.look), ui.at, 3.4))) close();
  const step = ui.tab || ui.placing ? '' : nextStep(w, me);
  if ($('hint').dataset.v !== step) { $('hint').dataset.v = step; $('hint').innerHTML = step; $('hint').hidden = !step; }
  const p = ui.placing ? placing(w, me, ui.placing) : ui.pick && describe(w, me, ui.pick), html = p ? `<b>${p.title}</b><p>${p.text}</p>${p.action ?? ''}` : '';
  if (html !== card && !(held && !now)) { card = html; $('card').innerHTML = html; $('card').hidden = !html; }
  const things = me.queue.length; $('craft-button').dataset.n = things;
  const waiting = String(w.bids.filter((b) => b.to === me.id).length), bag = $('bag-button');
  if (bag.dataset.n !== waiting) { bag.dataset.n = waiting; bag.setAttribute('aria-label', waiting === '0' ? 'Your bag' : `Your bag, ${waiting} offers waiting`); }
  if (!ui.tab) return;
  ui.cover = innerWidth < 760 ? $('panel').offsetHeight : 0;   // how much of the map the page hides
  // Leave the panel alone while someone is typing in it or pressing on it.
  if (!now && (held || ($('page').contains(document.activeElement) && typing()))) return;
  set('title', title(w, me, ui));
  const tabs = tabsOf(me, ui), sub = subOf(me, ui), row = tabs ? Object.entries(tabs).map(([k, n]) => `<button data-tab="${k}" aria-pressed="${k === sub}">${n}</button>`).join('') : '';
  if ($('tabs').dataset.v !== row) { $('tabs').dataset.v = row; $('tabs').innerHTML = row; $('title').classList.toggle('sr', !!tabs); }
  if (ui.tab === 'craft') ui.wide = $('page').clientWidth - (innerWidth >= 1000 || (innerWidth >= 700 && innerHeight <= 520) ? 308 : 24);   // what the tree has beside its details
  const body = page(w, me, ui);
  if (body !== last) {
    const f = $('page').contains(document.activeElement) ? document.activeElement.id : null, top = $('page').scrollTop, inner = [...$('page').querySelectorAll('.tree, .detail')].map((o) => o.scrollTop);
    last = body; $('page').innerHTML = body; $('page').scrollTop = top;
    $('page').querySelectorAll('.tree, .detail').forEach((o, n) => { o.scrollTop = (n && ui.item !== ui.shown ? 0 : inner[n]) ?? 0; }); ui.shown = ui.item;
    if (f) $(f)?.focus({ preventScroll: true });
  }
  if ($('map')) drawMap($('map'), V, w, me);
  const doll = $('doll'); if (doll) onto(doll, 1.95, 0);
}
// Your own picture: whole on the page about you, and the head beside your health.
const SHARP = 170;
function onto(c, tall, top) {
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
  pace(1); toast(`${attack ? 'You are under attack' : 'Your bag is full'}. Time runs at its normal speed again.`);
  return true;
}

let before = performance.now(), owed = 0, words = 0, saveAt = before;
function frame(now) {
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  if ($('intro').hidden && $('reset').hidden) owed += dt * ui.speed;
  for (let n = 0; owed >= 0.1 && n < 24; n++) { step(w, 0.1); owed -= 0.1; if (alarm()) owed = 0; else if (ui.speed > 1 && !DOING[me.task?.k]?.(me.task)?.fast) { pace(1); owed = 0; } }   // the work is done
  if (owed > 1) owed = 0;
  if (press && now - press.t > 280 && !ui.placing) { press.held = true; const p = V.toWorld(press.x, press.y), dx = p.x - me.x, dy = p.y - me.y; if (Math.hypot(dx, dy) > 0.5) act(w, me.id, 'walk', { dx, dy }); }
  if (steering() && me.task?.k !== 'walk') steer();
  drawFrame(V, w, me, ui, now / 1000, dt);
  if (now - words > 250) { words = now; refresh(); if (mini.offsetParent) drawMap(mini, V, w, me); }
  if (toastAt && now - toastAt > 3500) { $('toast').hidden = true; toastAt = 0; }
  if (now - saveAt > 10000) { saveAt = now; write(); }
  requestAnimationFrame(frame);
}
addEventListener('pagehide', write);
document.addEventListener('visibilitychange', () => { if (document.hidden) write(); });
$('craft-icon').innerHTML = sign('hammer', 30); $('bag-icon').innerHTML = sign('pack', 32);
refresh(true);
requestAnimationFrame(frame);
window.game = { get world() { return w; }, get me() { return me; }, ui, step, act };   // for the console
