// Unit tests for js/core.js using Node's test/describe + assert
const { test, describe } = require('node:test');
const assert = require('node:assert');
const core = require('../../js/core.js');

describe('sizeLevel(r)', () => {
  test('below first tier (r < 8) → level 1', () => {
    assert.strictEqual(core.sizeLevel(7), 1);
    assert.strictEqual(core.sizeLevel(0), 1);
    assert.strictEqual(core.sizeLevel(1), 1);
  });

  test('at tier boundaries', () => {
    // SIZE_TIERS[0]=8 (not a boundary; lv 1 if r<9)
    // SIZE_TIERS[1]=9 (tier index 1 → level 2 if r>=9)
    assert.strictEqual(core.sizeLevel(8), 1);
    assert.strictEqual(core.sizeLevel(9), 2);
    assert.strictEqual(core.sizeLevel(11), 3);
    assert.strictEqual(core.sizeLevel(12), 4);
    assert.strictEqual(core.sizeLevel(14), 5);
  });

  test('max level cap (r >= 110) → level 20', () => {
    assert.strictEqual(core.sizeLevel(110), 20);
    assert.strictEqual(core.sizeLevel(200), 20);
    assert.strictEqual(core.sizeLevel(1000), 20);
  });
});

describe('growRadius(r, addArea)', () => {
  test('no area added → r unchanged', () => {
    assert.strictEqual(core.growRadius(12, 0), 12);
    assert.strictEqual(core.growRadius(50, 0), 50);
  });

  test('monotonic increase with added area', () => {
    const r1 = core.growRadius(12, 50);
    assert(r1 > 12, 'should grow');
    const r2 = core.growRadius(12, 100);
    assert(r2 > r1, 'more area → larger radius');
  });

  test('diminishing returns at large radius', () => {
    // Same addArea at r=12 vs r=80 produces less growth at r=80
    const growth12 = core.growRadius(12, 50) - 12;
    const growth80 = core.growRadius(80, 50) - 80;
    assert(growth80 < growth12, 'diminishing returns at large r');
  });

  test('always damps growth at large r', () => {
    const area = 100 * core.GROW * core.GROW_FALLOFF / (core.GROW_FALLOFF + 150);
    const damped = Math.sqrt((core.areaOf(150) + area * (1 - 150 / 240)) / Math.PI);
    assert.strictEqual(core.growRadius(150, 100), damped);
  });
});

describe('canEatR(holeR, propR)', () => {
  test('exact 1.0x boundary', () => {
    // EAT_RATIO = 1.0, so holeR >= propR * 1.0
    assert.strictEqual(core.canEatR(12, 12), true);   // 12 >= 12*1.0 = 12
    assert.strictEqual(core.canEatR(11.9, 12), false); // 11.9 < 12
  });

  test('smaller prop always eatable', () => {
    assert.strictEqual(core.canEatR(20, 10), true);
  });

  test('prop same size as hole now eatable', () => {
    assert.strictEqual(core.canEatR(10, 10), true);
  });
});

describe('maxHoleRadiusFor(world)', () => {
  test('world 200 → 50', () => {
    assert.strictEqual(core.maxHoleRadiusFor(200), 50);
  });

  test('world 1000 → 110 (capped by last tier)', () => {
    assert.strictEqual(core.maxHoleRadiusFor(1000), 110);
  });

  test('falsy world → 110 (default)', () => {
    assert.strictEqual(core.maxHoleRadiusFor(null), 110);
    assert.strictEqual(core.maxHoleRadiusFor(undefined), 110);
    assert.strictEqual(core.maxHoleRadiusFor(0), 110);
  });

  test('formula: min(world * 0.25, 110)', () => {
    assert.strictEqual(core.maxHoleRadiusFor(400), 100); // min(100, 110)
    assert.strictEqual(core.maxHoleRadiusFor(440), 110); // min(110, 110)
  });
});

describe('tierRadiusFor(trueR, cap)', () => {
  test('below tier 1 boundary (trueR < 8) → SIZE_TIERS[0]=8', () => {
    assert.strictEqual(core.tierRadiusFor(0, null), 8);
    assert.strictEqual(core.tierRadiusFor(7, null), 8);
  });

  test('at tier boundaries', () => {
    // trueR=9 → level 2 → SIZE_TIERS[1]=9
    assert.strictEqual(core.tierRadiusFor(9, null), 9);
    // trueR=14 → level 5 → SIZE_TIERS[4]=14
    assert.strictEqual(core.tierRadiusFor(14, null), 14);
    // trueR=110 → level 20 → SIZE_TIERS[19]=110
    assert.strictEqual(core.tierRadiusFor(110, null), 110);
  });

  test('between tier boundaries (snaps to lower tier)', () => {
    // trueR=10 (between 9 and 11) → level 2 → SIZE_TIERS[1]=9
    assert.strictEqual(core.tierRadiusFor(10, null), 9);
    // trueR=20 (between 18 and 21) → level 8 → SIZE_TIERS[7]=21
    assert.strictEqual(core.tierRadiusFor(20, null), 18);
  });

  test('clamping with cap parameter', () => {
    // trueR=50, cap=45 → tier target is 48, clamped to 45
    assert.strictEqual(core.tierRadiusFor(50, 45), 45);
    // trueR=100, cap=50 → tier target is 96, clamped to 50
    assert.strictEqual(core.tierRadiusFor(100, 50), 50);
    // trueR=10, cap=100 → tier target is 9, no clamping
    assert.strictEqual(core.tierRadiusFor(10, 100), 9);
  });

  test('monotonicity: higher trueR → higher or equal tier radius', () => {
    for (let r = 0; r <= 120; r += 5) {
      const prev = core.tierRadiusFor(r - 1, null);
      const curr = core.tierRadiusFor(r, null);
      assert(curr >= prev, `tierRadiusFor should be monotonic: ${r-1} → ${prev}, ${r} → ${curr}`);
    }
  });

  test('max tier (trueR >= 110) → 110', () => {
    assert.strictEqual(core.tierRadiusFor(110, null), 110);
    assert.strictEqual(core.tierRadiusFor(150, null), 110);
    assert.strictEqual(core.tierRadiusFor(500, null), 110);
  });

  test('cap prevents exceeding tier target', () => {
    // Even if tier target is 110, cap at 60
    assert.strictEqual(core.tierRadiusFor(200, 60), 60);
  });
});

describe('match rules', () => {
  test('debug-only levels are not playable', () => {
    assert.deepStrictEqual(core.playableLevelIds({ a: {}, b: { debugOnly: true }, c: {} }), ['a', 'c']);
  });
  test('bots ramp from level 1 to 15 then hold', () => {
    const a = core.botSkill(1), m = core.botSkill(8), z = core.botSkill(15);
    assert.deepStrictEqual(core.botSkill(47), z);
    assert.deepStrictEqual(core.botSkill(0), a);
    // Choosing well is what makes a bot hard to beat, so that is the main ramp
    assert(a.aim < m.aim && m.aim < z.aim && z.aim < 1);
    assert(a.hunt === 0 && z.hunt > 0 && z.hunt < 1);
    assert(a.dawdle > z.dawdle && a.retargetMin > z.retargetMin);
    for (const s of [a, m, z]) {
      assert(s.speedMul < 1, 'never as fast as the player');
      assert(s.retargetMin < s.retargetMax);
      assert(s.huntRatio >= core.PVP_RATIO, 'only chases what it can swallow');
    }
  });
  test('a bite: aim 0 takes the nearest, more aim weighs the size', () => {
    const near = [3, 40], big = [20, 90];
    const v = (i, aim) => core.biteScore(i[0], i[1], 24, aim);
    assert(v(near, 0) > v(big, 0));
    assert(v(big, 0.5) > v(near, 0.5));
    assert(core.biteScore(10, 20, 8, 0.3) > core.biteScore(10, 60, 8, 0.3));
  });
  test('sectorOf splits the round into eight', () => {
    const seen = new Set();
    for (let i = 0; i < 64; i++) {
      const k = core.sectorOf(Math.cos(i / 64 * Math.PI * 2 + 0.01), Math.sin(i / 64 * Math.PI * 2 + 0.01));
      assert(Number.isInteger(k) && k >= 0 && k < 8);
      seen.add(k);
    }
    assert.strictEqual(seen.size, 8);
    assert.strictEqual(core.sectorOf(1, -1e-20), 0);   // rounding must not give 8
  });
  test('clearOfHoles measures from the rim', () => {
    const hs = [{ x: 0, z: 0, r: 20 }, { x: 300, z: 0, r: 50 }];
    assert.strictEqual(core.clearOfHoles(hs, 111, 0, 90), true);
    assert.strictEqual(core.clearOfHoles(hs, 105, 0, 90), false);
    assert.strictEqual(core.clearOfHoles(hs, 180, 0, 90), false);
    assert.strictEqual(core.clearOfHoles([], 0, 0, 90), true);
  });
  test('top three advance, swallowed never does', () => {
    assert.deepStrictEqual([1, 2, 3, 4, 6].map(r => core.advancesLevel(r, false)), [true, true, true, false, false]);
    assert.strictEqual(core.advancesLevel(0, true), false);
  });
  test('ranking uses true size, not tier', () => {
    const a = { r: 12, trueR: 12.1 }, b = { r: 12, trueR: 13.9 };
    const list = [a, b];
    assert.deepStrictEqual(core.rankHoles(list), [b, a]);
    assert.deepStrictEqual(list, [a, b]);
  });
  test('size progress', () => {
    assert.strictEqual(core.sizeProgress(8), 0);
    assert.strictEqual(core.sizeProgress(8.5), 0.5);
    assert.strictEqual(core.sizeProgress(110), 1);
  });
});

describe('battleReward(eaten, playerR, rank)', () => {
  test('eaten: Math.max(3, round(playerR/4))', () => {
    assert.strictEqual(core.battleReward(true, 12, 0), 3);  // max(3, 3)
    assert.strictEqual(core.battleReward(true, 100, 0), 25); // max(3, 25)
  });

  test('podium bonuses (not eaten)', () => {
    // base = max(5, round(12/2)) = 6
    assert.strictEqual(core.battleReward(false, 12, 1), 31); // 6 + 25 = 31
    assert.strictEqual(core.battleReward(false, 12, 2), 21); // 6 + 15 = 21
    assert.strictEqual(core.battleReward(false, 12, 3), 16); // 6 + 10 = 16
    assert.strictEqual(core.battleReward(false, 12, 4), 6);  // 6 + 0 = 6
  });
});

describe('mulberry32(seed)', () => {
  test('same seed produces same sequence', () => {
    const rng1 = core.mulberry32(12345);
    const rng2 = core.mulberry32(12345);
    for (let i = 0; i < 5; i++) {
      assert.strictEqual(rng1(), rng2());
    }
  });

  test('different seed produces different sequence', () => {
    const rng1 = core.mulberry32(12345);
    const rng2 = core.mulberry32(67890);
    const v1 = rng1();
    const v2 = rng2();
    assert.notStrictEqual(v1, v2);
  });

  test('values in [0,1)', () => {
    const rng = core.mulberry32(12345);
    for (let i = 0; i < 100; i++) {
      const v = rng();
      assert(v >= 0 && v < 1, `value ${v} should be in [0,1)`);
    }
  });
});

describe('rand(a, b) with currentRandSource', () => {
  test('honors setRandSource for determinism', () => {
    const seed = 99999;
    core.setRandSource(core.mulberry32(seed));
    const v1 = core.rand(10, 20);

    core.setRandSource(core.mulberry32(seed));
    const v2 = core.rand(10, 20);

    assert.strictEqual(v1, v2);
  });

  test('result in [a, b)', () => {
    core.setRandSource(core.mulberry32(12345));
    for (let i = 0; i < 50; i++) {
      const v = core.rand(10, 20);
      assert(v >= 10 && v < 20, `rand(10,20) should be in [10,20)`);
    }
  });

  test('default Math.random when not set', () => {
    // Reset to Math.random (careful: don't test exact values, just presence)
    core.setRandSource(Math.random);
    const v = core.rand(0, 1);
    assert(typeof v === 'number');
    assert(v >= 0 && v < 1);
  });
});

describe('pick(arr) with currentRandSource', () => {
  test('honors setRandSource for determinism', () => {
    const arr = ['a', 'b', 'c', 'd', 'e'];

    core.setRandSource(core.mulberry32(12345));
    const v1 = core.pick(arr);

    core.setRandSource(core.mulberry32(12345));
    const v2 = core.pick(arr);

    assert.strictEqual(v1, v2);
  });

  test('returns element from array', () => {
    const arr = ['x', 'y', 'z'];
    core.setRandSource(core.mulberry32(12345));
    for (let i = 0; i < 20; i++) {
      const v = core.pick(arr);
      assert(arr.includes(v), `pick should return element from array`);
    }
  });
});

describe('checkinToday(dateObj)', () => {
  test('format YYYY-M-D (not zero-padded)', () => {
    const date = new Date(2025, 0, 15); // Jan 15, 2025
    assert.strictEqual(core.checkinToday(date), '2025-1-15');
  });

  test('single digit month and day', () => {
    const date = new Date(2025, 2, 5); // Mar 5, 2025
    assert.strictEqual(core.checkinToday(date), '2025-3-5');
  });

  test('double digit month and day', () => {
    const date = new Date(2025, 11, 25); // Dec 25, 2025
    assert.strictEqual(core.checkinToday(date), '2025-12-25');
  });
});

describe('Constants exported', () => {
  test('SIZE_TIERS array with 20 entries', () => {
    assert.strictEqual(core.SIZE_TIERS.length, 20);
    assert.strictEqual(core.SIZE_TIERS[0], 8);
    assert.strictEqual(core.SIZE_TIERS[19], 110);
  });

  test('GROW and GROW_FALLOFF', () => {
    assert.strictEqual(core.GROW, 0.40);
    assert.strictEqual(core.GROW_FALLOFF, 30);
  });

  test('EAT_RATIO', () => {
    assert.strictEqual(core.EAT_RATIO, 1.0);
  });

  test('BOT_COUNT', () => {
    assert.strictEqual(core.BOT_COUNT, 5);
  });

  test('MATCH_TIME and PVP_GRACE', () => {
    assert.strictEqual(core.MATCH_TIME, 150);
    assert.strictEqual(core.PVP_GRACE, 15);
  });
});

describe('easing', () => {
  test('damp gives the same result at any frame rate', () => {
    let a = 0, b = 0;
    for (let i = 0; i < 30; i++) a = core.damp(a, 10, 5, 1 / 30);
    for (let i = 0; i < 120; i++) b = core.damp(b, 10, 5, 1 / 120);
    assert(Math.abs(a - b) < 1e-9);
  });
  test('growth lands exactly on the tier within 0.5s', () => {
    let r = 8;
    for (let i = 0; i < 30; i++) r = core.growStep(r, 24, 1 / 60);
    assert.strictEqual(r, 24);
  });
});

describe('toppling', () => {
  test('toppleAccel starts an upright item and grows with angle and overhang', () => {
    assert(core.toppleAccel(0, 0, 10) > 0);
    assert(core.toppleAccel(0.8, 0, 10) > core.toppleAccel(0.3, 0, 10));
    assert(core.toppleAccel(0.3, 1, 10) > core.toppleAccel(0.3, 0, 10));
  });
  test('toppleAccel is slower for taller items', () => {
    assert(core.toppleAccel(0.5, 0, 36) < core.toppleAccel(0.5, 0, 10));
  });
  test('boundedStep reaches a near target and only goes so far to a distant one', () => {
    const out = { x: 0, z: 0 };
    assert.deepStrictEqual(core.boundedStep(1, 1, 2, 1, 5, out), { x: 2, z: 1 });
    core.boundedStep(0, 0, 30, 40, 5, out);
    assert(Math.abs(out.x - 3) < 1e-9 && Math.abs(out.z - 4) < 1e-9);
  });
  test('tiltVector turns by z, then by x', () => {
    const out = { x: 0, y: 0, z: 0 };
    const near = (x, y, z) => assert(
      Math.hypot(out.x - x, out.y - y, out.z - z) < 1e-9, JSON.stringify(out));
    core.tiltVector(0, 1, 0, 0, -Math.PI / 2, out); near(1, 0, 0);
    core.tiltVector(0, 1, 0, Math.PI / 2, 0, out); near(0, 0, 1);
    core.tiltVector(1, 0, 0, Math.PI / 2, Math.PI / 2, out); near(0, 0, 1);
  });
});
