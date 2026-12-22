/* Bagger-Simulator – Service Worker: erst Netz (immer aktuell), sonst Zwischenspeicher (offline spielbar) */
const CACHE = 'bagger-v3-k23';
const ASSETS = ['./', 'index.html', 'manifest.json', 'three.min.js', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/audio.js', 'js/flora.js', 'js/fx.js', 'js/gfx.js', 'js/input.js', 'js/machine-model.js', 'js/machine.js', 'js/main.js', 'js/missions.js', 'js/post.js', 'js/solid.js', 'js/terrain.js', 'js/truck.js', 'js/util.js', 'js/world.js',
  'tex/boden.webp', 'tex/boden_n.webp', 'tex/gras.webp', 'tex/gras_n.webp', 'tex/halme.webp', 'tex/kies.webp', 'tex/kies_n.webp', 'tex/laub.webp', 'tex/lose.webp', 'tex/lose_n.webp', 'tex/rinde.webp', 'tex/rinde_n.webp', 'tex/wand.webp', 'tex/wand_n.webp'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASSETS.map((a) => c.add(a).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)).catch(() => {}); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
