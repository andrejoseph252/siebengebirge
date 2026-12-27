// The tiles of the bare ground. They are not part of the offline copy, because they are large. A tile that was looked at stays
// on the phone, and the page of the layer can fetch them all. Only a new drawing of the ground replaces them, not a new version of the app.
const NAME = 'ground-siebengebirge-', NONE = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII='), c => c.charCodeAt(0));
let info = null, box = null;
/** What there is: version, size in kB, bounds and the list of tiles. */
export const about = () => info ||= fetch('data/bare.json').then(r => { if (!r.ok) throw new Error('bare.json'); return r.json(); }).then(j => ({ ...j, has: new Set(j.tiles) })).catch(e => { info = null; throw e; });
const store = v => box ||= (async () => { if (!globalThis.caches) return null; for (const k of await caches.keys()) if (k.startsWith(NAME) && k !== NAME + v) await caches.delete(k); return caches.open(NAME + v); })().catch(() => null);

async function fetchTile(b, c, id) {
  const r = await fetch(`bare/${id}.webp?v=${b.v}`); if (!r.ok) throw new Error(id);
  const d = await r.arrayBuffer(); if (c) await c.put(`bare/${id}.webp`, new Response(d, { headers: { 'content-type': 'image/webp' } })); return d;
}
/** One tile as bytes. Beyond the drawn area it is empty. */
export async function tile(id) {
  const b = await about(); if (!b.has.has(id)) return NONE.buffer.slice(0);
  const c = await store(b.v), had = await c?.match(`bare/${id}.webp`).catch(() => null); if (had) return had.arrayBuffer();
  try { return await fetchTile(b, c, id); } catch (e) { return fetchTile(b, null, id).catch(() => { throw e; }); } // the phone may have no room to keep it
}
const missing = async (b, c) => { const got = new Set((await c.keys()).map(r => r.url.match(/bare\/(.+)\.webp/)?.[1])); return b.tiles.filter(t => !got.has(t)); };
/** How much is on the phone: 'all', 'some', or null where the browser cannot keep anything. */
export async function kept() { const b = await about(), c = await store(b.v); if (!c) return null; return (await missing(b, c)).length ? 'some' : 'all'; }
/** Fetch every tile that is not here yet. */
export async function keepAll(progress) {
  const b = await about(), c = await store(b.v), todo = await missing(b, c); let done = b.tiles.length - todo.length;
  await Promise.all(Array.from({ length: 8 }, async () => { while (todo.length) { await fetchTile(b, c, todo.shift()); progress(++done / b.tiles.length); } }));
}
