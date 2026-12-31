// The way back to Arcade Hub, shown only to players who came from there. The
// hub opens games with ?from=hub, and its installed app has no back button.

const HUB_URL = 'https://jmitchell238.github.io/arcade-hub/';
const HUB_KEY = 'voidrush:from-hub';   // for this visit; survives the game's own reloads

/** Did this visit start from the hub? `stored` is what HUB_KEY holds. */
function cameFromHub(referrer, search, stored) {
  return stored === '1' ||
    new URLSearchParams(search || '').get('from') === 'hub' ||
    (referrer || '').startsWith(HUB_URL);
}

if (typeof document !== 'undefined') {
  let stored = null;
  try { stored = sessionStorage.getItem(HUB_KEY); } catch (_) { /* storage blocked */ }
  if (cameFromHub(document.referrer, location.search, stored)) {
    try { sessionStorage.setItem(HUB_KEY, '1'); } catch (_) { /* storage blocked */ }
    const menuBtn = document.getElementById('hubBtn');
    const pauseBtn = document.getElementById('hubPauseBtn');
    const go = () => { location.href = HUB_URL; };
    menuBtn.classList.remove('hidden');
    menuBtn.onclick = go;
    pauseBtn.classList.remove('hidden');
    pauseBtn.onclick = () => {
      if (confirm('Are you sure? Progress will be lost!')) go();
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { cameFromHub, HUB_URL, HUB_KEY };
}
