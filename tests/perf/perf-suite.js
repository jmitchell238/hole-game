// VoidRush performance / integration suite.
// Logs lines as: PERF key=value
// Failures: PERF FAIL key=value budget=N
// Summary: PERF RESULT pass|fail

(function () {
  const logEl = document.getElementById('log');
  const lines = [];
  function log(msg) {
    lines.push(msg);
    console.log(msg);
    if (logEl) logEl.textContent = lines.join('\n');
  }

  // Budgets inlined so file:// loads without fetch issues; keep in sync with budgets.json
  const BUDGETS = {
    init_city_ms: 8000,
    init_island_ms: 12000,
    update_ms_p95: 12,
    draw_calls_city: 380,
    triangles_city: 350000,
    draw_calls_island: 2300,
    triangles_island: 170000,
    streamed_props_city: 0,
    streamed_props_island: 1400,
  };

  let fails = 0;
  function metric(key, value, budget, mode) {
    // mode: 'max' (value must be <= budget) or 'min'
    const v = typeof value === 'number' ? value : parseFloat(value);
    log('PERF ' + key + '=' + (Number.isInteger(v) ? v : v.toFixed(3)));
    if (budget == null || Number.isNaN(v)) return;
    const bad = mode === 'min' ? v < budget : v > budget;
    if (bad) {
      fails++;
      log('PERF FAIL ' + key + '=' + v + ' budget=' + budget);
    }
  }

  function percentile(arr, p) {
    if (!arr.length) return 0;
    const a = arr.slice().sort((x, y) => x - y);
    const i = Math.min(a.length - 1, Math.floor(a.length * p));
    return a[i];
  }

  function measure(fn, n) {
    const samples = [];
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      fn();
      samples.push(performance.now() - t0);
    }
    return samples;
  }

  /** Put the player at size r with the camera where the game would have it. */
  function syncPlayer(r) {
    player.r = player.trueR = r;
    syncHole(player);
    cameraPose(camPos);
    camera.position.copy(camPos);
    lookAtHole();
    streamProps(true);
  }

  function unitSpatial() {
    log('PERF section=unit_spatial');
    metric('unit_viewRadius_defined', typeof viewRadius === 'function' ? 1 : 0, 1, 'min');
    metric('unit_streamProps_defined', typeof streamProps === 'function' ? 1 : 0, 1, 'min');
    metric('unit_cellKey', typeof cellKey === 'function' && cellKey(150, -50) === '1:-1' ? 1 : 0, 1, 'min'); // 150/120→1, -50/120→-1
  }

  function runLevelBench(levelId) {
    log('PERF section=level level=' + levelId);
    SAVE.debug = true;
    SAVE.sunShadows = true;               // the dearest setting, and the default
    // Avoid TDZ on hud.js's selectedLevelId — call init with the level object directly
    const level = LEVELS[levelId];
    if (!level) throw new Error('missing level ' + levelId);

    const t0 = performance.now();
    init(level);
    const initMs = performance.now() - t0;
    metric('init_' + levelId + '_ms', initMs, BUDGETS['init_' + levelId + '_ms'], 'max');
    metric('props_total_' + levelId, objects.length, null);

    // Remove the bots for a stable bench
    while (holes.length > 1) {
      const h = holes.pop();
      if (h !== player) removeHole(h);
    }
    refreshGround(true);

    running = true;
    last = performance.now();
    timeLeft = 999;

    // Match sizes: the start, the middle, the usual end and a very good end
    for (const r of [8, 28, 48, 73]) {
      const tag = '_r' + r + '_' + levelId;
      syncPlayer(r);
      for (let i = 0; i < 5; i++) { update(0.016); render(1 / 60); }

      const upd = measure(() => update(0.016), 40);
      let calls = 0, triangles = 0;
      const ren = measure(() => {
        render(1 / 60);
        calls = Math.max(calls, renderer.info.render.calls);
        triangles = Math.max(triangles, renderer.info.render.triangles);
      }, 40);

      metric('draw_calls' + tag, calls, BUDGETS['draw_calls_' + levelId], 'max');
      metric('triangles' + tag, triangles, BUDGETS['triangles_' + levelId], 'max');
      metric('update_ms_p95' + tag, percentile(upd, 0.95), BUDGETS.update_ms_p95, 'max');
      // Headless Chrome draws without a graphics card, so this one is not judged
      metric('render_ms_p95' + tag, percentile(ren, 0.95), null);
      metric('batched_in_view' + tag, _batchDrawn, null);
      metric('streamed_props' + tag, countStreamedProps(), BUDGETS['streamed_props_' + levelId], 'max');
      metric('scene_meshes' + tag, countSceneMeshes(), null);
    }

    running = false;
  }

  window.addEventListener('load', function () {
    setTimeout(function () {
      try {
        log('PERF version=' + GAME_VERSION);
        log('PERF mobile=' + GFX.mobile + ' stream=' + GFX.streamProps + ' merge=' + GFX.mergeProps);

        if (typeof layoutFrame === 'function') layoutFrame();
        renderer.setSize(1280, 720);
        FRAME.w = 1280; FRAME.h = 720;
        camera.aspect = 1280 / 720;
        camera.updateProjectionMatrix();

        unitSpatial();
        runLevelBench('city');
        runLevelBench('island');

        log('PERF RESULT ' + (fails === 0 ? 'pass' : 'fail'));
        log('PERF fails=' + fails);
      } catch (e) {
        log('PERF FAIL exception=' + e.message);
        log(e.stack || '');
        log('PERF RESULT fail');
      }
    }, 400);
  });
})();
