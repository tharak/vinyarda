// The pages that open over the map. Each is a function from the world to HTML; buttons carry the
// command they send in data-do and data-args. Skills, items, actions and tabs have their names beside
// their pictures. Everything else is a picture or a number that keeps its words in aria-label, and
// main.js shows them to whoever holds a finger or the mouse on it.
import * as D from '../sim/data.js';
import { dist, goalOf, marketOf, ruined } from '../sim/world.js';
import { awe, band, baseAt, bond, cannotClaim, cannotRecruit, cowed, eats, escort, fearOf, fondness, greedOf, hungry, larder, priceOf, towerOf } from '../sim/towers.js';
import * as S from '../sim/sim.js';
import { craftPage } from './tree.js';
import { icon, sign } from './icons.js';
import { CRAFT_SIGN, row as says, spoken } from './say.js';
import { SUPPLY_SIGN } from './wave.js';

const { ITEMS, RECIPES, SUPPLIES, BUILDINGS, PROFESSIONS, SLOTS } = D;
// Pages that hold a lot have tabs, and show one part at a time. Each is a name and a sign.
const TABS = {
  me: { gear: ['Gear', 'helm'], bag: ['Bag', 'satchel'], skills: ['Skills', 'star'], today: ['Today', 'sun'] },
  market: { sell: ['Sell', 'coins'], buy: ['Buy', 'basket'], stables: ['Stables', 'horse'] },
  pile: { goods: ['Goods', 'sack'], chest: ['Chest', 'chest'], log: ['Log', 'book'] },
  quests: { wanted: ['Wanted', 'scroll'], today: ['Today', 'sun'], post: ['Post', 'quill'] },
  world: { map: ['Map', 'map'], places: ['Places', 'castle'], coins: ['Coins', 'coins'] },
};
export const tabsOf = (me, ui) => (ui.tab === 'pile' && ui.look !== me.id ? null : TABS[ui.tab] ?? null);
export function subOf(me, ui) { const t = tabsOf(me, ui); return t && (t[ui.sub?.[ui.tab]] ? ui.sub[ui.tab] : Object.keys(t)[0]); }
// What a page is called, the sign that stands for it, and whether its name is worth showing.
export function title(w, me, ui) {
  const m = S.marketNear(w, me), at = (m?.tower && m) || (marketOf(w, me.x, me.y) ?? S.marketNear(w, me, 999)), other = ui.tab === 'pile' && ui.look !== me.id && S.settler(w, ui.look);
  return { me: { text: 'You' }, world: { text: 'The world' }, craft: ITEMS[ui.item] ? { text: ITEMS[ui.item].name, sign: 'anvil', named: true, about: `${use(ui.item)}${fact('coins', num(ITEMS[ui.item].value), 'Worth')}` } : { text: 'Craft', sign: 'anvil', named: true }, menu: { text: 'Menu', sign: 'ask', named: true }, market: { text: `${m?.name} market` }, city: { text: at?.tower ? 'Monsters' : at?.name, sign: ruined(at) ? 'ruin' : at.tower ? 'kobold_glad' : placeOf(w, at), named: true }, home: { text: m?.tower ? `Your ${S.towerAt(w, m).level === D.STAGE.castle ? 'castle' : 'tower'}` : 'Your house', sign: m?.tower ? placeOf(w, m) : 'house', named: true, about: m ? `<b>${m.name}</b>` : '' }, ...(buildsAt(w, me) ? { build: { text: towerOf(w, me).name, sign: `stage${towerOf(w, me).level}`, named: true } } : {}), pile: other ? { text: other.name, sign: 'chest', named: true } : { text: 'Your treasure' } }[ui.tab] ?? { text: D.SQUARE[ui.tab].name, sign: D.SQUARE[ui.tab].sign, named: true };
}

const placeOf = (w, m) => (m.tower ? `stage${S.towerAt(w, m).level}` : 'castle');
// Whether you stand by a tower of yours, so that building means building on to that.
export const buildsAt = (w, me) => { const c = towerOf(w, me); return !!c && dist(c, me) <= D.GIFT_RANGE; };
const STAND = ['ask', 'heart chest', 'coins scroll', 'people person', 'shield', `chest:${D.CHESTS.at(-1).room}`, 'swords ban'];   // what each stage is good for
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const num = (n) => (n >= 10000 ? `${+(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : (Math.round(n * 10) / 10).toLocaleString('en', { maximumFractionDigits: n < 100 ? 1 : 0 }));
const coin = (n) => `<b class="coin">${num(n)}</b>`;
const art = (id, size = 22) => (ITEMS[id] ? icon(id, size, 'sign') : sign(id, size));
// A picture with a number, and what it means for whoever asks.
const fact = (id, n, label, cls = '') => `<span class="fact ${cls}" role="img" aria-label="${esc(label)}">${art(id)}${n === '' ? '' : `<b>${n}</b>`}</span>`;
const btn = (face, label, name, args = {}, cls = '', off = false) => `<button class="${cls}" data-do="${name}" data-args="${esc(JSON.stringify(args))}" aria-label="${esc(label)}"${off ? ' disabled' : ''}>${face}</button>`;
// A button with a picture and the word for what it does, and a number if one matters.
const does = (id, word, n, ...rest) => btn(`${art(id, 21)}<span>${word}${n === '' ? '' : ` ${n}`}</span>`, ...rest);
const nameOf = (id) => ITEMS[D.baseOf(id)].name;
// The name of a thing in a list, how many there are, and what else matters below it.
const called = (id, n, facts) => `<div class="grow"><b class="name">${nameOf(id)}${n === '' ? '' : ` <span class="times">×${n}</span>`}</b><span class="facts">${facts}</span></div>`;
// A bar with what it is about inside, and how far along it is.
const bar = (f, face, end = '', cls = '', label = '') => `<span class="bar ${cls}"${label ? ` role="img" aria-label="${esc(label)}"` : ''}><i style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i><span>${face}</span>${end === '' ? '' : `<b>${end}</b>`}</span>`;
// A number with less and more on either side of it.
const field = (id, n, min, max, by, label, what) => `<span class="field" role="group" aria-label="${esc(label)}">${art(what, 24)}<button data-step="${-by}" data-for="${id}" aria-label="Less">−</button><input id="${id}" type="number" inputmode="decimal" min="${min}" max="${max}" step="any" value="${n}" aria-label="${esc(label)}"><button data-step="${by}" data-for="${id}" aria-label="More">+</button></span>`;
const half = (v) => Math.max(0.1, Math.round(v * 5) / 10);
const tiles = (n) => `${Math.round(n)} ${Math.round(n) === 1 ? 'tile' : 'tiles'}`;
const low = (id) => ITEMS[id].name.toLowerCase();
const pic = (id, size = 36) => `<span class="pic" role="img" aria-label="${esc(ITEMS[D.baseOf(id)].name)}">${icon(D.baseOf(id), size)}</span>`;
const nothing = (id, label) => `<p class="nothing" role="img" aria-label="${esc(label)}">${art(id, 44)}</p>`;
const rule = (id, label) => `<h2 aria-label="${esc(label)}">${art(id, 24)}</h2>`;
// Things side by side, each with how many there are. `under` is a word beneath it, such as a price.
const tilesOf = (w, me, list, sel, under = null) => `<div class="slots">${list.map(([id, n]) => `<button class="cell${ITEMS[id].from === me.id ? ' mine' : S.isHot(id) ? ' gone' : ''}" data-sel="${id}" aria-pressed="${sel === id}" aria-label="${esc(ITEMS[D.baseOf(id)].name)}${n ? `, ${n}` : ''}${ITEMS[id].from === me.id ? ', yours' : S.isHot(id) ? ', stolen' : ''}${under ? `, ${under(id)} coins` : ''}">${icon(D.baseOf(id), 34)}<span class="name">${nameOf(id)}</span>${n ? `<i>${n > 999 ? '999+' : n}</i>` : ''}${under ? `<span class="coin">${under(id)}</span>` : ''}</button>`).join('')}</div>`;
const byWorth = (bag) => Object.entries(bag).sort((a, b) => ITEMS[b[0]].value * b[1] - ITEMS[a[0]].value * a[1]);
const byName = (ids) => ids.sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
const hot = (w, me, id) => { if (!S.isHot(id)) return ''; const mine = ITEMS[id].from === me.id, who = S.settler(w, ITEMS[id].from)?.name ?? 'someone'; return fact('hand', mine ? '' : esc(who), mine ? 'Yours, stolen from you' : `Stolen from ${who}`, 'hot'); };
// What wearing or using it does.
const use = (id) => { const { slot, power: n, heal } = ITEMS[D.baseOf(id)], word = { weapon: ['swords', n, `${n} a blow`], armor: ['shield', `${Math.round(n * 100)}%`, `Takes ${Math.round(n * 100)}% off blows`], bag: ['satchel', `+${n}`, `Carry ${n} more`], vanity: ['star', '', 'Looks good'], ring: ['star', '', 'Looks good'] }[slot] ?? (slot ? ['fast', `${n}×`, `Works ${n}× as fast`] : heal ? ['heart', `+${heal}`, `Heals ${heal}`] : null); return word ? fact(...word) : ''; };
const picked = (id, facts, w, me) => `<div class="head">${pic(id)}<div><h3>${ITEMS[D.baseOf(id)].name}</h3><p class="facts">${facts}${use(id)}${hot(w, me, id)}</p></div></div>`;
const GHOST = { axe: 'copper_axe', pick: 'copper_pick', knife: 'copper_knife', rod: 'rod', weapon: 'copper_sword', armor: 'leather_armor', bag: 'bag', vanity: 'gold_crown', ring: 'gold_ring' };
const clock = (s) => (s > 90 ? `${Math.round(s / 60)}m` : `${Math.max(0, Math.round(s))}s`);
const need = (id, n, have) => `<span class="need ${have >= n ? 'ok' : 'short'}" role="img" aria-label="${esc(`${ITEMS[id].name}: ${have} of ${n}`)}">${icon(id, 34)}<b>${num(Math.min(have, n))}/${n}</b><small>${ITEMS[id].name}</small></span>`;
const walk = (o, x, y, me) => does('boot', 'Go', Math.round(dist(o, me)), `Walk there, ${tiles(dist(o, me))}`, 'go', { x, y });

// The first things to do, in pictures: what for, and how far along you are.
const STEPS = [
  ['Gather 10 wood. Walk up to a tree and press the red button', (w, s) => `copper_axe arrow wood:${Math.min(10, S.count(s.inv, 'wood'))}/10`, (w, s) => s.skills.woodcutting > 4 || S.count(s.inv, 'wood') >= 10],
  ['Give something to the city at the market. When all four supplies are full, the zone grows', () => 'wood arrow castle arrow ring', (w, s) => w.markets.some((m) => m.given[s.id])],
  ['Earn your first coins. Sell at the market, or fill a quest from the notice board', () => 'stone arrow scroll arrow coins', (w, s) => s.coins > 0 || w.buildings.some((b) => b.owner === s.id)],
  ['Wear a better tool. Make it with the anvil button, or buy it', () => 'anvil arrow copper_axe', (w, s) => ['axe', 'pick', 'knife', 'rod'].some((k) => s.eq[k])],
  ['Build a house at the builder’s yard, from planks, stone blocks and leather. All that a city is for, you can then do at your own door', () => 'plank block leather arrow house', (w, s) => w.buildings.some((b) => b.owner === s.id && b.k === 'house')],
];
// For an outcast only one thing comes next.
const EXILE = [['No city has a place for you now, and anyone may strike you. Find a tower and make it yours: frighten those who hold it, pay them, or walk into an empty one', () => 'castle ban arrow tower'], ['The tower is yours, but it is a ruin. Build it up again, and you have a home', () => 'stage0 arrow stage1'], ['Build a market on to your tower, and you can trade here and ask for things', () => 'stage1 arrow stage2']];
export function nextStep(w, me) { const c = towerOf(w, me), s = me.out ? (!c ? EXILE[0] : EXILE[c.level + 1] ?? null) : STEPS.find(([, , done]) => !done(w, me)); return s ? { text: s[0], html: spoken(s[0], s[1](w, me)) } : null; }

const PAGES = {
  me: {
    // The settler in the middle, what they wear on either side, and below it what fits the slot you tap.
    gear(w, me, ui) {
      const m = S.cityAt(w, me), slot = SLOTS[ui.slot] ? ui.slot : null, at = [...new Set([...Object.keys(me.inv), ...Object.keys((m && me.chests[m.id]) ?? {})])].filter((id) => ITEMS[id].slot);
      const fits = (k) => at.filter((id) => ITEMS[id].slot === k && id !== me.eq[k]).sort((a, b) => ITEMS[b].power - ITEMS[a].power), better = (k) => fits(k).some((id) => ITEMS[id].power > S.power(me, k));
      const cell = (k) => `<button class="cell${me.eq[k] ? '' : ' none'}${S.isHot(me.eq[k]) ? ' gone' : ''}" data-slot="${k}" aria-pressed="${slot === k}" aria-label="${SLOTS[k].name}: ${me.eq[k] ? esc(ITEMS[D.baseOf(me.eq[k])].name) : 'empty'}${better(k) ? ', you have a better one' : ''}">${icon(D.baseOf(me.eq[k]) ?? GHOST[k], 34)}<span class="name">${SLOTS[k].name}</span>${better(k) ? '<i class="up">▲</i>' : ''}</button>`;
      const row = (id, worn) => `<li${worn ? ' class="worn"' : ''}>${pic(id)}${called(id, '', `${use(id)}${hot(w, me, id)}`)}${worn ? does('out', 'Take off', '', 'Take off', 'unequip', { slot: ITEMS[id].slot }) : does('helm', 'Wear', ITEMS[id].power > S.power(me, ITEMS[id].slot) ? '▲' : '', 'Wear', 'equip', { id }, ITEMS[id].power > S.power(me, ITEMS[id].slot) ? 'main' : '')}</li>`;
      const list = slot ? fits(slot) : at.filter((id) => id !== me.eq[ITEMS[id].slot]), can = slot ? Object.keys(RECIPES).filter((id) => ITEMS[id].slot === slot) : [], ride = me.mount && D.MOUNTS[me.mount];
      return `<div class="doll"><div>${['vanity', 'ring', 'armor', 'weapon', 'bag'].map(cell).join('')}</div><figure><canvas id="doll" width="10" height="10" aria-hidden="true"></canvas></figure><div>${['axe', 'pick', 'knife', 'rod'].map(cell).join('')}</div></div>
      <p class="facts stats">${fact('heart', Math.round(me.hp), 'Health')}${fact('swords', S.power(me, 'weapon'), 'Hits for')}${fact('shield', `${Math.round(S.power(me, 'armor') * 100)}%`, 'Armour')}${fact('satchel', S.room(me), 'Carries')}${ride ? fact(me.mount, `${ride.speed}×`, ride.name) : ''}</p>
      ${slot ? `<ul class="rows" id="fits">${me.eq[slot] ? row(me.eq[slot], true) : ''}${list.map((id) => row(id)).join('')}</ul>
      <div class="made"><b>${art('anvil', 24)}Craft</b><div class="slots">${can.map((id) => `<button class="cell" data-make="${id}" aria-label="Make: ${esc(ITEMS[id].name)}">${icon(id, 32)}<span class="name">${ITEMS[id].name}</span></button>`).join('')}</div></div>`
      : list.length ? `<ul class="rows">${list.map((id) => row(id)).join('')}</ul>` : ''}`;
    },

    bag(w, me, ui) {
      const items = byWorth(me.inv), it = me.inv[ui.sel] ? ui.sel : null, m = S.cityAt(w, me), far = !marketOf(w, me.x, me.y), can = Object.entries(BUILDINGS.market.in).every(([id, n]) => S.stock(me, null, id) >= n);
      return `${offersFor(w, me)}
      <div class="room">${bar(S.load(me) / S.room(me), art('satchel', 20), `${S.load(me)}/${S.room(me)}`, '', 'How full your bag is')}${items.length && m ? does('into', 'Put in', '', 'Put it all in your treasure', 'stowAll', { m: m.id }, 'main') : ''}</div>
      ${items.length ? tilesOf(w, me, items, it) : nothing('satchel', 'Your bag is empty')}
      ${it ? `<div class="sheet">${picked(it, `${fact('satchel', me.inv[it], 'Carried')}${fact('coins', num(S.priceFor(me, it) * me.inv[it]), 'Worth')}`, w, me)}<div class="acts">${ITEMS[it].slot ? does('helm', 'Wear', '', 'Wear', 'equip', { id: it }, 'main') : ''}${ITEMS[it].heal ? does('heart', 'Use', '', 'Use', 'use', { id: it }, 'main') : ''}${m ? does('into', 'Put in', me.inv[it], 'Put in your treasure', 'stow', { id: it, n: me.inv[it], m: m.id }) : ''}<button data-make="${D.baseOf(it)}" aria-label="What it is good for">${art('anvil', 21)}<span>Craft</span></button></div></div>` : ''}
      ${far && can && !me.out ? `<div class="acts"><button class="main" data-place="market" aria-label="Found a city: choose a spot">${art('castle', 24)}<span>Found a city</span></button></div>` : ''}
      ${me.paving || S.stock(me, null, 'block') || S.stock(me, null, 'plank') > 1 ? road(w, me) : ''}`;
    },

    skills: (w, me) => `<ul class="crafts">${Object.entries(PROFESSIONS).map(([k, n]) => `<li>${bar(me.skills[k] / 100, `${art(CRAFT_SIGN[k], 22)}<b>${n}</b>`, me.skills[k], '', `${n}: ${me.skills[k]} of 100. You learn by doing`)}</li>`).join('')}</ul>`,

    today: (w, me) => (me.daily ? todays(w, me) : nothing('clock', 'The first ones come soon')),
  },

  craft: (w, me, ui) => craftPage(w, me, ui, { btn, esc, clock }),

  market: {
    sell(w, me, ui) {
      const m = S.marketNear(w, me), box = S.chest(me, m), ids = byName([...new Set([...Object.keys(me.inv), ...Object.keys(box)])]), mine = w.listings.filter((l) => l.m === m.id && l.by === me.id);
      const id = ids.includes(ui.sel) ? ui.sel : null, a = S.count(me.inv, id), b = S.count(box, id), v = id && S.priceFor(me, id), n = Math.max(1, Math.min(a + b, ui.qty ?? a + b)), price = ui.price ?? Math.round(v * 20) / 10;
      return `${ids.length ? tilesOf(w, me, ids.map((k) => [k, S.count(me.inv, k) + S.count(box, k)]), id) : nothing('satchel', 'You have nothing here yet, neither in your bag nor in your treasure')}
      ${id ? `<div class="sheet">${picked(id, `${a ? fact('satchel', a, 'Carried') : ''}${b ? fact('chest', b, 'In your treasure') : ''}${fact('coins', num(v), v < ITEMS[id].value ? 'Honest hands get only half for stolen goods' : 'The market pays this for one', v < ITEMS[id].value ? 'hot' : '')}`, w, me)}
        <div class="acts">${field('qty', n, 1, a + b, 1, 'How many', 'sack')}${does('castle', 'Give', '', `Give to ${m.name}`, 'give', { id, n: '#qty' }, 'main')}${btn(`<span>Sell</span><b class="coin" id="sell-sum">${num(v * n)}</b>`, 'Sell to the market', 'sell', { id, n: '#qty' }, 'price')}</div>
        <div class="acts">${field('price', price, v, v * D.MARKUP, half(v), `Your price for one, from ${num(v)} to ${num(v * D.MARKUP)}`, 'coins')}${does('tag', 'Offer', '', 'Put up for sale to other settlers', 'list', { id, n: '#qty', price: '#price' })}</div></div>` : ''}
      ${mine.length ? `${rule('tag', 'Your offers')}<ul class="rows">${mine.map((l) => `<li>${pic(l.item)}${called(l.item, l.n, `${coin(l.price)}${hot(w, me, l.item)}`)}${does('cross', 'Take back', '', 'Take back', 'cancel', { offer: l.id })}</li>`).join('')}</ul>` : ''}`;
    },
    buy(w, me, ui) {
      const m = S.marketNear(w, me), others = w.listings.filter((l) => l.m === m.id && l.by !== me.id), shelf = Object.keys(m.shelf).filter((id) => ITEMS[id]), ids = byName([...new Set([...others.map((l) => l.item), ...shelf])]);
      const deals = (id) => others.filter((l) => l.item === id).sort((a, b) => a.price - b.price), cost = (id) => deals(id)[0]?.price ?? S.priceFor(me, id) * D.MARKUP, id = ids.includes(ui.sel) ? ui.sel : null, l = id && deals(id)[0], stock = S.count(m.shelf, id), v = id && S.priceFor(me, id);
      const buy = (n, each, name, args, cls) => btn(`<span>Buy ${n}</span>${coin(each * n)}`, `Buy ${n} for ${num(each * n)} coins`, name, { ...args, n }, cls, me.coins < each * n);
      return `${ids.length ? tilesOf(w, me, ids.map((k) => [k, deals(k).reduce((a, o) => a + o.n, 0) + S.count(m.shelf, k)]), id, (k) => num(cost(k))) : nothing('basket', 'Nothing yet. The shelf fills as people sell')}
      ${id ? `<div class="sheet">${picked(id, `${l ? fact('people', deals(id).reduce((a, o) => a + o.n, 0), 'From settlers') : ''}${stock ? fact('castle', stock, 'On the shelf of the market') : ''}`, w, me)}<div class="acts">${l ? `${buy(1, l.price, 'take', { offer: l.id }, 'main')}${l.n >= 5 ? buy(5, l.price, 'take', { offer: l.id }, '') : ''}` : buy(1, v * D.MARKUP, 'buy', { id }, 'main')}</div></div>` : ''}`;
    },
    stables: (w, me) => (ruined(S.marketNear(w, me)) ? nothing('ruin', 'Only a living city keeps stables') : `<ul class="rows">${Object.entries(D.MOUNTS).map(([id, b]) => { const has = me.mount && D.MOUNTS[me.mount].speed >= b.speed; return `<li><span class="pic" role="img" aria-label="${b.name}. Yours for good, even if you die">${sign(id, 44)}</span><div class="grow"><b class="name">${b.name}</b><span class="facts">${fact('boot', `${b.speed}×`, `${Math.round((b.speed - 1) * 100)}% faster than on foot`)}</span></div>${has ? sign('check', 26) : btn(`<span>Buy</span>${coin(b.price)}`, `Buy the ${b.name.toLowerCase()}`, 'mount', { id }, 'price main', me.coins < b.price)}</li>`; }).join('')}</ul>`),
  },

  pile: {
    goods(w, me, ui) {
      const m = S.market(w, ui.at), box = S.chest(me, m), bag = byWorth(me.inv), room = S.chestRoom(w, me, m), used = S.chestLoad(me, m), [from, id] = ui.sel?.split(':') ?? [], n = from === 'bag' ? S.count(me.inv, id) : from === 'box' ? S.count(box, id) : 0;
      const grid = (k, list) => tilesOf(w, me, list, from === k ? id : null).replaceAll('data-sel="', `data-sel="${k}:`), some = (k) => [...new Set([1, 10, n])].filter((q) => q <= n).map((q) => does(k === 'stow' ? 'into' : 'out', k === 'stow' ? 'Put in' : 'Take', q, `${k === 'stow' ? 'Put in' : 'Take'} ${q}`, k, { id, n: q, m: m.id }, q === n ? 'main' : '')).join('');
      const elsewhere = w.markets.filter((o) => o !== m && (S.chestLoad(me, o) || S.treasure(me, o) >= 1 || S.chestLevel(w, me, o)));
      return `${offersFor(w, me)}
      <div class="room"><b class="worth coin" aria-label="What it is all worth">${num(S.treasure(me, m))}</b><span class="facts grow">${me.home === m.id ? fact('coins', num(me.coins), 'In coins, the rest in goods') : ''}</span>${ruined(m) ? '' : `<button data-place="pile" aria-label="Move your treasure">${art('pin', 21)}<span>Move</span></button>`}</div>
      <div class="room">${bar(used / room, art('chest', 20), `${used}/${room}`, '', 'How full the chest is')}${bag.length ? does('into', 'Put in', S.load(me), 'Put in all you carry', 'stowAll', { m: m.id }, 'main', used >= room) : ''}</div>
      ${Object.keys(box).length ? grid('box', byWorth(box)) : nothing('chest', 'No goods here yet')}
      ${bag.length ? `${rule('satchel', 'In your bag')}${grid('bag', bag)}` : ''}
      ${n ? `<div class="sheet">${picked(id, `${fact(from === 'bag' ? 'satchel' : 'chest', n, from === 'bag' ? 'Carried' : 'In here')}${fact('coins', num(S.priceFor(me, id) * n), 'Worth')}`, w, me)}<div class="acts">${some(from === 'bag' ? 'stow' : 'fetch')}</div></div>` : ''}
      ${elsewhere.length ? `${rule('castle', 'Elsewhere')}<ul class="rows">${elsewhere.map((o) => `<li><b class="grow">${o.name}</b>${coin(S.treasure(me, o))}${me.piles[o.id] ? walk(o, me.piles[o.id].x + 1, me.piles[o.id].y, me) : walk(o, o.x, o.y + 1.4, me)}</li>`).join('')}</ul>` : ''}`;
    },
    chest(w, me, ui) {
      const m = S.market(w, ui.at), level = S.chestLevel(w, me, m), now = D.CHESTS[level], next = D.CHESTS[level + 1], capped = next && level >= S.chestTop(w, m);
      return `<div class="grows" role="img" aria-label="${esc(`${now.name}, room for ${now.room}${next ? `. Next: ${next.name}, room for ${next.room}` : ', the largest there is'}. Everyone can see what is in it, make you an offer, or try to steal some`)}"><span>${sign('chest', 44)}<small>${now.name}</small></span><b>${now.room}</b>${next ? `${sign('arrow', 24)}<span>${sign('chest', 44)}<small>${next.name}</small></span><b>${next.room}</b>` : sign('check', 30)}</div>
      ${capped ? `<div class="grows" role="img" aria-label="${m.tower ? 'Only a keep holds a greater treasure than this. Build one on to your tower' : 'No city keeps a greater treasure than this. Make a tower your own and move there: all you have here comes along, and your chest can grow further'}">${sign(m.tower ? 'stage5' : 'stage1', 44)}${sign('arrow', 24)}${sign('chest', 44)}</div>` : !next ? '' : !level ? `<div class="grows" role="img" aria-label="Build a house in ${m.name}, and your box becomes a proper chest">${sign('house', 44)}${sign('arrow', 24)}${sign('chest', 44)}</div>` : `<div class="needs">${Object.entries(next.in).map(([id, n]) => { const have = S.stock(me, m, id); return have < n && S.trades(w, m) ? `<button class="asks" data-ask="${id}" data-n="${n - have}" aria-label="${esc(`${ITEMS[id].name}: ${have} of ${n}. Ask for ${n - have} on the notice board`)}">${need(id, n, have)}${art('scroll', 20)}</button>` : need(id, n, have); }).join('')}<span class="need ${me.coins >= next.coins ? 'ok' : 'short'}" role="img" aria-label="Coins">${sign('coins', 38)}<b>${num(next.coins)}</b><small>Coins</small></span></div>
        <div class="acts">${does('up', 'Upgrade', '', 'Upgrade. The goods and the coins are used up', 'upgrade', { m: m.id }, 'main', !!S.cannotUpgrade(w, me, m))}</div>`}`;
    },
    log: (w, me, ui) => logged(w, me, S.market(w, ui.at)),
  },

  quests: {
    wanted(w, me) {
      const m = S.marketNear(w, me), here = m ? w.quests.filter((q) => q.m === m.id) : [], far = w.quests.filter((q) => { const c = w.towers.find((o) => o.id === S.market(w, q.m).tower); return q.m !== m?.id && q.by !== me.id && (c ? c.seen[me.id] : !me.out); }), own = w.quests.filter((q) => q.by === me.id && q.m !== m?.id);
      const row = (q, near) => {
        const o = S.market(w, q.m), left = q.want - q.got, n = Math.min(left, near ? S.holding(me, m, q.item) : 0), mine = q.by === me.id, who = q.by ? (mine ? 'you' : S.settler(w, q.by).name) : 'the city';
        return `<li>${pic(q.item)}${called(q.item, left, `${coin(q.each)}${fact(q.by ? 'person' : 'castle', '', `For ${who}${near ? '' : `, at ${o.name}`}`)}${fact('clock', clock(q.ends - w.t), 'Time left')}`)}${mine ? does('cross', 'Withdraw', '', 'Withdraw', 'cancel', { quest: q.id }) : near ? (n ? does('into', 'Deliver', n, `Deliver ${n}`, 'deliver', { quest: q.id, n }, 'main') : '') : walk(o, o.x, o.y + 1.4, me)}</li>`;
      };
      return `${here.length ? `<ul class="rows">${here.map((q) => row(q, true)).join('')}</ul>` : nothing('scroll', 'Nobody here needs anything right now')}
      ${own.length ? `${rule('person', 'Yours elsewhere')}<ul class="rows">${own.map((q) => row(q, false)).join('')}</ul>` : ''}
      ${far.length ? `${rule('boot', 'Elsewhere')}<ul class="rows">${far.sort((a, b) => dist(S.market(w, a.m), me) - dist(S.market(w, b.m), me)).slice(0, 20).map((q) => row(q, false)).join('')}</ul>` : ''}`;
    },
    today: (w, me) => PAGES.me.today(w, me),
    // What you ask for: tap the picture to choose another.
    post(w, me, ui) {
      const f = (ui.ask ??= { id: 'plank', n: 5, each: '' }), v = ITEMS[f.id].value, each = f.each || Math.round(v * 15) / 10;
      return `<div class="sheet flat"><div class="acts"><button class="cell" data-choose aria-pressed="${!!ui.choosing}" aria-label="Asking for: ${esc(ITEMS[f.id].name)}. Tap for others">${icon(f.id, 40)}</button><h3 class="grow">${ITEMS[f.id].name}</h3></div>
      ${ui.choosing ? `<div class="slots every">${Object.values(ITEMS).map((i) => `<button class="cell" data-ask-for="${i.id}" aria-pressed="${i.id === f.id}" aria-label="${esc(i.name)}">${icon(i.id, 34)}<span class="name">${i.name}</span></button>`).join('')}</div>` : ''}
      <div class="acts">${field('ask-n', f.n, 1, 999, 1, 'How many', 'sack')}${field('ask-each', each, v, v * D.MARKUP, half(v), `Reward for each, from ${num(v)} to ${num(v * D.MARKUP)}`, 'coins')}</div>
      <div class="acts">${btn(`${art('quill', 22)}<span>Post</span><b class="coin" id="ask-sum">${num(f.n * each)}</b>`, 'Post it. These coins are set aside now', 'post', { id: f.id, n: '#ask-n', each: '#ask-each' }, 'main')}</div></div>`;
    },
  },

  // Everything a city is for, right at your own door.
  home(w, me) {
    const m = S.marketNear(w, me), c = m.tower && w.towers.find((o) => o.id === m.tower), into = (face, word, n, what, label) => `<button class="cell" ${what} aria-label="${esc(label)}">${art(face, 44)}<span class="name">${word}</span>${n ? `<i>${n}</i>` : ''}</button>`;
    const asks = w.quests.filter((q) => q.m === m.id && q.by !== me.id && S.holding(me, m, q.item)).length;
    return `<div class="slots doors">${into('chest', 'Treasure', '', 'data-mine', 'Your treasure')}${S.trades(w, m) ? `${into('coins', 'Trade', '', 'data-open="market"', `The market of ${m.name}`)}${into('scroll', 'Quests', asks, 'data-open="quests"', 'What others ask for, and what you want')}` : ''}${into('hammer', 'Build', '', 'data-open="build"', c ? 'Build your tower up further' : 'Build')}${into(c ? 'kobold_glad' : 'castle', c ? 'Monsters' : 'City', '', 'data-open="city"', c ? 'Who serves you here, and what they live on' : m.name)}${into('map', 'Map', '', 'data-open="world"', 'The world')}</div>
    ${c ? `${company(w, me, c)}${me.home === m.id ? '' : `<div class="acts">${moveIn}</div>`}` : `<div class="acts end">${does('house', 'Take down', '', 'Take your house down. You get back all it was built from, and your treasure stays where it is', 'strike', {}, 'steal')}</div>`}`;
  },

  build(w, me) {
    if (buildsAt(w, me)) return `${stages(w, me, towerOf(w, me))}${road(w, me)}`;
    const m = S.marketNear(w, me) ?? marketOf(w, me.x, me.y);
    return `${Object.entries(BUILDINGS).filter(([k]) => k !== 'market' || !me.out).map(([k, b]) => { const home = k !== 'market'; return `<div class="plan"><span role="img" aria-label="${esc(`${b.name}. ${b.text}${home ? '' : ' It uses only what you carry: take it all into the wild, then choose the spot from your bag'}`)}">${sign(home ? 'house' : 'castle', 44)}</span><h3>${home ? b.name : 'New city'}</h3>${home ? `<button class="main" data-place="${k}" aria-label="Choose a spot">${art('pin', 21)}<span>Build</span></button>` : `<span class="facts">${fact('satchel', '', 'Only what you carry counts')}${fact('boot', '', 'Take it all into the wild')}</span>`}<div class="needs">${Object.entries(b.in).map(([id, n]) => need(id, n, S.stock(me, home ? m : null, id))).join('')}</div></div>`; }).join('')}
    ${road(w, me)}`;
  },

  // What the city has, and what it still needs before its zone grows. At a tower, who serves there.
  city(w, me, ui) {
    const m = [S.marketNear(w, me)].find((o) => o?.tower) ?? marketOf(w, me.x, me.y) ?? S.marketNear(w, me, 999);
    if (m.tower) return lodgers(w, me, ui, S.towerAt(w, m));
    const top = S.board(w, m), near = S.marketNear(w, me) === m, goal = goalOf(m), dead = ruined(m);
    const folk = w.settlers.filter((s) => s.home === m.id && !s.out).length, built = w.buildings.filter((b) => b.market === m.id), lost = built.filter((b) => b.look < 0.55).length;
    return `<div class="grows" role="img" aria-label="${dead ? 'A ruin has no zone, and protects nobody. Fill all four and it lives again' : `The zone reaches ${m.reach} tiles. Once all four are full it grows to ${m.reach + D.RING}`}">${sign(dead ? 'ruin' : 'ring', 44)}<b>${m.reach}</b>${sign('arrow', 24)}${sign('ring', 56)}<b>${dead ? D.REACH_BASE : m.reach + D.RING}</b></div>
    <ul class="supplies">${Object.entries(SUPPLIES).map(([k, s]) => { const f = m.supplies[k] / goal; return `<li>${bar(f, `${art(SUPPLY_SIGN[k], 24)}<b>${s.name}</b>`, `${num(Math.min(m.supplies[k], goal))}/${num(goal)}`, f >= 1 ? 'gold' : '', `${s.name}. Upkeep uses up 63% a day`)}<span role="img" aria-label="Counts as ${s.name.toLowerCase()}, among other things">${s.raw.map((id) => art(id, 20)).join('')}</span></li>`; }).join('')}</ul>
    <p class="facts">${fact('people', folk, 'Settlers who live here')}${fact('house', built.length, 'Houses built here')}${lost ? fact('ruin', lost, 'Abandoned houses', 'hot') : ''}<span class="grow"></span>${me.home === m.id ? fact('heart', '', dead ? 'This is your home. While it is a ruin, you wake in the nearest living city instead' : 'This is your home. You wake here if you die') : btn(`${art('heart', 21)}<span>Live here</span>`, 'Make this my home', 'settle', {}, '', !near)}</p>
    ${top.length ? `<ol class="crafts one">${top.slice(0, 8).map((o, i) => `<li>${bar(o.v / top[0].v, `${i + 1}. ${esc(o.name)}`, num(o.v), o.id === me.id ? 'gold' : '')}</li>`).join('')}</ol>` : ''}`;
  },

  world: {
    map: () => '<canvas id="map" width="640" height="640" aria-label="Map of the world. Red marks are living markets, grey ones are abandoned."></canvas>',
    places(w, me) {
      const near = (list) => [...list].sort((a, b) => dist(a, me) - dist(b, me)), row = (id, name, facts, go) => `<li>${sign(id, 32)}<div class="grow"><b>${name}</b><span class="facts">${facts}</span></div>${go}</li>`;
      return `<ul class="rows">${near(S.cities(w)).map((m) => row(ruined(m) ? 'ruin' : 'castle', m.name, `${fact('ring', m.reach, 'How far its zone reaches')}${fact('people', w.settlers.filter((s) => s.home === m.id && !s.out).length, 'Settlers who live there')}${fact('tag', w.listings.filter((l) => l.m === m.id).length, 'Offers at its market')}`, walk(m, m.x, m.y + 1.4, me))).join('')}
      ${near(w.towers).map((c) => row(c.seen[me.id] || c.master === me.id ? `stage${c.level}` : 'tower', c.name, c.seen[me.id] || c.master === me.id ? holders(w, me, c) : fact('ask', '', 'You have not been there yet'), walk(c, c.x, Math.min(D.SIZE - 1, c.y + 7), me))).join('')}</ul>`;
    },
    // Where coins come from, and where they go.
    coins(w) {
      const e = w.econ, days = e.days.slice(-8), line = (id, n, label, cls) => `<li class="${cls}">${fact(id, '', label)}<b class="coin">${n >= 0.5 ? (cls === 'less' ? '−' : '+') : ''}${num(n)}</b></li>`;
      return `<div class="grows" role="img" aria-label="Coins in settlers’ hands, and what they now pay each other, times the base price">${sign('coins', 40)}<b>${num(S.circulating(w))}</b><span class="grow"></span>${sign('tag', 30)}<b>${e.index.toFixed(1)}×</b></div>
      <ul class="flows">${line('basket', e.made.sales, 'Made by market purchases', 'more')}${line('scroll', e.made.cityQuests, 'Made by city quests', 'more')}${line('sun', e.made.daily, 'Made by daily quests', 'more')}${line('castle', e.burned.shop, `Spent at the ${D.MARKUP}× shelf, gone`, 'less')}${line('horse', e.burned.mounts, 'Spent on mounts, gone', 'less')}${line('chest', e.burned.chests, 'Spent on chests, gone', 'less')}${line('tag', e.burned.tax, 'Tax on settler sales, gone', 'less')}${e.burned.hire ? line('tower', e.burned.hire, 'Paid to those who hold towers, gone', 'less') : ''}${e.burned.left ? line('boot', e.burned.left, 'Taken along by those who left', 'less') : ''}</ul>
      ${days.length > 1 ? `<table><thead><tr>${[['sun', 'Day'], ['coins', 'Coins'], ['tag', 'Prices'], ['castle', 'Living cities']].map(([id, n]) => `<th aria-label="${n}">${art(id, 22)}</th>`).join('')}</tr></thead><tbody>${days.map((d, i) => `<tr><td>${e.days.length - days.length + i}</td><td>${num(d.coins)}</td><td>${d.index.toFixed(1)}×</td><td>${d.reach.filter((r) => r > 0).length}/${d.markets}</td></tr>`).join('')}</tbody></table>` : ''}`;
    },
  },

  menu: (w, me, ui) => `<div class="acts"><button id="help" aria-label="How to play">${art('ask', 24)}<span>How to play</span></button><button id="depth" aria-label="${ui.deep ? 'The world is shown in 3D. Tap for the flat view, which asks less of your device' : 'The world is shown flat. Tap to see it in 3D'}">${art(ui.deep ? 'eye' : 'map', 24)}<span>${ui.deep ? 'Flat view' : '3D view'}</span></button></div>
    <div class="acts"><span class="field" role="group" aria-label="World number. The same number always gives the same land">${art('map', 24)}<input id="seed" type="number" inputmode="numeric" min="1" value="${ui.seed ?? w.seed}" aria-label="World number"></span><button id="reset-button" class="steal" aria-label="Start over">${art('again', 21)}<span>Start over</span></button></div>`,
};

function offersFor(w, me) {
  const bids = w.bids.filter((b) => b.to === me.id), sent = w.bids.filter((b) => b.by === me.id), name = (id) => S.settler(w, id).name;
  return `${bids.length ? `${rule('tag', 'Offers for your things')}<ul class="rows">${bids.map((b) => { const o = S.market(w, b.m), short = S.count(me.chests[b.m], b.item) < b.n; return `<li>${pic(b.item)}${called(b.item, b.n, `${coin(b.price * b.n)}${fact('person', esc(name(b.by)), `${name(b.by)} offers ${num(b.price / S.priceFor(me, b.item))}× the base price, in ${o.name}${short ? '. You no longer have that many' : ''}`, short ? 'hot' : '')}`)}${does('check', 'Accept', '', 'Accept', 'answer', { bid: b.id, yes: true }, 'main', short)}${does('cross', 'Decline', '', 'Decline', 'answer', { bid: b.id, yes: false })}</li>`; }).join('')}</ul>` : ''}
    ${sent.length ? `${rule('clock', 'Offers you made')}<ul class="rows">${sent.map((b) => `<li>${pic(b.item)}${called(b.item, b.n, `${coin(b.price * b.n)}${fact('person', esc(name(b.to)), `Asked of ${name(b.to)}`)}${fact('clock', clock(b.ends - w.t), 'Time left')}`)}${does('cross', 'Withdraw', '', 'Withdraw', 'cancel', { bid: b.id })}</li>`).join('')}</ul>` : ''}`;
}
function todays(w, me) {
  return `<ul class="deeds">${me.daily.list.map((q) => daily(w, me, q)).join('')}</ul><p class="facts">${fact('clock', clock(D.DAY - (w.t % D.DAY)), 'Until new ones come')}</p>`;
}
function road(w, me) {
  return `<div class="plan"><span role="img" aria-label="A road. Everyone travels ${Math.round((D.ROAD_SPEED - 1) * 100)}% faster on it. You lay it as you walk: 1 stone block a tile, or 2 planks over water">${sign('road', 44)}</span><h3>Road</h3>${me.paving ? does('cross', 'Stop', '', 'Stop laying road', 'pave', { on: false }, 'main') : does('road', 'Lay road', '', 'Lay road as you walk', 'pave', { on: true })}<span class="facts needs">${fact('boot', `${D.ROAD_SPEED}×`, 'How fast you are on it')}${fact('block', S.stock(me, null, 'block'), 'Stone blocks you carry')}${fact('plank', S.stock(me, null, 'plank'), 'Planks you carry')}</span></div>
    ${me.paving ? `<div class="acts">${w.markets.filter((o) => dist(o, me) > 4 && (!o.tower || o.founder === me.id)).sort((a, b) => dist(a, me) - dist(b, me)).slice(0, 3).map((o) => btn(`${art(placeOf(w, o), 22)}<span>${o.name}</span>`, `Towards ${o.name}`, 'go', { x: o.x, y: o.y + 1.4 })).join('')}</div>` : ''}`;
}

// What someone else keeps, and what you would pay for it.
function another(w, me, ui, s, m) {
  const items = byWorth(s.chests[m.id] ?? {}), it = s.chests[m.id]?.[ui.want] ? ui.want : null, v = it && S.priceFor(me, it), has = it && s.chests[m.id][it];
  const n = Math.max(1, Math.min(has || 1, ui.bidN ?? 1)), price = ui.bidPrice ?? Math.round((v || 1) * 20) / 10;
  return `<div class="room"><b class="worth coin" aria-label="What it is all worth">${num(S.treasure(s, m))}</b>${s.home === m.id ? fact('coins', num(s.coins), 'In coins, the rest in goods') : ''}</div>
    ${items.length ? tilesOf(w, me, items, it).replaceAll('data-sel=', 'data-want=') : nothing('chest', 'There are no goods in it')}
    ${it ? `<div class="sheet">${picked(it, fact('chest', has, 'In there'), w, me)}${sneaking(w, me, s, m, it, has)}
      <div class="acts">${field('bid-n', n, 1, has, 1, 'How many', 'sack')}${field('bid-price', price, v, v * D.MARKUP, half(v), `Your offer for each, from ${num(v)} to ${num(v * D.MARKUP)}`, 'coins')}${btn(`${art('tag', 21)}<span>Offer</span><b class="coin" id="bid-sum">${num(n * price)}</b>`, 'Make the offer. The coins are set aside', 'bid', { to: s.id, id: it, n: '#bid-n', price: '#bid-price', m: m.id }, 'main')}</div></div>` : ''}
    ${offersFor(w, me)}`;
}

// What happened to your treasure here, newest first. Of a theft it says what is gone, not who has it.
const DEED = { in: ['into', 'Put in'], out: ['out', 'Taken out'], stolen: ['hand', 'Stolen'], back: ['person', 'Taken back by its owner'] };
function logged(w, me, m) {
  const list = me.log.filter((e) => e.m === m.id || e.m === null).slice(0, 14), day = (t) => Math.floor(t / D.DAY) + 1, now = day(w.t);
  const when = (t) => (day(t) === now ? fact('clock', w.t - t < 60 ? '0m' : `${Math.floor((w.t - t) / 60)}m`, 'Minutes ago') : fact('sun', day(t), 'On this day'));
  return list.length ? `<ul class="rows log">${list.map((e) => { const [id, what] = DEED[e.k], said = `${what}${e.m === null ? ' from your bag' : ''}: ${num(e.n)} ${e.id === 'coins' ? 'coins' : low(e.id)}`; return `<li class="${e.k === 'stolen' ? 'gone' : ''}" aria-label="${esc(said)}">${sign(id, 26)}${e.m === null ? sign('satchel', 20) : ''}<span class="grow facts">${art(e.id, 28)}<span><b>${num(e.n)}</b> ${e.id === 'coins' ? 'coins' : nameOf(e.id)}</span></span>${when(e.t)}</li>`; }).join('')}</ul>` : nothing('book', 'Nothing has gone in or out yet');
}

// How likely you are to get away with it.
function sneaking(w, me, s, m, it, has) {
  const back = ITEMS[it].from === me.id, n = Math.min(has, S.handful(me, it), Math.max(1, S.room(me) - S.load(me))), busy = me.task?.k === 'steal', full = S.load(me) >= S.room(me), by = dist(s, me) < 4, wary = by || S.wary(w, s) > 0.4;
  return `<div class="acts">${does('hand', back ? 'Take back' : 'Steal', n, back ? `Take back ${n}. It is yours, and nobody can blame you` : `Steal ${n}`, 'steal', { from: s.id, id: it, m: m.id }, back ? 'main' : 'steal', busy || full)}<span class="facts">${full ? spoken('Your bag is full.') : `${fact('eye', `${Math.round(S.stealChance(w, me, s, it, m.id) * 100)}%`, `How likely you are to get away with it${by ? `. ${s.name} is standing right there` : wary ? `. ${s.name} is on the lookout` : ''}`, wary ? 'hot' : '')}`}</span></div>`;
}

const herd = ({ id, want }) => (want < 2 || id === 'deer' ? id : id === 'wolf' ? 'wolves' : `${id}s`);
function daily(w, me, q) {
  const done = q.got >= q.want, o = q.k === 'defeat' && S.settler(w, q.id), m = q.m && S.market(w, q.m), it = q.id && ITEMS[q.id] && low(q.id), at = o && marketOf(w, o.x, o.y);
  const [pics, words, text] = {
    gather: () => [q.id, `Gather ${it}`, `Gather ${q.want} ${it}`],
    craft: () => [q.id, `Make ${it}`, `Make ${q.want} ${it}`],
    give: () => ['castle', 'Give to a city', `Give a city goods worth ${q.want}`],
    hunt: () => [q.id, `Kill ${herd(q)}`, `Kill ${q.want > 1 ? q.want : /^[aeiou]/.test(q.id) ? 'an' : 'a'} ${herd(q)}`],
    defeat: () => ['swords', `Defeat ${o.name}`, `Defeat ${o.name}. ${me.shadow > 0.15 ? `${o.name} wants what is yours.` : `${o.name} has far more than anyone needs.`} ${at ? `Safe in ${at.name} for now` : `Out in the wild, ${tiles(dist(o, me))} away`}`],
    rob: () => ['hand', 'Steal goods', `Steal goods worth ${q.want}, or take them from the fallen. They carry what should be yours`],
    strip: () => [q.id, `Gather ${it} at ${m.name}`, `Gather ${q.want} ${it} around ${m.name}. Why should ${m.name} have it?`],
  }[q.k]();
  const go = done ? '' : o && !at ? walk(o, o.x, o.y, me) : m ? walk(m, m.x, Math.min(D.SIZE - 1, m.y + m.reach + 2), me) : '';
  return `<li>${bar(q.got / q.want, `${says(pics, 26)}<b>${esc(words)}</b>`, `${done ? '✓' : `${Math.floor(q.got)}/${q.want}`} ${coin(q.pay)}`, done ? 'gold' : '', text)}${go}</li>`;
}

export function page(w, me, ui) {
  const p = PAGES[ui.tab], sub = subOf(me, ui);
  return ui.tab === 'pile' && ui.look !== me.id ? another(w, me, ui, S.settler(w, ui.look), S.market(w, ui.at)) : (sub ? p[sub] : p)(w, me, ui);
}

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
  const pile = p.k === 'pile', m = pile && S.market(w, p.m), now = pile && me.piles[p.m], same = pile && (!now || (now.x === p.x && now.y === p.y)), why = pile ? S.cannotPile(w, me, m, p.x, p.y) : S.cannotBuild(w, me, p.k, p.x, p.y);
  return { facts: `${sign(pile ? 'chest' : p.k === 'market' ? 'castle' : 'house', 40)}${sign('arrow', 20)}${same ? spoken(`Tap anywhere inside the zone of ${m.name}`, 'hand pin') : why ? spoken(why) : sign('check', 30)}`, action: `<div class="acts"><button class="main" data-place="yes" aria-label="Here"${why || same ? ' disabled' : ''}>${art('check', 22)}<span>Here</span></button><button data-place="no" aria-label="Not now">${art('cross', 22)}<span>Cancel</span></button></div>` };
}

// How those who hold a tower feel about you, how much they fear you, and small gifts of what you carry to change that.
const feeling = (b) => (b >= D.FRIENDS ? 'They call you a friend.' : b >= D.AT_PEACE ? 'They start no fights with you.' : b > 0.05 ? 'They have begun to like you.' : b > -0.05 ? 'They do not know you.' : b > -0.5 ? 'They bear you a grudge.' : 'They hate you.');
const mood = (c, me, k = c.race, b = bond(c, me)) => (!D.RACES[k].cost ? spoken('The dead want nothing, and nothing frightens them', `${k}_mad heart ban`) : `<span class="mood" role="img" aria-label="${feeling(b)}">${sign(`${k}${b >= D.AT_PEACE ? '_glad' : b > -0.05 ? '' : '_mad'}`, 26)}<span class="bar ${b < 0 ? 'red' : ''}"><i style="width:${Math.round(Math.abs(b) * 100)}%"></i><span>${sign(b < 0 ? 'swords' : 'heart', 16)}</span></span></span>`);
function dreads(w, me, c) {
  if (!c.race && !c.master) return '';
  if (c.race && D.RACES[c.race].fearless) return D.RACES[c.race].cost ? spoken('Nothing frightens it. It may take your coins', 'swords:0') : '';
  const f = Math.min(1, awe(w, c, me));
  return `<span class="mood" role="img" aria-label="${f >= 1 ? 'They fear you enough to do as you say' : `They fear you ${Math.round(f * 100)}% as much as they must, before they do as you say. Better arms and armour help, and so does having your own folk along`}">${sign(c.race ? `${c.race}_afraid` : 'shield', 26)}<span class="bar gold"><i style="width:${Math.round(f * 100)}%"></i><span>${sign(f >= 1 ? 'check' : 'swords', 16)}</span></span></span>`;
}
const many = (race) => D.RACES[race].many.replace(/^./, (l) => l.toUpperCase());
// Who lives at a tower, and whom they answer to.
function holders(w, me, c) {
  const all = band(w, c), lord = c.master && S.settler(w, c.master), kinds = c.race ? [c.race] : [...new Set(all.map((a) => a.k))];
  return `${lord ? fact(lord === me ? 'check' : 'person', lord === me ? 'Yours' : esc(lord.name), lord === me ? 'This tower is yours' : `This tower is ${lord.name}’s`) : ''}${kinds.map((k) => { const n = all.filter((a) => a.k === k).length; return fact(k, n, n ? `${many(k)} ${lord ? 'serve' : 'live'} here` : 'Nobody is guarding it'); }).join('')}${lord || c.race ? '' : fact('person', 0, 'Nobody holds it')}`;
}
// Those who serve at a tower of yours: take them along, or send them home.
function folkActs(w, me, c) {
  const all = band(w, c), along = all.filter((a) => a.job === 'follow').length;
  return !all.length ? '' : `${along < escort(c, all.length) ? does(all[0].k, 'Call', '', 'Take some of them along. They fight at your side, but do not enter cities', 'call', { on: true }, 'main') : ''}${along ? does('boot', 'Send home', along, 'Send them home to guard the tower', 'call', { on: false }) : ''}`;
}
// The places for monsters at a tower of yours, what it takes to win those you want, and what they all live on.
const KINDS = Object.keys(D.RACES).sort((a, b) => D.RACES[a].rank - D.RACES[b].rank);
function lodgers(w, me, ui, c) {
  const all = band(w, c), mine = c.master === me.id, free = c.slots.findIndex((o, i) => !o.k && i < c.level), i = Math.min(c.level - 1, ui.den ?? (free < 0 ? c.level - 1 : free)), need = eats(all), poor = hungry(c, all), left = larder(c), rest = Object.keys(c.hoard).length + c.coins, room = D.LARDER * c.level;
  const cell = (o, n) => { const k = o.k ?? KINDS[n], here = all.filter((a) => a.slot === n).length, open = n < c.level; return `<button class="cell den${open && !o.k ? ' none' : ''}${open ? '' : ' shut'}" data-den="${n}" aria-pressed="${n === i}"${open ? '' : ' disabled'} aria-label="${esc(!open ? `Opens at level ${n + 1}, for ${D.RACES[k].many} or any lesser ones` : o.k ? `${here} of ${D.RACES[k].pack} ${D.RACES[k].many}` : `An empty place, for ${D.RACES[k].many} or any lesser ones`)}">${sign(o.k && poor && D.RACES[k].eats ? `${k}_mad` : o.k ? `${k}_glad` : k, 40)}<span class="name">${open ? (o.k ? D.ANIMALS[k].name : 'Free') : `Level ${n + 1}`}</span>${o.k ? `<i>${here}/${D.RACES[k].pack}</i>` : ''}</button>`; };
  const row = (k) => {
    const R = D.RACES[k], serves = c.slots[i].k === k, why = cannotRecruit(w, me, i, k), fear = Math.min(1, cowed(me, k)), fond = Math.min(1, fondness(w, me, k) / D.FRIENDS);
    const gauge = (f, face, mark, label) => `<span class="mood" role="img" aria-label="${label}">${sign(face, 24)}<span class="bar${mark === 'heart' ? '' : ' gold'}"><i style="width:${Math.round(f * 100)}%"></i><span>${sign(f >= 1 ? 'check' : mark, 16)}</span></span></span>`;
    return `<li class="${serves ? 'worn' : ''}">${sign(serves ? `${k}_glad` : k, 38)}<span class="grow"><b class="name">${D.ANIMALS[k].name} <span class="times">×${R.pack}</span></b><span class="facts">${fact('swords', D.ANIMALS[k].dmg * R.pack, 'What one blow of each comes to')}${fact('stew', R.eats * R.pack, R.eats ? 'What they eat in a day, in coins’ worth' : 'The dead do not eat')}</span>
      ${serves ? '' : `<span class="facts">${!R.cost ? spoken('They follow only those whom every city has cast out', `castle ${me.out ? 'check' : 'person ban'}`) : `${R.fearless ? '' : gauge(fear, `${k}_afraid`, 'swords', fear >= 1 ? 'They fear you enough to serve you' : `They fear you ${Math.round(fear * 100)}% as much as they must. Better arms and armour help`)}${gauge(fond, `${k}_glad`, 'heart', fond >= 1 ? 'They call you a friend, and will serve you' : `They are ${Math.round(fond * 100)}% of the way to being friends. Take gifts to those who live in towers of their own`)}`}</span>`}</span>
      ${!mine ? '' : serves ? does('boot', 'Send away', '', 'Send them away for good', 'dismiss', { slot: i }) : does('hand', 'Recruit', '', why ?? 'Have them serve you here', 'recruit', { slot: i, race: k }, why ? '' : 'main', !!why)}</li>`;
  };
  return `<p class="facts">${fact(`stage${c.level}`, `Level ${c.level}`, `${D.STAGES[c.level].name}. Each level opens one more place, for stronger monsters`)}${fact('ring', D.towerReach(c.level), 'How many tiles its zone reaches. No beast comes in, but settlers can fight here')}${folkFed(c, me, all, need, poor)}</p>
    <div class="slots dens">${c.slots.map(cell).join('')}</div>
    <ul class="rows kin">${(c.slots[i].k ? [c.slots[i].k] : KINDS.slice(0, i + 1).reverse()).map(row).join('')}</ul>
    <div class="room">${bar(left / room, `${sign('stew', 20)}<b>Larder</b>`, `${num(left)}/${num(room)}`, poor ? 'red' : '', `They bring home what grows in the zone, and eat ${num(need)} coins’ worth a day of it. What they leave is yours`)}${mine && rest ? does('sack', 'Take', '', 'Take as much of it as you can carry', 'open', { id: c.id }) : ''}</div>
    ${rest ? `<div class="slots larder">${byWorth(c.hoard).slice(0, 12).map(([id, n]) => `<span class="cell" role="img" aria-label="${n} ${esc(low(id))}">${icon(id, 32)}<span class="name">${nameOf(id)}</span><i>${num(n)}</i></span>`).join('')}</div>` : ''}
    ${mine ? `<div class="acts">${folkActs(w, me, c)}${c.level && me.home !== baseAt(w, c)?.id ? moveIn : ''}</div>` : ''}`;
}
const folkFed = (c, me, all, need, poor) => (need && c.master === me.id ? `${mood(c, me, all.find((a) => D.RACES[a.k].eats).k)}${poor ? fact('stew', '0', 'They are hungry. Give them something, or before long those who do not fear you leave', 'hot') : ''}` : '');
const company = (w, me, c) => `<p class="facts">${holders(w, me, c)}</p>${c.master === me.id ? `<div class="acts">${folkActs(w, me, c)}</div>` : ''}`;
const moveIn = does('heart', 'Live here', '', 'Move in here, with all you keep where you live now', 'settle', {}, 'main');
// All that a tower can become, how far this one has come, and what the next stage takes.
function stages(w, me, c) {
  const next = D.STAGES[c.level + 1], m = baseAt(w, c), why = next && S.cannotRaise(w, me), busy = me.task?.k === 'raise', stage = (s, k) => `<li class="${k <= c.level ? 'done' : k === c.level + 1 ? 'next' : ''}" role="img" aria-label="${esc(`${s.name}. ${s.text}`)}">${art(`stage${k}`, 34)}<small>${s.name}</small></li>`;
  return `<ol class="stages">${D.STAGES.map(stage).slice(1).join('')}</ol>
    ${next ? `<div class="plan">${sign(`stage${c.level + 1}`, 44)}<h3>${next.name}</h3>${does('hammer', 'Build', '', why ?? `Build it. The parts come from your bag${m ? ' and from your chest here' : ''}, and are used up`, 'raise', {}, 'main', !!why || busy)}<div class="gains">${spoken(next.text, STAND[c.level + 1])}<span class="facts">${fact('ring', D.towerReach(c.level + 1), 'How many tiles its zone will reach')}${fact(KINDS[c.level], '+1', `One more place for monsters: ${D.RACES[KINDS[c.level]].many}, or any lesser ones`)}</span></div><div class="needs">${Object.entries(next.in).map(([id, n]) => need(id, n, S.stock(me, m, id))).join('')}</div></div>` : ''}`;
}
const built = (c) => fact(`stage${c.level}`, D.STAGES[c.level].name, c.level ? `Level ${c.level}: ${D.STAGES[c.level].name.toLowerCase()}` : 'An empty ruin. Whoever makes it theirs can build it up again');
function towerCard(w, me, c) {
  const lives = band(w, c).length, close = dist(c, me) <= D.GIFT_RANGE, full = c.race || c.coins || Object.keys(c.hoard).length, chest = full ? does('chest', 'Open', '', 'Open the chest', 'open', { id: c.id }) : '', go = close ? '' : walk(c, c.x, Math.min(D.SIZE - 1, c.y + 3), me);
  if (c.master === me.id) return { title: c.name, facts: built(c) + holders(w, me, c), action: `<div class="acts">${close && !c.level ? `<button class="main" data-open="build" aria-label="Build it up again, and you can live here">${art('hammer', 21)}<span>Build</span></button>` : ''}${c.level && dist(c, me) <= D.TRADE_RANGE ? `<button data-open="city" aria-label="Who serves you here, and what they live on">${art('kobold_glad', 21)}<span>Monsters</span></button>` : ''}${folkActs(w, me, c)}${chest}${go}</div>` };
  const why = cannotClaim(w, c, me), price = lives && !S.peace(w, c.x, c.y) ? priceOf(c, me) : null, loses = towerOf(w, me) ? `. You would give up ${towerOf(w, me).name}` : '';
  return { title: c.name, facts: `${built(c)}${holders(w, me, c)}${c.race ? mood(c, me) : ''}${dreads(w, me, c)}`,
    action: `<div class="acts">${close ? `${does('tower', 'Claim', '', why ?? `Make it yours, with all that lies here${loses}`, 'claim', { id: c.id }, why ? '' : 'main', !!why)}${price ? btn(`${art('coins', 21)}<span>Buy</span>${coin(price)}`, `Pay them for the tower. They share out what is in the chest, and as many as there is room for stay to serve you${loses}`, 'hire', { id: c.id }, 'price', me.coins < price) : ''}` : go}${chest}${close && c.race ? gifts(me, c) : ''}</div>` };
}
function gifts(me, c) {
  if (!D.RACES[c.race].cost) return '';
  const list = Object.entries(me.inv).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return list.map(([id, n]) => does(D.baseOf(id), 'Give', Math.min(5, n), `Give ${Math.min(5, n)} ${low(id)}`, 'offer', { camp: c.id, id, n: Math.min(5, n) })).join('');
}
// The card about whatever is under the finger or the mouse.
export function describe(w, me, p) {
  if (p.k === 'folk') {
    const a = w.animals.find((o) => o.id === p.id), c = a && w.towers.find((o) => o.id === a.camp);
    if (!c) return null;
    const mine = c.master === me.id, fear = fearOf(w, a, me), greed = greedOf(c, me, a.k), afraid = !D.RACES[a.k].fearless && fear >= greed, K = D.ANIMALS[a.k];
    return { title: K.name, facts: `${fact('heart', `${Math.ceil(a.hp)}/${K.hp}`, 'Its health')}${fact('swords', K.dmg, 'What one blow of it costs you, before your armour')}${a.job === 'leave' ? spoken('It is going away', `${a.k} arrow boot`) : mine ? `${fact('check', 'Yours', 'It serves you')}${a.job === 'farm' || a.sack ? spoken('It is getting food for the larder', `${a.k} arrow basket`) : ''}` : a.job === 'march' ? spoken('It is on its way to another tower, with a share of all they have', `${a.k} sack arrow tower`) : a.sack ? spoken('It is running home with a full sack', `${a.k} sack arrow tower`) : afraid ? spoken(fear > greed * D.TERROR ? 'It is terrified of you' : 'It is afraid of you', `${a.k}_afraid`) : ''}${a.hat ? fact(a.hat, '', `It wears ${low(a.hat)}`) : ''}${mine ? '' : mood(c, me, a.k)}`, action: `<div class="acts">${mine ? folkActs(w, me, c) : `${does('swords', 'Attack', '', 'Attack', 'hunt', { id: a.id }, 'main')}${c.race ? gifts(me, c) : ''}`}</div>` };
  }
  if (p.k === 'lair') { const c = w.towers.find((o) => o.id === p.id); return c ? towerCard(w, me, c) : null; }
  if (p.k === 'settler') {
    const s = S.settler(w, p.id); if (!s) return null;
    const safe = S.safe(w, s), just = S.deserves(w, me, s);
    return { title: s.name, facts: `${fact('star', S.level(s), 'Level')}${s.out ? spoken(`${s.name} is cast out. Anyone may strike them, anywhere`, 'castle ban') : fact(safe ? 'shield' : 'swords', '', safe ? 'Safe inside a zone' : 'Outside every zone')}${fact('coins', num(S.carriedValue(s)), 'What they carry and wear is worth about this')}${s.eq.vanity ? fact(D.baseOf(s.eq.vanity), '', `Wearing ${low(s.eq.vanity)}`) : ''}${just || me.out || safe ? '' : `<span class="warn">${spoken(`${s.name} has done you no wrong. Strike first, and no city will have a place for you`, 'swords arrow castle ban')}</span>`}`, action: `<div class="acts">${does('swords', 'Attack', '', 'Attack', 'attack', { id: s.id }, just ? 'main' : 'steal', !S.canFight(w, me, s))}${does('hand', 'Steal', '', 'Pick their pocket', 'steal', { from: s.id }, 'steal', me.task?.k === 'steal' || S.load(me) >= S.room(me))}</div>` };
  }
  if (p.k === 'building') { const b = w.buildings.find((o) => o.id === p.id); if (!b) return null; const who = b.owner === me.id ? 'You' : S.settler(w, b.owner)?.name; return { title: who ?? '', facts: `${sign('house', 32)}${b.look < 0.55 ? fact('ruin', '', 'Abandoned: no zone covers it', 'hot') : fact('check', '', 'In good order')}` }; }
  return null;
}
