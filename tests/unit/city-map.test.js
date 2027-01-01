// The City's map standards (tests/unit/map-checks.js, with its own numbers) and the traffic loops.
const { test, describe } = require('node:test');
const assert = require('node:assert');
const { makeLoop, loopPose } = require('../../js/traffic.js');
const { planCity, CITY_SIZES, CITY_HALF_WIDTH, CITY_TRUNK } = require('../../js/levels/city-plan.js');
const { checkMap } = require('./map-checks.js');

const { plans } = checkMap({
  title: 'City', plan: planCity, sizes: CITY_SIZES, halfWidth: CITY_HALF_WIDTH, trunk: CITY_TRUNK,
  itemFiles: ['city-street.js', 'city-homes.js', 'city-big.js'],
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

// The front of a person or an animal is its +x side, so the map has to turn them like vehicles
test('City turns people and animals by their +x front', () => {
  const { CITY_VEHICLES } = require('../../js/levels/city-plan.js');
  for (const name of ['walker', 'kid', 'pup', 'pigeon', 'duck']) assert.ok(CITY_VEHICLES.has(name), name);
});
