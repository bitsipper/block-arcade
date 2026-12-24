// Keeps the whole arcade on the device. Bump V whenever any file changes.
const V = 'block-arcade-3';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'fonts/dela.woff2', 'fonts/figtree.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/main.js', 'js/icons.js', 'js/worker.js',
  'js/core/rng.js', 'js/core/sort.js', 'js/core/slide.js', 'js/core/fit.js', 'js/core/jobs.js', 'js/core/store.js', 'js/core/cloud.js', 'js/core/economy.js', 'js/core/audio.js',
  'js/games/stage.js', 'js/games/sortview.js', 'js/games/slideview.js', 'js/games/fitview.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('block-arcade-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)).catch(() => caches.match('index.html')));
});
