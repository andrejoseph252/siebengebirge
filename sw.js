// Offline copy of the whole app. `npm run stamp` rewrites the two lines below; a test checks they are current.
const VERSION = '6d1a2a47d1';
const FILES = ["./","index.html","manifest.webmanifest","css/app.css","js/app.js","js/colors.js","js/content.js","js/geo.js","js/map.js","js/net.js","js/plan.js","js/sheet.js","js/store.js","js/sun.js","js/times.js","vendor/maplibre-gl-worker.mjs","vendor/maplibre-gl.css","vendor/maplibre-gl.mjs","data/around.geojson","data/contours.geojson","data/dem.bin","data/dem.json","data/detail.geojson","data/paths.json","data/places.geojson","data/relief-small.webp","data/relief-wide.webp","data/relief.webp","data/reserve.geojson","data/roads.geojson","data/route-lines.json","data/routes.json","data/stops.json","data/times.json","data/towns.geojson","data/tracks.geojson","data/water.geojson","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png"];
const NAME = 'siebengebirge-' + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('siebengebirge-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
});
