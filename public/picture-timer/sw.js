// Keeps a copy of the app on the phone so it opens with no internet.
// App files: the network first, so updates arrive by themselves. Sounds: the saved copy first; SND changes only when a sound does.
const NAME = 'picture-timer-3', SND = 'picture-timer-snd-9143e788';
const FILES = ['./', 'index.html', 'scenes.js', 'scenes2.js', 'sounds.js', 'app.js', 'font.woff2', 'awake.webm', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const SOUNDS = ["ambulance", "apple", "bamboo", "bells", "bicycle", "blueberry", "boat", "broccoli", "buns", "bus", "car", "cat", "corn", "cow", "crossing", "daruma", "digger", "dog", "dragon", "dragonboat", "duck", "elephant", "fast", "fire", "frog", "fuji", "garbage", "goat", "helicopter", "horse", "ice", "koi", "lake", "lanterns", "laugh", "lion", "mango", "monkey", "mountains", "neko", "night", "ocean", "onigiri", "ox", "pagoda", "panda", "penguin", "persimmon", "pig", "plane", "police", "popcorn", "rabbit", "ramen", "rat", "rooster", "snake", "steam", "sushi", "taiko", "tiger", "torii", "tram", "wall", "waterfall", "watermelon"].map(k => 'snd/' + k + '.mp3');
const save = async (name, files) => { const c = await caches.open(name), have = (await c.keys()).length >= files.length; if (!have || name === NAME) await c.addAll(files.map(f => new Request(f, { cache: 'reload' }))) };
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(Promise.all([save(NAME, FILES), save(SND, SOUNDS)])) });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('picture-timer-') && n !== NAME && n !== SND).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = e.request.url; if (e.request.method !== 'GET' || !u.startsWith(self.registration.scope) || u.includes('version.txt')) return;
  if (u.includes('/snd/')) { e.respondWith(caches.open(SND).then(async c => await c.match(u) || fetch(u))); return }
  e.respondWith(caches.open(NAME).then(async c => {
    const old = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(u, { cache: 'no-cache' }).then(r => { if (r.status === 200) c.put(e.request, r.clone()); return r });
    if (!old) return net;
    return Promise.race([net, new Promise(r => setTimeout(r, 2500, old))]).catch(() => old);
  }));
});
