// HUD, leaderboard, the tabbed main menu (Store / Play / Settings), and the
// level-select buttons.

const overlay = document.getElementById('overlay');
const pauseMenu = document.getElementById('pauseMenu');
const finalBoard = document.getElementById('finalBoard');

const fmt = t => Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');

let lastLevel = 1;

/** One line per hole, biggest first. Rows below third place are marked so that
 *  small screens can leave them out, but never the player's own. */
function boardHtml(list) {
  return rankHoles(list).map((h, i) =>
    `<div class="row${h.isPlayer ? ' me' : i > 2 ? ' extra' : ''}">` +
    `<span class="rank">${i + 1}</span>` +
    `<i class="dot" style="background:${h.tag.style.color}"></i>` +
    `<span class="name">${h.name}</span>` +
    `<b>${sizeLevel(h.trueR)}</b></div>`).join('');
}

// Cache DOM nodes — getElementById every frame is silly on a 2015 iPad
const _hud = {
  timer: document.getElementById('timer'),
  sizeInfo: document.getElementById('sizeInfo'),
  progressFill: document.getElementById('progressFill'),
  progressPct: document.getElementById('progressPct'),
  rows: document.getElementById('rows'),
  levelUp: document.getElementById('levelUp'),
  notice: document.getElementById('notice'),
  threat: document.getElementById('threat'),
};
// What is on screen now, so that text and classes are written only on change
let _hudLastMs = 0;
let _hudShown = {};
let _hudPlayer = null;

/** Write one HUD value if it differs from what is already there. */
function hudSet(key, value, write) {
  if (_hudShown[key] === value) return;
  _hudShown[key] = value;
  write(value);
}

/** Show a short text once; `animation` is a CSS animation that ends hidden. */
function flashText(el, text, animation) {
  if (!el) return;
  el.textContent = text;
  el.classList.remove('hidden');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = animation;
}

/** A one-line notice under the timer. */
function showNotice(text, seconds) {
  flashText(_hud.notice, text, `noticePop ${seconds}s ease-out forwards`);
}

const BIG_MEAL_R = 20;      // items this wide get their name on screen
/** Name a big item when the player swallows it. */
function announceMeal(ob) {
  const stats = STATS[ob.name];
  if (ob.r >= BIG_MEAL_R && stats && stats.label) showNotice(stats.label + ' swallowed', 1.8);
}

// ---- Danger from bigger holes --------------------------------------------------
const THREAT_RATIO = 1.75;  // update() lets a hole eat one this much smaller
const THREAT_RANGE = 110;   // warn when its rim is this close to the player's

/** The nearest hole that could swallow the player and is close by, or null. */
function findThreat() {
  if (currentLevel.noEat || matchTime - timeLeft < PVP_GRACE) return null;
  let near = null, gap = THREAT_RANGE;
  for (const h of holes) {
    if (h === player || tierSize(h) < THREAT_RATIO * tierSize(player)) continue;
    const g = dist(h.x, h.z, player.x, player.z) - h.r - player.r;
    if (g < gap) { gap = g; near = h; }
  }
  return near;
}

function updateThreat() {
  const h = findThreat();
  hudSet('danger', !!h, on => _hud.threat.classList.toggle('on', on));
  // World x runs right and z runs down the screen; 5 degree steps are plenty
  if (h) hudSet('threatAngle',
    Math.round(Math.atan2(h.z - player.z, h.x - player.x) * 36 / Math.PI) * 5,
    deg => {
      _hud.threat.firstElementChild.style.transform = `rotate(${deg}deg)`;
      // The glow sits where that direction meets the edge of the screen
      const x = Math.cos(deg * Math.PI / 180), y = Math.sin(deg * Math.PI / 180);
      const f = 50 / Math.max(Math.abs(x), Math.abs(y));
      _hud.threat.style.setProperty('--tx', (50 + x * f).toFixed(1) + '%');
      _hud.threat.style.setProperty('--ty', (50 + y * f).toFixed(1) + '%');
    });
}

/** Clear everything that belongs to one match. */
function resetHud() {
  _hudShown = {};
  lastLevel = sizeLevel(player.trueR);
  _hud.levelUp.classList.add('hidden');
  _hud.notice.classList.add('hidden');
  _hud.threat.classList.remove('on');
}

function updateHud(force) {
  const now = performance.now();
  const minDt = 1000 / (GFX.hudHz || 15);
  if (!force && now - _hudLastMs < minDt) return;
  _hudLastMs = now;
  if (!player) return;

  const timed = !currentLevel.noEat;
  if (_hudPlayer !== player) {            // a new match has a new player
    _hudPlayer = player;
    resetHud();
    if (timed && running) showNotice('Go!', 1);
  }

  const secs = Math.floor(timeLeft);
  hudSet('timer', fmt(timeLeft), t => { _hud.timer.textContent = t; });
  hudSet('clock', !timed || secs > 30 ? '' : secs > 10 ? 'warm' : 'last',
    c => { _hud.timer.className = c; });
  if (timed && secs <= 30 && !_hudShown.lastCall) {
    _hudShown.lastCall = true;
    if (secs > 25) showNotice('30 seconds left', 1.8);
  }

  const lv = sizeLevel(player.trueR);
  hudSet('size', lv, n => { _hud.sizeInfo.textContent = 'Size ' + n; });
  if (lv > lastLevel) {
    flashText(_hud.levelUp, 'Size ' + lv, 'levelUpPop 1s ease-out forwards');
    lastLevel = lv;
  }

  // Bar fills towards the next size; a small map's size cap also counts as max
  const atMax = sizeProgress(player.trueR) >= 1 || player.trueR >= maxHoleRadius();
  const pct = atMax ? 100 : Math.floor(sizeProgress(player.trueR) * 100);
  const before = _hudShown.pct;
  hudSet('pct', pct, p => {
    // No animation when the bar restarts at a new size
    _hud.progressFill.classList.toggle('animate', p > before);
    _hud.progressFill.style.width = p + '%';
  });
  hudSet('max', atMax, m => {
    _hud.progressFill.classList.toggle('done', m);
    _hud.progressPct.textContent = m ? 'Max size' : 'Next size';
  });

  // Leaderboard HTML only when the ranking text actually changes
  hudSet('board', boardHtml(holes), html => { _hud.rows.innerHTML = html; });
  updateThreat();
}

// ---- Results ---------------------------------------------------------------------
const _menu = {
  headline: document.getElementById('matchResult'),
  text: document.getElementById('playText'),
  stats: document.getElementById('resultStats'),
  start: document.getElementById('startBtn'),
};
const RULES_HTML = _menu.text.innerHTML;     // the how-to-play text from the page

/** Turn the Play page into the results of the match that just ended. */
function showResults(m) {
  _menu.headline.textContent =
    m.eaten ? 'Swallowed! 💀'
    : m.rank === 1 && m.alive.length === 1 ? 'You ate everyone! 🏆'
    : m.rank === 1 ? 'You win! 🏆'
    : m.rank <= 3 ? `You placed #${m.rank}`
    : `You placed #${m.rank}. Top 3 moves up.`;
  _menu.headline.classList.remove('hidden');
  const tile = (value, label) => `<div><b>${value}</b><span>${label}</span></div>`;
  _menu.stats.innerHTML = tile(m.eaten ? 'Out' : '#' + m.rank, 'Place') +
    tile(m.size, 'Final size') + tile('+' + m.reward + ' 🪙', 'Gold earned');
  _menu.stats.classList.remove('hidden');
  _menu.text.textContent = m.eaten
    ? 'A bigger hole got you. Watch for the red arrow and keep your distance.'
    : `${currentLevel.progressLabel} ${m.devoured}%.`;
  finalBoard.innerHTML = boardHtml(m.alive);
  finalBoard.classList.remove('hidden');
  _menu.start.textContent = m.levelUp ? 'Next level' : 'Try again';
  overlay.classList.add('results');
}

/** Back to the plain Play page. */
function clearResults() {
  overlay.classList.remove('results');
  for (const el of [_menu.headline, _menu.stats, finalBoard]) el.classList.add('hidden');
  _menu.text.innerHTML = RULES_HTML;
  _menu.start.textContent = 'Play';
}

// ---- Tabs ------------------------------------------------------------------------
const TAB_PAGES = {
  store: document.getElementById('storePage'),
  play: document.getElementById('playPage'),
  settings: document.getElementById('settingsPage'),
};
const TAB_BTNS = {
  store: document.getElementById('tabStore'),
  play: document.getElementById('tabPlay'),
  settings: document.getElementById('tabSettings'),
};
function showTab(id) {
  for (const key in TAB_PAGES) {
    TAB_PAGES[key].classList.toggle('hidden', key !== id);
    TAB_BTNS[key].classList.toggle('active', key === id);
  }
  if (id === 'store') renderStore();
}
TAB_BTNS.store.onclick = () => showTab('store');
// On the results, the Play tab leads back to the plain Play page
TAB_BTNS.play.onclick = () => {
  if (TAB_BTNS.play.classList.contains('active')) clearResults();
  showTab('play');
};
TAB_BTNS.settings.onclick = () => showTab('settings');

// The middle tab always names the level you're about to play.
function updatePlayTab() {
  const img = TAB_BTNS.play.querySelector('img');
  TAB_BTNS.play.textContent = '';
  if (img) TAB_BTNS.play.appendChild(img);
  TAB_BTNS.play.append(SAVE.debug && selectedLevelId ? LEVELS[selectedLevelId].name : 'Play');
}

// Show the current campaign level and what it takes to move up
function updateLevelInfo() {
  const levelInfoEl = document.getElementById('levelInfo');
  if (!levelInfoEl) return;
  levelInfoEl.textContent = `Level ${SAVE.campaignLevel} · Finish top 3 to move up`;
}

function updateGold() {
  const label = '🪙 ' + SAVE.gold;
  document.getElementById('goldStore').textContent = label;
  document.getElementById('goldPlay').textContent = label;
}

// ---- Store ------------------------------------------------------------------------
// Live try-on state: when a kid taps a card they can't buy yet (or hovers on
// desktop), show what that combo would look like without equipping. Cleared
// when the Store re-renders after a real equip.
let _previewTryColor = null;   // color id or null → use SAVE.color
let _previewTryDesign = null;  // design id, '' = plain, null = use SAVE.design
let _previewTryTimer = 0;

function previewColor() {
  if (_previewTryColor) {
    return HOLE_COLORS.find(c => c.id === _previewTryColor) || equippedColor();
  }
  return equippedColor();
}
function previewDesign() {
  if (_previewTryDesign === '') return null; // explicit plain try-on
  if (_previewTryDesign) {
    return HOLE_DESIGNS.find(d => d.id === _previewTryDesign) || null;
  }
  return equippedDesign();
}

function updateHolePreview() {
  const canvas = document.getElementById('holePreviewCanvas');
  const label = document.getElementById('holePreviewLabel');
  if (!canvas) return;
  const col = previewColor();
  const design = previewDesign();
  const tryingOn = _previewTryColor != null || _previewTryDesign != null;
  drawHolePreview(canvas, col, design, () => {
    // Design image finished loading — redraw with the same try-on state
    drawHolePreview(canvas, previewColor(), previewDesign());
  });
  if (label) {
    const colorName = col.name || 'Hole';
    const designName = design ? design.name : 'Plain';
    label.textContent = tryingOn
      ? `Try on · ${colorName} + ${designName}`
      : `Your hole · ${colorName} + ${designName}`;
  }
}

function setTryOnPreview(colorId, designId) {
  _previewTryColor = colorId;
  _previewTryDesign = designId;
  if (_previewTryTimer) clearTimeout(_previewTryTimer);
  // Auto-clear try-on after a few seconds so the equipped look returns
  _previewTryTimer = setTimeout(() => {
    _previewTryColor = null;
    _previewTryDesign = null;
    _previewTryTimer = 0;
    updateHolePreview();
  }, 3500);
  updateHolePreview();
}

function clearTryOnPreview() {
  if (_previewTryTimer) clearTimeout(_previewTryTimer);
  _previewTryTimer = 0;
  _previewTryColor = null;
  _previewTryDesign = null;
}

function cosmeticCard(item, kind) {
  const owned = item.cost === 0 || ownsCosmetic(item.id);
  const equipped = kind === 'color' ? SAVE.color === item.id : SAVE.design === item.id;
  const card = document.createElement('button');
  card.className = 'card' + (equipped ? ' equipped' : '');
  let face;
  if (kind === 'color') {
    face = `<span class="swatch" style="background:${item.hex}"></span>`;
  } else if (item.img) {
    face = `<img src="${item.img}" class="card-img" alt="${item.name}" />`;
  } else {
    face = `<span class="big">${item.emoji}</span>`;
  }
  const state = equipped ? 'Equipped' : owned ? 'Tap to equip'
    : `<span class="price">${item.cost} 🪙</span>`;
  card.innerHTML = `${face}<div>${item.name}</div><div class="state">${state}</div>`;
  if (!owned && SAVE.gold < item.cost) card.classList.add('locked');

  // Instant live preview while browsing (before equip / even if locked).
  // Color try-on keeps the current design; design try-on keeps the current color.
  const tryThis = () => {
    if (kind === 'color') {
      setTryOnPreview(item.id, _previewTryDesign);
    } else {
      setTryOnPreview(_previewTryColor, item.id);
    }
  };
  // pointerdown fires before click — kids see the look immediately on touch
  card.addEventListener('pointerdown', tryThis);
  // Desktop hover also previews without equipping
  card.addEventListener('mouseenter', tryThis);

  card.onclick = () => {
    if (!owned) {
      if (SAVE.gold < item.cost) {
        // Can't buy — leave the try-on preview so she can still see it
        tryThis();
        return;
      }
      SAVE.gold -= item.cost;
      SAVE.owned.push(item.id);
    }
    if (kind === 'color') SAVE.color = item.id;
    else SAVE.design = SAVE.design === item.id ? null : item.id;  // tap again to unequip
    clearTryOnPreview();
    persistSave(); updateGold(); renderStore();
  };
  return card;
}

function renderStore() {
  updateGold();
  const checkin = document.getElementById('checkinBtn');
  const claimed = SAVE.lastCheckin === todayStr();
  checkin.textContent = claimed ? 'Checked in today ✓' : 'Daily check-in · +10 🪙';
  checkin.disabled = claimed;
  const colors = document.getElementById('colorGrid');
  colors.innerHTML = '';
  for (const c of HOLE_COLORS) colors.appendChild(cosmeticCard(c, 'color'));
  const designs = document.getElementById('designGrid');
  designs.innerHTML = '';
  for (const d of HOLE_DESIGNS) designs.appendChild(cosmeticCard(d, 'design'));
  updateHolePreview();
}

document.getElementById('checkinBtn').onclick = () => {
  if (SAVE.lastCheckin === todayStr()) return;
  SAVE.lastCheckin = todayStr();
  SAVE.gold += 10;
  persistSave(); renderStore();
};

// ---- Settings ----------------------------------------------------------------------
const shadowsChk = document.getElementById('shadowsChk');
shadowsChk.checked = SAVE.sunShadows;
shadowsChk.onchange = () => {
  SAVE.sunShadows = shadowsChk.checked;
  persistSave();
  if (typeof applyGfxSettings === 'function') applyGfxSettings();
};

const fpsChk = document.getElementById('fpsChk');
if (fpsChk) {
  fpsChk.checked = !!SAVE.showFps;
  fpsChk.onchange = () => {
    SAVE.showFps = fpsChk.checked;
    persistSave();
    if (typeof setFpsOverlay === 'function') setFpsOverlay(SAVE.showFps);
  };
}

const controlsSel = document.getElementById('controlsSel');
controlsSel.value = SAVE.controls;
controlsSel.onchange = () => {
  SAVE.controls = controlsSel.value;
  persistSave();
};
const gfxSel = document.getElementById('gfxSel');
gfxSel.value = SAVE.gfxQuality || 'auto';
gfxSel.onchange = () => {
  SAVE.gfxQuality = gfxSel.value;
  if (gfxSel.value === 'auto') SAVE.measuredTier = null;  // re-measure
  persistSave();
  location.reload();   // renderer settings are boot-time - rebuild
};
const debugChk = document.getElementById('debugChk');
const debugSection = document.getElementById('debugSection');
function syncDebugUi() {
  debugChk.checked = SAVE.debug;
  debugSection.classList.toggle('hidden', !SAVE.debug);
}
syncDebugUi();
debugChk.onchange = () => {
  SAVE.debug = debugChk.checked;
  persistSave();
  syncDebugUi();
};
// Debug helper: grant every color and design so they can be previewed in-game.
// "Reset all progress" below undoes it.
function unlockAllCosmetics() {
  for (const item of [...HOLE_COLORS, ...HOLE_DESIGNS])
    if (!SAVE.owned.includes(item.id)) SAVE.owned.push(item.id);
  persistSave();
  updateGold();
}

document.getElementById('unlockAllBtn').onclick = () => {
  unlockAllCosmetics();
  showTab('store');   // straight to the Store to try them on
};
document.getElementById('resetBtn').onclick = () => {
  if (!confirm('Reset gold, purchases, and settings?')) return;
  try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
  location.reload();
};

// ---- Level select -------------------------------------------------------------------
// One button per registered level; new level files show up automatically.
let selectedLevelId = null;
function buildLevelSelect() {
  const wrap = document.getElementById('levelSelect');
  wrap.innerHTML = '';
  // Random button
  const randomBtn = document.createElement('button');
  randomBtn.className = selectedLevelId === null ? 'active' : '';
  randomBtn.textContent = 'Random';
  randomBtn.onclick = () => { selectedLevelId = null; buildLevelSelect(); updatePlayTab(); };
  wrap.appendChild(randomBtn);
  // Level buttons
  for (const id in LEVELS) {
    const b = document.createElement('button');
    b.className = id === selectedLevelId ? 'active' : '';
    b.textContent = LEVELS[id].name;
    b.onclick = () => { selectedLevelId = id; buildLevelSelect(); updatePlayTab(); };
    wrap.appendChild(b);
  }
}
