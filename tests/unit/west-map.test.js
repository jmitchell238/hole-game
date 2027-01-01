// The Wild West's map standards (tests/unit/map-checks.js) and its trains.
const { test, describe } = require('node:test');
const assert = require('node:assert');
const { planWest, WEST_SIZES, WEST_HALF_WIDTH } = require('../../js/levels/desert-plan.js');
const { makeLoop } = require('../../js/traffic.js');
const { checkMap } = require('./map-checks.js');

const { plans, everything } = checkMap({
  title: 'Wild West', plan: planWest, sizes: WEST_SIZES, halfWidth: WEST_HALF_WIDTH,
  itemFiles: ['west.js', 'west-big.js'], stacks: false, zoneNames: 9, movers: [30, 70], landmarks: [4, 6], landmarkGap: 180,
});

describe('Wild West places', () => {
  test('every layout has its church, station, fort, arch, mesa, mines and tipis', () => {
    for (const l of everything) {
      const n = name => l.filter(q => q.name === name).length;
      for (const name of ['wwchurch', 'wwstation', 'wwfort', 'wwarch', 'wwmesa']) assert.ok(n(name) >= 1, name);
      assert.ok(n('wwminehead') >= 3 && n('wwtipi') >= 12 && n('wwsaloon') >= 4, `${n('wwminehead')} mines, ${n('wwtipi')} tipis, ${n('wwsaloon')} saloons`);
    }
  });

  test('trains: one engine in front, coaches coupled on behind, all at one speed', () => {
    for (const p of plans) {
      const cars = p.movers.filter(m => m.train !== undefined), len = makeLoop(p.loops[cars[0].loop].pts, p.loops[cars[0].loop].radius).length;
      assert.strictEqual(new Set(cars.map(m => m.loop + ' ' + m.speed)).size, 1);
      for (const t of new Set(cars.map(m => m.train))) {
        const l = cars.filter(m => m.train === t);
        assert.ok(l.length >= 4 && l[0].engine && l.slice(1).every(m => !m.engine && m.name === 'wwcoach'));
        for (let i = 1; i < l.length; i++) {
          const gap = ((l[i - 1].s - l[i].s) % len + len) % len - WEST_SIZES[l[i].name][0] - WEST_SIZES[l[i - 1].name][0];
          assert.ok(gap > 0.5 && gap < 0.8, `${gap} between two cars`);
        }
      }
    }
  });
});
