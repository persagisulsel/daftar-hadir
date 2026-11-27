/* Service worker: utamakan jaringan, pakai cache saat offline */
const CACHE = 'daftar-hadir-v8';
const FILES = ['./', 'index.html', 'admin.html', 'style.css', 'common.js', 'config.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'logo.png', 'templates/sertifikat.jpg', 'templates/piagam.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
