// The pages that open over the map. Each is a function from the world to HTML; buttons carry the
// command they send in data-do and data-args.
import * as D from '../sim/data.js';
import { dist, marketOf, ruined } from '../sim/world.js';
import { bond, fearOf, greedOf } from '../sim/goblins.js';
import * as S from '../sim/sim.js';
import { craftPage } from './tree.js';
import { icon } from './icons.js';

const { ITEMS, RECIPES, SUPPLIES, BUILDINGS, PROFESSIONS, SLOTS } = D;
// Pages that hold a lot have tabs, and show one part at a time.
const TABS = {
  me: { gear: 'Gear', bag: 'Bag', skills: 'Skills', today: 'Today' },
  market: { sell: 'Sell', buy: 'Buy', stables: 'Stables' },
  pile: { goods: 'Goods', chest: 'Chest', log: 'Log' },
  quests: { wanted: 'Wanted', today: 'Today', post: 'Post' },
  world: { map: 'Map', places: 'Places', coins: 'Coins' },
};
export const tabsOf = (me, ui) => (ui.tab === 'pile' && ui.look !== me.id ? null : TABS[ui.tab] ?? null);
export function subOf(me, ui) { const t = tabsOf(me, ui); return t && (t[ui.sub?.[ui.tab]] ? ui.sub[ui.tab] : Object.keys(t)[0]); }
export const title = (w, me, ui) => ({ me: 'You', world: 'The world', craft: 'Craft', menu: 'Menu', market: `${S.marketNear(w, me)?.name} market`, pile: ui.look === me.id ? 'Your treasure' : `${S.settler(w, ui.look)?.name}’s treasure` })[ui.tab] ?? D.SQUARE[ui.tab].name;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const num = (n) => (n >= 10000 ? `${+(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : (Math.round(n * 10) / 10).toLocaleString('en', { maximumFractionDigits: n < 100 ? 1 : 0 }));
const coin = (n) => `<b class="coin">${num(n)}</b>`;
const btn = (label, name, args = {}, cls = '', off = false) => `<button class="${cls}" data-do="${name}" data-args="${esc(JSON.stringify(args))}"${off ? ' disabled' : ''}>${label}</button>`;
// A bar with its words inside: what it is on the left, how far along on the right.
const bar = (f, text, end = '', cls = '') => `<span class="bar ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i><span>${text}</span>${end === '' ? '' : `<b>${end}</b>`}</span>`;
const tiles = (n) => `${Math.round(n)} ${Math.round(n) === 1 ? 'tile' : 'tiles'}`;
const people = (n) => (n ? `home to ${n}` : 'nobody lives here');
const low = (id) => ITEMS[id].name.toLowerCase();
// The plain name of a thing, and in red whose it is if it was stolen.
const name = (id) => `<b>${ITEMS[D.baseOf(id)].name}</b>`;
const pic = (id) => icon(D.baseOf(id), 36);
// Things side by side, each with how many there are. `under` is a word beneath it, such as a price.
const tilesOf = (w, me, list, sel, under = null) => `<div class="slots">${list.map(([id, n]) => `<button class="cell${ITEMS[id].from === me.id ? ' mine' : S.isHot(id) ? ' gone' : ''}" data-sel="${id}" aria-pressed="${sel === id}" aria-label="${esc(ITEMS[D.baseOf(id)].name)}${n ? `, ${n}` : ''}${ITEMS[id].from === me.id ? ', yours' : S.isHot(id) ? ', stolen' : ''}${under ? `, ${under(id)} coins` : ''}">${icon(D.baseOf(id), 38)}${n ? `<i>${n > 999 ? '999+' : n}</i>` : ''}${under ? `<span>${under(id)}</span>` : ''}</button>`).join('')}</div>`;
const byWorth = (bag) => Object.entries(bag).sort((a, b) => ITEMS[b[0]].value * b[1] - ITEMS[a[0]].value * a[1]);
const byName = (ids) => ids.sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
const picked = (id, line, w, me) => `<div class="head">${pic(id)}<div><h3>${ITEMS[D.baseOf(id)].name}</h3><p class="dim">${line}</p></div></div>${hot(w, me, id) ? `<p>${hot(w, me, id)}</p>` : ''}`;
// What wearing it does, in a few words.
const does = (id) => { const { slot, power: n } = ITEMS[id]; return { weapon: `${n} a blow`, armor: `Takes ${Math.round(n * 100)}% off blows`, bag: `Carry ${n} more`, rod: n > 1 ? `Fishes ${n}× as fast` : 'Lets you fish', vanity: 'Looks good' }[slot] ?? `Works ${n}× as fast`; };
const GHOST = { axe: 'copper_axe', pick: 'copper_pick', knife: 'copper_knife', rod: 'rod', weapon: 'copper_sword', armor: 'leather_armor', bag: 'bag', vanity: 'copper_crown' };
const CRUDE = { axe: 'A crude axe', pick: 'A crude pickaxe', knife: 'A crude knife', weapon: 'A crude club, 6 a blow' };
const hot = (w, me, id) => (S.isHot(id) ? ` <span class="hot">${ITEMS[id].from === me.id ? 'yours, stolen' : `stolen from ${esc(S.settler(w, ITEMS[id].from)?.name ?? 'someone')}`}</span>` : '');
const clock = (s) => (s > 90 ? `${Math.round(s / 60)} min` : `${Math.max(0, Math.round(s))} s`);
const parts = (o, have) => Object.entries(o).map(([id, n]) => `<span class="${have(id) >= n ? 'ok' : 'short'}">${n} ${low(id)}<small> (${have(id)})</small></span>`).join('');

const STEPS = [
  ['Gather 10 wood', 'Walk up to a tree and press the red button, or just tap the tree.', (w, s) => s.skills.woodcutting > 4 || S.count(s.inv, 'wood') >= 10],
  ['Give something to the city', 'Go to the market, pick an item and give it. The zone grows.', (w, s) => w.markets.some((m) => m.given[s.id])],
  ['Earn your first coins', 'Sell at the market, or fill a quest from the notice board.', (w, s) => s.coins > 0 || w.buildings.some((b) => b.owner === s.id)],
  ['Wear a better tool', 'Tap Craft to see what everything is made of. You can also buy one, or ask for it on the notice board.', (w, s) => ['axe', 'pick', 'knife', 'rod'].some((k) => s.eq[k])],
  ['Build a house', 'Start at the builder’s yard. It needs planks, stone blocks and leather.', (w, s) => w.buildings.some((b) => b.owner === s.id && b.k === 'house')],
];

const PAGES = {
  me: {
    // The settler in the middle, what they wear on either side, and below it what fits the slot you tap.
    gear(w, me, ui) {
      const m = S.cityAt(w, me), slot = SLOTS[ui.slot] ? ui.slot : null, at = [...new Set([...Object.keys(me.inv), ...Object.keys((m && me.chests[m.id]) ?? {})])].filter((id) => ITEMS[id].slot);
      const fits = (k) => at.filter((id) => ITEMS[id].slot === k && id !== me.eq[k]).sort((a, b) => ITEMS[b].power - ITEMS[a].power), better = (k) => fits(k).some((id) => ITEMS[id].power > S.power(me, k));
      const cell = (k) => `<button class="cell${me.eq[k] ? '' : ' none'}${S.isHot(me.eq[k]) ? ' gone' : ''}" data-slot="${k}" aria-pressed="${slot === k}" aria-label="${SLOTS[k].name}: ${me.eq[k] ? esc(ITEMS[D.baseOf(me.eq[k])].name) : 'empty'}${better(k) ? ', you have a better one' : ''}">${icon(D.baseOf(me.eq[k]) ?? GHOST[k], 40)}${better(k) ? '<i class="up">▲</i>' : ''}</button>`;
      const row = (id, worn) => `<li>${pic(id)}<span class="grow">${name(id)}${hot(w, me, id)}<span class="dim">${does(id)}${worn ? ', worn now' : ''}</span></span>${worn ? btn('Take off', 'unequip', { slot: ITEMS[id].slot }) : btn('Wear', 'equip', { id }, ITEMS[id].power > S.power(me, ITEMS[id].slot) ? 'main' : '')}</li>`;
      const list = slot ? fits(slot) : at.filter((id) => id !== me.eq[ITEMS[id].slot]), can = slot ? Object.keys(RECIPES).filter((id) => ITEMS[id].slot === slot) : [];
      return `<div class="doll"><div>${['vanity', 'armor', 'weapon', 'bag'].map(cell).join('')}</div><figure><canvas id="doll" width="10" height="10" aria-hidden="true"></canvas></figure><div>${['axe', 'pick', 'knife', 'rod'].map(cell).join('')}</div></div>
      <ul class="stats"><li><b>${Math.round(me.hp)}</b>Health</li><li><b>${S.power(me, 'weapon')}</b>Hits for</li><li><b>${Math.round(S.power(me, 'armor') * 100)}%</b>Armour</li><li><b>${S.room(me)}</b>Carries</li></ul>
      ${slot ? `<h2 id="fits">${SLOTS[slot].name}</h2>${me.eq[slot] ? '' : `<p class="note">${CRUDE[slot] ? `${CRUDE[slot]}. It cannot be lost.` : 'Nothing yet.'}</p>`}<ul class="rows">${me.eq[slot] ? row(me.eq[slot], true) : ''}${list.map((id) => row(id)).join('')}</ul>
      <p class="note">What you can make for it:</p><div class="chips">${can.map((id) => `<button class="chip" data-make="${id}">${icon(id, 24)}${ITEMS[id].name}</button>`).join('')}</div>`
      : list.length ? `<h2>In your bag${m ? ' and treasure' : ''}</h2><ul class="rows">${list.map((id) => row(id)).join('')}</ul>` : `<p class="note">Tap a slot to see what fits it.${me.mount ? ` You also own a ${D.MOUNTS[me.mount].name.toLowerCase()}.` : ''}</p>`}`;
    },

    bag(w, me, ui) {
      const items = byWorth(me.inv), it = me.inv[ui.sel] ? ui.sel : null, m = S.cityAt(w, me), far = !marketOf(w, me.x, me.y), can = Object.entries(BUILDINGS.market.in).every(([id, n]) => S.stock(me, null, id) >= n);
      return `${offersFor(w, me)}
      <div class="room">${bar(S.load(me) / S.room(me), `${S.load(me)} of ${S.room(me)}`)}${items.length && m ? btn('Put in treasure', 'stowAll', { m: m.id }, 'main') : ''}</div>
      ${items.length ? tilesOf(w, me, items, it) : '<p class="note">Your bag is empty.</p>'}
      ${it ? `<div class="sheet">${picked(it, `${me.inv[it]} carried, worth ${num(S.priceFor(me, it) * me.inv[it])}${ITEMS[it].slot ? `. ${does(it)}` : ''}`, w, me)}<div class="acts">${ITEMS[it].slot ? btn('Wear', 'equip', { id: it }, 'main') : ''}${ITEMS[it].heal ? btn('Use', 'use', { id: it }, 'main') : ''}${m ? btn('Put in treasure', 'stow', { id: it, n: me.inv[it], m: m.id }) : ''}${S.cannotRecycle(w, me, it) ? '' : btn('Take apart', 'recycle', { id: it, n: 1 })}<button data-make="${D.baseOf(it)}">Uses</button></div></div>` : ''}
      ${far && can ? '<h2>Found a city</h2><p>You carry all that a new market needs.</p><div class="acts"><button class="main" data-place="market">Choose a spot</button></div>' : ''}
      ${me.paving || S.stock(me, null, 'block') || S.stock(me, null, 'plank') > 1 ? road(w, me) : ''}`;
    },

    skills: (w, me) => `<ul class="crafts">${Object.entries(PROFESSIONS).map(([k, n]) => `<li>${bar(me.skills[k] / 100, n, me.skills[k])}</li>`).join('')}</ul>
      <p class="note">You learn by doing. Hard work teaches more than easy work.</p>`,

    today: (w, me) => (me.daily ? todays(w, me) : '<p class="note">The first ones come soon.</p>'),
  },

  craft: (w, me, ui) => craftPage(w, me, ui, { btn, esc, num, clock }),

  market: {
    sell(w, me, ui) {
      const m = S.marketNear(w, me), box = S.chest(me, m), ids = byName([...new Set([...Object.keys(me.inv), ...Object.keys(box)])]), mine = w.listings.filter((l) => l.m === m.id && l.by === me.id);
      const id = ids.includes(ui.sel) ? ui.sel : null, a = S.count(me.inv, id), b = S.count(box, id), v = id && S.priceFor(me, id), n = Math.max(1, Math.min(a + b, ui.qty ?? a + b)), price = ui.price ?? Math.round(v * 20) / 10;
      return `${ids.length ? `${tilesOf(w, me, ids.map((k) => [k, S.count(me.inv, k) + S.count(box, k)]), id)}${id ? '' : `<p class="note">Tap what you want to sell, or to give to ${m.name}.</p>`}` : '<p class="note">You have nothing here yet, neither in your bag nor in your treasure.</p>'}
      ${id ? `<div class="sheet">${picked(id, `${a ? `${a} carried` : ''}${a && b ? ', ' : ''}${b ? `${b} in your treasure` : ''}`, w, me)}${v < ITEMS[id].value ? '<p class="hot">Honest hands get only half for stolen goods.</p>' : ''}
        <div class="acts"><label>How many <input id="qty" type="number" inputmode="numeric" min="1" max="${a + b}" value="${n}"></label>${btn('Give', 'give', { id, n: '#qty' }, 'main')}${btn(`Sell for ${num(v)}`, 'sell', { id, n: '#qty' })}</div>
        <div class="acts"><label>Or ask for <input id="price" type="number" inputmode="decimal" min="${v}" max="${v * D.MARKUP}" step="0.1" value="${price}"></label>${btn('Put up for sale', 'list', { id, n: '#qty', price: '#price' })}</div><p class="dim">Prices are for one. Settlers may pay ${num(v)} to ${num(v * D.MARKUP)}.</p></div>` : ''}
      ${mine.length ? `<h2>Your offers</h2><ul class="rows">${mine.map((l) => `<li>${pic(l.item)}<span class="grow">${name(l.item)} × ${l.n}${hot(w, me, l.item)}</span>${coin(l.price)}${btn('Take back', 'cancel', { offer: l.id })}</li>`).join('')}</ul>` : ''}`;
    },
    buy(w, me, ui) {
      const m = S.marketNear(w, me), others = w.listings.filter((l) => l.m === m.id && l.by !== me.id), shelf = Object.keys(m.shelf).filter((id) => ITEMS[id]), ids = byName([...new Set([...others.map((l) => l.item), ...shelf])]);
      const deals = (id) => others.filter((l) => l.item === id).sort((a, b) => a.price - b.price), cost = (id) => deals(id)[0]?.price ?? S.priceFor(me, id) * D.MARKUP, id = ids.includes(ui.sel) ? ui.sel : null, l = id && deals(id)[0], stock = S.count(m.shelf, id), v = id && S.priceFor(me, id);
      return `${ids.length ? tilesOf(w, me, ids.map((k) => [k, deals(k).reduce((a, o) => a + o.n, 0) + S.count(m.shelf, k)]), id, (k) => num(cost(k))) : '<p class="note">Nothing yet. The shelf fills as people sell.</p>'}
      ${id ? `<div class="sheet">${picked(id, `${l ? `${deals(id).reduce((a, o) => a + o.n, 0)} from settlers` : ''}${l && stock ? ', ' : ''}${stock ? `${stock} on the shelf` : ''}`, w, me)}<div class="acts">${l ? `${btn(`Buy 1 for ${num(l.price)}`, 'take', { offer: l.id, n: 1 }, 'main', me.coins < l.price)}${l.n >= 5 ? btn(`5 for ${num(l.price * 5)}`, 'take', { offer: l.id, n: 5 }, '', me.coins < l.price * 5) : ''}` : btn(`Buy 1 for ${num(v * D.MARKUP)}`, 'buy', { id, n: 1 }, 'main', me.coins < v * D.MARKUP)}</div></div>` : ''}
      <p class="note">The market buys at base price and sells at ${D.MARKUP} times that. Settlers trade anywhere in between, less a tax of ${Math.round(D.TAX * 100)}%.</p>`;
    },
    stables: (w, me) => (ruined(S.marketNear(w, me)) ? '<p class="note">Only a living city keeps stables.</p>' : `<ul class="rows">${Object.entries(D.MOUNTS).map(([id, b]) => { const has = me.mount && D.MOUNTS[me.mount].speed >= b.speed; return `<li><div class="grow"><b>${b.name}</b><div class="dim">${Math.round((b.speed - 1) * 100)}% faster than on foot</div></div>${has ? `<span class="dim">${me.mount === id ? 'Yours' : 'Yours is faster'}</span>` : btn(num(b.price), 'mount', { id }, 'price', me.coins < b.price)}</li>`; }).join('')}</ul><p class="note">A mount is yours for good, even if you die. You ride once you are under way, unless you swim, lay road or were just hurt.</p>`),
  },

  pile: {
    goods(w, me, ui) {
      const m = S.market(w, ui.at), box = S.chest(me, m), bag = byWorth(me.inv), room = S.chestRoom(w, me, m), used = S.chestLoad(me, m), [from, id] = ui.sel?.split(':') ?? [], n = from === 'bag' ? S.count(me.inv, id) : from === 'box' ? S.count(box, id) : 0;
      const grid = (k, list) => tilesOf(w, me, list, from === k ? id : null).replaceAll('data-sel="', `data-sel="${k}:`), some = (does) => [...new Set([1, 10, n])].filter((k) => k <= n).map((k) => btn(`${does === 'stow' ? 'Put in' : 'Take'} ${k === n && n > 1 ? `all ${n}` : k}`, does, { id, n: k, m: m.id }, k === n ? 'main' : '')).join('');
      const elsewhere = w.markets.filter((o) => o !== m && (S.treasure(me, o) || S.chestLevel(w, me, o)));
      return `${offersFor(w, me)}
      <div class="room"><b class="worth">${num(S.treasure(me, m))}</b><span class="grow dim">${me.home === m.id ? `${num(me.coins)} in coins, the rest in goods` : `in goods. Your coins lie in ${S.market(w, me.home).name}`}</span>${ruined(m) ? '' : '<button data-place="pile">Move it</button>'}</div>
      <div class="room">${bar(used / room, `${used} of ${room}`)}${bag.length ? btn('Put in all I carry', 'stowAll', { m: m.id }, 'main', used >= room) : ''}</div>
      ${Object.keys(box).length ? grid('box', byWorth(box)) : '<p class="note">No goods here yet.</p>'}
      ${bag.length ? `<h2>In your bag</h2>${grid('bag', bag)}` : ''}
      ${n ? `<div class="sheet">${picked(id, `${n} ${from === 'bag' ? 'carried' : 'in here'}, worth ${num(S.priceFor(me, id) * n)}`, w, me)}<div class="acts">${some(from === 'bag' ? 'stow' : 'fetch')}</div></div>` : ''}
      ${elsewhere.length ? `<h2>Elsewhere</h2><ul class="rows">${elsewhere.map((o) => `<li><div class="grow"><b>${o.name}</b><div class="dim">Worth ${coin(S.treasure(me, o))}, ${tiles(dist(o, me))} away</div></div>${btn('Walk', 'go', me.piles[o.id] ? { x: me.piles[o.id].x + 1, y: me.piles[o.id].y } : { x: o.x, y: o.y + 1.4 })}</li>`).join('')}</ul>` : ''}`;
    },
    chest(w, me, ui) {
      const m = S.market(w, ui.at), level = S.chestLevel(w, me, m), now = D.CHESTS[level], next = D.CHESTS[level + 1];
      return `<p>You have a ${now.name.toLowerCase()} with room for ${now.room}. You keep it even if you die. But everyone can see what is in it, make you an offer, or try to steal some.</p>
      ${!next ? '<p class="note">This is the largest chest there is.</p>' : !level ? `<h2>${next.name}, room for ${next.room}</h2><p>Build a house in ${m.name} and your box becomes a proper chest. After that you can keep upgrading it.</p>` : `<h2>${next.name}, room for ${next.room}</h2>
        <ul class="rows">${Object.entries(next.in).map(([id, n]) => { const have = S.stock(me, m, id); return `<li>${pic(id)}<span class="grow ${have >= n ? 'ok' : 'short'}"><b>${ITEMS[id].name}</b> ${Math.min(have, n)} of ${n}</span>${have < n ? `<button data-ask="${id}" data-n="${n - have}">Ask for ${n - have}</button>` : ''}</li>`; }).join('')}<li><span class="grow ${me.coins >= next.coins ? 'ok' : 'short'}"><b>Coins</b> ${num(next.coins)}</span></li></ul>
        <div class="acts">${btn('Upgrade', 'upgrade', { m: m.id }, 'main', !!S.cannotUpgrade(w, me, m))}<span class="dim">The goods and the coins are used up.</span></div>`}`;
    },
    log: (w, me, ui) => logged(w, me, S.market(w, ui.at)),
  },

  quests: {
    wanted(w, me) {
      const m = S.marketNear(w, me), here = m ? w.quests.filter((q) => q.m === m.id) : [], far = w.quests.filter((q) => q.m !== m?.id && q.by !== me.id), own = w.quests.filter((q) => q.by === me.id && q.m !== m?.id);
      const row = (q, near) => {
        const o = S.market(w, q.m), left = q.want - q.got, n = Math.min(left, near ? S.holding(me, m, q.item) : 0), mine = q.by === me.id;
        return `<li>${pic(q.item)}<div class="grow"><b>${left} ${low(q.item)}</b> <span class="dim">for ${q.by ? (mine ? 'you' : S.settler(w, q.by).name) : `the city${near ? '' : ` of ${o.name}`}`}</span><div class="dim">${coin(q.each)} each, ${near ? '' : `at ${o.name}, ${tiles(dist(o, me))} away, `}${clock(q.ends - w.t)} left</div></div>${mine ? btn('Withdraw', 'cancel', { quest: q.id }) : near ? (n ? btn(`Deliver ${n}`, 'deliver', { quest: q.id, n }, 'main') : '') : btn('Walk', 'go', { x: o.x, y: o.y + 1.4 })}</li>`;
      };
      return `${here.length ? `<ul class="rows">${here.map((q) => row(q, true)).join('')}</ul>` : '<p class="note">Nobody here needs anything right now.</p>'}
      ${own.length ? `<h2>Yours elsewhere</h2><ul class="rows">${own.map((q) => row(q, false)).join('')}</ul>` : ''}
      ${far.length ? `<h2>Elsewhere</h2><ul class="rows">${far.sort((a, b) => dist(S.market(w, a.m), me) - dist(S.market(w, b.m), me)).slice(0, 20).map((q) => row(q, false)).join('')}</ul>` : ''}`;
    },
    today: (w, me) => PAGES.me.today(w, me),
    post(w, me, ui) {
      const f = (ui.ask ??= { id: 'plank', n: 5, each: '' }), v = ITEMS[f.id].value, each = f.each || Math.round(v * 15) / 10;
      return `<div class="sheet flat"><label>Ask for <select id="ask-id">${Object.values(ITEMS).map((i) => `<option value="${i.id}"${i.id === f.id ? ' selected' : ''}>${i.name}</option>`).join('')}</select></label>
      <label>How many <input id="ask-n" type="number" inputmode="numeric" min="1" value="${f.n}"></label><label>Reward for each <input id="ask-each" type="number" inputmode="decimal" min="${v}" max="${v * D.MARKUP}" step="0.1" value="${each}"></label>
      <div class="acts">${btn('Post it', 'post', { id: f.id, n: '#ask-n', each: '#ask-each' }, 'main')}<span class="dim"><span id="ask-sum">${num(f.n * each)}</span> coins are set aside now</span></div></div>`;
    },
  },

  build(w, me) {
    const here = marketOf(w, me.x, me.y), m = S.marketNear(w, me) ?? here;
    return `${Object.entries(BUILDINGS).map(([k, b]) => { const have = (id) => S.stock(me, k === 'market' ? null : m, id); return `<h2>${b.name}</h2><p class="note">${b.text}</p><div class="parts">${parts(b.in, have)}</div>${k === 'market' ? '<p class="note">It uses only what you carry: take it all into the wild, then choose the spot from your bag.</p>' : `<div class="acts"><button class="main" data-place="${k}">Choose a spot</button></div>`}`; }).join('')}
    ${road(w, me)}`;
  },

  city(w, me) {
    const m = marketOf(w, me.x, me.y) ?? S.marketNear(w, me, 999), top = S.board(w, m), most = Math.max(200, ...Object.values(m.supplies)), near = S.marketNear(w, me) === m;
    const folk = w.settlers.filter((s) => s.home === m.id).length, built = w.buildings.filter((b) => b.market === m.id), lost = built.filter((b) => b.look < 0.55).length;
    return `<h2 class="big">${m.name}</h2>
    ${ruined(m) ? '<p>This is a ruin. It has no zone, so anyone here can be attacked. Give it supplies and the zone comes back.</p>' : `<p>Its zone reaches ${m.reach.toFixed(1)} tiles. ${folk === 1 ? 'One settler lives' : `${folk || 'No'} settlers live`} here${built.length ? `, with ${built.length} built${lost ? ` and ${lost} of those abandoned` : ''}` : ''}.</p>`}
    <ul class="crafts">${Object.entries(SUPPLIES).map(([k, s]) => `<li>${bar(m.supplies[k] / most, s.name, num(m.supplies[k]))}</li>`).join('')}</ul>
    <p class="note">Upkeep uses up 63% of each a day. Four in balance reach much further than one large pile.</p>
    <h2>Who holds it up</h2>
    ${top.length ? `<ol class="crafts">${top.slice(0, 8).map((o, i) => `<li>${bar(o.v / top[0].v, `${i + 1}. ${esc(o.name)}`, num(o.v), o.id === me.id ? 'gold' : '')}</li>`).join('')}</ol>` : '<p class="note">Nobody has given anything lately.</p>'}
    ${me.home === m.id ? `<p class="note">This is your home. ${ruined(m) ? 'While it is a ruin, you wake in the nearest living city instead.' : 'You wake here if you die.'}</p>` : btn('Make this my home', 'settle', {}, '', !near)}`;
  },

  world: {
    map: () => '<canvas id="map" width="480" height="480" aria-label="Map of the world. Red marks are living markets, grey ones are abandoned."></canvas>',
    places: (w, me) => `${prices(w, me)}${lairs(w, me)}`,
    coins(w) {
      const e = w.econ, days = e.days.slice(-8);
      return `<ul class="facts"><li><span>In settlers’ hands</span><b>${num(S.circulating(w))}</b></li><li><span>Made by market purchases</span><b>${num(e.made.sales)}</b></li><li><span>Made by city quests</span><b>${num(e.made.cityQuests)}</b></li><li><span>Made by daily quests</span><b>${num(e.made.daily)}</b></li><li><span>Spent at the ${D.MARKUP}× shelf, gone</span><b>${num(e.burned.shop)}</b></li><li><span>Spent on mounts, gone</span><b>${num(e.burned.mounts)}</b></li><li><span>Spent on chests, gone</span><b>${num(e.burned.chests)}</b></li><li><span>Tax on settler sales, gone</span><b>${num(e.burned.tax)}</b></li>${e.burned.left ? `<li><span>Taken along by those who left</span><b>${num(e.burned.left)}</b></li>` : ''}<li><span>Settlers now pay, times base</span><b>${e.index.toFixed(2)}×</b></li></ul>
      ${days.length > 1 ? `<table><thead><tr><th>Day</th><th>Coins</th><th>Prices</th><th>Living cities</th></tr></thead><tbody>${days.map((d, i) => `<tr><td>${e.days.length - days.length + i}</td><td>${num(d.coins)}</td><td>${d.index.toFixed(2)}×</td><td>${d.reach.filter((r) => r > 0).length} of ${d.markets}</td></tr>`).join('')}</tbody></table>` : ''}`;
    },
  },

  menu: (w, me, ui) => `<button id="help">Rules and controls</button>
    <h2>Start again</h2><label class="line">World number <input id="seed" type="number" inputmode="numeric" min="1" value="${ui.seed ?? w.seed}"></label>
    <p class="note">The same number always gives the same land.</p><button id="reset-button">Reset world</button>`,
};

function offersFor(w, me) {
  const bids = w.bids.filter((b) => b.to === me.id), sent = w.bids.filter((b) => b.by === me.id), name = (id) => S.settler(w, id).name;
  return `${bids.length ? `<h2>Offers for your things</h2><ul class="rows">${bids.map((b) => { const o = S.market(w, b.m), short = S.count(me.chests[b.m], b.item) < b.n; return `<li><div class="grow"><b>${b.n} ${low(b.item)}</b> <span class="dim">for ${esc(name(b.by))}</span><div class="dim">${coin(b.price * b.n)} coins, ${num(b.price / S.priceFor(me, b.item))}× base, in ${o.name}${short ? '. You no longer have that many' : ''}</div></div>${btn('Accept', 'answer', { bid: b.id, yes: true }, 'main', short)}${btn('Decline', 'answer', { bid: b.id, yes: false })}</li>`; }).join('')}</ul>` : ''}
    ${sent.length ? `<h2>Offers you made</h2><ul class="rows">${sent.map((b) => `<li><div class="grow"><b>${b.n} ${low(b.item)}</b> <span class="dim">from ${esc(name(b.to))}</span><div class="dim">${coin(b.price * b.n)} coins set aside, ${clock(b.ends - w.t)} left</div></div>${btn('Withdraw', 'cancel', { bid: b.id })}</li>`).join('')}</ul>` : ''}`;
}
function todays(w, me) {
  return `<ul class="deeds">${me.daily.list.map((q) => daily(w, me, q)).join('')}</ul><p class="note">New ones in ${clock(D.DAY - (w.t % D.DAY))}.</p>`;
}
function road(w, me) {
  return `<h2>Road</h2><p class="note">Everyone travels ${Math.round((D.ROAD_SPEED - 1) * 100)}% faster on it. You lay it as you walk: 1 stone block a tile, or 2 planks over water. You carry ${S.stock(me, null, 'block')} blocks and ${S.stock(me, null, 'plank')} planks.</p>
    <div class="acts">${me.paving ? btn('Stop laying road', 'pave', { on: false }, 'main') : btn('Lay road as I walk', 'pave', { on: true })}</div>
    ${me.paving ? `<div class="acts">${w.markets.filter((o) => dist(o, me) > 4).sort((a, b) => dist(a, me) - dist(b, me)).slice(0, 3).map((o) => btn(`Towards ${o.name}`, 'go', { x: o.x, y: o.y + 1.4 })).join('')}</div>` : ''}`;
}

// What someone else keeps, and what you would pay for it.
function another(w, me, ui, s, m) {
  const items = Object.entries(s.chests[m.id] ?? {}).sort((a, b) => ITEMS[b[0]].value * b[1] - ITEMS[a[0]].value * a[1]), it = s.chests[m.id]?.[ui.want] ? ui.want : null, v = it && S.priceFor(me, it), has = it && s.chests[m.id][it];
  const n = Math.max(1, Math.min(has || 1, ui.bidN ?? 1)), price = ui.bidPrice ?? Math.round((v || 1) * 20) / 10;
  return `<div class="room"><b class="worth">${num(S.treasure(s, m))}</b><span class="grow dim">${s.home === m.id ? `${num(s.coins)} in coins, the rest in goods` : 'all of it in goods'}</span></div>
    ${items.length ? tilesOf(w, me, items, it).replaceAll('data-sel=', 'data-want=') : '<p class="note">There are no goods in it.</p>'}
    ${it ? `<div class="head">${pic(it)}<div><h3>${ITEMS[D.baseOf(it)].name}</h3><p class="dim">${has} in there${hot(w, me, it)}</p></div></div>` : ''}
    ${it ? `${sneaking(w, me, s, m, it, has)}<div class="sheet"><label>How many <input id="bid-n" type="number" inputmode="numeric" min="1" max="${has}" value="${n}"></label><label>Offer for each <input id="bid-price" type="number" inputmode="decimal" min="${v}" max="${v * D.MARKUP}" step="0.1" value="${price}"></label><div class="acts">${btn('Make the offer', 'bid', { to: s.id, id: it, n: '#bid-n', price: '#bid-price', m: m.id }, 'main')}<span class="dim"><span id="bid-sum">${num(n * price)}</span> coins are set aside. From ${num(v)} to ${num(v * D.MARKUP)} each</span></div></div>` : items.length ? '<p class="note">Pick something to offer coins for it, or to steal it.</p>' : ''}
    ${offersFor(w, me)}`;
}

// What happened to your treasure here, newest first. Of a theft it says what is gone, not who has it.
const DEED = { in: 'Put in', out: 'Taken out', stolen: 'Stolen', back: 'Taken back by its owner' };
function logged(w, me, m) {
  const list = me.log.filter((e) => e.m === m.id || e.m === null).slice(0, 12), day = (t) => Math.floor(t / D.DAY) + 1, now = day(w.t);
  const when = (t) => (w.t - t < 60 ? 'just now' : day(t) === now ? `${Math.floor((w.t - t) / 60)} min ago` : `day ${day(t)}`);
  return list.length ? `<ul class="rows log">${list.map((e) => `<li${e.k === 'stolen' ? ' class="gone"' : ''}><span class="grow"><b>${DEED[e.k]}</b> ${num(e.n)} ${e.id === 'coins' ? 'coins' : low(e.id)}${e.m === null ? ' from your bag' : ''}</span><span class="dim">${when(e.t)}</span></li>`).join('')}</ul><p class="note">Newest first. It does not say who was at your treasure.</p>` : '<p class="note">Nothing has gone in or out yet.</p>';
}

// How likely you are to get away with it.
function sneaking(w, me, s, m, it, has) {
  const back = ITEMS[it].from === me.id, n = Math.min(has, S.handful(me, it), Math.max(1, S.room(me) - S.load(me))), busy = me.task?.k === 'steal', full = S.load(me) >= S.room(me);
  const near = dist(s, me) < 4 ? `${esc(s.name)} is standing right there.` : S.wary(w, s) > 0.4 ? `${esc(s.name)} is on the lookout.` : '';
  return `<div class="sheet"><div class="acts">${btn(busy ? 'Reaching in…' : back ? `Take back ${n}` : `Steal ${n}`, 'steal', { from: s.id, id: it, m: m.id }, back ? 'main' : 'steal', busy || full)}<span class="dim">${full ? 'Your bag is full.' : `${Math.round(S.stealChance(w, me, s, it, m.id) * 100)}% to get away with it. ${near}`}</span></div>${back ? `<p>This is yours. ${esc(s.name)} has it, but nobody can blame you for taking it back.</p>` : S.isHot(it) ? `<p class="hot">It was stolen from ${esc(S.settler(w, ITEMS[it].from)?.name ?? 'someone')} before.</p>` : ''}</div>`;
}

// Where a settler you are looking for can be found, as far as anyone can tell.
function whereabouts(w, me, o) {
  const m = marketOf(w, o.x, o.y);
  return m ? `${o.name} is safe in ${m.name} for now.` : `${o.name} is out in the wild, ${tiles(dist(o, me))} away.`;
}
function daily(w, me, q) {
  const done = q.got >= q.want, o = q.k === 'defeat' && S.settler(w, q.id), m = q.m && S.market(w, q.m), it = q.id && ITEMS[q.id] && low(q.id);
  const [title, text] = {
    gather: () => [`Gather ${q.want} ${it}`, ''],
    craft: () => [`Make ${q.want} ${it}`, ''],
    give: () => [`Give a city goods worth ${q.want}`, ''],
    hunt: () => [`Kill ${q.want > 1 ? q.want : 'a'} ${D.ANIMALS[q.id].name.toLowerCase()}${q.want > 1 ? 's' : ''}`, ''],
    defeat: () => [`Defeat ${esc(o.name)}`, me.shadow > 0.15 ? `${esc(o.name)} wants what is yours.` : `${esc(o.name)} has far more than anyone needs.`],
    rob: () => [`Steal goods worth ${q.want}`, 'Or take them from the fallen. They carry what should be yours.'],
    strip: () => [`Gather ${q.want} ${it} around ${m.name}`, `Why should ${m.name} have it?`],
  }[q.k]();
  const more = done ? '' : `${text}${o ? ` ${whereabouts(w, me, o)}` : ''}`, go = done ? '' : o && !S.safe(w, o) ? btn('Go there', 'go', { x: o.x, y: o.y }) : m ? btn('Go there', 'go', { x: m.x, y: Math.min(D.SIZE - 1, m.y + m.reach + 2) }) : '';
  return `<li>${bar(q.got / q.want, title, `${done ? 'Done' : `${Math.floor(q.got)}/${q.want}`} ${coin(q.pay)}`, done ? 'gold' : '')}${more || go ? `<div class="line"><span class="dim">${more}</span>${go}</div>` : ''}</li>`;
}

function lairs(w, me) {
  const known = w.camps.filter((c) => c.seen[me.id]).sort((a, b) => dist(a, me) - dist(b, me));
  return `<h2>Goblin lairs</h2>${known.length ? `<ul class="rows">${known.map((c) => `<li><div class="grow"><b>${c.name}</b><div class="dim">${tiles(dist(c, me))} away. ${feeling(bond(c, me))}</div></div>${btn('Walk', 'go', { x: c.x, y: Math.min(D.SIZE - 1, c.y + 7) })}</li>`).join('')}</ul>` : '<p class="note">You know of none. You learn where one is by coming close to it, or when its goblins rob your city.</p>'}
    <p class="note">What goblins steal ends up in the chest in their lair. They attack when they want what you carry more than they fear you, and they fear a group more than one alone. Gifts win them over. Blows and theft do the opposite.</p>`;
}

function prices(w, me) {
  return `<h2>Markets</h2><ul class="rows">${[...w.markets].sort((a, b) => dist(a, me) - dist(b, me)).map((m) => `<li><div class="grow"><b>${m.name}</b> <span class="dim">${ruined(m) ? 'a ruin' : people(w.settlers.filter((s) => s.home === m.id).length)}</span><div class="dim">${tiles(dist(m, me))} away, ${ruined(m) ? 'no zone' : `reaches ${m.reach.toFixed(0)}`}, ${w.listings.filter((l) => l.m === m.id).length} offers</div></div>${btn('Walk', 'go', { x: m.x, y: m.y + 1.4 })}</li>`).join('')}</ul>`;
}

export function page(w, me, ui) {
  const p = PAGES[ui.tab], sub = subOf(me, ui);
  return ui.tab === 'pile' && ui.look !== me.id ? another(w, me, ui, S.settler(w, ui.look), S.market(w, ui.at)) : (sub ? p[sub] : p)(w, me, ui);
}
export function nextStep(w, me) { const s = STEPS.find(([, , done]) => !done(w, me)); return s ? `<b>${s[0]}</b>${s[1]}` : ''; }

// The nearest spot where a building may stand, to start choosing from.
export function firstSpot(w, me, k) {
  let best = null, top = 99;
  for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) {
    const x = Math.floor(me.x) + dx + 0.5, y = Math.floor(me.y) + dy + 0.5, d = Math.hypot(dx, dy);
    if (d >= 1.5 && d < top && /^(null|You need)/.test(S.cannotBuild(w, me, k, x, y))) { top = d; best = { k, x, y }; }
  }
  return best ?? { k, x: Math.floor(me.x + 2) + 0.5, y: Math.floor(me.y) + 0.5 };
}

// Shown while a spot for a building is being chosen on the map.
export function placing(w, me, p) {
  if (p.k === 'pile') {
    const m = S.market(w, p.m), now = me.piles[p.m], same = !now || (now.x === p.x && now.y === p.y), why = S.cannotPile(w, me, m, p.x, p.y);
    return { title: 'A new place for your treasure', text: same ? `Tap anywhere inside the zone of ${m.name}.` : why ?? 'This spot is fine.', action: `<div class="acts"><button class="main" data-place="yes"${why || same ? ' disabled' : ''}>Put it here</button><button data-place="no">Leave it</button></div>` };
  }
  const why = S.cannotBuild(w, me, p.k, p.x, p.y);
  return { title: `A spot for the ${BUILDINGS[p.k].name.toLowerCase()}`, text: why ?? 'This spot is fine.', action: `<div class="acts"><button class="main" data-place="yes"${why ? ' disabled' : ''}>Build here</button><button data-place="no">Not now</button></div>` };
}

// A line about whatever is under the finger or the mouse.
// How a lair feels about you, and small gifts of what you carry to change that.
const feeling = (b) => (b >= D.FRIENDS ? 'They call you a friend.' : b >= D.AT_PEACE ? 'They start no fights with you.' : b > 0.05 ? 'They have begun to like you.' : b > -0.05 ? 'They do not know you.' : b > -0.5 ? 'They bear you a grudge.' : 'They hate you.');
function gifts(me, c) {
  const list = Object.entries(me.inv).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return list.map(([id, n]) => btn(`Give ${Math.min(5, n)} ${low(id)}`, 'offer', { camp: c.id, id, n: Math.min(5, n) })).join('');
}
export function describe(w, me, p) {
  if (p.k === 'goblin') {
    const a = w.animals.find((o) => o.id === p.id), c = a && w.camps.find((o) => o.id === a.camp);
    if (!c) return null;
    const fear = fearOf(w, a, me), greed = greedOf(c, me), mood = a.sack ? 'It is running home with a full sack.' : fear > greed * D.TERROR ? 'It is terrified of you.' : fear >= greed ? 'It is afraid of you.' : bond(c, me) >= D.AT_PEACE ? 'It lets you be.' : 'It is not afraid of you, and it wants what you carry.';
    return { title: `Goblin of ${c.name}`, text: `${a.hat ? `It wears ${/^[aeiou]/.test(low(a.hat)) ? 'an' : 'a'} ${low(a.hat)}. ` : ''}${mood} ${feeling(bond(c, me))}`, action: `<div class="acts">${btn('Attack', 'hunt', { id: a.id }, 'main')}${gifts(me, c)}</div>` };
  }
  if (p.k === 'lair') {
    const c = w.camps.find((o) => o.id === p.id);
    if (!c) return null;
    const n = w.animals.filter((a) => a.camp === c.id && dist(a, c) < 9).length, close = dist(c, me) <= D.GIFT_RANGE;
    return { title: c.name, text: `${n ? `${n} ${n === 1 ? 'goblin is' : 'goblins are'} here.` : 'Nobody is guarding it.'} ${feeling(bond(c, me))}${close ? '' : ' Come closer to give them something.'}`, action: `<div class="acts">${btn('Open the chest', 'open', { id: c.id }, 'main')}${close ? gifts(me, c) : ''}</div>` };
  }
  if (p.k === 'settler') { const s = S.settler(w, p.id); if (!s) return null; const v = S.carriedValue(s); return { title: `${s.name}, level ${S.level(s)}`, text: `${S.safe(w, s) ? 'Safe inside a zone' : 'Outside every zone'}. ${s.eq.vanity ? `Wearing ${/^[aeiou]/.test(low(s.eq.vanity)) ? 'an' : 'a'} ${low(s.eq.vanity)}. ` : ''}Carrying and wearing about ${num(v)} coins’ worth.`, action: `<div class="acts">${btn('Attack', 'attack', { id: s.id }, 'main', S.safe(w, s) || S.safe(w, me))}${btn('Pick their pocket', 'steal', { from: s.id }, 'steal', me.task?.k === 'steal' || S.load(me) >= S.room(me))}</div>` }; }
  if (p.k === 'building') { const b = w.buildings.find((o) => o.id === p.id); if (!b) return null; return { title: BUILDINGS[b.k].name, text: `Built by ${b.owner === me.id ? 'you' : S.settler(w, b.owner)?.name ?? 'someone who has moved away'}. ${b.look < 0.55 ? 'Abandoned: no zone covers it.' : 'In good order.'}` }; }
  if (p.k === 'spent') return { title: p.name, text: p.text };
  return null;
}

