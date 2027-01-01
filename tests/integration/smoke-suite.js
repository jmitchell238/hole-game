// VoidRush per-level integration smoke suite.
// Tests: boot, eating, race rules, battle-elimination, zero console errors.
// ?only=<comma list> of level ids and/or race_rules, eat_cost, traffic, bots, motion, pit,
// topple, see_through, walk, battle_elimination, stacked_building runs just those; without it everything runs.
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
      // A landmark-sized prop, so the query pad has to follow STATS
      STATS.smoke_landmark = { r: 60, h: 40 };
      try { init(LEVELS.city); } finally { delete STATS.smoke_landmark; }
      for (const h of holes) if (!h.isPlayer) h.retarget = 99;  // no bot planning
      running = true;

      const query = PROP_GRID.queryCircle;
      const pads = [];   // how far past each hole the queries reached
      PROP_GRID.queryCircle = (x, z, radius, out) => {
        const h = holes.find(o => o.x === x && o.z === z);
        pads.push(h ? radius - h.r : NaN);
        return query(x, z, radius, out);
      };
      try { update(1/60); } finally { PROP_GRID.queryCircle = query; }
      check('queries', pads.length <= holes.length,
        'count=' + pads.length + ' holes=' + holes.length + ' props=' + objects.length);

      // The query pad has to cover the radius of anything edible
      check('pad', pads.length > 0 && pads.every(pad => Math.abs(pad - 60) < 1e-9),
        'widest_prop_r=60 pads=' + pads.join(','));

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

  // Traffic: cars and people move, and swallowed ones come back out of sight,
  // never more than there were (city)
  function testTraffic() {
    const check = (name, ok, detail) => {
      log('SMOKE traffic ' + name + ' ' + detail);
      if (!ok) { log('SMOKE FAIL traffic ' + name); fails++; }
    };
    try {
      log('SMOKE section=traffic');
      SAVE.debug = true;
      SAVE.campaignLevel = 1;
      init(LEVELS.city);
      for (const h of holes) if (!h.isPlayer) { h.retarget = 1e9; h.tx = h.x; h.tz = h.z; }
      running = true;
      render(0);
      const movers = _walkers.concat(..._lanes.map(l => l.list));
      const start = movers.map(m => [m.o.x, m.o.z]);
      for (let i = 0; i < 60; i++) update(1/60);
      const moved = movers.filter((m, i) => m.o.x !== start[i][0] || m.o.z !== start[i][1]).length;
      check('moving', movers.length > 100 && moved > movers.length * 0.8,
        'movers=' + movers.length + ' moved=' + moved);

      // Swallow the lot at once, then let time pass
      const others = objects.length - movers.length;
      for (const m of movers) if (!m.o.dead) destroyProp(m.o);
      objects = objects.filter(o => !o.dead);
      check('gone', objects.length <= others, 'left=' + objects.length);
      let back = 0, seen = 0;
      const known = new Set(objects);
      for (let i = 0; i < 60 * 130; i++) {
        timeLeft = 100;
        update(1/60);
        if (i % 15) continue;
        for (const m of movers) if (!m.o.dead && !known.has(m.o)) {
          known.add(m.o); back++;
          if (inPlayerView(m.o.x, m.o.z) && !m.o.falling) seen++;
        }
      }
      render(0);
      const drawn = _batches.reduce((n, b) => n + b.list.length, 0);
      check('back', back > movers.length * 0.6 && seen < back * 0.1,
        'back=' + back + ' of ' + movers.length + ' already_in_view=' + seen);
      check('no_doubles', new Set(objects).size === objects.length && drawn === objects.filter(o => o.batched).length &&
        objects.length <= levelTotal, 'items=' + objects.length + ' drawn_lists=' + drawn + ' start=' + levelTotal);
      check('room_in_batches', _batches.every(b => b.list.length <= b.solid.instanceMatrix.count), 'ok');
      running = false;
    } catch (e) {
      log('SMOKE FAIL traffic exception=' + (e.message || e));
      log(e.stack || '');
      fails++;
    }
  }

  // Bots: they plan with one look around, eat, keep off dangerous holes, and
  // finish a building that is already tipping (city)
  function testBots() {
    const check = (name, ok, detail) => {
      log('SMOKE bots ' + name + ' ' + detail);
      if (!ok) { log('SMOKE FAIL bots ' + name); fails++; }
    };
    try {
      log('SMOKE section=bots');
      SAVE.debug = true;
      SAVE.campaignLevel = 8;
      init(LEVELS.city);
      running = true;
      const bot = holes.find(h => !h.isPlayer);
      const query = PROP_GRID.queryCircle;
      let looks = 0;
      PROP_GRID.queryCircle = (...a) => { looks++; return query(...a); };
      let worst = 0;
      try {
        for (let i = 0; i < 50; i++) { looks = 0; bot.goal = null; botThink(bot); worst = Math.max(worst, looks); }
      } finally { PROP_GRID.queryCircle = query; }
      check('one_look', worst === 1, 'most_queries=' + worst);

      // A hole that can swallow it, right beside it: it heads away
      player.trueR = 40; player.r = tierSize(player);
      player.x = bot.x + player.r + 30; player.z = bot.z;
      botThink(bot);
      check('runs', bot.goal === null && dist(bot.tx, bot.tz, player.x, player.z) > dist(bot.x, bot.z, player.x, player.z),
        'to=' + Math.round(bot.tx) + ',' + Math.round(bot.tz));

      // Its bite starts to go over the rim: it stays put until that is settled
      player.x = -bot.x; player.z = -bot.z; player.trueR = 8; player.r = 8;
      const bite = objects.find(o => !o.stackId && o.r > 10 && o.r < 18 && !o._inTipping);
      bot.trueR = 24; bot.r = tierSize(bot);
      bot.x = bite.x + bot.r - 1; bot.z = bite.z;
      startFalling(bite, bot);
      bot.goal = bite; bite.committed = bite.free = false;
      let left = 0;
      for (let i = 0; i < 40; i++) { botThink(bot); if (bot.goal !== bite || bot.tx !== bite.x) left++; }
      check('finishes_bite', left === 0, 'wandered_off=' + left);

      init(LEVELS.city);
      running = true;
      for (let i = 0; i < 60 * 40 && running; i++) { player.tx = player.x; player.tz = player.z; update(1/60); }
      const sizes = holes.filter(h => !h.isPlayer).map(h => Math.round(h.trueR));
      check('grow', sizes.length > 0 && sizes.every(r => r > 9), 'after_40s=' + sizes.join(','));
      running = false;
    } catch (e) {
      log('SMOKE FAIL bots exception=' + (e.message || e));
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

  // A hole you can see into (city, bare of props): what shows through the mouth,
  // what the ground still hides, and how items lean and fall
  function testPit() {
    const check = (name, ok, detail) => {
      log('SMOKE pit ' + name + ' ' + detail);
      if (!ok) { log('SMOKE FAIL pit ' + name); fails++; }
    };
    const added = [];
    const add = mesh => { scene.add(mesh); added.push(mesh); return mesh; };
    const box = (color, w, h, d, x, y, z) => {
      const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({ color, fog: false })));
      m.position.set(x, y, z);
      return m;
    };
    const drop = () => { for (const m of added.splice(0)) scene.remove(m); };
    const gl = renderer.getContext();
    const buf = new Uint8Array(4), ndcPoint = new THREE.Vector3();
    // Render and read back the pixel a world point lands on (same tick)
    const pixel = (x, y, z) => {
      renderer.render(scene, camera);
      ndcPoint.set(x, y, z).project(camera);
      gl.readPixels(Math.floor((ndcPoint.x * 0.5 + 0.5) * gl.drawingBufferWidth),
        Math.floor((ndcPoint.y * 0.5 + 0.5) * gl.drawingBufferHeight),
        1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return [buf[0], buf[1], buf[2]];
    };
    const isRed = p => p[0] > 120 && p[1] < 60 && p[2] < 60;
    const isGreen = p => p[1] > 120 && p[0] < 60 && p[2] < 60;
    const isBlue = p => p[2] > 20 && p[2] > 3 * p[0] && p[2] > 3 * p[1];
    const isWallGreen = p => p[1] > 20 && p[1] > 3 * p[0] && p[1] > 3 * p[2];
    const isSky = p => p[0] > 200 && p[1] < 60 && p[2] > 200;  // magenta backdrop

    // A city match with no props, rivals removed, and the camera on the player
    const bare = (x, z) => {
      init(LEVELS.city);
      for (const o of objects) destroyProp(o);
      objects = [];
      rebuildSpatialIndex();
      for (const h of holes) if (!h.isPlayer) removeHole(h);
      holes = [player];
      scene.background = new THREE.Color(0xff00ff);
      place(player, x, z, 24);
      aim();
    };
    const place = (h, x, z, r) => {
      h.x = x; h.z = z; h.tx = h.tz = null; h.vx = h.vz = 0;
      h.trueR = h.r = r;
      syncHole(h);
      h.ring.visible = false;
      if (h.ghost) h.ghost.visible = false;
      if (h.deco) h.deco.visible = false;
    };
    const aim = () => { cameraPose(camPos); camera.position.copy(camPos); lookAtHole(); };
    const rival = (x, z, r) => {
      const h = makeHole(x, z, 'Rival', false);
      holes.push(h);
      place(h, x, z, r);
      h.tx = x; h.tz = z; h.retarget = 999;
      return h;
    };
    // Ground-level points well inside the given disc (clear of the rim)
    const inside = (cx, cz, r, keep) => {
      const points = [];
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
        const x = cx + i * r / 8, z = cz + j * r / 8;
        if (dist(x, z, cx, cz) <= r * 0.8 && (!keep || keep(x, z))) points.push([x, z]);
      }
      return points;
    };
    const oldColor = SAVE.color, oldDesign = SAVE.design;
    try {
      log('SMOKE section=pit');
      SAVE.debug = true;
      SAVE.shadows = false;
      SAVE.campaignLevel = 1;
      SAVE.color = 'emerald';
      SAVE.design = null;
      const r = 24;

      // ---- Looking down into the pit ----
      bare(0, 0);
      box(0xff0000, 12, 2, 12, 0, -7, 0);
      let p = pixel(0, -6, 0);
      check('centre', isRed(p), 'rgb=' + p);
      drop();
      box(0xff0000, 300, 2, 300, 0, -7, 0);   // red everywhere below the ground
      const outside = [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3], [2.5, 2]]
        .map(([i, j]) => pixel(i * r, 0, j * r));
      check('outside', outside.every(q => !isRed(q) && !isSky(q)), 'rgb=' + outside.join(' '));
      drop();

      box(0x00ff00, 6, 10, 6, 0, 5, 0);       // upright, above the ground
      p = pixel(0, 10, 0);
      check('upright', isGreen(p), 'rgb=' + p);
      drop();

      // A blob shadow over the mouth changes nothing inside it
      box(0xff0000, 12, 2, 12, 0, -7, 0);
      const bare0 = pixel(0, -6, 0).join();
      add(_createBlobShadow(30, 10));
      const shaded = pixel(0, -6, 0).join();
      check('shadow_masked', shaded === bare0, 'without=' + bare0 + ' with=' + shaded);
      drop();

      // Deeper is darker; below the floor is gone
      const depth = -player.cap.position.y;
      const at = (y, z) => {
        box(0xff0000, 8, 1, 8, 0, y - 0.5, z);
        const q = pixel(0, y, z);
        drop();
        return q;
      };
      const high = at(-0.2 * depth, 0), low = at(-0.85 * depth, 0), under = at(-depth - 4, -6);
      check('depth', depth >= 20 && depth <= HOLE_DEPTH && Math.abs(depth - 1.2 * r) < 0.01 &&
        isRed(high) && low[0] < high[0] * 0.6 && !isRed(under) && !isSky(under),
        'depth=' + depth.toFixed(1) + ' high=' + high + ' low=' + low + ' under=' + under);

      // Moving on leaves no hole behind
      box(0xff0000, 12, 2, 12, 0, -7, 0);
      const before = pixel(0, -6, 0);
      place(player, 70, 0, r);
      p = pixel(0, -6, 0);
      check('no_trail', isRed(before) && !isRed(p) && !isSky(p), 'before=' + before + ' after=' + p);
      drop();

      // ---- Hanging over the map edge ----
      const W = currentLevel.world;
      bare(0, -W);
      box(0xff0000, 12, 2, 12, 0, -7, -W - 12);   // entirely past the edge
      p = pixel(0, -6, -W - 10);
      check('edge_centre', isRed(p), 'rgb=' + p);
      let sky = inside(0, -W, r).filter(([x, z]) => isSky(pixel(x, 0, z))).length;
      check('edge_no_sky', sky === 0, 'sky_pixels=' + sky + ' of=' + inside(0, -W, r).length);
      drop();

      // ---- Two overlapping holes ----
      bare(0, 0);
      const other = rival(1.2 * r, 0, r);
      for (const x of [0, 0.6 * r, 1.2 * r]) box(0xff0000, 8, 2, 8, x, -7, 0);
      const mids = [0, 0.6 * r, 1.2 * r].map(x => pixel(x, -6, 0));
      check('overlap_boxes', mids.every(isRed), 'rgb=' + mids.join(' '));
      drop();
      const union = inside(0, 0, r).concat(inside(1.2 * r, 0, r));
      sky = union.filter(([x, z]) => isSky(pixel(x, 0, z))).length;
      check('overlap_no_sky', sky === 0, 'sky_pixels=' + sky + ' of=' + union.length);
      box(0xff0000, 300, 2, 300, 0, -7, 0);
      const around = [[-1.35, 0], [2.55, 0], [0.6, 1.35], [0.6, -1.35]]
        .map(([i, j]) => pixel(i * r, 0, j * r));
      check('overlap_outside', around.every(q => !isRed(q)), 'rgb=' + around.join(' '));
      drop();
      // Each opening shows only its own walls
      const paint = (h, color) => {
        h.wall.material.map = null;
        h.wall.material.color.set(color);
        h.wall.material.needsUpdate = true;
      };
      const shared = player.wall.material === other.wall.material;
      if (!shared) { paint(player, 0x00ff00); paint(other, 0x0000ff); }
      const onlyA = inside(0, 0, r, (x, z) => dist(x, z, 1.2 * r, 0) > r * 1.05);
      const onlyB = inside(1.2 * r, 0, r, (x, z) => dist(x, z, 0, 0) > r * 1.05);
      const seenA = onlyA.map(([x, z]) => pixel(x, 0, z)), seenB = onlyB.map(([x, z]) => pixel(x, 0, z));
      const count = (list, f) => list.filter(f).length;
      check('own_walls', !shared && count(seenA, isWallGreen) > 0 && count(seenB, isBlue) > 0 &&
        count(seenA, isBlue) === 0 && count(seenB, isWallGreen) === 0,
        'a_own=' + count(seenA, isWallGreen) + ' a_foreign=' + count(seenA, isBlue) +
        ' b_own=' + count(seenB, isBlue) + ' b_foreign=' + count(seenB, isWallGreen));

      // ---- Tipping flows into the fall ----
      const up = new THREE.Vector3();
      // How far the item's top has tilted, and how well that points at the hole
      const lean = ob => {
        up.set(0, 1, 0).applyQuaternion(ob.mesh.quaternion);
        const flat = Math.hypot(up.x, up.z);
        const dx = player.x - ob.mesh.position.x, dz = player.z - ob.mesh.position.z;
        const d = Math.hypot(dx, dz);
        return { angle: Math.acos(clamp(up.y, -1, 1)),
          dot: flat > 1e-9 && d > 1e-9 ? (up.x * dx + up.z * dz) / (flat * d) : 0 };
      };
      const show = l => 'angle=' + l.angle.toFixed(3) + ' dot=' + l.dot.toFixed(3);
      const yaw = 2.5;
      const item = (x, z) => {
        bare(x + 500, z);
        rival(-x, -z + 300, 8);
        addProp('house', x, z, yaw);
        rebuildSpatialIndex();
        running = true;
        timeLeft = MATCH_TIME;
        return objects[0];
      };
      const run = frames => { for (let i = 0; i < frames; i++) update(1 / 60); };

      // Hole on the far side from the world centre, so "upright towards (0,0)" shows
      let ob = item(-100, -60);
      place(player, -122, -81, r);
      run(40);
      let l = lean(ob);
      check('tip_toward', !ob.falling && l.angle > 0.1 && l.dot > 0.99, show(l));
      place(player, -240, -190, r);           // gone, along much the same line
      run(6);
      l = lean(ob);
      check('ease_toward', l.angle > 0.02 && l.dot > 0.98, show(l));
      run(120);
      l = lean(ob);
      check('upright_again', l.angle < 1e-6 && ob.mesh.rotation.y === yaw,
        show(l) + ' yaw=' + ob.mesh.rotation.y);

      place(player, -122, -81, r);
      run(40);
      const tipped = ob.mesh.quaternion.clone(), tippedLean = lean(ob);
      place(player, -116, -74, r);            // now past the rim
      let prev = tipped.clone(), worst = 0;
      for (let i = 0; i < 20; i++) {
        update(1 / 60);
        worst = Math.max(worst, prev.angleTo(ob.mesh.quaternion));
        prev.copy(ob.mesh.quaternion);
      }
      l = lean(ob);
      check('fall_no_snap', ob.falling && worst < 0.08 && l.angle > tippedLean.angle && l.dot > 0.9 &&
        ob.mesh.rotation.y === yaw,
        'worst_step=' + worst.toFixed(3) + ' rim_' + show(tippedLean) + ' falling_' + show(l) +
        ' yaw=' + ob.mesh.rotation.y);

      ob = item(-100, -60);
      place(player, -100, -60, r);
      run(20);
      l = lean(ob);
      check('modest_drop', ob.falling && l.angle > 0.05 && l.angle < 0.6,
        'angle=' + l.angle.toFixed(3) + ' yaw=' + ob.mesh.rotation.y);
      running = false;
    } catch (e) {
      log('SMOKE FAIL pit exception=' + (e.message || e));
      log(e.stack || '');
      fails++;
    } finally {
      drop();
      SAVE.color = oldColor;
      SAVE.design = oldDesign;
    }
  }

  // Items lean on the rim, topple over it and drop in, without ever jumping
  // sideways (city, bare of props)
  function testTopple() {
    const check = (name, ok, detail) => {
      log('SMOKE topple ' + name + ' ' + detail);
      if (!ok) { log('SMOKE FAIL topple ' + name); fails++; }
    };
    const f = n => (n === undefined ? 'none' : n.toFixed(3));
    const up = new THREE.Vector3(), edge = new THREE.Vector3();

    // One item at the origin, the player just short of touching it from -x
    const setup = (name, radius) => {
      init(LEVELS.city);
      for (const o of objects) destroyProp(o);
      objects = [];
      for (const h of holes) if (!h.isPlayer) removeHole(h);
      holes = [player];
      const far = makeHole(300, 300, 'Far', false);   // a lone hole ends the match
      far.skill = botSkill(1); far.retarget = 1e9; far.tx = null;
      holes.push(far);
      addProp(name, 0, 0, 2.5);
      rebuildSpatialIndex();
      const ob = objects[0];
      player.trueR = radius;
      player.r = tierSize(player);
      player.x = -(player.r + ob.r + 5); player.z = 0;
      player.tx = player.x; player.tz = 0; player.vx = player.vz = 0;
      running = true;
      timeLeft = MATCH_TIME;
      return ob;
    };
    const drive = dir => { player.tx = dir === 0 ? null : player.x + dir * 300; player.tz = dir === 0 ? null : 0; };

    // How far the base plane's ground line is from the rim, on the hole's side
    const rimGap = ob => {
      const p = ob.mesh.position;
      const dx = player.x - p.x, dz = player.z - p.z;
      up.set(0, 1, 0).applyQuaternion(ob.mesh.quaternion);
      edge.set(dx, 0, dz).normalize();
      edge.addScaledVector(up, -edge.dot(up)).normalize();
      if (Math.abs(edge.y) < 0.05) return 0;          // flat: all of it is at ground level
      edge.multiplyScalar(-p.y / edge.y).add(p);
      const past = Math.hypot(edge.x - p.x, edge.z - p.z) - ob.r;
      return Math.max(Math.abs(Math.hypot(edge.x - player.x, edge.z - player.z) - player.r), past);
    };

    // Run frames, letting `steer` drive the hole, and record what the item does
    const record = (ob, fps, seconds, steer) => {
      const dt = 1 / fps;
      const m = { speed: 0, angleStep: 0, back: 0, release: undefined, gap: 0, start: undefined,
        swallowed: undefined, swallowAngle: undefined, maxAngle: 0, angle: 0 };
      let px = ob.mesh.position.x, pz = ob.mesh.position.z, pa = 0, committed = false;
      for (let i = 0; i < seconds * fps; i++) {
        steer(i * dt, ob, m);
        update(dt);
        const t = (i + 1) * dt;
        if (ob.falling && m.start === undefined) m.start = t;
        if (ob.swallowed && m.swallowed === undefined) m.swallowed = t - m.start;
        if (ob.dead || !ob.mesh) break;
        const p = ob.mesh.position;
        const limit = Math.hypot(player.vx, player.vz) + 60;
        m.speed = Math.max(m.speed, Math.hypot(p.x - px, p.z - pz) / dt - limit);
        px = p.x; pz = p.z;
        up.set(0, 1, 0).applyQuaternion(ob.mesh.quaternion);
        const a = Math.acos(clamp(up.y, -1, 1));
        m.angle = a;
        if (ob.swallowed && m.swallowAngle === undefined) m.swallowAngle = a;
        m.angleStep = Math.max(m.angleStep, Math.abs(a - pa) / (dt * 60));
        if (committed) m.back = Math.max(m.back, pa - a);
        if (ob.falling && a >= 0.5) committed = true;
        if (ob.free && m.release === undefined) m.release = a;
        if (ob.falling && !ob.free && a > 0.02 && t > m.start) m.gap = Math.max(m.gap, rimGap(ob));
        m.maxAngle = Math.max(m.maxAngle, a);
        pa = a;
      }
      return m;
    };
    const smooth = m => m.speed <= 0.5 && m.angleStep <= 0.15;
    const show = m => 'over_speed_limit=' + f(m.speed) + ' angle_step=' + f(m.angleStep) +
      ' angle_back=' + f(m.back) + ' rim_gap=' + f(m.gap) + ' release_angle=' + f(m.release) +
      ' swallow_s=' + f(m.swallowed) + ' swallow_angle=' + f(m.swallowAngle) +
      ' max_angle=' + f(m.maxAngle);

    const oldColor = SAVE.color, oldDesign = SAVE.design;
    const realRender = renderer.render;
    renderer.render = () => {};
    try {
      log('SMOKE section=topple');
      SAVE.debug = true;
      SAVE.shadows = false;
      SAVE.campaignLevel = 1;
      SAVE.color = 'emerald';
      SAVE.design = null;

      for (const [name, radius, fastest, slowest] of
        [['person', 12, 0.15, 0.4], ['car', 24, 0.15, 0.4], ['tree', 24, 0.35, 0.75], ['house', 37, 0.35, 0.75]]) {
        // Drive up, and stop dead as soon as it goes, with the centre just inside
        const times = [];
        for (const fps of [30, 60, 120]) {
          const ob = setup(name, radius);
          let angles = [], releasedAt;
          let stopped = false;
          const m = record(ob, fps, 3, (t, o, r) => {
            if (o.falling && !stopped) {
              stopped = true;
              player.x = o.x - (player.r - 0.5); player.vx = 0;
            }
            drive(stopped ? 0 : 1);
            if (r.start !== undefined && o.free && releasedAt === undefined) releasedAt = t - r.start;
            if (fps === 60 && r.start !== undefined && angles.length < 14 && Math.round(t * 60) % 4 === 0) angles.push(f(r.angle));
          });
          times.push(m.swallowed);
          if (fps === 60) log('SMOKE topple ' + name + ' angle_every_4_frames=' + angles.join(','));
          check(name + '_fps' + fps, smooth(m) && m.back < 0.005 && m.gap <= 1 && m.release >= 1.0 &&
            releasedAt >= fastest && releasedAt <= slowest && m.swallowed > 0 && m.swallowed <= 1.25,
            show(m) + ' release_s=' + f(releasedAt));
        }
        const spread = Math.max(...times) - Math.min(...times);
        check(name + '_fps_spread', spread <= 0.1, 'swallow_s=' + times.map(f).join(',') + ' spread=' + f(spread));

        // Drive straight through without stopping
        let ob = setup(name, radius);
        let m = record(ob, 60, 3, () => drive(1));
        check(name + '_drive_through', smooth(m) && m.back < 0.005 && m.swallowed > 0 && m.swallowed <= 1.25 &&
          m.maxAngle > 0.3 && m.swallowAngle >= 0.9, show(m));

        // Back off at once: it rights itself
        ob = setup(name, radius);
        let reversed = false;
        m = record(ob, 60, 3, (t, o) => {
          if (o.falling && !reversed) { reversed = true; player.vx = -player.vx; }
          drive(reversed ? -1 : 1);
        });
        check(name + '_reverse_early', reversed && smooth(m) && !ob.dead && !ob.falling && !ob.swallowed &&
          ob.mesh.rotation.x === 0 && ob.mesh.rotation.z === 0 && ob.mesh.position.x === 0 &&
          ob.mesh.position.y === 0 && ob.mesh.matrixAutoUpdate === false && objects.includes(ob),
          show(m) + ' falling=' + ob.falling + ' end_angle=' + f(m.angle));

        // Back off once it is well over: it still goes into that hole
        ob = setup(name, radius);
        reversed = false;
        m = record(ob, 60, 3, (t, o, r) => {
          if (o.falling && r.angle >= 0.6) reversed = true;
          drive(reversed ? -1 : o.falling ? 0 : 1);
        });
        check(name + '_reverse_late', reversed && smooth(m) && m.back < 0.005 && m.swallowed > 0 &&
          m.swallowed <= 1.25, show(m));
      }

      // The hole is removed while an item is going over
      let ob = setup('house', 37);
      const spare = makeHole(-300, -300, 'Spare', false);   // two holes must remain
      spare.skill = botSkill(1); spare.retarget = 1e9; spare.tx = null;
      holes.push(spare);
      const owner = player;
      let m = record(ob, 60, 4, (t, o, r) => {
        if (!holes.includes(owner)) return;
        if (o.falling && r.angle >= 0.6) { removeHole(owner); holes = holes.filter(h => h !== owner); }
        else drive(o.falling ? 0 : 1);
      });
      check('hole_removed', !holes.includes(owner) && ob.dead === true && !errorLog.length,
        'dead=' + ob.dead + ' ' + show(m));

      // A big hole already all round a small item: it drops, tilting a little
      for (const name of ['person', 'car']) {
        ob = setup(name, 37);
        player.x = -12; player.tx = null;
        m = record(ob, 60, 3, () => drive(0));
        check('drop_' + name, smooth(m) && m.swallowAngle > 0.1 && m.swallowAngle < 1 &&
          m.swallowed > 0 && m.swallowed <= 1.25, show(m));
      }

      // A stack slice, well off centre in a big hole
      init(LEVELS.city);
      const slice = objects.find(o => o.stackId && o.baseY <= 0.5);
      for (const h of holes) if (!h.isPlayer) { h.retarget = 1e9; h.x = h.tx = -slice.x; h.z = h.tz = -slice.z; }
      player.trueR = 100;
      player.r = tierSize(player);
      player.x = slice.x - (player.r - slice.r - 1); player.z = slice.z;
      player.tx = null; player.vx = player.vz = 0;
      running = true;
      timeLeft = MATCH_TIME;
      m = record(slice, 60, 3, () => drive(0));
      check('stack_slice', smooth(m) && m.swallowed > 0 && m.swallowed <= 1.25, show(m));
      running = false;
    } catch (e) {
      log('SMOKE FAIL topple exception=' + (e.message || e));
      log(e.stack || '');
      fails++;
    } finally {
      renderer.render = realRender;
      SAVE.color = oldColor;
      SAVE.design = oldDesign;
    }
  }

  // A tall thing too big to eat, between the camera and the hole: it stays where
  // it is, and only the part over the hole turns see-through (batch.js, kit.js)
  function testSeeThrough() {
    const check = (name, ok, detail) => {
      log('SMOKE see_through ' + name + ' ' + detail);
      if (!ok) { log('SMOKE FAIL see_through ' + name); fails++; }
    };
    const gl = renderer.getContext(), lowEnd = GFX.lowEnd, point = new THREE.Vector3();
    try {
      log('SMOKE section=see_through');
      SAVE.debug = true;
      SAVE.shadows = false;
      SAVE.campaignLevel = 1;
      for (const low of [false, true]) {
        const mode = low ? 'perf_' : '';
        GFX.lowEnd = low;
        init(LEVELS.city);
        for (const o of objects) destroyProp(o);
        objects = [];
        rebuildSpatialIndex();
        for (const h of holes) if (!h.isPlayer) removeHole(h);
        holes = [player];
        const place = (x, z, r) => {
          player.x = x; player.z = z; player.tx = player.tz = null; player.vx = player.vz = 0;
          player.trueR = player.r = r;
          syncHole(player);
          cameraPose(camPos); camera.position.copy(camPos); lookAtHole();
        };
        const R = 8;
        place(0, 0, R);
        const cx = camera.position.x, cz = camera.position.z, d = Math.hypot(cx, cz), ux = cx / d, uz = cz / d;
        const at = 13 + R * 0.6;                   // just clear of the hole, camera side
        // A tower of floors first: none of them may move either
        const tall = addProp('towerlobby', 0, 0, 0, { y: 0, stackId: 'see', variant: 0 });
        const back = tall.r + R * 0.6;
        destroyProp(tall); objects = []; rebuildSpatialIndex();
        const floors = ['towerlobby', 'towerfloor', 'towerfloor', 'towertop'].map((name, i) =>
          addProp(name, ux * back, uz * back, 0, { y: i * 14, stackId: 'see', variant: 0 }));
        rebuildSpatialIndex();
        const heights = () => floors.map(q => {
          const batch = _batches.find(x => x.list.includes(q));
          return batch.solid.instanceMatrix.array[batch.list.indexOf(q) * 16 + 13];
        });
        batchDraw(1 / 60);
        let moved = 0;
        for (let i = 0; i < 90; i++) {
          batchDraw(1 / 60);
          heights().forEach((y, j) => { moved = Math.max(moved, Math.abs(y - j * 14)); });
        }
        check(mode + 'tower_stays_put', moved < 1e-4, 'furthest_moved=' + moved.toFixed(2));
        check(mode + 'tower_fades', floors.some(q => q._fade === 1), 'fades=' + floors.map(q => q._fade));
        for (const q of floors) destroyProp(q);
        objects = [];
        batchReset();
        rebuildSpatialIndex();
        addProp('bandstand', ux * at, uz * at, 0);
        rebuildSpatialIndex();
        const o = objects[0];
        const frames = n => { for (let i = 0; i < n; i++) batchDraw(1 / 60); };
        frames(1);
        const b = _batches.find(q => q.list.includes(o));
        const drawnY = () => b.solid.instanceMatrix.array[13];
        const fade = () => o._fade || 0;

        let lowest = drawnY(), highest = drawnY(), rising = true, last = 0;
        const step = () => {
          frames(1);
          lowest = Math.min(lowest, drawnY()); highest = Math.max(highest, drawnY());
        };
        for (let i = 0; i < 90; i++) {
          step();
          if (fade() < last) rising = false;
          last = fade();
        }
        check(mode + 'stays_put', Math.abs(lowest - o.baseY) < 1e-4 && Math.abs(highest - o.baseY) < 1e-4,
          'drawn_y=' + lowest.toFixed(2) + '..' + highest.toFixed(2));
        check(mode + 'fades_in', rising && fade() === 1 && !!b.inst && b.inst.array[0] === 1, 'fade=' + fade());

        // What reaches the screen: the item away, drawn solid, and as the game draws it
        const seeMat = b.solid.material, plainMat = low ? KIT_FLAT_MAT : KIT_MAT;
        const size = [gl.drawingBufferWidth, gl.drawingBufferHeight];
        const grab = () => {
          renderer.render(scene, camera);
          const buf = new Uint8Array(size[0] * size[1] * 4);
          gl.readPixels(0, 0, size[0], size[1], gl.RGBA, gl.UNSIGNED_BYTE, buf);
          return buf;
        };
        b.solid.visible = false; const bare = grab();
        b.solid.visible = true; b.solid.material = plainMat; const solid = grab();
        b.solid.material = seeMat; const seen = grab();
        const differs = (p, q, k) => Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]) > 6;
        const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
        let near = 0, through = 0, far = 0, changed = 0;
        for (let y = 0; y < size[1]; y++) for (let x = 0; x < size[0]; x++) {
          const k = (y * size[0] + x) * 4;
          if (!differs(solid, bare, k)) continue;             // not the item
          ndc.set((x + 0.5) / size[0] * 2 - 1, (y + 0.5) / size[1] * 2 - 1);
          ray.setFromCamera(ndc, camera);
          const dir = ray.ray.direction, from = ray.ray.origin, t = -from.y / dir.y;
          const off = dist(from.x + dir.x * t, from.z + dir.z * t, player.x, player.z);
          if (off < R * 0.95) { near++; if (!differs(seen, bare, k)) through++; }
          else if (off > R * 1.6) { far++; if (differs(seen, solid, k)) changed++; }
        }
        const share = through / (near || 1);
        check(mode + 'window', near > 200 && share > 0.6 && share < 0.76, 'item_pixels_over_hole=' + near + ' see_through=' + share.toFixed(3));
        check(mode + 'rest_solid', far > 200 && changed === 0, 'item_pixels_elsewhere=' + far + ' changed=' + changed);

        place(200, 200, R);
        let falling = true; last = fade();
        for (let i = 0; i < 180; i++) { step(); if (fade() > last) falling = false; last = fade(); }
        check(mode + 'fades_out', falling && fade() === 0, 'fade=' + fade());
        check(mode + 'plain_again', b.solid.material === plainMat, 'material_restored=' + (b.solid.material === plainMat));

        // Beside the hole, not in front of it
        place(-uz * 60, ux * 60, R); frames(60);
        check(mode + 'beside', fade() === 0, 'fade=' + fade());
        // Big enough to eat it: solid at once
        place(0, 0, R); frames(60);
        place(0, 0, 40); frames(1);
        check(mode + 'edible', fade() === 0, 'fade=' + fade() + ' hole=40 item=' + o.r);
        frames(60);
        check(mode + 'edible_stays', fade() === 0, 'fade=' + fade());
        // Going over the rim: solid at once
        for (const state of ['falling', '_teetering', 'settling']) {
          place(0, 0, R); frames(60);
          const was = fade();
          o[state] = true; frames(1);
          check(mode + state.replace('_', ''), was === 1 && fade() === 0, 'before=' + was + ' after=' + fade());
          o[state] = false;
        }
      }
    } catch (e) {
      log('SMOKE FAIL see_through exception=' + (e.message || e));
      log(e.stack || '');
      fails++;
    } finally {
      GFX.lowEnd = lowEnd;
    }
  }

  // Everything that walks: turned the way it goes (+x is the front), with legs
  // that swing by the distance covered
  function testWalk() {
    const check = (name, ok, detail) => {
      log('SMOKE walk ' + name + ' ' + detail);
      if (!ok) { log('SMOKE FAIL walk ' + name); fails++; }
    };
    // Movers with no legs to swing. Cars and boats are not listed: only `walk` movers and these beasts need legs
    const NO_LEGS = ['wwtumble', 'wisled', 'isdolphin', 'isswimmer', 'isgull', 'isturtle'];
    const DRIVEN_BEASTS = ['wwrider', 'wwlonghorn', 'wwcalf', 'wwstagecoach', 'wwwagon', 'mdcart', 'mdwagon', 'wireindeer', 'wihusky', 'wisleigh'];
    const HAS_HORSE = n => DRIVEN_BEASTS.includes(n) && n !== 'wisleigh';
    try {
      log('SMOKE section=walk');
      SAVE.debug = true;
      SAVE.shadows = false;
      SAVE.campaignLevel = 1;
      for (const id of Object.keys(LEVELS).sort()) {
        init(LEVELS[id]);
        const name = new Map();
        for (const b of _batches) for (const o of b.list) name.set(o, b.item);
        const movers = _walkers.concat(..._lanes.map(l => l.list));
        if (!movers.length) continue;
        for (const h of holes) h.x = h.z = 1e5;
        const wrong = new Set(), legless = new Set(), stuck = new Set();
        let checked = 0, legged = 0;
        for (const way of [1, -1]) {
          if (way < 0) for (const m of _walkers) m.speed = -m.speed;
          trafficUpdate(0.05);
          const was = movers.map(m => [m.o.x, m.o.z, m.o.stride || 0]);
          trafficUpdate(0.05);
          movers.forEach((m, i) => {
            const o = m.o, mx = o.x - was[i][0], mz = o.z - was[i][1], moved = Math.hypot(mx, mz);
            if (moved < 0.05) return;
            const a = o.mesh.rotation.y, dot = (Math.cos(a) * mx - Math.sin(a) * mz) / moved;
            checked++;
            const what = name.get(o).name;
            if (dot < 0.9) wrong.add(what);
            if (!(m.walk ? !NO_LEGS.includes(what) : HAS_HORSE(what))) return;
            legged++;
            const turned = ((o.stride || 0) - was[i][2] + Math.PI * 4) % (Math.PI * 2);
            if (turned < 0.01) stuck.add(what);
            for (const kind of ['full', 'flat']) {
              const s = kitGeometry(name.get(o), 0, kind).getAttribute('swing');
              if (!s || !s.array.some((v, j) => j % 3 === 2 && v !== 0)) legless.add(what + ':' + kind);
            }
          });
        }
        check(id + '_faces_ahead', checked > 0 && !wrong.size, 'checked=' + checked + ' wrong=' + [...wrong].join(','));
        if (!legged) continue;
        check(id + '_legs', !legless.size, 'legged=' + legged + ' without=' + [...legless].join(','));
        check(id + '_stride', !stuck.size, 'not_advancing=' + [...stuck].join(','));
      }
    } catch (e) {
      log('SMOKE FAIL walk exception=' + (e.message || e));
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
          traffic: testTraffic,
          bots: testBots,
          motion: testMotion,
          pit: testPit,
          topple: testTopple,
          see_through: testSeeThrough,
          walk: testWalk,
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
