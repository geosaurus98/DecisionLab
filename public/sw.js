/*
 * DecisionLab service worker: offline access to the app shell.
 * - Navigations: network first, falling back to the cached shell when offline.
 * - Same-origin static assets: cache first (filenames are content-hashed by Vite).
 * The worker never caches or transmits financial data; that lives only in IndexedDB.
 */
// Replaced at build time (see the `precacheServiceWorker` plugin in vite.config.ts) with a
// build id and the list of every built asset, so the whole app works offline after the
// first visit — even the files loaded before this worker took control.
const BUILD = '__DECISIONLAB_BUILD__';
const PRECACHE = [/* __DECISIONLAB_PRECACHE__ */];
const CACHE = `decisionlab-${BUILD}`;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './theme-init.js'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([...SHELL, ...PRECACHE])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && (url.pathname.includes('/assets/') || SHELL.some((s) => url.pathname.endsWith(s.slice(1))))) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
