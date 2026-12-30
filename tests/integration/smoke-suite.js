// VoidRush per-level integration smoke suite.
// Tests: boot, eating, race rules, battle-elimination, zero console errors.
// ?only=<comma list> of level ids and/or race_rules, eat_cost,
// battle_elimination, stacked_building runs just those; without it everything runs.
// Logs lines as: SMOKE <level> <metric>=<value>
// Summary: SMOKE RESULT pass|fail

(function () {
  const logEl = document.getElementById('log');
  const lines = [];
  let fails = 0;
  let errorLog = [];

  function log(msg) {
    lines.push(msg);
    console.log(msg);
    if (logEl) logEl.textContent = lines.join('\n');
  }

  window.addEventListener('error', (e) => {
    const msg = 'JS error: ' + (e.error ? e.error.message : e.message);
    errorLog.push(msg);
    log('SMOKE FAIL ' + msg);
    fails++;
  });

  window.addEventListener('unhandledrejection', (e) => {
    const msg = 'Unhandled rejection: ' + (e.reason ? e.reason.message || e.reason : 'unknown');
    errorLog.push(msg);
    log('SMOKE FAIL ' + msg);
    fails++;
  });

  // Find the nearest edible ground-level prop that the hole can eat
  function findNearestEdibleProp(hole) {
    let best = null, minDist = Infinity;
    for (const o of objects) {
      if (o.falling || o.dead || o.baseY > 0.5) continue;  // must be ground-level, not airborne or falling
      if (!canEat(hole, o.r)) continue;  // must be eatable at current size
      const dx = o.x - hole.x, dz = o.z - hole.z;
      const d = Math.hypot(dx, dz);
      if (d < minDist) { minDist = d; best = o; }
    }
    return best;
  }

  // Drive eating: teleport player onto a prop and let it fall
  function driveEating(hole, maxTicks) {
    let eaten = 0, startTrueR = hole.trueR;
    let targetProp = findNearestEdibleProp(hole);
    let ticksSinceRetarget = 0;

    for (let tick = 0; tick < maxTicks && (targetProp || tick < 60); tick++) {
      // Retarget every 60 ticks
      if (tick % 60 === 0) {
        targetProp = findNearestEdibleProp(hole);
      }

      // Teleport player onto the target prop if we have one
      if (targetProp && !targetProp.falling && !targetProp.dead) {
        hole.x = targetProp.x;
        hole.z = targetProp.z;
        syncHole(hole);
      }

      update(1/60);

      // Count eaten props by comparing levelTotal to objects.length
      const currentCount = objects.filter(o => !o.dead).length;
      eaten = levelTotal - currentCount;

      // Stop once a prop is gone and this hole has grown (bots eat props too)
      if (eaten > 0 && hole.trueR > startTrueR) break;
    }

    return { eaten, grewTo: hole.trueR, startR: startTrueR };
  }

  // Test a single level
  function testLevel(levelId) {
    try {
      log('SMOKE section=level id=' + levelId);

      const level = LEVELS[levelId];
      if (!level) {
        log('SMOKE FAIL missing_level id=' + levelId);
        fails++;
        return false;
      }

      // ---- Boot test ----
      SAVE.debug = true;
      SAVE.shadows = false;
      SAVE.campaignLevel = 1;
      running = false;

      const t0 = performance.now();
      init(level);
      const bootMs = performance.now() - t0;

      const propsCount = objects.length;
      log('SMOKE ' + levelId + ' boot props=' + propsCount + ' boot_ms=' + Math.round(bootMs));

      const bots = holes.length - 1;
      log('SMOKE ' + levelId + ' bots=' + bots);
      if (bots !== (level.noEat ? 0 : BOT_COUNT)) {
        log('SMOKE FAIL ' + levelId + ' wrong_bot_count=' + bots);
        fails++;
      }

      if (propsCount <= 0) {
        log('SMOKE FAIL ' + levelId + ' no_props');
        fails++;
        return false;
      }

      // ---- Eating test (skip for noEat levels like Size Lab) ----
      if (!currentLevel.noEat) {
        const levelStartR = player.trueR;
        const levelStartObjects = objects.length;
        running = true;
        timeLeft = 300;  // plenty of time for eating
        last = performance.now();

        const result = driveEating(player, 900);

        log('SMOKE ' + levelId + ' eaten=' + result.eaten + ' grewTo=' + Math.round(result.grewTo));

        if (result.eaten <= 0) {
          log('SMOKE FAIL ' + levelId + ' ate_nothing');
          fails++;
        }
        if (result.grewTo <= levelStartR) {
          log('SMOKE FAIL ' + levelId + ' no_growth');
          fails++;
        }
      } else {
        log('SMOKE ' + levelId + ' eaten=0 grewTo=' + Math.round(player.trueR) + ' (noEat mode)');
        // A lab must keep running with no rivals and a frozen timer
        running = true;
        const before = timeLeft;
        for (let i = 0; i < 30; i++) update(1/60);
        if (!running || timeLeft !== before) {
          log('SMOKE FAIL ' + levelId + ' lab_ended_or_timer_ran running=' + running + ' timeLeft=' + timeLeft);
          fails++;
        } else {
          log('SMOKE ' + levelId + ' lab_still_running timeLeft=' + timeLeft);
        }
      }

      running = false;
      return true;
    } catch (e) {
      log('SMOKE FAIL ' + levelId + ' exception=' + (e.message || e));
      log(e.stack || '');
      fails++;
      return false;
    }
  }

  // Race rules: full field, 150s clock, and who moves up a level (city)
  function testRaceRules() {
    const check = (name, ok, detail) => {
      log('SMOKE race_rules ' + name + ' ' + detail);
      if (!ok) { log('SMOKE FAIL race_rules ' + name); fails++; }
    };
    // Set up a level-1 match, arrange true sizes, then let the clock run out
    const finish = (playerR, botR) => {
      SAVE.campaignLevel = 1;
      init(LEVELS.city);
      player.trueR = playerR;
      for (const h of holes) if (!h.isPlayer) h.trueR = botR;
      running = true;
      timeLeft = 0.001;
      update(1/60);
    };
    const results = () => 'level=' + SAVE.campaignLevel +
      ' headline="' + document.getElementById('matchResult').textContent + '"' +
      ' button="' + document.getElementById('startBtn').textContent + '"';
    const shows = (headline, button) =>
      document.getElementById('matchResult').textContent === headline &&
      document.getElementById('startBtn').textContent === button;
    try {
      log('SMOKE section=race_rules');
      SAVE.debug = true;
      SAVE.shadows = false;
      SAVE.campaignLevel = 1;
      init(LEVELS.city);
      check('field', holes.length === 6 && timeLeft === 150,
        'holes=' + holes.length + ' timeLeft=' + timeLeft);
      check('leaderboard', !document.getElementById('board').classList.contains('hidden'), 'shown');

      // The bar tracks progress to the next size, then reads Max size
      const bar = () => document.getElementById('progressPct').textContent + ' ' +
        document.getElementById('progressFill').style.width;
      player.trueR = 8.5; updateHud(true);
      check('bar_next', bar() === 'Next size 50%', bar());
      player.trueR = maxHoleRadius(); updateHud(true);
      check('bar_max', bar() === 'Max size 100%', bar());

      // A normal Play press never picks a test map
      SAVE.debug = false;
      start();
      check('start', !currentLevel.debugOnly && holes.length === 6,
        'level=' + currentLevel.id + ' holes=' + holes.length);
      running = false;
      SAVE.debug = true;

      // Same size tier: the truly bigger hole must rank first
      finish(13.9, 12.1);
      check('biggest_advances', !running && SAVE.campaignLevel === 2 &&
        shows('You win! 🏆', 'Next level'), results());

      finish(8, 30);
      check('smallest_stays', !running && SAVE.campaignLevel === 1 &&
        shows('You placed #6. Top 3 moves up.', 'Try again'), results());

      SAVE.campaignLevel = 1;
      init(LEVELS.city);
      running = true;
      player.eaten = true;
      endMatch();
      check('swallowed_stays', SAVE.campaignLevel === 1 &&
        shows('Swallowed! 💀', 'Try again'), results());
    } catch (e) {
      log('SMOKE FAIL race_rules exception=' + (e.message || e));
      log(e.stack || '');
      fails++;
    }
  }

  // Eating cost: one grid query per hole per frame, and no items mid-fall
  // carried into the next match (city)
  function testEatCost() {
    const check = (name, ok, detail) => {
      log('SMOKE eat_cost ' + name + ' ' + detail);
      if (!ok) { log('SMOKE FAIL eat_cost ' + name); fails++; }
    };
    try {
      log('SMOKE section=eat_cost');
      SAVE.debug = true;
      SAVE.shadows = false;
      SAVE.campaignLevel = 1;
      init(LEVELS.city);
      for (const h of holes) if (!h.isPlayer) h.retarget = 99;  // no bot planning
      running = true;

      const query = PROP_GRID.queryCircle;
      let queries = 0;
      PROP_GRID.queryCircle = (...args) => { queries++; return query(...args); };
      try { update(1/60); } finally { PROP_GRID.queryCircle = query; }
      check('queries', queries <= holes.length,
        'count=' + queries + ' holes=' + holes.length + ' props=' + objects.length);

      // The query pad (h.r + 40) has to cover the radius of anything edible
      const widest = Math.max(...Object.values(STATS).map(s => s.r));
      check('pad', widest <= 40, 'widest_prop_r=' + widest);

      // Leave items mid-fall, then start over
      player.trueR = 100;
      player.r = tierRadiusFor(player.trueR, maxHoleRadius());
      const target = objects.find(o => !o.stackId && o.baseY <= 0.5);
      player.x = player.tx = target.x;
      player.z = player.tz = target.z;
      update(1/60);
      const midFall = objects.filter(o => o.falling).length;
      check('mid_fall', midFall > 0 && ACTIVE_PROPS.length >= midFall,
        'falling=' + midFall + ' active=' + ACTIVE_PROPS.length);

      init(LEVELS.city);
      check('reset', ACTIVE_PROPS.length === 0 && TIPPING_PROPS.length === 0,
        'active=' + ACTIVE_PROPS.length + ' tipping=' + TIPPING_PROPS.length);
      running = true;
      update(1/60);
      check('clean_frame', ACTIVE_PROPS.every(o => !o.dead && objects.includes(o)),
        'active=' + ACTIVE_PROPS.length);
      running = false;
    } catch (e) {
      log('SMOKE FAIL eat_cost exception=' + (e.message || e));
      log(e.stack || '');
      fails++;
    }
  }

  // Test battle elimination path (city level, bot gets eaten)
  function testBattleElimination() {
    try {
      log('SMOKE section=battle_elimination');

      const levelId = 'city';
      const level = LEVELS[levelId];
      if (!level) {
        log('SMOKE FAIL missing_level id=' + levelId);
        fails++;
        return;
      }

      SAVE.debug = true;
      SAVE.shadows = false;
      SAVE.campaignLevel = 5;
      localStorage.removeItem('holeRoyale.save.v1');  // ensure no saved state interferes

      init(level);

      // Verify bot spawning
      const botCount = holes.length - 1;  // holes.length includes player
      log('SMOKE battle_elimination bots=' + botCount);

      if (holes.length < 2) {
        log('SMOKE FAIL battle_elimination no_bots');
        fails++;
        return;
      }

      // Find the biggest bot
      let biggestBot = null, maxBotTrueR = 0;
      for (const h of holes) {
        if (!h.isPlayer && h.trueR > maxBotTrueR) {
          maxBotTrueR = h.trueR;
          biggestBot = h;
        }
      }

      if (!biggestBot) {
        log('SMOKE FAIL battle_elimination no_bots');
        fails++;
        return;
      }

      // Make player big enough to eat the bot (set trueR, let r animate to tier)
      player.trueR = biggestBot.trueR * 2;
      player.r = tierRadiusFor(player.trueR, maxHoleRadius());
      syncHole(player);

      // Move player onto the bot
      player.x = biggestBot.x;
      player.z = biggestBot.z;
      syncHole(player);

      // Set timeLeft past grace period
      timeLeft = MATCH_TIME - 16;  // 150 - 16 = 134 (grace is 15s)
      matchTime = MATCH_TIME;
      running = true;
      last = performance.now();

      const holesBeforeEat = holes.length;

      // One update tick to trigger eating
      update(1/60);

      const holesAfterEat = holes.length;

      if (holesAfterEat < holesBeforeEat) {
        log('SMOKE battle_elimination bot_eaten holes_eliminated=' + (holesBeforeEat - holesAfterEat));
      } else {
        log('SMOKE FAIL battle_elimination bot_not_eaten');
        fails++;
      }
    } catch (e) {
      log('SMOKE FAIL battle_elimination exception=' + (e.message || e));
      log(e.stack || '');
      fails++;
    }
  }

  // Test stacked building eating regression (city level, multi-slice stack must all be eatable)
  function testStackedBuildingEating() {
    try {
      log('SMOKE section=stacked_building');

      const levelId = 'city';
      const level = LEVELS[levelId];
      if (!level) {
        log('SMOKE FAIL stacked_building missing_level id=' + levelId);
        fails++;
        return;
      }

      SAVE.debug = true;
      SAVE.shadows = false;
      SAVE.campaignLevel = 1;

      init(level);

      // Find a stacked building (stackId group with > 1 props)
      const stacks = new Map();
      for (const o of objects) {
        if (!o.stackId) continue;
        if (!stacks.has(o.stackId)) stacks.set(o.stackId, []);
        stacks.get(o.stackId).push(o);
      }

      let testStack = null;
      for (const [stackId, slices] of stacks) {
        if (slices.length > 1) {
          testStack = { stackId, slices };
          break;
        }
      }

      if (!testStack) {
        log('SMOKE section=stacked_building result=no_stacks');
        return;  // Not a failure, just no test case available
      }

      const stackId = testStack.stackId;
      const initialCount = testStack.slices.length;
      log('SMOKE stacked_building stackId=' + stackId + ' initial_slices=' + initialCount);

      // Make player very large to guarantee eatable (set trueR, let r animate to tier)
      // Set trueR=100 so tierRadiusFor gives us 96 (the tier >= 100), same visual effect as r=80 before
      player.trueR = 100;
      player.r = tierRadiusFor(player.trueR, maxHoleRadius());
      syncHole(player);

      // Park player on the first slice of the stack
      const firstSlice = testStack.slices[0];
      player.x = firstSlice.x;
      player.z = firstSlice.z;
      player.tx = firstSlice.x;
      player.tz = firstSlice.z;
      syncHole(player);

      running = true;
      timeLeft = 300;
      last = performance.now();

      // Drive eating: run update ticks and count remaining slices with this stackId
      let finalCount = initialCount;
      for (let tick = 0; tick < 1500; tick++) {
        update(1/60);
        if (!running) break;

        // Count live objects with this stackId
        finalCount = 0;
        for (const o of objects) {
          if (o.stackId === stackId && !o.dead && !o.falling) finalCount++;
        }

        if (finalCount === 0) break;  // All slices eaten
      }

      log('SMOKE stacked_building final_slices=' + finalCount);

      if (finalCount > 0) {
        log('SMOKE FAIL stacked_building slices_not_eaten remaining=' + finalCount);
        fails++;
      }
    } catch (e) {
      log('SMOKE FAIL stacked_building exception=' + (e.message || e));
      log(e.stack || '');
      fails++;
    }
  }

  // Main entry point
  window.addEventListener('load', function () {
    setTimeout(function () {  // 1 second delay to ensure full initialization
      try {
        log('SMOKE version=' + GAME_VERSION);

        // Errors thrown while the game scripts loaded
        for (const msg of window.__loadErrors || []) {
          log('SMOKE FAIL load_error ' + msg);
          fails++;
        }

        // Verify critical DOM elements exist
        const criticalElems = ['matchResult', 'playText', 'finalBoard', 'startBtn', 'pauseBtn', 'board', 'overlay', 'tags'];
        for (const id of criticalElems) {
          if (!document.getElementById(id)) {
            log('SMOKE FAIL missing_dom_element id=' + id);
            fails++;
          }
        }

        // Verify critical globals are defined (created by game scripts)
        const criticalGlobals = ['overlay', 'pauseBtn', 'finalBoard'];
        for (const name of criticalGlobals) {
          if (typeof window[name] === 'undefined') {
            log('SMOKE FAIL missing_global var=' + name);
            fails++;
          }
        }

        // Set up minimal rendering
        if (typeof layoutFrame === 'function') layoutFrame();
        if (renderer) {
          renderer.setSize(1280, 720);
          if (typeof FRAME !== 'undefined') { FRAME.w = 1280; FRAME.h = 720; }
          if (camera) {
            camera.aspect = 1280 / 720;
            camera.updateProjectionMatrix();
          }
        }

        // Sections that run on the city level, in this order
        const specialTests = {
          race_rules: testRaceRules,
          eat_cost: testEatCost,
          battle_elimination: testBattleElimination,
          stacked_building: testStackedBuildingEating
        };
        const levelIds = Object.keys(LEVELS).sort();

        // ?only=a,b limits the run to those level ids / sections
        const only = (new URLSearchParams(location.search).get('only') || '')
          .split(',').map(n => n.trim()).filter(Boolean);
        for (const name of only) {
          if (!levelIds.includes(name) && !Object.prototype.hasOwnProperty.call(specialTests, name)) {
            log('SMOKE FAIL unknown_section name=' + name);
            fails++;
          }
        }
        const wanted = name => only.length === 0 || only.includes(name);

        // Test levels for boot and eating
        for (const levelId of levelIds) {
          if (wanted(levelId)) testLevel(levelId);
        }

        // Test race rules, battle elimination, and stacked building eating on city
        if (LEVELS['city']) {
          for (const name of Object.keys(specialTests)) {
            if (wanted(name)) specialTests[name]();
          }
        }

        log('SMOKE RESULT ' + (fails === 0 ? 'pass' : 'fail'));
        log('SMOKE fails=' + fails);
      } catch (e) {
        log('SMOKE FAIL top_level_exception=' + (e.message || e));
        log(e.stack || '');
        log('SMOKE RESULT fail');
      }
      // The game loop would keep drawing until Chrome's time budget runs out,
      // which in software WebGL costs far more than the tests themselves
      if (renderer) renderer.render = function () {};
    }, 1000);
  });
})();
