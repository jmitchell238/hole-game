// Match setup, camera, the render/game loop, and menu wiring.

function init(level) {
  currentLevel = level;
  applyGfxSettings();
  document.getElementById('tags').innerHTML = '';
  for (const h of holes) removeHole(h);
  // Tear down previous match props cleanly (shared proxy geo/mats stay alive)
  for (const o of objects) {
    if (typeof destroyProp === 'function') destroyProp(o);
    else if (o.mesh) scene.remove(o.mesh);
  }
  objects = [];
  holes = [];
  batchReset();
  applyEnvironment(level);
  setPitStyle(level);
  level.generate();          // roll this match's random layout
  buildGround(level);
  level.populate(addProp);
  trafficStart(level, addProp);
  levelTotal = objects.length;
  player = makeHole(level.playerSpawn[0], level.playerSpawn[1], 'You', true);
  holes.push(player);

  // Bot rivals; labs (noEat) play alone
  if (!level.noEat) {
    const names = BOT_NAMES.slice().sort(() => Math.random()-0.5);
    const spawns = level.botSpawns || [];
    const skill = botSkill(SAVE.campaignLevel);
    for (let i = 0; i < BOT_COUNT && i < spawns.length && i < names.length; i++) {
      const bot = makeHole(spawns[i][0], spawns[i][1], names[i], false);
      bot.skill = skill;
      holes.push(bot);
    }
  }

  refreshGround(true);
  cameraPose(camPos);                          // snap camera to the new spawn
  // Index props and only keep nearby / large-enough ones parented to the scene
  if (typeof rebuildSpatialIndex === 'function') rebuildSpatialIndex();
  // Snap camera pose so streaming uses a sensible view radius
  camera.position.copy(camPos);
  lookAtHole();
  if (typeof streamProps === 'function' && GFX.streamProps) streamProps(true);

  // Initialize free camera if this is a freeCam level
  if (currentLevel && currentLevel.freeCam && typeof initFreeCam === 'function') {
    initFreeCam();
    // Hide gameplay UI for freeCam levels
    if (player && player.mesh) player.mesh.visible = false;
    if (player && player.tag) player.tag.style.display = 'none';
    if (document.getElementById('joystick')) document.getElementById('joystick').style.display = 'none';
    if (document.getElementById('hud')) document.getElementById('hud').style.display = 'none';
  } else {
    // Restore UI for normal levels
    if (player && player.mesh) player.mesh.visible = true;
    if (player && player.tag) player.tag.style.display = 'block';
    if (document.getElementById('joystick')) document.getElementById('joystick').style.display = 'block';
    if (document.getElementById('hud')) document.getElementById('hud').style.display = 'block';
  }

  timeLeft = MATCH_TIME;
  matchTime = MATCH_TIME;

  // A lab has no rivals, so no leaderboard
  document.getElementById('board').classList.toggle('hidden', !!level.noEat);

  lastLevel = 1;
}

// ---- Popup system for eat feedback -------------------------------------------
const POPUP_LIFE = 0.8;        // seconds
const POPUP_JOIN = 0.3;        // bites this close together share one popup…
const POPUP_JOIN_MAX = 1;      // …until it has been up this long
const popupLayer = document.getElementById('popups');
const popupPool = [];
const livePopups = [];         // newest last

/** Show "+pts" over the hole; a quick run of bites adds up in one popup. */
function spawnPopup(h, pts, ob) {
  if (ob) announceMeal(ob);
  const now = performance.now();
  let popup = livePopups[livePopups.length - 1];
  if (popup && popup.hole === h && now - popup.startTime < POPUP_JOIN * 1000 &&
      now - popup.born < POPUP_JOIN_MAX * 1000) {
    popup.pts += pts;
    popup.biggest = Math.max(popup.biggest, pts);
  } else {
    popup = popupPool.pop();
    if (!popup) {
      const el = document.createElement('div');
      el.className = 'popup';
      popup = { el, label: el.appendChild(document.createElement('b')) };
      popupLayer.appendChild(el);
    }
    popup.hole = h; popup.born = now; popup.pts = popup.biggest = pts;
    popup.el.style.display = 'block';
    livePopups.push(popup);
  }
  popup.startTime = now;
  popup.label.textContent = '+' + popup.pts;
  popup.label.className = popup.biggest >= 20 ? 'big' : popup.biggest >= 9 ? 'mid' : '';
  // Restart the rise without forcing a layout: alternate two equal animations
  popup.flip = !popup.flip;
  popup.label.style.animationName = popup.flip ? 'popupRise' : 'popupRise2';
  return popup;
}

/** Keep live popups over their hole, and retire the finished ones. */
function updatePopups() {
  const now = performance.now();
  let kept = 0;
  for (const popup of livePopups) {
    if (now - popup.startTime > POPUP_LIFE * 1000) {
      popup.el.style.display = 'none';
      popupPool.push(popup);
      continue;
    }
    livePopups[kept++] = popup;
    const v = _screen.set(popup.hole.x, 6, popup.hole.z).project(camera);
    if (v.z <= 1) popup.el.style.transform =
      `translate(${((v.x * 0.5 + 0.5) * FRAME.w).toFixed(1)}px,${((-v.y * 0.5 + 0.5) * FRAME.h).toFixed(1)}px)`;
  }
  livePopups.length = kept;
}

// ---- Camera + render -----------------------------------------------------------
let camPos = new THREE.Vector3(0, 200, 160);
const CAM_RATE = 5;                    // how fast the camera follows
const _camWant = new THREE.Vector3();  // scratch vectors, reused every frame
const _screen = new THREE.Vector3();

/** Where the camera wants to be for the player's position and size. */
function cameraPose(out) {
  // Distance ∝ r so the hole stays ~constant on-screen fraction (~30%)
  const height = 12 + player.r * 3.9 + player.r * player.r * 0.008;
  const depth = 10 + player.r * 3.3 + player.r * player.r * 0.0065;
  return out.set(player.x, height, player.z + depth);
}

/** Aim a bit in front of the hole so the upper frame is ground, not void. */
function lookAtHole() {
  camera.lookAt(player.x, 0, player.z - player.r * 0.35 * 0.15);
}

/** Take up a changed Shadows setting (SAVE.sunShadows) or quality tier. */
function applyGfxSettings() {
  batchRebuild();
}

let _hudTick = 0;
let _fpsFrames = 0, _fpsLast = 0, _fps = 0;
let _tunerLowCount = 0, _tunerDemoted = false, _matchStartMs = 0;

/** Show/hide the FPS chip. Called from Settings and the render loop. */
function setFpsOverlay(on, fpsValue) {
  let el = document.getElementById('fpsChip');
  if (!on) {
    if (el) el.style.display = 'none';
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'fpsChip';
    el.style.cssText = 'position:absolute;top:max(8px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));z-index:50;padding:6px 10px;background:rgba(0,0,0,.65);color:#8f8;font:bold 14px ui-monospace,monospace;pointer-events:none;border-radius:8px;letter-spacing:.3px';
    document.getElementById('frame').appendChild(el);
  }
  el.style.display = 'block';
  const fps = fpsValue != null ? fpsValue : _fps;
  el.textContent = (fps ? fps.toFixed(0) : '—') + ' fps · n=' +
    (typeof objects !== 'undefined' ? objects.length : 0) +
    ' · ' + (GFX.qualityLabel || '?');
}

/** Auto-demote slow devices to performance tier, persisted for session. */
function autoDemoteToPerf() {
  if (_tunerDemoted) return;
  _tunerDemoted = true;
  SAVE.measuredTier = 'perf';
  persistSave();
  // Live-apply the cheap wins now; boot-time settings (precision, HOLE_SEG,
  // renderer antialias) pick up the persisted tier on next reload.
  GFX.lowEnd = true;
  GFX.tier = 'perf';
  GFX.renderScale = 0.45;
  GFX.pixelRatio = 1;
  GFX.clutterKeep = 0.12;
  GFX.hudHz = 8;
  GFX.camHeightMul = 4.6;
  GFX.camDepthMul = 3.9;
  GFX.qualityLabel = 'perf-auto';
  renderer.setPixelRatio(1);
  layoutFrame();
  if (currentLevel) setLights(currentLevel);
  applyGfxSettings();
  const flash = document.getElementById('levelUp');
  if (flash) {
    flash.textContent = 'PERFORMANCE MODE ON';
    flash.classList.remove('hidden');
    flash.style.animation = 'none';
    void flash.offsetWidth;
    flash.style.animation = 'levelUpPop 2s ease-out forwards';
  }
}

function render(dt = 0) {
  // FreeCam mode: skip normal player-follow camera
  if (currentLevel && currentLevel.freeCam && typeof updateFreeCam === 'function') {
    updateFreeCam();
  } else {
    // Normal mode: camera follows hole
    cameraPose(_camWant);
    camPos.set(
      damp(camPos.x, _camWant.x, CAM_RATE, dt),
      damp(camPos.y, _camWant.y, CAM_RATE, dt),
      damp(camPos.z, _camWant.z, CAM_RATE, dt));
    camera.position.copy(camPos);
    lookAtHole();
    // A near plane that rises with the camera keeps flat layers from flickering
    const near = clamp(camPos.y * 0.12, 1, 60);
    if (Math.abs(near - camera.near) > camera.near * 0.1) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
  }

  for (const h of holes) {
    if (h.deco)
      h.deco.rotation.y = performance.now() / 1000 * h.deco.userData.spin;
  }

  // Only thrash the scene graph when there are many props
  if (GFX.streamProps && typeof streamProps === 'function') streamProps(false);
  batchDraw(dt);

  renderer.render(scene, camera);

  // FPS sampling (unconditional for tuner; display behind SAVE.showFps)
  _fpsFrames++;
  const now = performance.now();
  if (now - _fpsLast > 400) {
    _fps = (_fpsFrames * 1000) / (now - _fpsLast);
    _fpsFrames = 0; _fpsLast = now;

    // Tuner: auto-demote slow devices to perf tier (once per session, persisted)
    const tunerActive = !_tunerDemoted && running &&
      (SAVE.gfxQuality === 'auto' || !SAVE.gfxQuality) &&
      GFX.tier === 'high' && GFX.mobile &&
      (performance.now() - _matchStartMs) > 4000;
    if (tunerActive) {
      if (_fps < 38) { _tunerLowCount++; if (_tunerLowCount >= 12) autoDemoteToPerf(); }
      else _tunerLowCount = 0;
    }

    if (SAVE.showFps) setFpsOverlay(true, _fps);
  }

  // HUD tags every other frame (DOM writes are costly on old iOS)
  if (((_hudTick++) & 1) === 0) {
    const v = _screen;
    for (const h of holes) {
      v.set(h.x, Math.max(4, h.r * 0.05), h.z).project(camera);
      if (v.z > 1 && !h.isPlayer) { h.tag.style.display = 'none'; continue; }
      h.tag.style.display = 'block';
      h.tag.style.left = clamp((v.x * 0.5 + 0.5) * FRAME.w, 8, FRAME.w - 8) + 'px';
      h.tag.style.top = clamp((-v.y * 0.5 + 0.5) * FRAME.h, 8, FRAME.h - 8) + 'px';
    }
  }

  updatePopups();
}

// ---- Flow -----------------------------------------------------------------------
const pauseBtn = document.getElementById('pauseBtn');
document.getElementById('startBtn').onclick = start;
document.getElementById('resumeBtn').onclick = togglePause;
document.getElementById('restartBtn').onclick = () => {
  paused = false; pauseMenu.classList.add('hidden'); start();
};
document.getElementById('exitBtn').onclick = () => {
  if (!confirm('Are you sure? Progress will be lost!')) return;
  running = false; paused = false; pauseMenu.classList.add('hidden'); joyShow(false);
  clearResults();
  showTab('play'); overlay.classList.remove('hidden');
};
pauseBtn.onclick = togglePause;

// Fullscreen (with the webkit fallback older iPads need).
document.getElementById('fsBtn').onclick = () => {
  const el = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } else {
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) req.call(el);
  }
};

function togglePause() {
  if (!running) return;
  paused = !paused;
  pauseMenu.classList.toggle('hidden', !paused);
  if (!paused) { dragging = false; last = performance.now(); requestAnimationFrame(loop); }
}

function start() {
  if (!has3d) return;
  const forced = SAVE.debug && selectedLevelId;
  init(LEVELS[forced ? selectedLevelId : pick(playableLevelIds(LEVELS))]);
  dragging = false;
  overlay.classList.add('hidden');
  clearResults();
  pauseBtn.classList.remove('hidden');
  joyShow(SAVE.controls === 'touch');
  running = true; paused = false;
  _matchStartMs = performance.now();
  last = performance.now();
  requestAnimationFrame(loop);
  updateLevelInfo();  // Show level info when starting
}

function endMatch() {
  if (!running) return;
  running = false;
  joyShow(false);
  const alive = holes.slice();

  const rank = player.eaten ? 0 : rankHoles(alive).indexOf(player) + 1;

  // Match reward: gold for size, bonus for the podium.
  const reward = battleReward(player.eaten, tierSize(player), rank);

  const levelUp = advancesLevel(rank, player.eaten);
  if (levelUp) SAVE.campaignLevel++;
  SAVE.gold += reward;
  persistSave();
  updateGold();

  // If an update arrived during the match, reload now that the reward is saved
  if (window.__pendingReload) {
    window.__reloaded = true;
    location.reload();
    return;
  }

  showResults({
    rank, reward, levelUp, alive, eaten: !!player.eaten,
    size: sizeLevel(player.trueR),
    devoured: Math.round((1 - objects.length / levelTotal) * 100),
  });
  pauseBtn.classList.add('hidden');
  showTab('play');
  overlay.classList.remove('hidden');
  // Update level info now that campaignLevel may have advanced
  updateLevelInfo();
}

function loop(now) {
  if (!running || paused) {
    // Single idle frame when paused — don't spin the GPU
    return;
  }
  // The first frame's timestamp can predate `last`, so never step backwards
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  render(dt);
  updateHud(false);
  requestAnimationFrame(loop);
}

if (!has3d) {                      // say so instead of a Play button that does nothing
  document.getElementById('noGl').classList.remove('hidden');
  for (const id of ['startBtn', 'playText']) document.getElementById(id).classList.add('hidden');
}

buildLevelSelect();
updatePlayTab();
updateGold();
updateLevelInfo();
document.getElementById('versionTag').textContent = 'VoidRush ' + GAME_VERSION_LABEL;
document.getElementById('versionSetting').textContent = 'VoidRush ' + GAME_VERSION_LABEL;

// Restore FPS overlay preference on boot
if (SAVE.showFps && typeof setFpsOverlay === 'function') setFpsOverlay(true, 0);

// Keep FPS updating on the menu too (not only mid-match)
(function menuFpsLoop() {
  if (SAVE.showFps && !running) {
    _fpsFrames++;
    const now = performance.now();
    if (now - _fpsLast > 400) {
      _fps = (_fpsFrames * 1000) / Math.max(1, now - _fpsLast);
      _fpsFrames = 0; _fpsLast = now;
      setFpsOverlay(true, _fps);
    }
  }
  requestAnimationFrame(menuFpsLoop);
})();

// Debug unlock via URL parameter
if (location.search.includes('debug=1')) {
  SAVE.debug = true;
  persistSave();
  unlockAllCosmetics();
  syncDebugUi();
  buildLevelSelect();
  updatePlayTab();
}

// Installable PWA: cache the game for offline play (needs HTTPS, so this is
// a no-op when opening the file directly). Auto-updates without reinstall:
// new SW installs even if some assets fail, claims clients, and reloads the
// menu; network-first shell/code so the next open is never stuck on stale JS.
function safeReloadForUpdate() {
  if (window.__reloaded) return;
  if (running && !paused) {
    window.__pendingReload = true;
    return;
  }
  window.__reloaded = true;
  location.reload();
}

function activateWaitingWorker(reg) {
  if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
}

function watchInstallingWorker(reg) {
  const worker = reg.installing;
  if (!worker) return;
  worker.addEventListener('statechange', () => {
    // A new worker finished installing while we already have a controller —
    // force it to activate so controllerchange can reload us.
    if (worker.state === 'installed' && navigator.serviceWorker.controller) {
      worker.postMessage({ type: 'SKIP_WAITING' });
    }
  });
}

if ('serviceWorker' in navigator &&
    (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    // If a previous open left a waiting worker, activate it now.
    activateWaitingWorker(reg);
    if (reg.installing) watchInstallingWorker(reg);

    reg.addEventListener('updatefound', () => watchInstallingWorker(reg));

    // Check for updates immediately, whenever the app is shown, and often
    // while sitting on the menu (iOS home-screen PWAs are lazy otherwise).
    const checkForUpdate = () => { reg.update().catch(() => {}); };
    checkForUpdate();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkForUpdate();
    });
    window.addEventListener('focus', checkForUpdate);
    setInterval(checkForUpdate, 60 * 1000);

    // Auto-reload when a new worker takes over (not mid-active match).
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      safeReloadForUpdate();
    });
  }).catch(err => console.warn('[sw] register failed', err));

  // Hard fallback: if the shell is somehow still on an old build while the
  // network has a newer GAME_VERSION, reload once from the menu.
  function checkRemoteVersion() {
    if (running && !paused) return;
    fetch('js/config.js', { cache: 'no-store' })
      .then(r => r.ok ? r.text() : '')
      .then(text => {
        const m = text.match(/GAME_VERSION\s*=\s*['"]([^'"]+)['"]/);
        if (m && m[1] && m[1] !== GAME_VERSION) safeReloadForUpdate();
      })
      .catch(() => {});
  }
  checkRemoteVersion();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkRemoteVersion();
  });
  setInterval(checkRemoteVersion, 2 * 60 * 1000);
}
