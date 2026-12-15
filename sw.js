/* MY FINANCE service worker: menyimpan tampilan aplikasi agar cepat dibuka.
   Data keuangan TIDAK disimpan di sini; selalu diambil dari server (Apps Script). */
const VERSION = 'b9c8ebe7a3';
const CACHE = 'mf-shell-' + VERSION;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
const CDN = 'https://cdn.jsdelivr.net/';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('mf-') && k !== CACHE && k !== 'mf-cdn').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return; // panggilan ke server (POST) tidak pernah di-cache
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    // Tampilan terbaru bila online (maks. 4 detik), versi tersimpan bila offline/lambat.
    e.respondWith((async () => {
      const cached = await caches.match('index.html');
      const net = fetch(req).then(res => { if (res.ok) caches.open(CACHE).then(c => c.put('index.html', res.clone())); return res; });
      if (!cached) return net;
      const timeout = new Promise(r => setTimeout(() => r(cached), 4000));
      return Promise.race([net.catch(() => cached), timeout]);
    })());
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
    return;
  }
  if (req.url.startsWith(CDN)) {
    // Pustaka impor Excel: pakai salinan tersimpan, perbarui di belakang layar.
    e.respondWith(caches.open('mf-cdn').then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
