// Puts the pretend match of hud.html into the state named in the address.
{
  const names = ['You', '404notfound', 'xX_Reaper', 'pixelpete', 'DustBunny', 'mossy'];
  const colors = HOLE_COLORS.map(c => c.hex);
  const place = clamp(+(q.get('rank') || (state === 'win' ? 1 : 5)), 1, 6);
  holes = names.map((name, i) => {
    const h = { name, isPlayer: i === 0, trueR: 58 - 9 * i, x: 0, z: 0, tag: { style: { color: colors[i] } } };
    h.trueR = i === 0 ? 58 - 9 * (place - 1) + 4 : h.trueR + (i <= place - 1 ? 9 : 0);
    h.r = h.trueR; h.x = i * 90; h.z = i * -40;
    return h;
  });
  player = holes[0]; player.x = 0; player.z = 0;
  if (state === 'danger') {            // only the biggest one is near, on the asked side
    const t = (+(q.get('from') || 0)) * Math.PI / 180;
    holes.forEach((h, i) => { if (i) { h.x = i === 1 ? Math.cos(t) * 130 : 900; h.z = i === 1 ? Math.sin(t) * 130 : 900; } });
  }
  currentLevel = { noEat: false, progressLabel: 'City devoured' };
  matchTime = MATCH_TIME;
  timeLeft = state === 'last' ? 8.4 : state === 'danger' ? 24 : 96;
  running = true;
  overlay.classList.add('hidden');
  document.getElementById('pauseBtn').classList.remove('hidden');
  updateGold(); updateLevelInfo(); updatePlayTab();
  document.getElementById('versionTag').textContent = 'VoidRush ' + GAME_VERSION_LABEL;
  updateHud(true);
  lastLevel = 1;                       // show the size-up text too
  if (state === 'max') player.trueR = 110;
  updateHud(true);
  const freeze = el => { el.style.animation = 'none'; el.style.opacity = 1; };
  flashText(document.getElementById('levelUp'), 'Size ' + sizeLevel(player.trueR), '');
  if (state !== 'last') announceMeal({ name: 'stadium', r: 57 }); else showNotice('30 seconds left', 2);
  freeze(document.getElementById('levelUp')); freeze(document.getElementById('notice'));
  document.getElementById('popups').innerHTML =
    '<div class="popup" style="transform:translate(50vw,42vh)"><b class="big" style="animation:none;transform:translate(-50%,-50%)">+57</b></div>';
  const menu = tab => { overlay.classList.remove('hidden'); showTab(tab); };
  if (state === 'results' || state === 'win' || state === 'swallowed') {
    showResults({ rank: place, reward: 42, levelUp: place <= 3, alive: holes, eaten: state === 'swallowed',
      size: sizeLevel(player.trueR), devoured: 83 });
    menu('play');
  }
  if (state === 'pause') pauseMenu.classList.remove('hidden');
  if (state === 'menu' || state === 'nogl') menu('play');
  if (state === 'nogl') {
    document.getElementById('noGl').classList.remove('hidden');
    for (const id of ['startBtn', 'playText']) document.getElementById(id).classList.add('hidden');
  }
  if (state === 'store' || state === 'settings') menu(state);
}
