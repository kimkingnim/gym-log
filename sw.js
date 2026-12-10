/* global PRECACHE */
importScripts('./precache.js');

const scope = self.registration.scope;
const cachePrefix = 'gym-log:' + scope + ':';
const cacheName = cachePrefix + PRECACHE.revision;
const assets = new Set(PRECACHE.files.map(file => new URL(file, scope).href));
const appEntry = new URL('index.html', scope).href;

self.addEventListener('install', event => {
  // A failed download leaves the previously installed version usable.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      await cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' })));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  const key = event.request.mode === 'navigate' && url.href === scope
    ? appEntry
    : url.href;
  if (!assets.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(key)) || fetch(event.request);
  })());
});
