/*
 * Hybro – Service Worker (written for this app, no library).
 *
 * Makes the app work without internet:
 * - install:  stores every file of this version in its own cache,
 * - activate: deletes caches of older versions,
 * - fetch:    answers from the cache first, the network is only a fallback.
 *
 * A new version waits until the athlete taps "Aktualisieren" (message SKIP_WAITING),
 * so the app never reloads by itself in the middle of a training.
 *
 * __SW_VERSION__ and __SW_FILES__ are filled in by scripts/build-sw.mjs after the build.
 * Training data is NOT stored here – it lives in IndexedDB and never leaves the device.
 */

const VERSION = "d62003fd5c86";
/** Paths relative to the app folder, e.g. "index.html", "assets/index-1a2b3c.js". */
const FILES = [
  "assets/Inter-Bold-DRBlucKu.woff",
  "assets/Inter-Medium-C3aOTC4Q.woff",
  "assets/Inter-Regular-BPGYdvbH.woff",
  "assets/Inter-SemiBold-ZFXyJr-E.woff",
  "assets/InterDisplay-ExtraBold-CPSnWYq8.woff",
  "assets/index-CoZnObX4.js",
  "assets/index-DbDJWWBj.css",
  "assets/vendor-CKRoDkxG.js",
  "hybro-apple-touch-icon.png",
  "hybro-icon-192.png",
  "hybro-icon-512.png",
  "hybro-icon-maskable-512.png",
  "hybro-icon.svg",
  "index.html",
  "licenses.txt",
  "manifest.webmanifest"
];
const CACHE_PREFIX = 'hybrid-athlete-';
const CACHE = CACHE_PREFIX + VERSION;

function scoped(path) {
  return new URL(path, self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // cache: 'reload' skips the browser's HTTP cache, so exactly this version is stored.
      await cache.addAll(FILES.map((path) => new Request(scoped(path), { cache: 'reload' })));
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Only our own files. (The app does not load anything from other servers anyway.)
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // Every page of the app is the same index.html (pages are behind the #).
      const key = request.mode === 'navigate' ? scoped('index.html') : request;
      // ignoreVary: servers may answer "Vary: Origin"; the module script is requested with an
      // Origin header (crossorigin), the stored copy without – the file is the same anyway.
      const cached = await cache.match(key, { ignoreSearch: request.mode === 'navigate', ignoreVary: true });
      if (cached) return cached;
      return fetch(request);
    })(),
  );
});
