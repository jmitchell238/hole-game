# Development

## Running locally

There's no build step, so you can open `index.html` directly in a browser. To test the service worker and install prompt, serve it instead:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

Turning on debug mode in Settings shows a level picker on the Play tab and an FPS counter. The original 2D prototype is still at `classic2d.html`.

## Adding an item

City items are drawn in code with the kit in `js/kit.js`. A person is 10 tall, `y` is always the bottom of a part, building fronts face +z and vehicles point along +x.

1. In a file under `js/items/`, call `registerItem(name, stats, variants, opts)`:

```js
registerItem('mailvan', { r: 11, h: 12, label: 'Mail van' }, [k => {
  k.box(20, 8, 9, 0xffffff, 0, 2, 0, { tint: true });      // width, height, depth, color, x, y, z
  if (!k.lite) k.box(1, 2, 7, 0x22364f, 10, 6, 0);          // left out in Performance mode
}], { tints: [0xd8433a, 0x2f6fc4] });
```

   `r` is the hole size that can swallow it. A part with `tint: true` takes one of the `tints`. Give several functions for several looks. `clutter: true` lets Performance mode leave some out.
2. Give it a name no other map uses. A kit item with the same name as a prop in `js/props.js` replaces it everywhere.
3. For City, add it to `CITY_SIZES` in `js/levels/city-plan.js` with the same radius and height (the tests compare them), add its half-width to `CITY_HALF_WIDTH` if it is long and thin, and put it in a zone with `b.put(name, x, z, rotation)`. A spot that is taken is skipped.
4. A new file under `js/items/` needs a `<script>` tag in `index.html`, `tests/integration/smoke-levels.html` and `tests/perf/perf.html`, and a line in `ASSETS` in `sw.js`.

## Adding a level

New levels should be planned, like City:

1. Draw the items in `js/items/<name>-*.js`.
2. Write `js/levels/<name>-plan.js`: one function that takes a random number function and returns `world`, `playerSpawn`, `botSpawns`, `items`, `movers`, `loops` and `paint(p)`. Keep Three.js out of it, so `tests/unit/city-map.test.js` can be copied to check it.
3. Copy `js/levels/city.js` to `js/levels/<name>.js`. The checklist is in the comment at the top.
4. Add the files to `index.html`, the two test pages above and `ASSETS` in `sw.js`, and add the level to a group in `tests/integration/run-smoke.sh`.

Things City's tests check that made matches better: food of every size, about 25 small things near each start, no empty areas, and nothing overlapping or standing in a lane.

The older levels (Island, Winter City, Wild West, Medieval) place props directly in `populate()` and paint a ground texture. That still works. A new level joins the random rotation and the debug level picker by itself (`debugOnly: true` keeps it out of the rotation).

## Tests

```bash
bash tests/run-tests.sh              # unit + release consistency
bash tests/integration/run-smoke.sh  # boots every level
bash tests/perf/run-perf.sh          # performance budgets
```

Details are in [tests/README.md](../tests/README.md).

## Releasing

Bump `GAME_VERSION` in `js/config.js` and set `CACHE` in `sw.js` to `'voidrush-' + GAME_VERSION`. The tests check that they match. Changing `CACHE` is what makes installed copies download the update.
