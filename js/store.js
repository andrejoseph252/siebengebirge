// Everything personal lives here, in this browser only (IndexedDB).
const open = () => new Promise((ok, no) => { const r = indexedDB.open('siebengebirge', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let db;
const tx = async (mode, fn) => { db ||= await open(); return new Promise((ok, no) => { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const EMPTY = { tracks: [], routes: [], marks: {}, closed: {}, hills: {}, notes: [], questions: [], plans: [], settings: { start: '56401', home: '61101', km: 10, from: {}, paint: '', layers: { contours: true, reserve: true, tracks: true, spots: true, halts: true, finds: true } } };
export const data = structuredClone(EMPTY);
export async function load() { const got = {}; await tx('readonly', s => { for (const k of Object.keys(EMPTY)) { const q = s.get(k); q.onsuccess = () => { if (q.result !== undefined) got[k] = q.result; }; } }); Object.assign(data, got); older(); }
/** Settings saved by an earlier version may lack what was added since. */
const older = () => { data.settings.from ||= {}; data.settings.home ||= EMPTY.settings.home; if (!/^\d+$/.test(data.settings.start)) data.settings.start = EMPTY.settings.start; };
export const save = (...keys) => tx('readwrite', s => { for (const k of keys) s.put(structuredClone(data[k]), k); });
export const backup = () => JSON.stringify({ app: 'siebengebirge', version: 1, date: new Date().toISOString(), data });
/** Backups made before 27 December 2026 have no photos and are plain JSON. photos is called once the text is known to be good. */
export async function restore(text, photos) {
  const j = JSON.parse(text), d = j?.data; if (j?.app !== 'siebengebirge' || !d) throw new Error('This is not a backup from this app.');
  const okArr = k => d[k] === undefined || Array.isArray(d[k]); if (!['tracks', 'routes', 'notes', 'questions', 'plans'].every(okArr)) throw new Error('This backup is damaged.');
  await photos?.(d);
  for (const k of Object.keys(EMPTY)) data[k] = d[k] ?? structuredClone(EMPTY[k]);
  older(); await save(...Object.keys(EMPTY));
}
