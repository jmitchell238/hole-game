# Stages 3-4: Look and City

**Goal:** VoidRush looks rich and solid, runs lighter than before on every device, and City is a designed place with something worth eating from the first second to the last. James reviews City before the other maps change.

**Spec:** `docs/superpowers/specs/2026-12-29-voidrush-overhaul-design.md` (stages 3 and 4). Live is 2.44.004; this work stays on branch `look-and-city` until James says yes.

## What playing the maps showed (Dec 31, 3 bot-played matches a map)

- Colors are washed out: item colors skip the sRGB step, then get lit past white. Everything turns pastel.
- City runs out: every item was gone after about 1:54 in 2 of 3 matches. All holes end near radius 55 and nothing on the map is wider than radius 20, so the last minute has no goal.
- Island has stretches of up to 80 s without growing; Winter 55 s; Wild West 54 s.
- Draw calls climb with size: City needs 859 a frame on a phone and 1,353 on a computer at radius 60. That, not detail, is what costs time.
- Nothing moves. A city with 80 parked cars and 300 standing pegs feels dead.
- At small sizes, a building south of the hole hides it.

## Added to the spec, because playing showed they matter more than polish

- Cars drive and people walk (loops around blocks, so paths never cross).
- Buildings that block the view sink out of the way.
- City items are drawn together (instanced) now rather than in stage 6.

## Constraints

- Classic `<script>` tags, global scope, no modules, no build step, works from `file://` and offline. WebGL1 must still work.
- Never lose `holeRoyale.save.v1`: `gold`, `owned`, `color`, `design`, `campaignLevel`.
- The four other maps keep working and keep their layouts. They only pick up the shared lighting, color and display changes.
- Not slower than 2.44.004 on phone and tablet sizes: `renderMs` and draw calls from the lead's `perf.js`, before and after.
- Original shapes only. No brands, no real logos, no known characters. Shop signs carry generic words or none.
- New files go in `index.html` and `sw.js` `ASSETS`. Version `2.45.000` in `js/config.js` and `sw.js`.
- Coders do not commit and do not take their own screenshots as proof; the lead does both. No co-author lines.

## Tasks

| # | Task | Files |
|---|---|---|
| A | Kit, batches, paint, light | new `js/kit.js`, `js/batch.js`, `js/paint.js`; `js/engine.js`, `js/props.js`, `js/spatial.js`, `js/config.js`, `js/hole.js` (colors only), `js/main.js` (`init`, `render`) |
| B | Display, results, Arcade Hub button | `index.html` markup, `css/style.css`, `js/hud.js`, `js/save.js`, `js/main.js` (popups, `endMatch`, pause), new `js/hub.js` |
| C1 | Street, park and people items | new `js/items/city-street.js` |
| C2 | Vehicles, homes, shops | new `js/items/city-homes.js` |
| C3 | Big buildings and landmarks | new `js/items/city-big.js` |
| D | City layout, traffic, map check | new `js/levels/city-plan.js`, `js/traffic.js`, rewrite `js/levels/city.js`, new `tests/unit/city-map.test.js` |
| E | Pacing: growth, bots, tests, docs | `js/core.js`, `tests/**`, `docs/**` |

### Contracts

**Units and axes.** World units; a person is 10 tall. y is up, ground is y = 0. Fronts of buildings face +z. Vehicles point along +x. The camera looks from the south (+z) down at about 50 degrees, so roofs and south faces are what people see.

**`js/kit.js`** One item is one geometry with colors in its corners, drawn with one shared material.

```js
const k = makeKit({ lite });              // lite = cheap version (Performance mode, and all shadows)
k.lite                                    // builders skip small parts when true
// y is always the BOTTOM of the part. Colors are ordinary hex (0xrrggbb); the kit converts them.
// opts everywhere: { rx, ry, rz, tint } rotations about the part's own middle; tint: true = takes the item's paint color
k.box(w, h, d, color, x, y, z, { bevel, taper, topColor })   // bevel: chamfered top edges, in units; taper: top size / bottom size
k.cyl(rTop, rBottom, h, color, x, y, z, { seg })
k.ball(r, color, x, y, z, { sx, sy, sz, seg })               // y = bottom
k.gable(w, h, d, color, x, y, z, { over, endColor })         // ridge along x; over = eave overhang
k.hip(w, h, d, color, x, y, z, { ridge })                    // ridge length; 0 = pyramid
k.prism([[x, z], ...], h, color, x, y, z)                    // convex outline, extruded up
k.lathe([[r, y], ...], color, x, y, z, { seg })              // turned profile
k.panes(face, { w, h, cols, rows, gap, color, lit, frame }, x, y, z)  // window grid just proud of a wall; face 'n','s','e','w'
k.build()                                 // BufferGeometry: position, normal, color, tint; darker towards the ground
registerItem(name, { r, h, label }, [variantFn, ...], { tints: [hex, ...], clutter })
//   variantFn(k). Fills STATS and BUILDERS. Geometry is built on first use, full and lite.
//   clutter: true = may be thinned a little in Performance mode
```

**`js/batch.js`** `addProp` sends kit items here. `o.mesh` stays a real `THREE.Mesh` (shared geometry, `userData.shared`) that is never put in the scene; the rules move it as before and the batch copies its matrix each frame. One `InstancedMesh` per variant, plus one flat sun shadow per variant that shares the same matrices and uses lite geometry. `batchReset()` in `init`, `batchDraw(dt)` in `render` after the camera moves.

**`js/paint.js`** The ground as shapes, not a picture. The recorder is pure (Node-testable).

```js
const p = makePaint();
p.rect(x, z, w, d, color, { ry }); p.round(x, z, w, d, radius, color, { ry }); p.disc(x, z, r, color);
p.ring(x, z, r0, r1, color, { from, to }); p.poly([[x, z], ...], color);
p.line([[x, z], ...], width, color, { dash: [on, off], closed });   // later shapes cover earlier ones
p.shapes
```
A level with `paintGround(p)` gets this; others keep `createGroundTexture`. With edge smoothing it is drawn as crisp geometry, otherwise as one texture.

**`js/levels/city-plan.js`** Pure. `planCity(rng)` returns `{ world, playerSpawn, botSpawns, zones, items: [{ name, x, z, rot, y, stackId }], movers: [{ name, loop, s, speed }], loops: [{ pts, radius }], paint(p) }`. Exported for Node like `core.js`.

**City items (name: radius / height).** The layout and the builders both go by this list.

- C1: pigeon 1.6/2.6, duck 1.8/3, ball 1.5/3, cone2 1.7/4, meter 1.4/7, streetsign 1.6/13, drum 2/5, hydrant2 2.2/6, bin 2.3/7, postbox 2.3/8, newsbox 2.2/6, lamp 2.2/26, trafficlight 2.6/22, kid 2.4/7, walker 3/10, pup 2.8/5, crate 2.8/5, planter 3/5, scooter 3.2/7, bicycle 4.2/6, cafetable 4.6/11, bench2 5.5/5, picnic 5.6/5, shrub 5/7, flowerbed 6/3, statue 6/18, trampoline 6.5/5, foodcart 7/13, slide 7.5/11, treepine 7.5/34, stall2 8/13, treeblossom 8/26, hedge 8/6, busstop 8.5/12, treeround 8.5/30, billboard 9/24, pool 9.5/3, fountain2 14/14, bandstand 13/20
- C2: motorbike 4.9/6, hatch 9/8, sedan 9.8/8, taxi 9.8/9, suv 9.8/10, police 9.8/9, pickup 9.9/9, icecreamvan 12/13, van 12.5/13, digger 12/14, firetruck 16/14, citybus 17/14, container 11.5/10, kiosk 10.5/14, townhouse 12/38, housea 14/28, houseb 15/27, housec 14/34, housed 16/25, shopa 14/22, shopb 14/24, shopc 13/26, cafe 15/20, fuel 18/16
- C3: watertower2 11/40, towerlobby 15/14, towerfloor 15/14, towertop 15/20 (stacked, 14 tall each), crane 21/96, apartments 22/62, church2 24/58, office 24/78, cinema 25/32, glasstower 26/120, supermarket 27/22, hotel 27/88, warehouse 28/26, carpark 29/34, school 32/30, hospital 34/54, ferriswheel 37/84, cityhall 42/62, museum 44/40, stadium 57/36

### Art direction

Toy-town: chunky, slightly oversized parts, soft bevels, 3-5 colors an item, one bright accent each. Rich mid-tones, not pastel: brick 0xc4573a, terracotta 0xd97b45, cream 0xf1dfb8, teal 0x2f9c95, navy 0x2c4a72, mustard 0xe8ae3c, leaf 0x4f9d3a, pine 0x2c7a4b, blossom 0xf08fb0, asphalt 0x4a4f5a, sidewalk 0xc9c2b4, lawn 0x72b84a, glass 0x3f8fc4 with a few lit panes 0xffd97a. Roofs carry the detail (tiles in bands, vents, chimneys, skylights, helipad) because the camera sees them most. Sunlight is warm from the upper left; shadows fall to the lower right, soft blue-grey.

Triangles, full / lite: tiny 160 / 60, small 260 / 110, vehicles 420 / 150, homes 500 / 200, big 900 / 350, landmarks 3000 / 1000.

### Done when

- A: other maps render with rich color, white stays below clipping, `perf.js` runs, unit tests pass, `file://` page has no errors.
- B: from 320 px wide to 1920, nothing overlaps; the hub button shows only when opened from the hub; an old save keeps its gold, items and level.
- C: every item stays inside its radius and height, sits on the ground, and is recognizable from the game camera.
- D: over 40 layouts, the spec's six map standards pass, plus no item overlaps another or blocks a lane.
- E: over 10 matches, no player goes 12 s without something to eat, food lasts to the end, the best hole can take a landmark in the last 45 s, and a middling player finishes in the top 3 about half the time at level 1 and less at level 15.
