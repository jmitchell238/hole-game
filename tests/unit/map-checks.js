// The map standards, checked over many random layouts (no browser). Not a test
// by itself: city-map.test.js and the other maps' tests call checkMap().
//
// checkMap({ title, plan, sizes, ... }) adds a suite of tests and returns
// { plans, everything }, or null while `plan` is not a function yet (one skipped test).
//   title      - name of the map
//   plan       - plan(rng) from js/levels/<map>-plan.js
//   sizes, halfWidth, trunk - the lists the plan was made with, see js/levels/plan-tools.js
//   itemFiles  - files in js/items/ that draw the map's items
//   stacks     - towers of floors, or false for a map without them
//   skipCell(x, z, plan) - true where the 8x8 cell with this middle may be thin (open water); never empty, see thinCells
// The other options and City's numbers for them are in DEFAULTS.
const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { mulberry32 } = require('../../js/core.js');
const { makePaint, paintTriangles } = require('../../js/paint.js');
const { makeLoop, loopPose } = require('../../js/traffic.js');
const { footprint, footprintDistance, sampleLoop } = require('../../js/levels/plan-tools.js');

const DEFAULTS = {
  seeds: Array.from({ length: 40 }, (_, i) => i * 7919 + 1),
  arrangements: 30,                 // more different ones than this
  world: [600, 800], items: [1300, 1600], movers: null, zoneNames: 7,   // movers: [least, most]; they count as items too
  bands: [[0, 5, 0.45, 0.60], [5, 10, 0.20, 0.30], [10, 20, 0.12, 0.20], [20, 35, 0.03, 0.06]],   // radius from, to, share from, to
  landmarkR: 35, landmarks: [3, 6], landmarkGap: 0,                     // landmarkGap: least distance between two
  quarter: { from: 10, to: 20, least: 20 },
  starts: { bots: 5, least: 25, maxR: 8, within: 125, apart: 200, clear: 11 },
  cellLeast: 8, skipCell: null, thinCells: 10,                          // thinCells: most thin cells that skipCell may allow
  stacks: { least: 3, floors: [4, 6], step: 14, bottom: 'towerlobby', top: 'towertop' },
  triangles: 40000,
  halfWidth: {}, trunk: {}, itemFiles: [],
};
const range = l => `${Math.min(...l)} to ${Math.max(...l)}`;
const within = (l, [lo, hi], what) => assert.ok(Math.min(...l) >= lo && Math.max(...l) <= hi, `${what} ${range(l)}, should be ${lo} to ${hi}`);

function checkMap(options) {
  const o = Object.assign({}, DEFAULTS, options), { title, plan, sizes, halfWidth, trunk, seeds } = o;
  if (typeof plan !== 'function') {
    test(`${title} map`, { skip: 'no plan yet' }, () => {});
    return null;
  }
  const plans = seeds.map(s => plan(mulberry32(s)));
  const R = q => sizes[q.name][0], widest = name => halfWidth[name] || sizes[name][0];
  /** Everything a hole can eat, with traffic at its starting place. */
  const everything = plans.map(p => {
    const loops = p.loops.map(l => makeLoop(l.pts, l.radius));
    return p.items.concat(p.movers.map(m => {
      const pose = loopPose(loops[m.loop], m.s, {});
      return { name: m.name, x: pose.x, z: pose.z, mover: true };
    }));
  });

  describe(`${title} map`, () => {
    test('same random numbers, same map; different ones, different maps', () => {
      const flat = p => JSON.stringify([p.items, p.movers, p.botSpawns]);
      assert.strictEqual(flat(plan(mulberry32(5))), flat(plan(mulberry32(5))));
      const kinds = new Set(plans.map(p => p.zones.map(z => `${z.zone} ${Math.round(z.x)} ${Math.round(z.z)}`).join())).size;
      assert.ok(kinds > o.arrangements, `${kinds} arrangements`);
    });

    test('every name is in the size list, and the drawn items agree with it', t => {
      const used = new Set();
      for (const p of plans) for (const q of p.items.concat(p.movers)) { used.add(q.name); assert.ok(sizes[q.name], q.name); }
      const dir = path.join(__dirname, '../../js/items'), drawn = {};
      for (const f of o.itemFiles)
        for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/registerItem\(\s*'(\w+)',\s*\{\s*r:\s*([\d.]+),\s*h:\s*([\d.]+)/g)) drawn[m[1]] = [+m[2], +m[3]];
      t.diagnostic(`${Object.keys(sizes).filter(n => drawn[n]).length} of ${Object.keys(sizes).length} items drawn so far`);
      const missing = [...used].filter(n => !drawn[n]);
      if (missing.length) t.diagnostic(`used but not drawn: ${missing.join(', ')}`);
      for (const n in drawn) if (sizes[n]) assert.deepStrictEqual(drawn[n], sizes[n], n);
    });

    test('size, item count and named zones', t => {
      within(plans.map(p => p.world), o.world, 'half-width');
      const n = everything.map(l => l.length), m = plans.map(p => p.movers.length);
      t.diagnostic(`items ${range(n)}, movers ${range(m)}`);
      within(n, o.items, 'items');
      if (o.movers) within(m, o.movers, 'movers');
      for (const p of plans) assert.ok(new Set(p.zones.map(z => z.zone)).size >= o.zoneNames);
    });

    test('full food chain', t => {
      const bad = [];
      for (const [a, b, lo, hi] of o.bands) {
        const share = everything.map(l => +(l.filter(q => R(q) >= a && R(q) < b).length / l.length).toFixed(3));
        t.diagnostic(`radius ${a}-${b}: ${range(share)}`);
        if (Math.min(...share) < lo || Math.max(...share) > hi) bad.push(`radius ${a}-${b}: ${range(share)}, should be ${lo} to ${hi}`);
      }
      assert.ok(!bad.length, bad.join('; '));
    });

    test('landmarks', t => {
      const big = everything.map(l => l.filter(q => R(q) >= o.landmarkR));
      t.diagnostic(`landmarks ${range(big.map(l => l.length))}`);
      within(big.map(l => l.length), o.landmarks, 'landmarks');
      const gaps = big.map(l => Math.min(...l.flatMap((a, i) => l.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.z - b.z) | 0))));
      t.diagnostic(`closest two ${range(gaps)} apart`);
      assert.ok(Math.min(...gaps) >= o.landmarkGap, `closest two ${range(gaps)} apart, should be ${o.landmarkGap}`);
    });

    test('mid-size food in every quarter of the map', t => {
      const { from, to, least } = o.quarter;
      const n = everything.map(l => Math.min(...[0, 1, 2, 3].map(q =>
        l.filter(i => R(i) >= from && R(i) < to && (i.x > 0) === !!(q & 1) && (i.z > 0) === !!(q & 2)).length)));
      t.diagnostic(`fewest in a quarter ${range(n)}`);
      assert.ok(Math.min(...n) >= least, `${range(n)}, should be ${least} or more`);
    });

    test('fair starts: enough to eat close to every spawn', t => {
      const s = o.starts, near = [];
      for (const p of plans) {
        const [px, pz] = p.playerSpawn;
        assert.ok(p.botSpawns.length >= s.bots);
        for (const [x, z] of [p.playerSpawn, ...p.botSpawns])
          near.push(p.items.filter(q => !q.y && R(q) <= s.maxR && Math.hypot(q.x - x, q.z - z) < s.within).length);
        for (const [x, z] of p.botSpawns.slice(0, s.bots)) assert.ok(Math.hypot(x - px, z - pz) > s.apart, `a bot starts at ${x | 0},${z | 0}, too near`);
        assert.ok(!p.items.some(q => Math.hypot(q.x - px, q.z - pz) < s.clear), 'spawn is clear');
      }
      t.diagnostic(`within ${s.within} of a spawn ${range(near)}`);
      assert.ok(Math.min(...near) >= s.least, `${range(near)}, should be ${s.least} or more`);
    });

    test('no dead ground on an 8x8 grid', t => {
      const all = [], thin = [];
      plans.forEach((p, i) => {
        const s = p.world / 4, n = new Array(64).fill(0), moving = new Array(64).fill(0);
        for (const q of everything[i]) if (!q.y) (q.mover ? moving : n)[Math.floor((q.x + p.world) / s) + 8 * Math.floor((q.z + p.world) / s)]++;
        let few = 0;
        n.forEach((count, c) => {
          const x = -p.world + (c % 8 + 0.5) * s, z = -p.world + ((c / 8 | 0) + 0.5) * s;
          if (count >= o.cellLeast || !o.skipCell || !o.skipCell(x, z, p)) { all.push(count); return; }
          few++;
          assert.ok(count + moving[c] > 0, `seed ${seeds[i]}: nothing at all around ${x | 0},${z | 0}`);
        });
        thin.push(few);
      });
      t.diagnostic(`emptiest cell ${Math.min(...all)}` + (o.skipCell ? `, thin cells ${range(thin)}` : ''));
      assert.ok(Math.min(...all) >= o.cellLeast, `emptiest cell ${Math.min(...all)}, should be ${o.cellLeast}`);
      assert.ok(Math.max(...thin) <= o.thinCells, `thin cells ${range(thin)}, should be ${o.thinCells} at most`);
    });

    test('nothing overlaps, and nothing stands in a lane or on a walking line', () => {
      const reach = 2 * Math.max(...Object.values(sizes).map(s => s[0])) + 1;
      plans.forEach((p, i) => {
        const f = p.items.filter(q => !q.y).map(q => Object.assign(footprint(sizes, halfWidth, q.name, q.x, q.z, q.rot), { name: q.name }));
        f.sort((a, b) => a.x - b.x);
        for (let a = 0; a < f.length; a++) for (let b = a + 1; b < f.length && f[b].x - f[a].x < reach; b++)
          if (footprintDistance(f[a], f[b]) < f[a].w + f[b].w - 0.5) assert.fail(`seed ${seeds[i]}: ${f[a].name} and ${f[b].name} at ${f[a].x | 0},${f[a].z | 0}`);
        for (const [n, loop] of p.loops.entries()) {
          // as wide as what goes round, and never less than a person or a car
          const on = p.movers.filter(m => m.loop === n), half = Math.max(on.some(m => m.walk) ? 2.4 : 5.4, ...on.map(m => widest(m.name) - 0.6));
          for (const [x, z] of sampleLoop(loop, 8)) for (const q of f) {
            if (Math.abs(q.x - x) > reach || Math.abs(q.z - z) > reach) continue;
            const s = trunk[q.name] ? { x: q.x, z: q.z, dx: 1, dz: 0, half: 0, w: trunk[q.name] } : q;
            if (footprintDistance(s, { x, z, dx: 1, dz: 0, half: 0 }) < s.w + half - 0.5) assert.fail(`seed ${seeds[i]}: ${q.name} in the way at ${x | 0},${z | 0}`);
          }
        }
      });
    });

    test(o.stacks ? 'towers are stacks of floors' : 'no towers', () => {
      for (const p of plans) {
        const s = {};
        for (const q of p.items) if (q.stackId) (s[q.stackId] = s[q.stackId] || []).push(q);
        const l = Object.values(s);
        if (!o.stacks) { assert.strictEqual(l.length, 0); continue; }
        assert.ok(l.length >= o.stacks.least);
        for (const t of l) {
          assert.ok(t.length >= o.stacks.floors[0] && t.length <= o.stacks.floors[1]);
          t.forEach((q, i) => assert.strictEqual(q.y, i * o.stacks.step));
          assert.deepStrictEqual([t[0].name, t[t.length - 1].name], [o.stacks.bottom, o.stacks.top]);
        }
      }
    });

    test('what drives or sails in a lane goes forward', () => {
      // traffic.js only ever moves a lane ahead: lay the loop the other way round instead
      for (const p of plans) for (const m of p.movers) if (!m.walk) assert.ok(m.speed > 0, `${m.name} has speed ${m.speed}`);
    });

    test('everything stands inside the map and paints without trouble', t => {
      for (const p of plans) for (const q of p.items) assert.ok(Math.max(Math.abs(q.x), Math.abs(q.z)) < p.world, `${q.name} at ${q.x},${q.z}`);
      const tris = [];
      for (const p of plans.slice(0, 6)) {
        const paint = makePaint(); p.paint(paint);
        const { xz, colors } = paintTriangles(paint.shapes);
        assert.ok(xz.every(Number.isFinite) && colors.every(Number.isInteger));
        tris.push(colors.length / 3);
      }
      t.diagnostic(`ground triangles ${range(tris)}`);
      assert.ok(Math.max(...tris) < o.triangles);
    });
  });
  return { plans, everything };
}

module.exports = { checkMap };
