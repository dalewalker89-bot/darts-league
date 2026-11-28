/* Murrayfield Wanderers Darts League service worker.
 * Pages and assets: serve the cached copy at once, refresh it in the background
 * (so a new deploy shows up on the next open). config.js is network-first so a
 * changed server address is never stuck behind a stale copy. Server calls (POST)
 * are never touched. Bump VERSION on every deploy that changes files. */
const VERSION = 'darts-v6';
const SHELL_CACHE = VERSION + '-shell';
const RUNTIME_CACHE = VERSION + '-runtime';
const SHELL = [
  './', 'index.html', 'app.html', 'admin.html', 'dashboard.html',
  'config.js', 'css/fonts.css',
  'fonts/barlow-latin-300-normal.woff2', 'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-500-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-latin-700-normal.woff2',
  'fonts/barlow-condensed-latin-400-normal.woff2', 'fonts/barlow-condensed-latin-500-normal.woff2', 'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-800-normal.woff2', 'fonts/barlow-condensed-latin-900-normal.woff2', 'js/gas-bridge.js', 'js/pwa.js', 'manifest.webmanifest',
  'icons/favicon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
];
const RUNTIME_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'flagcdn.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function staleWhileRevalidate(req, cacheName) {
  return caches.open(cacheName).then((cache) =>
    cache.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
}

function networkFirst(req, cacheName) {
  return caches.open(cacheName).then((cache) =>
    fetch(req).then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => cache.match(req, { ignoreSearch: true }))
  );
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/config.js')) { e.respondWith(networkFirst(req, SHELL_CACHE)); return; }
    e.respondWith(staleWhileRevalidate(req, SHELL_CACHE));
    return;
  }
  if (RUNTIME_HOSTS.indexOf(url.hostname) !== -1) {
    e.respondWith(staleWhileRevalidate(req, RUNTIME_CACHE));
  }
  // anything else (Apps Script, googleusercontent) goes straight to the network
});
