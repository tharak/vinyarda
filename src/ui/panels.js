// The pages that open over the map. Each is a function from the world to HTML; buttons carry the
// command they send in data-do and data-args.
import * as D from '../sim/data.js';
import { dist, marketOf, ruined } from '../sim/world.js';
import { bond, fearOf, greedOf } from '../sim/goblins.js';
import * as S from '../sim/sim.js';

const { ITEMS, RECIPES, SUPPLIES, BUILDINGS, PROFESSIONS, SLOTS } = D;
const pileTitle = (w, me, ui) => (ui.look === me.id ? 'Your treasure' : `${S.settler(w, ui.look).name}’s treasure`);
export const title = (w, me, k, ui) => (k === 'bag' ? 'Your bag' : k === 'pile' ? pileTitle(w, me, ui) : k === 'world' ? 'The world' : k === 'market' ? `${S.marketNear(w, me)?.name} market` : D.SQUARE[k].name);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const num = (n) => (n >= 10000 ? `${+(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : (Math.round(n * 10) / 10).toLocaleString('en', { maximumFractionDigits: n < 100 ? 1 : 0 }));
const coin = (n) => `<b class="coin">${num(n)}</b>`;
const btn = (label, name, args = {}, cls = '', off = false) => `<button class="${cls}" data-do="${name}" data-args="${esc(JSON.stringify(args))}"${off ? ' disabled' : ''}>${label}</button>`;
const meter = (f, cls = '') => `<span class="meter ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i></span>`;
const tiles = (n) => `${Math.round(n)} ${Math.round(n) === 1 ? 'tile' : 'tiles'}`;
const people = (n) => (n ? `home to ${n}` : 'nobody lives here');
const low = (id) => ITEMS[id].name.toLowerCase();
const clock = (s) => (s > 90 ? `${Math.round(s / 60)} min` : `${Math.max(0, Math.round(s))} s`);
const parts = (o, have) => Object.entries(o).map(([id, n]) => `<span class="${have(id) >= n ? 'ok' : 'short'}">${n} ${low(id)}<small> (${have(id)})</small></span>`).join('');

const STEPS = [
  ['Gather 10 wood', 'Tap a tree. You keep chopping until you stop or it is spent.', (w, s) => s.skills.woodcutting > 4 || S.count(s.inv, 'wood') >= 10],
  ['Give something to the city', 'Tap the market stalls, pick an item and give it. The zone grows.', (w, s) => w.markets.some((m) => m.given[s.id])],
  ['Earn your first coins', 'Sell at the market, or fill a quest from the notice board.', (w, s) => s.coins > 0 || w.buildings.some((b) => b.owner === s.id)],
  ['Wear a better tool', 'Make one at the workshop, buy one, or ask for it on the notice board.', (w, s) => ['axe', 'pick', 'knife', 'rod'].some((k) => s.eq[k])],
  ['Build a house', 'Start at the builder’s yard. It needs planks, stone blocks and leather.', (w, s) => w.buildings.some((b) => b.owner === s.id && b.k === 'house')],
];

const PAGES = {
  bag(w, me) {
    const items = Object.entries(me.inv).sort((a, b) => ITEMS[b[0]].value * b[1] - ITEMS[a[0]].value * a[1]);
    const today = me.daily?.list ?? [], far = !marketOf(w, me.x, me.y), can = Object.entries(BUILDINGS.market.in).every(([id, n]) => S.count(me.inv, id) >= n);
    return `${offersFor(w, me)}
    <h2>Carrying ${S.load(me)} of ${S.room(me)}</h2>
    ${items.length ? `<ul class="rows">${items.map(([id, n]) => `<li><span class="grow"><b>${ITEMS[id].name}</b> × ${n}</span>${ITEMS[id].heal ? btn('Use', 'use', { id }) : ''}${ITEMS[id].slot ? btn('Wear', 'equip', { id }) : ''}<span class="dim">${num(ITEMS[id].value * n)}</span></li>`).join('')}</ul>` : '<p class="note">Your bag is empty.</p>'}
    ${items.length && S.cityAt(w, me) ? `<div class="acts">${btn('Put it all in my treasure', 'stowAll', { m: S.cityAt(w, me).id }, 'main')}</div>` : ''}
    ${me.paving || S.count(me.inv, 'block') || S.count(me.inv, 'plank') > 1 ? road(w, me) : ''}
    ${far && can ? '<h2>Found a city</h2><p>You carry all that a new market needs.</p><div class="acts"><button class="main" data-place="market">Choose a spot</button></div>' : ''}
    ${today.length ? todays(w, me) : ''}
    <h2>Wearing</h2>
    <ul class="rows">${Object.entries(SLOTS).map(([k, sl]) => `<li><span class="slot">${sl.name}</span><span class="grow">${me.eq[k] ? `<b>${ITEMS[me.eq[k]].name}</b>` : `<span class="dim">${!sl.crude ? 'None' : 'Crude, cannot be lost'}</span>`}</span>${me.eq[k] ? btn('Take off', 'unequip', { slot: k }) : ''}</li>`).join('')}</ul>
    <h2>Professions</h2>
    <ul class="skills">${Object.entries(PROFESSIONS).map(([k, n]) => `<li><span>${n}</span>${meter(me.skills[k] / 100)}<b>${me.skills[k]}</b></li>`).join('')}</ul>
    <p class="note">If you die outside a zone, everything you carry and wear stays where you fell and anyone can take it. You keep your coins and what is in your chests.</p>`;
  },

  craft(w, me) {
    const m = S.marketNear(w, me), have = (id) => S.holding(me, m, id);
    const T = me.task?.k === 'craft' ? `<section class="next"><h3>Making ${low(me.task.id)}</h3><p>${me.task.n} left to make.</p>${btn('Stop', 'stop')}</section>` : '';
    const groups = {};
    for (const [id, r] of Object.entries(RECIPES)) (groups[r.prof] ??= []).push([id, r]);
    return `${T}
    ${Object.entries(groups).map(([p, list]) => `<h2>${PROFESSIONS[p]} <span class="dim">${me.skills[p]}</span></h2><ul class="rows tall">${list.map(([id, r]) => {
      const skill = me.skills[p], locked = skill < r.req, c = S.gainChance(skill, r.req), hue = locked ? 'locked' : c > 0.75 ? 'orange' : c > 0.4 ? 'yellow' : c > 0.05 ? 'green' : 'grey';
      const max = Math.min(...Object.entries(r.in).map(([k, n]) => Math.floor(have(k) / n))), st = r.station && !(m && S.hasStation(w, m, r.station));
      return `<li><div class="grow"><b class="${hue}">${r.name}</b> <span class="dim">${r.makes ? `makes ${r.makes}, each ` : ''}worth ${num(ITEMS[id].value)}</span><div class="parts">${parts(r.in, have)}</div>${locked ? `<small>Needs ${PROFESSIONS[p]} ${r.req}</small>` : st ? `<small>Needs a working ${BUILDINGS[r.station].name.toLowerCase()} in the city</small>` : ''}</div>${btn('Make', 'craft', { id, n: 1 }, '', !m || locked || st || max < 1)}${max > 1 && !locked && !st && m ? btn(`All ${max}`, 'craft', { id, n: max }) : ''}</li>`;
    }).join('')}</ul>`).join('')}
    <p class="note">A name in orange nearly always teaches you something, then yellow, green and grey as it gets easy.</p>`;
  },

  market(w, me, ui) {
    const m = S.marketNear(w, me);
    const box = S.chest(me, m), ids = [...new Set([...Object.keys(me.inv), ...Object.keys(box)])].sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
    const offers = w.listings.filter((l) => l.m === m.id), others = offers.filter((l) => l.by !== me.id), mine = offers.filter((l) => l.by === me.id);
    const shelf = Object.entries(m.shelf).filter(([id]) => ITEMS[id]);
    const buyable = [...new Set([...others.map((l) => l.item), ...shelf.map(([id]) => id)])].sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
    return `<h2>What you hold in ${m.name}</h2>
    <p class="note">Carried, or in your treasure here.</p>
    ${ids.length ? `<ul class="rows">${ids.map((id) => {
      const a = S.count(me.inv, id), b = S.count(box, id), open = ui.sel === id, n = Math.max(1, Math.min(a + b, ui.qty ?? a + b)), v = ITEMS[id].value, price = ui.price ?? Math.round(v * 20) / 10;
      return `<li class="${open ? 'open' : ''}"><button class="pick" data-sel="${id}" aria-expanded="${open}"><b>${ITEMS[id].name}</b><span class="dim">${a ? `${a} carried` : ''}${a && b ? ', ' : ''}${b ? `${b} in your treasure` : ''}</span></button>
      ${open ? `<div class="sheet"><label>How many <input id="qty" type="number" inputmode="numeric" min="1" max="${a + b}" value="${n}"></label>
        <div class="acts">${btn(`Give to ${m.name}`, 'give', { id, n: '#qty' }, 'main')}${btn(`Sell for ${num(v)} each`, 'sell', { id, n: '#qty' })}</div>
        <label>Or ask settlers for <input id="price" type="number" inputmode="decimal" min="${v}" max="${v * D.MARKUP}" step="0.1" value="${price}"> each</label>
        <div class="acts">${btn('Put up for sale', 'list', { id, n: '#qty', price: '#price' })}<span class="dim">From ${num(v)} to ${num(v * D.MARKUP)}</span></div>
        <div class="acts">${a ? btn('Put in treasure', 'stow', { id, n: '#qty' }) : ''}${b ? btn('Take from treasure', 'fetch', { id, n: '#qty' }) : ''}${ITEMS[id].slot ? btn('Wear', 'equip', { id }) : ''}</div></div>` : ''}</li>`;
    }).join('')}</ul>` : '<p class="note">Nothing yet.</p>'}
    ${mine.length ? `<h2>Your offers</h2><ul class="rows">${mine.map((l) => `<li><span class="grow"><b>${ITEMS[l.item].name}</b> × ${l.n}</span>${coin(l.price)}${btn('Take back', 'cancel', { offer: l.id })}</li>`).join('')}</ul>` : ''}
    <h2>For sale in ${m.name}</h2>
    ${buyable.length ? `<ul class="rows">${buyable.map((id) => {
      const list = others.filter((l) => l.item === id).sort((a, b) => a.price - b.price), l = list[0], stock = S.count(m.shelf, id), v = ITEMS[id].value;
      return `<li class="offer"><span class="grow"><b>${ITEMS[id].name}</b><span class="dim">${l ? `${list.reduce((a, o) => a + o.n, 0)} from settlers` : ''}${l && stock ? ', ' : ''}${stock ? `${stock} on the shelf` : ''}</span></span>
      ${l ? `${btn(`${num(l.price)}`, 'take', { offer: l.id, n: 1 }, 'price', me.coins < l.price)}${l.n >= 5 ? btn(`5 for ${num(l.price * 5)}`, 'take', { offer: l.id, n: 5 }, 'price', me.coins < l.price * 5) : ''}` : btn(`${num(v * D.MARKUP)}`, 'buy', { id, n: 1 }, 'price', me.coins < v * D.MARKUP)}</li>`;
    }).join('')}</ul>` : '<p class="note">Nothing yet. The shelf fills as people sell.</p>'}
    <p class="note">The market buys at base price and sells at ${D.MARKUP} times that. Settlers trade anywhere in between. A tax of ${Math.round(D.TAX * 100)}% on their sales is destroyed.</p>
    <h2>Stables</h2>
    ${ruined(m) ? '<p class="note">Only a living city keeps stables.</p>' : `<ul class="rows tall">${Object.entries(D.MOUNTS).map(([id, b]) => { const has = me.mount && D.MOUNTS[me.mount].speed >= b.speed; return `<li><div class="grow"><b>${b.name}</b><div class="dim">Travels ${Math.round((b.speed - 1) * 100)}% faster than on foot</div></div>${has ? `<span class="dim">${me.mount === id ? 'Yours' : 'Yours is faster'}</span>` : btn(num(b.price), 'mount', { id }, 'price', me.coins < b.price)}</li>`; }).join('')}</ul><p class="note">A mount is yours for good, even if you die. You ride on your own once you are under way, unless you swim, lay road or were just hurt.</p>`}`;
  },

  pile(w, me, ui) {
    const m = S.market(w, ui.at), home = me.home === m.id;
    if (ui.look !== me.id) return another(w, me, ui, S.settler(w, ui.look), m);
    const elsewhere = w.markets.filter((o) => o !== m && (S.treasure(me, o) || S.chestLevel(w, me, o)));
    const far = elsewhere.length ? `<h2>Elsewhere</h2><ul class="rows tall">${elsewhere.map((o) => `<li><div class="grow"><b>${o.name}</b><div class="dim">Worth ${coin(S.treasure(me, o))}, ${tiles(dist(o, me))} away</div></div>${btn('Walk there', 'go', me.piles[o.id] ? { x: me.piles[o.id].x + 1, y: me.piles[o.id].y } : { x: o.x, y: o.y + 1.4 })}</li>`).join('')}</ul>` : '';
    const level = S.chestLevel(w, me, m), now = D.CHESTS[level], next = D.CHESTS[level + 1], used = S.chestLoad(me, m), box = Object.entries(S.chest(me, m)).sort((a, b) => ITEMS[a[0]].name.localeCompare(ITEMS[b[0]].name)), bag = Object.entries(me.inv);
    return `${offersFor(w, me)}
    <h2 class="big">${num(S.treasure(me, m))}</h2>
    <p>${home ? `That is ${num(me.coins)} in coins, and the rest in goods.` : `That is in goods. Your coins lie in ${S.market(w, me.home).name}, the city you call home.`} Your ${now.name.toLowerCase()} holds ${used} of ${now.room} things. No settler can take any of it, even if you die, but everyone can see it and make you an offer.</p>${meter(used / now.room, 'wide')}
    <div class="acts">${bag.length ? btn('Put in everything I carry', 'stowAll', { m: m.id }, 'main', used >= now.room) : ''}${ruined(m) ? '' : '<button data-place="pile">Move it</button>'}</div>
    ${bag.length ? `<ul class="rows">${bag.map(([id, n]) => `<li><span class="grow"><b>${ITEMS[id].name}</b> × ${n} <span class="dim">carried</span></span>${btn('Put in', 'stow', { id, n, m: m.id })}</li>`).join('')}</ul>` : ''}
    ${box.length ? `<h2>Inside</h2><ul class="rows">${box.map(([id, n]) => `<li><span class="grow"><b>${ITEMS[id].name}</b> × ${n}</span>${n > 1 ? btn('Take 1', 'fetch', { id, n: 1, m: m.id }) : ''}${btn(n > 1 ? 'Take all' : 'Take', 'fetch', { id, n, m: m.id })}</li>`).join('')}</ul>` : '<p class="note">No goods here yet.</p>'}
    ${!next ? '<p class="note">This is the largest chest there is.</p>' : !level ? `<h2>Next: ${next.name}, room for ${next.room}</h2><p>Build a house in ${m.name} and your box becomes a proper chest. After that you can keep upgrading it.</p>` : `<h2>Next: ${next.name}, room for ${next.room}</h2>
      <ul class="rows">${Object.entries(next.in).map(([id, n]) => { const have = S.holding(me, m, id); return `<li><span class="grow ${have >= n ? 'ok' : 'short'}"><b>${ITEMS[id].name}</b> ${Math.min(have, n)} of ${n}</span>${have < n ? `<button data-ask="${id}" data-n="${n - have}">Ask for ${n - have}</button>` : ''}</li>`; }).join('')}<li><span class="grow ${me.coins >= next.coins ? 'ok' : 'short'}"><b>Coins</b> ${num(next.coins)}</span></li></ul>
      <div class="acts">${btn('Upgrade', 'upgrade', { m: m.id }, 'main', !!S.cannotUpgrade(w, me, m))}<span class="dim">The goods and the coins are used up.</span></div>`}
    ${far}`;
  },

  quests(w, me, ui) {
    const m = S.marketNear(w, me), here = m ? w.quests.filter((q) => q.m === m.id) : [], far = w.quests.filter((q) => q.m !== m?.id && q.by !== me.id), own = w.quests.filter((q) => q.by === me.id && q.m !== m?.id);
    const row = (q, near) => {
      const o = S.market(w, q.m), left = q.want - q.got, n = Math.min(left, near ? S.holding(me, m, q.item) : 0), mine = q.by === me.id;
      return `<li><div class="grow"><b>${left} ${low(q.item)}</b> <span class="dim">for ${q.by ? (mine ? 'you' : S.settler(w, q.by).name) : `the city${near ? '' : ` of ${o.name}`}`}</span><div class="dim">${coin(q.each)} each, ${near ? '' : `at ${o.name}, ${tiles(dist(o, me))} away, `}${clock(q.ends - w.t)} left</div></div>${mine ? btn('Withdraw', 'cancel', { quest: q.id }) : near ? btn(n ? `Deliver ${n}` : 'You have none', 'deliver', { quest: q.id, n }, n ? 'main' : '', !n) : btn('Walk there', 'go', { x: o.x, y: o.y + 1.4 })}</li>`;
    };
    const f = (ui.ask ??= { id: 'plank', n: 5, each: '' }), v = ITEMS[f.id].value, each = f.each || Math.round(v * 15) / 10;
    return `${me.daily ? todays(w, me) : ''}
    ${m ? `<h2>Wanted in ${m.name}</h2>${here.length ? `<ul class="rows tall">${here.map((q) => row(q, true)).join('')}</ul>` : '<p class="note">Nobody needs anything right now.</p>'}` : ''}
    ${m ? `<h2>Post a quest</h2><div class="sheet"><label>Ask for <select id="ask-id">${Object.values(ITEMS).map((i) => `<option value="${i.id}"${i.id === f.id ? ' selected' : ''}>${i.name}</option>`).join('')}</select></label>
      <label>How many <input id="ask-n" type="number" inputmode="numeric" min="1" value="${f.n}"></label><label>Reward for each <input id="ask-each" type="number" inputmode="decimal" min="${v}" max="${v * D.MARKUP}" step="0.1" value="${each}"></label>
      <div class="acts">${btn('Post it', 'post', { id: f.id, n: '#ask-n', each: '#ask-each' }, 'main')}<span class="dim"><span id="ask-sum">${num(f.n * each)}</span> coins are set aside now</span></div></div>` : ''}
    ${own.length ? `<h2>Yours elsewhere</h2><ul class="rows tall">${own.map((q) => row(q, false)).join('')}</ul>` : ''}
    ${far.length ? `<h2>Wanted elsewhere</h2><ul class="rows tall">${far.sort((a, b) => dist(S.market(w, a.m), me) - dist(S.market(w, b.m), me)).slice(0, 20).map((q) => row(q, false)).join('')}</ul>` : ''}`;
  },

  build(w, me, ui) {
    const here = marketOf(w, me.x, me.y), m = S.marketNear(w, me) ?? here;
    return `${road(w, me)}
    ${Object.entries(BUILDINGS).map(([k, b]) => { const have = (id) => S.holding(me, k === 'market' ? null : m, id); return `<h2>${b.name}</h2><p>${b.text}</p><div class="parts">${parts(b.in, have)}</div>${k === 'market' ? '' : `<div class="acts"><button data-place="${k}">Choose a spot</button></div>`}`; }).join('')}
    <p class="note">Anyone can build with the right materials. Houses, forges and tanneries stand inside a zone and use your chest there. A market uses only what you carry: take it all into the wild, then choose the spot from your bag.</p>`;
  },

  city(w, me) {
    const m = marketOf(w, me.x, me.y) ?? S.marketNear(w, me, 999), top = S.board(w, m), most = Math.max(200, ...Object.values(m.supplies)), near = S.marketNear(w, me) === m;
    const folk = w.settlers.filter((s) => s.home === m.id).length, built = w.buildings.filter((b) => b.market === m.id), lost = built.filter((b) => b.look < 0.55).length;
    return `<h2 class="big">${m.name}</h2>
    ${ruined(m) ? '<section class="next"><h3>This is a ruin</h3><p>It has no zone, so anyone here can be attacked. Give it supplies and the zone comes back.</p></section>' : ''}
    <p>${ruined(m) ? '' : `Its zone reaches ${m.reach.toFixed(1)} tiles. `}${folk === 1 ? 'One settler lives' : `${folk || 'No'} settlers live`} here${built.length ? `, with ${built.length} built${lost ? ` and ${lost} of those abandoned` : ''}` : ''}.</p>
    <h2>Supplies</h2>
    <ul class="skills">${Object.entries(SUPPLIES).map(([k, s]) => `<li><span>${s.name}</span>${meter(m.supplies[k] / most)}<b>${num(m.supplies[k])}</b></li>`).join('')}</ul>
    <p class="note">Upkeep uses up 63% of each supply a day, so the zone shrinks unless people keep giving, and is gone once almost nothing is left. Four supplies in balance reach much further than one large pile.</p>
    <h2>Who holds it up</h2>
    ${top.length ? `<ol class="board">${top.slice(0, 10).map((o, i) => `<li class="${o.id === me.id ? 'me' : ''}"><span>${i + 1}</span><span class="grow">${esc(o.name)}</span>${meter(o.v / top[0].v)}<b>${num(o.v)}</b></li>`).join('')}</ol>` : '<p class="note">Nobody has given anything lately.</p>'}
    <p class="note">Gifts count until upkeep uses them up.</p>
    ${me.home === m.id ? `<p>This is your home. ${ruined(m) ? 'While it is a ruin, you wake in the nearest living city instead.' : 'You wake here if you die.'}</p>` : btn('Make this my home', 'settle', {}, '', !near)}`;
  },

  world(w, me, ui) {
    const e = w.econ, days = e.days.slice(-8);
    return `<canvas id="map" width="480" height="480" aria-label="Map of the world. Red marks are living markets, grey ones are abandoned."></canvas>
    ${prices(w, me)}
    ${lairs(w, me)}
    <h2>Coins</h2>
    <ul class="skills plain"><li><span>In settlers’ hands</span><b>${num(S.circulating(w))}</b></li><li><span>Made by market purchases</span><b>${num(e.made.sales)}</b></li><li><span>Made by city quests</span><b>${num(e.made.cityQuests)}</b></li><li><span>Made by daily quests</span><b>${num(e.made.daily)}</b></li><li><span>Spent at the ${D.MARKUP}× shelf, gone</span><b>${num(e.burned.shop)}</b></li><li><span>Spent on mounts, gone</span><b>${num(e.burned.mounts)}</b></li><li><span>Spent on chests, gone</span><b>${num(e.burned.chests)}</b></li><li><span>Tax on settler sales, gone</span><b>${num(e.burned.tax)}</b></li><li><span>Settlers now pay, times base</span><b>${e.index.toFixed(2)}×</b></li></ul>
    ${days.length > 1 ? `<table><thead><tr><th>Day</th><th>Coins</th><th>Prices</th><th>Living cities</th></tr></thead><tbody>${days.map((d, i) => `<tr><td>${e.days.length - days.length + i}</td><td>${num(d.coins)}</td><td>${d.index.toFixed(2)}×</td><td>${d.reach.filter((r) => r > 0).length} of ${d.markets}</td></tr>`).join('')}</tbody></table>` : ''}
    <h2>Start again</h2>
    <div class="sheet"><label>World number <input id="seed" type="number" inputmode="numeric" min="1" value="${ui.seed ?? w.seed}"></label><div class="acts">${ui.sure ? '<button class="main" data-new="yes">Yes, leave this world</button><button data-new="no">Keep playing</button>' : '<button data-new="ask">New world</button>'}</div></div>`;
  },
};

function offersFor(w, me) {
  const bids = w.bids.filter((b) => b.to === me.id), sent = w.bids.filter((b) => b.by === me.id), name = (id) => S.settler(w, id).name;
  return `${bids.length ? `<h2>Offers for your things</h2><ul class="rows tall">${bids.map((b) => { const o = S.market(w, b.m), short = S.count(me.chests[b.m], b.item) < b.n; return `<li><div class="grow"><b>${b.n} ${low(b.item)}</b> <span class="dim">for ${esc(name(b.by))}</span><div class="dim">${coin(b.price * b.n)} coins, ${num(b.price / ITEMS[b.item].value)}× base, in ${o.name}${short ? '. You no longer have that many' : ''}</div></div>${btn('Accept', 'answer', { bid: b.id, yes: true }, 'main', short)}${btn('Decline', 'answer', { bid: b.id, yes: false })}</li>`; }).join('')}</ul>` : ''}
    ${sent.length ? `<h2>Offers you made</h2><ul class="rows tall">${sent.map((b) => `<li><div class="grow"><b>${b.n} ${low(b.item)}</b> <span class="dim">from ${esc(name(b.to))}</span><div class="dim">${coin(b.price * b.n)} coins set aside, ${clock(b.ends - w.t)} left</div></div>${btn('Withdraw', 'cancel', { bid: b.id })}</li>`).join('')}</ul>` : ''}`;
}
function todays(w, me) {
  return `<h2>Today <span class="dim">new ones in ${clock(D.DAY - (w.t % D.DAY))}</span></h2><ul class="rows tall">${me.daily.list.map((q) => daily(w, me, q)).join('')}</ul>`;
}
function road(w, me) {
  return `<h2>Road</h2><p>Anyone travels ${Math.round((D.ROAD_SPEED - 1) * 100)}% faster on a road, and walking to a place follows roads when that is quicker. You lay it as you walk: 1 stone block a tile, or 2 planks a tile over water.</p>
    <div class="parts"><span>${S.count(me.inv, 'block')} blocks carried</span><span>${S.count(me.inv, 'plank')} planks carried</span></div>
    <div class="acts">${me.paving ? btn('Stop laying road', 'pave', { on: false }, 'main') : btn('Lay road as I walk', 'pave', { on: true })}</div>
    ${me.paving ? `<div class="acts">${w.markets.filter((o) => dist(o, me) > 4).sort((a, b) => dist(a, me) - dist(b, me)).slice(0, 3).map((o) => btn(`Towards ${o.name}`, 'go', { x: o.x, y: o.y + 1.4 })).join('')}</div>` : ''}`;
}

// What someone else keeps, and what you would pay for it.
function another(w, me, ui, s, m) {
  const items = Object.entries(s.chests[m.id] ?? {}).sort((a, b) => ITEMS[b[0]].value * b[1] - ITEMS[a[0]].value * a[1]), it = s.chests[m.id]?.[ui.want] ? ui.want : null, v = it && ITEMS[it].value, has = it && s.chests[m.id][it];
  const n = Math.max(1, Math.min(has || 1, ui.bidN ?? 1)), price = ui.bidPrice ?? Math.round((v || 1) * 20) / 10;
  return `<h2 class="big">${num(S.treasure(s, m))}</h2>
    <p>${s.home === m.id ? `That is ${num(s.coins)} in coins, and the rest in goods.` : 'That is all in goods.'} You cannot take any of it, but you can offer coins for the goods.</p>
    ${items.length ? `<h2>Inside</h2><div class="acts">${items.map(([id, q]) => `<button data-want="${id}" aria-pressed="${it === id}">${ITEMS[id].name} × ${q}</button>`).join('')}</div>` : '<p class="note">There are no goods in it.</p>'}
    ${it ? `<div class="sheet"><label>How many <input id="bid-n" type="number" inputmode="numeric" min="1" max="${has}" value="${n}"></label><label>Offer for each <input id="bid-price" type="number" inputmode="decimal" min="${v}" max="${v * D.MARKUP}" step="0.1" value="${price}"></label><div class="acts">${btn('Make the offer', 'bid', { to: s.id, id: it, n: '#bid-n', price: '#bid-price', m: m.id }, 'main')}<span class="dim"><span id="bid-sum">${num(n * price)}</span> coins are set aside. From ${num(v)} to ${num(v * D.MARKUP)} each</span></div></div>` : items.length ? '<p class="note">Pick something to make an offer for it.</p>' : ''}
    ${offersFor(w, me)}`;
}

// Where a settler you are looking for can be found, as far as anyone can tell.
function whereabouts(w, me, o) {
  const m = marketOf(w, o.x, o.y);
  return m ? `${o.name} is safe in ${m.name} for now.` : `${o.name} is out in the wild, ${tiles(dist(o, me))} away.`;
}
function daily(w, me, q) {
  const done = q.got >= q.want, o = q.k === 'defeat' && S.settler(w, q.id), m = q.m && S.market(w, q.m), n = Math.floor(q.got), it = q.id && ITEMS[q.id] && low(q.id);
  const [title, text] = {
    gather: () => [`Gather ${q.want} ${it}`, ''],
    craft: () => [`Make ${q.want} ${it}`, ''],
    give: () => [`Give a city goods worth ${q.want}`, ''],
    hunt: () => [`Kill ${q.want > 1 ? q.want : 'a'} ${D.ANIMALS[q.id].name.toLowerCase()}${q.want > 1 ? 's' : ''}`, ''],
    defeat: () => [`Defeat ${esc(o.name)}`, me.shadow > 0.15 ? `${esc(o.name)} wants what is yours.` : `${esc(o.name)} has far more than anyone needs.`],
    rob: () => [`Take goods worth ${q.want} from fallen settlers`, 'They carry what should be yours.'],
    strip: () => [`Gather ${q.want} ${it} around ${m.name}`, `Why should ${m.name} have it?`],
  }[q.k]();
  return `<li class="${done ? 'done' : ''}"><div class="grow"><b>${title}</b><div class="dim">${done ? `Done. You earned ${q.pay} coins.` : `${text ? `${text} ` : ''}${o ? whereabouts(w, me, o) : q.want > 1 ? `${n} of ${q.want}.` : ''} Pays ${coin(q.pay)}`}</div></div>${done ? '' : o && !S.safe(w, o) ? btn('Go there', 'go', { x: o.x, y: o.y }) : m ? btn('Go there', 'go', { x: m.x, y: Math.min(D.SIZE - 1, m.y + m.reach + 2) }) : ''}</li>`;
}

function lairs(w, me) {
  const known = w.camps.filter((c) => c.seen[me.id]).sort((a, b) => dist(a, me) - dist(b, me));
  return `<h2>Goblin lairs</h2>${known.length ? `<ul class="rows tall">${known.map((c) => `<li><div class="grow"><b>${c.name}</b><div class="dim">${tiles(dist(c, me))} away. ${feeling(bond(c, me))}</div></div>${btn('Walk there', 'go', { x: c.x, y: Math.min(D.SIZE - 1, c.y + 7) })}</li>`).join('')}</ul>` : '<p class="note">You know of none. You learn where one is by coming close to it, or when its goblins rob your city.</p>'}
    <p class="note">What goblins steal ends up in the chest in their lair. They attack when they want what you carry more than they fear you, and they fear a group more than one alone. Gifts win them over. Blows and theft do the opposite.</p>`;
}

function prices(w, me) {
  return `<h2>Markets</h2><ul class="rows tall">${[...w.markets].sort((a, b) => dist(a, me) - dist(b, me)).map((m) => `<li><div class="grow"><b>${m.name}</b> <span class="dim">${ruined(m) ? 'a ruin' : people(w.settlers.filter((s) => s.home === m.id).length)}</span><div class="dim">${tiles(dist(m, me))} away, ${ruined(m) ? 'no zone' : `reaches ${m.reach.toFixed(0)}`}, ${w.listings.filter((l) => l.m === m.id).length} offers</div></div>${btn('Walk', 'go', { x: m.x, y: m.y + 1.4 })}</li>`).join('')}</ul>`;
}

export const page = (w, me, ui) => PAGES[ui.tab](w, me, ui);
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
  if (p.k === 'settler') { const s = S.settler(w, p.id); if (!s) return null; const v = S.carriedValue(s); return { title: `${s.name}, level ${S.level(s)}`, text: `${S.safe(w, s) ? 'Safe inside a zone' : 'Outside every zone'}. ${s.eq.vanity ? `Wearing ${/^[aeiou]/.test(low(s.eq.vanity)) ? 'an' : 'a'} ${low(s.eq.vanity)}. ` : ''}Carrying and wearing about ${num(v)} coins’ worth.`, action: btn('Attack', 'attack', { id: s.id }, 'main', S.safe(w, s) || S.safe(w, me)) }; }
  if (p.k === 'building') { const b = w.buildings.find((o) => o.id === p.id); if (!b) return null; return { title: BUILDINGS[b.k].name, text: `Built by ${b.owner === me.id ? 'you' : S.settler(w, b.owner)?.name}. ${b.look < 0.55 ? 'Abandoned: no zone covers it.' : 'In good order.'}` }; }
  if (p.k === 'spent') return { title: p.name, text: p.text };
  return null;
}

