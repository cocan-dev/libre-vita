// LibreVita service worker: makes the app work offline and lets YOU decide when to update.
importScripts('version.js');
const CACHE = 'librevita-' + self.APP_VERSION;
const FILES = [
  './', 'index.html', 'version.js', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/util.js', 'js/data.js', 'js/engine.js', 'js/crypto.js', 'js/db.js', 'js/store.js',
  'js/theme.js', 'js/insights.js', 'js/updater.js',
  'js/ui/kit.js', 'js/ui/uistate.js', 'js/ui/actions.js', 'js/ui/today.js', 'js/ui/workout.js', 'js/ui/train.js',
  'js/ui/body.js', 'js/ui/library.js', 'js/ui/history.js', 'js/ui/settings.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
];

// No skipWaiting here: a new version waits until the person taps Update.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('librevita-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'SKIP_WAITING') self.skipWaiting();
  if (m.type === 'GET_VERSION' && e.ports && e.ports[0]) e.ports[0].postMessage({ version: self.APP_VERSION });
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(req); }
    catch (err) {
      if (req.mode === 'navigate') { const idx = await caches.match('index.html'); if (idx) return idx; }
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});
