// js/levels/plan-tools.js: placing, zones at any angle, filling up (no browser).
const { test, describe } = require('node:test');
const assert = require('node:assert');
const { mulberry32 } = require('../../js/core.js');
const { makePaint } = require('../../js/paint.js');
const { makePlan, FACE, footprint, footprintDistance, sampleLoop, squarePts } = require('../../js/levels/plan-tools.js');
const { checkMap } = require('./map-checks.js');

const sizes = { stone: [3, 4], house: [14, 20], fence: [7, 5], horse: [5.6, 10], ship: [40, 60], tree: [8, 30], walker: [3, 10], kid: [2.4, 7] };
const halfWidth = { fence: 1, horse: 2.4, ship: 9 };
const plan = (seed, world) => makePlan(mulberry32(seed || 1), { world: world || 300, sizes, halfWidth, trunk: { tree: 2 }, vehicles: new Set(['horse', 'ship']) });
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what || ''} ${a} is not ${b}`);
/** Which way an item's front (or a vehicle's nose) points on the map. */
const facing = (o, P) => P.look(o.name, 0) ? [Math.cos(o.rot), -Math.sin(o.rot)] : [Math.sin(o.rot), Math.cos(o.rot)];
const strip = o => footprint(sizes, halfWidth, o.name, o.x, o.z, o.rot);
function noOverlaps(P) {
  P.items.forEach((a, i) => P.items.slice(i + 1).forEach(b => {
    const f = strip(a), g = strip(b);
    assert.ok(footprintDistance(f, g) >= f.w + g.w, `${a.name} and ${b.name}`);
  }));
}

describe('Plan tools', () => {
  test('place refuses taken spots, lanes, kept-out spots, the edge and what allow forbids', () => {
    const P = plan();
    P.addLoop(squarePts(0, 0, 200), 30, 9);
    P.keepOut(100, 100, 20);
    P.allow = (name, x) => name !== 'house' || x < 0;
    assert.ok(P.place('stone', 0, 0));
    assert.ok(!P.place('stone', 6, 0) && P.place('stone', 6.6, 0));
    assert.ok(!P.place('stone', 200, 0) && !P.place('stone', 189, 0) && P.place('stone', 187, 0));
    assert.ok(P.place('tree', 188, 50), 'a crown may hang over a lane, a trunk may not stand in it');
    assert.ok(!P.place('tree', 191, 90));
    assert.ok(!P.place('stone', 100, 122) && P.place('stone', 100, 123.5));
    assert.ok(!P.place('stone', 298, 0));
    assert.ok(!P.place('house', 50, -50) && P.free('house', -50, -50) && P.place('house', -50, -50));
    assert.ok(!P.free('house', -50, -50));
    assert.throws(() => P.place('hause', 0, 0), /hause/);
  });

  test('a zone turned by any angle, and its mirror copy', () => {
    for (const flip of [1, -1]) for (const ry of [0.6, -2.1, Math.PI / 2]) {
      const P = plan(), b = P.zone('camp', 40, -30, { ry, flip, half: 60 });
      // local (x, z) lands where a mesh turned by ry would carry it
      const want = (x, z) => [40 + flip * x * Math.cos(ry) + z * Math.sin(ry), -30 - flip * x * Math.sin(ry) + z * Math.cos(ry)];
      assert.ok(b.put('house', 30, 10, FACE.E));
      assert.ok(b.put('horse', -30, 10, b.look('horse', FACE.E)));
      assert.ok(!b.put('stone', 58, 0), 'outside the zone');
      const [hx, hz] = want(30, 10), [ex, ez] = [want(1, 0)[0] - 40, want(1, 0)[1] + 30];
      close(P.items[0].x, hx); close(P.items[0].z, hz);
      for (const o of P.items) { const d = facing(o, P); close(d[0], ex, o.name); close(d[1], ez, o.name); }

      // paint goes with it: a slab under a slab, and an arc on the east side
      b.rect(30, 10, 20, 8, 1, 0.3); b.ring(0, 0, 9, 10, 2, { from: -0.5, to: 0.7 });
      const paint = makePaint(); P.finish({}).paint(paint);
      const [rect, arc] = paint.shapes, corner = want(30 + 10 * Math.cos(0.3) + 4 * Math.sin(0.3), 10 - 10 * Math.sin(0.3) + 4 * Math.cos(0.3));
      assert.ok(rect.pts.some(p => Math.hypot(p[0] - corner[0], p[1] - corner[1]) < 1e-9));
      const end = want(10 * Math.cos(0.7), 10 * Math.sin(0.7)), a = flip < 0 ? arc.a[0] : arc.a[arc.a.length - 1];
      close(a[0], end[0]); close(a[1], end[1]);
      assert.deepStrictEqual(P.finish({}).zones, [{ zone: 'camp', x: 40, z: -30, ry, flip }]);
    }
  });

  test('rows, rings and bunches', () => {
    const P = plan(7), b = P.zone('camp', 0, 0, { ry: 0.5 });
    assert.strictEqual(b.row('fence', [-60, -60], [60, -60], 16), 7);
    assert.strictEqual(b.row('fence', [-60, -60], [-60, 60], 16), 7);     // the two meet at a corner
    assert.strictEqual(b.ringOf('house', 0, 0, 42, 6), 6);
    for (const o of P.items.filter(o => o.name === 'house')) {
      const d = facing(o, P), l = Math.hypot(o.x, o.z);
      close(d[0], -o.x / l); close(d[1], -o.z / l);
    }
    assert.strictEqual(b.ringOf('horse', 0, 0, 18, 5, FACE.N), 5);
    for (const o of P.items.filter(o => o.name === 'horse')) assert.ok(facing(o, P)[0] * o.x + facing(o, P)[1] * o.z > 17.9, 'looks out');
    assert.strictEqual(b.scatter(['stone', 'tree'], 150, 150, 70, 30), 30);
    b.flock(-150, 150, 6, 'horse'); b.group(-150, -150, ['horse', 'horse', 'horse', 'horse']);
    assert.strictEqual(P.items.filter(o => o.name === 'horse').length, 15);
    noOverlaps(P);
  });

  test('a ring walk is a circle with its walkers on it', () => {
    const P = plan(), b = P.zone('yard', 50, 0);
    b.ringWalk(0, 0, 40, 4, ['horse', 'walker']);
    assert.deepStrictEqual(P.movers.map(m => [m.name, m.walk]), [['horse', true], ['walker', true], ['horse', true], ['walker', true]]);
    close(P.loopLength(0), 2 * Math.PI * 40);
  });

  test('topUp, fillCells and fairStarts find room anywhere, and only where it is allowed', () => {
    for (let seed = 1; seed < 6; seed++) {
      const P = plan(seed, 640), lane = P.addLoop([[-500, -300], [450, -420], [300, 500]], 120, 8);
      const land = (x, z) => Math.hypot(x, z) < 480;                     // an island
      P.allow = (name, x, z, r) => name === 'ship' ? !land(x, z) : Math.hypot(x, z) + r < 480;
      P.zone('wood', -100, 80, { ry: 0.8 }).scatter('tree', 0, 0, 120, 60);
      const spawns = [[0, 0], [300, 100], [-280, -200]];
      assert.ok(P.fairStarts(spawns, ['stone', 'kid'], { need: 30, radius: 110 }) >= 30);
      const wet = (x, z) => Math.hypot(x, z) > 360;
      assert.ok(P.fillCells('stone', { skip: wet }) >= 9);
      const before = P.items.length;
      assert.strictEqual(P.topUp('stone', [[400, 200, 1], [420, 200], [440, 200]], 2, (x, z) => x > 390 && Math.abs(z - 200) < 9), 2);
      assert.ok(P.items.length - before <= 2);
      noOverlaps(P);
      for (const o of P.items) {
        assert.ok(land(o.x, o.z));
        for (const [x, z] of spawns) assert.ok(Math.hypot(o.x - x, o.z - z) > 12 || o.name === 'tree');
        const f = strip(o), w = o.name === 'tree' ? 2 : f.w;
        for (const [x, z] of sampleLoop(P.loops[lane], 5)) assert.ok(Math.hypot(x - o.x, z - o.z) >= w + 8 - 1e-9);
      }
    }
  });
});

// A map without a plan yet must not fail its test
checkMap({ title: 'Unwritten', plan: undefined });
