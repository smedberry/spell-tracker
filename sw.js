// Keeps the whole app, spell list and rules text on the device. Change VERSION on every release.
const VERSION = 'v16', CACHE = 'spellbook-' + VERSION;
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'rules.js', 'manifest.webmanifest', 'OGL.txt', 'data/spells.json', 'data/tables.json', 'data/rules.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('spellbook-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
