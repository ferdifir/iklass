const CACHE_PREFIX = 'ruang-kelas-';
const CACHE_NAME = `${CACHE_PREFIX}v2`;
const APP_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);

    // Vite emits hashed build assets here so the first offline launch has the
    // same app code as the online install, without caching classroom sessions.
    try {
      const response = await fetch('/.vite/manifest.json', { cache: 'no-store' });
      if (response.ok) {
        const manifest = await response.json();
        const assets = new Set();
        for (const entry of Object.values(manifest)) {
          if (entry.file) assets.add(`/${entry.file}`);
          for (const file of [...(entry.css || []), ...(entry.assets || [])]) assets.add(`/${file}`);
        }
        await Promise.allSettled([...assets].map(url => cache.add(url)));
      }
    } catch {
      // The app shell remains available even if an optional asset can't cache.
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.headers.has('range') || url.origin !== self.location.origin || url.pathname === '/ws') return;

  if (url.pathname === '/api/lessons') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch {
        return await cache.match(request) || Response.json([], { headers: { 'content-type': 'application/json' } });
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/api/') || url.pathname.includes('/presentation.pdf')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) (await caches.open(CACHE_NAME)).put('/', response.clone());
        return response;
      } catch {
        return await caches.match('/') || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) (await caches.open(CACHE_NAME)).put(request, response.clone());
    return response;
  })());
});
