# VoidRush overhaul: design

Status: awaiting James's approval. Nothing here is built yet.

## Why

James: "some parts are okay, most of it just sucks, it needs to look better and
it needs to play smoother and actually make more sense." Then: maps, items and
buildings all need to be better; some maps have better items than others, some
don't have enough, some have scattered weird items.

Success: any map loads into a match whose goal is obvious, movement feels
smooth, things visibly fall into a hole, and every map looks like a real place
with something worth eating from the first second to the last.

## What was found (measured 2026-12-29, one generated layout per map)

| Map | Items | Biggest item radius band | Main problems |
|---|---|---|---|
| City | 1,176 | all under 24 | Same few buildings in stiff grids; bare lots; empty park centre |
| Island | 2,296 | all under 24 | Map far too large; 22 of 64 areas nearly empty; benches scattered at random |
| Winter | 2,019 | 5 items at 24-41 | City copy; summer trees, bushes, benches standing on ice; near-empty downtown |
| Wild West | 1,361 | all under 24 | Mostly bare sand; buildings block the road; overlapping corrals; one building type |
| Medieval | 1,978 | all under 24 | 1,108 of the items are trees; huge empty fields; castle is the only landmark |

- The hole can reach radius 110, but almost nothing is bigger than 24. The last
  half of a match has no bigger prize to work toward.
- Test matches played by the bot AI (one run each): City's 100% goal was missed
  at 99.5% after 300s; Wild West's 50% goal was met in 86s.
- `start()` picks from all registered levels, including `city-test` and
  `sizelab`. `sizelab` has eating and the timer disabled.
- The black mouth disc covers the pit, hiding falling items.
- Weak items: person (peg), dog and sheep (boxes), umbrella (loose sticks),
  wagon (hoop), windmill (bare pole), stall (plain table), driftwood (X), cart,
  deadtree, longhouse, mill (no sails), igloo, church, car, bus, woodbuilding.
- Items that hold up: hydrant, trash can, bench, snowman, snow pine, gift box,
  barrel, lighthouse, keep, gatehouse, apartment, cone.
- Desktop swaps in KayKit models for some city items; phones and tablets do
  not, so the game looks different by device.

## Goals

1. **Make sense.** Every match is a 2:30 race against 5 bots; biggest hole wins.
2. **Feel smooth.** Eased movement, growth and camera, independent of frame rate.
3. **Look good.** Real pit, richer colour, light and shade, smooth edges.
4. **Better maps and items.** Each map is a designed place with a full food chain.
5. **Stay fast** on phones and tablets.

Non-goals: online multiplayer, new maps beyond the five, new store items, a
build step, or a framework change.

This fails if saved gold, purchases or level progress are lost, if it stops
working offline or from `file://`, or if it gets slower on touch devices.

## Approaches for the items

- **A. Rebuild items in code, in one shared style (chosen).** Same look on every
  device, no downloads, keeps offline and `file://` working. More modelling work.
- **B. Free model packs for everything.** Quick detail, but bigger downloads,
  mismatched styles, and no packs matched to all five themes yet.
- **C. Only recolour and rearrange what exists.** Cheapest, but leaves the peg
  people and box animals James is unhappy with.

With A, the KayKit swaps are switched off so all devices match. The model files
stay in the repo.

## Rules

- All matches: 150s, player plus 5 bots. Solo clear mode and its % goals go.
- Bots are easier at level 1 and get quicker, sharper and greedier up to about
  level 15. They never exceed the player's top speed for the same size.
- Placing 1st, 2nd or 3rd advances the level; lower or swallowed retries it.
- Holes can eat clearly smaller holes after the existing 15s grace period.
- Swallowed player: match ends with a results screen, as now.
- Rewards keep the current battle formula. Existing level number is kept.
- Test maps carry a `debugOnly` flag and appear only in debug mode.
- Menu, hint and results text describe exactly these rules.

## Feel

- Speed eases in and out over roughly 0.15s; still responsive to quick turns.
- Growth swells to the new size over roughly 0.25s with a small ring pulse.
- Camera smoothing uses elapsed time, so 30, 60 and 120 fps feel the same.
- Items lean over the rim, tip, drop and stay visible inside the pit. James's
  uncommitted tipping work in `js/rules.js` is the starting point and is kept.
- Small pop on eating, bigger for large items. No sound in this round.

## Look

- Replace the mouth disc with a visible pit. The ground must open without a
  geometry rebuild or per-pixel hole loop, both already found too slow.
  A stencil mask is the preferred technique; the builder must measure it.
- Rebalance the lights so whites stop bleaching and colours stay saturated.
- Edge smoothing on where the device can afford it.
- One item style: chunky shapes, bevelled or rounded forms, 3-5 colours each,
  readable from above since that is the camera's view. Roofs get real detail.
- Cleaner in-game display: timer top centre, size and next-size progress, compact
  leaderboard, and level-up text that does not cover the hole.

## Items

Every weak item listed above is rebuilt. Each map also gains variety:

- **City:** 4 car types, delivery truck, food cart, bus stop, 4 house styles,
  corner shops, cafe, offices, parking garage, crane. Landmarks: stadium, city hall.
- **Island:** surfboard, crab, sandcastle, tiki stall, beach bar, jetty, fishing
  boat, resort villa. Landmarks: volcano, moored cruise ship.
- **Winter:** skater, market stall, ski lift hut, snow-roofed cabins and shops,
  snowplough, reindeer sleigh, ice sculpture. Landmarks: ski lodge, giant tree.
- **Wild West:** horse, crates, cowboy, covered wagon, saloon, bank, jail,
  general store, church, stable, mine entrance. Landmarks: station with train, mesa.
- **Medieval:** knight, market stalls with awnings, goose, blacksmith, tavern,
  timber houses, windmill with sails, siege engine. Landmarks: castle, cathedral.

## Maps

Every map follows the same standards:

1. **Zones with a purpose.** Each map has 5-7 named areas (for example market,
   harbour, farm). Items belong to a zone; nothing is sprinkled across the map.
2. **Items sit where they would in life.** Benches face paths, cars follow lanes,
   boats float, buildings face streets. No overlaps, nothing blocking a road.
3. **A full food chain.** Item radius bands and target share of item count:
   under 5: 45-60%; 5-10: 20-30%; 10-20: 12-20%; 20-35: 3-6%; 35-60: 2-6 landmarks.
4. **Fair starts.** Every spawn has at least 25 edible items nearby at start size.
5. **No dead ground.** On an 8x8 grid, no cell has fewer than 8 items, except
   open water on Island (at most 10 such cells).
6. **Similar scale.** World half-width 600-800 and 1,000-1,600 items, so matches
   pace alike. Island shrinks most; Wild West and Medieval also shrink.
7. **Fresh each match.** Zones and details still vary by random layout.

## Speed

- Repeated items are drawn together (instancing) where it measurably helps.
- Target on every map: at most 250 draw calls in a typical mid-size view (today
  about 400-620 for a full map view, 1,365 in one large-hole City view).
- Low-power mode gets milder: less resolution loss, and it thins only decoration
  while respecting the food-chain standards. It re-checks at the next match
  rather than sticking permanently.

## Order of work

Each stage is playable and checked before the next begins.

1. Rules and broken-match fixes.
2. Movement, camera, growth, tipping, visible pit.
3. Lighting, colour, in-game display.
4. City: items and map. **James reviews before the others are started.**
5. Wild West, Medieval, Island, Winter, one at a time to City's standard.
6. Speed pass and low-power mode, then full test run before any push.

## Checking

- Unit tests for the rules, easing and bot difficulty.
- An automated map check, run over several random layouts per map, for the
  standards above (bands, empty cells, overlaps, spawn food).
- Bot-played full matches per map to check pacing.
- Screenshots of every item and map taken and inspected by the lead session.
- Existing unit, smoke and performance suites.

## Left to the builder

Exact shapes and colours, bot tuning numbers, pit technique if stencil measures
badly, file split for the new items, and zone layouts within the standards.

## Working notes

- Work is tracked in the plan file. Beads needs a data migration that James has
  not asked for, so `.beads/` is left untouched.
- Lead session plans and verifies; coding is delegated, per `CLAUDE.md`.
- Nothing is pushed to the live site without James's say-so.
