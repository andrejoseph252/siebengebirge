// Photos live in a database of their own, in this browser only. A smaller copy is kept; the original stays in the photo library.
const open = () => new Promise((ok, no) => { const r = indexedDB.open('siebengebirge-photos', 1); r.onupgradeneeded = () => { r.result.createObjectStore('full'); r.result.createObjectStore('small'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let db;
const tx = async (stores, mode, fn) => { db ||= await open(); return new Promise((ok, no) => { const t = db.transaction(stores, mode), q = fn(t); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
const url = b => URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }));
const small = new Map(), full = new Map(), asked = new Set(); // addresses the page can show

/** Load every small picture, so that the map and the lists can show them at once. */
export async function loadSmall() { const keys = await tx(['small'], 'readonly', t => t.objectStore('small').getAllKeys()), all = await tx(['small'], 'readonly', t => t.objectStore('small').getAll()); keys.forEach((k, i) => { if (!small.has(k)) small.set(k, url(all[i])); }); }
export const thumb = id => small.get(id) || '';
/** The large picture, or the small one until it is here. then() is called once it is. */
export function picture(id, then) {
  if (full.has(id)) return full.get(id);
  if (!asked.has(id)) { asked.add(id); tx(['full'], 'readonly', t => t.objectStore('full').get(id)).then(b => { asked.delete(id); if (!b) return; full.set(id, url(b)); if (full.size > 8) { const [k, u] = full.entries().next().value; full.delete(k); setTimeout(() => URL.revokeObjectURL(u), 4000); } then?.(); }).catch(() => asked.delete(id)); }
  return thumb(id);
}
export async function putPhoto(id, big, little) { await tx(['full', 'small'], 'readwrite', t => { t.objectStore('full').put(big, id); t.objectStore('small').put(little, id); }); small.set(id, url(little)); }
export async function dropPhotos(ids) { await tx(['full', 'small'], 'readwrite', t => { for (const id of ids) { t.objectStore('full').delete(id); t.objectStore('small').delete(id); } }); for (const id of ids) { small.delete(id); full.delete(id); } }
export const photoIds = () => tx(['small'], 'readonly', t => t.objectStore('small').getAllKeys());
export const getBoth = async id => [await tx(['full'], 'readonly', t => t.objectStore('full').get(id)), await tx(['small'], 'readonly', t => t.objectStore('small').get(id))];

const jpeg = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? b.arrayBuffer().then(ok, no) : no(new Error('The picture could not be saved.')), 'image/jpeg', q));
/** Two copies of a picture: at most 1600 pixels wide or high, and a small square. A canvas turns it upright and leaves out everything else the file says. */
export async function shrink(src, w0, h0) {
  let el = src, u; if (src instanceof Blob) { u = URL.createObjectURL(src); el = new Image(); el.src = u; try { await el.decode(); } catch { URL.revokeObjectURL(u); throw new Error('This picture could not be opened.'); } w0 = el.naturalWidth; h0 = el.naturalHeight; }
  const k = Math.min(1, 1600 / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k), a = document.createElement('canvas'), b = document.createElement('canvas'), m = Math.min(w, h), S = Math.min(320, m);
  a.width = w; a.height = h; b.width = b.height = S; for (const c of [a, b]) c.getContext('2d').imageSmoothingQuality = 'high';
  a.getContext('2d').drawImage(el, 0, 0, w, h); b.getContext('2d').drawImage(a, (w - m) / 2, (h - m) / 2, m, m, 0, 0, S, S); if (u) URL.revokeObjectURL(u);
  const out = { w, h, big: await jpeg(a, .82), little: await jpeg(b, .78) }; a.width = b.width = 0; return out; // phones free the memory at once this way
}

/** When and where a photo was taken, read from the file itself. Works for JPEG and for the iPhone's HEIC. */
export function exif(buf) {
  const u = new Uint8Array(buf), v = new DataView(buf), at = find(u), out = {}; if (at < 0) return out;
  try {
    const le = u[at] === 0x49, g2 = o => v.getUint16(at + o, le), g4 = o => v.getUint32(at + o, le);
    const dir = o => { const m = new Map(); for (let i = 0, n = g2(o); i < n && i < 200; i++) { const e = o + 2 + i * 12; m.set(g2(e), { t: g2(e + 2), n: g4(e + 4), e: e + 8 }); } return m; };
    const text = q => { if (!q) return ''; const o = q.n > 4 ? g4(q.e) : q.e; let s = ''; for (let i = 0; i < q.n && i < 64; i++) { const c = u[at + o + i]; if (!c) break; s += String.fromCharCode(c); } return s.trim(); };
    const nums = q => { const o = g4(q.e), r = []; for (let i = 0; i < q.n; i++) r.push(g4(o + i * 8) / (g4(o + i * 8 + 4) || 1)); return r; };
    const top = dir(g4(4)), sub = top.get(0x8769) && dir(g4(top.get(0x8769).e)), gps = top.get(0x8825) && dir(g4(top.get(0x8825).e));
    const m = text(sub?.get(0x9003)).match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/); if (m && +m[1] > 1990) { const off = text(sub.get(0x9011)); out.time = { day: `${m[1]}-${m[2]}-${m[3]}`, clock: `${m[4]}:${m[5]}`, sec: +m[6], off: /^[+-]\d\d:\d\d$/.test(off) ? off : null }; }
    if (gps?.get(2)?.n === 3 && gps.get(4)?.n === 3) { const d = (q, neg) => { const [a, b, c] = nums(q); return (a + b / 60 + c / 3600) * (neg ? -1 : 1); }, p = [d(gps.get(4), text(gps.get(3)) === 'W'), d(gps.get(2), text(gps.get(1)) === 'S')]; if (p.every(Number.isFinite) && (p[0] || p[1]) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90) out.p = p.map(x => +x.toFixed(6)); }
  } catch { /* a damaged header says nothing */ }
  return out;
}
function find(u) { // "Exif", two zeros, then the start of a TIFF header
  for (let i = u.indexOf(0x45); i >= 0 && i < u.length - 14; i = u.indexOf(0x45, i + 1)) if (u[i + 1] === 0x78 && u[i + 2] === 0x69 && u[i + 3] === 0x66 && !u[i + 4] && !u[i + 5]) { const a = u[i + 6], b = u[i + 7]; if (a === b && (a === 0x49 && u[i + 8] === 42 || a === 0x4D && u[i + 9] === 42)) return i + 6; }
  return -1;
}
