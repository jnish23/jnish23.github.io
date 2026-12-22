// Keeps a copy of the app on the phone so it opens with no internet. Uses the network first, so updates arrive by themselves.
const NAME = 'picture-timer-2';
const FILES = ['./', 'index.html', 'scenes.js', 'scenes2.js', 'sounds.js', 'sounds2.js', 'app.js', 'font.woff2', 'awake.webm', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))) });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('picture-timer-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope) || e.request.url.includes('version.txt')) return;
  e.respondWith(caches.open(NAME).then(async c => {
    const old = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.status === 200) c.put(e.request, r.clone()); return r });
    if (!old) return net;
    return Promise.race([net, new Promise(r => setTimeout(r, 2500, old))]).catch(() => old);
  }));
});
