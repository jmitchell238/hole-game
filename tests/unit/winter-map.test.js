// The Winter map's standards (tests/unit/map-checks.js) and what is special to
// it: the four landmarks, skaters on the rink and the dog sled teams.
const { test, describe } = require('node:test');
const assert = require('node:assert');
const { planWinter, WINTER_SIZES, WINTER_HALF_WIDTH, WINTER_TRUNK } = require('../../js/levels/winter-plan.js');
const { makeLoop, loopPose } = require('../../js/traffic.js');
const { checkMap } = require('./map-checks.js');

const { plans, everything } = checkMap({
  title: 'Winter', plan: planWinter, sizes: WINTER_SIZES, halfWidth: WINTER_HALF_WIDTH, trunk: WINTER_TRUNK,
  itemFiles: ['winter.js', 'winter-big.js'], stacks: false, zoneNames: 9, movers: [30, 70], landmarks: [4, 4], landmarkGap: 220,
});

describe('Winter places', () => {
  test('every layout has one lodge, great tree, ice palace and rink, and the town round them', () => {
    for (const l of everything) {
      const n = name => l.filter(q => q.name === name).length;
      for (const name of ['wilodge', 'witree', 'wiicepalace', 'wirink']) assert.strictEqual(n(name), 1, name);
      for (const [name, least] of [['wichurch', 2], ['wiclocktower', 1], ['wigingerbread', 2], ['wicarousel', 2], ['wiskijump', 1], ['wilift', 6], ['wistall', 16], ['wicabin', 8], ['wiigloo', 5], ['wiicesculpt', 8], ['wipine', 60]])
        assert.ok(n(name) >= least, `${n(name)} ${name}, should be ${least} or more`);
    }
  });

  test('the great tree stands in the market square in the middle', () => {
    for (const p of plans) { const t = p.items.find(q => q.name === 'witree'); assert.ok(Math.hypot(t.x, t.z) < 40); }
  });

  test('skaters go round on the rink, and nothing else moves across its floor', () => {
    for (const p of plans) {
      const rink = p.items.find(q => q.name === 'wirink'), loops = p.loops.map(l => makeLoop(l.pts, l.radius));
      let on = 0;
      for (const m of p.movers) {
        const len = loops[m.loop].length;
        let least = Infinity, most = 0;
        for (let s = 0; s < len; s += 6) {
          const q = loopPose(loops[m.loop], s, {}), d = Math.hypot(q.x - rink.x, q.z - rink.z);
          least = Math.min(least, d); most = Math.max(most, d);
        }
        if (most < 36) { on++; assert.strictEqual(m.name, 'wiskater'); }
        else assert.ok(least > WINTER_SIZES.wirink[0], `a ${m.name} crosses the rink`);
      }
      assert.ok(on >= 10, `${on} skaters on the rink`);
    }
  });

  test('dog sled teams: dogs in front, coupled to their sleigh, at one speed', () => {
    for (const p of plans) {
      const cars = p.movers.filter(m => m.train !== undefined), teams = new Set(cars.map(m => m.train));
      assert.ok(teams.size >= 2);
      for (const t of teams) {
        const l = cars.filter(m => m.train === t), len = makeLoop(p.loops[l[0].loop].pts, p.loops[l[0].loop].radius).length;
        assert.ok(l.length >= 3 && l[0].engine && l[l.length - 1].name === 'wisleigh');
        assert.strictEqual(new Set(l.map(m => m.loop + ' ' + m.speed)).size, 1);
        for (let i = 1; i < l.length; i++) {
          const gap = ((l[i - 1].s - l[i].s) % len + len) % len - WINTER_SIZES[l[i].name][0] - WINTER_SIZES[l[i - 1].name][0];
          assert.ok(gap > 0.5 && gap < 0.8, `${gap} between two of a team`);
        }
      }
    }
  });
});
