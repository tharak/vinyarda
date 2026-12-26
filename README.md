# Vinyarda

**[Play it in your browser](https://tharak.github.io/vinyarda/)**

A prototype of a settler MMO with no NPCs and no ready-made cities. Players feed a market, and the market makes a city. When they stop, it becomes a ruin that anyone can bring back.

This version is played alone in the browser. The other 23 settlers are simulated, and use the same commands and rules as you.

## Play

```
npm start
```

Then open http://localhost:8080. You need Node 20 or newer and nothing else: there is no build step and nothing to install. Any static host works too.

| | Mouse or touch | Keyboard |
|---|---|---|
| Walk | Tap the ground, or press and hold | WASD, arrows |
| Gather, hunt, loot | Tap it | E for the nearest |
| Trade, craft, quests | Tap the market | |
| Attack a settler | Tap them, then Attack | |
| Zoom | Wheel | |

## The rules

**Money is time.** One coin is one second of work with crude tools. A raw resource is worth its swing time divided by its drop rate, so copper ore at 5 seconds and 50% is worth 10. A crafted item is worth its inputs plus its crafting time. Time spent searching is left out: players judge that themselves.

**The market sets the band.** It buys anything at 1× and sells at 10×. Settlers trade with each other anywhere between. Coins are created when the market buys and when a city quest is filled. They are destroyed when the market sells, when someone buys a mount or upgrades a chest, and by a 5% tax on sales between settlers. Every other payment moves coins from one settler to another.

**Giving grows the zone.** Gifts fill four supplies: timber, stone, food, and metal and hides. Reach grows with the square root of each, so balance beats bulk. Upkeep takes 63% of each supply a day.

**Zones are a weighted Voronoi.** Each market is a cone as tall as its reach, and each tile belongs to the tallest cone over it. A strong city pushes back a weak neighbour and can swallow it. New markets must stand 6 tiles beyond every zone.

**A neglected city becomes a ruin.** Once almost no supplies are left, the market has no zone and protects nobody. It still trades and still offers city quests, and giving to it brings the zone back. Buildings outside every zone stop working and look abandoned until a zone covers them again. Chests stay safe.

**Everyone sees who holds the city up.** A leaderboard ranks gifts, which count until upkeep uses them up. It brings no powers.

**Roads.** Anyone can lay road by walking with paving on: 1 stone block a tile, or 2 planks a tile over water. Everyone travels 50% faster on it, and walking to a place follows roads when that is quicker. Roads cannot cover ore or anything still growing.

**Mounts.** Any living city sells a riding horse (60% faster, 3,000 coins) and a swift courser (100% faster, 50,000 coins). A mount is never lost. You ride once you are under way, and not while swimming, laying road or just after being hurt.

**Chests.** Everyone has a chest beside the market in each city, starting as a borrowed box with room for 80. A house there makes it a wooden chest for 280. Six upgrades follow, up to 4,000, and each uses up goods from all six crafts and from 500 to 80,000 coins. Every city's chest is upgraded separately.

**Chests are open to look into.** Nobody can take from another chest, but anyone at that market can offer coins for what is inside. The coins are set aside, and the owner accepts or declines from anywhere.

**Extraction rules outside.** Nobody can fight inside a zone. Outside, whoever dies drops everything carried and worn, and anyone can take it. Coins, chests, mounts and crude tools are never lost.

**Land runs out.** Nodes are used up and grow back after 3 days, but never inside a zone. Wildlife keeps away from zones and people.

**Ten professions, all open to everyone.** Each goes to 100 and takes time. Copper and iron occur in different regions.

## Code

| Path | What is there |
|---|---|
| `src/sim/data.js` | Every number: items, recipes, buildings, prices, upkeep. Start here to change balance. |
| `src/sim/sim.js` | The rules. `act()` is the only way anyone does anything, `step()` moves time on. |
| `src/sim/world.js` | Terrain, resources, zones and finding the way |
| `src/sim/bots.js` | How the simulated settlers decide |
| `src/ui/` | Drawing and the side panel |
| `src/main.js` | Clock, controls and saving |

`src/sim/` never touches the page and runs in Node, so a server could run it as it is, with players sending the same commands over the network.

```
npm test                     # the rules, the zones, and eight days of a world running by itself
npm run simulate -- 40 1 2   # 40 days of worlds 1 and 2, one line a day
```

`vendor/` holds the Caprasimo and Figtree fonts (OFL), with their licences.

Every push to `main` runs the tests and, if they pass, publishes the site (`.github/workflows/pages.yml`). In the repository settings, Pages must have GitHub Actions as its source.
