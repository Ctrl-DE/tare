// TaréParts service worker: makes the site installable and lets it open on a weak or no connection.
// The page itself is always fetched fresh when online (so updates show at once); the saved copy is
// used only when the network fails. Database calls (Supabase) are never stored.
const VERSION = 'tareparts-2026-12-24-i';
const SHELL = [
  './', './manifest.webmanifest', './icons/icon-192.png',
  './fonts/roboto-latin.woff2', './fonts/barlow-condensed-900-latin.woff2', './fonts/barlow-condensed-700-latin.woff2',
  './fonts/knewave-latin.woff2'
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

  // Share links (/l/<id>, /p/<id>) are small preview pages from the server: never store them
  if (url.origin === self.location.origin && /^\/(l|p)\//.test(url.pathname)) return;

  // The page: network first, saved copy if offline. Only the app page itself is saved.
  if (req.mode === 'navigate') {
    const isApp = url.origin === self.location.origin && /\/(index\.html)?$/.test(url.pathname);
    e.respondWith(fetch(req).then(res => {
      if (res.ok && isApp) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./', copy)); }
      return res;
    }).catch(() => caches.match('./', { ignoreSearch: true })));
    return;
  }

  // Fonts, icons, the map library, photos of our own, and the pinned Supabase library: saved copy first
  const sameStatic = url.origin === self.location.origin && /\/(fonts|icons|img|vendor)\//.test(url.pathname);
  const pinnedLib = url.hostname === 'cdn.jsdelivr.net' && /@\d+\.\d+\.\d+/.test(url.pathname);
  if (sameStatic || pinnedLib) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
