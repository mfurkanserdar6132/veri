// Uygulamanın internet yokken de açılmasını sağlar.
// İnternet varsa her zaman sunucudaki güncel sayfa açılır; yoksa telefondaki son kopya kullanılır.
// Yalnızca uygulama sayfasını ve yazı tiplerini saklar. Kayıtlara, fotoğraflara ve Supabase isteklerine dokunmaz.
const CACHE = 'eksik-takip-sayfa-v1';
const PAGE = self.registration.scope;

const savePage = async () => {
  const res = await fetch(PAGE, { cache: 'no-cache' });
  if (res.ok) await (await caches.open(CACHE)).put(PAGE, res.clone());
  return res;
};

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(savePage().catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  if (e.request.mode === 'navigate' && (url.origin + url.pathname).replace(/index\.html$/, '') === PAGE) {
    e.respondWith((async () => {
      const saved = await caches.match(PAGE);
      const fresh = savePage();
      fresh.catch(() => {});
      e.waitUntil(fresh.catch(() => {}));
      if (!saved) return fresh;
      // Bağlantı çok zayıfsa 6 saniyeden fazla beklenmez, son kopya açılır
      const wait = new Promise((ok) => setTimeout(() => ok(saved), 6000));
      return Promise.race([fresh.then((r) => (r.ok ? r : saved)).catch(() => saved), wait]);
    })());
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE), hit = await cache.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone());
      return res;
    })());
  }
});
