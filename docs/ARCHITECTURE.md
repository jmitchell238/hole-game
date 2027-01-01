# Architecture

## Files

| File | Contents |
|---|---|
| `index.html` | Markup, tab bar, script tags |
| `css/style.css` | Styles |
| `js/core.js` | Pure game math: level tiers, growth, rewards, seeded RNG (also loaded by the Node tests) |
| `js/config.js` | Constants, helpers, level registry, shared state, `GAME_VERSION` |
| `js/models.js` | Holes, props and other entities |
| `js/spatial.js` | Spatial index for collision and search queries |
| `js/paint.js` | The ground as shapes, drawn as crisp geometry or as one texture |
| `js/engine.js` | Renderer, scene, camera, lights, frame, ground |
| `js/props.js` | Prop library and `registerProp()` |
| `js/kit.js` | Item kit: every City item is one geometry with its colors in the corners, one shared material |
| `js/batch.js` | Draws all kit items in bulk, with flat sun shadows |
| `js/items/*.js` | The City items, built with the kit |
| `js/save.js` | Gold, purchases and settings in localStorage |
| `js/cosmetics.js` | Store catalog |
| `js/hole.js` | Hole visuals, cosmetics, movement, growth |
| `js/traffic.js` | Cars and people moving on loops, and putting swallowed ones back |
| `js/rules.js` | Swallowing physics, hole collisions, bot AI |
| `js/input.js` | Mouse, touch, keyboard, resize |
| `js/hud.js` | HUD, leaderboard, Store/Play/Settings tabs, level picker |
| `js/hub.js` | The Back to Arcade Hub button, only for players who came from there |
| `js/main.js` | Game loop, setup, match flow |
| `js/levels/*.js` | One file per level (City also has `city-plan.js`, its layout as plain data), plus `city-test.js` and `sizelab.js` for debugging |
| `sw.js`, `manifest.webmanifest` | PWA install and offline cache |

There's no build step. The scripts are plain `<script>` tags that share global scope, loaded in order from `index.html`, so the game also runs straight from disk.

## Levels

Each file in `js/levels/` calls `registerLevel({...})`, which adds it to `LEVELS` in `js/config.js`. When a match starts, `start()` in `js/main.js` picks a random level from `LEVELS` (skipping those marked `debugOnly`), unless debug mode is on and a level is selected. The level picker in `js/hud.js` builds one button per registered level.

City works a little differently from the other four maps, which still use the older props in `js/props.js`:

1. `planCity(rng)` in `js/levels/city-plan.js` rolls a new town every match: a 4x4 grid of blocks, each with a zone such as park, downtown or suburb. It returns plain data (items, traffic, painted ground, start positions) and never touches the screen, so the unit tests can check hundreds of towns.
2. `js/levels/city.js` hands that plan to the game.
3. `addProp()` sees that an item belongs to the kit and gives it to a batch instead of the scene.

## Items: kit and batches

`registerItem()` in `js/kit.js` adds an item. Its builder draws it from simple parts (boxes, cylinders, roofs, window walls) that end up in one geometry, with colors stored in the corners. All kit items share one material. Each item has up to three shapes: full, lite (Performance mode) and shadow (just the outline).

`js/batch.js` draws every copy of an item variant in one call. An item's `o.mesh` is a real mesh that is never put in the scene. The rules move and tip it as they always did, and each frame the batch copies the positions of the items in view. So the game rules don't know or care how an item is drawn. It also:

- draws sun shadows as flat shapes on the ground (round spots in Performance mode; Settings has a switch)
- turns the part of a tall building that covers the player's hole see-through (a dithered round window); nothing moves out of the way
- swings the legs and arms of whatever walks, in the shader, by the distance each copy has covered (everything that moves is drawn looking along +x)

## Ground: paint

A level with `paintGround(p)` describes its ground as shapes: `p.rect`, `p.round`, `p.disc`, `p.line` and so on. `js/paint.js` turns the list into geometry where the screen smooths edges, or into one texture where it doesn't. Later shapes cover earlier ones.

## Traffic

A level that returns `movers` and `loops` gets cars and people. Each mover follows a closed path with rounded corners. Cars keep their distance; people pass each other. A mover that leans on a rim stops driving and the normal falling rules take over.

Swallowed movers come back, so small food doesn't run out. After at least 18 seconds the same car or person is put somewhere on its own path, never on screen for the player and never within 90 units of a hole's rim. There are never more than the match started with. The falling rules, the grid and the batch all get the same object back, and nothing new is built.

## Bots

`botThink()` in `js/rules.js` picks a goal; the numbers behind it are in `botSkill()` in `js/core.js`. In order, a bot:

1. runs from a hole that could swallow it, sliding along the map edge when cornered
2. stays with a bite that is still tipping over its rim
3. sometimes hunts a smaller hole, and usually stays with the bite it already chose
4. otherwise picks a bite by size, distance and how much other food is around it, and skips food next to a dangerous hole

Bots are never faster than the player. Higher campaign levels mostly raise `aim`, which is how much a bot prefers a big prize over the nearest bite. It is the setting to change if matches are too easy or too hard, and small steps matter: 0.03 already shows in the results.

## Performance

Target floor: **1st-gen iPad Pro 12.9" (A9X, 2015)**.

**Minecraft runs well because it is a native Metal app**, not Safari WebGL.
We still refuse to accept a laggy hole.io clone — budget: static ground, no fog,
~0.4× internal res, thin clutter, unlit materials, no per-frame mesh rebuilds.

### What does *not* dominate cost

City Test with **~90 MeshBasicMaterial boxes** still lagged. That means
prop triangle count is **not** the primary problem once props are simple.

### What *does* dominate cost

| System | Cost | Notes |
|--------|------|--------|
| **Ground ShapeGeometry rebuild** | Very high | Was #1 — removed in v2.37+. |
| **Full-screen hole discard shader** | Very high | Per-pixel loop on the entire ground (fills the screen). Removed in v2.38 — mouth disc instead. |
| **Fog** | High | Per-fragment on every pixel. Disabled on lowEnd. |
| **Fill rate / resolution** | High | 12.9" panel; `renderScale ~0.48`. |
| **Prop meshes** | Low on City Test | ~30 basic boxes still lagged until ground/fog fixed. |
| **Draw calls** | High on full maps | City draws about 80 to 320 a frame with batches. Island now uses batches too and draws about 65 to 130. |

### Intended design (v2.37+)

```
index.html
  config.js     GAME_VERSION, GFX profile (lowEnd iPad)
  engine.js     renderer, camera, lights, STATIC ground + hole uniforms
  props.js      builders, optimizeProp (merge), addProp
  kit, batch    City items, drawn in bulk
  spatial.js    optional frustum parent (off when N is small)
  hole.js       pit/ring (shared geo, scaled)
  rules.js      simulation (broad-phase eat)
  main.js       loop: update → refreshGround(uniforms) → render
  levels/*      generate / texture / populate only
```

#### Ground

- **Static** `PlaneGeometry` + full-map texture (UVs 0–1).
- Hole openings: **shader `discard`** from hole position uniforms — **zero geometry rebuild**.
- Pit cylinder/ring still provide the 3D hole look.

#### Props

- Prefer 1 mesh + BasicMaterial on low-end test maps.
- `destroyProp` on eat (leave scene + free unique geos).
- Frustum streaming only when prop count is large (>300).
- Kit items skip all of this: they are batched (see above).

#### Loop

- `update(dt)`: move holes, eat checks near hole only.
- `refreshGround()`: write uniforms only.
- `render()`: camera, fog from camera distance, optional stream, `renderer.render`, HUD.

### How to profile

1. Settings → Debug → **City Test** (minimal props).
2. If still slow → ground/fill/JS, not buildings.
3. `bash tests/perf/run-perf.sh` for regression counts.
4. On device: watch debug FPS chip (when debug on).
