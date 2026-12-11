const CACHE_PREFIX = 'baraem-noor-iphone-web-';
const CACHE_NAME = CACHE_PREFIX + '1';
const SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./pwa.js",
  "./manifest.webmanifest",
  "./fonts/amiri_quran.ttf",
  "./fonts/baloo_400.ttf",
  "./fonts/baloo_700.ttf",
  "./fonts/baloo_800.ttf",
  "./img/1f319.png",
  "./img/1f31e.png",
  "./img/1f31f.png",
  "./img/1f331.png",
  "./img/1f389.png",
  "./img/1f442.png",
  "./img/1f49b.png",
  "./img/1f4d6.png",
  "./img/1f4d8.png",
  "./img/1f501.png",
  "./img/1f524.png",
  "./img/1f54c.png",
  "./img/25b6.png",
  "./img/2601.png",
  "./img/2699.png",
  "./img/2705.png",
  "./img/2b05.png",
  "./img/2b50.png",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./data/surahs.js",
  "./licenses/amiri.txt",
  "./licenses/baloo.txt",
  "./licenses/tanzil.txt",
  "./licenses/twemoji.txt"
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match('./index.html')).then(response => response || fetch(request)));
  } else if (SHELL.some(path => new URL(path, self.registration.scope).href === url.href)) {
    event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(request)).then(response => response || fetch(request)));
  }
});
