/* MINA dashboard service worker — network-first for everything, cache is the fallback.
   Bump CACHE on every release so installed copies pick the new shell up. */
const CACHE = 'mina-v2';
const SHELL = [
  './',
  './index.html',
  './app.js',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './data.bin',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req);
        if (hit) {
          const h = new Headers(hit.headers);
          h.set('x-mina-cache', '1');
          return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers: h });
        }
        const shell = await caches.match('./index.html');
        if (shell) { const h = new Headers(shell.headers); h.set('x-mina-cache', '1'); return new Response(shell.body, { status: 200, headers: h }); }
        return Response.error();
      })
  );
});
