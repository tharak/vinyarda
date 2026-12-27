// What the game has to say, in pictures and numbers, with the names of items and skills beside theirs.
// Whoever wants the whole sentence holds a finger on it.
import { ITEMS, NODES, PROFESSIONS } from '../sim/data.js';
import { icon, sign } from './icons.js';

export const CRAFT_SIGN = { woodcutting: 'copper_axe', mining: 'copper_pick', herbalism: 'herb', skinning: 'copper_knife', fishing: 'rod', carpentry: 'plank', masonry: 'block', smithing: 'hammer', jewelry: 'gold_ring', leatherworking: 'leather', cooking: 'stew', alchemy: 'salve', stealing: 'hand' };
const idOf = Object.fromEntries(Object.values(ITEMS).map((i) => [i.name.toLowerCase(), i.id])), craftOf = Object.fromEntries(Object.entries(PROFESSIONS).map(([k, n]) => [n, CRAFT_SIGN[k]]));
const thing = (name) => idOf[name] ?? 'sack', node = (name) => NODES.find((n) => n?.name.toLowerCase() === name)?.gives ?? 'hand';

// Why something cannot be done: the words to look for, and the pictures that stand for them.
const WHY = [
  [/needs (\w+) (\d+)\. You have (\d+)/, (m) => `${craftOf[m[1]]}:${m[3]}/${m[2]}:${m[1]} ban`],
  [/^You need (\d+) coins|needs (\d+) coins set aside/, (m) => `coins:${m[1] ?? m[2]} ban`],
  [/^You need (\d+) (.+?)( on top.*)?\.$/, (m) => `${thing(m[2])}:${m[1]} ban`],
  [/from ([\d.]+) to ([\d.]+)/, (m) => `coins:${m[1]}–${+(+m[2]).toFixed(1)}`],
  [/They want (\d+) coins/, (m) => `coins:${m[1]} ban`],
  [/ground around the tower/, 'house tower ban'],
  [/no market here/, 'coins ban arrow stage2'],
  [/Only a keep/, 'chest ban arrow stage5'],
  [/a tower your own/, 'castle ban arrow tower'],
  [/live in a ruin/, 'stage0 arrow stage1'],
  [/castle already/, 'stage6 check'],
  [/no place for you|come to a city of yours/, 'castle person ban'],
  [/do not fear you|fear nobody/, 'swords:0 tower ban'],
  [/is yours already|serve you already/, 'tower check'],
  [/have no tower|city has grown around/, 'tower ban'],
  [/stands too close/, 'tower ban'],
  [/cannot be hired/, 'coins ban'],
  [/dead follow only/, 'skeleton arrow castle person ban'],
  [/^That place opens at level (\d)/, (m) => `ban arrow stage${m[1]}`],
  [/want a place of level (\d)/, (m) => `ban arrow stage${m[1]}`],
  [/no friends of yours/, 'swords:0 heart:0 ban'],
  [/no such place|nobody in that place/, 'person:0 ban'],
  [/well looked after/, 'house person check'],
  [/nobody to pay|nobody here to come/, 'person:0 ban'],
  [/closer to the tower/, 'boot tower'],
  [/bite only on (.+?)\./, (m) => `${thing(m[1])}:0 ban`],
  [/^This (.+?) is spent\. .* in (\d+) days/, (m) => `${node(m[1])}:0 clock sun:${m[2]}`],
  [/Clear the (.+?) first/, (m) => `hammer ban ${node(m[1])}`],
  [/bag is full, and so is your chest/, 'satchel ban chest ban'],
  [/bag is (too )?full|cannot carry any more|no room for that/, 'satchel ban'],
  [/queue is full/, 'anvil:12 ban'],
  [/afford/, 'coins ban'],
  [/fishing rod/, 'rod ban'],
  [/dry land|build on water|It would sink/, 'water ban'],
  [/off the map/, 'map ban'],
  [/Keep nothing|You keep nothing|none left/, 'chest:0 ban'],
  [/blocks new markets|stay inside the zone|inside a city’s zone\.$|has no zone/, 'ring ban'],
  [/market square|all the markets/, 'castle ban'],
  [/Too close to the \w+ of/, 'skull ban'],
  [/^One (\w+) has its hands/, (m) => `${m[1]} hand chest`],
  [/The dead want nothing/, 'skeleton ban'],
  [/treasure (of|from)|Your treasure lies|the treasure/, 'chest ban'],
  [/a road here/, 'road ban'],
  [/close to (a|another) building|Build a house|There is no such building/, 'house ban'],
  [/stone blocks to lay a road/, 'road block:0 plank:0'],
  [/cannot wear|Nothing is there/, 'helm ban'],
  [/while under attack/, 'swords stew ban salve check'],
  [/not hurt/, 'heart check'],
  [/last one a moment/, 'clock'],
  [/cannot use that/, 'heart ban'],
  [/Nobody can fight/, 'swords ban shield'],
  [/Go closer|Stand (beside|closer)|not close enough/, 'boot'],
  [/is at .+\.$|^Deliver this at/, 'boot castle'],
  [/offers up|offers waiting|quests up/, 'tag ban'],
  [/is a ruin/, 'ruin ban'],
  [/largest there is|one as fast/, 'check'],
  [/nobody to steal|nothing to gather/, 'hand ban'],
  [/your own quest|not someone else|not for you|not yours/, 'person ban'],
  [/is gone|are gone|is over/, 'eye:0'],
  [/not carrying|do not have|no longer have|not that many|Choose how many|Ask for at least/, 'satchel:0 ban'],
  [/no such|cannot do that/, 'ban'],
  [/Tap the map/, 'hand arrow pin'],
  [/A new beginning/, 'sun'],
  [/under attack/, 'swords'],
  [/Bait|out of/, 'ban'],
];
export function picsOf(text) {
  text = text.replace(/^You stop\. /, ''); for (const [words, pic] of WHY) { const m = words.exec(text); if (m) return typeof pic === 'string' ? pic : pic(m); } return null; }

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// A row of pictures out of "wood:3 arrow castle", with or without names. A third part is a name of its own, as in
// "hammer:1/5:Blacksmithing". Items lie in a slot, signs do not.
export const row = (pic, size = 26, names = false) => pic.split(' ').filter(Boolean).map((o) => { const [id, n, word] = o.split(':'), name = names && (word ?? ITEMS[id]?.name); return `<span>${ITEMS[id] ? icon(id, size) : sign(id, id === 'arrow' ? size * 0.7 : size)}${name ? `<em>${name}</em>` : ''}${n ? `<b>${n}</b>` : ''}</span>`; }).join('');
export function spoken(text, pic = picsOf(text)) { return pic ? `<span class="says" role="img" aria-label="${esc(text)}">${row(pic, 26, true)}</span>` : esc(text); }
