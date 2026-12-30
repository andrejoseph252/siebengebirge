// Offline copy of the whole app. `npm run stamp` rewrites the two lines below; a test checks they are current.
const VERSION = 'fcc7da6ecf';
const FILES = {"./":"7578be3e5a","index.html":"7578be3e5a","manifest.webmanifest":"5322fe98d2","css/app.css":"763fe2d7a8","js/app.js":"3edbc7c2d4","js/bare.js":"b39f58b4fa","js/camera.js":"033c4e9669","js/colors.js":"e41d17c925","js/content.js":"5682282733","js/finds.js":"96a0141b1a","js/flight.js":"671ee2ffd5","js/fly.js":"edab48d227","js/geo.js":"b8bcdaf175","js/glow.js":"087d3a2bea","js/ground.js":"f12f9797dc","js/guide.js":"4c2863f20a","js/light.js":"19be4bda13","js/map.js":"085b99f119","js/near.js":"06593dc23d","js/net.js":"4c5aad8ab4","js/notebook.js":"fe9201b183","js/photos.js":"41f39e6362","js/pins.js":"31e0457898","js/plan.js":"35e200569d","js/problems.js":"b88d427796","js/reach.js":"5053c666fb","js/refs.js":"3945545c89","js/scrub.js":"4fd519a396","js/section.js":"11df643026","js/sheet.js":"2448f6fc29","js/site.js":"3a08b6bfd5","js/sky.js":"3d1a8d63e8","js/store.js":"9c8b0eaaf8","js/sun.js":"7e266cea4b","js/tiles.js":"cfb77606e6","js/times.js":"309bdfb728","js/update.js":"20149a8af5","js/ways.js":"e07cddf2da","js/zip.js":"497ac3ba3e","vendor/maplibre-gl-worker.mjs":"e3fcb6ebf1","vendor/maplibre-gl.mjs":"f99eb3be85","data/about.json":"fddd382e94","data/bare.json":"246321e0e4","data/dem.bin":"4b16b454b2","data/dem.json":"e8261cdca1","data/far.tiles":"2e8c119bd5","data/forest.geojson":"757a3dcc2b","data/hills-marks.bin":"1aafe8fb5b","data/hills-near-h.webp":"9271c80d47","data/hills-near.webp":"cab1d96fa1","data/hills-peak-h.webp":"2517551f9f","data/hills-peak.webp":"66397e2c15","data/hills-wide-h.webp":"5c0ab7ecab","data/hills-wide.webp":"28cc452ac0","data/junctions.json":"4c180b5cb1","data/near.tiles":"c8a5319772","data/paths.json":"905a02c580","data/pics.json":"d8f80e3295","data/places.geojson":"e229c51d04","data/relief-small.webp":"1d9eef2dd6","data/relief-wide.webp":"b6b0602709","data/relief.webp":"25912dd0d9","data/rock.geojson":"fda50fcfbb","data/rock.webp":"2b8b7e1993","data/route-lines.json":"4026f222b8","data/routes.json":"4f7d368fdf","data/shade.webp":"959f2bb0a2","data/sightings.json":"8c9cf7751c","data/stops.json":"59bd368e1c","data/streets.json":"27bd6b0b37","data/times.json":"88fc456a5a","data/traces.json":"e07516f77f","icons/icon-180.png":"163dd9249f","icons/icon-192.png":"038cbf8f70","icons/icon-512.png":"cef5f8bf7a","icons/look-bare.webp":"ecd3548e88","icons/look-forest.webp":"c6bf9d5c89","icons/look-plain.webp":"ead185a25b","icons/look-rock.webp":"347266e666","icons/range.webp":"ddcb7681ba","pics/bahn-1-s.webp":"56cd8d3e83","pics/bahn-1.webp":"c619c0d6be","pics/bahn-2-s.webp":"9a0c1ed2e7","pics/bahn-2.webp":"b134265c70","pics/breiberg-1-s.webp":"0501ac9b36","pics/breiberg-1.webp":"e1fe383bb5","pics/drachenburg-1-s.webp":"292be920fa","pics/drachenburg-1.webp":"6423706563","pics/drachenburg-2-s.webp":"418a0eef86","pics/drachenburg-2.webp":"77d5d4728d","pics/drachenburg-3-s.webp":"5ef051f324","pics/drachenburg-3.webp":"5c8e104888","pics/drachenfels-1-s.webp":"89064c037b","pics/drachenfels-1.webp":"bb37c3c434","pics/drachenfels-2-s.webp":"c9f49285f2","pics/drachenfels-2.webp":"558c9bcfa2","pics/drachenfels-3-s.webp":"8d203a1b9d","pics/drachenfels-3.webp":"1458675bdf","pics/geisberg-1-s.webp":"921bd03cbb","pics/geisberg-1.webp":"7c27f2cc25","pics/heister-1-s.webp":"809d06e6ab","pics/heister-1.webp":"676cbabfbe","pics/heister-2-s.webp":"5d1d4a6428","pics/heister-2.webp":"4545c493e9","pics/jungfern-1-s.webp":"3a76ae1ce1","pics/jungfern-1.webp":"9a944e5c20","pics/leyberg-1-s.webp":"f1cf32c7a0","pics/leyberg-1.webp":"401e9cfc59","pics/loewenburg-1-s.webp":"1bd767a79a","pics/loewenburg-1.webp":"cd20fd5b2c","pics/loewenburg-2-s.webp":"046a50e1cb","pics/loewenburg-2.webp":"a0d0d579cf","pics/loewenburg-3-s.webp":"7020494abe","pics/loewenburg-3.webp":"7df4e6f1fb","pics/milch-1-s.webp":"60d9feb32f","pics/milch-1.webp":"a11d606d0d","pics/nacht-1-s.webp":"2d089e76ee","pics/nacht-1.webp":"4514f01dff","pics/nibel-1-s.webp":"5caff31470","pics/nibel-1.webp":"53ac15ca6d","pics/nonnenstromberg-1-s.webp":"b033c730af","pics/nonnenstromberg-1.webp":"98b316a403","pics/oelberg-1-s.webp":"fbddfeee7f","pics/oelberg-1.webp":"7d4fe5cf46","pics/oelberg-2-s.webp":"257049fd0d","pics/oelberg-2.webp":"2aaa0825ff","pics/oelberg-3-s.webp":"79b270ceee","pics/oelberg-3.webp":"1d9979cb87","pics/petersberg-1-s.webp":"f06d57cf45","pics/petersberg-1.webp":"0dc2eba05a","pics/stenzelberg-1-s.webp":"00f55a04d2","pics/stenzelberg-1.webp":"629182475e","pics/stenzelberg-2-s.webp":"c45d61023d","pics/stenzelberg-2.webp":"2088eb5e36","pics/weilberg-1-s.webp":"d4f2cea672","pics/weilberg-1.webp":"23d329d9ed","pics/wolkenburg-1-s.webp":"39bbb482c7","pics/wolkenburg-1.webp":"37cedaf608","js/version.js":"a4123963cd"};
const NAME = 'siebengebirge-' + VERSION, LIST = 'files.json', mine = k => k.startsWith('siebengebirge-') && k !== NAME;
const sum = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 5).map(x => x.toString(16).padStart(2, '0')).join('');

/** Take over what has not changed from the copy that is here, and download the rest. Every file is checked, so a copy is never a mix of versions. */
async function install() {
  const cache = await caches.open(NAME), olds = [], todo = Object.entries(FILES); let done = 0;
  for (const k of (await caches.keys()).filter(mine)) { const c = await caches.open(k), l = await c.match(LIST); if (l) olds.push({ c, l: await l.json() }); }
  const get = async (f, h) => {
    if (await cache.match(f)) return; // from an attempt that was cut off
    for (const o of olds) if (o.l[f] === h) { const r = await o.c.match(f); if (r) return cache.put(f, r); }
    // On the first visit the page has just fetched much of this, so look there before downloading it a second time.
    let r = await fetch(f, { cache: 'force-cache' }).catch(() => null), b = r?.ok && await r.arrayBuffer();
    if (!b || await sum(b) !== h) { r = await fetch(`${f}?v=${h}`, { cache: 'no-store' }); b = await r.arrayBuffer(); if (!r.ok || await sum(b) !== h) throw new Error(`${f} is not there yet`); } // the next check tries again
    await cache.put(f, new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }));
  };
  const tell = async () => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ share: done / Object.keys(FILES).length }); };
  await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { await get(...todo.shift()); done++; tell(); } }));
  await cache.put(LIST, new Response(JSON.stringify(FILES))); await self.skipWaiting();
}
/** The copy before this one stays for now. A page that is just starting may still be served by the old worker, and without its copy it
    would get some files from the net and some from the browser's store: new screens with old data, as on 30 December 2026. */
async function activate() {
  const olds = (await caches.keys()).filter(mine); let early = false; for (const k of olds) if (!await (await caches.open(k)).match(LIST)) early = true;
  await self.clients.claim();
  // Versions before 27 December 2026 cannot tell that a new one is here, so they are reloaded once.
  if (early) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate?.(c.url)?.catch(() => {});
}
/** Once this worker has started a page itself, and that page is up, nobody needs the older copies. */
let tidied = false;
async function tidy() { if (tidied) return; tidied = true; await new Promise(ok => setTimeout(ok, 15000)); await Promise.all((await caches.keys()).filter(mine).map(k => caches.delete(k))); }
/** A file of the app that is missing from the copy: straight from the server, never an older one from the browser's store. */
const fresh = (req, f) => f in FILES ? fetch(f === './' ? f : `${f}?v=${VERSION}`, { cache: 'no-store' }).then(r => r.ok ? r : fetch(req)) : fetch(req);
let own;
self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(activate()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || ['no-store', 'reload'].includes(e.request.cache) || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  own ||= caches.open(NAME); // opened once, and asked for the plain address: both are much quicker than searching the whole copy for every file
  e.respondWith(own.then(c => c.match(u.origin + u.pathname)).catch(() => { own = null; }).then(r => r || fresh(e.request, u.href.slice(self.registration.scope.length).replace(/[?#].*/, '') || './')));
  if (e.request.mode === 'navigate') e.waitUntil(tidy());
});
