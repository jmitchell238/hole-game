// The City's map standards, checked over many random layouts (no browser).
const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { mulberry32 } = require('../../js/core.js');
const { makePaint, paintTriangles } = require('../../js/paint.js');
const { makeLoop, loopPose } = require('../../js/traffic.js');
const { planCity, CITY_SIZES, CITY_TRUNK, cityFootprint, footprintDistance, sampleLoop } = require('../../js/levels/city-plan.js');

const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 1);
const plans = SEEDS.map(s => planCity(mulberry32(s)));
const R = o => CITY_SIZES[o.name][0];
/** Everything a hole can eat, with traffic at its starting place. */
const everything = plans.map(p => p.items.concat(p.movers.map(m => {
  const pose = loopPose(makeLoop(p.loops[m.loop].pts, p.loops[m.loop].radius), m.s, {});
  return { name: m.name, x: pose.x, z: pose.z, mover: true };
})));
const range = l => `${Math.min(...l)} to ${Math.max(...l)}`;

describe('City map', () => {
  test('same random numbers, same town; different ones, different towns', () => {
    const flat = p => JSON.stringify([p.items, p.movers, p.botSpawns]);
    assert.strictEqual(flat(planCity(mulberry32(5))), flat(planCity(mulberry32(5))));
    assert.ok(new Set(plans.map(p => p.zones.map(z => z.zone).join())).size > 30);
  });

  test('size, item count and named zones', t => {
    for (const p of plans) assert.ok(p.world >= 600 && p.world <= 800);
    const n = everything.map(l => l.length);
    t.diagnostic(`items ${range(n)}, movers ${range(plans.map(p => p.movers.length))}`);
    assert.ok(Math.min(...n) >= 1300 && Math.max(...n) <= 1600, `items ${range(n)}`);
    for (const p of plans) assert.ok(new Set(p.zones.map(z => z.zone)).size >= 7);
  });

  test('full food chain', t => {
    const bands = [[0, 5, 0.45, 0.60], [5, 10, 0.20, 0.30], [10, 20, 0.12, 0.20], [20, 35, 0.03, 0.06]];
    for (const [a, b, lo, hi] of bands) {
      const share = everything.map(l => +(l.filter(o => R(o) >= a && R(o) < b).length / l.length).toFixed(3));
      t.diagnostic(`radius ${a}-${b}: ${range(share)}`);
      assert.ok(Math.min(...share) >= lo && Math.max(...share) <= hi, `radius ${a}-${b}: ${range(share)}`);
    }
    const big = everything.map(l => l.filter(o => R(o) >= 35).length);
    t.diagnostic(`landmarks ${range(big)}`);
    assert.ok(Math.min(...big) >= 3 && Math.max(...big) <= 6, `landmarks ${range(big)}`);
  });

  test('mid-size food in every quarter of the map', t => {
    const least = everything.map(l => Math.min(...[0, 1, 2, 3].map(q =>
      l.filter(o => R(o) >= 10 && R(o) < 20 && (o.x > 0) === !!(q & 1) && (o.z > 0) === !!(q & 2)).length)));
    t.diagnostic(`fewest in a quarter ${range(least)}`);
    assert.ok(Math.min(...least) >= 20, range(least));
  });

  test('fair starts: 25 things to eat close to every spawn', t => {
    const near = [];
    for (const p of plans) {
      assert.ok(p.botSpawns.length >= 5);
      for (const [x, z] of [p.playerSpawn, ...p.botSpawns])
        near.push(p.items.filter(o => !o.y && R(o) <= 8 && Math.hypot(o.x - x, o.z - z) < 125).length);
      for (const [x, z] of p.botSpawns.slice(0, 5)) assert.ok(Math.hypot(x - p.playerSpawn[0], z - p.playerSpawn[1]) > 200);
      assert.ok(!p.items.some(o => Math.hypot(o.x - p.playerSpawn[0], o.z - p.playerSpawn[1]) < 11), 'spawn is clear');
    }
    t.diagnostic(`within 125 of a spawn ${range(near)}`);
    assert.ok(Math.min(...near) >= 25, range(near));
  });

  test('no dead ground on an 8x8 grid', t => {
    const least = plans.map(p => {
      const n = new Array(64).fill(0), s = p.world / 4;
      for (const o of p.items) if (!o.y) n[Math.floor((o.x + p.world) / s) + 8 * Math.floor((o.z + p.world) / s)]++;
      return Math.min(...n);
    });
    t.diagnostic(`emptiest cell ${range(least)}`);
    assert.ok(Math.min(...least) >= 8, range(least));
  });

  test('nothing overlaps, and nothing stands in a lane or on a walking line', () => {
    plans.forEach((p, i) => {
      const f = p.items.filter(o => !o.y).map(o => Object.assign(cityFootprint(o.name, o.x, o.z, o.rot), { name: o.name }));
      f.sort((a, b) => a.x - b.x);
      for (let a = 0; a < f.length; a++) for (let b = a + 1; b < f.length && f[b].x - f[a].x < 120; b++)
        assert.ok(footprintDistance(f[a], f[b]) >= f[a].w + f[b].w - 0.5, `seed ${SEEDS[i]}: ${f[a].name} and ${f[b].name}`);
      for (const [n, loop] of p.loops.entries()) {
        const half = p.movers.some(m => m.loop === n && m.walk) ? 2.4 : 5.4;
        for (const [x, z] of sampleLoop(loop, 8)) for (const q of f) {
          if (Math.abs(q.x - x) > 60 || Math.abs(q.z - z) > 60) continue;
          const trunk = CITY_TRUNK[q.name];
          const s = trunk ? { x: q.x, z: q.z, dx: 1, dz: 0, half: 0, w: trunk } : q;
          assert.ok(footprintDistance(s, { x, z, dx: 1, dz: 0, half: 0 }) >= s.w + half - 0.5, `seed ${SEEDS[i]}: ${q.name} in the way at ${x | 0},${z | 0}`);
        }
      }
    });
  });

  test('towers are stacks of 4 to 6 floors, 14 apart', () => {
    for (const p of plans) {
      const s = {};
      for (const o of p.items) if (o.stackId) (s[o.stackId] = s[o.stackId] || []).push(o);
      const l = Object.values(s);
      assert.ok(l.length >= 3);
      for (const t of l) {
        assert.ok(t.length >= 4 && t.length <= 6);
        t.forEach((o, i) => assert.strictEqual(o.y, i * 14));
        assert.deepStrictEqual([t[0].name, t[t.length - 1].name], ['towerlobby', 'towertop']);
      }
    }
  });

  test('everything stands inside the map and paints without trouble', t => {
    const tris = [];
    for (const p of plans.slice(0, 6)) {
      for (const o of p.items) assert.ok(Math.max(Math.abs(o.x), Math.abs(o.z)) < p.world);
      const paint = makePaint(); p.paint(paint);
      const { xz, colors } = paintTriangles(paint.shapes);
      assert.ok(xz.every(Number.isFinite) && colors.every(Number.isInteger));
      tris.push(colors.length / 3);
    }
    t.diagnostic(`ground triangles ${range(tris)}`);
    assert.ok(Math.max(...tris) < 40000);
  });

  test('every name is in the size list, and the drawn items agree with it', t => {
    for (const p of plans) for (const o of p.items.concat(p.movers)) assert.ok(CITY_SIZES[o.name], o.name);
    const dir = path.join(__dirname, '../../js/items'), drawn = {};
    for (const f of fs.readdirSync(dir).filter(f => f.startsWith('city-')))
      for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/registerItem\(\s*'(\w+)',\s*\{\s*r:\s*([\d.]+),\s*h:\s*([\d.]+)/g)) drawn[m[1]] = [+m[2], +m[3]];
    t.diagnostic(`${Object.keys(drawn).length} of ${Object.keys(CITY_SIZES).length} items drawn so far`);
    for (const n in drawn) if (CITY_SIZES[n]) assert.deepStrictEqual(drawn[n], CITY_SIZES[n], n);
  });
});

describe('Traffic loops', () => {
  const square = [[-100, -100], [100, -100], [100, 100], [-100, 100]];

  test('length and corners', () => {
    const l = makeLoop(square, 20);
    assert.ok(Math.abs(l.length - (800 - 8 * 20 + 2 * Math.PI * 20)) < 1e-9);
    assert.ok(Math.abs(makeLoop(square, 100).length - 2 * Math.PI * 100) < 1e-9);   // a circle
  });

  test('smooth all the way round, one unit of path per unit of s, both ways', () => {
    for (const pts of [square, square.slice().reverse(), [[0, 0], [80, 10], [60, 90]]]) {
      const l = makeLoop(pts, 15), a = {}, b = {};
      for (let s = -5; s < l.length + 5; s += 0.5) {
        loopPose(l, s, a); loopPose(l, s + 0.01, b);
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        assert.ok(Math.abs(d - 0.01) < 1e-4, `jump at ${s}: ${d}`);
        assert.ok(a.dx * b.dx + a.dz * b.dz > 0.999 && Math.abs(Math.hypot(a.dx, a.dz) - 1) < 1e-9);
        assert.ok((b.x - a.x) * a.dx + (b.z - a.z) * a.dz > 0.0099, 'faces the way it goes');
      }
    }
  });

  test('cars keep right: the block is on the right-hand side of its lane', () => {
    for (const p of plans.slice(0, 5)) for (const m of p.movers.filter(m => !m.walk).slice(0, 40)) {
      const pose = loopPose(makeLoop(p.loops[m.loop].pts, p.loops[m.loop].radius), m.s, {});
      const right = [pose.x - pose.dz * 14, pose.z + pose.dx * 14];     // z runs south
      const road = v => { const q = ((v + p.world) % 300 + 300) % 300; return q < 56 ? Math.min(q, 56 - q) : -1; };
      assert.ok(road(right[0]) < 10 || road(right[1]) < 10);
    }
  });
});
