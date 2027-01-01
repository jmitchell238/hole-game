// Island's map standards (tests/unit/map-checks.js), its places, its traffic and
// its coast: what floats is on the water and everything else is on land.
const { test, describe } = require('node:test');
const assert = require('node:assert');
const { planIsland, ISLAND_SIZES, ISLAND_HALF_WIDTH, ISLAND_WATER, ISLAND_EITHER, islandDepth } = require('../../js/levels/island-plan.js');
const { footprint, sampleLoop } = require('../../js/levels/plan-tools.js');
const { checkMap } = require('./map-checks.js');

const { plans, everything } = checkMap({
  title: 'Island', plan: planIsland, sizes: ISLAND_SIZES, halfWidth: ISLAND_HALF_WIDTH,
  itemFiles: ['island.js', 'island-big.js'], stacks: false, zoneNames: 9, movers: [30, 70], landmarks: [4, 4], landmarkGap: 300,
  skipCell: (x, z, p) => islandDepth(p.islands, x, z) > 0, thinCells: 10,
});

const FLOATS = ['isbuoy', 'isswimmer', 'isdolphin', 'iskayak', 'isjetski', 'isrowboat', 'isspeedboat', 'isfishboat', 'issailboat', 'iscatamaran', 'isferry', 'isliner', 'isgalleon'];

describe('Island coast', () => {
  /** Both ends and the middle of an item's strip. */
  const points = q => {
    const f = footprint(ISLAND_SIZES, ISLAND_HALF_WIDTH, q.name, q.x, q.z, q.rot);
    return [-1, 0, 1].map(s => [f.x + f.dx * f.half * s, f.z + f.dz * f.half * s]);
  };

  test('boats, swimmers, buoys and dolphins are on the water', () => {
    for (const name of FLOATS) assert.ok(ISLAND_WATER.has(name), name);
    plans.forEach((p, i) => {
      for (const q of p.items) if (ISLAND_WATER.has(q.name))
        for (const [x, z] of points(q)) assert.ok(islandDepth(p.islands, x, z) > 0, `layout ${i}: ${q.name} on land at ${x | 0},${z | 0}`);
    });
  });

  test('land things are on land', () => {
    plans.forEach((p, i) => {
      for (const q of p.items) if (!ISLAND_WATER.has(q.name) && !ISLAND_EITHER.has(q.name))
        for (const [x, z] of points(q)) assert.ok(islandDepth(p.islands, x, z) < 0, `layout ${i}: ${q.name} in the water at ${x | 0},${z | 0}`);
    });
  });

  test('every loop keeps to the water or to the land, all the way round', () => {
    plans.forEach((p, i) => p.loops.forEach((loop, n) => {
      const on = p.movers.filter(m => m.loop === n);
      if (!on.length) return;
      const water = ISLAND_WATER.has(on[0].name);
      assert.ok(on.every(m => ISLAND_WATER.has(m.name) === water), `layout ${i}: loop ${n} mixes land and water`);
      const half = Math.max(...on.map(m => ISLAND_HALF_WIDTH[m.name] || ISLAND_SIZES[m.name][0]));
      for (const [x, z] of sampleLoop(loop, 6)) {
        const d = islandDepth(p.islands, x, z);
        assert.ok(water ? d > half * 0.7 : d < -2, `layout ${i}: ${on[0].name} leaves the ${water ? 'water' : 'land'} at ${x | 0},${z | 0}`);
      }
    }));
  });

  test('spawns are on land, with water left between the islands', () => {
    for (const p of plans) {
      for (const [x, z] of [p.playerSpawn, ...p.botSpawns]) assert.ok(islandDepth(p.islands, x, z) < 0);
      let wet = 0, all = 0;
      for (let x = -p.world + 10; x < p.world; x += 20) for (let z = -p.world + 10; z < p.world; z += 20) { all++; wet += islandDepth(p.islands, x, z) > 0; }
      assert.ok(wet / all > 0.45 && wet / all < 0.7, `${(wet / all).toFixed(2)} water`);
    }
  });
});

describe('Island places', () => {
  const count = (l, name) => l.filter(q => q.name === name).length;

  test('one volcano, liner, resort and sailing ship, and all the places', () => {
    for (const l of everything) {
      for (const name of ['isvolcano', 'isliner', 'isresort', 'isgalleon']) assert.strictEqual(count(l, name), 1, name);
      for (const [name, least] of [['islighthouse', 1], ['istemple', 1], ['isferry', 1], ['iswreck', 1], ['iswing', 3], ['isvilla', 6],
        ['isbeachbar', 5], ['ispier', 6], ['isstilthut', 3], ['isreef', 8], ['ispalm', 85]])
        assert.ok(count(l, name) >= least, `${count(l, name)} of ${name}`);
    }
  });

  test('boats, swimmers, dolphins and beach walkers are on the move', () => {
    for (const p of plans) {
      const n = (...names) => p.movers.filter(m => names.includes(m.name)).length;
      assert.ok(n('isspeedboat', 'isfishboat', 'issailboat', 'iscatamaran', 'isjetski', 'isrowboat') >= 14);
      assert.ok(n('isdolphin') >= 6 && n('isswimmer') >= 6 && n('istourist') >= 16);
    }
  });
});
