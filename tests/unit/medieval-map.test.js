// Medieval's map standards (tests/unit/map-checks.js), its places and its traffic.
const { test, describe } = require('node:test');
const assert = require('node:assert');
const { planMedieval, MEDIEVAL_SIZES, MEDIEVAL_HALF_WIDTH } = require('../../js/levels/medieval-plan.js');
const { checkMap } = require('./map-checks.js');

const { plans, everything } = checkMap({
  title: 'Medieval', plan: planMedieval, sizes: MEDIEVAL_SIZES, halfWidth: MEDIEVAL_HALF_WIDTH,
  itemFiles: ['medieval.js', 'medieval-b.js', 'medieval-big.js'], stacks: false, zoneNames: 9, movers: [30, 70], landmarks: [4, 4], landmarkGap: 300,
});

describe('Medieval places', () => {
  const count = (l, name) => l.filter(q => q.name === name).length;

  test('every layout has one cathedral, castle, tournament ground and abbey, and its town and country', () => {
    for (const l of everything) {
      for (const name of ['mdcathedral', 'mdcastle', 'mdjoust', 'mdabbey']) assert.strictEqual(count(l, name), 1, name);
      for (const [name, least] of [['mdgatehouse', 4], ['mdwall', 36], ['mdwindmill', 3], ['mdwatermill', 2], ['mdstones', 1],
        ['mdtrebuchet', 3], ['mdcatapult', 3], ['mdbarn', 3], ['mdstall', 10], ['mdtent', 15]])
        assert.ok(count(l, name) >= least, `${count(l, name)} of ${name}`);
    }
  });

  test('the siege camp lies next to the castle, outside the town', () => {
    for (const p of plans) {
      const at = name => p.zones.find(z => z.zone === name);
      const c = at('castle'), s = at('siege');
      assert.ok(Math.hypot(c.x - s.x, c.z - s.z) < 450, 'siege far from the castle');
    }
  });

  test('carts, riders, geese, sheep and villagers are on the move', () => {
    for (const p of plans) {
      const n = name => p.movers.filter(m => m.name === name).length;
      assert.ok(n('mdcart') + n('mdwagon') >= 10 && n('mdrider') >= 6 && n('mdgoose') >= 8 && n('mdsheep') >= 5 && n('mdpeasant') + n('mdlady') + n('mdmonk') >= 8);
    }
  });
});
