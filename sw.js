// Service worker: caches the whole game so it loads instantly and works
// offline once installed. Bump with GAME_VERSION in js/config.js (MAJOR.MINOR.PATCH).
const CACHE = 'voidrush-2.48.000';
const ASSETS = [
  './',
  './index.html',
  './classic2d.html',
  './css/style.css',
  './js/vendor/three.min.js',
  './js/vendor/GLTFLoader.js',
  './js/core.js',
  './js/config.js',
  './js/models.js',
  './js/paint.js',
  './js/engine.js',
  './js/props.js',
  './js/kit.js',
  './js/batch.js',
  './js/items/city-street.js',
  './js/items/city-homes.js',
  './js/items/city-big.js',
  './js/items/west.js',
  './js/items/west-big.js',
  './js/items/medieval.js',
  './js/items/medieval-b.js',
  './js/items/medieval-big.js',
  './js/items/island.js',
  './js/items/island-big.js',
  './js/items/winter.js',
  './js/items/winter-big.js',
  './js/traffic.js',
  './js/levels/plan-tools.js',
  './js/levels/city-plan.js',
  './js/levels/desert-plan.js',
  './js/levels/medieval-plan.js',
  './js/levels/island-plan.js',
  './js/levels/winter-plan.js',
  './js/spatial.js',
  './js/save.js',
  './js/cosmetics.js',
  './js/hole.js',
  './js/levels/city.js',
  './js/levels/city-test.js',
  './js/levels/island.js',
  './js/levels/winter.js',
  './js/levels/desert.js',
  './js/levels/medieval.js',
  './js/levels/sizelab.js',
  './js/input.js',
  './js/rules.js',
  './js/hud.js',
  './js/hub.js',
  './js/main.js',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './art/Black_Cat_Transparent.png',
  './art/fixed/black_white_cat.png',
  './art/fixed/fire.png',
  './art/fixed/ice.png',
  './art/fixed/lava.png',
  './art/fixed/lightening.png',
  './art/fixed/tornado.png',
  './art/fixed/black_hole.png',
  './art/fixed/dinosaure_green.png',
  './art/fixed/dog_one.png',
  './art/fixed/dog_blue_heeler_real.png',
  './art/fixed/whale_blue.png',
  './art/menu-bg.jpg',
  './art/icon-store.png',
  './art/icon-play.png',
  './art/icon-settings.png',
];

// Cache each URL individually so one missing/optional asset cannot abort
// the entire install (addAll is all-or-nothing and was blocking updates).
function precacheAll(cache) {
  return Promise.allSettled(
    ASSETS.map(url =>
      cache.add(url).catch(err => {
        console.warn('[sw] precache failed:', url, err);
      })));
}

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(precacheAll)
      .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && /^(voidrush-v?|hole-royale-v)\d/.test(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim()));
});

// Client can force activation of a waiting worker
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function sameOrigin(url) {
  try { return new URL(url).origin === self.location.origin; }
  catch (_) { return false; }
}

function networkFirst(request) {
  return fetch(request).then(res => {
    if (res.ok && sameOrigin(request.url)) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(request, copy));
    }
    return res;
  }).catch(() => caches.match(request, { ignoreSearch: request.mode === 'navigate' })
    .then(hit => hit || Response.error()));   // offline, ./?from=hub is still ./
}

function cacheFirst(request) {
  return caches.match(request).then(hit => hit ||
    fetch(request).then(res => {
      if (res.ok && sameOrigin(request.url)) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(request, copy));
      }
      return res;
    }));
}

// Game code + shell: network-first so updates apply without reinstall.
// Art/models/vendor: cache-first for offline/speed.
function isShellOrCode(url) {
  const path = new URL(url).pathname;
  if (path.endsWith('/sw.js')) return true;
  if (path.endsWith('.html') || path.endsWith('/')) return true;
  if (path.includes('/css/')) return true;
  if (path.includes('/js/') && !path.includes('/js/vendor/')) return true;
  if (path.endsWith('manifest.webmanifest')) return true;
  return false;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  if (e.request.mode === 'navigate' || isShellOrCode(e.request.url)) {
    e.respondWith(networkFirst(e.request));
    return;
  }

  e.respondWith(cacheFirst(e.request));
});
