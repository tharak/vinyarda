# Vinyarda

**[Play it in your browser](https://tharak.github.io/vinyarda/)**

A prototype of a settler MMO with no NPCs and no ready-made cities. Players feed a market, and the market makes a city. When they stop, it becomes a ruin that anyone can bring back.

Play it alone in the browser, with three simulated settlers who use the same commands and rules as you. Or run a small shared world, and live in it with up to 11 others.

## Play

```
npm start
```

Then open http://localhost:8080. You need Node 20 or newer and nothing else: there is no build step and nothing to install. Any static host works too.

| | Mouse or touch | Keyboard |
|---|---|---|
| Walk | The stick, or tap the ground | WASD, arrows |
| Act on the closest thing | The red button, or tap the thing itself | E |
| Your character: gear, bag, today's quests | Your portrait, or tap yourself | G |
| Bag | The bag button | B |
| Craft, anywhere | The anvil button. It turns gold when you can make something | C |
| Map, places, coins, and the log of your treasure | Tap the small map | M |
| Attack a settler | Tap them, then Attack | |
| Read what a picture means | Rest the mouse on it, or hold a finger on it | |
| Send a message away | Tap it or its ✕. It leaves by itself after six seconds | |
| Rules, start over | The menu under the small map | |
| Come closer or go further away | Wheel, or two fingers | |
| Turn the world | Drag with the right button, or twist two fingers | Q, R |
| Change between 3D and the flat view | The menu under the small map | |

The world is shown in 3D, seen from above. Where that is not possible you get the flat view, and the menu lets you choose it yourself, which helps on an old phone. However you turn the world, up on the stick is always away from you. An arrow on the small map shows which way you look.

Skills, items, actions and tabs show their names beside their pictures. Everything else is a picture or a number, and explains itself when you hold it.

The red button always shows what it would do: chop, mine, fish, hunt, loot, open the building, house or treasure you stand at, or hit back at whoever attacks you. A ring on the ground marks what it means. It never picks a fight with another settler by itself. Its picture is the item it uses, such as your axe beside a tree or the stone that a quest on the notice board asks for.

Up to three small buttons beside it change with the place too. They deliver to quests, give the city what it runs short of, put your bag in your treasure, wear a better tool from your bag, heal you, offer the monsters of a tower a gift, claim the tower, recruit monsters and call them along, or make something from what you carry. What the place asks for comes first. The small sign on a button tells what the thing is for: a scroll for a quest, a castle for the city, an anvil for something to make. On a keyboard they are 1, 2 and 3.

While you gather, craft or carry a full bag home, the ▶▶ button makes time run 8 times as fast. It goes back to normal by itself when the work ends, when an attack on you begins, or when your bag fills up.

When gathering, skinning or looting fills your bag, you walk to your treasure in the nearest city, or at your base, and put everything in. Do anything else on the way and the trip is off.

## Play together

```
npm run together
```

Everyone who opens the address it prints lives in one world. It needs nothing installed either. The published site has no server, so there you play alone.

- **Arriving.** You give a name and start with nothing, in the city that is doing best. A new world has four simulated settlers. There is room for 12 settlers in all: after that, someone new takes over a simulated one, or one whose player has been away for two weeks.
- **Leaving.** While you are away your settler goes on by itself, by the same rules of thumb as the simulated ones. It can earn, spend, move and be robbed. Come back with the same browser and it is yours again.
- **Time** is the same for everyone, so nobody can speed it up. It stands still when nobody is there.
- **The world is kept** in `shared-world.json`, every half minute and when the server stops. The file also holds the keys that say who is who, so do not pass it on. Delete it for a new land.
- **Settings:** `PORT`, `HOST`, `SEED` for a new land, and `WORLD` for another file.
- **Beyond your own network** put it behind something that offers https, and let it pass on answers as they come.

The server and every page run the same rules on the same commands, tick by tick, so only commands travel. Every five seconds the pages compare their world with the server's, and fetch it anew if it differs. Commands are checked by the server. But each page holds the whole world, so someone who looks for it can see what the game does not show.

## The rules

**Money is time.** One coin is one second of work with crude tools. A raw resource is worth its swing time divided by its drop rate, so copper ore at 5 seconds and 50% is worth 10. A crafted item is worth its inputs plus its crafting time. Time spent searching is left out: players judge that themselves.

**The market sets the band.** It buys anything at 1× and sells at 10×. Settlers trade with each other anywhere between. Coins are created when the market buys and when a city quest or a daily quest is filled. They are destroyed when the market sells, when someone buys a mount or upgrades a chest, and by a 5% tax on sales between settlers. Every other payment moves coins from one settler to another.

**Giving grows the zone, ring by ring.** Gifts fill four supplies: timber, stone, food, and metal and hides. The four gauges over the market show how full they are. Once all four hold what the next ring needs, and not before, the zone grows by 2 tiles all round. The nth ring needs 15 × n² of each. Upkeep takes 63% of each supply a day, but the border stands still until little is left: a ring is lost when the supplies together fall under 30% of what it took.

**Zones are a weighted Voronoi.** Each market is a cone as tall as its reach, and each tile belongs to the tallest cone over it. A strong city pushes back a weak neighbour and can swallow it. New markets must stand 6 tiles beyond every zone.

**A neglected city becomes a ruin.** Once almost no supplies are left, the market has no zone and protects nobody. It still trades and still offers city quests, and 60 worth of gifts bring a small zone back. Houses outside every zone look abandoned until a zone covers them again. Chests stay as they are.

**Everyone sees who holds the city up.** A leaderboard ranks gifts, which count until upkeep uses them up. It brings no powers.

**Roads.** Anyone can lay road by walking with paving on: 1 stone block a tile, or 2 planks a tile over water. Everyone travels 50% faster on it, and walking to a place follows roads when that is quicker. Roads cannot cover ore or anything still growing.

**Mounts.** Any living city sells a riding horse (60% faster, 3,000 coins) and a swift courser (100% faster, 50,000 coins). A mount is never lost. You ride once you are under way, and not while swimming, laying road or just after being hurt.

**The square.** Every city has the same five places around its cross, and each opens one page: market, notice board, builder's yard, town hall and lookout. They are for those who have no house there yet. Your character and the map open from anywhere. Nothing else can be built on the square.

**A city is one view.** The city itself, your treasure, trade, quests and building are tabs beside each other, and so are your tower, its treasure, trade and quests. Tapping the market, the notice board or your treasure opens the same view at the right tab. If a page cannot be used from where you stand, you walk there first.

**Your house does everything the square does.** At its door every tab works without a step. You can take a house down and get back all it was built from.

**Treasure.** What each settler owns in a city lies there as a pile of coins of its own, with its worth written under it: the goods kept there and, in the city they call home, their coins. It appears with the first of either and grows with its worth. Its owner can move it to any free spot inside the zone, as often as they like, and can put things in and take them out beside it as well as at the market. Close to where you work saves walking. It is also closer for raiders, who go to the pile itself, and of two alike prefer the nearer one. If the zone shrinks, the pile stays where it is.

**Levels.** Everyone's level shows over their head. Professions raise it, a level for every 10 points in all. Other settlers judge by it whom to rob and whom to run from.

**Chests.** Everyone's goods in each city go in a chest, starting as a borrowed box with room for 80. A house there makes it a wooden chest for 280. The levels stand side by side in your treasure, and tapping one shows what it takes. Six upgrades follow, up to 4,000, and each uses up goods from nearly every craft and from 500 to 80,000 coins. A city holds nothing greater than the first of them, the bound chest for 500. The strongbox and the iron coffer can only be had at a tower of your own, and the greatest three only once it has a keep. Every place's chest is upgraded separately.

**Chests are open to look into.** Anyone beside one, or at that market, can offer coins for what is inside. The coins are set aside, and the owner accepts or declines from anywhere. Whoever stands beside it can also try to steal.

**Stealing.** You can steal from a treasure, or pick the pocket of whoever you catch up with, inside a zone too. Skill in Stealing makes your hands quicker and lets them hold more. Dear things are harder to get away with, and it is harder still while the owner stands by or has just been stolen from. If it goes wrong you get nothing. Coins cannot be stolen. Nobody is told that they were robbed: it stands in their log, next to the map, with all that went in and out, and the log does not know who it was.

**Stolen goods are marked** with whose they were, wherever they end up, and so is anything made from them. They are as good as any other, but honest hands get only half the price for them, and pay only half for them at the market. Notice boards will not take them. What is yours you can take back in the same way, and it is no longer marked once you hold it.

**Vanity.** Crowns, caps, masks and rings do nothing but look good and be worth a lot. There is a crown and a ring for every metal, each made from the one before. Like everything worn, they fall where the wearer dies. Whoever finds them can wear them, and that includes the folk of the towers, who also find a settler in finery more tempting. They and the beasts never attack each other.

**Daily quests.** Everyone gets a new set each game day, paid in new coins as soon as they are done. All of them pay the same.

**Twelve towers** stand spread over the land from the first day, in the same places whenever you start the same land. Great treasure is only ever gathered beside them, so that is where the monsters settle. After two days of peace they arrive, one band at a time and the weakest first: in time one of each of six races, and two in a crowded world. Each has its folk, its own way of living and a chest that anyone can open. An empty tower is a ruin, and those who settle in one build it up to the level they need. Kill them all, and it falls to ruin and stands empty until others come. The map shows every tower, its level, and who holds those you have been near.

| | Level | How many | Where | What they do |
|---|---|---|---|---|
| Goblins | 2 | 5 | Close to cities | Raid. Easily frightened |
| Kobolds | 1 | 7 | Close to cities | Raid. Weak, but many, and quick |
| Skeletons | 3 | 5 | Further out | Guard their barrow. They fear nobody and want no gifts |
| Orcs | 4 | 4 | Far out | Raid. Strong, and twice as brave as goblins |
| Trolls | 5 | 2 | Far out | Guard their cave. Slow, and each blow counts. Their hide can be taken |
| Dragon | 6 | 1 | Furthest out | Guards the largest hoard there is. It fears nobody. Its hide can be taken |

**Raids.** Goblins, kobolds and orcs leave their towers to steal from cities: mostly from the market's shelves, though not every chest is safe from them. They carry it to the chest at their tower. One that is killed on the way drops its sack. Nobody from a tower follows you far from it.

**The stronger take the richer tower.** Every other day or so a band looks around for a tower that holds much more than its own and whose folk are weaker. Then all of them set out for it, with everything they own on their backs, and whoever stops them on the way can have it. Monsters never fight each other: when the stronger arrive, the weaker leave, and move into the tower that has just been left.

**Greed and fear.** They attack only when greed outweighs fear. Greed grows with what you carry. Fear is the strength of the settlers they face, counting weapons, armour and health, shared out among those beside them, so numbers count on both sides. The same goes for raids: they stay away from a city with enough people in it. Badly frightened, they drop their sack, or throw down goods from their chest, and run. Inside a zone they fight only those who strike them first. The dead and dragons know no fear.

**Each band remembers you.** Gifts win its folk over: first they stop starting fights with you, then they leave your chests alone. The stronger they are, the more it takes. Hitting them, killing them or opening their chest turns them against you. Either way it fades over days.

**A tower of your own.** There are three ways to one, and nobody can hold two. Tap a tower and each way that is open to you is a button, with a line in it that shows how far along you are.

- **Fear.** When you alone are as strong as all its folk together, they do as you say. Weapons, armour and health count, and so do the folk you bring along. The dead and dragons cannot be frightened.
- **Gold.** Pay them. Kobolds ask about 500 coins and a dragon nearly 16,000, which covers half of what the tower took to build. Friends pay less. The dead want nothing.
- **Walk in,** if nobody lives there. What you get is a ruin, and until you build it up, others can still move in while you are away.

As many of its monsters as there is room for then serve you. Once built, a tower asks for nothing more. It stays yours until somebody takes it.

**Six levels.** Whoever holds a tower raises it from one level to the next. The parts come from their bag and from the chest there. Each level widens its zone by 2 tiles, opens another place for monsters and makes the tower harder to take.

| Level | | Zone | What it takes | What it brings |
|---|---|---|---|---|
| 0 | Ruin | | | Nobody can live here yet |
| 1 | Tower | 6 | 12 planks, 8 stone blocks, 2 leather | Your home, with your treasure in it and room for chests up to the iron coffer |
| 2 | Market | 8 | 16 planks, 16 stone blocks, 8 copper ore, 4 leather | Trade, stables and quests at your own door |
| 3 | Barracks | 10 | 40 planks, 30 stone blocks, 8 iron ore, 12 leather | All who serve you come when you call, not just some |
| 4 | Walls | 12 | 120 stone blocks, 40 planks, 20 iron ore | Every level counts twice against those who want to take it |
| 5 | Keep | 14 | 160 stone blocks, 100 planks, 20 silver ore, 30 leather | The greatest chests there are |
| 6 | Castle | 16 | 300 stone blocks, 160 planks, 30 gold ore, 10 mithril ore | Nobody can strike you inside your walls, and you can strike nobody from there |

From level 1 on it is your base: your home moves there, coins and all. The zone keeps beasts out, but it gives no peace. Before the castle stands, other settlers can fight in there, which is why its border glows like embers.

The six levels stand side by side, each with the place for monsters that it opens, and tapping one shows what it takes or who serves there. Below them is the larder.

**Places for monsters.** Every level opens one place, and in each lives a pack of one race. The place of level 1 takes kobolds, that of level 2 takes goblins as well, and so on up to the dragon at level 6. A pack is three kobolds, goblins or skeletons, two orcs, one troll or one dragon. They come for one of two reasons:

- **Fear.** Your weapon and armour frighten the whole pack. With leather armour, a copper sword is enough for kobolds. Goblins take tin, orcs iron and trolls silver, each with armour to match.
- **Friendship.** Gifts have made you a friend of any band of their race. This is the only way to have a dragon.

The dead know neither, and follow only those who have been cast out. Whoever serves you guards the tower, by the same greed and fear as any monster, and comes along when you call. One that falls is replaced after a while. You can send a pack away at any time.

**They feed themselves.** The monsters gather what grows and lies in the zone: wood, stone, herbs and ore. They carry it to the larder, which holds 150 coins' worth for each level. They eat the cheapest things first, and whatever else is in there is yours to take. The stronger they are, the more they eat, and a wider zone has more to give. Well fed, they grow fonder of you. If the land has too little for all of them, you can give them something yourself. Hungry, they like you less from day to day, and in the end those who do not fear you leave, the biggest eaters first.

**Losing it.** Another settler takes a tower by being more frightening than its monsters, its levels and you, if you are near, all together. They get it as it stands. A stronger band can take it by storm, but only one that could live there: a tower of level 2 has nothing to fear but kobolds and goblins. And none comes in your first two days there. That brings it down one level, and a quarter of what you kept there goes to their chest. The rest lies open.

**Cast out.** Whoever strikes a settler who did them no wrong is cast out at once, by every city. Their house comes down, and they get back what it was built from. They cannot trade, put anything in or build in any city, though they can still take out what is theirs. No zone protects them, and anyone may strike them without blame. They need a tower, and can live in one from level 1 on. Their monsters go on raiding cities, which they do for no other settler. The cities take them back after a day without another such deed, once enough is forgotten. Now and then somebody is cast out who never struck a blow. Striking back is no crime: for a day after someone attacks you, you may strike them without blame.

**Beasts.** Deer run, boars fight back and wolves attack. In the woods further out live bears, which leave you alone until you strike one, and beyond them wargs, which do not. Both keep well away from cities.

**Extraction rules outside.** Settlers cannot fight each other inside a city's zone, unless one of them is cast out. Outside, whoever dies drops everything carried and worn, and anyone can take it. Dying never costs you coins, chests, mounts or crude tools.

**Land runs out.** Nodes are used up and grow back after 3 days, but never inside a zone. Wildlife keeps away from zones and people.

**Fishing.** Shoals lie in the water close to shore. Unlike other work it cannot be done with crude tools: you need a rod, made from planks and a fishing line of hide. Then you cast from dry land, or from a bridge. Trout bite for anyone. Pike need Fishing 30 and bait, one for each fish; a piece of meat makes four. Better rods, one for each metal, catch faster. Fish count as food for the city and make good meals. A shoal is spent and comes back like everything else, and a bridge laid over one drives it away for good.

**Crafting needs no building.** Anything can be made anywhere, from what you carry, as long as you have the skill. Beside a market or your own treasure, what you keep there counts too. Working things up on the spot also saves room: two wood make one plank. The anvil shows your skills and how far each has come, and under every skill all that can be made with it, with a line for each kind of thing. The skills that make nothing, such as Mining, stand at the top. Each step along a line is the same thing one step better, and what you add to get there stands above it: copper ore and a plank make an axe, and that axe with tin ore a bronze one. The one you wear will do. Gold means you can make it now, a gold edge that its parts can be made first, faded that it needs more skill. One tap makes it, parts and all, and if it beats what you wear you put it on.

**The craft queue.** You can line up as many as 12 different things. Later ones may use what earlier ones make. The queue waits while you walk, gather or fight, and goes on when you stand still. If a part is missing it says which. Tap something in the queue to take it out.

**Six metals.** Copper, tin, iron, silver, gold and mithril, in that order. Each takes more skill to mine and to work than the one before, drops less often and is worth more. All of them make the same eight things: axe, pickaxe, knife, sword, mail, fishing rod, ring and crown. Tin goes onto copper, so what it makes is bronze. Copper and tin lie near where everyone starts. Gold and mithril lie far out, and there is little of them. Rings and crowns are Jewelry, the rest is Blacksmithing.

**Five leathers.** Hide comes from deer, boars and wolves. Tougher hides come from tougher beasts: bear, warg, troll and dragon. Each takes more Skinning than the one before, and with too little of it you spoil the hide and get an ordinary one. Each makes leather armour and a bag one step better than the last. Leather armour protects about as well as mail that takes as much skill, but asks for hunting rather than mining. The best bag has room for 140 things more.

**The land** is 200 tiles across, with the first city near the middle. Close by is what beginners need. The small map shows your surroundings, and a tap opens all of it. A save from when the world was 120 tiles across goes on as it was, with the new land around it.

**Thirteen professions, all open to everyone.** Each goes to 100 and takes time. Every ore keeps to its own hills, so different cities have different things to sell.

## Code

| Path | What is there |
|---|---|
| `src/sim/data.js` | Every number: items, recipes, buildings, prices, upkeep. Start here to change balance. |
| `src/sim/sim.js` | The rules. `act()` is the only way anyone does anything, `step()` moves time on. |
| `src/sim/world.js` | Terrain, resources, zones and finding the way |
| `src/sim/towers.js` | The towers, the six races and who holds what: raids, greed, fear, friendship, claims and marches, and who serves a settler, what they gather and what they eat |
| `src/sim/bots.js` | How the simulated settlers decide |
| `src/ui/` | The pages that open over the map. `tree.js` lays the craft tree out from the recipes, `icons.js` draws the items |
| `src/ui/say.js` | Which pictures and names stand for which message |
| `src/ui/wave.js` | A zone growing: gauges, light, waves and the border moving out |
| `src/ui/aim.js` | What the buttons on the right do: the closest thing for the red one, and the best offers for the small ones |
| `src/ui3d/` | The world in 3D. `view.js` holds the camera, the light of the hour, the taps and what stands where. `ground.js` makes hills, shores and water, `nature.js`, `town.js`, `castle.js` and `figures.js` model everything on them from simple shapes that `clay.js` provides, `light.js` lets lamps and fires glow, `air.js` does smoke and sparks. There are no model files |
| `src/ui/draw.js` | The flat view, and what both views share. It is drawn layer by layer, with sun, shade and night. All of it is drawn by code, there are no image files: `land.js` paints ground, water and roads, `nature.js` trees, rocks and crystals, `town.js` the keep, houses, towers, treasure, rune stones and old ruins, `folk.js` people, beasts and goblins, `foes.js` the other races and how they live, `castle.js` what is built on to a tower, `paint.js` holds the brushes |
| `src/ui/skin.js` | Draws the oak and the vellum behind the panels when the game starts |
| `src/sim/together.js` | A shared world: who sits where, which commands belong to which tick, and what is let in |
| `src/net/link.js` | The page's connection to it |
| `tools/serve.mjs` | Serves the files, and with `--together` the shared world |
| `src/main.js` | Clock, controls and saving |

`src/sim/` never touches the page and runs in Node, which is how the server of a shared world uses it.

```
npm test                     # the rules, the zones, eight days of a world running by itself, and every 3D model
npm run simulate -- 40 1 2   # 40 days of worlds 1 and 2 with 120 settlers, one line a day
```

`vendor/` holds the Grenze Gotisch and Alegreya Sans fonts (OFL) and `three.js` (MIT), each with its licence. `three.js` is release 188 of [three](https://www.npmjs.com/package/three), cut down to the parts the game uses and made into one file with esbuild. It is only fetched for the 3D view.

Every push to `main` runs the tests and, if they pass, publishes the site (`.github/workflows/pages.yml`). In the repository settings, Pages must have GitHub Actions as its source.
