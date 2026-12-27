// Offline copy of the whole app. `npm run stamp` rewrites the two lines below; a test checks they are current.
const VERSION = 'dda027ec99';
const FILES = {"./":"10f90cb50f","index.html":"10f90cb50f","manifest.webmanifest":"d31de5c55b","css/app.css":"79cb27d734","js/app.js":"58b83206e5","js/camera.js":"033c4e9669","js/colors.js":"e41d17c925","js/content.js":"e3221e75c8","js/finds.js":"caa8b051df","js/geo.js":"28036796f4","js/guide.js":"968c4088f4","js/map.js":"bf5f2ec31e","js/net.js":"12eabe8b6a","js/notebook.js":"bba8d6ea19","js/photos.js":"41f39e6362","js/pins.js":"9968be310d","js/plan.js":"987d340555","js/sheet.js":"717be2789b","js/store.js":"536b7c52de","js/sun.js":"f82eeda261","js/times.js":"95874d9535","js/update.js":"761ac78ec5","js/ways.js":"e07cddf2da","js/zip.js":"497ac3ba3e","vendor/maplibre-gl-worker.mjs":"e3fcb6ebf1","vendor/maplibre-gl.css":"f93fe18e5d","vendor/maplibre-gl.mjs":"f99eb3be85","data/about.json":"a950a41bd4","data/around.geojson":"ee70c6be96","data/contours.geojson":"24197cc4f1","data/dem.bin":"13d0ce8f3f","data/dem.json":"e8261cdca1","data/detail.geojson":"d553b8631f","data/junctions.json":"4c180b5cb1","data/paths.json":"905a02c580","data/pics.json":"37517e5f3d","data/places.geojson":"e229c51d04","data/rail.geojson":"f05adbfa2c","data/relief-small.webp":"1d9eef2dd6","data/relief-wide.webp":"91d4b7f113","data/relief.webp":"ad5b7bbe40","data/reserve.geojson":"3914b1500d","data/roads.geojson":"3045082908","data/route-lines.json":"4026f222b8","data/routes.json":"4f7d368fdf","data/stops.json":"59bd368e1c","data/times.json":"88fc456a5a","data/towns.geojson":"031724229f","data/tracks.geojson":"ac437ca6d3","data/water.geojson":"c3958c6c6b","icons/icon-180.png":"a30e4efe57","icons/icon-192.png":"2aae4123cb","icons/icon-512.png":"2347670111","js/version.js":"7c93b8f3f8"};
const NAME = 'siebengebirge-' + VERSION, LIST = 'files.json', mine = k => k.startsWith('siebengebirge-') && k !== NAME;
const sum = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 5).map(x => x.toString(16).padStart(2, '0')).join('');

/** Take over what has not changed from the copy that is here, and download the rest. Every file is checked, so a copy is never a mix of versions. */
async function install() {
  const cache = await caches.open(NAME), olds = [], todo = Object.entries(FILES); let done = 0;
  for (const k of (await caches.keys()).filter(mine)) { const c = await caches.open(k), l = await c.match(LIST); if (l) olds.push({ c, l: await l.json() }); }
  const get = async (f, h) => {
    if (await cache.match(f)) return; // from an attempt that was cut off
    for (const o of olds) if (o.l[f] === h) { const r = await o.c.match(f); if (r) return cache.put(f, r); }
    const r = await fetch(`${f}?v=${h}`, { cache: 'no-store' }), b = await r.arrayBuffer(); if (!r.ok || await sum(b) !== h) throw new Error(`${f} is not there yet`); // the next check tries again
    await cache.put(f, new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }));
  };
  const tell = async () => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ share: done / Object.keys(FILES).length }); };
  await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { await get(...todo.shift()); done++; tell(); } }));
  await cache.put(LIST, new Response(JSON.stringify(FILES))); await self.skipWaiting();
}
async function activate() {
  const olds = (await caches.keys()).filter(mine); let early = false; for (const k of olds) if (!await (await caches.open(k)).match(LIST)) early = true;
  await Promise.all(olds.map(k => caches.delete(k))); await self.clients.claim();
  // Versions before 27 December 2026 cannot tell that a new one is here, so they are reloaded once.
  if (early) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate?.(c.url)?.catch(() => {});
}
self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(activate()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || ['no-store', 'reload'].includes(e.request.cache) || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
});
