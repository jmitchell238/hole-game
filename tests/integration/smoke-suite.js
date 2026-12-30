// VoidRush per-level integration smoke suite.
// Tests: boot, eating, race rules, battle-elimination, zero console errors.
// ?only=<comma list> of level ids and/or race_rules, eat_cost, motion,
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

  // Motion: eased steering, gliding to a stop, swelling growth and a camera
  // that behaves the same at any frame rate (city). Driven through the real
  // input events where input matters.
  function testMotion() {
    const check = (name, ok, detail) => {
      log('SMOKE motion ' + name + ' ' + detail);
      if (!ok) { log('SMOKE FAIL motion ' + name); fails++; }
    };
    const f = n => n.toFixed(3);
    const realRender = renderer.render;
    renderer.render = (s, c) => c.updateMatrixWorld();  // no drawing needed
    // A fresh city match with the rivals parked out of the way
    const fresh = () => {
      init(LEVELS.city);
      for (const h of holes) if (!h.isPlayer) { h.retarget = 999; h.tx = h.x; h.tz = h.z; }
      running = true;
      render(0);
    };
    // Move one hole by itself for some seconds at a given frame rate
    const glideTo = (h, tx, tz, seconds, fps) => {
      h.tx = tx; h.tz = tz;
      for (let i = 0; i < Math.round(seconds * fps); i++) moveHole(h, 1 / fps);
    };
    try {
      log('SMOKE section=motion');
      SAVE.debug = true;
      SAVE.shadows = false;
      SAVE.campaignLevel = 1;

      // Same start and target, 30fps against 120fps: far target and near one
      for (const [name, dx, dz] of [['far', 150, 90], ['near', 30, 18]]) {
        const ends = [30, 120].map(fps => {
          fresh();
          const sx = player.x, sz = player.z;
          glideTo(player, sx + dx, sz + dz, 1, fps);
          return { x: player.x - sx, z: player.z - sz };
        });
        const gap = Math.hypot(ends[0].x - ends[1].x, ends[0].z - ends[1].z);
        check('fps_position_' + name, gap < 2,
          'at30=' + f(Math.hypot(ends[0].x, ends[0].z)) +
          ' at120=' + f(Math.hypot(ends[1].x, ends[1].z)) + ' gap=' + f(gap));
      }

      // Target at the current position: at rest
      fresh();
      let sx = player.x, sz = player.z;
      glideTo(player, sx, sz, 1, 60);
      check('rest', player.x === sx && player.z === sz,
        'moved=' + f(Math.hypot(player.x - sx, player.z - sz)));

      // (a) first 0.15s from rest against 0.15s at top speed
      fresh();
      sx = player.x; sz = player.z;
      glideTo(player, sx + 250, sz, 0.15, 60);
      const fromRest = player.x - sx;
      glideTo(player, sx + 250, sz, 0.85, 60);
      const mid = player.x;
      glideTo(player, sx + 250, sz, 0.15, 60);
      const atTop = player.x - mid;
      check('ease_in', fromRest > atTop * 0.4 && fromRest < atTop * 0.85,
        'from_rest=' + f(fromRest) + ' at_top=' + f(atTop) + ' ratio=' + f(fromRest / atTop));

      // A nearby target is reached, not overshot
      fresh();
      sx = player.x; sz = player.z;
      let furthest = 0, arrived = -1;
      player.tx = sx + 40; player.tz = sz;
      for (let i = 0; i < 120; i++) {
        moveHole(player, 1 / 60);
        furthest = Math.max(furthest, player.x - sx);
        if (arrived < 0 && Math.abs(player.x - sx - 40) < 0.05) arrived = (i + 1) / 60;
      }
      check('arrive', furthest <= 40.001 && arrived > 0 && arrived < 1.2 &&
        Math.abs(player.x - sx - 40) < 0.001,
        'target=40 furthest=' + f(furthest) + ' final=' + f(player.x - sx) +
        ' arrived_s=' + f(arrived));

      // Pressing into the map edge leaves no speed stored up against it
      fresh();
      const lim = currentLevel.world - Math.max(0, player.r - 30);
      player.x = lim - 2;
      glideTo(player, lim + 300, player.z, 0.5, 60);
      check('edge', player.x === lim && player.vx === 0,
        'x=' + f(player.x) + ' lim=' + f(lim) + ' vx=' + player.vx);

      // (b) release after steering: a short glide, never backwards
      const release = (name, press, letGo) => {
        fresh();
        press();
        for (let i = 0; i < 60; i++) { update(1 / 60); render(1 / 60); }
        const before = { x: player.x, z: player.z };
        update(1 / 60);
        const dx = player.x - before.x, dz = player.z - before.z;
        const step = Math.hypot(dx, dz), ux = dx / step, uz = dz / step;
        letGo();
        const from = { x: player.x, z: player.z };
        let back = 0, last = from, frames = -1;
        for (let i = 0; i < 90; i++) {
          update(1 / 60); render(1 / 60);
          const moved = (player.x - last.x) * ux + (player.z - last.z) * uz;
          back = Math.min(back, moved);
          if (frames < 0 && Math.hypot(player.x - last.x, player.z - last.z) < 0.01) frames = i + 1;
          last = { x: player.x, z: player.z };
        }
        const glide = (last.x - from.x) * ux + (last.z - from.z) * uz;
        check(name, step > 0.5 && glide > 0.5 && glide < 8 && back > -1e-9 && frames > 0 && frames < 45,
          'step_before=' + f(step) + ' glide=' + f(glide) +
          ' furthest_backwards=' + f(back) + ' stopped_after_frames=' + frames);
      };
      const pointer = (type, target) => target.dispatchEvent(new PointerEvent(type, {
        pointerId: 7, pointerType: 'mouse', button: 0, bubbles: true,
        clientX: FRAME.x + FRAME.w * 0.95, clientY: FRAME.y + FRAME.h * 0.5,
      }));
      release('release_pointer',
        () => pointer('pointerdown', renderer.domElement),
        () => pointer('pointerup', window));
      const key = type => window.dispatchEvent(new KeyboardEvent(type, { key: 'd' }));
      release('release_key', () => key('keydown'), () => key('keyup'));

      // An item right at the target is still swallowed, without crawling to it
      fresh();
      const item = findNearestEdibleProp(player);
      player.x = item.x - 60; player.z = item.z;
      player.tx = item.x; player.tz = item.z;
      let ticks = 0;
      while (ticks < 300 && !item.falling && !item.dead) { update(1 / 60); ticks++; }
      check('target_item', item.falling || item.dead,
        'from=60 swallowed_after_s=' + f(ticks / 60) + ' item_r=' + item.r);

      // (c) one bite from size 8 to the radius 24 tier
      fresh();
      player.trueR = 24;
      const radii = [];
      let pulse = 0, over = false, shrank = false, prev = player.r;
      for (let i = 0; i < 60; i++) {
        moveHole(player, 1 / 60);
        if (player.r > 24) over = true;
        if (player.r < prev) shrank = true;
        prev = player.r;
        pulse = Math.max(pulse, player.ring.scale.x / player.r);
        radii.push(player.r);
      }
      log('SMOKE motion radius_at_s ' + [1, 3, 6, 9, 15, 21, 30, 60]
        .map(i => f(i / 60) + ':' + f(radii[i - 1])).join(' '));
      check('grow', radii[0] > 8 && radii[0] < 24 && player.r === 24 && !over && !shrank &&
        radii.indexOf(24) < 30,
        'first=' + f(radii[0]) + ' final=' + player.r + ' exact_after_s=' + f((radii.indexOf(24) + 1) / 60));
      check('pulse', pulse > 1.07 && pulse <= 1.0801 &&
        player.ring.scale.x === 24 && player.ghost !== undefined &&
        (!player.ghost || player.ghost.scale.x === 24),
        'peak=' + f(pulse) + ' ring_after=' + player.ring.scale.x);

      // Mid-swell radii must not decide who eats whom
      fresh();
      const bot = holes[1];
      player.trueR = 24; player.r = 24;
      bot.trueR = 21; bot.r = 8;            // really tier 21, still swelling
      bot.x = bot.tx = player.x; bot.z = bot.tz = player.z;
      timeLeft = MATCH_TIME - 16;
      update(1 / 60);
      check('swell_no_eat', holes.includes(bot) && holes.includes(player),
        'player_tier=24 bot_tier=21 bot_eaten=' + !holes.includes(bot));

      // (d) camera: 1s at 30fps against 120fps, and no zoom-in at match start
      const cams = [30, 120].map(fps => {
        fresh();
        const opening = camPos.clone();
        render(0.05);
        const settle = camPos.distanceTo(opening);
        player.x += 120; player.z -= 80; player.r = 24;
        const from = camPos.clone();
        for (let i = 0; i < fps; i++) render(1 / fps);
        // Relative to the player: each match rolls its own spawn point
        const at = new THREE.Vector3(player.x, 0, player.z);
        return { pos: camPos.clone().sub(at), travel: camPos.distanceTo(from), settle };
      });
      const camGap = cams[0].pos.distanceTo(cams[1].pos);
      check('camera_fps', camGap <= cams[1].travel * 0.01,
        'at30=' + cams[0].pos.toArray().map(f).join(',') +
        ' at120=' + cams[1].pos.toArray().map(f).join(',') +
        ' gap=' + f(camGap) + ' travel=' + f(cams[1].travel));
      check('camera_opening', cams[0].settle < 0.001, 'drift=' + f(cams[0].settle));
      running = false;
    } catch (e) {
      log('SMOKE FAIL motion exception=' + (e.message || e));
      log(e.stack || '');
      fails++;
    } finally {
      renderer.render = realRender;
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
          motion: testMotion,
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
