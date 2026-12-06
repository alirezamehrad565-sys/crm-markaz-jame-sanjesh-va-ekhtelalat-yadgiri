// Network-first service worker: always fresh online, still playable offline.
// Only this site's own files are cached; requests to other origins (e.g. analytics) pass through untouched.
// Leaderboard API calls (api/…) are never cached: they must always be live.
// v2: drops copies of the home page that older versions could store under the name of a missing file.
// v3: زبان‌های غیرفارسی حذف شدند؛ نام کش یک پله می‌رود تا نسخه‌های کش‌شدهٔ chunkهای حذف‌شده در activate پاک شوند.
const CACHE = 'synapse-dojo-v3';
const API = new URL('api/', self.registration.scope).href;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin || e.request.url.startsWith(API)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(e.request);
        // Only real files are cached: never an error page, nor HTML returned for a script or style.
        const html = (res.headers.get('content-type') ?? '').includes('text/html');
        if (res.ok && !(html && ['script', 'style'].includes(e.request.destination))) cache.put(e.request, res.clone());
        return res;
      } catch {
        const hit = await cache.match(e.request);
        if (hit) return hit;
        throw new Error('offline and not cached');
      }
    })(),
  );
});
