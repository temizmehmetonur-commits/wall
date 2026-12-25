// Çevrimdışı çalışma: oyun dosyalarını önbelleğe alır. Dosya değişince SURUM'u artır.
const SURUM = 'kilim-v13';
const DOSYA = ['./', 'index.html', 'ayar.js', 'bolumler.js', 'motor.js', 'oyun.js', 'gizlilik.html', 'yazi/baloo-2-latin-600-normal.woff2', 'yazi/baloo-2-latin-800-normal.woff2', 'yazi/baloo-2-latin-ext-600-normal.woff2', 'yazi/baloo-2-latin-ext-800-normal.woff2', 'manifest.webmanifest', 'ikon-192.png', 'ikon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(SURUM).then((c) => c.addAll(DOSYA.map((f) => new Request(f, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((a) => a !== SURUM).map((a) => caches.delete(a)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; // skor sunucusu önbelleğe girmez
  if (e.request.url.endsWith('/ayar.js')) { // ayar önce ağdan: sonradan doldurulunca herkese hemen ulaşır
    e.respondWith(fetch(e.request).then((y) => { const k = y.clone(); caches.open(SURUM).then((c) => c.put(e.request, k)); return y; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((y) => {
    if (y.ok && new URL(e.request.url).origin === location.origin) { const k = y.clone(); caches.open(SURUM).then((c) => c.put(e.request, k)); }
    return y;
  }).catch(() => caches.match('index.html'))));
});
