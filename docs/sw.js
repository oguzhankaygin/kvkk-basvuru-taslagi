const prefix = 'kvkk-basvuru-taslagi-';
const cacheName = `${prefix}v3`;
const required = [
  './', './index.html', './style.css', './app.js', './sw.js',
  './lib/petition.js', './lib/calendar.js', './lib/notice.js', './lib/claude.js', './lib/notice-file.js',
  './manifest.webmanifest', './ikon.svg',
];
// PNG dosyaları yayıma hazırlanırken eklenir.
const optional = ['./ikon-192.png', './ikon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(required.map(path => new Request(path, { cache: 'reload' })));
    await Promise.allSettled(optional.map(path => cache.add(new Request(path, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    let response;
    try {
      response = await fetch(request);
    } catch {
      const cache = await caches.open(cacheName);
      return await cache.match(request, { ignoreSearch: true }) || Response.error();
    }
    // Vendor modülü yoluna dönen HTML (yönlendirme, erişim portalı) önbellekteki geçerli modülün yerine yazılmaz.
    const htmlVendor = url.pathname.includes('/lib/vendor/') && (response.headers.get('content-type') ?? '').includes('text/html');
    if (response.ok && !htmlVendor) {
      try {
        const cache = await caches.open(cacheName);
        await cache.put(request, response.clone());
      } catch {
        // Depolama sınırı ağdan gelen geçerli yanıtı engellemez.
      }
    }
    return response;
  })());
});
