const cacheName = 'aggieroute-v1';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const shell = await fetch('./', { cache: 'reload' });
    if (!shell.ok) throw new Error('App shell unavailable');
    const html = await shell.clone().text();
    const assets = Array.from(html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g), match => match[1]);
    await cache.addAll([...assets, './manifest.webmanifest', './icon-192.png', './icon-512.png']);
    await cache.put('./', shell);
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('aggieroute-') && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match('./')) ?? Response.error()));
    return;
  }
  event.respondWith(caches.match(request).then(response => response ?? fetch(request)));
});
