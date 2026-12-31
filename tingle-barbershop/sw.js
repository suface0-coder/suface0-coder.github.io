// Tingle Barbershop — service worker (standalone / Microsoft Store PWA)
// Nothing is precached at install: the game is ~21 MB of audio and textures, so every file
// is cached on demand the first time the game actually loads it.
const CACHE = 'tingle-barbershop-v1';

self.addEventListener('install', e => { self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('tingle-barbershop-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const store = (req, res) => {
  // only clean, complete, same-origin answers are kept
  if (!res || !res.ok || res.status !== 200 || res.type !== 'basic') return res;
  const copy = res.clone();
  caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return; // audio streaming: let the browser fetch byte ranges itself

  // page loads: network first, cached page when offline
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => store(req, res))
        .catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
    );
    return;
  }

  // game files: serve from cache at once when we have them, refresh in the background;
  // otherwise fetch, cache on demand and return
  e.respondWith(
    caches.match(req).then(hit => {
      const refresh = fetch(req).then(res => store(req, res)).catch(() => null);
      if (hit) return hit;
      return refresh.then(res => res || new Response('', { status: 504, statusText: 'Offline' }));
    })
  );
});
