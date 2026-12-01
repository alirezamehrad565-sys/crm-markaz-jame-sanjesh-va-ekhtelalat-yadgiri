const VERSION = 'v1.27.113';
const CACHE = `shell-${VERSION}`;
const IMMUTABLE = ['/assets/img/', '/assets/fonts/', '/assets/help/'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(['/manifest.webmanifest']))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function put(cacheName, req, res) {
  if (res && res.ok) {
    const copy = res.clone();
    caches.open(cacheName).then((c) => c.put(req, copy));
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/downloads/')) return;

  if (IMMUTABLE.some((p) => url.pathname.startsWith(p))) {
    e.respondWith(
      caches.match(req).then((hit) =>
        hit || fetch(req).then((res) => put(CACHE, req, res))
      )
    );
    return;
  }

  if (url.pathname === '/favicon.png' || url.pathname === '/favicon.svg' || url.pathname === '/manifest.webmanifest') {
    e.respondWith(
      fetch(req)
        .then((res) => put(CACHE, req, res))
        .catch(() => caches.match(req))
    );
    return;
  }

  if (url.pathname.startsWith('/assets/js/') || url.pathname.startsWith('/assets/css/') || url.pathname.startsWith('/assets/dist/')) {
    e.respondWith(
      fetch(req)
        .then((res) => put(CACHE, req, res))
        .catch(() => caches.match(req))
    );
    return;
  }

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => put(CACHE, req, res))
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match('/'))
        )
    );
  }
});
