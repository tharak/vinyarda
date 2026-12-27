// Every number that shapes the game. Change balance here.
// One coin is one second of work with crude tools.

export const DAY = 600;            // seconds in a game day
export const SIZE = 120;           // the world is SIZE x SIZE tiles
export const SETTLERS = 4;         // the player and 3 simulated settlers
export const CROWD = 120;          // settlers in npm run simulate, about as many as it can carry
export const MARKUP = 10;          // the market sells at 10x what it pays

// A zone grows a ring at a time, once the city has gathered all that the next ring takes: so many
// coins' worth of each of the four supplies. In between, its border stands still.
export const REACH_BASE = 4;       // how far any living market reaches, in tiles
export const RING = 2;             // and how much each ring adds
export const RING_COST = 15;       // of each supply for the first ring, 4 times that for the second, 9 times for the third
export const RING_KEEP = 0.3;      // a ring is lost once all supplies together are down to this share of what it took
export const RUIN_BELOW = 10;      // with less than this in all it is a ruin, and has no zone...
export const REVIVE_AT = 60;       // ...until it has this much again
export const UPKEEP_PER_DAY = 1;   // supplies fall by a factor of e^-1 (63%) each day
export const FOUND_MARGIN = 6;     // a new market must stand this far beyond every zone
export const TAX = 0.05;            // of each sale between settlers. These coins are destroyed

export const TRADE_RANGE = 3.5;    // tiles from a market at which you can trade
export const QUEST_LIFE = 1.5 * DAY;
export const LISTING_LIFE = 3 * DAY;
export const BID_LIFE = 1.5 * DAY;   // an offer for something in another settler's chest
export const BAG_LIFE = 300;       // dropped belongings last this many seconds
export const REGROW = 3 * DAY;     // a spent tree or vein, outside every zone

export const CARRY = 30;           // items, before any bag

// Your chest in each city. Everyone gets the first for free, a house there brings the
// second, and the rest are bought: goods from every craft, and coins that are destroyed.
export const CHESTS = [
  { name: 'Borrowed box', room: 80 },
  { name: 'Wooden chest', room: 280 },
  { name: 'Bound chest', room: 500, coins: 500, in: { plank: 15, block: 8, copper_ore: 8, leather: 6, cooked_meat: 6, salve: 4 } },
  { name: 'Strongbox', room: 800, coins: 2000, in: { plank: 30, block: 16, copper_ore: 20, leather: 12, cooked_meat: 12, salve: 10 } },
  { name: 'Iron coffer', room: 1200, coins: 6000, in: { plank: 50, block: 30, copper_ore: 30, iron_ore: 10, leather: 20, stew: 10, salve: 15 } },
  { name: 'Storeroom', room: 1800, coins: 15000, in: { plank: 80, block: 60, iron_ore: 30, leather: 30, bag: 3, stew: 20, salve: 25 } },
  { name: 'Vault', room: 2600, coins: 35000, in: { plank: 120, block: 100, iron_ore: 60, leather: 40, pack: 1, stew: 35, salve: 40 } },
  { name: 'Treasury', room: 4000, coins: 80000, in: { plank: 180, block: 160, iron_ore: 120, leather: 60, pack: 2, iron_mail: 1, stew: 60, salve: 60 } },
];

// What stands around the cross in every city, and where, from the cross. Each opens one
// page. "at" is where you stand to use it, always near enough to trade.
export const SQUARE = {
  market: { name: 'Market', sign: 'coins', x: 0, y: 0, at: [0, 1.2] },
  quests: { name: 'Notice board', sign: 'scroll', x: 2.7, y: 1.5, at: [2, 1.9] },
  build: { name: 'Builder’s yard', sign: 'house', x: -4, y: -0.7, at: [-3, 0] },
  city: { name: 'Town hall', sign: 'castle', x: -2.6, y: -3, at: [-1.8, -1.9] },
  world: { name: 'Lookout', sign: 'map', x: 2.5, y: -3, at: [1.8, -1.9] },
};

export const SPEED = 4;            // tiles a second, empty-handed
export const HP = 100;

// Roads are laid a tile at a time by walking. Over water they become a bridge.
export const ROAD_SPEED = 1.5;
export const WATER_SPEED = 0.35;
export const ROAD = { land: { block: 1 }, water: { plank: 2 } };
export const PAVING_SPEED = 0.4;

// Mounts are bought from a market for good, and those coins are destroyed. You ride
// on your own after a moment's travel, and get down to work, fight or swim.
export const MOUNTS = {
  horse: { name: 'Riding horse', speed: 1.6, price: 3000 },
  courser: { name: 'Swift courser', speed: 2, price: 50000 },
};
export const MOUNT_UP = 1.5;       // seconds of steady travel before you are in the saddle
export const MOUNT_CALM = 6;       // seconds since you were last hurt

export const SUPPLIES = {
  timber: { name: 'Timber', raw: ['wood'] },
  stone: { name: 'Stone', raw: ['stone'] },
  food: { name: 'Food', raw: ['meat', 'herb', 'trout'] },
  goods: { name: 'Metal and hides', raw: ['copper_ore', 'hide'] },
};

export const PROFESSIONS = {
  woodcutting: 'Woodcutting', mining: 'Mining', herbalism: 'Herbalism', skinning: 'Skinning', fishing: 'Fishing',
  carpentry: 'Carpentry', masonry: 'Masonry', smithing: 'Blacksmithing',
  leatherworking: 'Leatherworking', cooking: 'Cooking', alchemy: 'Alchemy',
  stealing: 'Stealing',
};
export const QUEUE = 12;   // how many different things a craft queue holds
// Stealing. One go takes this long, and gets away with a handful worth so many coins: more with
// skill. Whoever was just stolen from keeps their eyes open for a while.
export const THEFT_TIME = 4;
export const HANDFUL = [8, 48];
export const THEFT_WARY = 150;

// Raw resources. value = swing / drop, the average seconds to get one, plus whatever each uses up.
// There is a crude tool for everything but fish: for those you need a rod.
export const RAW = {
  wood: { name: 'Wood', swing: 4, drop: 1, prof: 'woodcutting', req: 1, tool: 'axe', supply: 'timber' },
  stone: { name: 'Stone', swing: 5, drop: 1, prof: 'mining', req: 1, tool: 'pick', supply: 'stone' },
  copper_ore: { name: 'Copper ore', swing: 5, drop: 0.5, prof: 'mining', req: 1, tool: 'pick', supply: 'goods' },
  tin_ore: { name: 'Tin ore', swing: 5, drop: 0.4, prof: 'mining', req: 15, tool: 'pick', supply: 'goods' },
  iron_ore: { name: 'Iron ore', swing: 6, drop: 0.3, prof: 'mining', req: 30, tool: 'pick', supply: 'goods' },
  silver_ore: { name: 'Silver ore', swing: 6, drop: 0.2, prof: 'mining', req: 45, tool: 'pick', supply: 'goods' },
  gold_ore: { name: 'Gold ore', swing: 6, drop: 0.12, prof: 'mining', req: 60, tool: 'pick', supply: 'goods' },
  mithril_ore: { name: 'Mithril ore', swing: 8, drop: 0.08, prof: 'mining', req: 78, tool: 'pick', supply: 'goods' },
  herb: { name: 'Herbs', swing: 3, drop: 0.5, prof: 'herbalism', req: 1, tool: null, supply: 'food' },
  hide: { name: 'Hide', swing: 4, drop: 0.5, prof: 'skinning', req: 1, tool: 'knife', supply: 'goods' },
  meat: { name: 'Meat', swing: 4, drop: 0.5, prof: 'skinning', req: 1, tool: 'knife', supply: 'food' },
  trout: { name: 'Trout', swing: 6, drop: 0.5, prof: 'fishing', req: 1, tool: 'rod', supply: 'food' },
  pike: { name: 'Pike', swing: 8, drop: 0.4, prof: 'fishing', req: 30, tool: 'rod', uses: 'bait', supply: 'food' },
};
export const CAST = 3.4;           // tiles from where you stand to the fish

// Crafted items. value = what goes in + the seconds it takes, shared out if it makes several.
// What comes first in `in` is the thing itself one step earlier: every better version is made from the one
// before it, with more added. For gear that may be the one you wear. Whatever is made of metal comes below.
export const RECIPES = {
  plank: { name: 'Plank', prof: 'carpentry', req: 1, time: 2, in: { wood: 2 }, supply: 'timber' },
  block: { name: 'Stone block', prof: 'masonry', req: 1, time: 3, in: { stone: 2 }, supply: 'stone' },
  leather: { name: 'Leather', prof: 'leatherworking', req: 1, time: 3, in: { hide: 2 }, supply: 'goods' },
  cooked_meat: { name: 'Cooked meat', prof: 'cooking', req: 1, time: 3, in: { meat: 1, wood: 1 }, supply: 'food', heal: 35 },
  stew: { name: 'Stew', prof: 'cooking', req: 25, time: 5, in: { cooked_meat: 2, herb: 2 }, supply: 'food', heal: 75 },
  salve: { name: 'Healing salve', prof: 'alchemy', req: 1, time: 3, in: { herb: 3 }, supply: 'food', heal: 45, combat: true },

  cooked_trout: { name: 'Grilled trout', prof: 'cooking', req: 1, time: 3, in: { trout: 1, wood: 1 }, supply: 'food', heal: 40 },
  smoked_pike: { name: 'Smoked pike', prof: 'cooking', req: 40, time: 6, in: { pike: 1, herb: 2 }, supply: 'food', heal: 100 },

  line: { name: 'Fishing line', prof: 'leatherworking', req: 1, time: 2, in: { hide: 1 }, supply: 'goods' },
  bait: { name: 'Bait', prof: 'cooking', req: 1, time: 2, in: { meat: 1 }, makes: 4, supply: 'food' },
  rod: { name: 'Fishing rod', prof: 'carpentry', req: 1, time: 6, in: { plank: 2, line: 1 }, supply: 'timber', slot: 'rod', power: 1 },

  bag: { name: 'Leather bag', prof: 'leatherworking', req: 8, time: 8, in: { leather: 3 }, supply: 'goods', slot: 'bag', power: 20 },
  leather_armor: { name: 'Leather armour', prof: 'leatherworking', req: 15, time: 15, in: { leather: 5 }, supply: 'goods', slot: 'armor', power: 0.2 },

  pack: { name: 'Hauler’s pack', prof: 'leatherworking', req: 35, time: 14, in: { bag: 1, leather: 3, copper_ore: 2 }, supply: 'goods', slot: 'bag', power: 50 },

  // Vanity: worth a good deal, good for nothing. It shows, to settlers and goblins alike.
  flower_crown: { name: 'Flower crown', prof: 'alchemy', req: 5, time: 12, in: { herb: 10 }, supply: 'food', slot: 'vanity', power: 0 },
  feathered_cap: { name: 'Feathered cap', prof: 'leatherworking', req: 12, time: 15, in: { leather: 4, herb: 2 }, supply: 'goods', slot: 'vanity', power: 0 },
  carved_mask: { name: 'Carved mask', prof: 'carpentry', req: 20, time: 25, in: { plank: 12 }, supply: 'timber', slot: 'vanity', power: 0 },
  antlered_hood: { name: 'Antlered hood', prof: 'leatherworking', req: 40, time: 40, in: { feathered_cap: 1, leather: 8, hide: 4 }, supply: 'goods', slot: 'vanity', power: 0 },
};

// The metals, each better than the one before. `req` is the skill its simplest things take, `tool` how fast its tools
// work, `blow` how hard its swords hit and `mail` what its mail takes off every blow.
export const METALS = {
  copper: { name: 'Copper', req: 1, tool: 1.5, blow: 10, mail: 0.26 },
  tin: { name: 'Bronze', req: 15, tool: 1.8, blow: 13, mail: 0.32 },   // tin on copper
  iron: { name: 'Iron', req: 30, tool: 2.2, blow: 16, mail: 0.38 },
  silver: { name: 'Silver', req: 45, tool: 2.6, blow: 19, mail: 0.43 },
  gold: { name: 'Gold', req: 60, tool: 3, blow: 22, mail: 0.48 },
  mithril: { name: 'Mithril', req: 78, tool: 3.6, blow: 27, mail: 0.55 },
};
// What is made of each: how much ore, how much more skill, how long in copper, and what the copper one is made from besides.
// The next metal takes the same amount of its own ore on top of the thing itself, and 2 seconds more.
const FORGED = {
  axe: { name: 'axe', slot: 'axe', ore: 4, req: 3, time: 8, from: {}, and: { plank: 1 } },
  pick: { name: 'pickaxe', slot: 'pick', ore: 6, req: 5, time: 10, from: {}, and: { plank: 1 } },
  knife: { name: 'knife', slot: 'knife', ore: 2, req: 0, time: 6, from: {}, and: { plank: 1 } },
  sword: { name: 'sword', slot: 'weapon', ore: 6, req: 10, time: 12, from: {}, and: { plank: 1 } },
  mail: { name: 'mail', slot: 'armor', ore: 8, req: 14, time: 18, from: { leather_armor: 1 }, and: {} },
  rod: { name: 'rod', slot: 'rod', ore: 3, req: 8, time: 10, from: { rod: 1 }, and: { line: 1 } },
  ring: { name: 'ring', slot: 'ring', ore: 3, req: 6, time: 8, from: {}, and: {} },
  crown: { name: 'crown', slot: 'vanity', ore: 12, req: 12, time: 24, from: { flower_crown: 1 }, and: {} },
};
for (const [k, f] of Object.entries(FORGED)) Object.entries(METALS).forEach(([metal, m], n, all) => {
  const last = n && all[n - 1][0], power = f.slot === 'weapon' ? m.blow : f.slot === 'armor' ? m.mail : k === 'ring' || k === 'crown' ? 0 : m.tool;
  RECIPES[`${metal}_${k}`] = { name: `${m.name} ${f.name}`, prof: 'smithing', req: m.req + f.req, time: f.time + 2 * n, in: { ...(last ? { [`${last}_${k}`]: 1 } : f.from), [`${metal}_ore`]: f.ore, ...(last ? {} : f.and) }, supply: 'goods', slot: f.slot, power };
});
export const VANITY = Object.keys(RECIPES).filter((id) => RECIPES[id].slot === 'vanity');

export const ITEMS = {};
const worth = (id) => {
  const r = RAW[id], c = RECIPES[id];
  if (r) return r.swing / r.drop + (r.uses ? worth(r.uses) : 0);
  return (c.time + Object.entries(c.in).reduce((sum, [k, n]) => sum + worth(k) * n, 0)) / (c.makes ?? 1);
};
for (const [id, r] of Object.entries(RAW)) ITEMS[id] = { id, name: r.name, supply: r.supply, value: worth(id) };
for (const [id, r] of Object.entries(RECIPES)) {
  const value = worth(id);
  ITEMS[id] = { id, name: r.name, supply: r.supply, value, slot: r.slot, power: r.power, heal: r.heal, combat: r.combat };
}
for (const [id, s] of Object.entries(SUPPLIES)) s.id = id;

export const SLOTS = {
  axe: { name: 'Axe', crude: 1 }, pick: { name: 'Pickaxe', crude: 1 }, knife: { name: 'Knife', crude: 1 }, rod: { name: 'Rod', crude: 0 },
  weapon: { name: 'Weapon', crude: 6 }, armor: { name: 'Armour', crude: 0 }, bag: { name: 'Bag', crude: 0 }, vanity: { name: 'Vanity', crude: 0 }, ring: { name: 'Ring', crude: 0 },
};

export const BUILDINGS = {
  house: { name: 'House', time: 10, in: { plank: 12, block: 8, leather: 2 }, text: `Your box in this city becomes a wooden chest with room for ${CHESTS[1].room}, which you can then upgrade.` },
  market: { name: 'Market', time: 20, in: { plank: 16, block: 16, copper_ore: 8, leather: 4 }, text: 'Starts a new city. Must stand well outside every other zone.' },
};

// What stands on a tile, by number.
export const NODES = [
  null,
  { id: 'tree', name: 'Tree', gives: 'wood', amount: 6 },
  { id: 'rock', name: 'Rock', gives: 'stone', amount: 10 },
  { id: 'copper', name: 'Copper vein', gives: 'copper_ore', amount: 9 },
  { id: 'iron', name: 'Iron vein', gives: 'iron_ore', amount: 8 },
  { id: 'herbs', name: 'Herb patch', gives: 'herb', amount: 4 },
  { id: 'trout', name: 'Shoal of trout', gives: 'trout', amount: 8, water: true },
  { id: 'pike', name: 'Shoal of pike', gives: 'pike', amount: 5, water: true },
  { id: 'tin', name: 'Tin vein', gives: 'tin_ore', amount: 8 },
  { id: 'silver', name: 'Silver vein', gives: 'silver_ore', amount: 7 },
  { id: 'gold', name: 'Gold vein', gives: 'gold_ore', amount: 6 },
  { id: 'mithril', name: 'Mithril vein', gives: 'mithril_ore', amount: 5 },
];

// The rarer ores: how many veins there are of each, and how much they keep away from where everyone starts.
// Tin is needed for everything that comes after copper, so it lies close by. Every land has at least LEAST_IRON veins of iron.
export const LEAST_IRON = 24;
export const VEINS = { 8: { count: 70, far: -0.45 }, 9: { count: 45, far: 0.3 }, 10: { count: 32, far: 0.6 }, 11: { count: 20, far: 1 } };

export const ANIMALS = {
  deer: { name: 'Deer', hp: 18, speed: 3.5, dmg: 0, sight: 4.5, temper: 'flees', swings: 5 },
  boar: { name: 'Boar', hp: 32, speed: 3.2, dmg: 5, sight: 0, temper: 'fights back', swings: 7 },
  wolf: { name: 'Wolf', hp: 34, speed: 3.9, dmg: 7, sight: 5, temper: 'attacks', swings: 5 },
  // Beasts and goblins go for settlers, never for each other.
  goblin: { name: 'Goblin', hp: 30, speed: 3.2, dmg: 5, sight: 5, temper: 'raids' },   // moved by goblins.js
};
export const ANIMAL_CAP = 90;

export const itemValue = (id) => ITEMS[id].value;

// Stolen goods carry a mark: what it is, and whose it was, as in "wood~3". The mark goes wherever
// the thing goes. It is as good as any other, but honest hands get, and pay, only half its price.
// These stand beside the plain items without showing up in lists of them.
export const HOT_PRICE = 0.5;
export const baseOf = (id) => ITEMS[id]?.base ?? id;
export function stolenId(id, owner) {
  const base = baseOf(id), key = `${base}~${owner}`;
  if (!ITEMS[key]) Object.defineProperty(ITEMS, key, { value: { ...ITEMS[base], id: key, name: `Stolen ${ITEMS[base].name.toLowerCase()}`, base, from: owner } });
  return key;
}
export function recallStolen(text) { for (const [, id, owner] of text.matchAll(/"([a-z_]+)~(\d+)"/g)) if (ITEMS[id]) stolenId(id, +owner); }

// Goblins. They keep a chest in each lair, fill it slowly by themselves, and raid cities.
export const LAIRS = 3;             // how many there are at a time, at most...
export const LAIR_PER = 8;          // ...and one for each so many settlers
export const LAIR_FIRST = 2 * DAY;  // settlers get this long in peace
export const LAIR_EVERY = 0.7 * DAY;
export const LAIR_CLEAR = 13;       // tiles beyond every zone
export const LAIR_BAND = 5;         // goblins in a lair...
export const LAIR_BREED = 60;       // ...and seconds before a fallen one is replaced
export const LAIR_WORK = 0.01;      // things each brings home a second, while...
export const LAIR_ENOUGH = 300;     // ...the chest is worth less than this
export const SACK = 10;             // items a goblin can carry off
// They attack only when greed outweighs fear. Fear is the strength they face, shared out
// among the goblins there: an unarmed settler counts 1, one in iron and mail about 4.
export const GREED = 1;             // what every goblin has...
export const GREED_PER = 150;       // ...and 1 more for each so many coins' worth you carry
export const CITY_GREED_PER = 400;  // the same, for the shelves and the hoards in a city
export const TERROR = 1.5;          // with fear this many times greed, they pay you to leave
export const GIFT_RANGE = 8;        // further than they can see, so you can leave it and go
export const BOND_COST = 200;       // coins' worth of gifts to win a lair over completely
export const BOND_DAYS = 5;         // friendship and grudges fade over this long
export const AT_PEACE = 0.3;        // from here they start no fights with you...
export const FRIENDS = 0.6;         // ...and from here they leave your chest alone

// Daily quests, paid in new coins.
export const DAILY = 3;
export const DAILY_WORK = 60;       // seconds of work each one asks for
export const DAILY_PAY = 20;        // for every kind alike: nobody has to be paid to do wrong

// Riches cast a shadow. Nothing in the game ever says so; players are meant to work it
// out. It runs from 0 to 1, creeps up on whoever hoards and lifts slowly once they spend.
// See daily.js and goblins.js for what it does.
export const SHADOW_FROM = 2000;    // wealth, in coins, at which it begins...
export const SHADOW_FULL = 40000;   // ...and at which it is complete
export const SHADOW_RISE = DAY;     // seconds to close most of the gap
export const SHADOW_FALL = 2 * DAY;
export const CORRUPT = 0.25;       // from here on nobody asks them where they got it, and they get the full price
export const THEFT_WEIGHT = 1500;  // stealing this many coins' worth would bring it all at once
export const LOOT_HALF = 250;      // and keeping this much of other people's goods pulls halfway there
export const DREAD = 40;            // levels it adds to what everyone sees over your head
