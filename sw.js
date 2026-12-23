// TaréParts service worker: makes the site installable and lets it open on a weak or no connection.
// The page itself is always fetched fresh when online (so updates show at once); the saved copy is
// used only when the network fails. Database calls (Supabase) are never stored.
const VERSION = 'tareparts-2026-12-23';
const SHELL = [
  './', './manifest.webmanifest', './icons/icon-192.png',
  './fonts/roboto-latin.woff2', './fonts/barlow-condensed-900-latin.woff2', './fonts/barlow-condensed-700-latin.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co')) return; // live data only, never stored

  // The page: network first, saved copy if offline
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./', copy)); }
      return res;
    }).catch(() => caches.match('./', { ignoreSearch: true })));
    return;
  }

  // Fonts, icons, photos of our own, and the pinned Supabase library: saved copy first
  const sameStatic = url.origin === self.location.origin && /\/(fonts|icons|img)\//.test(url.pathname);
  const pinnedLib = url.hostname === 'cdn.jsdelivr.net' && /@\d+\.\d+\.\d+/.test(url.pathname);
  if (sameStatic || pinnedLib) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
