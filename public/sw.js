// Minimal service worker: network-first with an offline cache fallback (makes the game installable as a PWA).
const CACHE = 'bts-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)).catch(() => { }); return r; })
      .catch(() => caches.match(e.request))
  );
});
